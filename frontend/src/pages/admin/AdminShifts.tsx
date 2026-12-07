import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { admin, shifts as shiftsApi, type ShiftResponse } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Calendar, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Admin page: view and filter all shifts across the platform
const AdminShifts = () => {
  const [shiftList, setShiftList] = useState<ShiftResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { t } = useTranslation();

  // Read ?status= query param so KPI card deep-links work automatically
  const [searchParams, setSearchParams] = useSearchParams();
  const statusFilter = searchParams.get("status") || "all";

  useEffect(() => {
    // Fetch a large page of shifts so admin sees the full picture
    admin
      .getAllShifts()
      .then(setShiftList)
      .catch((err) =>
        toast({ variant: "destructive", title: "Error", description: (err as Error).message })
      )
      .finally(() => setLoading(false));
  }, []);

  // Filter client-side by the status query param
  const filtered =
    statusFilter === "all"
      ? shiftList
      : shiftList.filter((s) => s.status?.toLowerCase() === statusFilter.toLowerCase());

  // Map status to a colour class
  const statusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case "open":       return "bg-emerald-100 text-emerald-700 border-none";
      case "confirmed":  return "bg-blue-100 text-blue-700 border-none";
      case "completed":  return "bg-purple-100 text-purple-700 border-none";
      case "cancelled":  return "bg-red-100 text-red-600 border-none";
      default:           return "";
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title={t('nav.shifts')}
        description={t('admin.shifts_all_desc', "All shifts posted across the platform")}
      />

      {/* Status filter — pre-selected by the URL query param from the KPI card click */}
      <div className="flex items-center gap-3">
        <Select
          value={statusFilter}
          onValueChange={(v) => setSearchParams(v === "all" ? {} : { status: v })}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder={t('common.filter_by_status')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('common.all')} {t('nav.shifts')}</SelectItem>
            <SelectItem value="open">{t('apps.status.open')}</SelectItem>
            <SelectItem value="confirmed">{t('apps.status.confirmed')}</SelectItem>
            <SelectItem value="completed">{t('apps.status.completed')}</SelectItem>
            <SelectItem value="cancelled">{t('apps.status.cancelled')}</SelectItem>
          </SelectContent>
        </Select>

        <span className="text-sm text-muted-foreground">
          {filtered.length} {filtered.length === 1 ? t('nav.shifts').slice(0, -1) : t('nav.shifts')}
        </span>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {t('common.loading')}
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('common.no_shifts')}</p>
      ) : (
        <div className="rounded-xl border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>{t('pharmacy.my_pharmacy')}</TableHead>
                <TableHead>{t('common.date')}</TableHead>
                <TableHead>{t('common.time')}</TableHead>
                <TableHead>{t('common.pay')}</TableHead>
                <TableHead>{t('nav.applications')}</TableHead>
                <TableHead>{t('common.status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s) => (
                <TableRow key={s.shiftId} className="hover:bg-muted/30 transition-colors">
                  <TableCell className="font-medium">{s.pharmacyName || "—"}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-sm">
                      <Calendar size={12} className="text-muted-foreground" />
                      {s.shiftDate}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Clock size={12} />
                      {s.startTime} – {s.endTime}
                    </div>
                  </TableCell>
                  <TableCell className="font-medium text-emerald-600">
                    {s.payAmount ? `${s.payAmount} ${t('common.currency')}` : "—"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {s.applicationCount ?? 0}
                  </TableCell>
                  <TableCell>
                    <Badge className={`text-[11px] capitalize ${statusColor(s.status)}`}>
                      {t(`apps.status.${s.status?.toLowerCase()}`)}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};

export default AdminShifts;
