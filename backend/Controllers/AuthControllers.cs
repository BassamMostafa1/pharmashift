using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using PharmaShift.API.DTOs;
using PharmaShift.API.Services;

namespace PharmaShift.API.Controllers;

[ApiController]
[Route("api/v1/auth")]
// Entry point for user authentication, registration, and token management
public class AuthController(IAuthService auth) : ControllerBase
{
    // Register a new pharmacist account
    [HttpPost("register/pharmacist")]
    public async Task<IActionResult> RegisterPharmacist([FromBody] RegisterPharmacistDto dto)
    {
        var result = await auth.RegisterPharmacistAsync(dto);
        if (result == null) return Conflict(ApiResponse<object>.Fail("Email already in use."));
        return Ok(ApiResponse<AuthResponseDto>.Ok(result));
    }

    // Register a new pharmacy owner account
    [HttpPost("register/owner")]
    public async Task<IActionResult> RegisterOwner([FromBody] RegisterOwnerDto dto)
    {
        var result = await auth.RegisterOwnerAsync(dto);
        if (result is null) return Conflict(ApiResponse<object>.Fail("Email already in use."));
        return Ok(ApiResponse<AuthResponseDto>.Ok(result));
    }

    // Authenticate user and issue a JWT access token
    [HttpPost("login")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        var result = await auth.LoginAsync(dto);
        if (result is null) return Unauthorized(ApiResponse<object>.Fail("Invalid credentials."));
        return Ok(ApiResponse<AuthResponseDto>.Ok(result));
    }

    // Exchange a refresh token for a new access token (prevents session expiration)
    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh([FromBody] RefreshRequestDto dto)
    {
        var result = await auth.RefreshTokenAsync(dto);
        if (result is null) return Unauthorized(ApiResponse<object>.Fail("Invalid refresh token."));
        return Ok(ApiResponse<AuthResponseDto>.Ok(result));
    }
}
