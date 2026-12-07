using Microsoft.EntityFrameworkCore;
using PharmaShift.API.Data;
using PharmaShift.API.DTOs;
using PharmaShift.API.Models;
using PharmaShift.API.Helpers;

namespace PharmaShift.API.Services;

public interface IMatchService
{
    double Calculate(Pharmacist p, Shift s, double? globalAverage = null);
    Task<List<MatchedPharmacistDto>> GetRankedAsync(int shiftId, bool fullDataset = false);
}

// خدمة المطابقة: مسؤولة عن حساب درجة مناسبة كل صيدلي للشيفت وترتيب المرشحين
public class MatchService(AppDbContext db) : IMatchService
{
    // أوزان العوامل الأساسية في تقييم المطابقة:
    // المكان، التقييمات، التوفر، وحالة الرخصة
    private const double W_LOCATION     = 0.30; // وزن المسافة: أقل من التقييم حتى لا نفضل القريب فقط
    private const double W_RATING       = 0.40; // وزن التقييم: أعلى لأنه يعبر عن ثقة أصحاب الصيدليات
    private const double W_AVAILABILITY = 0.20; // وزن التوفر في جدول الصيدلي
    private const double W_LICENSE      = 0.10; // وزن حالة الرخصة المهنية

    /// <summary>
    /// يحسب درجة المسافة بطريقة تدريجية بدل رفض الصيدلي فجأة بعد مسافة معينة.
    /// كلما كان الصيدلي أقرب للصيدلية زادت الدرجة، ومع المسافات البعيدة تقل الدرجة بسرعة.
    /// في حالة عدم وجود إحداثيات صحيحة يتم إرجاع صفر.
    /// </summary>
    private double GetDistanceScore(double distance)
    {
        if (double.IsNaN(distance) || double.IsInfinity(distance) || distance < 0)
            return 0;

        if (distance <= 15)
        {
            // من 0 إلى 15 كم: نطاق قريب جدا، لذلك الخصم بسيط
            return Math.Max(0, 100 * Math.Exp(-distance / 100.0));
        }
        else if (distance <= 40)
        {
            // من 15 إلى 40 كم: مسافة مقبولة لكن الدرجة تقل بشكل أوضح
            double baseAt15 = 100 * Math.Exp(-15.0 / 100.0); // ~86
            return Math.Max(0, baseAt15 * Math.Exp(-(distance - 15) / 10.0));
        }
        else
        {
            // أكثر من 40 كم: غالبا غير عملي للشيفت، فتكون الدرجة قليلة جدا
            double baseAt40 = (100 * Math.Exp(-15.0 / 100.0)) * Math.Exp(-25.0 / 10.0); // ~7.0
            return Math.Max(0, baseAt40 * Math.Exp(-(distance - 40) / 50.0));
        }
    }

    /// <summary>
    /// يحسب درجة التوفر بناء على جدول الصيدلي الأسبوعي، مع منع تعارض الشيفتات.
    /// إذا كان الصيدلي متاحا في نفس يوم الشيفت يحصل على الدرجة كاملة.
    /// </summary>
    private double GetAvailabilityScore(Pharmacist p, string dayName, bool hasOverlap)
    {
        // شرط أساسي: لا يمكن للصيدلي العمل في شيفتين متداخلين في نفس الوقت
        if (hasOverlap) return 0;

        var dayAvailability = p.Availability?.FirstOrDefault(a =>
            string.Equals(a.DayOfWeek, dayName, StringComparison.OrdinalIgnoreCase));

        // أفضل حالة: الصيدلي محدد أنه متاح في يوم الشيفت نفسه
        if (dayAvailability?.IsAvailable == true)
            return 100;

        // لو اليوم غير متاح صراحة، نحسب درجة تقريبية حسب عدد أيام توفره أسبوعيا
        var availableDays = p.Availability?.Count(a => a.IsAvailable) ?? 0;
        var weeklyScore = (availableDays / 7.0) * 100;

        // يتم تقليل الدرجة لأنه غير متاح في يوم الشيفت المطلوب
        return Math.Max(0, weeklyScore * 0.6);
    }

