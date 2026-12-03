const test = require('node:test'), assert = require('node:assert/strict'), load = require('./helpers');
const P = load('core.js', 'panel.js');

function assertThreeRows(html, colorCount) {
  const title = html.indexOf('ind-title-row');
  const params = html.indexOf('ind-params-row');
  const colors = html.indexOf('ind-colors-row');
  assert.ok(title >= 0 && params > title && colors > params, html);
  assert.equal((html.match(/type="color"/g) || []).length, colorCount, html);
}

test('paneRow: سطر اندیکاتور، بعد مشخصه‌ها، بعد رنگ هر خط', () => {
  P.$("S = sanitizeSettings({ rsisma: { on: true, period: 14, sma: 9, hi: 70, lo: 40 } })");
  const html = P.paneRow('rsisma', 'RSI + SMA', P.fld('rsisma', 'period', 'دوره RSI') + P.fld('rsisma', 'sma', 'دوره SMA'));
  assertThreeRows(html, 2);
  assert.match(html, />RSI</);
  assert.match(html, />SMA</);
});

test('overlayRow: Bollinger سه رنگ جدا برای Mid و Up و Low دارد', () => {
  P.$("S = sanitizeSettings({ overlays: [{ type: 'bb', on: true, period: 20, mult: 2, color: '#fff3b0' }] })");
  const html = P.$('overlayRow(S.overlays[0])');
  assertThreeRows(html, 3);
  assert.match(html, />Mid</);
  assert.match(html, />Up</);
  assert.match(html, />Low</);
});
