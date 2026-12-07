using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using PharmaShift.API.Data;
using PharmaShift.API.DTOs;
using PharmaShift.API.Models;
using PharmaShift.API.Helpers;

namespace PharmaShift.API.Services;

public interface IShiftService
{
    Task<List<ShiftResponseDto>> GetOpenShiftsAsync(double? lat, double? lng, int page = 1, int pageSize = 10);
    Task<ShiftResponseDto?>      GetShiftByIdAsync(int shiftId);
    Task<List<ShiftResponseDto>> GetShiftsByPharmacyAsync(int pharmacyId);
    Task<Shift?>                 CreateShiftAsync(CreateShiftDto dto, int ownerUserId);
    Task<bool>                   UpdateShiftAsync(int shiftId, UpdateShiftDto dto, int ownerUserId);
    Task<bool>                   DeleteShiftAsync(int shiftId, int ownerUserId);
    Task<bool>                   CancelShiftAsync(int shiftId, int ownerUserId);
}

public class ShiftService(AppDbContext db, ILogger<ShiftService> logger, IAuditService audit) : IShiftService
{
    // Retrieve a paginated list of open shifts, optionally calculating distance from current user
    public async Task<List<ShiftResponseDto>> GetOpenShiftsAsync(double? lat, double? lng, int page = 1, int pageSize = 10)
    {
        logger.LogInformation("Fetching open shifts. Page: {Page}, Size: {PageSize}", page, pageSize);
        var shifts = await db.Shifts
            .Include(s => s.Pharmacy)
            .Include(s => s.Applications)
            .Where(s => s.Status == "Open")
            .OrderBy(s => s.ShiftDate).ThenBy(s => s.StartTime)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return shifts.Select(s => ToDto(s, lat, lng)).ToList();
    }

    // Fetch details for a specific shift by its ID
    public async Task<ShiftResponseDto?> GetShiftByIdAsync(int shiftId)
    {
        var shift = await db.Shifts
            .Include(s => s.Pharmacy)
            .Include(s => s.Applications)
            .FirstOrDefaultAsync(s => s.ShiftId == shiftId);

        return ToDto(shift);
    }

    // List all shifts associated with a specific pharmacy location
    public async Task<List<ShiftResponseDto>> GetShiftsByPharmacyAsync(int pharmacyId)
    {
        var shifts = await db.Shifts
            .Include(s => s.Pharmacy)
            .Include(s => s.Applications)
            .Where(s => s.PharmacyId == pharmacyId)
            .OrderByDescending(s => s.ShiftDate)
            .ToListAsync();

        return shifts.Select(s => ToDto(s)).ToList();
    }

    // Create a new shift posting with validation for dates and amounts
    public async Task<Shift?> CreateShiftAsync(CreateShiftDto dto, int ownerUserId)
    {
        // Security check: Ensure the owner has the rights to post for this pharmacy
        var owner = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == ownerUserId);
        if (owner is null) return null;

        var pharmacy = dto.PharmacyId > 0
            ? await db.Pharmacies.FirstOrDefaultAsync(p => p.PharmacyId == dto.PharmacyId && p.OwnerId == owner.OwnerId)
            : await db.Pharmacies.FirstOrDefaultAsync(p => p.OwnerId == owner.OwnerId);
        if (pharmacy is null) throw new Exception("No active pharmacy found for your account. Please create a pharmacy profile first.");

        // Data validation for operational consistency
        if (dto.PayAmount <= 0) throw new Exception("Pay amount must be greater than zero.");
        if (dto.EndTime <= dto.StartTime) throw new Exception("End time must be after start time.");
        if (dto.ShiftDate < DateOnly.FromDateTime(DateTime.UtcNow)) throw new Exception("Shift date cannot be in the past.");

        var shift = new Shift
        {
            PharmacyId         = pharmacy.PharmacyId,
            ShiftDate          = dto.ShiftDate,
            StartTime          = dto.StartTime,
            EndTime            = dto.EndTime,
            PayAmount          = dto.PayAmount,
            MinExperienceYears = dto.MinExperienceYears,
            Notes              = dto.Notes,
            Status             = "Open"
        };

