const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const express = require('express');
const session = require('express-session');
const { csrf, valid, newToken, isAdminPath, isPortalPath, isPortalFormPage, middleware } = require('../lib/csrf');
const { translator } = require('../lib/i18n');

test('el token CSRF es aleatorio y se compara en tiempo constante', () => {
  const a = newToken();
  const b = newToken();
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.notEqual(a, b);
  const req = { session: { settingsCsrf: a } };
  assert.equal(csrf(req), a);
  assert.equal(valid(req, a), true);
  assert.equal(valid(req, `${a}0`), false);
  assert.equal(valid(req, b), false);
  assert.equal(valid(req, ['x']), false);
  assert.equal(valid({ session: {} }, a), false);
  assert.equal(isAdminPath({ path: '/admin/password' }), true);
  assert.equal(isAdminPath({ path: '/ADMIN/password' }), true);
  assert.equal(isAdminPath({ path: '/ADMIN/password/' }), true);
  assert.equal(isAdminPath({ path: '/administrator' }), false);
  assert.equal(isPortalPath({ path: '/login' }), true);
  assert.equal(isPortalPath({ path: '/LOGIN/' }), true);
  assert.equal(isPortalPath({ path: '/login/code' }), true);
  assert.equal(isPortalPath({ path: '/register/' }), true);
  assert.equal(isPortalPath({ path: '/recover/protection/code' }), true);
  assert.equal(isPortalPath({ path: '/logout' }), true);
  assert.equal(isPortalPath({ path: '/account' }), true);
  assert.equal(isPortalPath({ path: '/ACCOUNT/security/app/' }), true);
  assert.equal(isPortalPath({ path: '/play/ticket' }), false);
  assert.equal(isPortalPath({ path: '/loginx' }), false);
  assert.equal(isPortalFormPage({ path: '/' }), true);
  assert.equal(isPortalFormPage({ path: '/register/' }), true);
  assert.equal(isPortalFormPage({ path: '/news' }), false);
});

