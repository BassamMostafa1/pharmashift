using Microsoft.EntityFrameworkCore;
using PharmaShift.API.Data;
using PharmaShift.API.DTOs;
using PharmaShift.API.Models;

namespace PharmaShift.API.Services;

// Service for administrative tasks, user management, and system insights
public interface IAdminService
{
    Task<AdminStatsDto> GetStatsAsync();
    Task<List<AdminUserDto>> GetUsersAsync(string? role, string? search);
    Task<bool> BanUserAsync(int userId);
    Task<bool> UnbanUserAsync(int userId);
    Task<List<LicenseReviewDto>> GetLicensesAsync(string? status);
    Task<bool> ReviewLicenseAsync(int pharmacistId, ReviewLicenseDto dto);
    Task<List<AuditLogDto>> GetAuditLogsAsync(string? role, string? action);
    Task<AdminInsightsDto> GetInsightsAsync();
    Task<List<ShiftResponseDto>> GetAllShiftsAsync();
}

public class AdminService(AppDbContext db) : IAdminService
{
    public async Task<AdminStatsDto> GetStatsAsync()
    {
        var now = DateTime.UtcNow;
        var monthStart = new DateTime(now.Year, now.Month, 1);

        var avgMatchScore = await db.ShiftApplications
            .Where(a => a.Status == "Confirmed" || a.Status == "Completed")
            .AverageAsync(a => (double?)a.MatchScore) ?? 0.0;

        // 1. Applications per Day (Last 7 days)
        var sevenDaysAgo = now.AddDays(-7).Date;
        var appsGrouped = await db.ShiftApplications
            .Where(a => a.AppliedAt >= sevenDaysAgo)
            .GroupBy(a => a.AppliedAt.Date)
            .Select(g => new { Date = g.Key, Count = (double)g.Count() })
            .ToListAsync();
        
        var appsPerDay = Enumerable.Range(0, 7)
            .Select(i => now.AddDays(-6 + i).Date)
            .Select(d => new ChartDataDto(d.ToString("ddd"), appsGrouped.FirstOrDefault(x => x.Date == d)?.Count ?? 0))
            .ToList();

        // 2. Ratings Distribution (1-5 Stars)
        var ratingsGrouped = await db.Ratings
            .GroupBy(r => r.Score)
            .Select(g => new { Score = g.Key, Count = (double)g.Count() })
            .ToListAsync();
        
        var ratingsDist = Enumerable.Range(1, 5).Reverse()
            .Select(s => new ChartDataDto($"{s} Stars", ratingsGrouped.FirstOrDefault(x => x.Score == s)?.Count ?? 0))
            .ToList();

        // 3. Shifts Created per Week (Last 4 weeks)
        var shiftsPerWeek = new List<ChartDataDto>();
        for (int i = 3; i >= 0; i--)
        {
            var start = now.AddDays(-(i + 1) * 7);
            var end = now.AddDays(-i * 7);
            var count = await db.Shifts.CountAsync(s => s.CreatedAt >= start && s.CreatedAt < end);
            
            string label = i switch {
                0 => "This Week",
                1 => "Last Week",
                2 => "2 Weeks Ago",
                3 => "3 Weeks Ago",
                _ => $"Week {4-i}"
            };
            
            shiftsPerWeek.Add(new ChartDataDto(label, count));
        }

        return new AdminStatsDto(
            await db.Users.CountAsync(),
            await db.Pharmacists.CountAsync(),
            await db.PharmacyOwners.CountAsync(),
            await db.Pharmacists.CountAsync(p => p.LicenseStatus == "Pending"),
            await db.Shifts.CountAsync(s => s.Status == "Open" || s.Status == "Confirmed"),
            await db.Shifts.CountAsync(),
            await db.ShiftApplications.CountAsync(),
            await db.ShiftApplications.CountAsync(a => a.AppliedAt >= monthStart),
            await db.Shifts.CountAsync(s => s.Status == "Completed"),
            Math.Round(avgMatchScore, 1),
            appsPerDay,
            ratingsDist,
            shiftsPerWeek
        );
    }

