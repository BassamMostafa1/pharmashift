import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ErrorBoundary } from "./ErrorBoundary";
import Login from "./pages/Login";
import Register from "./pages/Register";
import PharmacistProfile from "./pages/pharmacist/PharmacistProfile";
import PharmacistCourses from "./pages/pharmacist/PharmacistCourses";
import PharmacistShifts from "./pages/pharmacist/PharmacistShifts";
import PharmacistApplications from "./pages/pharmacist/PharmacistApplications";
import OwnerPharmacy from "./pages/owner/OwnerPharmacy";
import OwnerShifts from "./pages/owner/OwnerShifts";
import Messages from "./pages/Messages";
import Notifications from "./pages/Notifications";
import NotFound from "./pages/NotFound";
import OwnerShiftDetails from "./pages/owner/OwnerShiftDetails";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminLicenses from "./pages/admin/AdminLicenses";
import AdminPharmacists from "./pages/admin/AdminPharmacists";
import AdminShifts from "./pages/admin/AdminShifts";
import AdminApplications from "./pages/admin/AdminApplications";
import { ADMIN_ROUTES } from "@/lib/routes";

const queryClient = new QueryClient();

// Higher-order component to restrict access to authenticated users only
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuth();
  
  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div>;
  }
  
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <DashboardLayout>{children}</DashboardLayout>;
};

const PharmacistRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-background"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div>;
  if (user?.role?.toLowerCase() !== "pharmacist") return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

const OwnerRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-background"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div>;
  if (user?.role?.toLowerCase() !== "owner") return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-background"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div>;
  if (user?.role?.toLowerCase() !== "admin") return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

const DashboardIndex = () => {
  const { user } = useAuth();
  const role = user?.role?.toLowerCase();
  
  // Route each role to their correct home page
  if (role === "admin")      return <Navigate to="/admin/dashboard" replace />;
  if (role === "owner")      return <OwnerPharmacy />;
  if (role === "pharmacist") return <PharmacistProfile />;
  
  // Fallback: unknown role — send to login
  return <Navigate to="/login" replace />;
};

// Route to the correct shifts view based on role
// Only pharmacists and owners have shift pages — redirect anything else
const ShiftsIndex = () => {
  const { user } = useAuth();
  const role = user?.role?.toLowerCase();
  if (role === "owner")      return <OwnerShifts />;
  if (role === "pharmacist") return <PharmacistShifts />;
  return <Navigate to="/dashboard" replace />;
};

// Main application component with routing and global providers
const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<Navigate to="/login" replace />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              <Route path="/dashboard" element={<ProtectedRoute><DashboardIndex /></ProtectedRoute>} />
              <Route path="/dashboard/shifts" element={<ProtectedRoute><ShiftsIndex /></ProtectedRoute>} />
              <Route path="/dashboard/shifts/:id" element={<ProtectedRoute><OwnerRoute><OwnerShiftDetails /></OwnerRoute></ProtectedRoute>} />
              <Route path="/dashboard/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
              <Route path="/dashboard/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />

              {/* Pharmacist-only */}
              <Route path="/dashboard/courses" element={<ProtectedRoute><PharmacistRoute><PharmacistCourses /></PharmacistRoute></ProtectedRoute>} />
              <Route path="/dashboard/applications" element={<ProtectedRoute><PharmacistRoute><PharmacistApplications /></PharmacistRoute></ProtectedRoute>} />

              {/* Admin-only routes — all require both ProtectedRoute + AdminRoute */}
              <Route path={ADMIN_ROUTES.DASHBOARD}    element={<ProtectedRoute><AdminRoute><AdminDashboard   /></AdminRoute></ProtectedRoute>} />
              <Route path={ADMIN_ROUTES.USERS}        element={<ProtectedRoute><AdminRoute><AdminUsers        /></AdminRoute></ProtectedRoute>} />
              <Route path={ADMIN_ROUTES.PHARMACISTS}  element={<ProtectedRoute><AdminRoute><AdminPharmacists  /></AdminRoute></ProtectedRoute>} />
              <Route path={ADMIN_ROUTES.SHIFTS}       element={<ProtectedRoute><AdminRoute><AdminShifts       /></AdminRoute></ProtectedRoute>} />
              <Route path={ADMIN_ROUTES.APPLICATIONS} element={<ProtectedRoute><AdminRoute><AdminApplications /></AdminRoute></ProtectedRoute>} />
              <Route path={ADMIN_ROUTES.LICENSES}     element={<ProtectedRoute><AdminRoute><AdminLicenses     /></AdminRoute></ProtectedRoute>} />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
