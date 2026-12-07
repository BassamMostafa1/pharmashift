import { useState, useEffect } from "react";
import { pharmacist, ratings, type PharmacistResponse, type AvailabilityDto } from "@/lib/api";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/hooks/use-toast";
import { useGeolocation } from "@/hooks/use-geolocation";
import { Loader2, Save, Star, AlertTriangle, Calendar } from "lucide-react";
import { Switch } from "@/components/ui/switch";

const DAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const PharmacistProfile = () => {
  const [profile, setProfile] = useState<PharmacistResponse | null>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [form, setForm] = useState({ fullName: "", phone: "", bio: "", experienceYears: 0, addressText: "", latitude: undefined as number | undefined, longitude: undefined as number | undefined, licenseNumber: "" });
  const [availability, setAvailability] = useState<AvailabilityDto[]>(
    DAYS_SHORT.map((d) => ({ dayOfWeek: d, isAvailable: false }))
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingDay, setTogglingDay] = useState<string | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();
  const { t } = useTranslation();

  useEffect(() => {
    if (user?.role?.toLowerCase() !== "pharmacist") {
      setLoading(false);
      return;
    }

    Promise.all([
      pharmacist.getProfile(),
      pharmacist.getAvailability(),
      user?.userId ? ratings.getByUser(user.userId).catch(() => []) : Promise.resolve([])
    ])
      .then(([profileData, availData, reviewData]) => {
        setProfile(profileData);
        setForm({
          fullName: profileData.fullName || "",
          phone: profileData.phone || "",
          bio: profileData.bio || "",
          experienceYears: profileData.experienceYears ?? 0,
          addressText: profileData.addressText || "",
          latitude: profileData.latitude,
          longitude: profileData.longitude,
          licenseNumber: profileData.licenseNumber || "",
        });

        if (availData && Array.isArray(availData)) {
          const map = new Map(availData.map((d) => [d.dayOfWeek, d.isAvailable]));
          setAvailability(DAYS_SHORT.map((d) => ({ dayOfWeek: d, isAvailable: map.get(d) ?? false })));
        }

        setReviews(reviewData);
      })
      .catch((err) =>
        toast({ variant: "destructive", title: "Error", description: (err as Error).message })
      )
      .finally(() => setLoading(false));
  }, [user?.userId, user?.role]);

  const { getPosition } = useGeolocation();

  const refreshLocation = async () => {
    try {
      const coords = await getPosition();
      setForm(prev => ({ 
        ...prev, 
        latitude: coords.latitude, 
        longitude: coords.longitude 
      }));
      toast({ title: "Location updated", description: "Save changes to apply permanently." });
    } catch (err) {
      // Error handled in hook
    }
  };

  const toggleAvailability = async (day: string) => {
    const current = availability.find((a) => a.dayOfWeek === day);
    if (!current) return;
    const newValue = !current.isAvailable;
    setTogglingDay(day);
    try {
      await pharmacist.updateAvailability({ dayOfWeek: day, isAvailable: newValue });
      setAvailability((prev) =>
        prev.map((a) => a.dayOfWeek === day ? { ...a, isAvailable: newValue } : a)
      );
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    } finally {
      setTogglingDay(null);
    }
  };

  const handleSave = async () => {
    if (user?.role?.toLowerCase() !== "pharmacist") {
      toast({ variant: "destructive", title: "Access Denied", description: "Only pharmacists can update this profile." });
      return;
    }

    if (!form.fullName.trim()) return toast({ variant: "destructive", title: "Validation Error", description: "Full Name is required" });
    if (!form.phone.trim() || !/^\d+$/.test(form.phone)) return toast({ variant: "destructive", title: "Validation Error", description: "Phone must be numeric and not empty" });
    if (!form.licenseNumber.trim()) return toast({ variant: "destructive", title: "Validation Error", description: "License Number must not be empty" });
    if (form.experienceYears < 0) return toast({ variant: "destructive", title: "Validation Error", description: "Years of Experience must be 0 or greater" });

    setSaving(true);
    try {
      await pharmacist.updateProfile(form);
      const refreshed = await pharmacist.getProfile();
      setProfile(refreshed);
      toast({ title: "Profile updated successfully", description: "Your changes have been saved." });
    } catch (err: unknown) {
      const message = (err as Error).message || "Unknown error";
      if (message.includes("403") || message.toLowerCase().includes("forbidden")) {
        toast({ variant: "destructive", title: "Session Expired", description: "Your session has expired. Please log in again." });
      } else {
        toast({ variant: "destructive", title: "Error", description: message });
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('profile.my_profile')}
        description="Manage your pharmacist profile and availability"
        action={
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            {t('profile.save_changes')}
          </Button>
        }
      />

      {!form.latitude && (
        <Card className="bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-900/50">
          <CardContent className="pt-6">
            <h3 className="font-bold text-amber-800 dark:text-amber-400 mb-1 flex items-center gap-2">
               <AlertTriangle className="h-4 w-4" /> {t('profile.gps_missing')}
            </h3>
            <p className="text-sm text-amber-700 dark:text-amber-300">
              Please click "GPS Refresh" and save your profile. Without coordinates, AI matching cannot calculate your distance to pharmacies, reducing your chances of being selected.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Stats row */}
      {profile && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="shadow-card">
            <CardContent className="py-3 text-center">
              <p className="text-2xl font-bold text-foreground flex items-center justify-center gap-1">
                <Star size={18} className="text-primary" />
                {profile.totalRatings === 0 ? <span className="text-sm font-normal">{t('profile.no_ratings')}</span> : (profile.averageRating ?? 0).toFixed(1)}
              </p>
              <p className="text-xs text-muted-foreground">
                {profile.totalRatings ?? 0} {t('profile.ratings')}
              </p>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardContent className="py-3 text-center">
              <p className="text-2xl font-bold text-foreground">
                {profile.completedShifts ?? 0}
              </p>
              <p className="text-xs text-muted-foreground">{t('profile.completed_shifts')}</p>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardContent className="py-3 text-center">
              <p className="text-2xl font-bold text-foreground">
                {profile.courseCount ?? 0}
              </p>
              <p className="text-xs text-muted-foreground">{t('nav.courses')}</p>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardContent className="py-3 text-center">
              <Badge
                variant={profile.licenseStatus === "Approved" ? "default" : "secondary"}
              >
                {profile.licenseStatus === "Approved" ? t('profile.approved') : profile.licenseStatus ?? "Unknown"}
              </Badge>
              <p className="text-xs text-muted-foreground mt-1">{t('profile.license')}</p>
              {profile.licenseStatus !== "Approved" && (
                <p className="text-[10px] text-muted-foreground mt-1">Enter your license number and wait for admin approval</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-6">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">{t('profile.personal_info')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>{t('auth.full_name')}</Label>
                <Input
                  name="fullName"
                  value={form.fullName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, fullName: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label>Email (read-only)</Label>
                <Input value={profile?.email ?? ""} disabled className="bg-muted" />
              </div>

              <div className="space-y-2">
                <Label>{t('auth.phone')}</Label>
                <Input
                  name="phone"
                  value={form.phone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, phone: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label>{t('profile.address')}</Label>
                <Input
                  name="addressText"
                  value={form.addressText}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, addressText: e.target.value }))
                  }
                />
              </div>

              <div className="pt-2">
                <Label className="text-xs text-muted-foreground mb-1 block">Current Location (Auto-detected)</Label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 text-xs font-mono bg-muted p-2 rounded border">
                    {form.latitude?.toFixed(5) || "???"} , {form.longitude?.toFixed(5) || "???"}
                  </div>
                  <Button variant="outline" size="sm" onClick={refreshLocation}>
                     {t('profile.gps_refresh')}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">{t('profile.professional_details')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>{t('profile.license_number')}</Label>
                <Input
                  name="licenseNumber"
                  value={form.licenseNumber}
                  onChange={(e) => setForm((p) => ({ ...p, licenseNumber: e.target.value }))}
                  disabled={profile?.licenseStatus === "Approved"}
                  className={profile?.licenseStatus === "Approved" ? "bg-muted" : ""}
                />
              </div>

              <div className="space-y-2">
                <Label>{t('profile.experience_years')}</Label>
                <Input
                  name="experienceYears"
                  type="number"
                  value={form.experienceYears}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      experienceYears: Number(e.target.value) || 0,
                    }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label>{t('profile.bio')}</Label>
                <Textarea
                  value={form.bio}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, bio: e.target.value }))
                  }
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="shadow-card h-full">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                {t('availability.title')}
              </CardTitle>
              <p className="text-sm text-muted-foreground">{t('availability.subtitle')}</p>
            </CardHeader>
            <CardContent className="space-y-1">
              {DAYS_SHORT.map((day) => {
                const item = availability.find((a) => a.dayOfWeek === day);
                return (
                  <div key={day} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                    <Label className="font-medium cursor-pointer" htmlFor={`switch-${day}`}>
                      {t(`availability.days.${day}`)}
                    </Label>
                    <div className="flex items-center gap-3">
                      {togglingDay === day && <Loader2 className="animate-spin text-primary" size={14} />}
                      <Switch
                        id={`switch-${day}`}
                        checked={item?.isAvailable ?? false}
                        onCheckedChange={() => toggleAvailability(day)}
                        disabled={togglingDay === day}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Reviews Section */}
      <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Star className="h-4 w-4 text-primary fill-primary" />
              {t('profile.reviews')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {reviews.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground italic">
                {t('profile.no_reviews')}
              </div>
            ) : (
            <div className="space-y-4">
              {reviews.map((r) => (
                <div key={r.ratingId} className="border-b last:border-0 pb-4 last:pb-0">
                  <div className="flex justify-between items-start mb-1">
                    <p className="font-semibold text-sm">{r.raterName}</p>
                    <div className="flex items-center gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} size={12} className={i < r.score ? "text-yellow-500 fill-yellow-500" : "text-muted-foreground"} />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">{r.createdAt}</p>
                  {r.comment && <p className="text-sm italic text-foreground/80">"{r.comment}"</p>}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PharmacistProfile;