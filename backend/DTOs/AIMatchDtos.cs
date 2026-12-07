namespace PharmaShift.API.DTOs;

// ── AI MATCH ──────────────────────────────────────────────
public record MatchedPharmacistDto(
    int PharmacistId, string FullName, double MatchScore,
    double LocationScore, double RatingScore, double AvailabilityScore, double LicenseScore,
    double AverageRating, int RatingsCount, bool IsRatingEstimated,
    double ConfidenceScore, bool IsNewUser,
    int ExperienceYears,
    double? Latitude, double? Longitude, double DistanceKm,
    string LicenseStatus, int CourseCount, bool IsAvailable);