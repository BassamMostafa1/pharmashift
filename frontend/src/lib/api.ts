const API_BASE = "http://localhost:5000/api/v1";

// ── Types matching backend DTOs ──────────────────────────

export interface AuthResponse {
  token: string;
  role: string;
  userId: number;
  fullName: string;
  refreshToken?: string;
}

export interface PharmacistResponse {
  pharmacistId: number;
  fullName: string;
  email: string;
  phone?: string;
  bio?: string;
  experienceYears: number;
  profilePhotoUrl?: string;
  latitude?: number;
  longitude?: number;
  addressText?: string;
  licenseNumber?: string;
  licenseStatus: string;
  licenseRejectionReason?: string;
  averageRating: number;
  totalRatings: number;
  courseCount: number;
  completedShifts: number;
  availability: AvailabilityDto[];
  courses?: CourseDto[];
}

export interface AvailabilityDto {
  dayOfWeek: string;
  isAvailable: boolean;
}

export interface CourseDto {
  certId: number;
  courseName: string;
  imageUrl: string;
  uploadedAt: string;
}

export interface ShiftResponse {
  shiftId: number;
  shiftDate: string;
  startTime: string;
  endTime: string;
  payAmount: number;
  minExperienceYears: number;
  notes?: string;
  status: string;
  applicationCount: number;
  pharmacyId: number;
  pharmacyName: string;
  pharmacyAddress?: string;
  pharmacyLat?: number;
  pharmacyLng?: number;
  coverPhotoUrl?: string;
  pharmacyRating: number;
  distanceKm?: number;
}

export interface ApplicationResponse {
  applicationId: number;
  shiftId: number;
  shiftDate: string;
  startTime: string;
  endTime: string;
  payAmount: number;
  pharmacyName: string;
  pharmacyAddress: string;
  pharmacistId: number;
  pharmacistName: string;
  status: string;
  matchScore: number;
  appliedAt: string;
  pharmacistUserId: number;
  ownerUserId: number;
  isRatedByMe: boolean;
  distanceKm?: number;
  pharmacyLat?: number;
  pharmacyLng?: number;
}

export interface PharmacyResponse {
  pharmacyId: number;
  name: string;
  phone?: string;
  description?: string;
  licenseNumber?: string;
  latitude?: number;
  longitude?: number;
  addressText?: string;
  coverPhotoUrl?: string;
  averageRating: number;
  totalRatings: number;
  photoUrls: string[];
}

export interface ConversationDto {
  applicationId: number;
  shiftId: number;
  otherPartyUserId: number;
  status: string;
  otherPartyName: string;
  shiftInfo: string;
  unreadCount: number;
  messages: MessageResponse[];
  latitude?: number;
  longitude?: number;
}

export interface MessageResponse {
  messageId: number;
  applicationId: number;
  senderUserId: number;
  messageType: string;
  content?: string;
  imageUrl?: string;
  isRead: boolean;
  sentAt: string;
}

