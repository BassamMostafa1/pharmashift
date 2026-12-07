using Microsoft.EntityFrameworkCore;
using PharmaShift.API.Data;
using PharmaShift.API.Models;

namespace PharmaShift.API.Services;

public interface IAuditService
{
    Task LogAsync(int? userId, string action, string entity, int? entityId = null, string? details = null);
}

public class AuditService(AppDbContext db) : IAuditService
{
    public async Task LogAsync(int? userId, string action, string entity, int? entityId = null, string? details = null)
    {
        var log = new AuditLog
        {
            UserId = userId,
            Action = action,
            Entity = entity,
            EntityId = entityId,
            Details = details,
            CreatedAt = DateTime.UtcNow
        };
        db.AuditLogs.Add(log);
        await db.SaveChangesAsync();
    }
}
