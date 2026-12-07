using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PharmaShift.API.DTOs;
using PharmaShift.API.Services;
using System.Security.Claims;

namespace PharmaShift.API.Controllers;

[ApiController]
[Route("api/v1/shifts")]
// Orchestrates the creation, discovery, and AI ranking of pharmacy shifts
public class ShiftsController(IShiftService shifts, IMatchService match) : ControllerBase
{
    // Retrieve all publicly available shifts, optionally ordered by proximity to the user
    [HttpGet, AllowAnonymous]
    public async Task<IActionResult> GetOpen(
        [FromQuery] double? lat, 
        [FromQuery] double? lng, 
        [FromQuery] int page = 1, 
        [FromQuery] int pageSize = 10)
        => Ok(ApiResponse<List<ShiftResponseDto>>.Ok(await shifts.GetOpenShiftsAsync(lat, lng, page, pageSize)));

    // Fetch detailed metadata for a specific shift posting
    [HttpGet("{id}"), AllowAnonymous]
    public async Task<IActionResult> GetById(int id)
    {
        var s = await shifts.GetShiftByIdAsync(id);
        return s is null ? NotFound(ApiResponse<object>.Fail("Shift not found")) : Ok(ApiResponse<ShiftResponseDto>.Ok(s));
    }

    // List all shifts associated with a specific pharmacy entity
    [HttpGet("pharmacy/{pharmacyId}")]
    [Authorize(Roles = "Owner,Admin")]
    public async Task<IActionResult> GetByPharmacy(int pharmacyId)
        => Ok(ApiResponse<List<ShiftResponseDto>>.Ok(await shifts.GetShiftsByPharmacyAsync(pharmacyId)));

    // Authenticated owner posts a new shift to the marketplace
    [HttpPost]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> Create([FromBody] CreateShiftDto dto)
    {
        var shift = await shifts.CreateShiftAsync(dto, GetUserId());
        if (shift is null) return Forbid();
        
        return CreatedAtAction(nameof(GetById), new { id = shift.ShiftId }, 
            ApiResponse<object>.Ok(new { shift.ShiftId, shift.Status }, "Shift created successfully"));
    }

    // Update existing shift details (time, pay, requirements)
    [HttpPut("{id}")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateShiftDto dto)
        => await shifts.UpdateShiftAsync(id, dto, GetUserId()) ? NoContent() : NotFound();

    // Remove a shift posting from the system
    [HttpDelete("{id}")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> Delete(int id)
        => await shifts.DeleteShiftAsync(id, GetUserId()) ? NoContent() : NotFound();

    // Owner cancels a shift
    [HttpPut("{id}/cancel")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> Cancel(int id)
        => await shifts.CancelShiftAsync(id, GetUserId()) ? Ok(ApiResponse<object>.Ok(null, "Shift cancelled")) : NotFound();

    // Core AI Matching: Retrieve ranked pharmacists based on weighted score algorithms
    [HttpGet("{id}/matches")]
    [Authorize(Roles = "Owner,Admin")]
    public async Task<IActionResult> GetMatches(int id, [FromQuery] bool fullDataset = false)
        => Ok(ApiResponse<List<MatchedPharmacistDto>>.Ok(await match.GetRankedAsync(id, fullDataset)));

    // Safely extract the authenticated User ID from identity claims
    private int GetUserId() => int.Parse(User.FindFirstValue("nameid")!);
}