    public async Task<List<AdminUserDto>> GetUsersAsync(string? role, string? search)
    {
        var query = db.Users
            .Include(u => u.Pharmacist)
            .Include(u => u.PharmacyOwner)
            .AsQueryable();

        if (!string.IsNullOrEmpty(role))
            query = query.Where(u => u.Role == role);

        if (!string.IsNullOrEmpty(search))
            query = query.Where(u => u.Email.Contains(search));

        var users = await query.OrderByDescending(u => u.CreatedAt).ToListAsync();

        return users.Select(u => new AdminUserDto(
            u.UserId, u.Email, u.Role, u.IsActive, u.IsBanned,
            u.CreatedAt.ToString("yyyy-MM-dd"),
            u.Role == "Pharmacist" ? u.Pharmacist?.FullName ?? ""
                : u.Role == "Owner" ? u.PharmacyOwner?.FullName ?? "" : "Admin",
            u.Pharmacist?.LicenseStatus
        )).ToList();
    }

    public async Task<bool> BanUserAsync(int userId)
    {
        var user = await db.Users.FindAsync(userId);
        if (user is null) return false;
        user.IsBanned = true;
        await db.SaveChangesAsync();
        return true;
    }

    public async Task<bool> UnbanUserAsync(int userId)
    {
        var user = await db.Users.FindAsync(userId);
        if (user is null) return false;
        user.IsBanned = false;
        await db.SaveChangesAsync();
        return true;
    }

    public async Task<List<LicenseReviewDto>> GetLicensesAsync(string? status)
    {
        var query = db.Pharmacists
            .Include(p => p.User)
            .Include(p => p.Courses)
            .AsQueryable();

        if (!string.IsNullOrEmpty(status))
            query = query.Where(p => p.LicenseStatus == status);
        else
            query = query.Where(p => p.LicenseImageUrl != null);

        var list = await query.OrderBy(p => p.CreatedAt).ToListAsync();

        return list.Select(p => new LicenseReviewDto(
            p.PharmacistId, p.FullName, p.User.Email,
            p.LicenseNumber, p.LicenseImageUrl, p.LicenseStatus,
            p.LicenseRejectionReason,
            p.CreatedAt.ToString("yyyy-MM-dd"),
            p.Courses?.Select(c => new CourseDto(
                c.CertId, c.CourseName, c.ImageUrl,
                c.UploadedAt.ToString("yyyy-MM-dd"))).ToList() ?? []
        )).ToList();
    }

    public async Task<bool> ReviewLicenseAsync(int pharmacistId, ReviewLicenseDto dto)
    {
        var p = await db.Pharmacists
            .Include(x => x.User)
            .FirstOrDefaultAsync(x => x.PharmacistId == pharmacistId);
        if (p is null) return false;

        if (dto.Action.ToLower() == "approve")
        {
            p.LicenseStatus           = "Approved";
            p.LicenseRejectionReason  = null;
            db.Notifications.Add(new Notification
            {
                UserId = p.UserId,
                Title  = "License Approved",
                Body   = "Your license has been verified. You can now apply for shifts!",
                Type   = "LicenseApproved"
            });
        }
        else if (dto.Action.ToLower() == "reject")
        {
            p.LicenseStatus          = "Rejected";
            p.LicenseRejectionReason = dto.RejectionReason;
            db.Notifications.Add(new Notification
            {
                UserId = p.UserId,
                Title  = "License Review Update",
                Body   = $"Your license was not approved. Reason: {dto.RejectionReason}",
                Type   = "LicenseRejected"
            });
        }
        else return false;

        p.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return true;
    }