export interface NotificationDto {
  notificationId: number;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface MatchedPharmacistDto {
  pharmacistId: number;
  fullName: string;
  matchScore: number;
  locationScore: number;
  ratingScore: number;
  availabilityScore: number;
  licenseScore: number;
  averageRating: number;
  ratingsCount: number;
  isRatingEstimated: boolean;
  confidenceScore: number;
  isNewUser: boolean;
  experienceYears: number;
  latitude?: number;
  longitude?: number;
  distanceKm: number;
  licenseStatus: string;
  courseCount: number;
  isAvailable: boolean;
  profilePhotoUrl?: string; 
}

export interface AdminStatsDto {
  totalUsers: number;
  totalPharmacists: number;
  totalOwners: number;
  pendingLicenses: number;
  activeShifts: number;
  totalShifts: number;
  totalApplications: number;
  matchesThisMonth: number;
  completedShifts: number;
  averageMatchScore: number;
  applicationsPerDay: { name: string; value: number }[];
  ratingsDistribution: { name: string; value: number }[];
  shiftsPerWeek: { name: string; value: number }[];
}

export interface AuditLogDto {
  auditLogId: number;
  userId?: number;
  userFullName: string;
  action: string;
  entity: string;
  entityId?: number;
  details?: string;
  createdAt: string;
}

export interface AdminInsightsDto {
  mostActiveUser: string;
  peakHour: string;
  topRatedPharmacist: string;
  alerts: AdminAlertDto[];
}

export interface AdminAlertDto {
  severity: string;
  message: string;
}

export interface AdminUserDto {
  userId: number;
  email: string;
  role: string;
  isActive: boolean;
  isBanned: boolean;
  createdAt: string;
  fullName: string;
  licenseStatus?: string;
}

export interface LicenseReviewDto {
  pharmacistId: number;
  fullName: string;
  email: string;
  licenseNumber?: string;
  licenseImageUrl?: string;
  licenseStatus: string;
  licenseRejectionReason?: string;
  createdAt: string;
  courses: CourseDto[];
}


// ── API client ───────────────────────────────────────────

class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

function getToken(): string | null {
  return localStorage.getItem("pharmashift_token");
}

export function setToken(token: string) {
  localStorage.setItem("pharmashift_token", token);
}

export function clearToken() {
  localStorage.removeItem("pharmashift_token");
  localStorage.removeItem("pharmashift_refresh");
}

let isRefreshing = false;

async function handleTokenRefresh(): Promise<string | null> {
  const token = localStorage.getItem("pharmashift_token");
  const refresh = localStorage.getItem("pharmashift_refresh");
  if (!token || !refresh || isRefreshing) return null;

  isRefreshing = true;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken: token, refreshToken: refresh }),
    });
    if (!res.ok) throw new Error("Refresh failed");
    const json = await res.json();
    if (json.success && json.data.token) {
      setToken(json.data.token);
      localStorage.setItem("pharmashift_refresh", json.data.refreshToken);
      return json.data.token;
    }
    return null;
  } catch {
    return null;
  } finally {
    isRefreshing = false;
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  retries = 2
): Promise<T> {
  const token = getToken();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers ? (options.headers as Record<string, string>) : {}),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    if (!res.ok) {
      if (res.status === 401) {
        const newToken = await handleTokenRefresh();
        if (newToken) {
          return request<T>(endpoint, options, retries);
        }
        clearToken();
        window.location.href = "/login";
      }

      let data: unknown;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      const message =
        (data as { message?: string })?.message ||
        (data as { title?: string })?.title ||
        `Request failed (${res.status})`;

      throw new ApiError(message, res.status, data);
    }

    if (res.status === 204) return null as T;

    const text = await res.text();
    const json = text ? JSON.parse(text) : null;

    if (json && typeof json === "object" && "success" in json) {
      if (!json.success) {
        throw new ApiError(json.message || "Request failed", res.status, json);
      }
      return json.data as T;
    }

    return json as T;
  } catch (err) {
    // If it's a network error (like "Failed to fetch") and we have retries left
    if (!(err instanceof ApiError) && retries > 0) {
      console.warn(`[API] Request to ${endpoint} failed, retrying... (${retries} left)`, err);
      await new Promise(resolve => setTimeout(resolve, 500)); // wait 500ms before retry
      return request<T>(endpoint, options, retries - 1);
    }
    throw err;
  }
}

