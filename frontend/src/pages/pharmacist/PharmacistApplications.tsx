import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { applications, type ApplicationResponse } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { RatingDialog } from "@/components/RatingDialog";
import { useToast } from "@/hooks/use-toast";
import { Loader2, FileText, Clock, DollarSign, Star, MailOpen, CheckCircle, XCircle, MapPin, MessageSquare } from "lucide-react";
import { formatShiftDuration } from "@/lib/utils";

const statusColors: Record<string, string> = {
  applied:   "bg-blue-50 text-blue-700 border-blue-200",
  invited:   "bg-purple-50 text-purple-700 border-purple-200",
  confirmed: "bg-green-50 text-green-700 border-green-200",
  completed: "bg-gray-100 text-gray-700 border-gray-200",
  rejected:  "bg-red-50 text-red-700 border-red-200",
  withdrawn: "bg-orange-50 text-orange-700 border-orange-200",
};

// Page for pharmacists to track their shift applications and respond to invitations
const PharmacistApplications = () => {
  const [apps, setApps] = useState<ApplicationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  // Modal state for rating the pharmacy owner after a shift is finished
  const [ratingApp, setRatingApp] = useState<ApplicationResponse | null>(null);
  const [acceptingId, setAcceptingId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { t } = useTranslation();

  // Load applications and prioritize 'Invited' ones to catch pharmacist's attention
  const fetchApps = () => {
    setLoading(true);
    applications.getMy()
      .then(data => {
        const sorted = [...data].sort((a, b) => {
          if (a.status === "Invited" && b.status !== "Invited") return -1;
          if (b.status === "Invited" && a.status !== "Invited") return 1;
          return new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime();
        });
        setApps(sorted);
      })
      .catch((err) => toast({ variant: "destructive", title: "Error", description: (err as Error).message }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchApps(); }, []);

  // Convert a direct invitation into a standard 'Applied' status
  const handleAcceptInvite = async (app: ApplicationResponse) => {
    setAcceptingId(app.applicationId);
    try {
      await applications.acceptInvite(app.applicationId);
      toast({ title: "Invitation Accepted", description: `You've applied for the shift at ${app.pharmacyName}` });
      fetchApps();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    } finally {
      setAcceptingId(null);
    }
  };

  // Reject the invitation, removing it from the active list
  const handleRejectInvite = async (app: ApplicationResponse) => {
    setRejectingId(app.applicationId);
    try {
      await applications.rejectInvite(app.applicationId);
      toast({ title: "Invitation Declined", description: `You declined the invite from ${app.pharmacyName}` });
      fetchApps();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    } finally {
      setRejectingId(null);
    }
  };

  const handleWithdraw = async (appId: number) => {
    setCancellingId(appId);
    try {
      await applications.withdraw(appId);
      toast({ title: "Application Withdrawn" });
      fetchApps();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    } finally {
      setCancellingId(null);
    }
  };

  const handleCancel = async (appId: number) => {
    if (!window.confirm("Are you sure you want to cancel this confirmed shift? This may impact your reliability rating.")) return;
    setCancellingId(appId);
    try {
      await applications.cancel(appId);
      toast({ title: "Shift Cancelled", description: "The shift has been cancelled." });
      fetchApps();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-primary" size={32} /></div>;

  const inviteCount = apps.filter(a => a.status === "Invited").length;

  return (
    <div>
      <PageHeader
        title={t('apps.title')}
        description={inviteCount > 0 ? `${inviteCount} pending invitation${inviteCount > 1 ? "s" : ""} - respond now!` : "Track your shift applications and invitations"}
      />

      {apps.length === 0 ? (
        <Card className="shadow-card">
          <CardContent className="py-12 text-center text-muted-foreground">
            <FileText className="mx-auto mb-3 text-muted-foreground/50" size={40} />
            <p>{t('apps.no_apps')}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {apps.map((a) => (
            <Card
              key={a.applicationId}
              className={`shadow-card transition-all ${
                a.status === "Invited"
                  ? "border-purple-300 ring-2 ring-purple-100 shadow-purple-100"
                  : ""
              }`}
            >
              <CardContent className="py-4">
                {/* Invited banner */}
                {a.status === "Invited" && (
                  <div className="flex items-center gap-2 text-purple-700 text-xs font-semibold mb-3 bg-purple-50 px-3 py-2 rounded-lg border border-purple-200">
                    <MailOpen size={14} />
                    {t('apps.invited_banner')}
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-foreground">{a.pharmacyName}</p>
                        <p className="text-sm text-muted-foreground">{a.pharmacyAddress}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {a.pharmacyLat && a.pharmacyLng && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs border-primary/20 hover:border-primary/50 text-primary"
                            onClick={() => window.open(`https://www.google.com/maps?q=${a.pharmacyLat},${a.pharmacyLng}`, "_blank")}
                          >
                            <MapPin size={14} />
                            {t('apps.map')}
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 text-xs border-primary/20 hover:border-primary/50 text-primary"
                          onClick={() => navigate(`/dashboard/messages?appId=${a.applicationId}`)}
                        >
                          <MessageSquare size={14} />
                          {t('apps.message')}
                        </Button>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock size={12} />{a.shiftDate} • {a.startTime} - {a.endTime} • {formatShiftDuration(a.startTime, a.endTime)}
                      </span>
                      <span className="flex items-center gap-1">
                        <DollarSign size={12} />{a.payAmount} {t('common.currency')}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {a.status === "Invited"
                        ? `Invited on ${new Date(a.appliedAt).toLocaleDateString()}`
                        : `Applied ${new Date(a.appliedAt).toLocaleDateString()}`}
                    </p>
                  </div>
                  <Badge className={statusColors[a.status?.toLowerCase()] || ""} variant="outline">
                    {t(`apps.status.${a.status.toLowerCase()}`)}
                  </Badge>
                </div>

                {/* Status specific actions */}
                <div className="mt-3 flex gap-2">
                  {a.status === "Applied" && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full text-red-600 border-red-200 hover:bg-red-50"
                      onClick={() => handleWithdraw(a.applicationId)}
                      disabled={cancellingId === a.applicationId}
                    >
                      {cancellingId === a.applicationId ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <XCircle className="mr-2 h-4 w-4" />}
                      {t('apps.withdraw')}
                    </Button>
                  )}

                  {a.status === "Confirmed" && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full text-red-600 border-red-200 hover:bg-red-50"
                      onClick={() => handleCancel(a.applicationId)}
                      disabled={cancellingId === a.applicationId}
                    >
                      {cancellingId === a.applicationId ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <XCircle className="mr-2 h-4 w-4" />}
                      {t('apps.cancel_shift')}
                    </Button>
                  )}
                </div>

                {/* Accept / Decline buttons for Invited */}
                {a.status === "Invited" && (
                  <div className="flex gap-2 mt-3">
                    <Button
                      variant="default"
                      size="sm"
                      className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
                      onClick={() => handleAcceptInvite(a)}
                      disabled={acceptingId === a.applicationId || rejectingId === a.applicationId}
                    >
                      {acceptingId === a.applicationId
                        ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        : <CheckCircle className="mr-2 h-4 w-4" />}
                      {t('apps.accept')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 text-red-600 border-red-200 hover:bg-red-50"
                      onClick={() => handleRejectInvite(a)}
                      disabled={acceptingId === a.applicationId || rejectingId === a.applicationId}
                    >
                      {rejectingId === a.applicationId
                        ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        : <XCircle className="mr-2 h-4 w-4" />}
                      {t('apps.decline')}
                    </Button>
                  </div>
                )}

                {/* Rate Owner after Completed */}
                {a.status === "Completed" && (
                  <Button
                    variant={a.isRatedByMe ? "secondary" : "outline"}
                    size="sm"
                    className="w-full mt-3"
                    onClick={() => !a.isRatedByMe && setRatingApp(a)}
                    disabled={a.isRatedByMe}
                  >
                    <Star className={`mr-2 h-4 w-4 ${a.isRatedByMe ? "text-yellow-500 fill-yellow-500" : ""}`} />
                    {a.isRatedByMe ? t('apps.already_rated') : t('apps.rate_owner')}
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {ratingApp && (
        <RatingDialog
          open={!!ratingApp}
          onOpenChange={(open) => !open && setRatingApp(null)}
          applicationId={ratingApp.applicationId}
          rateeId={ratingApp.ownerUserId}
          rateeName={ratingApp.pharmacyName}
          onSuccess={fetchApps}
        />
      )}
    </div>
  );
};

export default PharmacistApplications;
