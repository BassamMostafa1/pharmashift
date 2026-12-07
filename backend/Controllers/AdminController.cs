using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PharmaShift.API.DTOs;
using PharmaShift.API.Services;

namespace PharmaShift.API.Controllers;

[ApiController]
[Route("api/v1/admin")]
[Authorize(Roles = "Admin")]
public class AdminController(IAdminService svc) : ControllerBase
{
    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
        => Ok(ApiResponse<AdminStatsDto>.Ok(await svc.GetStatsAsync()));

    [HttpGet("shifts")]
    public async Task<IActionResult> GetAllShifts()
        => Ok(ApiResponse<List<ShiftResponseDto>>.Ok(await svc.GetAllShiftsAsync()));

    [HttpGet("users")]
    public async Task<IActionResult> GetUsers([FromQuery] string? role, [FromQuery] string? search)
        => Ok(ApiResponse<List<AdminUserDto>>.Ok(await svc.GetUsersAsync(role, search)));

    [HttpPut("users/{id}/ban")]
    public async Task<IActionResult> BanUser(int id)
    {
        var ok = await svc.BanUserAsync(id);
        return ok ? Ok(ApiResponse<object>.Ok(null, "User banned")) : NotFound(ApiResponse<object>.Fail("User not found"));
    }

    [HttpPut("users/{id}/unban")]
    public async Task<IActionResult> UnbanUser(int id)
    {
        var ok = await svc.UnbanUserAsync(id);
        return ok ? Ok(ApiResponse<object>.Ok(null, "User unbanned")) : NotFound(ApiResponse<object>.Fail("User not found"));
    }

    [HttpGet("licenses")]
    public async Task<IActionResult> GetLicenses([FromQuery] string? status)
        => Ok(ApiResponse<List<LicenseReviewDto>>.Ok(await svc.GetLicensesAsync(status)));

    [HttpPost("licenses/{pharmacistId}/review")]
    public async Task<IActionResult> ReviewLicense(int pharmacistId, [FromBody] ReviewLicenseDto dto)
        => await svc.ReviewLicenseAsync(pharmacistId, dto) ? NoContent() : BadRequest();

    [HttpGet("audit")]
    public async Task<IActionResult> GetAudit([FromQuery] string? role, [FromQuery] string? action)
        => Ok(ApiResponse<List<AuditLogDto>>.Ok(await svc.GetAuditLogsAsync(role, action)));

    [HttpGet("insights")]
    public async Task<IActionResult> GetInsights()
        => Ok(ApiResponse<AdminInsightsDto>.Ok(await svc.GetInsightsAsync()));

