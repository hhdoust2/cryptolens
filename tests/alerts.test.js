const test = require('node:test'), assert = require('node:assert/strict');
const load = require('./helpers');
const X = load('core.js', 'indicators.js', 'alerts.js');
const candles = n => Array.from({ length: n }, (_, i) => ({
  time: 1700000000 + i * 3600, open: 100 + i, high: 101 + i, low: 99 + i, close: 100 + i, volume: 1000,
}));

test('sanitizeAlerts: نوع و نماد نامعتبر پاک می‌شود و پیش‌فرض‌ها سالم می‌مانند', () => {
  const out = X.sanitizeAlerts([
    { id: 'al1', symbol: 'btcusdt', kind: 'priceAbove', level: '59000', interval: '1h' },
    { id: 'bad', symbol: 'BAD!', kind: 'nope', level: 'x' },
    null,
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].symbol, 'BTCUSDT');
  assert.equal(out[0].kind, 'priceAbove');
  assert.equal(out[0].level, 59000);
  assert.equal(out[0].armed, true);
});

test('evaluateAll: شرطی که از قبل برقرار است یک بار شلیک می‌کند و بعد از برطرف‌شدن دوباره مسلح می‌شود', () => {
  const rules = X.sanitizeAlerts([{ id: 'al1', symbol: 'BTCUSDT', kind: 'priceAbove', level: 50, interval: '1h' }]);
  const up = candles(30);
  assert.equal(X.evaluateAll(rules, { 'BTCUSDT|1h': up }).length, 1);
  assert.equal(X.evaluateAll(rules, { 'BTCUSDT|1h': up }).length, 0);
  const down = candles(30).map(c => ({ ...c, close: 10, open: 10, high: 11, low: 9 }));
  assert.equal(X.evaluateAll(rules, { 'BTCUSDT|1h': down }).length, 0);
  assert.equal(rules[0].armed, true);
  assert.equal(X.evaluateAll(rules, { 'BTCUSDT|1h': up }).length, 1);
});

test('evaluateRule: تقاطع SMA و RSI بالای سطح', () => {
  const c = candles(60);
  const smaUp = X.evaluateRule({ kind: 'smaCrossUp', period: 20 }, c);
  assert.equal(smaUp.hit, true);
  const rsi = X.evaluateRule({ kind: 'rsiAbove', level: 70 }, c);
  assert.equal(typeof rsi.hit, 'boolean');
  assert.equal(rsi.detail.startsWith('RSI'), true);
});

test('هشدار دونچین: شکست سقف کانال قبلی و ردشدن از خط وسط', () => {
  // ۲۵ کندل آرام با سقف ۱۰۱، بعد کندل آخر با بسته‌شدن ۱۱۰ (شکست سقف دونچین ۲۰)
  const base = Array.from({ length: 25 }, (_, i) => ({ time: 1700000000 + i * 3600, open: 100, high: 101, low: 99, close: 100, volume: 1000 }));
  const breakUp = base.concat([{ time: 1700000000 + 25 * 3600, open: 100, high: 111, low: 100, close: 110, volume: 1000 }]);
  const up = X.evaluateRule({ kind: 'dcUpperUp', period: 20 }, breakUp);
  assert.equal(up.hit, true);
  assert.equal(up.detail.startsWith('سقف دونچین'), true);
  // بدون شکست: بسته‌شدن داخل کانال قبلی است
  assert.equal(X.evaluateRule({ kind: 'dcUpperUp', period: 20 }, base).hit, false);
  // شکست کف
  const breakDn = base.concat([{ time: 1700000000 + 25 * 3600, open: 100, high: 100, low: 89, close: 90, volume: 1000 }]);
  assert.equal(X.evaluateRule({ kind: 'dcLowerDown', period: 20 }, breakDn).hit, true);
  // خط وسط کانال آرام = ۱۰۰؛ بسته‌شدن ۱۱۰ بالای آن است
  assert.equal(X.evaluateRule({ kind: 'dcMidUp', period: 20 }, breakUp).hit, true);
  assert.equal(X.evaluateRule({ kind: 'dcMidDown', period: 20 }, breakUp).hit, false);
  // نوع هشدار در فهرست هست و دوره‌ی پیش‌فرض ۲۰ می‌گیرد
  const r = X.sanitizeAlerts([{ symbol: 'BTCUSDT', kind: 'dcUpperUp', interval: '4h' }])[0];
  assert.equal(r.kind, 'dcUpperUp'); assert.equal(r.period, 20);
});
