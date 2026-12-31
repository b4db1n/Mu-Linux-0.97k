'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const VIEWS = path.join(__dirname, '..', 'views');
const TOKEN = '0123456789abcdef'.repeat(4);

function ejsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...ejsFiles(full));
    else if (entry.name.endsWith('.ejs')) out.push(full);
  }
  return out;
}

// Encuentra el '>' que cierra una etiqueta sin confundirse con los %> de EJS
// ni con etiquetas EJS dentro de atributos (data-confirm="<%= t(...) %>").
function openingTagEnd(html, start) {
  let i = start + 1;
  while (i < html.length) {
    if (html.startsWith('<%', i)) {
      const end = html.indexOf('%>', i + 2);
      if (end === -1) return -1;
      i = end + 2;
      continue;
    }
    if (html[i] === '>') return i;
    i += 1;
  }
  return -1;
}

function postForms(html) {
  const forms = [];
  const lower = html.toLowerCase();
  let pos = 0;
  while ((pos = lower.indexOf('<form', pos)) !== -1) {
    const tagEnd = openingTagEnd(html, pos);
    if (tagEnd === -1) break;
    const close = lower.indexOf('</form>', tagEnd + 1);
    if (close === -1) break;
    const tag = html.slice(pos, tagEnd + 1);
    if (/method\s*=\s*["']?post/i.test(tag)) forms.push({ tag, html: html.slice(pos, close + 7) });
    pos = close + 7;
  }
  return forms;
}

function csrfInput(form) {
  const lower = form.html.toLowerCase();
  let pos = 0;
  while ((pos = lower.indexOf('<input', pos)) !== -1) {
    const end = openingTagEnd(form.html, pos);
    if (end === -1) return null;
    const tag = form.html.slice(pos, end + 1);
    if (/\bname\s*=\s*["']csrf["']/i.test(tag)) {
      const value = tag.match(/\bvalue\s*=\s*"([^"]*)"/i) || tag.match(/\bvalue\s*=\s*'([^']*)'/i);
      return value ? value[1] : '';
    }
    pos = end + 1;
  }
  return null;
}

function baseLocals(overrides = {}) {
  return {
    appName: 'MuLinux',
    language: 'en',
    locale: 'en',
    pageTitle: 'MuLinux',
    page: 'login',
    csrfToken: TOKEN,
    t: (text) => text,
    session: {},
    siteSettings: { theme: 'classic', setup_complete: true },
    siteInfo: { title: '', items: [] },
    playEnabled: false,
    turnstileSiteKey: '',
    year: 2026,
    timeZone: '',
    assetsVersion: 'test',
    currentQuery: {},
    next: '',
    isAdminPage: false,
    cssVersion: 'test',
    error: null,
    notice: null,
    ...overrides
  };
}

function render(view, locals) {
  return ejs.renderFile(path.join(VIEWS, view), baseLocals(locals));
}

test('todos los formularios POST de las vistas llevan un input csrf oculto', () => {
  const files = ejsFiles(VIEWS);
  assert.ok(files.length > 0);
  let checked = 0;
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    for (const form of postForms(source)) {
      checked += 1;
      const input = csrfInput(form);
      assert.notEqual(input, null, `${path.relative(VIEWS, file)}: falta name="csrf" en ${form.tag}`);
      assert.match(input, /^<%= (csrfToken|csrf) %>$/, `${path.relative(VIEWS, file)}: csrf debe salir de la sesión`);
    }
  }
  assert.ok(checked >= 20, `se esperaban al menos 20 formularios POST, se revisaron ${checked}`);
});

test('ninguna vista usa un enlace GET para cerrar sesión', () => {
  for (const file of ejsFiles(VIEWS)) {
    const source = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /href\s*=\s*["']\/logout["']/i, path.relative(VIEWS, file));
    for (const form of postForms(source)) {
      if (/action\s*=\s*["']\/logout["']/i.test(form.tag)) {
        assert.equal(csrfInput(form), '<%= csrfToken %>', path.relative(VIEWS, file));
      }
    }
  }
});

test('site_head con sesión inicia muestra logout POST en la barra de escritorio y en el offcanvas móvil', async () => {
  const html = await render('login.ejs', { session: { user: { id: 'player1' } } });

  assert.doesNotMatch(html, /href="\/logout"/);
  const desktop = html.match(/<div class="nav d-none d-lg-flex align-items-center">([\s\S]*?)<\/div>/);
  assert.ok(desktop, 'barra de navegación de escritorio');
  assert.match(desktop[1], /<a class="nav-link text-white" href="\/account">/);
  assert.match(desktop[1], /<form class="logout-form d-inline-flex align-items-center" method="post" action="\/logout">/);
  assert.match(desktop[1], new RegExp(`name="csrf" value="${TOKEN}"`));
  assert.match(desktop[1], /<button type="submit" class="nav-link text-white">/);

  assert.match(html, /<div class="offcanvas offcanvas-start w-100"[^>]*id="offcanvasNavbar"/);
  const logoutForms = postForms(html).filter((form) => /action="\/logout"/.test(form.tag));
  assert.equal(logoutForms.length, 2);
  for (const form of logoutForms) {
    assert.equal(csrfInput(form), TOKEN);
  }
  assert.match(html, /<form class="logout-form m-0" method="post" action="\/logout">/);
  assert.match(html, /<button type="submit" class="btn btn-outline-secondary w-100">/);
});

test('site_head anónimo no muestra logout y mantiene los formularios con csrf', async () => {
  const html = await render('login.ejs', {});
  assert.doesNotMatch(html, /action="\/logout"/);
  assert.doesNotMatch(html, /href="\/logout"/);
  const forms = postForms(html);
  assert.ok(forms.length >= 1);
  for (const form of forms) assert.equal(csrfInput(form), TOKEN);
});

test('las páginas de flujo POST renderizan todos los formularios con el token no vacío', async () => {
  const cases = [
    ['register.ejs', { page: 'register', error: 'La cuenta ya existe.' }, 1],
    ['login_code.ejs', { page: 'login', error: 'Código incorrecto.' }, 1],
    ['recover.ejs', { page: 'login', error: null }, 1],
    ['recover_protection.ejs', { page: 'login', error: null, step: 'start', sentTo: '', hoursLeft: null, waitHours: 72 }, 1],
    ['recover_protection.ejs', { page: 'login', error: 'Código incorrecto o vencido.', step: 'code', sentTo: 'a***@example.com', hoursLeft: null, waitHours: 72 }, 1],
    ['recover_protection.ejs', { page: 'login', error: null, step: 'wait', sentTo: '', hoursLeft: 2, waitHours: 72 }, 0],
    ['security_app.ejs', { page: 'account', error: null, qr: '<svg></svg>', secret: 'ABCD EFGH', securityMode: 1, session: { user: { id: 'player1' } } }, 3],
    ['home.ejs', { page: 'home', news: [], ranking: [], playersOnline: 0, serverTime: '00:00', events: [], session: { user: { id: 'player1' } } }, 3],
    ['home.ejs', { page: 'home', news: [], ranking: [], playersOnline: 0, serverTime: '00:00', events: [] }, 1]
  ];

  for (const [view, locals, expectedForms] of cases) {
    const html = await render(view, locals);
    assert.doesNotMatch(html, /name="csrf" value=""/, `${view}: token vacío`);
    const forms = postForms(html);
    assert.equal(forms.length, expectedForms, `${view}: cantidad de formularios POST`);
    for (const form of forms) {
      assert.equal(csrfInput(form), TOKEN, `${view}: ${form.tag}`);
    }
  }
});

test('account.ejs mantiene csrf en todos sus formularios y en el logout', async () => {
  const html = await render('account.ejs', {
    page: 'account',
    session: { user: { id: 'player1' } },
    account: { memb___id: 'player1', memb_name: 'Player One', mail_addr: 'p@example.com', AccountLevel: 0 },
    notice: null,
    error: null,
    mailEnabled: true,
    verifiedEmail: 'p@example.com',
    pendingEmail: 'p@example.com',
    securityMode: 2,
    removalHoursLeft: 24,
    warehouseLocked: true,
    backupCodes: 5,
    characters: [{
      Name: 'Hero',
      cLevel: 10,
      ClassIcon: '/assets/images/class/0.png',
      ClassName: 'Dark Wizard',
      MapNumber: 0,
      MapName: 'Lorencia',
      Strength: 10,
      Dexterity: 10,
      Vitality: 10,
      Energy: 10,
      LevelUpPoint: 0
    }]
  });

  assert.doesNotMatch(html, /href="\/logout"/);
  assert.doesNotMatch(html, /name="csrf" value=""/);
  const forms = postForms(html);
  assert.equal(forms.length, 14);
  for (const form of forms) {
    assert.equal(csrfInput(form), TOKEN, form.tag);
  }
  const logoutForms = forms.filter((form) => /action="\/logout"/.test(form.tag));
  assert.equal(logoutForms.length, 3);
  assert.match(html, /<form class="d-grid" method="post" action="\/logout">/);
});

test('header clásico de admin usa logout POST con csrf', async () => {
  const html = await render('partials/header.ejs', {
    isAdminPage: true,
    page: 'admin',
    session: { user: { id: 'player1' }, admin: null }
  });
  assert.doesNotMatch(html, /href="\/logout"/);
  const logoutForms = postForms(html).filter((form) => /action="\/logout"/.test(form.tag));
  assert.equal(logoutForms.length, 1);
  assert.equal(csrfInput(logoutForms[0]), TOKEN);
  assert.match(html, /<meta name="csrf-token" content="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef" \/>/);
});
