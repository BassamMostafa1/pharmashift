import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { admin, type AdminUserDto } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Search, Award } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

// Admin page: view all registered pharmacists and their license status
const AdminPharmacists = () => {
  const [pharmacists, setPharmacists] = useState<AdminUserDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const { toast } = useToast();
  const { t } = useTranslation();

  // Fetch only pharmacist role accounts from admin user list
  const fetchPharmacists = (q = search) => {
    setLoading(true);
    admin
      .getUsers("Pharmacist", q || undefined)
      .then(setPharmacists)
      .catch((err) =>
        toast({ variant: "destructive", title: "Error", description: (err as Error).message })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchPharmacists(""); }, []);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title={t('dashboard.active_pharmacists')}
        description={t('admin.pharmacists_desc', "All registered pharmacists on the platform")}
      />

      {/* Search bar — triggers server-side filtering on Enter */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground rtl:right-3 rtl:left-auto" />
        <Input
          placeholder={t('dashboard.search_placeholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && fetchPharmacists(search)}
          className="pl-9 rtl:pr-9 rtl:pl-3"
        />
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {t('dashboard.loading_users')}
        </div>
      ) : pharmacists.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('dashboard.no_users')}</p>
      ) : (
        <div className="rounded-xl border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>{t('dashboard.table.name')}</TableHead>
                <TableHead>{t('dashboard.table.email')}</TableHead>
                <TableHead>{t('dashboard.table.license')}</TableHead>
                <TableHead>{t('dashboard.table.joined')}</TableHead>
                <TableHead>{t('dashboard.table.status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pharmacists.map((p) => (
                <TableRow key={p.userId} className="hover:bg-muted/30 transition-colors">
                  <TableCell className="font-medium">{p.fullName || "—"}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{p.email}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-xs">
                      <Award size={12} className="text-amber-500" />
                      {p.licenseStatus === "Approved" ? t('profile.approved') : 
                       p.licenseStatus === "Rejected" ? t('profile.rejected') : 
                       p.licenseStatus === "Pending" ? t('profile.pending') : "—"}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={p.isBanned ? "destructive" : p.isActive ? "default" : "secondary"}
                      className="text-[11px]"
                    >
                      {p.isBanned ? t('dashboard.user_status.banned') : p.isActive ? t('dashboard.user_status.active') : t('dashboard.user_status.inactive')}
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

export default AdminPharmacists;
