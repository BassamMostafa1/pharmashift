import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar
} from "recharts";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";

import { AdminStatsDto } from "@/lib/api";

const COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#6366f1"];

export const DashboardCharts = React.memo(({stats}: {stats: AdminStatsDto | null}) => {
  const { t, i18n } = useTranslation();
  if (!stats) return null;
  const appData = stats.applicationsPerDay || [];
  
  // Localize "Stars" in rating data labels using the new format key
  let ratingData = [...(stats.ratingsDistribution || [])].map(item => ({
    ...item,
    name: t('admin.stars_format', { count: item.name.split(' ')[0] })
  }));

  // Standardize: ensure 5 stars is always first (Green) regardless of API order
  if (ratingData.length > 0 && ratingData[0].name.match(/[12]/)) {
    ratingData.reverse();
  }

  const shiftData = (stats.shiftsPerWeek || []).map(item => ({
    ...item,
    name: t(`admin.weeks.${item.name.toLowerCase().replace(/ /g, '_')}`, item.name)
  }));
  const isRtl = i18n.dir() === 'rtl';
  
  // Custom tooltip to handle RTL and provide a premium look
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div 
          className={`bg-white/95 backdrop-blur-md p-3 border border-border shadow-xl rounded-xl ${isRtl ? 'text-right' : 'text-left'}`} 
          dir={isRtl ? 'rtl' : 'ltr'}
        >
          {label && <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2 pb-1 border-b border-border/50">{label}</p>}
          {payload.map((item: any, idx: number) => (
            <div key={idx} className="flex items-center gap-3 py-1">
              <div className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color || item.fill }} />
              <p className="text-sm font-medium whitespace-nowrap">
                {item.name}: <span className="font-bold text-primary">{item.value}</span>
              </p>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {/* Applications Growth - Area Chart */}
      <Card className="shadow-card border-none lg:col-span-2 overflow-hidden bg-gradient-to-br from-white to-slate-50/50">
        <CardHeader className="pb-0">
          <CardTitle className="text-lg font-bold tracking-tight">{t('admin.apps_per_day')}</CardTitle>
        </CardHeader>
        <CardContent className="h-[320px] pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={appData}>
              <defs>
                <linearGradient id="colorApp" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <Tooltip content={<CustomTooltip />} />
              <Area 
                type="monotone" 
                dataKey="value" 
                name={t('admin.total_applications')}
                stroke="#10b981" 
                strokeWidth={3} 
                fillOpacity={1} 
                fill="url(#colorApp)" 
                activeDot={{ r: 6, strokeWidth: 0, fill: "#059669" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Ratings Distribution - Modern Pie */}
      <Card className="shadow-card border-none overflow-hidden">
        <CardHeader className="pb-0">
          <CardTitle className="text-lg font-bold tracking-tight">{t('admin.ratings_dist')}</CardTitle>
        </CardHeader>
        <CardContent className="h-[320px] pt-4 flex flex-col">
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ratingData}
                  innerRadius={70}
                  outerRadius={90}
                  paddingAngle={8}
                  dataKey="value"
                  stroke="none"
                >
                  {ratingData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} className="hover:opacity-80 transition-opacity cursor-pointer outline-none" />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 px-2 pb-4 no-export">
            {ratingData.map((item, index) => (
              <div key={index} className="flex items-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                <span className="text-[10px] font-medium text-muted-foreground truncate">{item.name}</span>
                <span className="text-[10px] font-bold ml-auto">{item.value}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Weekly Shifts - Composed Chart (Bar + Trend Line) */}
      <Card className="shadow-card border-none lg:col-span-3 overflow-hidden">
        <CardHeader className="pb-0 flex flex-row items-center justify-between">
          <CardTitle className="text-lg font-bold tracking-tight">{t('admin.shifts_per_week')}</CardTitle>
          <Badge variant="secondary" className="font-semibold">{shiftData.length} {t('admin.overview')}</Badge>
        </CardHeader>
        <CardContent className="h-[320px] pt-6">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={shiftData}>
              <defs>
                <linearGradient id="colorBar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity={1}/>
                  <stop offset="100%" stopColor="#2563eb" stopOpacity={0.8}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fontSize: 11, fill: '#64748b' }} 
                padding={{ left: 40, right: 40 }}
              />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f8fafc' }} />
              <Bar 
                dataKey="value" 
                name={t('admin.active_shifts')}
                fill="url(#colorBar)" 
                radius={[6, 6, 0, 0]} 
                barSize={60}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
});

DashboardCharts.displayName = "DashboardCharts";