// Auth
export const auth = {
  login: (data: { email: string; password: string; role?: string }) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  registerPharmacist: (data: { email: string; password: string; fullName: string; phone?: string }) =>
    request<AuthResponse>("/auth/register/pharmacist", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  registerOwner: (data: { email: string; password: string; fullName: string; phone?: string }) =>
    request<AuthResponse>("/auth/register/owner", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

// Pharmacist
export const pharmacist = {
  getProfile: () =>
    request<PharmacistResponse>("/pharmacist/profile"),

  // Owner/Admin: view any pharmacist's full public profile by their pharmacistId
  getPublicProfile: (pharmacistId: number) =>
    request<PharmacistResponse>(`/pharmacist/${pharmacistId}/public`),

  updateProfile: (data: {
    fullName?: string;
    phone?: string;
    bio?: string;
    experienceYears?: number;
    latitude?: number;
    longitude?: number;
    addressText?: string;
    licenseNumber?: string;
  }) =>
    request<PharmacistResponse>("/pharmacist/profile", {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  getAvailability: () =>
    request<AvailabilityDto[]>("/pharmacist/availability"),

  updateAvailability: (data: { dayOfWeek: string; isAvailable: boolean }) =>
    request<void>("/pharmacist/availability", {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  getCourses: () =>
    request<CourseDto[]>("/pharmacist/courses"),

  addCourse: (data: { courseName: string; imageUrl: string }) =>
    request<CourseDto>("/pharmacist/courses", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  deleteCourse: (id: number) =>
    request<void>(`/pharmacist/courses/${id}`, {
      method: "DELETE",
    }),
};

// Pharmacy owner
export const pharmacy = {
  getMy: () =>
    request<PharmacyResponse>("/pharmacy/my"),

  updateMy: (data: {
    name?: string;
    phone?: string;
    description?: string;
    licenseNumber?: string;
    latitude?: number;
    longitude?: number;
    addressText?: string;
  }) =>
    request<PharmacyResponse>("/pharmacy/my", {
      method: "PUT",
      body: JSON.stringify(data),
    }),
};

// Shifts
export const shifts = {
  getAll: (lat?: number, lng?: number, page: number = 1, pageSize: number = 10) => {
    const params = new URLSearchParams();
    if (lat) params.append("lat", lat.toString());
    if (lng) params.append("lng", lng.toString());
    params.append("page", page.toString());
    params.append("pageSize", pageSize.toString());
    const qs = `?${params.toString()}`;
    return request<ShiftResponse[]>(`/shifts${qs}`);
  },

  getById: (id: number) =>
    request<ShiftResponse>(`/shifts/${id}`),

  getByPharmacy: (id: number) =>
    request<ShiftResponse[]>(`/shifts/pharmacy/${id}`),

  create: (data: {
    pharmacyId: number;
    shiftDate: string;
    startTime: string;
    endTime: string;
    payAmount: number;
    minExperienceYears: number;
    notes?: string;
  }) =>
    request<ShiftResponse>("/shifts", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getRanked: (id: number, fullDataset: boolean = false) =>
    request<MatchedPharmacistDto[]>(`/shifts/${id}/matches${fullDataset ? '?fullDataset=true' : ''}`),

  cancel: (id: number) =>
    request<void>(`/shifts/${id}/cancel`, { method: "PUT" }),
};

// Applications
export const applications = {
  getMy: () =>
    request<ApplicationResponse[]>("/applications/my"),

  create: (data: { shiftId: number }) =>
    request<ApplicationResponse>("/applications", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getByShift: (shiftId: number) =>
    request<ApplicationResponse[]>(`/applications/shift/${shiftId}`),

  updateStatus: (id: number, status: string) =>
    request<void>(`/applications/${id}/status`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    }),

  completeShift: (id: number) =>
    request<void>(`/applications/${id}/status`, {
      method: "PUT",
      body: JSON.stringify({ status: "Completed" }),
    }),

  invite: (shiftId: number, pharmacistId: number) =>
    request<{ applicationId: number; status: string }>("/applications/invite", {
      method: "POST",
      body: JSON.stringify({ shiftId, pharmacistId }),
    }),

  acceptInvite: (applicationId: number) =>
    request<void>(`/applications/${applicationId}/accept-invite`, {
      method: "PUT",
    }),

  rejectInvite: (applicationId: number) =>
    request<void>(`/applications/${applicationId}/reject-invite`, {
      method: "PUT",
    }),

  getInvitedIds: (shiftId: number) =>
    request<number[]>(`/applications/shift/${shiftId}/invited-ids`),

  withdraw: (id: number) =>
    request<void>(`/applications/${id}/withdraw`, { method: "PUT" }),

  cancel: (id: number) =>
    request<void>(`/applications/${id}/cancel`, { method: "PUT" }),
};

// Messages
export const messages = {
  getConversations: () =>
    request<ConversationDto[]>("/messages/conversations"),

  getByApplication: (applicationId: number) =>
    request<MessageResponse[]>(`/messages/${applicationId}`),

  markRead: (applicationId: number) =>
    request<void>(`/messages/${applicationId}/read`, { method: "POST" }),

  send: (data: {
    applicationId?: number;
    receiverId?: number;
    shiftId?: number;
    messageType: string;
    content?: string;
    imageUrl?: string;
  }) =>
    request<MessageResponse>("/messages", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

// Notifications
export const notifications = {
  getAll: () =>
    request<NotificationDto[]>("/notifications"),
};

// Ratings
export const ratings = {
  submit: (data: { applicationId: number; rateeId: number; score: number; comment?: string }) =>
    request<void>("/ratings", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  getByUser: (userId: number) => 
    request<any[]>(`/ratings/user/${userId}`),
};

export const admin = {
  getStats: () =>
    request<AdminStatsDto>("/admin/stats"),

  getAllShifts: () =>
    request<ShiftResponse[]>("/admin/shifts"),

  getUsers: (role?: string, search?: string) => {
    const params = new URLSearchParams();
    if (role) params.append("role", role);
    if (search) params.append("search", search);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return request<AdminUserDto[]>(`/admin/users${qs}`);
  },

  banUser: (id: number) =>
    request<void>(`/admin/users/${id}/ban`, { method: "PUT" }),

  unbanUser: (id: number) =>
    request<void>(`/admin/users/${id}/unban`, { method: "PUT" }),

  getLicenses: (status?: string) => {
    const qs = status ? `?status=${status}` : "";
    return request<LicenseReviewDto[]>(`/admin/licenses${qs}`);
  },

  reviewLicense: (pharmacistId: number, data: { action: "Approve" | "Reject"; rejectionReason?: string }) =>
    request<void>(`/admin/licenses/${pharmacistId}/review`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getAudit: (role?: string, action?: string) => {
    const params = new URLSearchParams();
    if (role) params.append("role", role);
    if (action) params.append("action", action);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return request<AuditLogDto[]>(`/admin/audit${qs}`);
  },

  getInsights: () =>
    request<AdminInsightsDto>("/admin/insights"),
};

export { ApiError };