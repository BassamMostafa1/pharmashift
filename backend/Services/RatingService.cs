using Microsoft.EntityFrameworkCore;
using PharmaShift.API.Data;
using PharmaShift.API.DTOs;
using PharmaShift.API.Models;

namespace PharmaShift.API.Services;

// Service for submitting and calculating user ratings after shift completion
public interface IRatingService
{
    Task<bool> SubmitAsync(int raterUserId, SubmitRatingDto dto);
    Task<List<RatingResponseDto>> GetForUserAsync(int userId);
}

public class RatingService(AppDbContext db, IAuditService audit) : IRatingService
{
    public async Task<bool> SubmitAsync(int raterUserId, SubmitRatingDto dto)
    {
        // Verify the application exists and is completed
        var app = await db.ShiftApplications
            .Include(a => a.Shift).ThenInclude(s => s.Pharmacy)
            .Include(a => a.Pharmacist)
            .FirstOrDefaultAsync(a => a.ApplicationId == dto.ApplicationId
                                   && a.Status == "Completed");
        if (app is null) throw new Exception("Rating is only allowed for completed shifts.");

        // Check already rated
        if (await db.Ratings.AnyAsync(r =>
            r.ApplicationId == dto.ApplicationId && r.RaterUserId == raterUserId))
            throw new Exception("You have already rated this application.");

        var rating = new Rating
        {
            ApplicationId = dto.ApplicationId,
            RaterUserId   = raterUserId,
            RateeId       = dto.RateeId,
            Score         = dto.Score,
            Comment       = dto.Comment
        };
        db.Ratings.Add(rating);

        // Update the ratee's average rating
        var rateePharmacist = await db.Pharmacists.FirstOrDefaultAsync(p => p.UserId == dto.RateeId);
        if (rateePharmacist is not null)
        {
            var total = rateePharmacist.TotalRatings + 1;
            rateePharmacist.AverageRating =
                Math.Round((rateePharmacist.AverageRating * rateePharmacist.TotalRatings + dto.Score) / total, 2);
            rateePharmacist.TotalRatings = total;
        }
        else
        {
            var rateeOwner = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == dto.RateeId);
            if (rateeOwner is not null)
            {
                var pharmacy = await db.Pharmacies.FirstOrDefaultAsync(p => p.PharmacyId == app.Shift.PharmacyId);
                if (pharmacy is not null)
                {
                    var total = pharmacy.TotalRatings + 1;
                    pharmacy.AverageRating = Math.Round((pharmacy.AverageRating * pharmacy.TotalRatings + dto.Score) / total, 2);
                    pharmacy.TotalRatings = total;
                }
            }
        }

        await db.SaveChangesAsync();
        await audit.LogAsync(raterUserId, "Rate", "Rating", rating.RatingId, $"Score: {dto.Score} to User: {dto.RateeId}");
        return true;
    }

    public async Task<List<RatingResponseDto>> GetForUserAsync(int userId)
    {
        var ratings = await db.Ratings
            .Include(r => r.Rater).ThenInclude(u => u.Pharmacist)
            .Include(r => r.Rater).ThenInclude(u => u.PharmacyOwner)
            .Where(r => r.RateeId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        return ratings.Select(r => new RatingResponseDto(
            r.RatingId,
            r.RaterUserId,
            r.Rater?.Pharmacist?.FullName ?? r.Rater?.PharmacyOwner?.FullName ?? "Unknown",
            r.Score,
            r.Comment,
            r.CreatedAt.ToString("yyyy-MM-dd")
        )).ToList();
    }
}
