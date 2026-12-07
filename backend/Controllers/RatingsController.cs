using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PharmaShift.API.DTOs;
using PharmaShift.API.Services;
using System.Security.Claims;

namespace PharmaShift.API.Controllers;

[ApiController]
[Route("api/v1/ratings")]
[Authorize]
// Facilitates peer-to-peer ratings between pharmacists and pharmacy owners
public class RatingsController(IRatingService svc) : ControllerBase
{
    // Submit a rating for a completed shift application
    [HttpPost]
    public async Task<IActionResult> Submit([FromBody] SubmitRatingDto dto)
    {
        try 
        {
            // Business logic validates that the shift is completed and not already rated
            return await svc.SubmitAsync(GetUserId(), dto)
                ? Ok(ApiResponse<object>.Ok(null, "Rating submitted."))
                : BadRequest(ApiResponse<object>.Fail("Already rated or not authorized."));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpGet("user/{userId}")]
    public async Task<IActionResult> GetByUser(int userId)
    {
        return Ok(ApiResponse<List<RatingResponseDto>>.Ok(await svc.GetForUserAsync(userId)));
    }

    // Safely retrieve the unique User ID from identity claims
    private int GetUserId() => int.Parse(User.FindFirstValue("nameid")!);
}
