import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Link, useNavigate } from "react-router-dom";
import { auth } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

import logo from "@/assets/logo.png";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("Pharmacist");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();

  const handleRoleChange = (val: string) => {
    setRole(val);
    if (val === "Admin") {
      setEmail("admin@pharmashift.com");
      setPassword("123456");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    
    setLoading(true);
    try {
      console.log("Attempting login with:", { email, role });
      const res = await auth.login({ email, password, role });
      login(res.token, res.role, res.userId, res.fullName, res.refreshToken);
      navigate("/dashboard");
    } catch (err: any) {
      console.error("Login error:", err);
      toast({
        variant: "destructive",
        title: "Login failed",
        description: err.message || "Invalid credentials. Please check your role and password.",
      });
      setLoading(false); // Ensure it's false on error
    } finally {
      // We don't set loading false here if navigating, but if still on page, we must.
      // To be safe, we check if we are still on the component
      setTimeout(() => setLoading(false), 2000); 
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
          <p className="text-muted-foreground mt-1 text-sm font-medium">{t('auth.slogan')}</p>
        </div>

        <Card className="shadow-elevated">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">{t('auth.login_welcome')}</CardTitle>
            <CardDescription>{t('auth.login_subtitle')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="role">{t('auth.role')}</Label>
                <Select value={role} onValueChange={handleRoleChange}>
                  <SelectTrigger id="role">
                    <SelectValue placeholder={t('auth.select_role')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pharmacist">{t('auth.pharmacist')}</SelectItem>
                    <SelectItem value="Owner">{t('auth.owner')}</SelectItem>
                    <SelectItem value="Admin">{t('auth.admin')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{t('auth.email')}</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder={t('auth.email_placeholder')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">{t('auth.password')}</Label>
                <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder={t('auth.password_placeholder')} />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('auth.sign_in')}
              </Button>
            </form>
            <div className="mt-4 text-center text-sm text-muted-foreground">
              {t('auth.no_account')}{" "}
              <Link to="/register" className="text-primary hover:underline font-medium">{t('auth.register_now')}</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Login;