    /// <summary>
    /// يحسب درجة الرخصة حسب حالة المراجعة واكتمال بيانات الرخصة.
    /// </summary>
    private double GetLicenseScore(Pharmacist p)
    {
        return p.LicenseStatus switch
        {
            "Approved" => 100,
            "Pending" when !string.IsNullOrEmpty(p.LicenseNumber) || !string.IsNullOrEmpty(p.LicenseImageUrl) => 70,
            "Pending" => 40,
            "Rejected" => 0,
            _ => 0
        };
    }

    /// <summary>
    /// يحسب درجة المطابقة لصيدلي واحد مع شيفت واحد.
    /// الخوارزمية تستخدم أوزانا ديناميكية، وتنعيم Bayesian للتقييمات، وعقوبة للحسابات الجديدة.
    /// </summary>
    public double Calculate(Pharmacist p, Shift s, double? globalAverage = null)
    {
        // 1. تحديد هل الشيفت عاجل أم لا، لأن الشيفت القريب زمنيا يحتاج صيدلي قريب مكانيا
        var shiftDateTime = s.ShiftDate.ToDateTime(s.StartTime, DateTimeKind.Utc);
        bool isUrgent = (shiftDateTime - DateTime.UtcNow).TotalHours < 24;

        // 2. الأوزان الأساسية: في الشيفت العاجل نعطي المسافة أولوية أكبر
        double wLoc = isUrgent ? 0.80 : 0.30;
        double wRating = isUrgent ? 0.10 : 0.40;
        double wAvail = isUrgent ? 0.05 : 0.20;
        double wLic = 0.05;

        // 3. لو عدد التقييمات قليل، نقلل تأثير التقييم حتى لا يظلم أو يبالغ في ترتيب الصيدلي
        if (p.TotalRatings < 5)
        {
            double shiftAmt = wRating * 0.5;
            wRating -= shiftAmt;
            wLoc += shiftAmt; 
        }

        // 4. حساب تقييم معدل Bayesian: يمزج تقييم الصيدلي بمتوسط النظام حسب عدد تقييماته
        double K = 5.0; 
        double gAvg = globalAverage ?? 3.5;
        double confidence = (double)p.TotalRatings / (p.TotalRatings + K);
        double effectiveRating = (p.AverageRating * confidence) + (gAvg * (1 - confidence));
        double ratingScore = Math.Min(100, effectiveRating * 20);

        // 5. حساب درجة المسافة باستخدام إحداثيات الصيدلي والصيدلية إن وجدت
        double distance = 999;
        if (p.Latitude.HasValue && p.Longitude.HasValue && s.Pharmacy?.Latitude.HasValue == true && s.Pharmacy.Longitude.HasValue)
        {
            distance = GeoUtils.HaversineKm(p.Latitude.Value, p.Longitude.Value, s.Pharmacy.Latitude.Value, s.Pharmacy.Longitude.Value);
        }
        double locationScore = GetDistanceScore(distance);

        // 6. باقي الدرجات الفرعية: الرخصة والتوفر
        // ملاحظة: التداخل مع شيفتات أخرى يتم فحصه خارج هذه الدالة، لذلك لا توجد استعلامات قاعدة بيانات هنا
        double licenseScore = GetLicenseScore(p);
        var dayName = s.ShiftDate.DayOfWeek.ToString()[..3];
        double availabilityScore = GetAvailabilityScore(p, dayName, false);

        // 7. المجموع النهائي = كل درجة فرعية مضروبة في وزنها
        double total = locationScore * wLoc +
                      ratingScore * wRating +
                      availabilityScore * wAvail +
                      licenseScore * wLic;

        // 8. عقوبة بسيطة للحسابات بلا تقييمات حتى لا تتفوق بسبب عدم وجود تاريخ سابق
        if (p.TotalRatings == 0) total *= 0.90;

        // حماية من القيم غير الصحيحة، وتحديد سقف للدرجة حتى لا تظهر 100% بشكل مبالغ فيه
        if (double.IsNaN(total) || double.IsInfinity(total)) total = 0;
        if (total > 98) total = 98;

        return Math.Round(total, 1);
    }

