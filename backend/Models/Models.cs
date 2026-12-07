using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace PharmaShift.API.Models;

// ── User ──────────────────────────────────────────────────
public class User
{
    public int    UserId       { get; set; }
    [Required] public string Email        { get; set; } = "";
    [Required] public string PasswordHash { get; set; } = "";
    [Required] public string Role         { get; set; } = "";  // Role of the user: Pharmacist, Owner, or Admin
    public bool   IsActive  { get; set; } = true;
    public bool   IsBanned  { get; set; } = false;
    public bool   IsDeleted { get; set; } = false;
    public string? RefreshToken { get; set; }
    public DateTime? RefreshTokenExpiry { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Nav
    public Pharmacist?     Pharmacist     { get; set; }
    public PharmacyOwner?  PharmacyOwner  { get; set; }
}

// ── Pharmacist ────────────────────────────────────────────
public class Pharmacist
{
    public int    PharmacistId      { get; set; }
    public int    UserId            { get; set; }
    [Required] public string FullName  { get; set; } = "";
    public string? Phone             { get; set; }
    public string? Bio               { get; set; }
    public int    ExperienceYears    { get; set; } = 0;
    public string? ProfilePhotoUrl   { get; set; }

    // Location
    public double? Latitude   { get; set; }
    public double? Longitude  { get; set; }
    public string? AddressText { get; set; }

    // License
    public string? LicenseImageUrl        { get; set; }
    public string? LicenseNumber          { get; set; }
    public string  LicenseStatus          { get; set; } = "Pending"; // Status: Pending, Approved, or Rejected
    public string? LicenseRejectionReason { get; set; }

    // Rating
    public double AverageRating { get; set; } = 0;
    public int    TotalRatings  { get; set; } = 0;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Nav
    public User                        User          { get; set; } = null!;
    public ICollection<CourseCertificate> Courses    { get; set; } = [];
    public ICollection<PharmacistAvailability> Availability { get; set; } = [];
    public ICollection<ShiftApplication> Applications { get; set; } = [];
}

// ── CourseCertificate ─────────────────────────────────────
public class CourseCertificate
{
    [Key]
    public int    CertId       { get; set; }
    public int    PharmacistId { get; set; }
    [Required] public string CourseName { get; set; } = "";
    [Required] public string ImageUrl   { get; set; } = "";
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;

    public Pharmacist Pharmacist { get; set; } = null!;
}

// ── PharmacistAvailability ────────────────────────────────
public class PharmacistAvailability
{
    [Key]
    public int    AvailabilityId { get; set; }
    public int    PharmacistId   { get; set; }
    [Required] public string DayOfWeek  { get; set; } = "";  // Mon–Sun
    public bool   IsAvailable    { get; set; } = true;

    public Pharmacist Pharmacist { get; set; } = null!;
}

// ── PharmacyOwner ─────────────────────────────────────────
public class PharmacyOwner
{
    public int    OwnerId  { get; set; }
    public int    UserId   { get; set; }
    [Required] public string FullName { get; set; } = "";
    public string? Phone    { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public User               User       { get; set; } = null!;
    public ICollection<Pharmacy> Pharmacies { get; set; } = [];
}

// ── Pharmacy ──────────────────────────────────────────────
public class Pharmacy
{
    public int    PharmacyId    { get; set; }
    public int    OwnerId       { get; set; }
    [Required] public string Name { get; set; } = "";
    public string? Phone         { get; set; }
    public string? Description   { get; set; }
    public string? LicenseNumber { get; set; }

    // Location
    public double? Latitude    { get; set; }
    public double? Longitude   { get; set; }
    public string? AddressText { get; set; }

