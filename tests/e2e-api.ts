import assert from 'node:assert/strict';

const BASE = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  FAIL  ${name}`);
    console.error(err);
  }
}

function extractCookie(res: Response, name: string): string | null {
  const setCookie = res.headers.get('set-cookie') || '';
  const match = setCookie.match(new RegExp(`${name}=([^;]+)`));
  return match ? `${name}=${match[1]}` : null;
}

async function run() {
  console.log(`\nRunning Live API & Security E2E Tests against ${BASE}...\n`);

  const testPhone = `017${String(Math.floor(10000000 + Math.random() * 89999999))}`;
  let devOtp = '';
  let userCookie = '';

  await test('Security headers are present on landing page', async () => {
    const res = await fetch(`${BASE}/`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(res.headers.get('referrer-policy'));
  });

  await test('GET /api/admin/settings returns 200 (never 500)', async () => {
    const res = await fetch(`${BASE}/api/admin/settings`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.settings);
    assert.equal(data.settings.organizationName, 'Tumio Parbe');
  });

  await test('POST /api/otp/request returns 200 and devOtp in dev mode', async () => {
    const res = await fetch(`${BASE}/api/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: testPhone, purpose: 'register' }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.match(String(data.devOtp), /^\d{6}$/);
    devOtp = String(data.devOtp);
  });

  await test('POST /api/otp/verify rejects wrong OTP and accepts valid devOtp', async () => {
    const bad = await fetch(`${BASE}/api/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: testPhone, code: '000000', purpose: 'register' }),
    });
    assert.equal(bad.status, 400);

    const good = await fetch(`${BASE}/api/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: testPhone, code: devOtp, purpose: 'register' }),
    });
    assert.equal(good.status, 200);
  });

  await test('POST /api/auth/register creates account, sets HttpOnly cookie, and blocks OTP replay', async () => {
    const res = await fetch(`${BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'TestDevice/1.0' },
      body: JSON.stringify({
        accountType: 'parent',
        preferredLang: 'bn',
        phone: testPhone,
        otpCode: devOtp,
        name: 'Test Guardian',
        studentName: 'Test Child',
        studentGrade: 'Class 4',
        password: 'TestPassword123!',
        confirmPassword: 'TestPassword123!',
      }),
    });
    assert.equal(res.status, 201);
    const setCookie = res.headers.get('set-cookie') || '';
    assert.ok(setCookie.toLowerCase().includes('httponly'));
    userCookie = extractCookie(res, 'tp_session') || '';
    assert.ok(userCookie.startsWith('tp_session='));

    // Replay same OTP must fail
    const replay = await fetch(`${BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accountType: 'parent',
        preferredLang: 'bn',
        phone: testPhone,
        otpCode: devOtp,
        name: 'Replay Attacker',
        password: 'TestPassword123!',
        confirmPassword: 'TestPassword123!',
      }),
    });
    assert.ok(replay.status === 400 || replay.status === 409);
  });

  await test('RBAC: regular parent user is blocked (403) from admin & teacher endpoints', async () => {
    const adminRes = await fetch(`${BASE}/api/admin/overview`, {
      headers: { Cookie: userCookie },
    });
    assert.equal(adminRes.status, 403);

    const teacherRes = await fetch(`${BASE}/api/teacher/batches`, {
      headers: { Cookie: userCookie },
    });
    assert.equal(teacherRes.status, 403);
  });

  await test('Unauthenticated requests are blocked (401) from protected endpoints', async () => {
    const dashRes = await fetch(`${BASE}/api/dashboard/overview`);
    assert.equal(dashRes.status, 401);
  });

  await test('2-Device Limit: 3rd device login returns 409 DEVICE_LIMIT_EXCEEDED and forceLogoutOthers succeeds', async () => {
    // Device 1 is already logged in from register. Login on Device 2:
    const dev2 = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'TestDevice/2.0' },
      body: JSON.stringify({ phone: testPhone, password: 'TestPassword123!' }),
    });
    assert.equal(dev2.status, 200);

    // Device 3 must be rejected with 409 DEVICE_LIMIT_EXCEEDED
    const dev3 = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'TestDevice/3.0' },
      body: JSON.stringify({ phone: testPhone, password: 'TestPassword123!' }),
    });
    assert.equal(dev3.status, 409);
    const dev3Data = await dev3.json();
    assert.equal(dev3Data.code, 'DEVICE_LIMIT_EXCEEDED');

    // Force logout others succeeds
    const forced = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'TestDevice/3.0' },
      body: JSON.stringify({
        phone: testPhone,
        password: 'TestPassword123!',
        forceLogoutOthers: true,
      }),
    });
    assert.equal(forced.status, 200);
  });

  await test('Seeded Admin account logs in and accesses /api/admin/overview', async () => {
    const loginRes = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'AdminTest/1.0' },
      body: JSON.stringify({ phone: '01841257770', password: 'ChangeMe123!' }),
    });
    assert.equal(loginRes.status, 200);
    const adminCookie = extractCookie(loginRes, 'tp_session') || '';
    assert.ok(adminCookie.startsWith('tp_session='));

    const overviewRes = await fetch(`${BASE}/api/admin/overview`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(overviewRes.status, 200);
  });

  console.log(`\nLive E2E tests complete: ${passed} passed, ${failed} failed.\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