    /// <summary>
    /// يرجع قائمة الصيادلة مرتبة حسب أفضل مطابقة للشيفت.
    /// يتم تحميل البيانات المطلوبة مسبقا لتجنب مشكلة N+1 في الاستعلامات.
    /// fullDataset=true يعني ترتيب كل الصيادلة المناسبين، و false يعني ترتيب المتقدمين فقط.
    /// </summary>
    public async Task<List<MatchedPharmacistDto>> GetRankedAsync(int shiftId, bool fullDataset = false)
    {
        // تحميل الشيفت مع بيانات الصيدلية لأن المسافة تعتمد على موقع الصيدلية
        var shift = await db.Shifts
            .Include(s => s.Pharmacy)
            .FirstOrDefaultAsync(s => s.ShiftId == shiftId);
        if (shift is null) return [];

        // تحميل الصيادلة مع بيانات التوفر والكورسات مرة واحدة لتحسين الأداء
        var pharmacistsQuery = db.Pharmacists
            .Include(p => p.Availability)
            .Include(p => p.Courses)
            .Where(p => p.ExperienceYears >= shift.MinExperienceYears);

        // في شاشة صاحب الصيدلية نعرض المتقدمين فقط، وليس كل الصيادلة
        if (!fullDataset)
        {
            var applicantIds = await db.ShiftApplications
                .Where(a => a.ShiftId == shiftId)
                .Select(a => a.PharmacistId)
                .ToListAsync();
            if (applicantIds.Any())
            {
                pharmacistsQuery = pharmacistsQuery.Where(p => applicantIds.Contains(p.PharmacistId));
            }
        }

        var pharmacists = await pharmacistsQuery.ToListAsync();
        Console.WriteLine($"[MatchService] Found {pharmacists.Count} pharmacists for shift {shiftId}. fullDataset={fullDataset}");
        
        // جلب الصيادلة الذين لديهم شيفتات مؤكدة أو مكتملة في نفس الوقت لمنع الحجز المزدوج
        var dayName = shift.ShiftDate.DayOfWeek.ToString()[..3];
        var overlappingPharmacistIds = await db.ShiftApplications
            .Include(a => a.Shift)
            .Where(a => (a.Status == "Confirmed" || a.Status == "Completed")
                     && a.Shift.ShiftDate == shift.ShiftDate
                     && shift.StartTime < a.Shift.EndTime
                     && shift.EndTime > a.Shift.StartTime)
            .Select(a => a.PharmacistId)
            .ToListAsync();

        // حساب K ديناميكي حسب متوسط عدد التقييمات في النظام لضبط الثقة في التقييمات
        double dynamicK = 5.0;
        var avgRatings = await db.Pharmacists.Where(p => p.TotalRatings > 0).Select(p => (double)p.TotalRatings).ToListAsync();
        if (avgRatings.Any()) dynamicK = Math.Clamp(avgRatings.Average(), 3.0, 15.0);

        // حساب متوسط عام للتقييمات لاستخدامه مع الصيادلة أصحاب التقييمات القليلة
        double globalAvg = 3.5;
        if (await db.Ratings.AnyAsync())
        {
            double systemAvg = await db.Ratings.AverageAsync(r => (double)r.Score);
            int totalRatings = await db.Ratings.CountAsync();
            
            // دمج متوسط النظام مع متوسط محايد 3.5 حتى لا يؤثر تقييم واحد بشدة على النظام كله
            double platformK = 20.0; 
            globalAvg = (systemAvg * totalRatings + 3.5 * platformK) / (totalRatings + platformK);
        }

        // حساب درجات كل المرشحين في الذاكرة بدون استعلامات داخل الحلقة لتحسين الأداء
        var matches = new List<MatchedPharmacistDto>();
        foreach (var p in pharmacists)
        {
            try
            {
                // 1. تحديد مدى استعجال الشيفت لكل عملية تقييم
                var shiftDateTime = shift.ShiftDate.ToDateTime(shift.StartTime, DateTimeKind.Utc);
                var timeDiff = (shiftDateTime - DateTime.UtcNow).TotalHours;
                bool isUrgent = timeDiff < 24;
                
                if (isUrgent) Console.WriteLine($"[MatchService] URGENT SHIFT DETECTED! TimeDiff: {timeDiff:F1}h");
                
                // التأكد من وجود بيانات الصيدلية قبل حساب المسافة
                if (shift.Pharmacy == null)
                {
                    Console.WriteLine($"[MatchService] Warning: Pharmacy missing for shift {shift.ShiftId}");
                    continue;
                }

                // في الشيفت العاجل نعطي القرب من الصيدلية وزنا أكبر جدا
                double wLoc = isUrgent ? 0.90 : 0.30;
                double wRating = isUrgent ? 0.05 : 0.40;
                double wAvail = isUrgent ? 0.03 : 0.20;
                double wLic = 0.02;

                // تقليل تأثير التقييم عند قلة عدد التقييمات ونقل جزء من الوزن للمسافة
                if (p.TotalRatings < 5)
                {
                    double shiftAmt = wRating * 0.5;
                    wRating -= shiftAmt;
                    wLoc += shiftAmt;
                }

                // 2. حساب المسافة بين الصيدلي والصيدلية بالكيلومتر
                double distance = 999;
                if (p.Latitude.HasValue && p.Longitude.HasValue &&
                    shift.Pharmacy?.Latitude.HasValue == true && shift.Pharmacy.Longitude.HasValue)
                {
                    distance = GeoUtils.HaversineKm(p.Latitude.Value, p.Longitude.Value,
                                                   shift.Pharmacy.Latitude.Value, shift.Pharmacy.Longitude.Value);
                }
                double locationScore = GetDistanceScore(distance);
                
                // 3. حساب تقييم معدل: كلما زاد عدد التقييمات زادت الثقة في متوسط الصيدلي الحقيقي
                double confidenceRating = (double)p.TotalRatings / (p.TotalRatings + dynamicK);
                double effectiveRating = (p.AverageRating * confidenceRating) + (globalAvg * (1 - confidenceRating));
                double ratingScore = Math.Min(100, effectiveRating * 20);

                // 4. حساب التوفر والرخصة، مع اعتبار التداخل الزمني سببا لإعطاء توفر صفر
                bool hasOverlap = overlappingPharmacistIds.Contains(p.PharmacistId);
                double availabilityScore = GetAvailabilityScore(p, dayName, hasOverlap);
                double licenseScore = GetLicenseScore(p);

                // 5. نسبة الثقة في نتيجة المطابقة نفسها بناء على اكتمال البيانات
                // تعتمد على وجود GPS، وعدد التقييمات، ووجود كورسات في الملف الشخصي
                double dataConfidence = (p.Latitude.HasValue ? 1.0 : 0.5) * 0.4 + 
                                       confidenceRating * 0.4 + 
                                       ((p.Courses?.Count ?? 0) > 0 ? 1.0 : 0.8) * 0.2;
                double matchConfidence = Math.Round(dataConfidence * 100, 0);

                // 6. حساب الدرجة النهائية بعد تطبيق الأوزان
                double totalScore = locationScore * wLoc +
                                   ratingScore * wRating +
                                   availabilityScore * wAvail +
                                   licenseScore * wLic;

                // عقوبة للحسابات بدون تقييمات في الشيفتات غير العاجلة فقط
                // أما في الشيفت العاجل فالقرب والتوفر أهم من التاريخ الطويل للتقييمات
                if (p.TotalRatings == 0 && !isUrgent) totalScore *= 0.90;

                // ضمان أن الدرجة النهائية ضمن نطاق منطقي من 0 إلى 98
                totalScore = Math.Clamp(totalScore, 0, 98);

                var dto = new MatchedPharmacistDto(
                    p.PharmacistId,
                    p.FullName,
                    Math.Round(totalScore, 1),
                    Math.Round(locationScore, 1),
                    Math.Round(ratingScore, 1),
                    Math.Round(availabilityScore, 1),
                    Math.Round(licenseScore, 1),
                    p.AverageRating,
                    p.TotalRatings,
                    p.TotalRatings == 0, // هل التقييم تقديري بسبب عدم وجود تقييمات؟
                    matchConfidence,
                    p.TotalRatings == 0, // هل الصيدلي مستخدم جديد؟
                    p.ExperienceYears,
                    p.Latitude,
                    p.Longitude,
                    Math.Round(distance, 1),
                    p.LicenseStatus,
                    p.Courses?.Count ?? 0,
                    availabilityScore > 0 // مؤشر أن الصيدلي متاح أو لديه درجة توفر
                );
                matches.Add(dto);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[MatchService] Error scoring {p.PharmacistId}: {ex.Message}");
            }
        }

        // الترتيب النهائي:
        // أولا أعلى درجة مطابقة، ثم الأقرب مسافة، ثم الأعلى تقييما، ثم الأكثر خبرة
        return matches
            .OrderByDescending(m => m.MatchScore)
            .ThenBy(m => m.DistanceKm)
            .ThenByDescending(m => m.AverageRating)
            .ThenByDescending(m => m.ExperienceYears)
            .ToList();
    }
}
