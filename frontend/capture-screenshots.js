const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');
const BASE_URL = 'http://localhost:5173';
const ADMIN_EMAIL = 'admin@pharmashift.com';
const ADMIN_PASS = '123456';

if (!fs.existsSync(SCREENSHOTS_DIR)) fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

async function shot(page, name) {
  const file = path.join(SCREENSHOTS_DIR, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log(`✅ Saved: ${name}.png`);
  return file;
}

async function login(page, email, password) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="mail" i], input[placeholder*="Email" i]').first();
  const passInput = page.locator('input[type="password"]').first();

  await emailInput.fill(email);
  await passInput.fill(password);

  const submitBtn = page.locator('button[type="submit"], button:has-text("Login"), button:has-text("Sign in"), button:has-text("تسجيل")').first();
  await submitBtn.click();
  await page.waitForTimeout(2500);
  console.log(`Logged in as ${email} → ${page.url()}`);
}

async function logout(page) {
  try {
    const logoutBtn = page.locator('button:has-text("Logout"), button:has-text("Sign out"), a:has-text("Logout"), [data-id="logout"]').first();
    if (await logoutBtn.isVisible()) {
      await logoutBtn.click();
      await page.waitForTimeout(1500);
    } else {
      await page.goto(`${BASE_URL}/login`);
    }
  } catch {
    await page.goto(`${BASE_URL}/login`);
  }
}

async function tryNavigate(page, url, waitMs = 2000) {
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 8000 });
    await page.waitForTimeout(waitMs);
    return true;
  } catch (e) {
    console.log(`⚠️ Failed to load ${url}: ${e.message}`);
    return false;
  }
}

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 100 });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();

  // ─── ADMIN SCREENSHOTS ──────────────────────────────────
  console.log('\n── Admin Screenshots ──');
  await login(page, ADMIN_EMAIL, ADMIN_PASS);
  await page.waitForTimeout(1000);
  await shot(page, '01_admin_dashboard');

  const adminPages = [
    ['admin-licenses', '/admin/licenses'],
    ['admin-users', '/admin/users'],
    ['admin-shifts', '/admin/shifts'],
    ['admin-pharmacists', '/admin/pharmacists'],
    ['admin-applications', '/admin/applications'],
  ];

  for (const [name, route] of adminPages) {
    const ok = await tryNavigate(page, `${BASE_URL}${route}`);
    if (ok) await shot(page, `02_${name}`);
  }

  // ─── TRY OWNER REGISTRATION THEN SCREENSHOTS ─────────────
  console.log('\n── Attempting Owner Login / Register ──');
  await logout(page);
  await page.goto(`${BASE_URL}/register`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await shot(page, '03_register_page');

  // Try to register as owner
  try {
    const inputs = page.locator('input');
    const count = await inputs.count();
    console.log(`Found ${count} inputs on register page`);

    // Fill common register fields
    await page.locator('input[type="email"], input[name="email"]').first().fill('owner_demo@pharmashift.com');
    await page.locator('input[type="password"]').first().fill('Owner1234!');

    // Look for name field
    const nameInput = page.locator('input[name="name"], input[placeholder*="name" i], input[placeholder*="Name" i]').first();
    if (await nameInput.count() > 0) await nameInput.fill('Demo Owner');

    // Look for role selector
    const roleSelect = page.locator('select, [role="combobox"], [data-radix-select-trigger]').first();
    if (await roleSelect.count() > 0) {
      await roleSelect.click();
      await page.waitForTimeout(500);
      const ownerOption = page.locator('[role="option"]:has-text("Owner"), option:has-text("Owner"), option[value="PharmacyOwner"]').first();
      if (await ownerOption.count() > 0) await ownerOption.click();
    }

    await shot(page, '03b_register_filled');
    const submitBtn = page.locator('button[type="submit"]').first();
    await submitBtn.click();
    await page.waitForTimeout(2500);
    console.log(`After register: ${page.url()}`);
    await shot(page, '04_owner_after_register');
  } catch (e) {
    console.log('Register failed:', e.message);
  }

  // Navigate owner pages
  const ownerPages = [
    ['owner-shifts', '/owner/shifts'],
    ['owner-pharmacy', '/owner/pharmacy'],
  ];

  for (const [name, route] of ownerPages) {
    const ok = await tryNavigate(page, `${BASE_URL}${route}`);
    if (ok) await shot(page, `05_${name}`);
  }

  // Try shift details for AI ranking
  try {
    await tryNavigate(page, `${BASE_URL}/owner/shifts`);
    const shiftLinks = page.locator('a[href*="shifts/"], button:has-text("View"), button:has-text("Details"), tr').first();
    if (await shiftLinks.count() > 0) {
      await shiftLinks.click();
      await page.waitForTimeout(2000);
      await shot(page, '06_owner_shift_details_ai');
    }
  } catch (e) {
    console.log('Shift details failed:', e.message);
  }

  // ─── PHARMACIST SCREENSHOTS ───────────────────────────────
  console.log('\n── Pharmacist Screenshots ──');
  try {
    await logout(page);
    await page.goto(`${BASE_URL}/register`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    await page.locator('input[type="email"], input[name="email"]').first().fill('pharm_demo@pharmashift.com');
    await page.locator('input[type="password"]').first().fill('Pharm1234!');

    const nameInput = page.locator('input[name="name"], input[placeholder*="name" i]').first();
    if (await nameInput.count() > 0) await nameInput.fill('Demo Pharmacist');

    const roleSelect = page.locator('select, [role="combobox"], [data-radix-select-trigger]').first();
    if (await roleSelect.count() > 0) {
      await roleSelect.click();
      await page.waitForTimeout(500);
      const pharmOption = page.locator('[role="option"]:has-text("Pharmacist"), option:has-text("Pharmacist")').first();
      if (await pharmOption.count() > 0) await pharmOption.click();
    }

    const submitBtn = page.locator('button[type="submit"]').first();
    await submitBtn.click();
    await page.waitForTimeout(2500);
    console.log(`Pharmacist register result: ${page.url()}`);
  } catch (e) {
    console.log('Pharmacist register failed:', e.message);
  }

  const pharmPages = [
    ['pharmacist-shifts', '/pharmacist/shifts'],
    ['pharmacist-profile', '/pharmacist/profile'],
    ['pharmacist-applications', '/pharmacist/applications'],
    ['messages', '/messages'],
    ['notifications', '/notifications'],
  ];

  for (const [name, route] of pharmPages) {
    const ok = await tryNavigate(page, `${BASE_URL}${route}`);
    if (ok) await shot(page, `07_${name}`);
  }

  // ─── FINAL: Login page & any extra ──────────────────────
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await shot(page, '00_login_page');

  await browser.close();

  // List all captured screenshots
  const files = fs.readdirSync(SCREENSHOTS_DIR).filter(f => f.endsWith('.png'));
  console.log('\n═══════════════════════════════');
  console.log(`✅ DONE! Captured ${files.length} screenshots:`);
  files.forEach(f => console.log(`   📸 ${f}`));
  console.log('═══════════════════════════════');
})();
