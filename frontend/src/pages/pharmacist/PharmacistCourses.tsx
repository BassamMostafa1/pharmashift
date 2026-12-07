import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { pharmacist, type CourseDto } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Trash2, BookOpen } from "lucide-react";

// Page for pharmacists to manage their professional certifications and training
const PharmacistCourses = () => {
  const [courses, setCourses] = useState<CourseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ courseName: "", imageUrl: "" });
  const { toast } = useToast();
  const { t } = useTranslation();

  // Load the list of uploaded certificates
  const fetchCourses = () => {
    pharmacist.getCourses()
      .then(setCourses)
      .catch((err) => toast({ variant: "destructive", title: "Error", description: (err as Error).message }))
      .finally(() => setLoading(false));
  };

  useEffect(fetchCourses, []);

  // Upload a new certificate (stores metadata and reference URL)
  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    try {
      await pharmacist.addCourse(form);
      setForm({ courseName: "", imageUrl: "" });
      setDialogOpen(false);
      fetchCourses();
      toast({ title: "Course added" });
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    } finally {
      setAdding(false);
    }
  };

  // Remove a course from the professional profile
  const handleDelete = async (id: number) => {
    try {
      await pharmacist.deleteCourse(id);
      fetchCourses();
      toast({ title: "Course removed" });
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: (err as Error).message });
    }
  };

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-primary" size={32} /></div>;

  return (
    <div>
      <PageHeader title={t('courses.title')} description={t('courses.subtitle')} action={
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
        <Button><Plus className="mr-2 h-4 w-4" />{t('courses.add')}</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{t('courses.add')}</DialogTitle></DialogHeader>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="space-y-2"><Label>{t('courses.course_name')}</Label><Input value={form.courseName} onChange={(e) => setForm((p) => ({ ...p, courseName: e.target.value }))} required /></div>
              <div className="space-y-2"><Label>{t('courses.cert_url')}</Label><Input value={form.imageUrl} onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))} required placeholder="https://..." /></div>
              <Button type="submit" className="w-full" disabled={adding}>
                {adding && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{t('common.save')}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      } />

      {courses.length === 0 ? (
        <Card className="shadow-card"><CardContent className="py-12 text-center text-muted-foreground"><BookOpen className="mx-auto mb-3 text-muted-foreground/50" size={40} /><p>{t('courses.no_courses')}</p></CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {courses.map((c) => (
            <Card key={c.certId} className="shadow-card">
              <CardContent className="flex items-center justify-between py-4">
                <div className="flex items-center gap-3">
                  {c.imageUrl && <img src={c.imageUrl} alt={c.courseName} className="w-10 h-10 rounded object-cover" />}
                  <div>
                    <p className="font-medium text-foreground">{c.courseName}</p>
                    <p className="text-sm text-muted-foreground">{c.uploadedAt}</p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => handleDelete(c.certId)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default PharmacistCourses;
