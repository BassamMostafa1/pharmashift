using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace PharmaShift.API.Hubs;

[Authorize]
public class ChatHub : Hub
{
    public async Task JoinShiftGroup(int shiftId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"shift-{shiftId}");
    }

    public async Task LeaveShiftGroup(int shiftId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"shift-{shiftId}");
    }
}