        db.Shifts.Add(shift);
        await db.SaveChangesAsync();
        await audit.LogAsync(ownerUserId, "Create Shift", "Shift", shift.ShiftId, $"Pharmacy: {pharmacy.Name}, Date: {dto.ShiftDate}");
        logger.LogInformation("Shift created: ID {ShiftId} at Pharmacy {PharmacyId} by Owner {OwnerUserId}", shift.ShiftId, pharmacy.PharmacyId, ownerUserId);
        return shift;
    }

    // Update existing shift parameters (if the shift is still in a mutable state)
    public async Task<bool> UpdateShiftAsync(int shiftId, UpdateShiftDto dto, int ownerUserId)
    {
        var shift = await GetOwnedShift(shiftId, ownerUserId);
        if (shift is null) return false;

        if (dto.ShiftDate.HasValue)          shift.ShiftDate          = dto.ShiftDate.Value;
        if (dto.StartTime.HasValue)          shift.StartTime          = dto.StartTime.Value;
        if (dto.EndTime.HasValue)            shift.EndTime            = dto.EndTime.Value;
        if (dto.PayAmount.HasValue)          shift.PayAmount          = dto.PayAmount.Value;
        if (dto.MinExperienceYears.HasValue) shift.MinExperienceYears = dto.MinExperienceYears.Value;
        if (dto.Notes is not null)           shift.Notes              = dto.Notes;
        if (dto.Status is not null)          shift.Status             = dto.Status;
        shift.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();
        return true;
    }

    // Permanently remove a shift posting from the marketplace
    public async Task<bool> DeleteShiftAsync(int shiftId, int ownerUserId)
    {
        var shift = await GetOwnedShift(shiftId, ownerUserId);
        if (shift is null) return false;

        db.Shifts.Remove(shift);
        await db.SaveChangesAsync();
        return true;
    }

    public async Task<bool> CancelShiftAsync(int shiftId, int ownerUserId)
    {
        var owner = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == ownerUserId);
        if (owner is null) return false;

        var shift = await db.Shifts
            .Include(s => s.Pharmacy)
            .Include(s => s.Applications).ThenInclude(a => a.Pharmacist)
            .FirstOrDefaultAsync(s => s.ShiftId == shiftId && s.Pharmacy.OwnerId == owner.OwnerId);
        
        if (shift is null) return false;

        shift.Status = "Cancelled";
        shift.UpdatedAt = DateTime.UtcNow;

        // Notify all applicants
        foreach (var app in shift.Applications.Where(a => a.Status == "Applied" || a.Status == "Confirmed"))
        {
            app.Status = "Rejected"; // Or "Cancelled"
            db.Notifications.Add(new Notification
            {
                UserId = app.Pharmacist.UserId,
                Title = "Shift Cancelled",
                Body = $"The shift at {shift.Pharmacy.Name} on {shift.ShiftDate} has been cancelled by the owner.",
                Type = "ShiftCancelled"
            });
        }

        await db.SaveChangesAsync();
        await audit.LogAsync(ownerUserId, "Cancel Shift", "Shift", shiftId, "Owner cancelled the shift");
        return true;
    }

    // Internal helper to verify ownership before performing mutations
    private async Task<Shift?> GetOwnedShift(int shiftId, int ownerUserId)
    {
        var owner = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == ownerUserId);
        if (owner is null) return null;

        return await db.Shifts
            .Include(s => s.Pharmacy)
            .FirstOrDefaultAsync(s => s.ShiftId == shiftId && s.Pharmacy.OwnerId == owner.OwnerId);
    }

    // Map database entity to UI-friendly DTO with optional distance calculation
    private ShiftResponseDto ToDto(Shift s, double? lat = null, double? lng = null)
    {
        double? distance = null;
        if (lat.HasValue && lng.HasValue && s.Pharmacy?.Latitude.HasValue == true)
        {
            distance = GeoUtils.HaversineKm(lat.Value, lng.Value, s.Pharmacy.Latitude.Value, s.Pharmacy.Longitude!.Value);
        }

        return new ShiftResponseDto(
            s.ShiftId,
            s.ShiftDate,
            s.StartTime,
            s.EndTime,
            s.PayAmount,
            s.MinExperienceYears,
            s.Notes,
            s.Status,
            s.Applications?.Count ?? 0,
            s.PharmacyId,
            s.Pharmacy?.Name ?? "",
            s.Pharmacy?.AddressText,
            s.Pharmacy?.Latitude,
            s.Pharmacy?.Longitude,
            s.Pharmacy?.CoverPhotoUrl,
            s.Pharmacy?.AverageRating ?? 0,
            distance
        );
    }
}