test('el middleware protege POST/PUT de /admin por campo o encabezado y rota el token', async (t) => {
  const app = express();
  app.use(express.urlencoded({ extended: false }));
  app.use(session({ secret: 'prueba-local-sin-datos-reales', resave: false, saveUninitialized: false }));
  app.use((req, res, next) => {
    res.locals.t = (text) => text;
    next();
  });
  app.use(middleware());
  app.get('/admin/login', (req, res) => res.json({ csrf: res.locals.csrfToken }));
  app.post('/admin/login', (req, res) => res.json({ ok: true, csrf: res.locals.csrfToken }));
  app.post('/admin/server-editor/api/test', (req, res) => res.json({ ok: true }));
  app.post('/admin/rotate', (req, res) => {
    req.session.settingsCsrf = newToken();
    res.json({ ok: true });
  });
  app.post('/public', (req, res) => res.json({ ok: true }));

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const first = await fetch(`${base}/admin/login`);
  const cookie = first.headers.get('set-cookie').split(';')[0];
  const { csrf: token } = await first.json();

  assert.equal((await fetch(`${base}/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ username: 'admin', password: 'x' }), redirect: 'manual' })).status, 403);
  assert.equal((await fetch(`${base}/ADMIN/login`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf: 'otro' }), redirect: 'manual' })).status, 403);
  assert.equal((await fetch(`${base}/admin/login`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf: 'otro' }), redirect: 'manual' })).status, 403);
  assert.equal((await fetch(`${base}/admin/login`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf: token }), redirect: 'manual' })).status, 200);
  assert.equal((await fetch(`${base}/admin/server-editor/api/test`, { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': token, 'Content-Type': 'application/json' }, body: '{}' })).status, 200);
  assert.equal((await fetch(`${base}/admin/server-editor/api/test`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: '{}' })).status, 403);
  assert.equal((await fetch(`${base}/public`, { method: 'POST' })).status, 200);

  assert.equal((await fetch(`${base}/admin/rotate`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf: token }) })).status, 200);
  assert.equal((await fetch(`${base}/admin/login`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf: token }) })).status, 403);
});

test('el mensaje CSRF tiene traducciones en todos los idiomas', () => {
  const message = 'CSRF token inválido. Recargá la página e intentá de nuevo.';
  assert.equal(translator('es')(message), 'Token CSRF inválido. Recargá la página e intentá de nuevo.');
  assert.equal(translator('en')(message), 'Invalid CSRF token. Reload the page and try again.');
  assert.equal(translator('pt')(message), 'Token CSRF inválido. Recarregue a página e tente de novo.');
  assert.equal(translator('uk')(message), 'Недійсний CSRF-токен. Перезавантажте сторінку та спробуйте ще раз.');
});

test('el middleware protege las mutaciones del portal y emite token solo donde hay formulario', async (t) => {
  const app = express();
  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());
  app.use(session({ secret: 'prueba-local-sin-datos-reales', resave: false, saveUninitialized: false }));
  app.use((req, res, next) => {
    res.locals.t = translator('en');
    next();
  });
  app.use(middleware());
  app.get('/', (req, res) => res.json({ csrf: res.locals.csrfToken || null }));
  app.get('/login', (req, res) => res.json({ csrf: res.locals.csrfToken || null }));
  app.get('/news', (req, res) => res.json({ csrf: res.locals.csrfToken || null }));
  app.get('/account', (req, res) => res.json({ csrf: res.locals.csrfToken || null, user: req.session.user || null }));
  app.get('/auth', (req, res) => {
    req.session.user = { id: 'player1' };
    req.session.save(() => res.json({ ok: true }));
  });
  app.get('/logout', (req, res) => res.redirect('/'));
  app.post('/logout', (req, res, next) => {
    req.session.destroy((err) => {
      if (err) return next(err);
      return res.json({ destroyed: true });
    });
  });
  app.post('/login', (req, res) => res.json({ ok: true, csrf: res.locals.csrfToken || null }));
  app.post('/login/code', (req, res) => res.json({ ok: true, csrf: res.locals.csrfToken || null }));
  app.post('/register', (req, res) => res.json({ ok: true, csrf: res.locals.csrfToken || null }));
  app.post('/account/email', (req, res) => res.json({ ok: true, csrf: res.locals.csrfToken || null }));
  app.post('/play/ticket', (req, res) => res.json({ ok: true, csrf: res.locals.csrfToken || null }));

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  const anonNews = await fetch(`${base}/news`);
  assert.equal(anonNews.status, 200);
  assert.equal((await anonNews.json()).csrf, null);
  assert.equal(anonNews.headers.get('set-cookie'), null);

  const anonLogout = await fetch(`${base}/logout`, { redirect: 'manual' });
  assert.equal(anonLogout.status, 302);
  assert.equal(anonLogout.headers.get('location'), '/');
  assert.equal(anonLogout.headers.get('set-cookie'), null);

  const loginPage = await fetch(`${base}/login`);
  assert.equal(loginPage.status, 200);
  const cookie = loginPage.headers.get('set-cookie').split(';')[0];
  const { csrf: token } = await loginPage.json();
  assert.match(token, /^[0-9a-f]{64}$/);

  const noToken = await fetch(`${base}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ account: 'a', password: 'b' }),
    redirect: 'manual'
  });
  assert.equal(noToken.status, 403);
  assert.match(await noToken.text(), /Invalid CSRF token/);

  const badToken = await fetch(`${base}/LOGIN/`, {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf: 'otro' }),
    redirect: 'manual'
  });
  assert.equal(badToken.status, 403);

  const formOk = await fetch(`${base}/login`, {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf: token }),
    redirect: 'manual'
  });
  assert.equal(formOk.status, 200);
  assert.equal((await formOk.json()).csrf, token);

  const headerOk = await fetch(`${base}/account/email`, {
    method: 'POST',
    headers: { Cookie: cookie, 'X-CSRF-Token': token, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ email: 'x@example.com' }),
    redirect: 'manual'
  });
  assert.equal(headerOk.status, 200);
  assert.equal((await headerOk.json()).csrf, token);

  const playTicket = await fetch(`${base}/play/ticket`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}'
  });
  assert.equal(playTicket.status, 200);

  const failedLogout = await fetch(`${base}/logout`, {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({}),
    redirect: 'manual'
  });
  assert.equal(failedLogout.status, 403);
  const stillThere = await fetch(`${base}/login`, { headers: { Cookie: cookie } });
  assert.equal((await stillThere.json()).csrf, token);

  const auth = await fetch(`${base}/auth`, { headers: { Cookie: cookie } });
  assert.equal(auth.status, 200);
  const loggedInCookie = auth.headers.get('set-cookie') ? auth.headers.get('set-cookie').split(';')[0] : cookie;

  const loggedInNews = await fetch(`${base}/news`, { headers: { Cookie: loggedInCookie } });
  assert.match((await loggedInNews.json()).csrf, /^[0-9a-f]{64}$/);

  const loggedInAccount = await fetch(`${base}/account`, { headers: { Cookie: loggedInCookie } });
  const accountBody = await loggedInAccount.json();
  assert.equal(accountBody.user.id, 'player1');
  assert.match(accountBody.csrf, /^[0-9a-f]{64}$/);

  const getLogout = await fetch(`${base}/logout`, { headers: { Cookie: loggedInCookie }, redirect: 'manual' });
  assert.equal(getLogout.status, 302);
  assert.equal(getLogout.headers.get('location'), '/');
  assert.equal(getLogout.headers.get('set-cookie'), null);
  const afterGetLogout = await fetch(`${base}/account`, { headers: { Cookie: loggedInCookie } });
  assert.equal((await afterGetLogout.json()).user.id, 'player1');

  const logoutOk = await fetch(`${base}/logout`, {
    method: 'POST',
    headers: { Cookie: loggedInCookie, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf: accountBody.csrf }),
    redirect: 'manual'
  });
  assert.equal(logoutOk.status, 200);
  assert.deepEqual(await logoutOk.json(), { destroyed: true });
});

