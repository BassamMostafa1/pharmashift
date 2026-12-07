using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using PharmaShift.API.Data;
using PharmaShift.API.DTOs;
using PharmaShift.API.Models;
using PharmaShift.API.Helpers;

namespace PharmaShift.API.Services;

// Service responsible for managing shift applications, invitations, and status workflows
public interface IAppService
{
    Task<ShiftApplication?> ApplyAsync(int pharmacistUserId, int shiftId);
    Task<bool>              UpdateStatusAsync(int applicationId, string status, int ownerUserId);
    Task<bool>              WithdrawAsync(int applicationId, int pharmacistUserId);
    Task<bool>              CancelAsync(int applicationId, int userId);
    Task<ShiftApplication?> InviteAsync(int ownerUserId, int shiftId, int pharmacistId);
    Task<bool>              AcceptInviteAsync(int applicationId, int pharmacistUserId);
    Task<bool>              RejectInviteAsync(int applicationId, int pharmacistUserId);
    Task<List<int>>         GetInvitedPharmacistIdsAsync(int shiftId, int ownerUserId);
    Task<List<ApplicationResponseDto>> GetByPharmacistAsync(int pharmacistUserId);
    Task<List<ApplicationResponseDto>> GetByShiftAsync(int shiftId, int ownerUserId);
}

public class ApplicationService(AppDbContext db, IMatchService match, ILogger<ApplicationService> logger, IAuditService audit) : IAppService
{
    // Process a pharmacist's application for an open shift, including validation and scoring
    public async Task<ShiftApplication?> ApplyAsync(int pharmacistUserId, int shiftId)
    {
        logger.LogInformation("Pharmacist {UserId} attempting to apply for shift {ShiftId}", pharmacistUserId, shiftId);
        var pharmacist = await db.Pharmacists
            .Include(p => p.Availability)
            .FirstOrDefaultAsync(p => p.UserId == pharmacistUserId);
        if (pharmacist is null) return null;

        var shift = await db.Shifts
            .Include(s => s.Pharmacy)
            .FirstOrDefaultAsync(s => s.ShiftId == shiftId);
        if (shift is null) throw new Exception("Shift not found.");
        if (shift.Status != "Open") throw new Exception("Shift is not open");

        // Regulatory check: Pharmacist MUST have a verified license to work
        if (pharmacist.LicenseStatus != "Approved")
            throw new Exception("License not approved");

        // Prevent duplicate application
        if (await db.ShiftApplications.AnyAsync(a =>
            a.ShiftId == shiftId && a.PharmacistId == pharmacist.PharmacistId && a.Status != "Withdrawn"))
            throw new Exception("You already applied");

        // Integrity check: Prevent pharmacists from taking shifts that conflict with existing commitments
        var hasOverlap = await db.ShiftApplications
            .Include(a => a.Shift)
            .AnyAsync(a => a.PharmacistId == pharmacist.PharmacistId 
                        && (a.Status == "Confirmed" || a.Status == "Completed")
                        && a.Shift.ShiftDate == shift.ShiftDate
                        && shift.StartTime < a.Shift.EndTime 
                        && shift.EndTime > a.Shift.StartTime);

        if (hasOverlap)
        {
            logger.LogWarning("Overlap detected for Pharmacist {UserId} on {Date}", pharmacistUserId, shift.ShiftDate);
            throw new Exception("You have overlapping shifts");
        }

        // Fetch global average for fair new user scoring
        var globalAvg = await db.Ratings.AnyAsync() ? await db.Ratings.AverageAsync(r => (double)r.Score) : 3.5;

        // Generate AI match score to assist owner decision making
        var app = new ShiftApplication
        {
            ShiftId      = shiftId,
            PharmacistId = pharmacist.PharmacistId,
            Status       = "Applied",
            MatchScore   = Math.Round(match.Calculate(pharmacist, shift, globalAvg), 1)
        };

        db.ShiftApplications.Add(app);
        await db.SaveChangesAsync();
        await audit.LogAsync(pharmacistUserId, "Applied", "Shift", shiftId, "Pharmacist applied for shift");
        logger.LogInformation("Application submitted successfully: ID {AppId} for Shift {ShiftId}", app.ApplicationId, shiftId);
        return app;
    }

