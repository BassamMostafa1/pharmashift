using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using PharmaShift.API.Data;
using PharmaShift.API.Models;
using PharmaShift.API.Services;
using System.IdentityModel.Tokens.Jwt;
using System.Text;
using PharmaShift.API.Hubs;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls("http://localhost:5000");

// ── Database ──────────────────────────────────────────────
builder.Services.AddDbContext<AppDbContext>(opt =>
    opt.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

// ── JWT Auth ──────────────────────────────────────────────
// IMPORTANT: MapInboundClaims = false prevents .NET from remapping
// "role" → long URI and "nameid" → long URI.  This is required for
// [Authorize(Roles = "...")] and FindFirstValue("nameid") to work.
JwtSecurityTokenHandler.DefaultInboundClaimTypeMap.Clear();
var jwtKey = builder.Configuration["Jwt:Key"]!;
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(opt =>
    {
        opt.MapInboundClaims = false;   // ← KEY FIX for .NET 10
        opt.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer           = true,
            ValidateAudience         = true,
            ValidateLifetime         = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer              = builder.Configuration["Jwt:Issuer"],
            ValidAudience            = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey         = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            RoleClaimType            = "role",
            NameClaimType            = "nameid"
        };
        opt.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs/chat"))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization();

// ── CORS ──────────────────────────────────────────────────
builder.Services.AddCors(opt => opt.AddPolicy("AllowFrontend", p =>
    p.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:8080", "http://localhost:8081", "null")
     .AllowAnyHeader()
     .AllowAnyMethod()
     .AllowCredentials()
     .SetIsOriginAllowed(_ => true))); // Flexibly allow subdomains and variations during dev

// ── Services ──────────────────────────────────────────────
builder.Services.AddScoped<IAuthService,        AuthService>();
builder.Services.AddScoped<IShiftService,        ShiftService>();
builder.Services.AddScoped<IAppService,          ApplicationService>();
builder.Services.AddScoped<IMatchService,        MatchService>();
builder.Services.AddScoped<IPharmacistService,   PharmacistService>();
builder.Services.AddScoped<IPharmacyService,     PharmacyService>();
builder.Services.AddScoped<IMessageService,      MessageService>();
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddScoped<IRatingService,       RatingService>();
builder.Services.AddScoped<IAdminService,        AdminService>();
builder.Services.AddScoped<IAuditService,        AuditService>();

// ── Rate Limiting ─────────────────────────────────────────
builder.Services.AddRateLimiter(opt =>
{
    opt.AddFixedWindowLimiter("auth", p =>
    {
        p.PermitLimit = 5;
        p.Window = TimeSpan.FromMinutes(1);
    });
    opt.AddFixedWindowLimiter("apply", p =>
    {
        p.PermitLimit = 10;
        p.Window = TimeSpan.FromMinutes(1);
    });
});

// ── Controllers + Swagger + SignalR ──────────────────────
builder.Services.AddControllers();
builder.Services.AddSignalR();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "PharmaShift API", Version = "v1" });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization", Type = SecuritySchemeType.Http,
        Scheme = "bearer", BearerFormat = "JWT", In = ParameterLocation.Header,
        Description = "Enter: Bearer {token}"
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {{
        new OpenApiSecurityScheme { Reference = new OpenApiReference
            { Type = ReferenceType.SecurityScheme, Id = "Bearer" } },
        Array.Empty<string>()
    }});
});

var app = builder.Build();

// Auto-migrate, but don't block API startup if the database is unavailable.
using (var scope = app.Services.CreateScope())
{
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Database.Migrate();

        // Seed Admin user if not exists or if password doesn't match
        var adminUser = db.Users.FirstOrDefault(u => u.Role == "Admin");
        if (adminUser == null)
        {
            adminUser = new User
            {
                Email = "admin@pharmashift.com",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
                Role = "Admin"
            };
            db.Users.Add(adminUser);
            db.SaveChanges();
        }
        else if (adminUser.Email != "admin@pharmashift.com" || !BCrypt.Net.BCrypt.Verify("123456", adminUser.PasswordHash))
        {
            adminUser.Email = "admin@pharmashift.com";
            adminUser.PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456");
            db.SaveChanges();
        }

        // Seed Owner user if not exists
        var ownerUser = db.Users.FirstOrDefault(u => u.Email == "owner@pharmashift.com" && u.Role == "Owner");
        if (ownerUser == null)
        {
            ownerUser = new User
            {
                Email = "owner@pharmashift.com",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
                Role = "Owner",
                IsActive = true,
                IsDeleted = false
            };
            db.Users.Add(ownerUser);
            db.SaveChanges();

            // Create PharmacyOwner profile
            var ownerProfile = new PharmacyOwner
            {
                UserId = ownerUser.UserId,
                FullName = "مالك الصيدلية",
                Phone = "01001234567"
            };
            db.PharmacyOwners.Add(ownerProfile);

            // Create a Pharmacy
            var pharmacy = new Pharmacy
            {
                OwnerId = ownerProfile.OwnerId,
                Name = "صيدلية النيل",
                AddressText = "ميدان التحرير، القاهرة",
                Latitude = 30.044,
                Longitude = 31.235,
                Phone = "01001234567",
                LicenseNumber = "PHM-001",
                AverageRating = 4.5,
                TotalRatings = 10,
                IsDeleted = false
            };
            db.Pharmacies.Add(pharmacy);
            db.SaveChanges();
        }

        // Seed sample data if no shifts
        if (!db.Shifts.Any())
        {
            // Assuming some pharmacy exists, but for simplicity, skip or add pharmacy
            // For now, just ensure tables are created
        }
    }
    catch (Exception ex)
    {
        Console.Error.WriteLine("Database migration/seed failed. The API will continue starting, but database-backed endpoints may not work until the connection issue is fixed.");
        Console.Error.WriteLine(ex);
    }
}

app.UseSwagger();
app.UseSwaggerUI(c => { c.SwaggerEndpoint("/swagger/v1/swagger.json", "PharmaShift API v1"); c.RoutePrefix = "swagger"; });
app.UseCors("AllowFrontend");
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

// Global Exception Handler
app.UseMiddleware<PharmaShift.API.Middleware.ExceptionMiddleware>();

// Health Check
app.MapGet("/api/health", () => Results.Ok(new { status = "Healthy", timestamp = DateTime.UtcNow }));

app.MapControllers();
app.MapHub<ChatHub>("/hubs/chat");
app.Run();
