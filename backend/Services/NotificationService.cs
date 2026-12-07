using Microsoft.EntityFrameworkCore;
using PharmaShift.API.Data;
using PharmaShift.API.DTOs;
using PharmaShift.API.Models;

namespace PharmaShift.API.Services;

// Service for dispatching and managing system notifications
public interface INotificationService
{
    Task<List<NotificationDto>> GetAllAsync(int userId);
    Task<bool> MarkReadAsync(int notificationId, int userId);
    Task MarkAllReadAsync(int userId);
}

public class NotificationService(AppDbContext db) : INotificationService
{
    public async Task<List<NotificationDto>> GetAllAsync(int userId) =>
        await db.Notifications
            .Where(n => n.UserId == userId)
            .OrderByDescending(n => n.CreatedAt)
            .Select(n => new NotificationDto(
                n.NotificationId, n.Title, n.Body, n.Type, n.IsRead,
                n.CreatedAt.ToString("yyyy-MM-dd HH:mm")))
            .ToListAsync();

    public async Task<bool> MarkReadAsync(int notificationId, int userId)
    {
        var n = await db.Notifications
            .FirstOrDefaultAsync(x => x.NotificationId == notificationId && x.UserId == userId);
        if (n is null) return false;
        n.IsRead = true;
        await db.SaveChangesAsync();
        return true;
    }

    public async Task MarkAllReadAsync(int userId)
    {
        var notifs = await db.Notifications
            .Where(n => n.UserId == userId && !n.IsRead).ToListAsync();
        notifs.ForEach(n => n.IsRead = true);
        await db.SaveChangesAsync();
    }
}
