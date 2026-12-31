'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const session = require('express-session');
const { middleware, SESSION_KEY } = require('../lib/csrf');
const { rotateSession, destroySession, EPHEMERAL_KEYS } = require('../lib/session-rotate');

function buildApp() {
  const app = express();
  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());
  app.use(session({
    name: 'mu_web_session',
    secret: 'prueba-local-sin-datos-reales',
    resave: false,
    saveUninitialized: false
  }));
  app.use((req, res, next) => {
    res.locals.t = (text) => text;
    res.locals.session = req.session;
    next();
  });
  app.use(middleware());

  app.get('/login', (req, res) => res.json({
    csrf: res.locals.csrfToken || null,
    sid: req.sessionID,
    user: req.session.user || null
  }));
  app.get('/account/state', (req, res) => res.json({
    csrf: res.locals.csrfToken || null,
    sid: req.sessionID,
    user: req.session.user || null,
    language: req.session.language || null,
    totpSetup: req.session.totpSetup || null,
    pendingLogin: req.session.pendingLogin || null,
    pendingUnlock: req.session.pendingUnlock || null,
    backupCodes: req.session.backupCodes || null
  }));

  // Deja estado efímero viejo en la sesión, como una visita anterior.
  app.post('/account/seed', (req, res, next) => {
    req.session.language = 'es';
    req.session.pendingLogin = { id: 'viejo' };
    req.session.pendingUnlock = { id: 'viejo' };
    req.session.totpSetup = { secret: 'stale-secret' };
    req.session.backupCodes = { codes: ['viejo'] };
    req.session.extra = 'viejo';
    req.session.save((err) => (err ? next(err) : res.json({ sid: req.sessionID })));
  });

  app.post('/account/rotate', async (req, res, next) => {
    try {
      const result = await rotateSession(req, res, {
        language: 'en',
        user: { id: 'player1' },
        session: { totpSetup: { secret: 'fresh-secret' } }
      });
      res.json({ csrf: result.csrfToken, sid: result.sessionID, localsToken: res.locals.csrfToken });
    } catch (err) {
      next(err);
    }
  });

  // Mismo camino que POST /register cuando protection === 'app'.
  app.post('/account/register-app', async (req, res, next) => {
    try {
      const result = await rotateSession(req, res, {
        language: 'en',
        user: { id: 'newplayer' },
        session: { totpSetup: { secret: 'register-fresh-secret' } }
      });
      res.json({ csrf: result.csrfToken, sid: result.sessionID });
    } catch (err) {
      next(err);
    }
  });

  app.get('/logout', (req, res) => res.redirect('/'));
  app.post('/logout', async (req, res, next) => {
    try {
      await destroySession(req, res, 'mu_web_session');
    } catch (err) {
      return next(err);
    }
    return res.redirect('/');
  });

  return app;
}

