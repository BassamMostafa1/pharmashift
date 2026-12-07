using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PharmaShift.API.DTOs;
using PharmaShift.API.Services;
using System.Security.Claims;

namespace PharmaShift.API.Controllers;

[ApiController]
[Route("api/v1/pharmacy")]
// Manages pharmacy profiles and assets for owners
public class PharmacyController(IPharmacyService svc) : ControllerBase
{
    // Retrieve the pharmacy profile associated with the authenticated owner
    [HttpGet("my")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> GetMyPharmacy()
    {
        var list = await svc.GetByOwnerAsync(GetUserId());
        var first = list.FirstOrDefault();
        return first is null
            ? NotFound(ApiResponse<object>.Fail("No pharmacy found. Please create one first."))
            : Ok(ApiResponse<PharmacyResponseDto>.Ok(first));
    }

    // Create or update the owner's pharmacy details (idempotent upsert)
    [HttpPut("my")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> UpdateMyPharmacy([FromBody] UpdatePharmacyDto dto)
    {
        var p = await svc.UpsertMyPharmacyAsync(GetUserId(), dto);
        return p is null 
            ? BadRequest(ApiResponse<object>.Fail("Failed to update pharmacy profile")) 
            : Ok(ApiResponse<PharmacyResponseDto>.Ok(p, "Pharmacy profile updated successfully"));
    }

    // Public endpoint to view a specific pharmacy's details
    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        var p = await svc.GetByIdAsync(id);
        return p is null ? NotFound(ApiResponse<object>.Fail("Pharmacy not found")) : Ok(ApiResponse<PharmacyResponseDto>.Ok(p));
    }

    // Initialize a new pharmacy profile for a registered owner
    [HttpPost]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> Create([FromBody] CreatePharmacyDto dto)
    {
        var p = await svc.CreateAsync(GetUserId(), dto);
        return p is null ? BadRequest(ApiResponse<object>.Fail("Failed to create pharmacy")) : Ok(ApiResponse<PharmacyResponseDto>.Ok(p));
    }

    // Helper to retrieve the unique User ID from the identity claims
    private int GetUserId() => int.Parse(User.FindFirstValue("nameid")!);
}
