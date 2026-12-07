import { useQuery } from "@tanstack/react-query";
import { admin } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { DashboardKpis } from "@/components/admin/DashboardKpis";
import { DashboardCharts } from "@/components/admin/DashboardCharts";
import { ActivityTimeline } from "@/components/admin/ActivityTimeline";
import { DashboardInsights } from "@/components/admin/DashboardInsights";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, RefreshCw, Download, ShieldAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";

// Central command center for system administrators to monitor platform health
export default function AdminDashboard() {
  const { toast } = useToast();
  // UI state for export operations and data filtering
  const [exporting, setExporting] = useState(false);
  const [roleFilter, setRoleFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const dashboardRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();

  // Fetch core system metrics (total users, shifts, success rate)
  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useQuery({
    queryKey: ["adminStats"],
    queryFn: admin.getStats,
    refetchInterval: 30000, 
  });

  // Fetch AI-generated insights and system alerts
  const { data: insights, isLoading: insightsLoading, refetch: refetchInsights } = useQuery({
    queryKey: ["adminInsights"],
    queryFn: admin.getInsights,
    refetchInterval: 60000,
  });

  // Fetch filtered audit logs for compliance monitoring
  const { data: auditLogs, isLoading: auditLoading, refetch: refetchAudit } = useQuery({
    queryKey: ["adminAudit", roleFilter, actionFilter],
    queryFn: () => admin.getAudit(roleFilter === "all" ? undefined : roleFilter, actionFilter === "all" ? undefined : actionFilter),
    refetchInterval: 30000,
  });

  // Manual trigger to sync all dashboard data
  const handleRefresh = () => {
    refetchStats();
    refetchInsights();
    refetchAudit();
    toast({ title: "Data Synced", description: "Dashboard has been updated with latest metrics." });
  };

  // Generate a high-fidelity PDF report of the current dashboard state
  const exportReport = async () => {
    if (!dashboardRef.current) return;
    setExporting(true);
    
    try {
      await new Promise(r => setTimeout(r, 500));
      
      const canvas = await html2canvas(dashboardRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        ignoreElements: (el) => el.tagName === 'BUTTON' || el.classList.contains('no-export')
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`PharmaShift-Report-${new Date().toISOString().split('T')[0]}.pdf`);
      
      toast({ title: "Success", description: "Report downloaded successfully." });
    } catch (err) {
      console.error(err);
      toast({ variant: "destructive", title: "Export Failed", description: "Could not generate PDF report." });
    } finally {
      setExporting(false);
    }
  };

  const isDataLoading = statsLoading || insightsLoading || auditLoading;

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12" ref={dashboardRef}>
      <PageHeader 
        title={t('admin.dashboard')} 
        description={t('admin.dashboard_desc', "Advanced platform monitoring and automated insights")}
        action={
          <div className="flex gap-2 no-export">
            <Button variant="outline" size="sm" onClick={exportReport} disabled={exporting} className="gap-2">
              {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              {exporting ? t('admin.generating') : t('admin.download_report')}
            </Button>
            <Button variant="outline" size="sm" onClick={handleRefresh} className="gap-2">
              <RefreshCw size={14} className={isDataLoading ? "animate-spin" : ""} />
              {t('admin.refresh')}
            </Button>
          </div>
        }
      />

      <DashboardInsights insights={insights || null} loading={insightsLoading} />

      {isDataLoading && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground bg-primary/5 p-2 rounded-lg w-fit animate-pulse">
          <Loader2 size={12} className="animate-spin" />
          {t('admin.syncing')}
        </div>
      )}

      {/* KPI cards — skeleton shown inside each card while stats load */}
      {(!statsLoading && !stats) ? (
        <Card className="border-destructive/20 bg-destructive/5">
          <CardContent className="py-8 text-center">
            <ShieldAlert className="mx-auto h-8 w-8 text-destructive mb-3" />
            <p className="text-sm font-medium text-destructive">{t('admin.load_failed')}</p>
            <Button variant="outline" size="sm" onClick={() => refetchStats()} className="mt-4">{t('admin.reconnect')}</Button>
          </CardContent>
        </Card>
      ) : (
        <DashboardKpis stats={stats ?? { totalUsers: 0, totalPharmacists: 0, totalOwners: 0, pendingLicenses: 0, activeShifts: 0, totalShifts: 0, totalApplications: 0, matchesThisMonth: 0, completedShifts: 0, averageMatchScore: 0, applicationsPerDay: [], ratingsDistribution: [], shiftsPerWeek: [] }} isLoading={statsLoading} />
      )}

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-2 lg:w-[400px] no-export">
          <TabsTrigger value="overview">{t('admin.overview')}</TabsTrigger>
          <TabsTrigger value="activity">{t('admin.detailed_activity')}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-8 pt-6">
          {stats && <DashboardCharts stats={stats} />}
          
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ActivityTimeline logs={auditLogs?.slice(0, 10) || []} loading={auditLoading} />
            </div>
            <div className="space-y-6">
              <Card className="shadow-card border-none bg-primary/5 border border-primary/10">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <ShieldAlert size={16} className="text-primary" /> {t('admin.security_overview')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-muted-foreground">{t('admin.admin_logins')}</span>
                      <Badge variant="outline">
                        {auditLogs?.filter(log => log.action === "Login" && (log.userFullName === "Admin" || log.userFullName === "System")).length || 0}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-muted-foreground">{t('admin.ip_whitelist')}</span>
                      <Badge variant="outline" className="text-[10px]">{t('admin.active')}</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="activity" className="pt-6">
          <div className="flex flex-col md:flex-row gap-4 mb-6 no-export">
            <div className="w-full md:w-[200px]">
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger><SelectValue placeholder={t('admin.filter_role')} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('admin.all_roles')}</SelectItem>
                  <SelectItem value="Admin">{t('admin.role_admin')}</SelectItem>
                  <SelectItem value="Owner">{t('admin.role_owner')}</SelectItem>
                  <SelectItem value="Pharmacist">{t('admin.role_pharmacist')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="w-full md:w-[200px]">
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger><SelectValue placeholder={t('admin.filter_action')} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('admin.all_actions')}</SelectItem>
                  <SelectItem value="Login">{t('admin.action_login')}</SelectItem>
                  <SelectItem value="Create Shift">{t('admin.action_create_shift')}</SelectItem>
                  <SelectItem value="Apply">{t('admin.action_apply')}</SelectItem>
                  <SelectItem value="Confirmed">{t('admin.action_confirm')}</SelectItem>
                  <SelectItem value="Completed">{t('admin.action_complete')}</SelectItem>
                  <SelectItem value="Rate">{t('admin.action_rate')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <ActivityTimeline logs={auditLogs || []} loading={auditLoading} />
        </TabsContent>
      </Tabs>
    </div>
  );
}