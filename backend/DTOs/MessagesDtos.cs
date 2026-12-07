namespace PharmaShift.API.DTOs;

// ── MESSAGES ──────────────────────────────────────────────
public record SendMessageDto(int? ApplicationId, int? ReceiverId, int? ShiftId, string MessageType, string? Content, string? ImageUrl);

public record MessageResponseDto(
    int MessageId, int ApplicationId, int SenderUserId,
    string MessageType, string? Content, string? ImageUrl,
    bool IsRead, string SentAt);

public record ConversationDto(
    int ApplicationId, int ShiftId, int OtherPartyUserId, string Status,
    string OtherPartyName, string ShiftInfo,
    int UnreadCount, List<MessageResponseDto> Messages,
    double? Latitude = null, double? Longitude = null);