    [AllowAnonymous]
    [HttpPost("seed-full-e2e")]
    public async Task<IActionResult> SeedFullE2E([FromServices] PharmaShift.API.Data.AppDbContext db)
    {
        // 0. Clear existing data to avoid conflicts
        await db.AuditLogs.ExecuteDeleteAsync();
        await db.Ratings.ExecuteDeleteAsync();
        await db.Messages.ExecuteDeleteAsync();
        await db.ShiftApplications.ExecuteDeleteAsync();
        await db.Shifts.ExecuteDeleteAsync();
        await db.PharmacyPhotos.ExecuteDeleteAsync();
        await db.Pharmacies.ExecuteDeleteAsync();
        await db.CourseCertificates.ExecuteDeleteAsync();
        await db.PharmacistAvailability.ExecuteDeleteAsync();
        await db.Pharmacists.ExecuteDeleteAsync();
        await db.PharmacyOwners.ExecuteDeleteAsync();
        await db.Notifications.ExecuteDeleteAsync();
        await db.Users.ExecuteDeleteAsync();
        await db.SaveChangesAsync();

        var random = new Random(42); 
        
        // 0.1 Create Admin
        var admin = new PharmaShift.API.Models.User { Email = "admin@pharmashift.com", PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"), Role = "Admin" };
        db.Users.Add(admin);

        // 0.2 Create Test Pharmacist
        var pUser = new PharmaShift.API.Models.User { Email = "pharmacist@pharmashift.com", PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"), Role = "Pharmacist" };
        db.Users.Add(pUser);
        await db.SaveChangesAsync();
        db.Pharmacists.Add(new PharmaShift.API.Models.Pharmacist { UserId = pUser.UserId, FullName = "Test Pharmacist", Phone = "1234567890", LicenseNumber = "LIC-00001", AverageRating = 4.8, TotalRatings = 15, LicenseStatus = "Approved", Latitude = 30.044, Longitude = 31.235 });

        // 0.3 Create Test Owner
        var oUser = new PharmaShift.API.Models.User { Email = "owner@pharmashift.com", PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"), Role = "Owner" };
        db.Users.Add(oUser);
        await db.SaveChangesAsync();
        var oProfile = new PharmaShift.API.Models.PharmacyOwner { UserId = oUser.UserId, FullName = "Test Owner" };
        db.PharmacyOwners.Add(oProfile);
        await db.SaveChangesAsync();
        db.Pharmacies.Add(new PharmaShift.API.Models.Pharmacy { OwnerId = oProfile.OwnerId, Name = "Main Pharmacy", AddressText = "Tahrir Square, Cairo", Latitude = 30.044, Longitude = 31.235, AverageRating = 4.9 });
        await db.SaveChangesAsync();

        // 1. Create 50 Pharmacists
        for (int i = 1; i <= 50; i++)
        {
            var u = new PharmaShift.API.Models.User
            {
                Email = $"pharma{i}@e2e.com",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
                Role = "Pharmacist"
            };
            db.Users.Add(u);
            await db.SaveChangesAsync();

            // Distribute points radially around cairo [30.044, 31.235] and random ratings
            var distDegrees = (random.NextDouble() * 1.5); 
            var angle = random.NextDouble() * Math.PI * 2;
            var lat = 30.044 + distDegrees * Math.Sin(angle);
            var lng = 31.235 + distDegrees * Math.Cos(angle);
            
            // Randomly corrupt coordinates for a few to test Error boundary
            if (i % 25 == 0) { lat = 0; lng = 0; }

            var p = new PharmaShift.API.Models.Pharmacist
            {
                UserId = u.UserId,
                FullName = $"Test Pharma {i}",
                Phone = $"12345678{i:D2}",
                LicenseNumber = $"LIC-{i:D5}",
                ExperienceYears = random.Next(1, 10),
                Latitude = lat == 0 ? null : lat,
                Longitude = lng == 0 ? null : lng,
                AverageRating = Math.Round(2.0 + random.NextDouble() * 3.0, 1),
                TotalRatings = random.Next(1, 100),
                LicenseStatus = i % 10 == 0 ? "Pending" : "Approved"
            };
            db.Pharmacists.Add(p);
            await db.SaveChangesAsync();

            // Random availability
            var days = new[] { "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun" };
            foreach (var d in days)
            {
                db.PharmacistAvailability.Add(new PharmaShift.API.Models.PharmacistAvailability
                {
                    PharmacistId = p.PharmacistId,
                    DayOfWeek = d,
                    IsAvailable = random.NextDouble() > 0.3 // 70% chance available
                });
            }
        }

        // 2. Create 2 Owners
        var owners = new List<PharmaShift.API.Models.PharmacyOwner>();
        for (int i = 1; i <= 2; i++)
        {
            var u = new PharmaShift.API.Models.User { Email = $"owner{i}@e2e.com", PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"), Role = "Owner" };
            db.Users.Add(u);
            await db.SaveChangesAsync();
            var o = new PharmaShift.API.Models.PharmacyOwner { UserId = u.UserId, FullName = $"Test Owner {i}" };
            db.PharmacyOwners.Add(o);
            await db.SaveChangesAsync();
            owners.Add(o);

            var ph = new PharmaShift.API.Models.Pharmacy
            {
                OwnerId = o.OwnerId,
                Name = $"E2E Pharmacy {i}",
                Latitude = 30.044 + (i*0.1),
                Longitude = 31.235 + (i*0.1),
                AddressText = $"Street {i}",
                AverageRating = 4.5
            };
            db.Pharmacies.Add(ph);
            await db.SaveChangesAsync();

            // shifts
            for (int j = 1; j <= 3; j++) {
                db.Shifts.Add(new PharmaShift.API.Models.Shift {
                    PharmacyId = ph.PharmacyId,
                    ShiftDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(j)),
                    StartTime = new TimeOnly(9, 0),
                    EndTime = new TimeOnly(17, 0),
                    PayAmount = 50 + j*10,
                    MinExperienceYears = j,
                    Status = "Open"
                });
            }
        }

        // 3. Create some Audit Logs
        var actions = new[] { "Login", "Create Shift", "Apply", "Confirmed", "Completed", "Rate" };
        var entities = new[] { "User", "Shift", "Application", "Application", "Shift", "Rating" };
        
        for (int i = 0; i < 20; i++)
        {
            db.AuditLogs.Add(new PharmaShift.API.Models.AuditLog
            {
                UserId = admin.UserId, // Admin
                Action = actions[random.Next(actions.Length)],
                Entity = entities[random.Next(entities.Length)],
                Details = "Seeded sample activity",
                CreatedAt = DateTime.UtcNow.AddMinutes(-random.Next(1000))
            });
        }

        await db.SaveChangesAsync();
        return Ok(ApiResponse<object>.Ok(new { message = "Full E2E Seeded Complete" }));
    }
}
