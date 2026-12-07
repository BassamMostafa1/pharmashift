import { useState, useEffect } from "react";
import { shifts, applications, pharmacist, type ShiftResponse, type PharmacistResponse } from "@/lib/api";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/hooks/use-toast";
import { useGeolocation } from "@/hooks/use-geolocation";
import { Loader2, MapPin, Clock, DollarSign, Send, Star, Briefcase, CheckCircle2 } from "lucide-react";
import { formatShiftDuration } from "@/lib/utils";

// Page for pharmacists to browse and apply for available shifts
const PharmacistShifts = () => {
  const [shiftList, setShiftList] = useState<ShiftResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [coords, setCoords] = useState<{lat?: number, lng?: number}>({});
  const [search, setSearch] = useState("");
  const [applyingId, setApplyingId] = useState<number | null>(null); // Track which shift is being applied for
  const [appliedIds, setAppliedIds] = useState<Set<number>>(new Set()); // Track shifts already applied for (loaded from API + new in-session)
  const [profile, setProfile] = useState<PharmacistResponse | null>(null);
  const { toast } = useToast();
  const { t } = useTranslation();
  const { user } = useAuth(); // Used to guard pharmacist-only API calls

  const { getPosition } = useGeolocation();

  // On mount: Fetch coordinates and load nearby shifts
  useEffect(() => {
    const init = async () => {
      try {
        const c = await getPosition();
        setCoords({ lat: c.latitude, lng: c.longitude });
        fetchShifts(1, c.latitude, c.longitude);
      } catch (err) {
        // Fallback to shifts without distance filtering if GPS fails
        fetchShifts(1);
      }
    };
    
    init();

    // Only fetch profile and existing applications if the logged-in user is actually a pharmacist.
    // Prevents 403 Forbidden errors when other roles reach this component.
    if (user?.role?.toLowerCase() === "pharmacist") {
      pharmacist.getProfile()
        .then(data => setProfile(data))
        .catch(err => console.warn("[PharmacistShifts] Profile fetch failed:", err));

      // Pre-populate appliedIds from backend so state persists across page refreshes
      applications.getMy()
        .then(myApps => {
          const ids = new Set(myApps.map(a => a.shiftId));
          setAppliedIds(ids);
        })
        .catch(err => console.warn("[PharmacistShifts] My applications fetch failed:", err));
    }
  }, []);

  // Core shift loading logic with pagination and geospatial awareness
  const fetchShifts = (pageNum: number, lat?: number, lng?: number) => {
    setLoading(true);
    const useLat = lat ?? coords.lat;
    const useLng = lng ?? coords.lng;
    
    shifts.getAll(useLat, useLng, pageNum, 8)
      .then(data => {
        if (pageNum === 1) setShiftList(data);
        else setShiftList(prev => [...prev, ...data]);
        
        setHasMore(data.length === 8);
        setPage(pageNum);
      })
      .catch((err) => toast({ variant: "destructive", title: "Error", description: (err as Error).message }))
      .finally(() => setLoading(false));
  }

  const filteredShifts = shiftList.filter(s => 
    s.pharmacyName.toLowerCase().includes(search.toLowerCase()) || 
    s.notes?.toLowerCase().includes(search.toLowerCase())
  );

  const handleLoadMore = () => {
    fetchShifts(page + 1);
  };

  // Handle shift application with profile validation
  const handleApply = async (shiftId: number) => {
    if (!profile || !profile.fullName || !profile.phone || !profile.licenseNumber) {
      toast({ variant: "destructive", title: t('common.action_required'), description: t('common.complete_profile_desc') });
      return;
    }

    setApplyingId(shiftId);
    try {
      await applications.create({ shiftId });
      setAppliedIds(prev => new Set(prev).add(shiftId));
      toast({ title: t('common.success'), description: t('common.app_submitted') });
    } catch (err) {
      toast({ variant: "destructive", title: t('common.error'), description: (err as Error).message });
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <div>
      <PageHeader title={t('common.browse_shifts')} description={t('common.browse_desc')} />

      <div className="mb-6">
        <Input 
          placeholder={t('common.search_shifts_placeholder')} 
          value={search} 
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-md shadow-sm"
        />
      </div>

      {filteredShifts.length === 0 && !loading ? (
        <Card className="shadow-md rounded-2xl border border-gray-200"><CardContent className="py-12 text-center text-muted-foreground">{t('common.no_shifts_available')}</CardContent></Card>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {filteredShifts.map((s) => (
              <Card key={s.shiftId} className="shadow-md rounded-2xl border border-gray-200 hover:shadow-lg transition-all duration-200">
                <CardContent className="pt-5">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="font-semibold text-foreground">{s.pharmacyName}</h3>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Star size={12} className="text-blue-600" />{s.pharmacyRating.toFixed(1)}
                      </div>
                    </div>
                    <Badge variant="secondary">{t(`apps.status.${s.status.toLowerCase()}`)}</Badge>
                  </div>
                  <div className="space-y-1.5 text-sm text-muted-foreground mb-4">
                    {s.pharmacyAddress && (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-1">
                          <MapPin size={14} className="text-cyan-500" />
                          <span className="truncate">{s.pharmacyAddress}</span>
                          <span className="text-blue-600 font-bold ml-1 whitespace-nowrap">
                            ({s.distanceKm && s.distanceKm > 0 ? `${s.distanceKm.toFixed(1)} km ${t('common.away')}` : t('common.location_not_available')})
                          </span>
                        </div>
                        {s.pharmacyLat && s.pharmacyLng && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-primary hover:bg-primary/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(`https://www.google.com/maps?q=${s.pharmacyLat},${s.pharmacyLng}`, "_blank");
                            }}
                          >
                            <MapPin size={14} />
                          </Button>
                        )}
                      </div>
                    )}
                    <div className="flex items-center gap-2"><Clock size={14} />{s.shiftDate} • {s.startTime} - {s.endTime} • {formatShiftDuration(s.startTime, s.endTime)}</div>
                    <div className="flex items-center gap-2"><DollarSign size={14} />{s.payAmount} {t('common.currency')}</div>
                    {s.minExperienceYears > 0 && <div className="flex items-center gap-2"><Briefcase size={14} />{t('common.min_exp_short', { count: s.minExperienceYears })}</div>}
                  </div>
                  {s.notes && <p className="text-sm text-muted-foreground mb-4">{s.notes}</p>}
                  <Button
                    size="sm"
                    className={`w-full shadow-md rounded-2xl transition-all duration-200 ${
                      appliedIds.has(s.shiftId)
                        ? "bg-green-100 text-green-700 border border-green-300 hover:bg-green-100 cursor-default"
                        : "bg-gradient-to-r from-blue-600 to-cyan-500 text-white hover:from-blue-700 hover:to-cyan-600"
                    }`}
                    onClick={() => !appliedIds.has(s.shiftId) && handleApply(s.shiftId)}
                    disabled={applyingId === s.shiftId || s.status !== "Open" || appliedIds.has(s.shiftId)}
                  >
                    {applyingId === s.shiftId
                      ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      : appliedIds.has(s.shiftId)
                      ? <CheckCircle2 className="mr-2 h-4 w-4 text-green-600" />
                      : <Send className="mr-2 h-4 w-4" />}
                    {appliedIds.has(s.shiftId) ? t('common.applied') : t('common.apply')}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          {hasMore && (
            <div className="flex justify-center pt-4">
              <Button variant="outline" className="rounded-2xl border-gray-300" onClick={handleLoadMore} disabled={loading}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {t('common.load_more')}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PharmacistShifts;
