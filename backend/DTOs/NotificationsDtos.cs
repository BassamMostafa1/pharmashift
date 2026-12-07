namespace PharmaShift.API.DTOs;

// ── NOTIFICATIONS ─────────────────────────────────────────
public record NotificationDto(
    int NotificationId, string Title, string Body, string Type, bool IsRead, string CreatedAt);