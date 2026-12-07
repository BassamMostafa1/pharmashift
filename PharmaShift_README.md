# 💊 PharmaShift — دليل التشغيل والتوثيق الشامل

**PharmaShift** هو نظام متكامل يربط الصيادلة بأصحاب الصيدليات لتغطية الشيفتات الطارئة والمجدولة، مدعوم بنظام مطابقة ذكي (AI Matching Engine) وواجهة عصرية ثنائية اللغة (عربي / إنجليزي).

---

## 📁 هيكل المشروع

```
project/
├── backend/                        # ASP.NET Core 8 Web API
│   ├── Controllers/                # نقاط نهاية HTTP
│   │   ├── AuthControllers.cs
│   │   ├── ShiftsController.cs
│   │   ├── ApplicationsController.cs
│   │   ├── PharmacistController.cs
│   │   ├── PharmacyController.cs
│   │   ├── AdminController.cs
│   │   ├── MessagesController.cs
│   │   ├── NotificationsController.cs
│   │   └── RatingsController.cs
│   ├── Services/                   # منطق الأعمال (Business Logic)
│   │   ├── MatchService.cs         # ⭐ محرك الذكاء الاصطناعي
│   │   ├── ApplicationService.cs
│   │   ├── AuthService.cs
│   │   ├── ShiftService.cs
│   │   ├── PharmacistService.cs
│   │   ├── PharmacyService.cs
│   │   ├── AdminService.cs
│   │   ├── MessageService.cs
│   │   ├── NotificationService.cs
│   │   ├── RatingService.cs
│   │   └── AuditService.cs
│   ├── Hubs/
│   │   └── ChatHub.cs              # SignalR للمحادثات الفورية
│   ├── Entities/                   # نماذج قاعدة البيانات (EF Core)
│   ├── DTOs/                       # كائنات نقل البيانات
│   ├── Data/                       # DbContext والإعداد
│   ├── Middleware/                 # معالجة الأخطاء والـ JWT
│   ├── Helpers/                    # أدوات مساعدة (Haversine, إلخ)
│   ├── Migrations/                 # ترحيلات قاعدة البيانات
│   ├── appsettings.json
│   └── PharmaShift.API.csproj
│
├── frontend/                       # React 18 + Vite + TypeScript
│   ├── src/
│   │   ├── pages/
│   │   │   ├── admin/              # لوحة الآدمن
│   │   │   │   ├── AdminDashboard.tsx
│   │   │   │   ├── AdminLicenses.tsx
│   │   │   │   ├── AdminUsers.tsx
│   │   │   │   ├── AdminPharmacists.tsx
│   │   │   │   ├── AdminShifts.tsx
│   │   │   │   └── AdminApplications.tsx
│   │   │   ├── owner/              # لوحة صاحب الصيدلية
│   │   │   │   ├── OwnerShifts.tsx
│   │   │   │   ├── OwnerShiftDetails.tsx
│   │   │   │   └── OwnerPharmacy.tsx
│   │   │   ├── pharmacist/         # لوحة الصيدلاني
│   │   │   │   ├── PharmacistShifts.tsx
│   │   │   │   ├── PharmacistApplications.tsx
│   │   │   │   ├── PharmacistProfile.tsx
│   │   │   │   └── PharmacistCourses.tsx
│   │   │   ├── Login.tsx
│   │   │   ├── Register.tsx
│   │   │   ├── Messages.tsx
│   │   │   ├── Notifications.tsx
│   │   │   └── NotFound.tsx
│   │   ├── components/             # مكونات قابلة للإعادة
│   │   ├── contexts/               # إدارة الحالة العامة (Auth, Theme)
│   │   ├── hooks/                  # React Hooks مخصصة
│   │   ├── locales/                # ملفات الترجمة (ar / en)
│   │   ├── lib/                    # دوال مساعدة
│   │   ├── i18n.ts                 # إعداد i18next
│   │   └── App.tsx                 # التوجيه الرئيسي
│   ├── package.json
│   └── vite.config.ts
│
├── start-backend.bat               # تشغيل سريع للـ Backend
└── start-frontend.bat              # تشغيل سريع للـ Frontend
```

---

