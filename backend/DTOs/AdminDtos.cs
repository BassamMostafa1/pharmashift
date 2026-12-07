namespace PharmaShift.API.DTOs;

public record AdminUserDto(
    int UserId, string Email, string Role, bool IsActive, bool IsBanned, string CreatedAt,
    string FullName, string? LicenseStatus);

public record ChartDataDto(string Name, double Value);

public record AdminStatsDto(
    int TotalUsers, int TotalPharmacists, int TotalOwners,
    int PendingLicenses, int ActiveShifts, int TotalShifts,
    int TotalApplications, int MatchesThisMonth, int CompletedShifts, double AverageMatchScore,
    List<ChartDataDto> ApplicationsPerDay,
    List<ChartDataDto> RatingsDistribution,
    List<ChartDataDto> ShiftsPerWeek);

public record LicenseReviewDto(
    int PharmacistId, string FullName, string Email,
    string? LicenseNumber, string? LicenseImageUrl, string LicenseStatus,
    string? LicenseRejectionReason, string CreatedAt,
    List<CourseDto> Courses);

public record ReviewLicenseDto(string Action, string? RejectionReason);

public record AuditLogDto(
    int AuditLogId, int? UserId, string UserFullName, string Action, string Entity,
    int? EntityId, string? Details, string CreatedAt);
public record AdminInsightsDto(
    string MostActiveUser,
    string PeakHour,
    string TopRatedPharmacist,
    List<AdminAlertDto> Alerts);

public record AdminAlertDto(string Severity, string Message);
