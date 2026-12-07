import { useEffect, useState } from "react";
import { pharmacist as pharmacistApi, type PharmacistResponse } from "@/lib/api";
import { useTranslation } from "react-i18next";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Star, MapPin, Briefcase, Phone, Mail, FileCheck,
  BookOpen, Calendar, CheckCircle2, XCircle, Loader2
} from "lucide-react";

interface Props {
  pharmacistId: number | null;
  pharmacistName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const DAY_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Modal shown when an owner clicks a pharmacist's name to view full profile
export const PharmacistProfileModal = ({ pharmacistId, pharmacistName, open, onOpenChange }: Props) => {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<PharmacistResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !pharmacistId) return;
    setLoading(true);
    setError(null);
    setProfile(null);

    pharmacistApi.getPublicProfile(pharmacistId)
      .then(setProfile)
      .catch(() => setError(t('common.error')))
      .finally(() => setLoading(false));
  }, [open, pharmacistId]);

  const licenseColor = {
    Approved: "bg-green-100 text-green-700 border-green-200",
    Pending:  "bg-yellow-100 text-yellow-700 border-yellow-200",
    Rejected: "bg-red-100 text-red-700 border-red-200",
  }[profile?.licenseStatus ?? "Pending"] ?? "bg-gray-100 text-gray-600";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="text-lg font-bold">{pharmacistName ?? t('common.loading')}</span>
            {profile && (
              <Badge className={`text-xs border ${licenseColor}`}>
                <FileCheck className="h-3 w-3 mr-1" />
                {t(`profile.${profile.licenseStatus?.toLowerCase()}`, profile.licenseStatus)}
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        {loading && (
          <div className="space-y-3 pt-2">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 text-red-600 py-4">
            <XCircle className="h-4 w-4" /> {error}
          </div>
        )}

        {profile && !loading && (
          <div className="space-y-5 pt-1">
            {/* ── Basic Info ── */}
            <div className="space-y-2 text-sm">
              {profile.email && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="h-4 w-4 shrink-0" />
                  <span>{profile.email}</span>
                </div>
              )}
              {profile.phone && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Phone className="h-4 w-4 shrink-0" />
                  <span>{profile.phone}</span>
                </div>
              )}
              {profile.addressText && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="h-4 w-4 shrink-0 text-cyan-500" />
                  <span>{profile.addressText}</span>
                </div>
              )}
              {profile.bio && (
                <p className="text-muted-foreground italic border-l-2 border-primary/30 pl-3 mt-2">
                  {profile.bio}
                </p>
              )}
            </div>

            {/* ── Stats Row ── */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-muted/50 rounded-xl p-3 text-center border border-border/50">
                <div className="flex items-center justify-center gap-1 text-yellow-500 mb-1">
                  <Star className="h-4 w-4 fill-yellow-500" />
                  <span className="font-bold text-foreground">{profile.averageRating.toFixed(1)}</span>
                </div>
                <p className="text-[10px] text-muted-foreground">{t('profile.ratings')} ({profile.totalRatings})</p>
              </div>
              <div className="bg-muted/50 rounded-xl p-3 text-center border border-border/50">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Briefcase className="h-4 w-4 text-primary" />
                  <span className="font-bold text-foreground">{profile.experienceYears}</span>
                </div>
                <p className="text-[10px] text-muted-foreground">{t('profile.experience_years')}</p>
              </div>
              <div className="bg-muted/50 rounded-xl p-3 text-center border border-border/50">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span className="font-bold text-foreground">{profile.completedShifts}</span>
                </div>
                <p className="text-[10px] text-muted-foreground">{t('profile.completed_shifts')}</p>
              </div>
            </div>

            {/* ── License ── */}
            {profile.licenseNumber && (
              <div className="bg-muted/40 rounded-xl p-3 border border-border/50 text-sm">
                <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wide mb-1">
                  {t('profile.license')}
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-foreground font-mono">{profile.licenseNumber}</span>
                  <Badge className={`text-xs border ${licenseColor}`}>
                    {t(`profile.${profile.licenseStatus?.toLowerCase()}`, profile.licenseStatus)}
                  </Badge>
                </div>
                {profile.licenseStatus === "Rejected" && profile.licenseRejectionReason && (
                  <p className="text-red-600 text-xs mt-1">{profile.licenseRejectionReason}</p>
                )}
              </div>
            )}

            {/* ── Availability ── */}
            {profile.availability && profile.availability.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> {t('availability.title')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {DAY_ORDER.map(day => {
                    const avail = profile.availability.find(a => a.dayOfWeek === day);
                    const isAvailable = avail?.isAvailable ?? false;
                    return (
                      <div
                        key={day}
                        className={`px-3 py-1 rounded-full text-xs font-medium border ${
                          isAvailable
                            ? "bg-green-50 text-green-700 border-green-200"
                            : "bg-muted text-muted-foreground border-border"
                        }`}
                      >
                        {t(`availability.days.${day}`, day)}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── Courses ── */}
            {profile.courses && profile.courses.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5" /> {t('courses.title')} ({profile.courses.length})
                </p>
                <div className="space-y-2">
                  {profile.courses.map(course => (
                    <div
                      key={course.certId}
                      className="flex items-center gap-3 bg-muted/40 rounded-xl px-3 py-2 border border-border/50"
                    >
                      <BookOpen className="h-4 w-4 text-primary shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{course.courseName}</p>
                        <p className="text-[10px] text-muted-foreground">{course.uploadedAt}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {(!profile.courses || profile.courses.length === 0) && profile.courseCount > 0 && (
              <div className="text-sm text-muted-foreground">
                <BookOpen className="inline h-3.5 w-3.5 mr-1" />{profile.courseCount} {t('courses.title')}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
