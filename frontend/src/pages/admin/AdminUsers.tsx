import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { admin, type AdminUserDto } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Search, UserX, UserCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

// Administration page for managing user accounts, banning, and verifying identities
const AdminUsers = () => {
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const { toast } = useToast();
  const { t } = useTranslation();

  // Retrieve user accounts with optional server-side email filtering
  const fetchUsers = () => {
    setLoading(true);
    admin.getUsers(undefined, search)
      .then(setUsers)
      .catch((err) => toast({ variant: "destructive", title: "Error", description: (err as Error).message }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  // Update user's 'Banned' status to restrict or grant platform access
  const handleToggleBan = async (user: AdminUserDto) => {
    try {
      if (user.isBanned) await admin.unbanUser(user.userId);
      else await admin.banUser(user.userId);
      toast({ title: user.isBanned ? "User unbanned" : "User banned" });
      fetchUsers();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t('dashboard.total_users')} description="Manage platform users, roles, and access" />
      
      <div className="flex gap-2">
        <Input 
          placeholder={t('dashboard.search_placeholder')} 
          value={search} 
          onChange={e => setSearch(e.target.value)}
          className="max-w-sm"
          onKeyDown={e => e.key === 'Enter' && fetchUsers()}
        />
        <Button variant="secondary" onClick={fetchUsers}><Search className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0" /> {t('common.search')}</Button>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('dashboard.table.email')}</TableHead>
              <TableHead>{t('dashboard.table.role')}</TableHead>
              <TableHead>{t('dashboard.table.name')}</TableHead>
              <TableHead>{t('dashboard.table.status')}</TableHead>
              <TableHead>{t('dashboard.table.joined')}</TableHead>
              <TableHead className="text-right rtl:text-left">{t('dashboard.table.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="animate-spin mx-auto text-primary" /></TableCell></TableRow>
            ) : users.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">{t('dashboard.no_users')}</TableCell></TableRow>
            ) : (
              users.map(u => (
                <TableRow key={u.userId}>
                  <TableCell>{u.email}</TableCell>
                  <TableCell><Badge variant="outline">{u.role}</Badge></TableCell>
                  <TableCell>{u.fullName || "-"}</TableCell>
                  <TableCell>
                    {u.isBanned ? <Badge variant="destructive">{t('dashboard.user_status.banned')}</Badge> : <Badge className="bg-green-500 hover:bg-green-600 border-none text-white">{t('dashboard.user_status.active')}</Badge>}
                  </TableCell>
                  <TableCell>{u.createdAt}</TableCell>
                  <TableCell className="text-right">
                    <Button 
                      variant={u.isBanned ? "outline" : "destructive"} 
                      size="sm" 
                      onClick={() => handleToggleBan(u)}
                      disabled={u.role === "Admin"}
                    >
                      {u.isBanned ? <><UserCheck className="h-4 w-4 mr-1 rtl:ml-1 rtl:mr-0" /> {t('dashboard.actions.unban')}</> : <><UserX className="h-4 w-4 mr-1 rtl:ml-1 rtl:mr-0" /> {t('dashboard.actions.ban')}</>}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default AdminUsers;
