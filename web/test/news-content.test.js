const test = require('node:test');
const assert = require('node:assert/strict');
const { stripHtml, sanitizeNewsBody, newsBodyForDisplay } = require('../lib/news-content');

test('las noticias sin HTML quitan etiquetas y conservan saltos de línea', () => {
  assert.equal(sanitizeNewsBody('<b>hola</b>\nmundo', false), 'hola<br>mundo');
  assert.equal(stripHtml('<b>hola</b>'), 'hola');
});

test('las noticias HTML convierten los estilos permitidos a clases y quitan style/onerror', () => {
  const html = sanitizeNewsBody(
    '<p style="text-align:center;color:red">Hola</p>'
    + '<img src="https://example.com/a.png" style="display:inline-block;margin:0 auto;width:300px;height:200px;max-width:100%" onerror="alert(1)">',
    true
  );
  assert.match(html, /<p class="center">Hola<\/p>/);
  assert.match(html, /<img src="https:\/\/example\.com\/a\.png" width="300" height="200" class="img-center img-inline" \/>/);
  assert.doesNotMatch(html, /style=|onerror|color:red/i);
});

test('las noticias viejas con style se normalizan al mostrarlas sin duplicar clases', () => {
  const out = newsBodyForDisplay({
    body_is_html: 1,
    body: '<p class="center" style="text-align:center">A</p><img src="https://example.com/x.png" style="margin:0 auto">'
  });
  assert.equal(out, '<p class="center">A</p><img src="https://example.com/x.png" class="img-center" />');
  assert.equal(newsBodyForDisplay({ body_is_html: 0, body: 'uno\ndos' }), 'uno\ndos');
});

test('las noticias HTML conservan anchos porcentuales con clases seguras', () => {
  const html = sanitizeNewsBody(
    '<img src="https://example.com/a.png" class="custom" style="width:50%;max-width:75%">'
    + '<img src="https://example.com/b.png" style="width:250%;max-width:0%">',
    true
  );
  assert.match(html, /<img src="https:\/\/example\.com\/a\.png" class="custom img-w-50 img-max-w-75" \/>/);
  assert.match(html, /<img src="https:\/\/example\.com\/b\.png" \/>/);
  assert.doesNotMatch(html, /style=|img-w-250|img-max-w-0/i);
});

test('las noticias HTML solo permiten iframes de YouTube/Vimeo', () => {
  const html = sanitizeNewsBody(
    '<script>alert(1)</script><iframe src="https://www.youtube.com/embed/x"></iframe><iframe src="https://evil.example/x"></iframe>',
    true
  );
  assert.doesNotMatch(html, /script|alert|evil\.example/);
  assert.match(html, /<iframe src="https:\/\/www\.youtube\.com\/embed\/x"><\/iframe>/);
});