## ⚙️ متطلبات التشغيل

| أداة | الإصدار المطلوب |
|------|----------------|
| .NET SDK | 8.0 أو أحدث |
| Node.js | 18.x أو أحدث |
| SQL Server | 2019 أو أحدث (أو LocalDB) |
| npm | 9.x أو أحدث |

---

## 🗄️ 1. إعداد قاعدة البيانات

افتح **SQL Server Management Studio (SSMS)** وشغّل ملف قاعدة البيانات المرفق:

```text
PharmaShift_Database_v2.sql
```

> سيتم إنشاء قاعدة بيانات باسم `PharmaShiftDB` تحتوي على جميع الجداول، مع بيانات تجريبية ومستخدم إداري افتراضي.

---

## 🚀 2. تشغيل الـ Backend (ASP.NET Core 8)

### الطريقة السريعة (موصى بها):
```bat
start-backend.bat
```

### الطريقة اليدوية:

**الخطوة 1** — تحديث Connection String في `backend/appsettings.json`:
```json
"ConnectionStrings": {
  "DefaultConnection": "Server=YOUR_SERVER_NAME;Database=PharmaShiftDB;Trusted_Connection=True;TrustServerCertificate=True"
}
```

**الخطوة 2** — تشغيل المشروع:
```bash
cd backend
dotnet run --project PharmaShift.API.csproj
```

| الخدمة | الرابط |
|--------|--------|
| API الرئيسي | `http://localhost:5000` |
| توثيق Swagger | `http://localhost:5000/swagger` |
| SignalR Hub | `http://localhost:5000/hubs/chat` |

---

## 🖥️ 3. تشغيل الـ Frontend (React + Vite + TypeScript)

### الطريقة السريعة (موصى بها):
```bat
start-frontend.bat
```

### الطريقة اليدوية:

```bash
cd frontend
npm install       # للمرة الأولى فقط
npm run dev
```

| البيئة | الرابط |
|--------|--------|
| وضع التطوير | `http://localhost:5173` |

---

## ✨ المميزات الرئيسية

### 🧠 نظام المطابقة الذكي (AI Matching Engine)
محرك ذكي متكامل في `MatchService.cs` يرتّب المتقدمين بناءً على 4 معايير مرجّحة:

| المعيار | الوزن | التفاصيل |
|---------|-------|----------|
| 📍 الموقع الجغرافي | **40%** | معادلة Haversine مع تفضيل أسّي للمسافات القريبة (Distance Decay) |
| ⭐ التقييم | **30%** | متوسط تقييمات الصيادلة من أصحاب صيدليات سابقين |
| 📅 التوافر الزمني | **20%** | مطابقة جدول توافر الصيدلاني مع موعد الشيفت |
| ✅ حالة الترخيص | **10%** | أولوية للتراخيص المعتمدة إداريًا |

> **الشفافية**: يعرض الـ AI Score تفاصيل تحليلية كاملة (Score Breakdown) داخل لوحة تفاصيل الشيفت.

### 🌍 دعم متعدد اللغات (Localization)
- **عربي (AR)** و **إنجليزي (EN)** بالكامل عبر `i18next`.
- واجهة متوافقة مع **RTL / LTR** تلقائيًا.
- يتذكر النظام اللغة المختارة بين الجلسات.

### 💬 محادثات فورية (Real-Time Chat)
- شات مباشر بين صاحب الصيدلية والصيدلاني عبر **SignalR** (`ChatHub`).
- إشعارات فورية للعمليات الحرجة: قبول الطلب، رفضه، إلغاء الشيفت.

### 🔐 الأمان
- تشفير كلمات المرور بـ **BCrypt**.
- مصادقة وتخويل عبر **JWT Tokens**.
- حماية نقاط النهاية بسياسات أدوار (Role-Based Authorization).
- سجل مراجعة كامل للعمليات الحساسة (**Audit Logs**).

---

## 👥 أدوار المستخدمين

### 1. 🛡️ الآدمن (Admin)
- لوحة إحصائيات شاملة للمنصة.
- مراجعة وقبول / رفض تراخيص الصيادلة.
- إدارة المستخدمين (تفعيل، حظر، حذف).
- عرض سجل العمليات الكامل (Audit Logs).
- الإشراف على الشيفتات والطلبات.

