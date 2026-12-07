public record CreateShiftDto(
    int PharmacyId, DateOnly ShiftDate, TimeOnly StartTime, TimeOnly EndTime,
    decimal PayAmount, int MinExperienceYears, string? Notes);

public record UpdateShiftDto(
    DateOnly? ShiftDate, TimeOnly? StartTime, TimeOnly? EndTime,
    decimal? PayAmount, int? MinExperienceYears, string? Notes, string? Status);

public record ShiftResponseDto(
    int ShiftId, DateOnly ShiftDate, TimeOnly StartTime, TimeOnly EndTime,
    decimal PayAmount, int MinExperienceYears, string? Notes, string Status,
    int ApplicationCount,
    int PharmacyId, string PharmacyName, string? PharmacyAddress,
    double? PharmacyLat, double? PharmacyLng, string? CoverPhotoUrl, double PharmacyRating,
    double? DistanceKm = null);
