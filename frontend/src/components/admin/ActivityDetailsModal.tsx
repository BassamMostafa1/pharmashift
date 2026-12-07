import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { type AuditLogDto } from "@/lib/api";
import { User, Calendar, Info, Clock, Tag } from "lucide-react";

interface ActivityDetailsModalProps {
  log: AuditLogDto | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ActivityDetailsModal = ({ log, isOpen, onClose }: ActivityDetailsModalProps) => {
  if (!log) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Activity Details
          </DialogTitle>
          <DialogDescription>
            Detailed information about this system event.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          <div className="flex items-center gap-4 p-4 rounded-lg bg-muted/30 border border-muted">
            <div className="p-2 rounded-full bg-primary/10 text-primary">
              <User size={20} />
            </div>
            <div>
              <p className="text-sm font-semibold">{log.userFullName}</p>
              <p className="text-xs text-muted-foreground">User ID: {log.userId || "System"}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                <Tag size={10} /> Action
              </p>
              <Badge variant="secondary">{log.action}</Badge>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                <Info size={10} /> Entity
              </p>
              <p className="text-sm font-medium">{log.entity} #{log.entityId || "N/A"}</p>
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1">
              <Clock size={10} /> Timestamp
            </p>
            <p className="text-sm">{new Date(log.createdAt).toLocaleString()}</p>
          </div>

          {log.details && (
            <div className="space-y-1">
              <p className="text-[10px] uppercase font-bold text-muted-foreground">Details</p>
              <div className="p-3 rounded-md bg-muted text-xs leading-relaxed italic">
                {log.details}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
