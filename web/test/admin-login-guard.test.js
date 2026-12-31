const test = require('node:test');
const assert = require('node:assert/strict');
const { createAdminLoginGuard, MAX_FAILURES, WINDOW_MS, LOCKOUT_MS } = require('../lib/admin-login-guard');

test('el guard bloquea por usuario e IP tras 5 fallos y se reinicia al vencer la espera', () => {
  let now = 1_000_000;
  const guard = createAdminLoginGuard({ now: () => now });
  const ip = '203.0.113.10';
  for (let i = 0; i < MAX_FAILURES - 1; i += 1) {
    assert.equal(guard.recordFailure(' Admin ', ip).locked, false);
    assert.equal(guard.isLocked('admin', ip), 0);
  }
  const last = guard.recordFailure('ADMIN', ip);
  assert.equal(last.locked, true);
  assert.equal(last.retryAfterMs, LOCKOUT_MS);
  assert.equal(guard.isLocked('admin', ip), LOCKOUT_MS);
  assert.equal(guard.isLocked('admin', '203.0.113.11'), 0);
  now += LOCKOUT_MS - 1;
  assert.equal(guard.isLocked('admin', ip), 1);
  now += 1;
  assert.equal(guard.isLocked('admin', ip), 0);
  assert.equal(guard.size(), 0);
  assert.equal(WINDOW_MS, 15 * 60 * 1000);
});

test('reset limpia solo el usuario e IP indicados y el guard no crece sin límite', () => {
  let now = 0;
  const guard = createAdminLoginGuard({ now: () => now, maxEntries: 3, maxFailures: 2, windowMs: 100, lockoutMs: 500 });
  guard.recordFailure('one', '192.0.2.1');
  guard.recordFailure('one', '192.0.2.1');
  guard.recordFailure('one', '192.0.2.2');
  guard.recordFailure('one', '192.0.2.2');
  guard.recordFailure('two', '192.0.2.1');
  guard.recordFailure('two', '192.0.2.1');
  assert.equal(guard.size(), 3);
  guard.recordFailure('three', '192.0.2.1');
  assert.equal(guard.size(), 3);
  assert.equal(guard.isLocked('one', '192.0.2.1'), 0);
  assert.equal(guard.isLocked('one', '192.0.2.2'), 500);
  assert.equal(guard.isLocked('two', '192.0.2.1'), 500);
  guard.reset('one', '192.0.2.2');
  assert.equal(guard.isLocked('one', '192.0.2.2'), 0);
  assert.equal(guard.isLocked('two', '192.0.2.1'), 500);
  assert.equal(guard.isLocked(''), 0);
  assert.equal(guard.recordFailure('').locked, false);
});
