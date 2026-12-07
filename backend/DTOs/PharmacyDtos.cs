namespace PharmaShift.API.DTOs;

// ── PHARMACY PROFILE ──────────────────────────────────────
public record CreatePharmacyDto(
    string Name, string? Phone, string? Description, string? LicenseNumber,
    double? Latitude, double? Longitude, string? AddressText);

public record UpdatePharmacyDto(
    string? Name, string? Phone, string? Description, string? LicenseNumber,
    double? Latitude, double? Longitude, string? AddressText);

public record PharmacyResponseDto(
    int PharmacyId, string Name, string? Phone, string? Description, string? LicenseNumber,
    double? Latitude, double? Longitude, string? AddressText,
    string? CoverPhotoUrl, double AverageRating, int TotalRatings,
    List<string> PhotoUrls);