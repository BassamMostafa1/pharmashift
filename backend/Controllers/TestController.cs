using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PharmaShift.API.Data;
using PharmaShift.API.Models;

namespace PharmaShift.API.Controllers;

[ApiController]
[Route("api/v1/test")]
public class TestController(AppDbContext db) : ControllerBase
{
    private class ProfileData {
        public string Name { get; set; } = "";
        public string Email { get; set; } = "";
        public int Ratings { get; set; }
        public double Avg { get; set; }
        public double Lat { get; set; }
        public double Lng { get; set; }
    }

    private async Task Cleanup()
    {
        var testUsers = await db.Users.Where(u => u.Email.Contains("@testai.com")).ToListAsync();
        db.Users.RemoveRange(testUsers);
        await db.SaveChangesAsync();
    }

    [HttpPost("seed-urgent")]
    public async Task<IActionResult> SeedUrgent()
    {
        await Cleanup();

        var ownerUser = new User { Email = "owner@testai.com", PasswordHash = "AQAAAAIAAYagAAAAEJ...", Role = "Owner" };
        db.Users.Add(ownerUser);
        await db.SaveChangesAsync();

        var owner = new PharmacyOwner { UserId = ownerUser.UserId, FullName = "AI Lab Owner" };
        db.PharmacyOwners.Add(owner);
        await db.SaveChangesAsync();

        var pharmacy = new Pharmacy { 
            OwnerId = owner.OwnerId, 
            Name = "AI Urgent Lab", 
            Latitude = 30.0444, 
            Longitude = 31.2357, 
            AddressText = "Cairo",
            LicenseNumber = "PH-VAL-U"
        };
        db.Pharmacies.Add(pharmacy);
        await db.SaveChangesAsync();

        var shift = new Shift {
            PharmacyId = pharmacy.PharmacyId,
            ShiftDate = DateOnly.FromDateTime(DateTime.UtcNow),
            StartTime = TimeOnly.FromDateTime(DateTime.UtcNow.AddHours(1)),
            EndTime = TimeOnly.FromDateTime(DateTime.UtcNow.AddHours(9)),
            PayAmount = 700,
            Status = "Open"
        };
        db.Shifts.Add(shift);
        await db.SaveChangesAsync();

        var profiles = new List<ProfileData>
        {
            new ProfileData { Name = "A - Local (0.1km)", Email = "a@testai.com", Ratings = 0, Avg = 0.0, Lat = 30.045, Lng = 31.236 },
            new ProfileData { Name = "B - Vet (5km)", Email = "b@testai.com", Ratings = 50, Avg = 4.7, Lat = 30.084, Lng = 31.235 }, // ~4-5km
            new ProfileData { Name = "C - High (60km)", Email = "c@testai.com", Ratings = 100, Avg = 4.9, Lat = 30.584, Lng = 31.235 }
        };

        foreach (var p in profiles)
        {
            var u = new User { Email = p.Email, PasswordHash = "AQAAAAIAAYagAAAAEJ...", Role = "Pharmacist" };
            db.Users.Add(u);
            await db.SaveChangesAsync();

            var ph = new Pharmacist {
                UserId = u.UserId,
                FullName = p.Name,
                AverageRating = p.Avg,
                TotalRatings = p.Ratings,
                Latitude = p.Lat,
                Longitude = p.Lng,
                LicenseStatus = "Approved",
                ExperienceYears = 10
            };
            db.Pharmacists.Add(ph);
            await db.SaveChangesAsync();

            foreach (var day in new[] { "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun" })
            {
                db.PharmacistAvailability.Add(new PharmacistAvailability { PharmacistId = ph.PharmacistId, DayOfWeek = day, IsAvailable = true });
            }

            db.ShiftApplications.Add(new ShiftApplication { ShiftId = shift.ShiftId, PharmacistId = ph.PharmacistId, Status = "Applied" });
        }

        await db.SaveChangesAsync();
        return Ok(new { ShiftId = shift.ShiftId });
    }

    [HttpPost("seed-simple")]
    public async Task<IActionResult> SeedSimple()
    {
        await Cleanup();

        var ownerUser = new User { Email = "owner@testai.com", PasswordHash = "AQAAAAIAAYagAAAAEJ...", Role = "Owner" };
        db.Users.Add(ownerUser);
        await db.SaveChangesAsync();

        var owner = new PharmacyOwner { UserId = ownerUser.UserId, FullName = "AI Lab Owner" };
        db.PharmacyOwners.Add(owner);
        await db.SaveChangesAsync();

        var pharmacy = new Pharmacy { 
            OwnerId = owner.OwnerId, 
            Name = "AI Validation Lab", 
            Latitude = 30.0444, 
            Longitude = 31.2357, 
            AddressText = "Cairo",
            LicenseNumber = "PH-VAL-1"
        };
        db.Pharmacies.Add(pharmacy);
        await db.SaveChangesAsync();

        var shift = new Shift {
            PharmacyId = pharmacy.PharmacyId,
            ShiftDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(3)),
            StartTime = new TimeOnly(9, 0),
            EndTime = new TimeOnly(17, 0),
            PayAmount = 500,
            Status = "Open"
        };
        db.Shifts.Add(shift);
        await db.SaveChangesAsync();

        var profiles = new List<ProfileData>
        {
            new ProfileData { Name = "A - Local (0.1km)", Email = "a@testai.com", Ratings = 0, Avg = 0.0, Lat = 30.045, Lng = 31.236 },
            new ProfileData { Name = "B - Vet (5km)", Email = "b@testai.com", Ratings = 50, Avg = 4.7, Lat = 30.084, Lng = 31.235 },
            new ProfileData { Name = "C - High (60km)", Email = "c@testai.com", Ratings = 100, Avg = 4.9, Lat = 30.584, Lng = 31.235 }
        };

        foreach (var p in profiles)
        {
            var u = new User { Email = p.Email, PasswordHash = "AQAAAAIAAYagAAAAEJ...", Role = "Pharmacist" };
            db.Users.Add(u);
            await db.SaveChangesAsync();

            var ph = new Pharmacist {
                UserId = u.UserId,
                FullName = p.Name,
                AverageRating = p.Avg,
                TotalRatings = p.Ratings,
                Latitude = p.Lat,
                Longitude = p.Lng,
                LicenseStatus = "Approved",
                ExperienceYears = 10
            };
            db.Pharmacists.Add(ph);
            await db.SaveChangesAsync();

            foreach (var day in new[] { "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun" })
            {
                db.PharmacistAvailability.Add(new PharmacistAvailability { PharmacistId = ph.PharmacistId, DayOfWeek = day, IsAvailable = true });
            }

            db.ShiftApplications.Add(new ShiftApplication { ShiftId = shift.ShiftId, PharmacistId = ph.PharmacistId, Status = "Applied" });
        }

        await db.SaveChangesAsync();
        return Ok(new { ShiftId = shift.ShiftId });
    }
}
