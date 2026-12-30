import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  sanitizeNextPath,
  isSafeHttpUrl,
  timingSafeEqualHex,
  checkRateLimit,
  resetRateLimitsForTest,
} from '../src/lib/security';
import { normalizeBdPhone } from '../src/lib/sms/greenweb';
import {
  getCurrentDhakaYear,
  getEnrollmentAccessState,
} from '../src/lib/payments/pricing';
import {
  generateReceiptNumber,
  generateTicketCode,
} from '../src/lib/payments/fulfillment';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  FAIL  ${name}`);
    console.error(err);
  }
}

console.log('\nRunning Tumio Parbe Unit & Security Tests...\n');

// 1. Open Redirect Protection
test('sanitizeNextPath permits safe relative paths', () => {
  assert.equal(sanitizeNextPath('/dashboard'), '/dashboard');
  assert.equal(sanitizeNextPath('/dashboard/enroll?course=abc-123'), '/dashboard/enroll?course=abc-123');
});

test('sanitizeNextPath blocks protocol-relative, absolute, backslash, and javascript URLs', () => {
  assert.equal(sanitizeNextPath('//evil.com/phish'), '/dashboard');
  assert.equal(sanitizeNextPath('https://evil.com'), '/dashboard');
  assert.equal(sanitizeNextPath('/\\evil.com'), '/dashboard');
  assert.equal(sanitizeNextPath('javascript:alert(1)'), '/dashboard');
  assert.equal(sanitizeNextPath(null), '/dashboard');
  assert.equal(sanitizeNextPath(''), '/dashboard');
});

// 2. Safe HTTP URL Validation (XSS/SSRF defense on resource links)
test('isSafeHttpUrl accepts http/https and rejects javascript/data/file protocols', () => {
  assert.equal(isSafeHttpUrl('https://meet.google.com/abc-defg-hij'), true);
  assert.equal(isSafeHttpUrl('http://localhost:3000/test'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(document.cookie)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpUrl('file:///etc/passwd'), false);
  assert.equal(isSafeHttpUrl('not-a-url'), false);
});

// 3. Constant-Time Hex Comparison
test('timingSafeEqualHex matches identical SHA-256 digests and rejects mismatches', () => {
  const hash1 = crypto.createHash('sha256').update('123456').digest('hex');
  const hash2 = crypto.createHash('sha256').update('123456').digest('hex');
  const hash3 = crypto.createHash('sha256').update('654321').digest('hex');

  assert.equal(timingSafeEqualHex(hash1, hash2), true);
  assert.equal(timingSafeEqualHex(hash1, hash3), false);
  assert.equal(timingSafeEqualHex(hash1, hash1.slice(0, 10)), false);
  assert.equal(timingSafeEqualHex('', ''), false);
});

// 4. Sliding-Window Rate Limiter
test('checkRateLimit enforces cap and returns retryAfterSeconds', () => {
  resetRateLimitsForTest();
  assert.equal(checkRateLimit('login:01700000000', 3, 60_000).allowed, true);
  assert.equal(checkRateLimit('login:01700000000', 3, 60_000).allowed, true);
  assert.equal(checkRateLimit('login:01700000000', 3, 60_000).allowed, true);
  const blocked = checkRateLimit('login:01700000000', 3, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
  // Different key remains allowed
  assert.equal(checkRateLimit('login:01800000000', 3, 60_000).allowed, true);
  resetRateLimitsForTest();
});

// 5. Bangladeshi Phone Normalization
test('normalizeBdPhone normalizes +880, 880, spaces, and dashes into 01XXXXXXXXX', () => {
  assert.equal(normalizeBdPhone('01712345678'), '01712345678');
  assert.equal(normalizeBdPhone('+8801712345678'), '01712345678');
  assert.equal(normalizeBdPhone('880 1841-257770'), '01841257770');
  assert.equal(normalizeBdPhone('019-9988-7766'), '01999887766');
});

// 6. Enrollment Allowance & Emergency Access State Machine
test('getEnrollmentAccessState accurately detects paid, emergency, and locked states', () => {
  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;

  const paid = getEnrollmentAccessState({
    accessEndsAt: new Date(now + 10 * DAY),
    emergencyEndsAt: null,
    emergencyUsedForCycle: false,
    pendingDeductionDays: 0,
  });
  assert.equal(paid.hasAccess, true);
  assert.equal(paid.paidActive, true);
  assert.equal(paid.emergencyActive, false);

  const emergency = getEnrollmentAccessState({
    accessEndsAt: new Date(now - 2 * DAY),
    emergencyEndsAt: new Date(now + 12 * 60 * 60 * 1000),
    emergencyUsedForCycle: true,
    pendingDeductionDays: 1,
  });
  assert.equal(emergency.hasAccess, true);
  assert.equal(emergency.paidActive, false);
  assert.equal(emergency.emergencyActive, true);

  const locked = getEnrollmentAccessState({
    accessEndsAt: new Date(now - 5 * DAY),
    emergencyEndsAt: new Date(now - 1 * DAY),
    emergencyUsedForCycle: true,
    pendingDeductionDays: 1,
  });
  assert.equal(locked.hasAccess, false);
  assert.equal(locked.paidActive, false);
  assert.equal(locked.emergencyActive, false);
});

test('getCurrentDhakaYear returns a valid 4-digit year', () => {
  const y = getCurrentDhakaYear();
  assert.ok(y >= 2025 && y <= 2100);
});

// 7. Receipt & Ticket Generators
test('generateReceiptNumber and generateTicketCode produce unique valid formats', () => {
  const r1 = generateReceiptNumber();
  const r2 = generateReceiptNumber();
  assert.match(r1, /^TP-\d{6}-[A-F0-9]{6}$/);
  assert.notEqual(r1, r2);

  const t1 = generateTicketCode();
  const t2 = generateTicketCode();
  assert.match(t1, /^TKT-[A-F0-9]{8}$/);
  assert.notEqual(t1, t2);
});

console.log(`\nUnit tests complete: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
