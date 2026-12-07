using Microsoft.EntityFrameworkCore;
using PharmaShift.API.Models;

namespace PharmaShift.API.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
public DbSet<User> Users { get; set; } = null!;
public DbSet<Pharmacist> Pharmacists { get; set; } = null!;
public DbSet<CourseCertificate> CourseCertificates { get; set; } = null!;
public DbSet<PharmacistAvailability> PharmacistAvailability { get; set; } = null!;
public DbSet<PharmacyOwner> PharmacyOwners { get; set; } = null!;
public DbSet<Pharmacy> Pharmacies { get; set; } = null!;
public DbSet<PharmacyPhoto> PharmacyPhotos { get; set; } = null!;
public DbSet<Shift> Shifts { get; set; } = null!;
public DbSet<ShiftApplication> ShiftApplications { get; set; } = null!;
public DbSet<Message> Messages { get; set; } = null!;
public DbSet<Notification> Notifications { get; set; } = null!;
public DbSet<Rating> Ratings { get; set; } = null!;
public DbSet<AuditLog> AuditLogs { get; set; } = null!;

protected override void OnModelCreating(ModelBuilder mb)
{
    // ── Primary Keys ───────────────────────────────────
    mb.Entity<User>().HasKey(x => x.UserId);
    mb.Entity<Pharmacist>().HasKey(x => x.PharmacistId);
    mb.Entity<PharmacyOwner>().HasKey(x => x.OwnerId);
    mb.Entity<Pharmacy>().HasKey(x => x.PharmacyId);
    mb.Entity<PharmacyPhoto>().HasKey(x => x.PhotoId);
    mb.Entity<Shift>().HasKey(x => x.ShiftId);
    mb.Entity<ShiftApplication>().HasKey(x => x.ApplicationId);
    mb.Entity<Message>().HasKey(x => x.MessageId);
    mb.Entity<Notification>().HasKey(x => x.NotificationId);
    mb.Entity<Rating>().HasKey(x => x.RatingId);
    mb.Entity<CourseCertificate>().HasKey(x => x.CertId);
    mb.Entity<PharmacistAvailability>().HasKey(x => x.AvailabilityId);

    // ── User Relations ─────────────────────────────────
    mb.Entity<Pharmacist>()
        .HasOne(p => p.User)
        .WithOne(u => u.Pharmacist)
        .HasForeignKey<Pharmacist>(p => p.UserId);

    mb.Entity<PharmacyOwner>()
        .HasOne(o => o.User)
        .WithOne(u => u.PharmacyOwner)
        .HasForeignKey<PharmacyOwner>(o => o.UserId);

    // ── Pharmacy Relations ─────────────────────────────
    mb.Entity<Pharmacy>()
        .HasOne(ph => ph.Owner)
        .WithMany(o => o.Pharmacies)
        .HasForeignKey(ph => ph.OwnerId);

    mb.Entity<PharmacyPhoto>()
        .HasOne(p => p.Pharmacy)
        .WithMany(ph => ph.Photos)
        .HasForeignKey(p => p.PharmacyId);

    // ── Shift Relations ────────────────────────────────
    mb.Entity<Shift>()
        .HasOne(s => s.Pharmacy)
        .WithMany(ph => ph.Shifts)
        .HasForeignKey(s => s.PharmacyId);

    mb.Entity<Shift>()
        .HasOne(s => s.AcceptedPharmacist)
        .WithMany()
        .HasForeignKey(s => s.AcceptedPharmacistId)
        .OnDelete(DeleteBehavior.NoAction);

    // ── Shift Applications ─────────────────────────────
    mb.Entity<ShiftApplication>()
        .HasIndex(a => new { a.ShiftId, a.PharmacistId })
        .IsUnique();

    mb.Entity<ShiftApplication>()
        .HasOne(a => a.Pharmacist)
        .WithMany(p => p.Applications)
        .HasForeignKey(a => a.PharmacistId)
        .OnDelete(DeleteBehavior.NoAction);

    mb.Entity<ShiftApplication>()
        .HasOne(a => a.Shift)
        .WithMany(s => s.Applications)
        .HasForeignKey(a => a.ShiftId);

    // ── Pharmacist Availability ───────────────────────
    mb.Entity<PharmacistAvailability>()
        .HasIndex(a => new { a.PharmacistId, a.DayOfWeek })
        .IsUnique();

    mb.Entity<PharmacistAvailability>()
        .HasOne(a => a.Pharmacist)
        .WithMany(p => p.Availability)
        .HasForeignKey(a => a.PharmacistId);

    // ── Ratings ───────────────────────────────────────
    mb.Entity<Rating>()
        .HasOne(r => r.Application)
        .WithMany()
        .HasForeignKey(r => r.ApplicationId)
        .OnDelete(DeleteBehavior.NoAction);

    mb.Entity<Rating>()
        .HasOne(r => r.Rater)
        .WithMany()
        .HasForeignKey(r => r.RaterUserId)
        .OnDelete(DeleteBehavior.NoAction);

    mb.Entity<Rating>()
        .HasIndex(r => new { r.ApplicationId, r.RaterUserId })
        .IsUnique();

    // ── Messages ──────────────────────────────────────
    mb.Entity<Message>()
        .HasOne(m => m.Application)
        .WithMany(a => a.Messages)
        .HasForeignKey(m => m.ApplicationId);

    mb.Entity<Message>()
        .HasOne(m => m.Sender)
        .WithMany()
        .HasForeignKey(m => m.SenderUserId)
        .OnDelete(DeleteBehavior.NoAction);

    // ── Column Types ──────────────────────────────────
    mb.Entity<Shift>()
        .Property(s => s.PayAmount)
        .HasColumnType("decimal(10,2)");

    mb.Entity<ShiftApplication>()
        .Property(s => s.MatchScore)
        .HasColumnType("decimal(5,1)");

    // ── Global Filters (Soft Delete) ──────────────────
    mb.Entity<User>().HasQueryFilter(x => !x.IsDeleted);
    mb.Entity<Pharmacy>().HasQueryFilter(x => !x.IsDeleted);
    mb.Entity<Shift>().HasQueryFilter(x => !x.IsDeleted);
    mb.Entity<ShiftApplication>().HasQueryFilter(x => !x.IsDeleted);
}


}
