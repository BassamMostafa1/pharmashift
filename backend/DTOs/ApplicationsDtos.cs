public record ApplyShiftDto(int ShiftId);
public record UpdateApplicationDto(string Status);
public record ApplicationResponseDto(
    int ApplicationId, int ShiftId, string ShiftDate, string StartTime, string EndTime,
    decimal PayAmount, string PharmacyName, string PharmacyAddress,
    int PharmacistId, string PharmacistName, string Status, double MatchScore, string AppliedAt,
    int PharmacistUserId, int OwnerUserId, bool IsRatedByMe = false, double? DistanceKm = null,
    double? PharmacyLat = null, double? PharmacyLng = null);
