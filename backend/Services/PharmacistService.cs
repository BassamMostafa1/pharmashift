using Microsoft.EntityFrameworkCore;
using PharmaShift.API.Data;
using PharmaShift.API.DTOs;
using PharmaShift.API.Models;

namespace PharmaShift.API.Services;

// Service for managing pharmacist profiles, availability, and course certifications
public interface IPharmacistService
{
    Task<PharmacistResponseDto?> GetProfileAsync(int userId);
    Task<PharmacistResponseDto?> GetProfileByPharmacistIdAsync(int pharmacistId);
    Task<bool> UpdateProfileAsync(int userId, UpdatePharmacistDto dto);
    Task<bool> UpdateAvailabilityAsync(int userId, List<UpdateAvailabilityDto> dto);
    Task<bool> UploadLicenseAsync(int userId, string imageUrl);
    Task<List<CourseDto>> GetCoursesAsync(int userId);
    Task<CourseDto?> AddCourseAsync(int userId, AddCourseDto dto);
    Task<bool> DeleteCourseAsync(int userId, int certId);
}

public class PharmacistService(AppDbContext db) : IPharmacistService
{
    // Fetch a complete profile for the UI, including availability and session counts
    public async Task<PharmacistResponseDto?> GetProfileAsync(int userId)
    {
        var p = await db.Pharmacists
            .Include(x => x.User)
            .Include(x => x.Availability)
            .Include(x => x.Courses)
            .FirstOrDefaultAsync(x => x.UserId == userId);

        if (p is null) return null;
        return await BuildResponseDto(p);
    }

    // Fetch a pharmacist profile by their pharmacistId (for owner/admin viewing)
    public async Task<PharmacistResponseDto?> GetProfileByPharmacistIdAsync(int pharmacistId)
    {
        var p = await db.Pharmacists
            .Include(x => x.User)
            .Include(x => x.Availability)
            .Include(x => x.Courses)
            .FirstOrDefaultAsync(x => x.PharmacistId == pharmacistId);

        if (p is null) return null;
        return await BuildResponseDto(p);
    }

    private async Task<PharmacistResponseDto> BuildResponseDto(Pharmacist p)
    {
        var completed = await db.ShiftApplications
            .CountAsync(a => a.PharmacistId == p.PharmacistId && a.Status == "Completed");

        var courses = p.Courses?.Select(c => new CourseDto(
            c.CertId, c.CourseName, c.ImageUrl,
            c.UploadedAt.ToString("yyyy-MM-dd"))).ToList() ?? [];

        return new PharmacistResponseDto(
            p.PharmacistId, p.FullName, p.User.Email, p.Phone, p.Bio,
            p.ExperienceYears, p.ProfilePhotoUrl,
            p.Latitude, p.Longitude, p.AddressText,
            p.LicenseNumber, p.LicenseStatus, p.LicenseRejectionReason,
            p.AverageRating, p.TotalRatings,
            p.Courses?.Count ?? 0, completed,
            p.Availability?.Select(a => new AvailabilityDto(a.DayOfWeek, a.IsAvailable)).ToList() ?? [],
            courses);
    }

    // Persist profile changes and validate required fields
    public async Task<bool> UpdateProfileAsync(int userId, UpdatePharmacistDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.LicenseNumber))
            throw new Exception("License number is required.");
        if (string.IsNullOrWhiteSpace(dto.Phone))
            throw new Exception("Phone is required.");

        var p = await db.Pharmacists.FirstOrDefaultAsync(x => x.UserId == userId);
        if (p is null) return false;

        if (dto.FullName is not null)       p.FullName        = dto.FullName;
        if (dto.Phone is not null)          p.Phone           = dto.Phone;
        if (dto.Bio is not null)            p.Bio             = dto.Bio;
        if (dto.ExperienceYears.HasValue)   p.ExperienceYears = dto.ExperienceYears.Value;
        if (dto.Latitude.HasValue)          p.Latitude        = dto.Latitude;
        if (dto.Longitude.HasValue)         p.Longitude       = dto.Longitude;
        if (dto.AddressText is not null)    p.AddressText     = dto.AddressText;
        if (dto.LicenseNumber is not null)  p.LicenseNumber   = dto.LicenseNumber;
        p.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();
        return true;
    }

    // Batch update weekly availability settings
    public async Task<bool> UpdateAvailabilityAsync(int userId, List<UpdateAvailabilityDto> dto)
    {
        var p = await db.Pharmacists
            .Include(x => x.Availability)
            .FirstOrDefaultAsync(x => x.UserId == userId);
        if (p is null) return false;

        foreach (var d in dto)
        {
            var avail = p.Availability.FirstOrDefault(a =>
                string.Equals(a.DayOfWeek, d.DayOfWeek, StringComparison.OrdinalIgnoreCase));
            if (avail is not null)
                avail.IsAvailable = d.IsAvailable;
            else
                db.PharmacistAvailability.Add(new PharmacistAvailability
                    { PharmacistId = p.PharmacistId, DayOfWeek = d.DayOfWeek, IsAvailable = d.IsAvailable });
        }

        await db.SaveChangesAsync();
        return true;
    }

    // Submit a license document and reset verification status to 'Pending'
    public async Task<bool> UploadLicenseAsync(int userId, string imageUrl)
    {
        var p = await db.Pharmacists.FirstOrDefaultAsync(x => x.UserId == userId);
        if (p is null) return false;

        p.LicenseImageUrl = imageUrl;
        p.LicenseStatus   = "Pending";
        p.UpdatedAt       = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return true;
    }

    public async Task<List<CourseDto>> GetCoursesAsync(int userId)
    {
        var p = await db.Pharmacists.FirstOrDefaultAsync(x => x.UserId == userId);
        if (p is null) return [];

        var courses = await db.CourseCertificates
            .Where(c => c.PharmacistId == p.PharmacistId)
            .OrderByDescending(c => c.UploadedAt)
            .ToListAsync();

        return courses.Select(c => new CourseDto(
            c.CertId, c.CourseName, c.ImageUrl,
            c.UploadedAt.ToString("yyyy-MM-dd HH:mm"))).ToList();
    }

    public async Task<CourseDto?> AddCourseAsync(int userId, AddCourseDto dto)
    {
        var p = await db.Pharmacists.FirstOrDefaultAsync(x => x.UserId == userId);
        if (p is null) return null;

        var cert = new CourseCertificate
            { PharmacistId = p.PharmacistId, CourseName = dto.CourseName, ImageUrl = dto.ImageUrl };
        db.CourseCertificates.Add(cert);
        await db.SaveChangesAsync();

        return new CourseDto(cert.CertId, cert.CourseName, cert.ImageUrl,
            cert.UploadedAt.ToString("yyyy-MM-dd HH:mm"));
    }

    public async Task<bool> DeleteCourseAsync(int userId, int certId)
    {
        var p = await db.Pharmacists.FirstOrDefaultAsync(x => x.UserId == userId);
        if (p is null) return false;

        var cert = await db.CourseCertificates
            .FirstOrDefaultAsync(c => c.CertId == certId && c.PharmacistId == p.PharmacistId);
        if (cert is null) return false;

        db.CourseCertificates.Remove(cert);
        await db.SaveChangesAsync();
        return true;
    }
}
