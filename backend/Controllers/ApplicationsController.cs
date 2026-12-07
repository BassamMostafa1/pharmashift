using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using PharmaShift.API.DTOs;
using PharmaShift.API.Services;
using System.Security.Claims;

namespace PharmaShift.API.Controllers;

[ApiController]
[Route("api/v1/applications")]
// Manages the lifecycle of shift applications, invitations, and status transitions
public class ApplicationsController(IAppService apps) : ControllerBase
{
    // Pharmacist submits an application for an open shift
    [HttpPost]
    [Authorize(Roles = "Pharmacist")]
    [EnableRateLimiting("apply")]
    public async Task<IActionResult> Apply([FromBody] ApplyShiftDto dto)
    {
        // Business logic handles overlap checks, license verification, and AI scoring
        var app = await apps.ApplyAsync(GetUserId(), dto.ShiftId);

        if (app is null)
            return BadRequest(ApiResponse<object>.Fail("Already applied or shift not available."));

        return Ok(ApiResponse<object>.Ok(new { app.ApplicationId, app.Status, app.MatchScore }));
    }

    public record InvitePharmacistDto(int ShiftId, int PharmacistId);

    // Pharmacy owner proactively invites a high-matching pharmacist to their shift
    [HttpPost("invite")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> Invite([FromBody] InvitePharmacistDto dto)
    {
        try
        {
            var app = await apps.InviteAsync(GetUserId(), dto.ShiftId, dto.PharmacistId);
            if (app is null) return BadRequest(ApiResponse<object>.Fail("Failed to invite pharmacist."));
            return Ok(ApiResponse<object>.Ok(new { app.ApplicationId, app.Status }));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    // Retrieve all applications associated with the authenticated pharmacist
    [HttpGet("my")]
    [Authorize(Roles = "Pharmacist")]
    public async Task<IActionResult> GetMine()
        => Ok(ApiResponse<List<ApplicationResponseDto>>.Ok(await apps.GetByPharmacistAsync(GetUserId())));

    // List all applicants for a specific shift owned by the authenticated user
    [HttpGet("shift/{shiftId}")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> GetByShift(int shiftId)
        => Ok(ApiResponse<List<ApplicationResponseDto>>.Ok(await apps.GetByShiftAsync(shiftId, GetUserId())));

    // Owner approves or rejects a specific application
    [HttpPut("{id}/status")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateApplicationDto dto)
    {
        var result = await apps.UpdateStatusAsync(id, dto.Status, GetUserId());
        return result ? Ok(ApiResponse<object>.Ok(null, "Status updated")) : NotFound(ApiResponse<object>.Fail("Application not found"));
    }

    // Pharmacist cancels their own application before it's confirmed
    [HttpPut("{id}/withdraw")]
    [Authorize(Roles = "Pharmacist")]
    public async Task<IActionResult> Withdraw(int id)
        => await apps.WithdrawAsync(id, GetUserId()) ? NoContent() : BadRequest();

    // Owner or Pharmacist cancels a confirmed shift application
    [HttpPut("{id}/cancel")]
    [Authorize(Roles = "Owner,Pharmacist")]
    public async Task<IActionResult> Cancel(int id)
        => await apps.CancelAsync(id, GetUserId()) ? Ok(ApiResponse<object>.Ok(null, "Shift cancelled")) : Forbid();

    // Pharmacist accepts a direct invitation from an owner
    [HttpPut("{id}/accept-invite")]
    [Authorize(Roles = "Pharmacist")]
    public async Task<IActionResult> AcceptInvite(int id)
    {
        try
        {
            var result = await apps.AcceptInviteAsync(id, GetUserId());
            return result ? Ok(ApiResponse<object>.Ok(null, "Invitation accepted")) : BadRequest(ApiResponse<object>.Fail("Failed to accept invitation"));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    // Pharmacist declines an invitation
    [HttpPut("{id}/reject-invite")]
    [Authorize(Roles = "Pharmacist")]
    public async Task<IActionResult> RejectInvite(int id)
    {
        try
        {
            var result = await apps.RejectInviteAsync(id, GetUserId());
            return result ? Ok(ApiResponse<object>.Ok(null, "Invitation rejected")) : BadRequest(ApiResponse<object>.Fail("Invitation not found"));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    // Get a list of pharmacist IDs who have already been invited to this shift
    [HttpGet("shift/{shiftId}/invited-ids")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> GetInvitedIds(int shiftId)
        => Ok(ApiResponse<List<int>>.Ok(await apps.GetInvitedPharmacistIdsAsync(shiftId, GetUserId())));

    // Helper to extract the unique User ID from the JWT token claims
    private int GetUserId() => int.Parse(User.FindFirstValue("nameid")!);
}
