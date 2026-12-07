using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using PharmaShift.API.Data;
using PharmaShift.API.DTOs;
using PharmaShift.API.Models;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Logging;
using System.ComponentModel.DataAnnotations;

namespace PharmaShift.API.Services;

public interface IAuthService
{
    Task<AuthResponseDto?> RegisterPharmacistAsync(RegisterPharmacistDto dto);
    Task<AuthResponseDto?> RegisterOwnerAsync(RegisterOwnerDto dto);
    Task<AuthResponseDto?> LoginAsync(LoginDto dto);
    Task<AuthResponseDto?> RefreshTokenAsync(RefreshRequestDto dto);
}

public class AuthService(AppDbContext db, IConfiguration config, ILogger<AuthService> logger, IAuditService audit) : IAuthService
{
   public async Task<AuthResponseDto?> RegisterPharmacistAsync(RegisterPharmacistDto dto)
{
    // Validation
    if (string.IsNullOrWhiteSpace(dto.Email) || !new EmailAddressAttribute().IsValid(dto.Email))
        throw new Exception("Invalid email format.");
    if (string.IsNullOrWhiteSpace(dto.Password) || dto.Password.Length < 6)
        throw new Exception("Password must be at least 6 characters long.");
    if (string.IsNullOrWhiteSpace(dto.FullName))
        throw new Exception("Full Name is required.");

    logger.LogInformation("Attempting to register pharmacist: {Email}", dto.Email);
    // 1. Check if email exists
    if (await db.Users.AnyAsync(u => u.Email == dto.Email))
        return null;

    // 2. Start transaction (important for consistency)
    using var transaction = await db.Database.BeginTransactionAsync();

    try
    {
        // 3. Create User
        var user = new User
        {
            Email        = dto.Email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            Role         = "Pharmacist"
        };

        // 4. Create Pharmacist
        var pharmacist = new Pharmacist
        {
            User       = user, // Navigation property
            FullName   = dto.FullName,
            Phone      = dto.Phone,
            Availability = new List<PharmacistAvailability>()
        };

        // 5. Seed availability (clean way)
        var days = new[] { "Mon","Tue","Wed","Thu","Fri","Sat","Sun" };

        foreach (var day in days)
        {
            pharmacist.Availability.Add(new PharmacistAvailability
            {
                DayOfWeek   = day,
                IsAvailable = false
            });
        }

        // 6. Add root entity فقط
        db.Pharmacists.Add(pharmacist);

        // 7. Save once
        await db.SaveChangesAsync();

        // 8. Commit transaction
        await transaction.CommitAsync();

        // 9. Return response
        return new AuthResponseDto(
            GenerateToken(user),
            user.Role,
            user.UserId,
            pharmacist.FullName
        );
    }
    catch
    {
        await transaction.RollbackAsync();
        throw;
    }
}

