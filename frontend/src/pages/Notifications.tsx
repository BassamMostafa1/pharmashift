import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { notifications, type NotificationDto } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Bell } from "lucide-react";

// Page for viewing system notifications like shift approvals and license updates
const Notifications = () => {
  // Store notification history and loading state
  const [notifs, setNotifs] = useState<NotificationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { t } = useTranslation();

  // Load notifications from the API on component mount
  useEffect(() => {
    notifications.getAll()
      .then(setNotifs)
      .catch((err) => toast({ variant: "destructive", title: "Error", description: (err as Error).message }))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-primary" size={32} /></div>;

  return (
    <div>
      <PageHeader title={t('notifications.title')} />

      {notifs.length === 0 ? (
        <Card className="shadow-card"><CardContent className="py-12 text-center text-muted-foreground"><Bell className="mx-auto mb-3 text-muted-foreground/50" size={40} /><p>{t('notifications.no_notifications')}</p></CardContent></Card>
      ) : (
        <div className="grid gap-2">
          {notifs.map((n) => (
            <Card key={n.notificationId} className={`shadow-card ${!n.isRead ? "border-l-2 border-l-primary" : ""}`}>
              <CardContent className="py-3">
                <p className="font-medium text-sm text-foreground">{n.title}</p>
                <p className="text-sm text-muted-foreground">{n.body}</p>
                <p className="text-xs text-muted-foreground mt-1">{n.createdAt}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default Notifications;
