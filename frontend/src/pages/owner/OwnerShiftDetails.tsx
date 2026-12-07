import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useParams, useNavigate } from "react-router-dom";
import { shifts, applications, type ShiftResponse, type ApplicationResponse, type MatchedPharmacistDto } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { RatingDialog } from "@/components/RatingDialog";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowLeft, Star, MapPin, Award, CheckCircle, XCircle, ClipboardCheck, MailPlus, CheckCircle2, Calendar, FileCheck, Check, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { PharmacistsMap } from "@/components/PharmacistsMap";
import { PharmacistProfileModal } from "@/components/PharmacistProfileModal";
import { formatShiftDuration } from "@/lib/utils";

// Detailed shift view for owners showing applicants and AI-ranked matches

// Comprehensive view for pharmacy owners to review applicants and AI-driven marketplace suggestions
const OwnerShiftDetails = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const shiftId = Number(id);
  const { toast } = useToast();
  const { t } = useTranslation();

  // Core data states for shift, applicants, and AI ranked datasets
  const [shift, setShift] = useState<ShiftResponse | null>(null);
  const [apps, setApps] = useState<ApplicationResponse[]>([]);
  const [ranked, setRanked] = useState<MatchedPharmacistDto[]>([]);
  const [aiDataset, setAiDataset] = useState<MatchedPharmacistDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingAi, setLoadingAi] = useState(false);
  const [processingAppId, setProcessingAppId] = useState<number | null>(null);
  const [ratingApp, setRatingApp] = useState<ApplicationResponse | null>(null);
  const [activeTab, setActiveTab] = useState("applicants");
  const [invitedIds, setInvitedIds] = useState<Set<number>>(new Set());
  const [invitingId, setInvitingId] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<"score" | "distance" | "experience" | "rating">("score");
  const [selectedPharmacist, setSelectedPharmacist] = useState<{ id: number; name: string } | null>(null);

  const [aiLoaded, setAiLoaded] = useState(false);

  const getSortedList = (list: MatchedPharmacistDto[]) => {
    return [...list].sort((a, b) => {
      if (sortBy === "score") return b.matchScore - a.matchScore;
      if (sortBy === "distance") return (a.distanceKm || 999) - (b.distanceKm || 999);
      if (sortBy === "experience") return b.experienceYears - a.experienceYears;
      if (sortBy === "rating") return b.averageRating - a.averageRating;
      return 0;
    });
  };

  const sortedRankedApps = useMemo(() => {
    return [...apps].sort((a, b) => {
      const statsA = ranked.find(x => x.pharmacistId === a.pharmacistId);
      const statsB = ranked.find(x => x.pharmacistId === b.pharmacistId);
      
      if (sortBy === "score") return (statsB?.matchScore || 0) - (statsA?.matchScore || 0);
      if (sortBy === "distance") return (statsA?.distanceKm || 999) - (statsB?.distanceKm || 999);
      if (sortBy === "experience") return (statsB?.experienceYears || 0) - (statsA?.experienceYears || 0);
      if (sortBy === "rating") return (statsB?.averageRating || 0) - (statsA?.averageRating || 0);
      return 0;
    });
  }, [apps, ranked, sortBy]);

  const sortedAi = getSortedList(aiDataset);

  // Proactively invite a pharmacist from the marketplace to apply for this shift
  const handleInvite = async (pharmacistId: number) => {
    setInvitingId(pharmacistId);
    try {
      await applications.invite(shiftId, pharmacistId);
      setInvitedIds(prev => new Set([...prev, pharmacistId]));
      toast({ title: t('dashboard.ai.invitation_sent'), description: t('dashboard.ai.invitation_desc') });
    } catch (err) {
      toast({ variant: "destructive", title: t('common.error'), description: (err as Error).message });
    } finally {
      setInvitingId(null);
    }
  };

  // Synchronize essential shift data first for instant loading
  const fetchDetails = async () => {
    setLoading(true);
    try {
      const [s, a, r] = await Promise.all([
        shifts.getById(shiftId),
        applications.getByShift(shiftId),
        shifts.getRanked(shiftId)
      ]);
      setShift(s);
      setApps(a);
      setRanked(r);
    } catch (err) {
      toast({ variant: "destructive", title: t('common.error'), description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  const fetchAiData = async () => {
    if (loadingAi || aiLoaded) return; // already loading or already fetched
    setLoadingAi(true);
    try {
      const [ai, invIds] = await Promise.all([
        shifts.getRanked(shiftId, true), // Full marketplace dataset
        applications.getInvitedIds(shiftId)
      ]);
      setAiDataset(ai);
      setInvitedIds(new Set(invIds));
      setAiLoaded(true);
    } catch (err) {
      console.warn("Background AI fetch failed:", err);
    } finally {
      setLoadingAi(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [shiftId]);

  // Only fetch heavy marketplace data when user actually switches to that tab
  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === "ai" && !aiLoaded && !loadingAi) {
      fetchAiData();
    }
  };

  // Transition application status (e.g., Applied -> Confirmed)
  const handleUpdateStatus = async (appId: number, status: string) => {
    setProcessingAppId(appId);
    try {
      await applications.updateStatus(appId, status);
      toast({ title: status === "Confirmed" ? t('dashboard.ai.app_accepted') : t('dashboard.ai.app_rejected') });
      await fetchDetails();
    } catch (err) {
      toast({ variant: "destructive", title: t('common.error'), description: (err as Error).message });
    } finally {
      setProcessingAppId(null);
    }
  };

  // Mark the shift as finished, enabling the rating workflow
  const handleComplete = async (appId: number) => {
    setProcessingAppId(appId);
    try {
      await applications.completeShift(appId);
      toast({ title: t('dashboard.ai.shift_completed') });
      await fetchDetails();
    } catch (err) {
      toast({ variant: "destructive", title: t('common.error'), description: (err as Error).message });
    } finally {
      setProcessingAppId(null);
    }
  };

  const handleCancelShift = async () => {
    if (!window.confirm(t('dashboard.ai.confirm_cancel_shift'))) return;
    try {
      await shifts.cancel(shiftId);
      toast({ title: t('dashboard.ai.shift_cancelled') });
      fetchDetails();
    } catch (err) {
      toast({ variant: "destructive", title: t('common.error'), description: (err as Error).message });
    }
  };

  const handleCancelApplication = async (appId: number) => {
    if (!window.confirm(t('dashboard.ai.confirm_cancel_app'))) return;
    setProcessingAppId(appId);
    try {
      await applications.cancel(appId);
      toast({ title: t('dashboard.ai.shift_cancelled') });
      fetchDetails();
    } catch (err) {
      toast({ variant: "destructive", title: t('common.error'), description: (err as Error).message });
    } finally {
      setProcessingAppId(null);
    }
  };

  if (loading) return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Skeleton className="h-10 w-10 rounded-md" />
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
      <Skeleton className="h-[500px] w-full rounded-2xl" />
      <div className="space-y-4">
        <Skeleton className="h-10 w-full rounded-md" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    </div>
  );
  if (!shift) return <div className="text-center py-12 text-muted-foreground">{t('dashboard.ai.not_found')}</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => navigate("/dashboard/shifts")}>
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </Button>
          <PageHeader title={`${t('nav.shifts')}: ${shift.shiftDate}`} description={`${shift.startTime} - ${shift.endTime} • ${formatShiftDuration(shift.startTime, shift.endTime)} • ${shift.payAmount} ${t('common.currency')}`} />
        </div>
        
        <div className="flex items-center gap-2">
          {shift.status !== "Cancelled" && shift.status !== "Completed" && (
            <Button 
              variant="outline" 
              className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={handleCancelShift}
            >
              <XCircle className="mr-2 h-4 w-4" /> {t('common.cancel')}
            </Button>
          )}
        </div>
      </div>

      <div className="flex justify-between items-center -mb-2">
        <h2 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
          <Award className="h-4 w-4 text-primary" />
          {apps.length === 1 && activeTab === "applicants"
            ? t('dashboard.ai.only_one_applicant')
            : apps.length > 0 && activeTab === "applicants" 
            ? t('dashboard.ai.showing_analysis')
            : t('dashboard.ai.showing_suggestions')}
        </h2>
      </div>

      {shift.pharmacyLat && shift.pharmacyLng ? (
        <PharmacistsMap 
          center={[shift.pharmacyLat, shift.pharmacyLng]} 
          pharmacists={activeTab === "applicants" ? (ranked.length > 0 ? ranked : []) : aiDataset} 
          pharmacyName={shift.pharmacyName}
          isMarketplace={activeTab === "ai" || apps.length === 0}
          singleApplicantMode={activeTab === "applicants" && apps.length === 1}
          candidateCountOverride={activeTab === "applicants" ? apps.length : undefined}
        />
      ) : (
        <div className="bg-muted p-6 rounded-xl text-center text-sm text-muted-foreground mb-8 border border-dashed border-muted-foreground/30">
          <MapPin className="mx-auto mb-2 opacity-50" />
          {t('dashboard.ai.no_location_map')}
        </div>
      )}

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <TabsList>
            <TabsTrigger value="applicants">{t('nav.applications')} <Badge variant="secondary" className="ml-2 h-5 px-1.5">{apps.length}</Badge></TabsTrigger>
            <TabsTrigger value="ai">{t('dashboard.marketplace')}</TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2 bg-muted/40 p-1 rounded-lg border border-border">
            <span className="text-xs font-medium px-2 text-muted-foreground">{t('common.sort_by')}:</span>
            <select 
              className="bg-transparent text-sm font-medium border-none focus:ring-0 cursor-pointer outline-none"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
            >
              <option value="score">{t('dashboard.match_score')}</option>
              <option value="distance">{t('dashboard.distance')}</option>
              <option value="experience">{t('profile.experience_years')}</option>
              <option value="rating">{t('dashboard.rating_score')}</option>
            </select>
          </div>
        </div>
        
        <TabsContent value="applicants" className="space-y-4">
          {apps.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">{t('dashboard.ai.no_apps_yet')}</CardContent></Card>
          ) : (
            sortedRankedApps.map((a, index) => {
              const stats = ranked.find(x => x.pharmacistId === a.pharmacistId);
              return (
              <Card key={a.applicationId}>
                <CardContent className="pt-6">
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <h3
                        className="font-semibold text-lg cursor-pointer hover:underline text-primary"
                        onClick={() => setSelectedPharmacist({ id: a.pharmacistId, name: a.pharmacistName })}
                        title="Click to view profile"
                      >{a.pharmacistName}</h3>
                      <p className="text-sm text-muted-foreground">{t('dashboard.ai.applied_on')} {new Date(a.appliedAt).toLocaleDateString()}</p>
                      <div className="flex items-center gap-2 mt-2">
                         <Badge variant="secondary" className="flex items-center gap-1">
                           {t('dashboard.match_score')}: {a.matchScore || 0}%
                           {stats && (
                             <span className="text-[10px] opacity-60 font-normal">
                               ({t('dashboard.confidence_score')}: {stats.confidenceScore || 0}%)
                             </span>
                           )}
                         </Badge>
                         {typeof a.distanceKm === 'number' && a.distanceKm >= 0 ? (
                           <Badge variant="outline" className="text-primary border-primary/20">
                              {a.distanceKm.toFixed(1)} {t('dashboard.distance')}
                           </Badge>
                         ) : (
                           <Badge variant="outline" className="text-muted-foreground">{t('common.not_found')}</Badge>
                         )}
                         <Badge>{t(`apps.status.${a.status.toLowerCase()}`)}</Badge>
                         {stats?.isNewUser && (
                                                       <Badge variant="outline" className="bg-blue-50 text-blue-600 border-blue-200 text-[10px]">{t('dashboard.ai.new_profile')}</Badge>
                         )}
                      </div>
                    </div>
                    <div>
                      {/* Show action buttons based on application status and shift state */}
                      {a.status === "Applied" && shift.status === "Open" && (
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            className="text-primary hover:text-primary" 
                            onClick={() => navigate(`/dashboard/messages?appId=${a.applicationId}`)}
                          >
                            <MessageSquare className="mr-2 h-4 w-4" /> {t('dashboard.ai.chat')}
                          </Button>
                          <Button variant="outline" className="text-green-600 hover:text-green-700" onClick={() => handleUpdateStatus(a.applicationId, "Confirmed")} disabled={processingAppId !== null}>
                            {processingAppId === a.applicationId ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />} {t('dashboard.actions.approve')}
                          </Button>
                          <Button variant="outline" className="text-red-600 hover:text-red-700" onClick={() => handleUpdateStatus(a.applicationId, "Rejected")} disabled={processingAppId !== null}>
                            {processingAppId === a.applicationId ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <XCircle className="mr-2 h-4 w-4" />} {t('dashboard.actions.reject')}
                          </Button>
                        </div>
                      )}
                      {a.status === "Confirmed" && (
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            className="text-primary hover:text-primary" 
                            onClick={() => navigate(`/dashboard/messages?appId=${a.applicationId}`)}
                          >
                            <MessageSquare className="mr-2 h-4 w-4" /> {t('dashboard.ai.chat')}
                          </Button>
                          <Button variant="outline" className="text-blue-600 hover:text-blue-700" onClick={() => handleComplete(a.applicationId)} disabled={processingAppId !== null}>
                            {processingAppId === a.applicationId ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ClipboardCheck className="mr-2 h-4 w-4" />} {t('dashboard.mark_complete')}
                          </Button>
                          <Button 
                            variant="outline" 
                            className="text-red-600 hover:text-red-700 border-red-100" 
                            onClick={() => handleCancelApplication(a.applicationId)} 
                            disabled={processingAppId !== null}
                          >
                            {processingAppId === a.applicationId ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <XCircle className="mr-2 h-4 w-4" />} {t('common.cancel')}
                          </Button>
                        </div>
                      )}
                      {a.status === "Completed" && (
                        // Allow rating only after shift is completed
                        <Button 
                          variant={a.isRatedByMe ? "secondary" : "outline"} 
                          size="sm" 
                          onClick={() => !a.isRatedByMe && setRatingApp(a)}
                          disabled={a.isRatedByMe}
                        >
                          <Star className={`mr-2 h-4 w-4 ${a.isRatedByMe ? "text-yellow-500 fill-yellow-500" : "text-yellow-500 fill-yellow-500"}`} /> 
                          {a.isRatedByMe ? t('apps.already_rated') : t('dashboard.rate_pharmacist')}
                        </Button>
                      )}
                    </div>
                  </div>
                  {stats && (
                    <div className="bg-muted/50 p-4 rounded-xl text-xs space-y-2 border border-border/50">
                      <div className="flex items-center justify-between">
                        {/* Breakdown of how AI calculated the compatibility score */}
                        <div className="flex flex-col">
                          <p className="font-bold text-muted-foreground uppercase tracking-widest text-[9px]">{t('dashboard.ai_match_breakdown')}</p>
                          <p className="text-[8px] text-muted-foreground/60 italic">{t('dashboard.confidence_score')}: {stats.confidenceScore}%</p>
                        </div>
                        {index === 0 && apps.length > 0 && <Badge className="bg-primary/20 text-primary border-primary/30 text-[10px]">{t('dashboard.best_match')} ({t('nav.applications')})</Badge>}
                      </div>
                      <div className="grid grid-cols-2 gap-3 mt-1">
                        <div className="flex items-center gap-2 text-foreground/80">
                          {stats.locationScore > 50 ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <MapPin className="h-3 w-3" />} {t('dashboard.distance')}: {stats.locationScore}% ({stats.distanceKm > 0 ? `${stats.distanceKm.toFixed(1)} km` : t('common.loading')})
                        </div>
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2 text-foreground/80">
                            {stats.ratingScore > 70 ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <Star className="h-3 w-3" />} 
                            {t('dashboard.rating_score')}: {stats.ratingScore || 0}%
                          </div>
                          <div className="pl-5 text-[10px] text-muted-foreground flex flex-col">
                            <span className="flex items-center gap-1">
                              {(stats.averageRating || 0).toFixed(1)}/5 ({stats.ratingsCount || 0} {t('profile.ratings')})
                              {stats.isRatingEstimated && (
                                <Badge variant="outline" className="text-[8px] h-3 px-1 py-0 bg-blue-50 text-blue-600 border-blue-200">
                                  {t('dashboard.ai.estimated')}
                                </Badge>
                              )}
                            </span>
                            {stats.ratingsCount < 5 && !stats.isRatingEstimated && (
                              <span className="text-[8px] opacity-70">{t('dashboard.ai.low_confidence', { count: 5 - stats.ratingsCount })}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-foreground/80">
                          {stats.availabilityScore === 100 ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <Calendar className="h-3 w-3" />} {t('dashboard.availability')}: {stats.availabilityScore}%
                        </div>
                        <div className="flex items-center gap-2 text-foreground/80">
                          {stats.licenseScore === 100 ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <FileCheck className="h-3 w-3" />} {t('dashboard.license')}: {stats.licenseScore}% ({stats.licenseStatus})
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )})
          )}
        </TabsContent>
        
        <TabsContent value="ai" className="space-y-4">
          <div className="bg-primary/10 p-4 rounded-md text-sm text-primary mb-4 flex items-start gap-2">
            <Award className="h-5 w-5 mt-0.5 shrink-0" />
            <p>{t('dashboard.algorithm_desc')}</p>
          </div>
          
          {loadingAi && aiDataset.length === 0 ? (
            <div className="space-y-4">
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
          ) : aiDataset.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">{t('dashboard.ai.no_matches')}</CardContent></Card>
          ) : (
            sortedAi.map((r, i) => (
              <Card key={r.pharmacistId} className={`${i === 0 ? "border-primary bg-primary/5 shadow-md" : ""} transition-all duration-300`}>
                <CardContent className="pt-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        {i === 0 && <Badge className="bg-primary text-primary-foreground animate-pulse">{t('dashboard.ai.showing_suggestions')}</Badge>}
                        <h3
                          className="font-semibold text-lg cursor-pointer hover:underline text-primary"
                          onClick={() => setSelectedPharmacist({ id: r.pharmacistId, name: r.fullName })}
                          title="Click to view profile"
                        >{r.fullName}</h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mt-2">
                        <div className="flex items-center gap-1"><Star className="h-4 w-4 text-yellow-500 fill-yellow-500" /> {(r.averageRating || 0).toFixed(1)}</div>
                        <div className="flex items-center gap-1">
                          <MapPin className="h-4 w-4" /> 
                          {r.distanceKm > 0 ? `${(r.distanceKm || 0).toFixed(1)} km ${t('dashboard.ai.away')}` : t('dashboard.ai.no_location_map')}
                        </div>
                        <div>{r.experienceYears} {t('dashboard.ai.yr_exp')}</div>
                      </div>
                    </div>
                    <div className="text-right flex flex-row sm:flex-col items-center gap-4 sm:gap-0">
                      <div className="text-2xl font-black text-primary">{r.matchScore}%</div>
                      <div className="text-[10px] text-muted-foreground font-bold flex flex-col items-end">
                        <span>{t('dashboard.match_score')}</span>
                        <span className="text-[8px] opacity-60">{t('dashboard.confidence_score')}: {r.confidenceScore}%</span>
                      </div>
                    </div>
                  </div>
                  
                  {/* AI Explanation Block */}
                  <div className="bg-muted/50 p-4 rounded-xl text-xs space-y-2 border border-border/50">
                    <div className="flex justify-between items-center">
                      <p className="font-bold text-muted-foreground uppercase tracking-widest text-[9px]">{t('dashboard.ai.why_match')}</p>
                      <p className="text-[8px] text-muted-foreground/60 italic">{t('dashboard.confidence_score')}: {r.confidenceScore}%</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 mt-1">
                      <div className="flex items-center gap-2 text-foreground/80">
                        {r.locationScore > 50 ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <MapPin className="h-3 w-3" />} {t('dashboard.distance')}: {r.locationScore}% ({r.distanceKm > 0 ? `${r.distanceKm.toFixed(1)} km` : t('common.loading')})
                      </div>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 text-foreground/80">
                          {r.ratingScore > 70 ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <Star className="h-3 w-3" />} 
                          {t('dashboard.rating_score')}: {r.ratingScore}%
                        </div>
                        <div className="pl-5 text-[10px] text-muted-foreground flex flex-col">
                          <span className="flex items-center gap-1">
                            {(r.averageRating || 0).toFixed(1)}/5 ({r.ratingsCount || 0} {t('profile.ratings')})
                            {r.isRatingEstimated && (
                              <Badge variant="outline" className="text-[8px] h-3 px-1 py-0 bg-blue-50 text-blue-600 border-blue-200">
                                {t('dashboard.ai.estimated')}
                              </Badge>
                            )}
                          </span>
                          {r.ratingsCount < 5 && !r.isRatingEstimated && (
                            <span className="text-[8px] opacity-70">{t('dashboard.ai.low_confidence', { count: 5 - r.ratingsCount })}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-foreground/80">
                        {r.availabilityScore === 100 ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <Calendar className="h-3 w-3" />} {t('dashboard.availability')}: {r.availabilityScore}%
                      </div>
                      <div className="flex items-center gap-2 text-foreground/80">
                        {r.licenseScore === 100 ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <FileCheck className="h-3 w-3" />} {t('dashboard.license')}: {r.licenseScore}% ({r.licenseStatus})
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end">
                    {invitedIds.has(r.pharmacistId) ? (
                      <Badge className="bg-green-100 text-green-700 border-green-200 px-4 py-2 text-sm font-semibold flex items-center gap-1">
                        <Check className="h-4 w-4" /> {t('dashboard.invited')}
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-primary border-primary/30 hover:bg-primary/5"
                        onClick={() => handleInvite(r.pharmacistId)}
                        disabled={invitingId === r.pharmacistId}
                      >
                        {invitingId === r.pharmacistId
                          ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          : <MailPlus className="mr-2 h-4 w-4" />}
                        {t('dashboard.invite')}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      {ratingApp && (
        <RatingDialog
          open={!!ratingApp}
          onOpenChange={(open) => !open && setRatingApp(null)}
          applicationId={ratingApp.applicationId}
          rateeId={ratingApp.pharmacistUserId}
          rateeName={ratingApp.pharmacistName}
          onSuccess={fetchDetails}
        />
      )}

      <PharmacistProfileModal
        open={!!selectedPharmacist}
        onOpenChange={(open) => !open && setSelectedPharmacist(null)}
        pharmacistId={selectedPharmacist?.id ?? null}
        pharmacistName={selectedPharmacist?.name}
      />
    </div>
  );
};

export default OwnerShiftDetails;