test('un POST que renderiza una vista recibe res.locals.csrfToken no vacío', async (t) => {
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.use(express.urlencoded({ extended: false }));
  app.use(session({ secret: 'prueba-local-sin-datos-reales', resave: false, saveUninitialized: false }));
  app.use((req, res, next) => {
    res.locals.t = translator('en');
    res.locals.session = req.session;
    res.locals.language = 'en';
    res.locals.appName = 'MuLinux';
    res.locals.siteSettings = { theme: 'classic' };
    res.locals.siteInfo = { title: '', items: [] };
    res.locals.playEnabled = false;
    res.locals.turnstileSiteKey = '';
    res.locals.year = 2026;
    res.locals.timeZone = '';
    res.locals.assetsVersion = 'test';
    res.locals.currentQuery = {};
    res.locals.next = '';
    next();
  });
  app.use(middleware());
  app.get('/login', (req, res) => res.json({ csrf: res.locals.csrfToken }));
  app.post('/register', (req, res) => {
    res.render('login_code', {
      error: 'Credenciales invalidas.',
      page: 'login',
      pageTitle: 'MuLinux - Ingresar'
    });
  });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const first = await fetch(`${base}/login`);
  const cookie = first.headers.get('set-cookie').split(';')[0];
  const { csrf: token } = await first.json();
  const rendered = await fetch(`${base}/register`, {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf: token }),
    redirect: 'manual'
  });
  assert.equal(rendered.status, 200);
  const html = await rendered.text();
  assert.match(html, new RegExp(`name="csrf" value="${token}"`));
  assert.match(html, /action="\/login\/code"/);
  assert.doesNotMatch(html, /name="csrf" value=""/);
});
