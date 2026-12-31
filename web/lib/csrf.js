'use strict';

const crypto = require('crypto');

const SESSION_KEY = 'settingsCsrf';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const PORTAL_PATHS = new Set([
  '/login',
  '/login/code',
  '/register',
  '/recover',
  '/recover/protection',
  '/recover/protection/code',
  '/logout',
  '/account'
]);
// Public pages that render a form while the visitor is still anonymous.
// Logged-in pages get a token too because the shared header renders the
// logout form on every page.
const PORTAL_FORM_PAGES = new Set([
  '/',
  '/login',
  '/login/code',
  '/register',
  '/recover',
  '/recover/protection',
  '/recover/protection/code'
]);

function newToken() {
  return crypto.randomBytes(32).toString('hex');
}

function csrf(req) {
  if (!req.session) throw new Error('session middleware is required for CSRF tokens');
  if (!req.session[SESSION_KEY]) req.session[SESSION_KEY] = newToken();
  return req.session[SESSION_KEY];
}

function valid(req, supplied) {
  const expected = req.session && req.session[SESSION_KEY];
  if (typeof expected !== 'string' || typeof supplied !== 'string' || !expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function suppliedToken(req) {
  const header = req.get ? req.get('x-csrf-token') : '';
  if (typeof header === 'string' && header) return header;
  return req.body && typeof req.body.csrf === 'string' ? req.body.csrf : '';
}

function normalizedPath(req) {
  const raw = String(req.path || '').toLowerCase();
  if (raw.length > 1) return raw.replace(/\/+$/, '') || '/';
  return raw || '/';
}

function isAdminPath(req) {
  const pathname = normalizedPath(req);
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

function isPortalPath(req) {
  const pathname = normalizedPath(req);
  return PORTAL_PATHS.has(pathname) || pathname.startsWith('/account/');
}

function isPortalFormPage(req) {
  return PORTAL_FORM_PAGES.has(normalizedPath(req));
}

function shouldIssueToken(req) {
  if (isAdminPath(req)) return true;
  // GET /logout redirects without touching the session; do not create a token.
  if (normalizedPath(req) === '/logout') return false;
  if (req.session && req.session.user) return true;
  return SAFE_METHODS.has(req.method) && isPortalFormPage(req);
}

function middleware() {
  return function portalCsrf(req, res, next) {
    if (SAFE_METHODS.has(req.method)) {
      if (shouldIssueToken(req)) res.locals.csrfToken = csrf(req);
      return next();
    }
    if (!isAdminPath(req) && !isPortalPath(req)) return next();
    if (!valid(req, suppliedToken(req))) {
      const message = 'CSRF token inválido. Recargá la página e intentá de nuevo.';
      const text = res.locals.t ? res.locals.t(message) : message;
      const pathname = normalizedPath(req);
      if (pathname.startsWith('/admin/server-editor/api/') || (req.is && req.is('application/json'))) {
        return res.status(403).json({ error: text });
      }
      return res.status(403).type('text/plain').send(text);
    }
    res.locals.csrfToken = req.session[SESSION_KEY];
    return next();
  };
}

module.exports = {
  SESSION_KEY,
  newToken,
  csrf,
  valid,
  suppliedToken,
  isAdminPath,
  isPortalPath,
  isPortalFormPage,
  middleware
};