    // Proactively invite a pharmacist to a shift, bypassing the standard application phase
    public async Task<ShiftApplication?> InviteAsync(int ownerUserId, int shiftId, int pharmacistId)
    {
        var owner = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == ownerUserId);
        if (owner is null) return null;

        var shift = await db.Shifts
            .Include(s => s.Pharmacy)
            .FirstOrDefaultAsync(s => s.ShiftId == shiftId && s.Pharmacy.OwnerId == owner.OwnerId);
        if (shift is null || shift.Status != "Open") throw new Exception("Shift not found or not open");

        var pharmacist = await db.Pharmacists
            .Include(p => p.User)
            .Include(p => p.Availability)
            .FirstOrDefaultAsync(p => p.PharmacistId == pharmacistId);
        if (pharmacist is null) throw new Exception("Pharmacist not found");

        if (await db.ShiftApplications.AnyAsync(a => a.ShiftId == shiftId && a.PharmacistId == pharmacistId))
            throw new Exception("Pharmacist has already applied or been invited");

        // Fetch global average for fair new user scoring
        var globalAvg = await db.Ratings.AnyAsync() ? await db.Ratings.AverageAsync(r => (double)r.Score) : 3.5;

        var app = new ShiftApplication
        {
            ShiftId = shiftId,
            PharmacistId = pharmacistId,
            Status = "Invited",
            AppliedAt = DateTime.UtcNow,
            MatchScore = Math.Round(match.Calculate(pharmacist, shift, globalAvg), 1)
        };

        db.ShiftApplications.Add(app);

        // Notify the pharmacist of the new opportunity
        var notification = new Notification
        {
            UserId = pharmacist.UserId,
            Title = "Shift Invitation",
            Body = $"You have been invited to work a shift at {shift.Pharmacy.Name} on {shift.ShiftDate}",
            Type = "Invite"
        };
        db.Notifications.Add(notification);

