import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { shifts, pharmacy, type ShiftResponse } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Clock, DollarSign, Users, Briefcase, AlertCircle } from "lucide-react";
import { formatShiftDuration } from "@/lib/utils";

// Page for pharmacy owners to create and manage their job postings
const OwnerShifts = () => {
  const [shiftList, setShiftList] = useState<ShiftResponse[]>([]);
  const [pharmacyId, setPharmacyId] = useState<number | null>(null);
  const [hasPharmacy, setHasPharmacy] = useState(true);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ shiftDate: "", startTime: "", endTime: "", payAmount: "", minExperienceYears: "0", notes: "" });
  const { toast } = useToast();
  const { t } = useTranslation();

  // Load pharmacy context and associated shifts
  const fetchShifts = async () => {
    try {
      // First get the pharmacy to find its ID for shift association
      const myPharmacy = await pharmacy.getMy();
      if (!myPharmacy || !myPharmacy.pharmacyId) {
        setHasPharmacy(false);
        setLoading(false);
        return;
      }
      setPharmacyId(myPharmacy.pharmacyId);
      setHasPharmacy(true);
      const myShifts = await shifts.getByPharmacy(myPharmacy.pharmacyId);
      setShiftList(myShifts);
    } catch {
      // Fallback: try to load all open shifts if pharmacy-specific load fails
      try {
        const allShifts = await shifts.getAll();
        setShiftList(allShifts);
      } catch (err) {
        toast({ variant: "destructive", title: t('common.error'), description: (err as Error).message });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchShifts(); }, []);

  // Post a new shift to the marketplace
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPharmacy) {
      toast({ variant: "destructive", title: t('common.no_pharmacy_profile'), description: t('common.setup_pharmacy_first') });
      return;
    }
    setCreating(true);
    try {
      await shifts.create({
        pharmacyId: pharmacyId ?? 0,
        shiftDate: form.shiftDate,
        startTime: form.startTime,
        endTime: form.endTime,
        payAmount: Number(form.payAmount),
        minExperienceYears: Number(form.minExperienceYears),
        notes: form.notes || undefined,
      });
      setForm({ shiftDate: "", startTime: "", endTime: "", payAmount: "", minExperienceYears: "0", notes: "" });
      setDialogOpen(false);
      fetchShifts();
      toast({ title: t('pharmacy.shift_posted_success') });
    } catch (err) {
      toast({ variant: "destructive", title: t('common.error'), description: (err as Error).message });
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-primary" size={32} /></div>;

  if (!hasPharmacy) return (
    <div>
      <PageHeader title={t('nav.shifts')} description={t('pharmacy.shifts_desc')} />
      <Card className="shadow-card border-warning/30 bg-warning/5">
        <CardContent className="py-12 text-center space-y-4">
          <AlertCircle className="mx-auto text-warning" size={40} />
          <div>
            <p className="font-semibold text-foreground">{t('common.no_pharmacy_profile')}</p>
            <p className="text-sm text-muted-foreground mt-1">{t('common.setup_pharmacy_first')}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div>
      <PageHeader title={t('common.manage_shifts')} description={t('pharmacy.shifts_desc')} action={
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4" />{t('common.post_shift')}</Button>
          </DialogTrigger>
          <DialogContent>
          <DialogHeader><DialogTitle>{t('common.post_new_shift')}</DialogTitle></DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-2"><Label>{t('common.date')}</Label><Input type="date" name="shiftDate" value={form.shiftDate} onChange={(e) => setForm((p) => ({ ...p, shiftDate: e.target.value }))} required /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2"><Label>{t('common.start_time')}</Label><Input type="time" name="startTime" value={form.startTime} onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))} required /></div>
                <div className="space-y-2"><Label>{t('common.end_time')}</Label><Input type="time" name="endTime" value={form.endTime} onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))} required /></div>
              </div>
              <div className="space-y-2"><Label>{t('common.pay')} ({t('common.currency')})</Label><Input type="number" name="payAmount" value={form.payAmount} onChange={(e) => setForm((p) => ({ ...p, payAmount: e.target.value }))} required /></div>
              <div className="space-y-2"><Label>{t('common.min_exp')}</Label><Input type="number" name="minExperienceYears" value={form.minExperienceYears} onChange={(e) => setForm((p) => ({ ...p, minExperienceYears: e.target.value }))} /></div>
              <div className="space-y-2"><Label>{t('common.notes')}</Label><Textarea name="notes" value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} rows={3} /></div>
              <Button type="submit" className="w-full" disabled={creating}>
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{t('common.post_shift')}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      } />

      {shiftList.length === 0 ? (
        <Card className="shadow-card"><CardContent className="py-12 text-center text-muted-foreground">{t('common.no_shifts')}</CardContent></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shiftList.map((s) => (
            <Card key={s.shiftId} className="shadow-card">
              <CardContent className="pt-5">
                <div className="flex justify-between items-start mb-3">
                  <h3 className="font-semibold text-foreground">{s.shiftDate}</h3>
                  <Badge variant="secondary">{t(`apps.status.${s.status.toLowerCase()}`)}</Badge>
                </div>
                <div className="space-y-1.5 text-sm text-muted-foreground mb-4">
                  <div className="flex items-center gap-2"><Clock size={14} />{s.startTime} - {s.endTime} • {formatShiftDuration(s.startTime, s.endTime)}</div>
                  <div className="flex items-center gap-2"><DollarSign size={14} />{s.payAmount} {t('common.currency')}</div>
                  {s.minExperienceYears > 0 && <div className="flex items-center gap-2"><Briefcase size={14} />{t('common.min_exp')}: {s.minExperienceYears}</div>}
                  <div className="flex items-center gap-2"><Users size={14} />{s.applicationCount} {s.applicationCount === 1 ? t('common.applicant_count') : t('common.applicants_count')}</div>
                </div>
                <Button variant="outline" className="w-full" asChild>
                  <Link to={`/dashboard/shifts/${s.shiftId}`}>{t('common.view_details')}</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default OwnerShifts;
