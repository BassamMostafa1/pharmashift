import { useState, useEffect } from "react";
import { pharmacy, ratings, type PharmacyResponse } from "@/lib/api";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/hooks/use-toast";
import { useGeolocation } from "@/hooks/use-geolocation";
import { Loader2, Save, Star } from "lucide-react";

const OwnerPharmacy = () => {
  const [profile, setProfile] = useState<PharmacyResponse | null>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [form, setForm] = useState({ name: "", phone: "", description: "", licenseNumber: "", addressText: "", latitude: undefined as number | undefined, longitude: undefined as number | undefined });
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const { t } = useTranslation();

  useEffect(() => {
    pharmacy.getMy()
      .then((data) => {
        setProfile(data);
        setForm({
          name: data.name || "",
          phone: data.phone || "",
          description: data.description || "",
          licenseNumber: data.licenseNumber || "",
          addressText: data.addressText || "",
          latitude: data.latitude,
          longitude: data.longitude,
        });
      })
      .catch((err) => {
        // 404 is expected for new owners who haven't set up a pharmacy yet
        if (err.message?.includes("404") || err.status === 404) {
          setProfile({ name: "" } as any);
        } else {
          toast({ variant: "destructive", title: t('common.error'), description: (err as Error).message });
        }
      })
      .finally(() => setLoading(false));

    if (user?.userId) {
      ratings.getByUser(user.userId).then(setReviews).catch(() => {});
    }
  }, [user?.userId]);

  const { getPosition } = useGeolocation();

  const refreshLocation = async () => {
    try {
      const coords = await getPosition();
      setForm(prev => ({ 
        ...prev, 
        latitude: coords.latitude, 
        longitude: coords.longitude 
      }));
      toast({ title: t('pharmacy.gps_updated_title'), description: t('pharmacy.gps_updated_desc') });
    } catch (err) {
      // Error handled in hook
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await pharmacy.updateMy(form);
      setProfile(updated);
      toast({ title: t('pharmacy.profile_updated_title'), description: t('pharmacy.profile_updated_desc') });
    } catch (err) {
      toast({ variant: "destructive", title: t('common.error'), description: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-primary" size={32} /></div>;

  return (
    <div>
      <PageHeader title={t('pharmacy.my_pharmacy')} description={t('pharmacy.manage_desc')} action={
        <Button onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          {t('pharmacy.save_changes')}
        </Button>
      } />

      {profile && !profile.name && (
        <Card className="bg-primary/5 border-primary/20 mb-6">
          <CardContent className="pt-6">
            <h3 className="font-bold text-primary mb-1">{t('pharmacy.welcome_title')}</h3>
            <p className="text-sm text-muted-foreground">{t('pharmacy.welcome_subtitle')}</p>
          </CardContent>
        </Card>
      )}

      {profile && profile.name && (
        <div className="flex items-center gap-3 mb-6">
          <div className="flex items-center gap-1"><Star size={16} className="text-primary" /><span className="font-semibold">{(profile.averageRating || 0).toFixed(1)}</span></div>
          <span className="text-sm text-muted-foreground">({profile.totalRatings} {t('profile.ratings')})</span>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader><CardTitle className="text-base">{t('pharmacy.info')}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2"><Label>{t('pharmacy.name')}</Label><Input name="name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} /></div>
            <div className="space-y-2"><Label>{t('pharmacy.address')}</Label><Input name="addressText" value={form.addressText} onChange={(e) => setForm((p) => ({ ...p, addressText: e.target.value }))} /></div>
            <div className="space-y-2"><Label>{t('auth.phone')}</Label><Input name="phone" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} /></div>
            
            <div className="pt-2">
              <Label className="text-xs text-muted-foreground mb-1 block">{t('pharmacy.gps_coordinates')}</Label>
              <div className="flex items-center gap-2">
                <div className="flex-1 text-xs font-mono bg-muted p-2 rounded border">
                  {form.latitude?.toFixed(5) || "???"} , {form.longitude?.toFixed(5) || "???"}
                </div>
                <Button variant="outline" size="sm" onClick={refreshLocation}>
                   {t('pharmacy.gps_refresh')}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader><CardTitle className="text-base">{t('common.view_details')}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2"><Label>{t('pharmacy.license_number')}</Label><Input name="licenseNumber" value={form.licenseNumber} onChange={(e) => setForm((p) => ({ ...p, licenseNumber: e.target.value }))} /></div>
            <div className="space-y-2"><Label>{t('pharmacy.description')}</Label><Textarea value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} rows={3} /></div>
          </CardContent>
        </Card>
      </div>

      {/* Reviews Section */}
      <Card className="mt-6 shadow-card">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Star className="h-4 w-4 text-primary fill-primary" />
            {t('pharmacy.reviews_from_pharmacists')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {reviews.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground italic">
              {t('pharmacy.no_reviews')}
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

export default OwnerPharmacy;
