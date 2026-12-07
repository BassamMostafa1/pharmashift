import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { admin, type AuditLogDto } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { 
  Loader2, ClipboardList, User, Calendar, 
  CheckCircle2, AlertCircle, Clock, Star, Info
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card } from "@/components/ui/card";

// Map audit actions to badge colours and icons
const getActionMeta = (action: string) => {
  const a = action?.toLowerCase();
  if (a.includes("apply"))      return { color: "bg-blue-100 text-blue-700", icon: <Clock size={12} /> };
  if (a.includes("confirmed"))  return { color: "bg-emerald-100 text-emerald-700", icon: <CheckCircle2 size={12} /> };
  if (a.includes("completed"))  return { color: "bg-purple-100 text-purple-700", icon: <CheckCircle2 size={12} /> };
  if (a.includes("rejected") || a.includes("cancel")) return { color: "bg-red-100 text-red-600", icon: <AlertCircle size={12} /> };
  if (a.includes("rate"))       return { color: "bg-amber-100 text-amber-700", icon: <Star size={12} /> };
  return { color: "bg-muted text-muted-foreground", icon: <Info size={12} /> };
};

/**
 * Admin page: view all application-related activity using the platform audit log.
 * Provides a chronological history of how shifts are being filled and completed.
 */
const AdminApplications = () => {
  const APPLICATION_ACTIONS = ["Apply", "Confirmed", "Completed", "Rate", "Cancel", "Withdraw"];
  const { t } = useTranslation();

  const { data: logs = [], isLoading, refetch } = useQuery<AuditLogDto[]>({
    queryKey: ["adminApplicationAudit"],
    queryFn: () => admin.getAudit(undefined, undefined),
    refetchInterval: 30000,
  });

  // Keep only entries that relate to shift applications and interactions
  const appLogs = logs.filter((l) =>
    APPLICATION_ACTIONS.some((a) => l.action?.toLowerCase().includes(a.toLowerCase()))
  );

  const formatDetails = (details: string | undefined) => {
    if (!details) return "—";
    // If it's a rating, make it look nice
    if (details.includes("Score:")) {
      const match = details.match(/Score: (\d+)/);
      if (match) {
        return (
          <div className="flex items-center gap-1">
            <span className="text-amber-500 flex italic font-bold">
              {match[1]} <Star size={10} className="fill-current mt-0.5 ml-0.5" />
            </span>
            <span className="text-muted-foreground ml-1 opacity-60">rating given</span>
          </div>
        );
      }
    }
    return details;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title={t('dashboard.audit.title', "Applications History")}
        description={t('dashboard.audit.desc', "Monitoring all pharmacist interactions and shift assignments")}
      />

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary opacity-20" />
          <p className="text-sm text-muted-foreground animate-pulse">{t('dashboard.audit.loading')}</p>
        </div>
      ) : appLogs.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-20 text-muted-foreground border-dashed bg-muted/20">
          <ClipboardList size={48} className="opacity-10" />
          <p className="text-base font-medium">{t('dashboard.audit.no_events')}</p>
        </Card>
      ) : (
        <Card className="rounded-xl border shadow-sm overflow-hidden bg-card">
          <div className="bg-muted/30 px-4 py-3 border-b flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-background font-bold">{appLogs.length}</Badge>
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('admin.total_events', "Total Events")}</span>
            </div>
            <button onClick={() => refetch()} className="text-[10px] font-bold text-primary hover:underline">{t('admin.refresh', "Refresh List")}</button>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/10 hover:bg-muted/10">
                <TableHead className="w-[180px]">{t('dashboard.audit.table.user')}</TableHead>
                <TableHead className="w-[140px]">{t('dashboard.audit.table.action')}</TableHead>
                <TableHead className="w-[150px]">{t('dashboard.audit.table.entity')}</TableHead>
                <TableHead>{t('dashboard.audit.table.details')}</TableHead>
                <TableHead className="text-right">{t('common.date')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {appLogs.map((log) => {
                const meta = getActionMeta(log.action);
                return (
                  <TableRow key={log.auditLogId} className="hover:bg-muted/20 transition-colors border-border/40">
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-full bg-primary/5 flex items-center justify-center border border-primary/10">
                          <User size={14} className="text-primary" />
                        </div>
                        <span className="font-semibold text-sm truncate max-w-[120px]">{log.userFullName || "System"}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={`text-[10px] font-bold px-2 py-0.5 flex items-center gap-1.5 w-fit border-none shadow-none ${meta.color}`}>
                        {meta.icon}
                        {t(`dashboard.audit.actions.${log.action?.toLowerCase()}`, { defaultValue: log.action })}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-foreground/80">{log.entity}</span>
                        {log.entityId && <span className="text-[10px] text-muted-foreground font-mono">ID: #{log.entityId}</span>}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDetails(log.details)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-col items-end gap-0.5">
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          {log.createdAt ? new Date(log.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : "—"}
                        </div>
                        <div className="text-[10px] opacity-40 flex items-center gap-1">
                          <Clock size={10} />
                          {log.createdAt ? new Date(log.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : ""}
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
};

export default AdminApplications;
