using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PharmaShift.API.DTOs;
using PharmaShift.API.Services;
using System.Security.Claims;

namespace PharmaShift.API.Controllers;

[ApiController]
[Route("api/v1/notifications")]
[Authorize]
public class NotificationsController(INotificationService svc) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll()
        => Ok(ApiResponse<List<NotificationDto>>.Ok(await svc.GetAllAsync(GetUserId())));

    private int GetUserId() => int.Parse(User.FindFirstValue("nameid")!);
}