        await db.SaveChangesAsync();
        await audit.LogAsync(ownerUserId, "Invited", "Shift", shiftId, $"Owner invited Pharmacist {pharmacistId}");
        return app;
    }

    // Transition application through its lifecycle (Applied -> Confirmed -> Completed)
    public async Task<bool> UpdateStatusAsync(int applicationId, string status, int ownerUserId)
    {
        var owner = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == ownerUserId);
        if (owner is null) return false;

        // Use serializable transaction to prevent race conditions during shift confirmation
        using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        try
        {
            var app = await db.ShiftApplications
                .Include(a => a.Shift).ThenInclude(s => s.Pharmacy)
                .FirstOrDefaultAsync(a => a.ApplicationId == applicationId
                                       && a.Shift.Pharmacy.OwnerId == owner.OwnerId);
            if (app is null) return false;

            if (app.Shift.Status == "Completed") throw new Exception("Cannot modify a completed shift.");
            if (app.Status == status) return true;

            var oldStatus = app.Status;
            app.Status    = status;
            app.UpdatedAt = DateTime.UtcNow;

            // If owner confirms this pharmacist:
            if (status == "Confirmed")
            {
                // Double-check availability inside transaction to prevent double-booking
                var currentShift = await db.Shifts.FindAsync(app.ShiftId);
                if (currentShift == null || currentShift.Status == "Confirmed")
                    throw new Exception("Shift is no longer available or already confirmed.");

                // Re-validate overlaps in case pharmacist accepted another shift in parallel
                var hasOverlap = await db.ShiftApplications
                    .Include(a => a.Shift)
                    .AnyAsync(o => o.PharmacistId == app.PharmacistId 
                                && (o.Status == "Confirmed" || o.Status == "Completed")
                                && o.Shift.ShiftDate == app.Shift.ShiftDate
                                && app.Shift.StartTime < o.Shift.EndTime
                                && app.Shift.EndTime > o.Shift.StartTime
                                && o.ApplicationId != applicationId);

                if (hasOverlap)
                    throw new Exception("Pharmacist has an overlapping confirmed shift.");

                app.Shift.Status               = "Confirmed";
                app.Shift.AcceptedPharmacistId = app.PharmacistId;
                app.Shift.UpdatedAt            = DateTime.UtcNow;

                // Bulk-reject all other candidates as the shift is now filled
                var others = await db.ShiftApplications
                    .Where(a => a.ShiftId == app.ShiftId && a.ApplicationId != applicationId && a.Status == "Applied")
                    .ToListAsync();
                others.ForEach(a => a.Status = "Rejected");

                db.Notifications.Add(new Notification
                {
                    UserId = (await db.Pharmacists.FindAsync(app.PharmacistId))!.UserId,
                    Title  = "Shift Accepted",
                    Body   = $"Your application for the shift on {app.Shift.ShiftDate} has been accepted.",
                    Type   = "ApplicationAccepted"
                });
            }
            else if (status == "Rejected")
            {
                db.Notifications.Add(new Notification
                {
                    UserId = (await db.Pharmacists.FindAsync(app.PharmacistId))!.UserId,
                    Title  = "Application Update",
                    Body   = $"Your application for the shift on {app.Shift.ShiftDate} was not selected.",
                    Type   = "ApplicationRejected"
                });
            }
            else if (status == "Completed")
            {
                if (oldStatus != "Confirmed") return false;
                app.Shift.Status    = "Completed";
                app.Shift.UpdatedAt = DateTime.UtcNow;
                var pharmacist = await db.Pharmacists.FindAsync(app.PharmacistId);
                if (pharmacist is not null)
                {
                    db.Notifications.Add(new Notification
                    {
                        UserId = pharmacist.UserId,
                        Title  = "Shift Completed",
                        Body   = $"Your shift on {app.Shift.ShiftDate} has been marked as completed.",
                        Type   = "ShiftCompleted"
                    });
                }
            }

            await db.SaveChangesAsync();
            await audit.LogAsync(ownerUserId, status, "Application", applicationId, $"Status changed from {oldStatus} to {status}");
            await transaction.CommitAsync();
            logger.LogInformation("Application {AppId} updated to {Status} by Owner {Owner}", applicationId, status, ownerUserId);
            return true;
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    // Allow a pharmacist to withdraw their application before it's confirmed
    public async Task<bool> WithdrawAsync(int applicationId, int pharmacistUserId)
    {
        var pharmacist = await db.Pharmacists.FirstOrDefaultAsync(p => p.UserId == pharmacistUserId);
        if (pharmacist is null) return false;

        var app = await db.ShiftApplications
            .Include(a => a.Shift)
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId
                                   && a.PharmacistId == pharmacist.PharmacistId);
        
        if (app is null) return false;
        
        // If it's just applied, it's a simple withdrawal
        if (app.Status == "Applied" || app.Status == "Invited")
        {
            app.Status = "Withdrawn";
            app.UpdatedAt = DateTime.UtcNow;
        }
        // If it's already confirmed, it's a cancellation that affects the shift
        else if (app.Status == "Confirmed")
        {
            app.Status = "Withdrawn";
            app.Shift.Status = "Cancelled";
            app.Shift.UpdatedAt = DateTime.UtcNow;
            
            // Notify the owner
            var pharmacy = await db.Pharmacies.Include(p => p.Owner).FirstOrDefaultAsync(p => p.PharmacyId == app.Shift.PharmacyId);
            if (pharmacy?.Owner != null)
            {
                db.Notifications.Add(new Notification
                {
                    UserId = pharmacy.Owner.UserId,
                    Title = "Shift Cancelled by Pharmacist",
                    Body = $"Pharmacist {pharmacist.FullName} has cancelled their confirmed shift on {app.Shift.ShiftDate}.",
                    Type = "ShiftCancelled"
                });
            }
        }
        else return false;

        await db.SaveChangesAsync();
        await audit.LogAsync(pharmacistUserId, "Withdraw", "Application", applicationId, "Pharmacist withdrew/cancelled application");
        return true;
    }

    // Owner or Pharmacist cancels a confirmed application/shift
    public async Task<bool> CancelAsync(int applicationId, int userId)
    {
        var user = await db.Users
            .Include(u => u.Pharmacist)
            .Include(u => u.PharmacyOwner)
            .FirstOrDefaultAsync(u => u.UserId == userId);
        if (user is null) return false;

        var app = await db.ShiftApplications
            .Include(a => a.Shift).ThenInclude(s => s.Pharmacy).ThenInclude(p => p.Owner)
            .Include(a => a.Pharmacist)
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId);
        
        if (app is null) return false;

        bool isPharmacist = user.Role == "Pharmacist" && user.Pharmacist?.PharmacistId == app.PharmacistId;
        bool isOwner = user.Role == "Owner" && user.PharmacyOwner?.OwnerId == app.Shift.Pharmacy.OwnerId;

        if (!isPharmacist && !isOwner) return false;

        // Mark shift as cancelled
        app.Shift.Status = "Cancelled";
        app.Shift.UpdatedAt = DateTime.UtcNow;
        
        // Mark application as withdrawn/cancelled
        app.Status = isPharmacist ? "Withdrawn" : "Rejected";
        app.UpdatedAt = DateTime.UtcNow;

        // Notify the other party
        if (isPharmacist)
        {
            db.Notifications.Add(new Notification
            {
                UserId = app.Shift.Pharmacy.Owner.UserId,
                Title = "Shift Cancelled",
                Body = $"Pharmacist {app.Pharmacist.FullName} cancelled the shift on {app.Shift.ShiftDate}.",
                Type = "ShiftCancelled"
            });
        }
        else
        {
            db.Notifications.Add(new Notification
            {
                UserId = app.Pharmacist.UserId,
                Title = "Shift Cancelled",
                Body = $"The pharmacy cancelled your shift on {app.Shift.ShiftDate}.",
                Type = "ShiftCancelled"
            });
        }

        await db.SaveChangesAsync();
        await audit.LogAsync(userId, "Cancel", "Shift", app.ShiftId, $"Shift cancelled by {user.Role}");
        return true;
    }

    // Convert an 'Invited' application into 'Applied' when a pharmacist accepts an invitation
    public async Task<bool> AcceptInviteAsync(int applicationId, int pharmacistUserId)
    {
        var pharmacist = await db.Pharmacists.FirstOrDefaultAsync(p => p.UserId == pharmacistUserId);
        if (pharmacist is null) return false;

        var app = await db.ShiftApplications
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId
                                   && a.PharmacistId == pharmacist.PharmacistId
                                   && a.Status == "Invited");
        if (app is null) return false;

        app.Status = "Applied";
        app.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        await audit.LogAsync(pharmacistUserId, "AcceptedInvite", "Shift", app.ShiftId, "Pharmacist accepted shift invitation");
        return true;
    }

    public async Task<bool> RejectInviteAsync(int applicationId, int pharmacistUserId)
    {
        var pharmacist = await db.Pharmacists.FirstOrDefaultAsync(p => p.UserId == pharmacistUserId);
        if (pharmacist is null) return false;

        var app = await db.ShiftApplications
            .Include(a => a.Shift).ThenInclude(s => s.Pharmacy)
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId
                                   && a.PharmacistId == pharmacist.PharmacistId
                                   && a.Status == "Invited");
        if (app is null) return false;

        app.Status = "Rejected";
        app.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        await audit.LogAsync(pharmacistUserId, "RejectedInvite", "Shift", app.ShiftId, "Pharmacist rejected shift invitation");
        return true;
    }

    public async Task<List<int>> GetInvitedPharmacistIdsAsync(int shiftId, int ownerUserId)
    {
        var owner = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == ownerUserId);
        if (owner is null) return [];

        return await db.ShiftApplications
            .Where(a => a.ShiftId == shiftId
                     && a.Shift.Pharmacy.OwnerId == owner.OwnerId
                     && (a.Status == "Invited" || a.Status == "Applied" || a.Status == "Confirmed"))
            .Select(a => a.PharmacistId)
            .ToListAsync();
    }

    public async Task<List<ApplicationResponseDto>> GetByPharmacistAsync(int pharmacistUserId)
    {
        var pharmacist = await db.Pharmacists.FirstOrDefaultAsync(p => p.UserId == pharmacistUserId);
        if (pharmacist is null) return [];

        var apps = await db.ShiftApplications
            .Include(a => a.Shift).ThenInclude(s => s.Pharmacy).ThenInclude(p => p.Owner)
            .Include(a => a.Pharmacist)
            .Where(a => a.PharmacistId == pharmacist.PharmacistId)
            .OrderByDescending(a => a.AppliedAt)
            .ToListAsync();

        var appIds = apps.Select(a => a.ApplicationId).ToList();
        var ratedIds = await db.Ratings
            .Where(r => r.RaterUserId == pharmacistUserId && appIds.Contains(r.ApplicationId))
            .Select(r => r.ApplicationId)
            .ToListAsync();

        return apps.Select(a => ToDto(a, ratedIds.Contains(a.ApplicationId))).ToList();
    }

    public async Task<List<ApplicationResponseDto>> GetByShiftAsync(int shiftId, int ownerUserId)
    {
        var owner = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == ownerUserId);
        if (owner is null) return [];

        var apps = await db.ShiftApplications
            .Include(a => a.Shift).ThenInclude(s => s.Pharmacy).ThenInclude(p => p.Owner)
            .Include(a => a.Pharmacist)
            .Where(a => a.ShiftId == shiftId && a.Shift.Pharmacy.OwnerId == owner.OwnerId)
            .OrderByDescending(a => a.MatchScore)
            .ToListAsync();

        var appIds = apps.Select(a => a.ApplicationId).ToList();
        var ratedIds = await db.Ratings
            .Where(r => r.RaterUserId == ownerUserId && appIds.Contains(r.ApplicationId))
            .Select(r => r.ApplicationId)
            .ToListAsync();

        return apps.Select(a => ToDto(a, ratedIds.Contains(a.ApplicationId))).ToList();
    }

    private static ApplicationResponseDto ToDto(ShiftApplication a, bool isRatedByMe = false) => new(
        a.ApplicationId,
        a.ShiftId,
        a.Shift.ShiftDate.ToString("yyyy-MM-dd"),
        a.Shift.StartTime.ToString("HH:mm"),
        a.Shift.EndTime.ToString("HH:mm"),
        a.Shift.PayAmount,
        a.Shift.Pharmacy?.Name ?? "",
        a.Shift.Pharmacy?.AddressText ?? "",
        a.PharmacistId,
        a.Pharmacist?.FullName ?? "",
        a.Status,
        a.MatchScore,
        a.AppliedAt.ToString("yyyy-MM-dd HH:mm"),
        a.Pharmacist?.UserId ?? 0,
        a.Shift.Pharmacy?.Owner?.UserId ?? 0,
        isRatedByMe,
        (a.Pharmacist?.Latitude.HasValue == true && a.Shift.Pharmacy?.Latitude.HasValue == true)
            ? GeoUtils.HaversineKm(a.Pharmacist.Latitude.Value, a.Pharmacist.Longitude!.Value,
                                a.Shift.Pharmacy.Latitude.Value, a.Shift.Pharmacy.Longitude!.Value)
            : null,
        a.Shift.Pharmacy?.Latitude,
        a.Shift.Pharmacy?.Longitude
    );
}
