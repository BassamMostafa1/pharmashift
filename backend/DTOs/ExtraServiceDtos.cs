namespace PharmaShift.API.DTOs;

// ── EXTRA SERVICE DTOs ───────────────────────────────────
public record UploadLicenseDto(string ImageUrl);
public record AddCourseDto(string CourseName, string ImageUrl);
public record SetPhotoDto(string ImageUrl);