    public async Task<List<AuditLogDto>> GetAuditLogsAsync(string? role, string? action)
    {
        var query = db.AuditLogs
            .Include(x => x.User)
            .ThenInclude(u => u.Pharmacist)
            .Include(x => x.User)
            .ThenInclude(u => u.PharmacyOwner)
            .AsQueryable();

        if (!string.IsNullOrEmpty(role))
            query = query.Where(x => x.User!.Role == role);

        if (!string.IsNullOrEmpty(action))
            query = query.Where(x => x.Action == action);

        var list = await query.OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync();

        return list.Select(x => new AuditLogDto(
            x.AuditLogId, x.UserId, 
            x.User?.Role == "Admin" ? "Admin" : 
            (x.User?.Role == "Pharmacist" ? x.User.Pharmacist?.FullName ?? "Pharmacist" : x.User?.PharmacyOwner?.FullName ?? "Owner"),
            x.Action, x.Entity, x.EntityId, x.Details, x.CreatedAt.ToString("yyyy-MM-dd HH:mm:ss")
        )).ToList();
    }

    public async Task<AdminInsightsDto> GetInsightsAsync()
    {
        var now = DateTime.UtcNow;
        var today = now.Date;

        // 1. Most active user today
        var topUser = await db.AuditLogs
            .Where(x => x.CreatedAt >= today)
            .GroupBy(x => x.UserId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .OrderByDescending(x => x.Count)
            .FirstOrDefaultAsync();

        string mostActiveName = "None";
        if (topUser?.UserId != null)
        {
            var u = await db.Users.FindAsync(topUser.UserId);
            mostActiveName = u?.Email ?? "System";
        }

        // 2. Peak hour for applications (ever)
        var peakHour = await db.ShiftApplications
            .GroupBy(x => x.AppliedAt.Hour)
            .Select(g => new { Hour = g.Key, Count = g.Count() })
            .OrderByDescending(x => x.Count)
            .FirstOrDefaultAsync();

        string peakHourStr = peakHour != null ? $"{peakHour.Hour}:00" : "N/A";

        // 3. Top rated pharmacist
        var topPharmacist = await db.Pharmacists
            .OrderByDescending(x => x.AverageRating)
            .ThenByDescending(x => x.TotalRatings)
            .FirstOrDefaultAsync();
        
        string topPharmaName = topPharmacist?.FullName ?? "N/A";

        // 4. Alerts
        var alerts = new List<AdminAlertDto>();

        // Alert: High applications today (> 50)
        var appsToday = await db.ShiftApplications.CountAsync(x => x.AppliedAt >= today);
        if (appsToday > 50) alerts.Add(new AdminAlertDto("Critical", "Unusually high application volume today!"));

        // Alert: Open shifts with no applicants (> 3 days old)
        var threeDaysAgo = DateOnly.FromDateTime(now.AddDays(-3));
        var stagnantShifts = await db.Shifts
            .CountAsync(s => s.Status == "Open" && s.ShiftDate <= threeDaysAgo && !s.Applications.Any());
        if (stagnantShifts > 0) alerts.Add(new AdminAlertDto("Warning", $"{stagnantShifts} open shifts have no applicants and are expiring soon."));

        // Alert: Pending licenses (> 10)
        var pending = await db.Pharmacists.CountAsync(p => p.LicenseStatus == "Pending");
        if (pending > 10) alerts.Add(new AdminAlertDto("Warning", $"{pending} licenses are awaiting review."));

        return new AdminInsightsDto(mostActiveName, peakHourStr, topPharmaName, alerts);
    }

    public async Task<List<ShiftResponseDto>> GetAllShiftsAsync()
    {
        var shifts = await db.Shifts
            .Include(s => s.Pharmacy)
            .Include(s => s.Applications)
            .OrderByDescending(s => s.ShiftDate)
            .ThenByDescending(s => s.StartTime)
            .ToListAsync();

        return shifts.Select(s => new ShiftResponseDto(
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
            null
        )).ToList();
    }
}