async function listen(t, app) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${server.address().port}`;
}

const cookieOf = (response) => response.headers.getSetCookie()[0].split(';')[0];

test('rotateSession actualiza res.locals antes de guardar y aplica el estado nuevo tras limpiar', async () => {
  const oldSession = {};
  const req = { session: oldSession, sessionID: 'sid-viejo' };
  const res = { locals: { csrfToken: 'token-viejo', session: oldSession } };
  const snapshots = [];

  const freshSession = {
    pendingLogin: { id: 'basura' },
    pendingUnlock: { id: 'basura' },
    totpSetup: { secret: 'stale-new-session' },
    backupCodes: { codes: ['basura'] },
    save(cb) {
      snapshots.push({
        localsToken: res.locals.csrfToken,
        localsSessionSame: res.locals.session === req.session,
        sessionToken: req.session[SESSION_KEY],
        pendingLogin: req.session.pendingLogin,
        pendingUnlock: req.session.pendingUnlock,
        totpSetup: req.session.totpSetup,
        backupCodes: req.session.backupCodes,
        extra: req.session.extra,
        language: req.session.language,
        user: req.session.user
      });
      cb(null);
    }
  };
  oldSession.regenerate = (cb) => {
    req.session = freshSession;
    req.sessionID = 'sid-nuevo';
    cb(null);
  };

  const result = await rotateSession(req, res, {
    language: 'en',
    user: { id: 'player1' },
    session: { totpSetup: { secret: 'fresh-secret' }, extra: 'nuevo' }
  });

  assert.equal(snapshots.length, 1);
  const saved = snapshots[0];
  assert.match(saved.sessionToken, /^[0-9a-f]{64}$/);
  assert.equal(saved.localsToken, saved.sessionToken);
  assert.equal(saved.localsSessionSame, true);
  for (const key of EPHEMERAL_KEYS) {
    if (key !== 'totpSetup') assert.equal(saved[key], undefined, key);
  }
  assert.deepEqual(saved.totpSetup, { secret: 'fresh-secret' });
  assert.equal(saved.extra, 'nuevo');
  assert.equal(saved.language, 'en');
  assert.deepEqual(saved.user, { id: 'player1' });
  assert.equal(res.locals.csrfToken, saved.sessionToken);
  assert.equal(result.csrfToken, saved.sessionToken);
  assert.equal(result.sessionID, 'sid-nuevo');
});

test('rotateSession y destroySession rechazan errores y falta de sesión', async () => {
  await assert.rejects(rotateSession({}, {}), /session middleware is required/);
  await assert.rejects(destroySession({}, {}), /session middleware is required/);

  const regenerateError = new Error('regenerate failed');
  const req1 = { session: { regenerate: (cb) => cb(regenerateError) } };
  await assert.rejects(rotateSession(req1, { locals: {} }), regenerateError);

  const saveError = new Error('save failed');
  const req2 = {
    session: {
      regenerate: (cb) => cb(null),
      save: (cb) => cb(saveError)
    }
  };
  await assert.rejects(rotateSession(req2, { locals: {} }), saveError);

  const destroyError = new Error('destroy failed');
  const req3 = { session: { destroy: (cb) => cb(destroyError) } };
  await assert.rejects(destroySession(req3, {}), destroyError);
});

test('rotar la sesión invalida cookie y token viejos, preserva idioma y guarda el token nuevo en locals', async (t) => {
  const base = await listen(t, buildApp());

  const loginPage = await fetch(`${base}/login`);
  const cookieOld = cookieOf(loginPage);
  const first = await loginPage.json();
  assert.match(first.csrf, /^[0-9a-f]{64}$/);

  const seeded = await fetch(`${base}/account/seed`, {
    method: 'POST',
    headers: { Cookie: cookieOld, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf: first.csrf }),
    redirect: 'manual'
  });
  assert.equal(seeded.status, 200);
  assert.equal((await seeded.json()).sid, first.sid);

  const rotatedResponse = await fetch(`${base}/account/rotate`, {
    method: 'POST',
    headers: { Cookie: cookieOld, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf: first.csrf }),
    redirect: 'manual'
  });
  assert.equal(rotatedResponse.status, 200);
  const cookieNew = cookieOf(rotatedResponse);
  assert.notEqual(cookieNew, cookieOld);
  const rotated = await rotatedResponse.json();
  assert.notEqual(rotated.csrf, first.csrf);
  assert.equal(rotated.localsToken, rotated.csrf);
  assert.notEqual(rotated.sid, first.sid);

  const state = await fetch(`${base}/account/state`, { headers: { Cookie: cookieNew } });
  const stateBody = await state.json();
  assert.equal(stateBody.user.id, 'player1');
  assert.equal(stateBody.language, 'en');
  assert.deepEqual(stateBody.totpSetup, { secret: 'fresh-secret' });
  assert.equal(stateBody.pendingLogin, null);
  assert.equal(stateBody.pendingUnlock, null);
  assert.equal(stateBody.backupCodes, null);
  assert.equal(stateBody.csrf, rotated.csrf);
  assert.equal(stateBody.sid, rotated.sid);

  const staleToken = await fetch(`${base}/account/rotate`, {
    method: 'POST',
    headers: { Cookie: cookieNew, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf: first.csrf }),
    redirect: 'manual'
  });
  assert.equal(staleToken.status, 403);

  const freshToken = await fetch(`${base}/account/rotate`, {
    method: 'POST',
    headers: { Cookie: cookieNew, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf: rotated.csrf }),
    redirect: 'manual'
  });
  assert.equal(freshToken.status, 200);
  assert.notEqual((await freshToken.json()).csrf, rotated.csrf);

  const oldCookieState = await fetch(`${base}/account/state`, { headers: { Cookie: cookieOld } });
  assert.equal((await oldCookieState.json()).user, null);
});

test('POST /register con TOTP conserva el secreto nuevo y descarta el estado efímero viejo', async (t) => {
  const base = await listen(t, buildApp());

  const loginPage = await fetch(`${base}/login`);
  const cookieOld = cookieOf(loginPage);
  const { csrf } = await loginPage.json();

  const seeded = await fetch(`${base}/account/seed`, {
    method: 'POST',
    headers: { Cookie: cookieOld, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf }),
    redirect: 'manual'
  });
  assert.equal(seeded.status, 200);

  const registered = await fetch(`${base}/account/register-app`, {
    method: 'POST',
    headers: { Cookie: cookieOld, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf }),
    redirect: 'manual'
  });
  assert.equal(registered.status, 200);
  const cookieNew = cookieOf(registered);
  const { csrf: newToken } = await registered.json();
  assert.notEqual(cookieNew, cookieOld);
  assert.notEqual(newToken, csrf);

  const state = await fetch(`${base}/account/state`, { headers: { Cookie: cookieNew } });
  const body = await state.json();
  assert.deepEqual(body.user, { id: 'newplayer' });
  assert.deepEqual(body.totpSetup, { secret: 'register-fresh-secret' });
  assert.equal(body.pendingLogin, null);
  assert.equal(body.pendingUnlock, null);
  assert.equal(body.backupCodes, null);
  assert.equal(body.csrf, newToken);
});

test('GET /logout no toca la sesión y POST /logout destruye sesión y cookie', async (t) => {
  const app = buildApp();
  app.get('/account/login-test', (req, res) => {
    req.session.user = { id: 'player1' };
    req.session.language = 'es';
    req.session.save(() => res.json({ sid: req.sessionID }));
  });
  const base = await listen(t, app);

  const loginPage = await fetch(`${base}/login`);
  const cookie = cookieOf(loginPage);
  const { csrf } = await loginPage.json();
  const logged = await fetch(`${base}/account/login-test`, { headers: { Cookie: cookie } });
  const { sid } = await logged.json();

  const getLogout = await fetch(`${base}/logout`, { headers: { Cookie: cookie }, redirect: 'manual' });
  assert.equal(getLogout.status, 302);
  assert.equal(getLogout.headers.get('location'), '/');
  assert.equal(getLogout.headers.getSetCookie().length, 0);

  const stillThere = await fetch(`${base}/account/state`, { headers: { Cookie: cookie } });
  const stillBody = await stillThere.json();
  assert.equal(stillBody.sid, sid);
  assert.deepEqual(stillBody.user, { id: 'player1' });
  assert.equal(stillBody.csrf, csrf);

  const noToken = await fetch(`${base}/logout`, { method: 'POST', headers: { Cookie: cookie }, redirect: 'manual' });
  assert.equal(noToken.status, 403);
  assert.deepEqual((await (await fetch(`${base}/account/state`, { headers: { Cookie: cookie } })).json()).user, { id: 'player1' });

  const postLogout = await fetch(`${base}/logout`, {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf }),
    redirect: 'manual'
  });
  assert.equal(postLogout.status, 302);
  assert.equal(postLogout.headers.get('location'), '/');
  const cleared = postLogout.headers.getSetCookie();
  assert.equal(cleared.length, 1);
  assert.match(cleared[0], /^mu_web_session=;/);
  assert.match(cleared[0], /Path=\//);
  assert.match(cleared[0], /Expires=Thu, 01 Jan 1970 00:00:00 GMT/);

  const after = await fetch(`${base}/account/state`, { headers: { Cookie: cookie } });
  assert.equal((await after.json()).user, null);
});
