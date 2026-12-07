namespace PharmaShift.API.DTOs;

// ── RATINGS ───────────────────────────────────────────────
public record SubmitRatingDto(int ApplicationId, int RateeId, int Score, string? Comment);

public record RatingResponseDto(
    int RatingId, int RaterUserId, string RaterName, 
    int Score, string? Comment, string CreatedAt);