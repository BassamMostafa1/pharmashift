using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PharmaShift.API.DTOs;
using PharmaShift.API.Services;
using System.Security.Claims;

namespace PharmaShift.API.Controllers;

[ApiController]
[Route("api/v1/pharmacist")]
[Authorize] // All routes require login — individual methods specify the exact role
// Manages pharmacist-specific data including profiles, availability, and professional credentials
public class PharmacistController : ControllerBase
{
    private readonly IPharmacistService _svc;

    public PharmacistController(IPharmacistService svc)
    {
        _svc = svc;
    }

    // ── Profile ───────────────────────────────────────────
    // Retrieve the complete professional profile of the authenticated pharmacist
    [HttpGet("profile")]
    [Authorize(Roles = "Pharmacist")]
    public async Task<IActionResult> GetProfile()
    {
        var userId = GetUserId()!.Value;
        var profile = await _svc.GetProfileAsync(userId);
        if (profile == null) return NotFound(ApiResponse<object>.Fail("Profile not found"));
        return Ok(ApiResponse<PharmacistResponseDto>.Ok(profile));
    }

    // View any pharmacist's public profile — accessible by Owner and Admin for hiring decisions
    [HttpGet("{pharmacistId}/public")]
    [Authorize(Roles = "Owner,Admin")]
    public async Task<IActionResult> GetPublicProfile(int pharmacistId)
    {
        var profile = await _svc.GetProfileByPharmacistIdAsync(pharmacistId);
        if (profile == null) return NotFound(ApiResponse<object>.Fail("Pharmacist not found"));
        return Ok(ApiResponse<PharmacistResponseDto>.Ok(profile));
    }

    // Update personal details and professional summary
    [HttpPut("profile")]
    [Authorize(Roles = "Pharmacist")]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdatePharmacistDto dto)
    {
        var userId = GetUserId()!.Value;
        var updated = await _svc.UpdateProfileAsync(userId, dto);
        if (!updated) return NotFound(ApiResponse<object>.Fail("Profile not found"));
        return Ok(ApiResponse<object>.Ok(null, "Profile updated successfully"));
    }

    // ── Availability ──────────────────────────────────────
    // Get the weekly work schedule preferences
    [HttpGet("availability")]
    [Authorize(Roles = "Pharmacist")]
    public async Task<IActionResult> GetAvailability()
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var profile = await _svc.GetProfileAsync(userId.Value);
        if (profile == null) return NotFound();

        return Ok(ApiResponse<List<AvailabilityDto>>.Ok(profile.Availability));
    }

    // Toggle availability for a specific day of the week
    [HttpPut("availability")]
    [Authorize(Roles = "Pharmacist")]
    public async Task<IActionResult> UpdateAvailability([FromBody] UpdateAvailabilityDto dto)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var list = new List<UpdateAvailabilityDto> { dto };
        var ok = await _svc.UpdateAvailabilityAsync(userId.Value, list);
        return ok ? Ok(ApiResponse<object>.Ok(null, "Availability updated.")) : NotFound(ApiResponse<object>.Fail("Profile not found"));
    }

    // ── Courses / Certifications ──────────────────────────
    // List all professional training and certifications
    [HttpGet("courses")]
    [Authorize(Roles = "Pharmacist")]
    public async Task<IActionResult> GetCourses()
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var courses = await _svc.GetCoursesAsync(userId.Value);
        return Ok(ApiResponse<List<CourseDto>>.Ok(courses));
    }

    // Register a new certification course
    [HttpPost("courses")]
    [Authorize(Roles = "Pharmacist")]
    public async Task<IActionResult> AddCourse([FromBody] AddCourseDto dto)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var course = await _svc.AddCourseAsync(userId.Value, dto);
        if (course == null) return NotFound(new { message = "Profile not found." });

        return Ok(ApiResponse<CourseDto>.Ok(course));
    }

    // Remove a certification from the profile
    [HttpDelete("courses/{certId}")]
    [Authorize(Roles = "Pharmacist")]
    public async Task<IActionResult> DeleteCourse(int certId)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var ok = await _svc.DeleteCourseAsync(userId.Value, certId);
        return ok ? Ok(ApiResponse<object>.Ok(null, "Course deleted.")) : NotFound(ApiResponse<object>.Fail("Course not found"));
    }

    // ── License ───────────────────────────────────────────
    // Upload a license document for administrative review
    [HttpPost("license")]
    [Authorize(Roles = "Pharmacist")]
    public async Task<IActionResult> UploadLicense([FromBody] UploadLicenseDto dto)
    {
        var userId = GetUserId()!.Value;
        var ok = await _svc.UploadLicenseAsync(userId, dto.ImageUrl);
        return ok ? Ok(ApiResponse<object>.Ok(null, "License uploaded")) : NotFound(ApiResponse<object>.Fail("Profile not found"));
    }

    // ── Helper ────────────────────────────────────────────
    // Safely extract the authenticated User ID from the token
    private int? GetUserId()
    {
        var userIdClaim = User.FindFirstValue("nameid");
        if (string.IsNullOrEmpty(userIdClaim)) return null;
        return int.TryParse(userIdClaim, out var userId) ? userId : null;
    }
}
