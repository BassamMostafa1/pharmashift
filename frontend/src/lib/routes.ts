// Centralized admin route constants.
// Import from here wherever you need an admin URL (KPI cards, sidebar, breadcrumbs).
export const ADMIN_ROUTES = {
  DASHBOARD:    "/admin/dashboard",
  USERS:        "/admin/users",
  PHARMACISTS:  "/admin/pharmacists",
  SHIFTS:       "/admin/shifts",
  APPLICATIONS: "/admin/applications",
  LICENSES:     "/admin/licenses",
} as const;
