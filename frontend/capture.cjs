const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const SCREENSHOTS_DIR = path.join(__dirname, '..', 'screenshots');
const BASE_URL = 'http://localhost:5173';

if (!fs.existsSync(SCREENSHOTS_DIR)) fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

async function shot(page, name) {
  const file = path.join(SCREENSHOTS_DIR, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log(`SAVED: ${name}.png`);
}

async function login(page, email, password) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.locator('input[type="email"]').first().fill(email);
  await page.locator('input[type="password"]').first().fill(password);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForTimeout(3000);
  console.log(`After login: ${page.url()}`);
}

async function go(page, url) {
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 8000 });
    await page.waitForTimeout(2500);
    return true;
  } catch(e) { console.log(`SKIP ${url}: ${e.message}`); return false; }
}

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1280, height: 720 });

  // Login page
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await shot(page, '00_login');

  // ADMIN
  await login(page, 'admin@pharmashift.com', '123456');
  await shot(page, '01_admin_dashboard');

  for (const [n, r] of [['admin_licenses','licenses'],['admin_users','users'],['admin_shifts','shifts'],['admin_pharmacists','pharmacists']]) {
    if (await go(page, `${BASE_URL}/admin/${r}`)) await shot(page, `02_${n}`);
  }

  // OWNER - try register
  await go(page, `${BASE_URL}/register`);
  await page.waitForTimeout(1000);
  try {
    await page.locator('input[type="email"]').first().fill('demo_owner@test.com');
    await page.locator('input[type="password"]').first().fill('Owner1234!');
    // name field
    const nameF = page.locator('input[name="name"], input[placeholder*="ame"]').first();
    if (await nameF.count()) await nameF.fill('Demo Pharmacy');
    // phone
    const phoneF = page.locator('input[type="tel"], input[name="phone"], input[placeholder*="hone"]').first();
    if (await phoneF.count()) await phoneF.fill('0501234567');
    // role
    const sel = page.locator('select, [data-radix-select-trigger], [role="combobox"]').first();
    if (await sel.count()) {
      await sel.click(); await page.waitForTimeout(600);
      const opt = page.locator('[role="option"]:has-text("Owner"), option[value*="Owner"]').first();
      if (await opt.count()) await opt.click();
    }
    await shot(page, '03_register_owner');
    await page.locator('button[type="submit"]').first().click();
    await page.waitForTimeout(3000);
    console.log(`Owner register result: ${page.url()}`);
  } catch(e) { console.log('Owner register err:', e.message); }

  await shot(page, '04_owner_post_register');
  for (const [n,r] of [['owner_shifts','shifts'],['owner_pharmacy','pharmacy']]) {
    if (await go(page, `${BASE_URL}/owner/${r}`)) await shot(page, `05_${n}`);
  }

  // Try to get shift details with AI ranking
  if (await go(page, `${BASE_URL}/owner/shifts`)) {
    try {
      const firstShift = page.locator('a[href*="/owner/shifts/"], button:has-text("View"), [class*="shift"] a').first();
      if (await firstShift.count()) { await firstShift.click(); await page.waitForTimeout(2500); await shot(page, '06_owner_ai_ranking'); }
    } catch(e) { console.log('Shift details skip:', e.message); }
  }

  // PHARMACIST - register
  await go(page, `${BASE_URL}/register`);
  await page.waitForTimeout(1000);
  try {
    await page.locator('input[type="email"]').first().fill('demo_pharm@test.com');
    await page.locator('input[type="password"]').first().fill('Pharm1234!');
    const nameF = page.locator('input[name="name"], input[placeholder*="ame"]').first();
    if (await nameF.count()) await nameF.fill('Demo Pharmacist');
    const phoneF = page.locator('input[type="tel"], input[name="phone"], input[placeholder*="hone"]').first();
    if (await phoneF.count()) await phoneF.fill('0509876543');
    const sel = page.locator('select, [data-radix-select-trigger], [role="combobox"]').first();
    if (await sel.count()) {
      await sel.click(); await page.waitForTimeout(600);
      const opt = page.locator('[role="option"]:has-text("Pharmacist"), option[value*="Pharmacist"]').first();
      if (await opt.count()) await opt.click();
    }
    await page.locator('button[type="submit"]').first().click();
    await page.waitForTimeout(3000);
    console.log(`Pharmacist register: ${page.url()}`);
  } catch(e) { console.log('Pharmacist register err:', e.message); }

  for (const [n,r] of [['pharm_marketplace','shifts'],['pharm_profile','profile'],['pharm_applications','applications']]) {
    if (await go(page, `${BASE_URL}/pharmacist/${r}`)) await shot(page, `07_${n}`);
  }
  if (await go(page, `${BASE_URL}/messages`)) await shot(page, '08_messages');

  await browser.close();

  const files = fs.readdirSync(SCREENSHOTS_DIR).filter(f => f.endsWith('.png'));
  console.log(`\nDONE - ${files.length} screenshots:`);
  files.forEach(f => console.log(`  ${f}`));
})();
