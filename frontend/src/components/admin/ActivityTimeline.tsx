import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Star, LogIn, Info, PlusCircle, UserPlus, Zap } from "lucide-react";
import { type AuditLogDto } from "@/lib/api";
import { useState } from "react";
import { ActivityDetailsModal } from "./ActivityDetailsModal";

const ActionIcon = ({ action }: { action: string }) => {
  const normalized = action?.toLowerCase() || "";
  if (normalized.includes("login")) return <LogIn className="text-blue-500" size={16} />;
  if (normalized.includes("shift") && normalized.includes("create")) return <PlusCircle className="text-amber-500" size={16} />;
  if (normalized.includes("apply")) return <UserPlus className="text-indigo-500" size={16} />;
  if (normalized.includes("confirm") || normalized.includes("complete")) return <CheckCircle className="text-emerald-500" size={16} />;
  if (normalized.includes("rate")) return <Star className="text-yellow-500" size={16} fill="currentColor" />;
  return <Info className="text-muted-foreground" size={16} />;
};

export const ActivityTimeline = ({ logs, loading }: { logs: AuditLogDto[], loading: boolean }) => {
  const [selectedLog, setSelectedLog] = useState<AuditLogDto | null>(null);

  if (loading) {
    return (
      <Card className="shadow-card border-none">
        <CardHeader><CardTitle>System Activity</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex gap-4 animate-pulse">
              <div className="w-8 h-8 rounded-full bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-muted rounded w-3/4" />
                <div className="h-3 bg-muted rounded w-1/4" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (logs.length === 0) {
    return (
      <Card className="shadow-card border-none">
        <CardHeader><CardTitle>System Activity</CardTitle></CardHeader>
        <CardContent className="py-12 text-center text-muted-foreground">
          No activity logs found.
        </CardContent>
      </Card>
    );
  }

  const isRecent = (dateStr: string) => {
    const date = new Date(dateStr);
    const diff = (new Date().getTime() - date.getTime()) / 1000;
    return diff < 60; // Less than 60 seconds ago
  };

  return (
    <>
      <Card className="shadow-card border-none">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>System Activity</CardTitle>
          <Badge variant="outline">{logs.length} events</Badge>
        </CardHeader>
        <CardContent>
          <div className="relative space-y-0 pb-4">
            <div className="absolute left-[15px] top-2 bottom-0 w-[2px] bg-muted" />
            
            {logs.map((log, idx) => {
              const recent = isRecent(log.createdAt);
              return (
                <div 
                  key={log.auditLogId} 
                  className="relative pl-10 pb-8 last:pb-0 group cursor-pointer transition-all duration-300 hover:translate-x-1"
                  onClick={() => setSelectedLog(log)}
                >
                  <div className={`absolute left-0 p-1.5 rounded-full bg-background border-2 z-10 transition-colors ${recent ? 'border-primary animate-pulse' : 'border-muted group-hover:border-primary/50'}`}>
                    <ActionIcon action={log.action} />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-foreground">
                          <span className="font-bold">{log.userFullName}</span> {log.action?.toLowerCase()}d a {log.entity?.toLowerCase()}
                        </p>
                        {recent && (
                          <Badge variant="default" className="h-4 px-1 text-[8px] uppercase bg-primary animate-bounce">
                            Live
                          </Badge>
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground bg-muted/50 px-2 py-0.5 rounded-full uppercase font-medium">
                        {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    {log.details && (
                      <p className="text-xs text-muted-foreground line-clamp-1 italic group-hover:text-foreground transition-colors">
                        {log.details}
                      </p>
                    )}
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                      {new Date(log.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <ActivityDetailsModal 
        log={selectedLog} 
        isOpen={!!selectedLog} 
        onClose={() => setSelectedLog(null)} 
      />
    </>
  );
};
