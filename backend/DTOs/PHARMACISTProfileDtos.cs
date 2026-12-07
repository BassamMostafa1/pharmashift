public record UpdatePharmacistDto(
    string? FullName, string? Phone, string? Bio, int? ExperienceYears,
    double? Latitude, double? Longitude, string? AddressText, string? LicenseNumber);

public record UpdateAvailabilityDto(string DayOfWeek, bool IsAvailable);

public record PharmacistResponseDto(
    int PharmacistId, string FullName, string Email, string? Phone, string? Bio,
    int ExperienceYears, string? ProfilePhotoUrl,
    double? Latitude, double? Longitude, string? AddressText,
    string? LicenseNumber, string LicenseStatus, string? LicenseRejectionReason,
    double AverageRating, int TotalRatings, int CourseCount, int CompletedShifts,
    List<AvailabilityDto> Availability,
    List<CourseDto>? Courses = null);

public record AvailabilityDto(string DayOfWeek, bool IsAvailable);
public record CourseDto(int CertId, string CourseName, string ImageUrl, string UploadedAt);
