import { useNavigate } from "react-router-dom";
import { LucideIcon, Users, Briefcase, Calendar, CheckCircle, ClipboardList, TrendingUp, TrendingDown, ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { type AdminStatsDto } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { ADMIN_ROUTES } from "@/lib/routes";

// ─── Types ───────────────────────────────────────────────────────────────────

interface KpiCardProps {
  title: string;
  value: number | string;
  icon: LucideIcon;
  trend?: { value: string; positive: boolean };
  gradient: string;          // Tailwind gradient classes
  route?: string;            // Where to navigate on click (optional)
  isLoading?: boolean;
}

// ─── KpiCard ─────────────────────────────────────────────────────────────────

/**
 * Single KPI card used in the admin dashboard.
 * Navigates to a detail page when clicked.
 * Shows a skeleton while data is loading.
 */
const KpiCard = ({
  title,
  value,
  icon: Icon,
  trend,
  gradient,
  route,
  isLoading = false,
}: KpiCardProps) => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  // Show skeleton while stats are being fetched
  if (isLoading) {
    return <Skeleton className="h-32 rounded-2xl" />;
  }

  const isEmpty = value === 0;

  return (
    <div
      // Navigate to the detail route on click (if one is provided)
      onClick={() => route && navigate(route)}
      role={route ? "button" : undefined}
      tabIndex={route ? 0 : undefined}
      onKeyDown={(e) => e.key === "Enter" && route && navigate(route)}
      className={`
        relative overflow-hidden rounded-2xl p-5
        ${gradient} text-white shadow-md
        group
        ${route ? "cursor-pointer hover:scale-[1.03] hover:shadow-xl transition-all duration-200" : ""}
      `}
      aria-label={route ? `View details for ${title}` : title}
    >
      {/* Top row: label + icon */}
      <div className="flex items-start justify-between mb-3">
        <p className="text-sm font-medium text-white/80">{t(title)}</p>

        {/* Icon background bubble — scales slightly on hover for feel */}
        <div className="p-2 rounded-xl bg-white/20 group-hover:bg-white/30 transition-colors">
          <Icon size={18} className="text-white" />
        </div>
      </div>

      {/* Main value — muted if zero to signal "nothing here yet" */}
      <p className={`text-3xl font-bold tracking-tight ${isEmpty ? "opacity-50" : ""}`}>
        {isEmpty ? "—" : value}
      </p>

      {/* Empty state hint */}
      {isEmpty && (
        <p className="text-xs text-white/60 mt-1">{t('dashboard.no_data')}</p>
      )}

      {/* Trend badge (e.g. "+12% vs last month") */}
      {!isEmpty && trend && (
        <p className={`text-xs mt-2 flex items-center gap-1 ${trend.positive ? "text-green-200" : "text-red-200"}`}>
          {trend.positive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
          <span>{trend.value}</span>
          <span className="text-white/50">vs last month</span>
        </p>
      )}

      {/* "View details" prompt — only shown when card is clickable */}
      {route && !isEmpty && (
        <div className="absolute bottom-3 right-4 flex items-center gap-1 text-white/50 text-[11px] group-hover:text-white/90 transition-colors">
          {t('dashboard.view_details_link')} <ArrowRight size={11} className="rtl:rotate-180" />
        </div>
      )}

      {/* Decorative background circle for depth */}
      <div className="absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-white/10 pointer-events-none" />
    </div>
  );
};

// ─── KPI card definitions ─────────────────────────────────────────────────────

/**
 * Ordered list of KPI cards shown on the admin dashboard.
 * Each entry maps a metric to a gradient style and a navigation route.
 */
const kpiConfig = (stats: AdminStatsDto) => [
  {
    title: "dashboard.total_users",
    value: stats.totalUsers,
    icon: Users,
    gradient: "bg-gradient-to-br from-blue-600 to-cyan-500",
    route: ADMIN_ROUTES.USERS,
  },
  {
    title: "dashboard.active_pharmacists",
    value: stats.totalPharmacists,
    icon: Briefcase,
    gradient: "bg-gradient-to-br from-emerald-600 to-teal-400",
    route: ADMIN_ROUTES.PHARMACISTS,
  },
  {
    title: "dashboard.open_shifts",
    value: stats.activeShifts,
    icon: Calendar,
    gradient: "bg-gradient-to-br from-amber-500 to-orange-400",
    route: `${ADMIN_ROUTES.SHIFTS}?status=open`,
  },
  {
    title: "dashboard.completed_shifts",
    value: stats.completedShifts,
    icon: CheckCircle,
    gradient: "bg-gradient-to-br from-purple-600 to-pink-500",
    route: `${ADMIN_ROUTES.SHIFTS}?status=completed`,
  },
  {
    title: "dashboard.total_applications",
    value: stats.totalApplications,
    icon: ClipboardList,
    gradient: "bg-gradient-to-br from-indigo-600 to-violet-500",
    route: ADMIN_ROUTES.APPLICATIONS,
  },
];

// ─── DashboardKpis (public export) ───────────────────────────────────────────

interface DashboardKpisProps {
  stats: AdminStatsDto;
  isLoading?: boolean;
}

/**
 * Grid of KPI cards displayed at the top of the admin dashboard.
 * Each card is independently clickable and navigates to a detail view.
 */
export const DashboardKpis = ({ stats, isLoading = false }: DashboardKpisProps) => (
  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
    {kpiConfig(stats).map((card) => (
      <KpiCard key={card.title} {...card} isLoading={isLoading} />
    ))}
  </div>
);
