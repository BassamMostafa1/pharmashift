import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Zap, AlertTriangle, AlertCircle, Trophy, Clock, Target } from "lucide-react";
import { useTranslation } from "react-i18next";
import { type AdminInsightsDto } from "@/lib/api";

export const DashboardInsights = ({ insights, loading }: { insights: AdminInsightsDto | null, loading: boolean }) => {
  const { t } = useTranslation();

  const translateMessage = (msg: string) => {
    if (msg.includes("high application volume")) return t('admin.alert_high_vol');
    if (msg.includes("open shifts have no applicants")) {
      const count = msg.split(" ")[0];
      return t('admin.alert_stagnant', { count });
    }
    if (msg.includes("licenses are awaiting review")) {
      const count = msg.split(" ")[0];
      return t('admin.alert_pending_review', { count });
    }
    return msg;
  };
  if (loading || !insights) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mb-8">
        {[1, 2, 3].map(i => <div key={i} className="h-32 bg-muted animate-pulse rounded-xl" />)}
      </div>
    );
  }

  return (
    <div className="space-y-6 mb-8">
      {/* Alerts */}
      {insights.alerts.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {insights.alerts.map((alert, idx) => (
            <Card key={idx} className={`border-l-4 shadow-sm ${alert.severity === 'Critical' ? 'border-l-destructive bg-destructive/5' : 'border-l-amber-500 bg-amber-50'}`}>
              <CardContent className="p-4 flex items-start gap-3">
                {alert.severity === 'Critical' ? 
                  <AlertCircle className="text-destructive shrink-0 mt-0.5" size={18} /> : 
                  <AlertTriangle className="text-amber-500 shrink-0 mt-0.5" size={18} />
                }
                <div>
                  <p className={`text-xs font-bold uppercase tracking-wider ${alert.severity === 'Critical' ? 'text-destructive' : 'text-amber-700'}`}>
                    {alert.severity === 'Critical' ? t('admin.critical') : t('admin.warning')} {t('admin.alert')}
                  </p>
                  <p className="text-sm font-medium mt-1">{translateMessage(alert.message)}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Smart Insights */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="bg-gradient-to-br from-indigo-500 to-purple-600 text-white border-none shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider opacity-80 flex items-center gap-2">
              <Zap size={14} /> {t('admin.most_active')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-bold truncate">{insights.mostActiveUser}</div>
            <p className="text-[10px] mt-1 opacity-70">{t('admin.audit_volume_desc')}</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-emerald-500 to-teal-600 text-white border-none shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider opacity-80 flex items-center gap-2">
              <Clock size={14} /> {t('admin.peak_hour')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-bold">{insights.peakHour}</div>
            <p className="text-[10px] mt-1 opacity-70">{t('admin.traffic_observed_desc')}</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-500 to-orange-600 text-white border-none shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider opacity-80 flex items-center gap-2">
              <Trophy size={14} /> {t('admin.top_pharmacist')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-bold truncate">{insights.topRatedPharmacist}</div>
            <p className="text-[10px] mt-1 opacity-70">{t('admin.reputation_desc')}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