### 2. 🏪 صاحب الصيدلية (Pharmacy Owner)
- إنشاء وإدارة الملف الشخصي للصيدلية (الموقع على الخريطة، الصور، الوصف).
- نشر شيفتات جديدة بتحديد المتطلبات والمكافآت.
- مراجعة قائمة المتقدمين مرتبة حسب **AI Score**.
- عرض الملفات الشخصية التفصيلية للصيادلة.
- التواصل المباشر مع الصيادلة عبر الشات.

### 3. 💊 الصيدلاني (Pharmacist)
- استعراض الشيفتات المتاحة على الخريطة التفاعلية.
- التقديم على الشيفتات وإدارة طلباته.
- إدارة جدول التوافر الأسبوعي (Availability).
- رفع التراخيص والشهادات المهنية.
- تتبع تقييماته وتاريخ عمله.

---

## 🔗 نقاط نهاية الـ API الرئيسية

| الفئة | الرابط | الوصف |
|-------|--------|-------|
| المصادقة | `POST /api/auth/login` | تسجيل دخول وإصدار JWT |
| المصادقة | `POST /api/auth/register` | تسجيل مستخدم جديد |
| الشيفتات | `GET /api/shifts` | عرض الشيفتات المتاحة |
| الشيفتات | `POST /api/shifts` | إنشاء شيفت جديد |
| الطلبات | `GET /api/applications/{shiftId}` | الطلبات مرتبة بالـ AI Score |
| الطلبات | `POST /api/applications` | تقديم طلب لشيفت |
| الصيدلانيون | `GET /api/pharmacist/profile` | الملف الشخصي |
| الإدارة | `GET /api/admin/licenses` | قائمة التراخيص للمراجعة |
| التقييمات | `POST /api/ratings` | إضافة تقييم |
| الرسائل | `GET /api/messages/{userId}` | محادثة مع مستخدم |

> 📌 **التوثيق الكامل** متاح على: `http://localhost:5000/swagger`

---

## 🛠️ التقنيات المستخدمة

### Backend
| التقنية | الاستخدام |
|---------|-----------|
| ASP.NET Core 8 | إطار عمل الـ API |
| Entity Framework Core | ORM للتعامل مع قاعدة البيانات |
| SQL Server | قاعدة البيانات |
| SignalR | المحادثات الفورية |
| JWT (JSON Web Tokens) | المصادقة والتخويل |
| BCrypt.Net | تشفير كلمات المرور |

### Frontend
| التقنية | الاستخدام |
|---------|-----------|
| React 18 | إطار عمل الواجهة |
| TypeScript | تصنيف أنواع البيانات |
| Vite | أداة البناء السريعة |
| Tailwind CSS | التصميم |
| shadcn/ui | مكونات UI جاهزة |
| React Router v6 | التوجيه والتنقل |
| TanStack Query | إدارة حالة الـ API |
| i18next | تعدد اللغات |
| Leaflet + React-Leaflet | الخرائط التفاعلية |
| Recharts | الرسوم البيانية |
| @microsoft/signalr | الاتصال بـ SignalR |
| Lucide React | الأيقونات |

---

## 🧪 الاختبارات

```bash
# تشغيل اختبارات الفرونت
cd frontend
npm run test

# اختبارات تفاعلية (watch mode)
npm run test:watch
```

---

## ⚠️ ملاحظات هامة

1. **Connection String**: تأكد من تحديث اسم السيرفر في `appsettings.json` قبل التشغيل.
2. **CORS**: الـ Backend مهيّأ للسماح بطلبات من `localhost:5173` فقط في بيئة التطوير.
3. **الميناء 5000**: تأكد من أن المنفذ غير مستخدم قبل تشغيل الـ Backend.
4. **Node Modules**: لا تُرفع مجلدات `node_modules` أو `bin` أو `obj` إلى المستودع.

---

## 👨‍💻 فريق التطوير

مشروع تخرج — **جامعة العرب المفتوحة**  
تخصص: هندسة البرمجيات  
المقرر: TM471

---

*آخر تحديث للتوثيق: مايو 2026*
