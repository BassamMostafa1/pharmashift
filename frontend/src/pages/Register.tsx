import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Link, useNavigate } from "react-router-dom";
import { auth } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

import logo from "@/assets/logo.png";

const Register = () => {
  const [tab, setTab] = useState("pharmacist");
  const [form, setForm] = useState({ fullName: "", phone: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();

  const update = (field: string, value: string) => setForm((p) => ({ ...p, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const fn = tab === "pharmacist" ? auth.registerPharmacist : auth.registerOwner;
      const payload = {
        fullName: form.fullName,
        phone: form.phone || undefined,
        email: form.email,
        password: form.password,
      };
      const res = await fn(payload);
      login(res.token, res.role, res.userId, res.fullName);
      navigate("/dashboard");
    } catch (err: unknown) {
      toast({ variant: "destructive", title: "Registration failed", description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4 relative">
      <div className="absolute top-4 right-4">
        <LanguageSwitcher />
      </div>
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center justify-center mb-8">
          <img src={logo} className="h-16 w-16 mb-4 rounded-xl object-contain shadow-sm" alt="PharmaShift Logo" />
          <span className="text-3xl font-bold text-foreground">PharmaShift</span>
          <p className="text-muted-foreground mt-1 text-sm font-medium">Smart Shifts. Better Care.</p>
        </div>

        <Card className="shadow-elevated">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">{t('auth.register_title')}</CardTitle>
            <CardDescription>{t('auth.register_subtitle')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="pharmacist">{t('auth.pharmacist')}</TabsTrigger>
                <TabsTrigger value="owner">{t('auth.owner')}</TabsTrigger>
              </TabsList>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label>{t('auth.full_name')}</Label>
                  <Input value={form.fullName} onChange={(e) => update("fullName", e.target.value)} required placeholder="John Doe" />
                </div>
                <div className="space-y-2">
                  <Label>{t('auth.phone')} <span className="text-muted-foreground text-xs">({t('common.optional') || 'optional'})</span></Label>
                  <Input type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="+1 234 567 890" />
                </div>
                <div className="space-y-2">
                  <Label>{t('auth.email')}</Label>
                  <Input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} required placeholder="you@example.com" />
                </div>
                <div className="space-y-2">
                  <Label>{t('auth.password')}</Label>
                  <Input type="password" value={form.password} onChange={(e) => update("password", e.target.value)} required placeholder="••••••••" />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {t('auth.sign_up')}
                </Button>
              </form>
            </Tabs>
            <div className="mt-4 text-center text-sm text-muted-foreground">
              {t('auth.have_account')}{" "}
              <Link to="/login" className="text-primary hover:underline font-medium">{t('auth.sign_in')}</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Register;
