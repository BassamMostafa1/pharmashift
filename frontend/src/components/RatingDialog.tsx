import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Star } from "lucide-react";
import { ratings } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

interface RatingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: number;
  rateeId: number;
  rateeName: string;
  onSuccess: () => void;
}

export const RatingDialog = ({ open, onOpenChange, applicationId, rateeId, rateeName, onSuccess }: RatingDialogProps) => {
  const [score, setScore] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();
  const { t } = useTranslation();

  const handleSubmit = async () => {
    if (score === 0) {
      toast({ variant: "destructive", title: "Error", description: "Please select a star rating." });
      return;
    }
    
    setSubmitting(true);
    try {
      await ratings.submit({ applicationId, rateeId, score, comment });
      toast({ title: "Rating submitted", description: "Thank you for your feedback." });
      onSuccess();
      onOpenChange(false);
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('common.rate_experience')}</DialogTitle>
          <DialogDescription>
            {t('common.rate_question', { name: rateeName })}
          </DialogDescription>
        </DialogHeader>
        
        <div className="py-6 flex flex-col items-center">
          <div className="flex gap-2 mb-6">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`h-10 w-10 cursor-pointer transition-colors ${
                  star <= (hover || score) ? "text-yellow-500 fill-yellow-500" : "text-muted-foreground"
                }`}
                onClick={() => setScore(star)}
                onMouseEnter={() => setHover(star)}
                onMouseLeave={() => setHover(0)}
              />
            ))}
          </div>
          
          <Textarea 
            placeholder={t('common.review_placeholder')} 
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full"
            rows={3}
          />
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>{t('common.cancel')}</Button>
          <Button onClick={handleSubmit} disabled={submitting || score === 0}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t('common.submit_rating')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
