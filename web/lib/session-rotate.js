'use strict';

const { SESSION_KEY, newToken } = require('./csrf');

// Ephemeral state that must not survive a privilege or session transition.
// Callers can pass fresh state through options.session after the cleanup;
// that new state is applied afterwards and is not removed.
const EPHEMERAL_KEYS = ['pendingLogin', 'pendingUnlock', 'totpSetup', 'backupCodes'];

function rotateSession(req, res, options = {}) {
  return new Promise((resolve, reject) => {
    if (!req || !req.session || typeof req.session.regenerate !== 'function') {
      reject(new Error('session middleware is required for session rotation'));
      return;
    }
    const previousLanguage = req.session.language;
    const language = options.language !== undefined ? options.language : previousLanguage;
    const user = options.user;
    const extra = options.session && typeof options.session === 'object' ? options.session : {};

    req.session.regenerate((regenerateErr) => {
      if (regenerateErr) {
        reject(regenerateErr);
        return;
      }
      // regenerate() creates a fresh session; delete transient fields
      // defensively before applying the new state provided by the caller.
      for (const key of EPHEMERAL_KEYS) delete req.session[key];
      if (typeof language === 'string' && language) req.session.language = language;
      if (user !== undefined) req.session.user = user;
      for (const [key, value] of Object.entries(extra)) {
        if (key === 'user' || key === 'language' || key === SESSION_KEY || value === undefined) continue;
        req.session[key] = value;
      }
      const token = newToken();
      req.session[SESSION_KEY] = token;
      if (res && res.locals) {
        res.locals.csrfToken = token;
        res.locals.session = req.session;
      }
      req.session.save((saveErr) => {
        if (saveErr) {
          reject(saveErr);
          return;
        }
        resolve({ csrfToken: token, sessionID: req.sessionID });
      });
    });
  });
}

function destroySession(req, res, cookieName) {
  return new Promise((resolve, reject) => {
    if (!req || !req.session || typeof req.session.destroy !== 'function') {
      reject(new Error('session middleware is required to destroy the session'));
      return;
    }
    req.session.destroy((error) => {
      if (error) {
        reject(error);
        return;
      }
      if (cookieName && res && typeof res.clearCookie === 'function') {
        res.clearCookie(cookieName, { path: '/' });
      }
      resolve();
    });
  });
}

module.exports = { rotateSession, destroySession, EPHEMERAL_KEYS };
