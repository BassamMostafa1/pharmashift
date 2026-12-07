import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { admin, type LicenseReviewDto } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Check, X, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

// Admin page for reviewing and verifying professional pharmacist licenses
const AdminLicenses = () => {
  const [licenses, setLicenses] = useState<LicenseReviewDto[]>([]);
  const [loading, setLoading] = useState(true);
  // Track which user is currently being rejected to show the reason modal
  const [rejectingUser, setRejectingUser] = useState<LicenseReviewDto | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const { toast } = useToast();
  const { t } = useTranslation();

  // Load only 'Pending' licenses that require administrative action
  const fetchLicenses = () => {
    setLoading(true);
    admin.getLicenses("Pending")
      .then(setLicenses)
      .catch((err) => toast({ variant: "destructive", title: "Error", description: (err as Error).message }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchLicenses();
  }, []);

  // Grant 'Approved' status, allowing the pharmacist to start applying for shifts
  const handleApprove = async (id: number) => {
    try {
      await admin.reviewLicense(id, { action: "Approve" });
      toast({ title: "License approved" });
      fetchLicenses();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    }
  };

  // Submit rejection with a reason so the pharmacist knows what to fix
  const submitReject = async () => {
    if (!rejectingUser) return;
    try {
      await admin.reviewLicense(rejectingUser.pharmacistId, { action: "Reject", rejectionReason });
      toast({ title: "License rejected" });
      setRejectingUser(null);
      setRejectionReason("");
      fetchLicenses();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t('license_verification.title')} description={t('license_verification.subtitle')} />
      
      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('dashboard.table.role')}</TableHead>
              <TableHead>{t('pharmacy.license_number')}</TableHead>
              <TableHead>{t('license_verification.view_document')}</TableHead>
              <TableHead>{t('dashboard.table.joined')}</TableHead>
              <TableHead className="text-right rtl:text-left">{t('dashboard.table.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={5} className="text-center py-8"><Loader2 className="animate-spin mx-auto text-primary" /></TableCell></TableRow>
            ) : licenses.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">{t('license_verification.no_pending')}</TableCell></TableRow>
            ) : (
              licenses.map(l => (
                <TableRow key={l.pharmacistId}>
                  <TableCell>
                    <div className="font-medium">{l.fullName}</div>
                    <div className="text-sm text-muted-foreground">{l.email}</div>
                  </TableCell>
                  <TableCell>{l.licenseNumber || "-"}</TableCell>
                  <TableCell>
                    {l.licenseImageUrl ? (
                      <a href={l.licenseImageUrl} target="_blank" rel="noreferrer" className="flex items-center text-primary hover:underline">
                        {t('license_verification.view_document')} <ExternalLink className="ml-1 h-3 w-3 rtl:mr-1 rtl:ml-0" />
                      </a>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell>{l.createdAt}</TableCell>
                  <TableCell className="text-right space-x-2 rtl:space-x-reverse rtl:text-left">
                    <Button variant="outline" size="sm" onClick={() => handleApprove(l.pharmacistId)}>
                      <Check className="h-4 w-4 mr-1 rtl:ml-1 rtl:mr-0 text-green-500" /> {t('dashboard.actions.approve')}
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => setRejectingUser(l)}>
                      <X className="h-4 w-4 mr-1 rtl:ml-1 rtl:mr-0" /> {t('dashboard.actions.reject')}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!rejectingUser} onOpenChange={(open) => !open && setRejectingUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('license_verification.reject_title')}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-4">{t('license_verification.reject_reason_label')}</p>
            <Textarea
              placeholder={t('license_verification.reject_placeholder')}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectingUser(null)}>{t('common.cancel')}</Button>
            <Button variant="destructive" onClick={submitReject} disabled={!rejectionReason.trim()}>{t('license_verification.confirm_rejection')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminLicenses;
