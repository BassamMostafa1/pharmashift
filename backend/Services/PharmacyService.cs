using Microsoft.EntityFrameworkCore;
using PharmaShift.API.Data;
using PharmaShift.API.DTOs;
using PharmaShift.API.Models;

namespace PharmaShift.API.Services;

// Service for managing pharmacy profiles, photos, and owner assignments
public interface IPharmacyService
{
    Task<List<PharmacyResponseDto>> GetByOwnerAsync(int ownerUserId);
    Task<PharmacyResponseDto?> GetByIdAsync(int pharmacyId);
    Task<PharmacyResponseDto?> CreateAsync(int ownerUserId, CreatePharmacyDto dto);
    Task<bool> UpdateAsync(int pharmacyId, int ownerUserId, UpdatePharmacyDto dto);
    Task<bool> SetCoverAsync(int pharmacyId, int ownerUserId, string imageUrl);
    Task<bool> AddPhotoAsync(int pharmacyId, int ownerUserId, string imageUrl);
    Task<bool> DeletePhotoAsync(int pharmacyId, int photoId, int ownerUserId);
    Task<PharmacyResponseDto?> UpsertMyPharmacyAsync(int ownerUserId, UpdatePharmacyDto dto);
}

public class PharmacyService(AppDbContext db) : IPharmacyService
{
    public async Task<List<PharmacyResponseDto>> GetByOwnerAsync(int ownerUserId)
    {
        var owner = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == ownerUserId);
        if (owner is null) return [];

        var pharmacies = await db.Pharmacies
            .Include(p => p.Photos)
            .Where(p => p.OwnerId == owner.OwnerId)
            .ToListAsync();

        return pharmacies.Select(ToDto).ToList();
    }

    public async Task<PharmacyResponseDto?> GetByIdAsync(int pharmacyId)
    {
        var p = await db.Pharmacies.Include(x => x.Photos)
            .FirstOrDefaultAsync(x => x.PharmacyId == pharmacyId);
        return p is null ? null : ToDto(p);
    }

    public async Task<PharmacyResponseDto?> CreateAsync(int ownerUserId, CreatePharmacyDto dto)
    {
        var owner = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == ownerUserId);
        if (owner is null) return null;

        var pharmacy = new Pharmacy
        {
            OwnerId       = owner.OwnerId,
            Name          = dto.Name,
            Phone         = dto.Phone,
            Description   = dto.Description,
            LicenseNumber = dto.LicenseNumber,
            Latitude      = dto.Latitude,
            Longitude     = dto.Longitude,
            AddressText   = dto.AddressText
        };
        db.Pharmacies.Add(pharmacy);
        await db.SaveChangesAsync();
        return ToDto(pharmacy);
    }

    public async Task<bool> UpdateAsync(int pharmacyId, int ownerUserId, UpdatePharmacyDto dto)
    {
        var p = await GetOwnedPharmacy(pharmacyId, ownerUserId);
        if (p is null) return false;

        if (dto.Name is not null)          p.Name          = dto.Name;
        if (dto.Phone is not null)         p.Phone         = dto.Phone;
        if (dto.Description is not null)   p.Description   = dto.Description;
        if (dto.LicenseNumber is not null) p.LicenseNumber = dto.LicenseNumber;
        if (dto.Latitude.HasValue)         p.Latitude      = dto.Latitude;
        if (dto.Longitude.HasValue)        p.Longitude     = dto.Longitude;
        if (dto.AddressText is not null)   p.AddressText   = dto.AddressText;
        p.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();
        return true;
    }

    public async Task<bool> SetCoverAsync(int pharmacyId, int ownerUserId, string imageUrl)
    {
        var p = await GetOwnedPharmacy(pharmacyId, ownerUserId);
        if (p is null) return false;

        p.CoverPhotoUrl = imageUrl;
        // Also add as a photo record
        db.PharmacyPhotos.Add(new PharmacyPhoto
            { PharmacyId = pharmacyId, ImageUrl = imageUrl, IsCover = true });
        await db.SaveChangesAsync();
        return true;
    }

    public async Task<bool> AddPhotoAsync(int pharmacyId, int ownerUserId, string imageUrl)
    {
        var p = await GetOwnedPharmacy(pharmacyId, ownerUserId);
        if (p is null) return false;

        db.PharmacyPhotos.Add(new PharmacyPhoto { PharmacyId = pharmacyId, ImageUrl = imageUrl });
        await db.SaveChangesAsync();
        return true;
    }

    public async Task<bool> DeletePhotoAsync(int pharmacyId, int photoId, int ownerUserId)
    {
        var p = await GetOwnedPharmacy(pharmacyId, ownerUserId);
        if (p is null) return false;

        var photo = await db.PharmacyPhotos
            .FirstOrDefaultAsync(x => x.PhotoId == photoId && x.PharmacyId == pharmacyId);
        if (photo is null) return false;

        db.PharmacyPhotos.Remove(photo);
        await db.SaveChangesAsync();
        return true;
    }

    public async Task<PharmacyResponseDto?> UpsertMyPharmacyAsync(int ownerUserId, UpdatePharmacyDto dto)
    {
        var owner = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == ownerUserId);
        if (owner is null) return null;

        var p = await db.Pharmacies.FirstOrDefaultAsync(x => x.OwnerId == owner.OwnerId);

        if (p is null)
        {
            var pharmacy = new Pharmacy
            {
                OwnerId       = owner.OwnerId,
                Name          = dto.Name ?? "My Pharmacy",
                Phone         = dto.Phone,
                Description   = dto.Description,
                LicenseNumber = dto.LicenseNumber,
                Latitude      = dto.Latitude,
                Longitude     = dto.Longitude,
                AddressText   = dto.AddressText
            };
            db.Pharmacies.Add(pharmacy);
            await db.SaveChangesAsync();
            return ToDto(pharmacy);
        }
        else
        {
            if (dto.Name is not null)          p.Name          = dto.Name;
            if (dto.Phone is not null)         p.Phone         = dto.Phone;
            if (dto.Description is not null)   p.Description   = dto.Description;
            if (dto.LicenseNumber is not null) p.LicenseNumber = dto.LicenseNumber;
            if (dto.Latitude.HasValue)         p.Latitude      = dto.Latitude;
            if (dto.Longitude.HasValue)        p.Longitude     = dto.Longitude;
            if (dto.AddressText is not null)   p.AddressText   = dto.AddressText;
            p.UpdatedAt = DateTime.UtcNow;

            await db.SaveChangesAsync();
            return ToDto(p);
        }
    }

    private async Task<Pharmacy?> GetOwnedPharmacy(int pharmacyId, int ownerUserId)
    {
        var owner = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == ownerUserId);
        if (owner is null) return null;
        return await db.Pharmacies.Include(p => p.Photos)
            .FirstOrDefaultAsync(p => p.PharmacyId == pharmacyId && p.OwnerId == owner.OwnerId);
    }

    private static PharmacyResponseDto ToDto(Pharmacy p) => new(
        p.PharmacyId, p.Name, p.Phone, p.Description, p.LicenseNumber,
        p.Latitude, p.Longitude, p.AddressText,
        p.CoverPhotoUrl, p.AverageRating, p.TotalRatings,
        p.Photos?.Select(ph => ph.ImageUrl).ToList() ?? []);
}