    public async Task<AuthResponseDto?> RegisterOwnerAsync(RegisterOwnerDto dto)
    {
        // Validation
        if (string.IsNullOrWhiteSpace(dto.Email) || !new EmailAddressAttribute().IsValid(dto.Email))
            throw new Exception("Invalid email format.");
        if (string.IsNullOrWhiteSpace(dto.Password) || dto.Password.Length < 6)
            throw new Exception("Password must be at least 6 characters long.");
        if (string.IsNullOrWhiteSpace(dto.FullName))
            throw new Exception("Full Name is required.");

        logger.LogInformation("Attempting to register owner: {Email}", dto.Email);
        if (await db.Users.AnyAsync(u => u.Email == dto.Email))
            return null;

        var user = new User
        {
            Email        = dto.Email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            Role         = "Owner"
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        db.PharmacyOwners.Add(new PharmacyOwner
            { UserId = user.UserId, FullName = dto.FullName, Phone = dto.Phone });
        await db.SaveChangesAsync();

        return new AuthResponseDto(GenerateToken(user), user.Role, user.UserId, dto.FullName);
    }

    public async Task<AuthResponseDto?> LoginAsync(LoginDto dto)
    {
        var user = await db.Users
            .Include(u => u.Pharmacist)
            .Include(u => u.PharmacyOwner)
            .FirstOrDefaultAsync(u => u.Email == dto.Email);

        if (user is null || !BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
        {
            logger.LogWarning("Failed login attempt for email: {Email}", dto.Email);
            return null;
        }

        logger.LogInformation("User logged in: {Email} (Role: {Role})", dto.Email, user.Role);

        if (!string.IsNullOrEmpty(dto.Role))
        {
            if (user.Role != dto.Role) return null;
        }

        if (user.IsBanned) return null;

        var fullName = user.Role switch
        {
            "Pharmacist" => user.Pharmacist?.FullName ?? "",
            "Owner"      => user.PharmacyOwner?.FullName ?? "",
            _            => "Admin"
        };

        var refreshToken = GenerateRefreshToken();
        user.RefreshToken = refreshToken;
        user.RefreshTokenExpiry = DateTime.UtcNow.AddDays(7);
        await db.SaveChangesAsync();

        await audit.LogAsync(user.UserId, "Login", "User", user.UserId, $"Role: {user.Role}");
        return new AuthResponseDto(GenerateToken(user), user.Role, user.UserId, fullName, refreshToken);
    }

    public async Task<AuthResponseDto?> RefreshTokenAsync(RefreshRequestDto dto)
    {
        var principal = GetPrincipalFromExpiredToken(dto.AccessToken);
        if (principal is null) return null;

        var userId = int.Parse(principal.FindFirstValue("nameid")!);
        var user = await db.Users
            .Include(u => u.Pharmacist)
            .Include(u => u.PharmacyOwner)
            .FirstOrDefaultAsync(u => u.UserId == userId);

        if (user is null || user.RefreshToken != dto.RefreshToken || user.RefreshTokenExpiry <= DateTime.UtcNow)
            return null;

        var newAccessToken = GenerateToken(user);
        var newRefreshToken = GenerateRefreshToken();

        user.RefreshToken = newRefreshToken;
        await db.SaveChangesAsync();

        var fullName = user.Role switch
        {
            "Pharmacist" => user.Pharmacist?.FullName ?? "",
            "Owner"      => user.PharmacyOwner?.FullName ?? "",
            _            => "Admin"
        };

        return new AuthResponseDto(newAccessToken, user.Role, user.UserId, fullName, newRefreshToken);
    }

    // ── JWT token generation ──────────────────────────────
    private string GenerateToken(User user)
    {
        var claims = new[]
        {
            new Claim("nameid", user.UserId.ToString()),
            new Claim("email",  user.Email),
            new Claim("role",   user.Role)
        };

        var key   = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config["Jwt:Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var hours = int.Parse(config["Jwt:ExpireHours"] ?? "24");

        var token = new JwtSecurityToken(
            issuer:   config["Jwt:Issuer"],
            audience: config["Jwt:Audience"],
            claims:   claims,
            expires:  DateTime.UtcNow.AddHours(hours),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private string GenerateRefreshToken()
    {
        var randomNumber = new byte[32];
        using var rng = System.Security.Cryptography.RandomNumberGenerator.Create();
        rng.GetBytes(randomNumber);
        return Convert.ToBase64String(randomNumber);
    }

    private ClaimsPrincipal? GetPrincipalFromExpiredToken(string token)
    {
        var tokenValidationParameters = new TokenValidationParameters
        {
            ValidateAudience = false,
            ValidateIssuer = false,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config["Jwt:Key"]!)),
            ValidateLifetime = false
        };

        var tokenHandler = new JwtSecurityTokenHandler();
        var principal = tokenHandler.ValidateToken(token, tokenValidationParameters, out SecurityToken securityToken);
        if (securityToken is not JwtSecurityToken jwtSecurityToken || !jwtSecurityToken.Header.Alg.Equals(SecurityAlgorithms.HmacSha256, StringComparison.InvariantCultureIgnoreCase))
            return null;

        return principal;
    }
}