    public string? CoverPhotoUrl { get; set; }
    public double AverageRating  { get; set; } = 0;
    public int    TotalRatings   { get; set; } = 0;
    public bool   IsDeleted      { get; set; } = false;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Nav
    public PharmacyOwner        Owner   { get; set; } = null!;
    public ICollection<PharmacyPhoto> Photos  { get; set; } = [];
    public ICollection<Shift>   Shifts  { get; set; } = [];
}

// ── PharmacyPhoto ─────────────────────────────────────────
public class PharmacyPhoto
{
    [Key]
    public int    PhotoId    { get; set; }
    public int    PharmacyId { get; set; }
    [Required] public string ImageUrl { get; set; } = "";
    public bool   IsCover    { get; set; } = false;
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;

    public Pharmacy Pharmacy { get; set; } = null!;
}

// ── Shift ─────────────────────────────────────────────────
public class Shift
{
    public int      ShiftId            { get; set; }
    public int      PharmacyId         { get; set; }
    public DateOnly ShiftDate          { get; set; }
    public TimeOnly StartTime          { get; set; }
    public TimeOnly EndTime            { get; set; }
    public decimal  PayAmount          { get; set; }
    public int      MinExperienceYears { get; set; } = 0;
    public string?  Notes              { get; set; }
    public string   Status             { get; set; } = "Open"; // Shift lifecycle: Open, Confirmed, Completed, or Cancelled
    public int?     AcceptedPharmacistId { get; set; }
    public bool     IsDeleted            { get; set; } = false;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Nav
    public Pharmacy  Pharmacy     { get; set; } = null!;
    public Pharmacist? AcceptedPharmacist { get; set; }
    public ICollection<ShiftApplication> Applications { get; set; } = [];
}

// ── ShiftApplication ──────────────────────────────────────
public class ShiftApplication
{
    public int    ApplicationId { get; set; }
    public int    ShiftId       { get; set; }
    public int    PharmacistId  { get; set; }
    public string Status        { get; set; } = "Applied"; // Status: Applied, Invited, Confirmed, Rejected, Withdrawn, or Completed
    public double MatchScore    { get; set; } = 0;         // AI matching score (0-100) calculated based on location, rating, and availability
    public bool   IsDeleted     { get; set; } = false;
    public DateTime AppliedAt  { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt  { get; set; } = DateTime.UtcNow;

    // Nav
    public Shift      Shift      { get; set; } = null!;
    public Pharmacist Pharmacist { get; set; } = null!;
    public ICollection<Message> Messages { get; set; } = [];
}

// ── Message ───────────────────────────────────────────────
public class Message
{
    public int    MessageId     { get; set; }
    public int    ApplicationId { get; set; }
    public int    SenderUserId  { get; set; }
    public string MessageType   { get; set; } = "Text";  // Text | Image
    public string? Content      { get; set; }
    public string? ImageUrl     { get; set; }
    public bool   IsRead        { get; set; } = false;
    public DateTime SentAt     { get; set; } = DateTime.UtcNow;

    public ShiftApplication Application { get; set; } = null!;
    public User             Sender      { get; set; } = null!;
}

// ── Notification ──────────────────────────────────────────
public class Notification
{
    public int    NotificationId { get; set; }
    public int    UserId         { get; set; }
    [Required] public string Title { get; set; } = "";
    [Required] public string Body  { get; set; } = "";
    [Required] public string Type  { get; set; } = "";
    public bool   IsRead   { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public User User { get; set; } = null!;
}

// ── Rating ────────────────────────────────────────────────
public class Rating
{
    public int    RatingId      { get; set; }
    public int    ApplicationId { get; set; }
    public int    RaterUserId   { get; set; }
    public int    RateeId       { get; set; }
    public int    Score         { get; set; }  // 1-5
    public string? Comment      { get; set; }
    public DateTime CreatedAt   { get; set; } = DateTime.UtcNow;

    public ShiftApplication Application { get; set; } = null!;
    public User Rater { get; set; } = null!;
}

// ── AuditLog ──────────────────────────────────────────────
public class AuditLog
{
    public int    AuditLogId  { get; set; }
    public int?   UserId      { get; set; }
    [Required] public string Action { get; set; } = "";
    [Required] public string Entity { get; set; } = "";
    public int?   EntityId    { get; set; }
    public string? Details    { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public User? User { get; set; }
}
