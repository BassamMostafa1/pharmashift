using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PharmaShift.API.DTOs;
using PharmaShift.API.Services;
using System.Security.Claims;

namespace PharmaShift.API.Controllers;

[ApiController]
[Route("api/v1/messages")]
[Authorize]
public class MessagesController(IMessageService svc) : ControllerBase
{
    [HttpGet("conversations")]
    public async Task<IActionResult> GetConversations()
        => Ok(ApiResponse<List<ConversationDto>>.Ok(await svc.GetConversationsAsync(GetUserId())));

    [HttpGet("{applicationId}")]
    public async Task<IActionResult> GetMessages(int applicationId)
    {
        var msgs = await svc.GetMessagesAsync(applicationId, GetUserId());
        return msgs is null ? NotFound() : Ok(ApiResponse<List<MessageResponseDto>>.Ok(msgs));
    }

    [HttpPost("{applicationId}/read")]
    public async Task<IActionResult> MarkRead(int applicationId)
    {
        await svc.MarkReadAsync(applicationId, GetUserId());
        return NoContent();
    }

    [HttpPost]
    public async Task<IActionResult> Send([FromBody] SendMessageDto dto)
    {
        var msg = await svc.SendAsync(GetUserId(), dto);
        return Ok(ApiResponse<MessageResponseDto>.Ok(msg));
    }

    private int GetUserId() => int.Parse(User.FindFirstValue("nameid")!);
}
