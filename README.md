# 💊 PharmaShift — Smart Pharmacy Shift Marketplace

**PharmaShift** is a full-stack web platform connecting **pharmacists** with **pharmacy owners** to cover emergency and scheduled shifts, powered by an **AI Matching Engine**, real-time **SignalR** chat, and a bilingual (**English / Arabic**) UI.

> 📖 **النسخة العربية الكاملة:** [PharmaShift_README.md](PharmaShift_README.md)

---

## ✨ Key Features

- **AI Matching Engine (`MatchService`)**: Ranks pharmacist applications based on distance (Haversine formula), rating, experience, and shift compatibility.
- **3 Role-Based Dashboards**:
  - **Pharmacist**: Browse shifts marketplace, apply to shifts, track applications, manage profile & courses.
  - **Pharmacy Owner**: Manage pharmacy profile, post shifts, review AI-ranked applicants, accept/reject applications.
  - **Admin**: System analytics dashboard, license verification, user/pharmacist/shift/application management.
- **Real-Time Communication**: SignalR (`ChatHub`) for instant messaging and notifications.
- **Bilingual & Modern UI**: React 18, TypeScript, Tailwind CSS, shadcn/ui, `i18next` (EN/AR with RTL support).
- **Auto-Migration & Seeding**: Automatically applies EF Core migrations and seeds sample accounts/shifts on startup.

---

## 🛠️ Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Backend** | ASP.NET Core 8 Web API, Entity Framework Core, SQL Server, SignalR, JWT Authentication |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, i18next, SignalR Client |

---

## 🚀 Quick Start (Local Setup)

### Prerequisites
- [.NET 8 SDK](https://dotnet.microsoft.com/download) (or newer)
- [Node.js 18+](https://nodejs.org/)
- [SQL Server](https://www.microsoft.com/en-us/sql-server/sql-server-downloads) (Express / LocalDB)

### 1. Configure Database Connection
Update `backend/appsettings.json` with your SQL Server instance if needed:
```json
"ConnectionStrings": {
  "DefaultConnection": "Server=(localdb)\\mssqllocaldb;Database=PharmaShiftDB;Trusted_Connection=True;TrustServerCertificate=True;"
}
```

### 2. Run the Backend
```bash
cd backend
dotnet run --project PharmaShift.API.csproj
```
*(Or double-click `start-backend.bat` on Windows)*  
The API will start on `http://localhost:5000` (with Swagger UI available in Development mode) and automatically migrate & seed the database.

### 3. Run the Frontend
```bash
cd frontend
npm install --legacy-peer-deps
npm run dev
```
*(Or double-click `start-frontend.bat` on Windows)*  
The app will be available at `http://localhost:5173`.

---

## 📸 Screenshots

| Login & Marketplace | AI Applicant Rankings |
|---|---|
| ![Login](screenshots/Fig_4_5_Login_Page.png) | ![AI Rankings](screenshots/Fig_4_11_AI_Rankings.png) |
| ![Marketplace](screenshots/Fig_4_7_Shifts_Marketplace.png) | ![Admin Dashboard](screenshots/Fig_4_12_Admin_Dashboard.png) |

---

## 🏗️ Architecture

![System Architecture](screenshots/system%20architecture.png)
