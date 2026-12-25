const test = require('node:test'), assert = require('node:assert/strict'), load = require('./helpers');
const X = load('core.js', 'indicators.js', 'scripts.js');
const cds = (opens, extra = {}) => opens.map((o, i) => ({ time: 1000 + i * 14400, open: o, high: o + 1, low: o - 1, close: o, volume: 1, ...extra }));
const sig = (n, idx) => Array.from({ length: n }, (_, i) => idx.includes(i));

test('بک‌تست: ورود در open کندل بعد از سیگنال، خروج با سیگنال', () => {
  const c = cds([100, 100, 110, 120, 132, 132]);
  const r = X.backtest({ sig: { longEntry: sig(6, [1]), longExit: sig(6, [3]) }, sl: 0, tp: 0, fee: 0 }, c);
  assert.equal(r.trades.length, 1);
  assert.ok(Math.abs(r.stats.totalRet - 20) < 1e-9);   // 110 → 132
  assert.equal(r.trades[0].entryIdx, 2); assert.equal(r.trades[0].exitIdx, 4);
});
test('بک‌تست: حد ضرر + کارمزد', () => {
  const c = cds([100, 100, 110, 108, 100, 100]); c[3].low = 100;
  const r = X.backtest({ sig: { longEntry: sig(6, [1]) }, sl: 5, tp: 0, fee: 0.1 }, c);
  assert.equal(r.trades[0].reason, 'SL');
  assert.ok(Math.abs(r.trades[0].ret - (-5 - 0.2)) < 1e-9);   // ‎−۵٪ و ۲ بار کارمزد ۰٫۱٪
});
test('بک‌تست: معامله‌ی باز آخر دوره بسته (باز) علامت می‌خورد و با سود ترکیبی سازگار است', () => {
  const c = cds([100, 100, 105, 110, 115, 120]);
  const r = X.backtest({ sig: { longEntry: sig(6, [0]) }, sl: 0, tp: 0, fee: 0 }, c);
  assert.equal(r.trades[0].open, true);
  const prod = r.trades.reduce((a, t) => a * (1 + t.ret / 100), 1);
  assert.ok(Math.abs((prod - 1) * 100 - r.stats.totalRet) < 1e-9);
});
test('runScript: plot، input و پارامتر ذخیره‌شده', () => {
  const c = cds([1, 2, 3, 4, 5]);
  const sc = { name: 't', code: "indicator('x'); const n = input('n', 2); plot(ta.sma(close, n), 'S', '#ffffff');", params: { n: 3 } };
  const r = X.runScript(sc, c);
  assert.equal(r.error, null); assert.equal(r.plots.length, 1);
  assert.deepEqual(Array.from(r.plots[0].values), [null, null, 2, 3, 4]);
  assert.equal(r.inputs[0].name, 'n');
});
test('runScript: دسترسی به document/fetch بسته است و خطا درست گزارش میشود', () => {
  const c = cds([1, 2, 3]);
  assert.ok(X.runScript({ name: 'e', code: 'document.title = "x"', params: {} }, c).error);
  assert.ok(X.runScript({ name: 'e', code: 'fetch("/x")', params: {} }, c).error);
  assert.ok(X.runScript({ name: 'e', code: 'const x = ;', params: {} }, c).error);
  assert.ok(X.runScript({ name: 'e', code: "plot([1,2], 'bad')", params: {} }, c).error);   // طول آرایه اشتباه
});
test('sanitizeSettings: ورودی مخرب پاک‌سازی میشود و اسکریپت‌های واردشده غیرفعال‌اند', () => {
  const bad = X.sanitizeSettings({ symbol: '<img>', iv: '9x', overlays: [{ type: 'evil' }, { type: 'ema', period: -5, color: 'red;x' }], rsi: { os: 90, ob: 10 } });
  assert.equal(bad.symbol, 'BTCUSDT'); assert.equal(bad.iv, '4h'); assert.equal(bad.overlays.length, 1);
  assert.equal(bad.overlays[0].period, 1); assert.match(bad.overlays[0].color, /^#[0-9a-f]{6}$/i);
  assert.ok(bad.rsi.os < bad.rsi.ob);
  const imp = X.sanitizeSettings({ customIndicators: [{ id: 'csabc123', name: 'a', code: 'plot(close)', on: true }] }, true);
  assert.equal(imp.customIndicators[0].on, false);
  assert.equal(X.sanitizeSettings({ iv: '1w' }).iv, '1w');
});

test('sanitizeSettings: لنگر OBV و RSI+SMA', () => {
  const o = X.sanitizeSettings({ obv: { on: true, anchors: { 'BTCUSDT|4h': { t: 5, v: 7 }, 'bad key': { t: 1, v: 1 }, 'ETHUSDT|9x': { t: 1, v: 1 }, 'SOLUSDT|1w': { t: 'x', v: 1 } } }, rsisma: { on: true, period: 1, sma: 9 } });
  assert.deepEqual(Object.keys(o.obv.anchors), ['BTCUSDT|4h']);
  assert.equal(o.obv.anchors['BTCUSDT|4h'].v, 7);
  assert.equal(o.rsisma.on, true); assert.equal(o.rsisma.period, 2);   // کمینه‌ی دوره
});

test('بک‌تست closeExec: ورود/خروج روی همان کندل سیگنال با قیمت کلوزش', () => {
  const c = cds([100, 100, 110, 120, 132, 132]);
  const r = X.backtest({ sig: { longEntry: sig(6, [1]), longExit: sig(6, [3]) }, sl: 0, tp: 0, fee: 0 }, c, { closeExec: true });
  assert.equal(r.trades.length, 1);
  assert.equal(r.trades[0].entryIdx, 1); assert.equal(r.trades[0].exitIdx, 3);
  assert.equal(r.trades[0].entry, 100); assert.equal(r.trades[0].exit, 120);
  assert.ok(Math.abs(r.stats.totalRet - 20) < 1e-9);
  assert.equal(r.markers[0].time, c[1].time);   // نشان ورود روی کندل سیگنال
});
test('بک‌تست closeExec: برگشت مستقیم (خروج و ورود مخالف در یک کلوز) و حد ضرر همان کندل ورود فعال نیست', () => {
  const c = cds([100, 100, 110, 120, 132, 132]); c[1].low = 90;
  const r = X.backtest({ sig: { longEntry: sig(6, [1]), shortEntry: sig(6, [3]), shortExit: sig(6, [4]) }, sl: 5, tp: 0, fee: 0 }, c, { closeExec: true });
  assert.equal(r.trades.length, 2);
  assert.equal(r.trades[0].exitIdx, 3); assert.equal(r.trades[0].reason, 'signal');
  assert.equal(r.trades[1].dir, -1); assert.equal(r.trades[1].entryIdx, 3); assert.equal(r.trades[1].entry, 120);
});
test('استراتژی Close vs BB Mid و RSI x RSI-MA با closeExec روی کندل کراس ثبت می‌شوند', () => {
  // قیمت نزولی بعد صعودی تا کراس کلوز با باند میانی و کراس RSI با میانگینش رخ دهد
  const closes = [];
  for (let i = 0; i < 40; i++) closes.push(100 - i * 0.5);
  for (let i = 0; i < 40; i++) closes.push(80.5 + i * 0.8);
  const c = closes.map((v, i) => ({ time: 1000 + i * 14400, open: i ? closes[i - 1] : v, high: Math.max(v, i ? closes[i - 1] : v) + 0.1, low: Math.min(v, i ? closes[i - 1] : v) - 0.1, close: v, volume: 1 }));
  const bb = X.runScript({ name: 'bb', params: {}, code: "strategy('Close vs BB Mid', { fee: 0 }); const b = ta.bb(close, 20, 2); longEntry(ta.crossover(close, b.mid)); longExit(ta.crossunder(close, b.mid));" }, c);
  assert.equal(bb.error, null);
  const crossIdx = bb.sig.longEntry.findIndex(Boolean);
  assert.ok(crossIdx > 0);
  const btNew = X.backtest(bb, c, { closeExec: true });
  assert.equal(btNew.trades[0].entryIdx, crossIdx);
  assert.equal(btNew.trades[0].entry, c[crossIdx].close);
  const btOld = X.backtest(bb, c);
  assert.equal(btOld.trades[0].entryIdx, crossIdx + 1);
  assert.equal(btOld.trades[0].entry, c[crossIdx + 1].open);
  const rsi = X.runScript({ name: 'rsi', params: {}, code: "strategy('RSI x RSI-MA', { fee: 0 }); const r = ta.rsi(close, 14); const m = ta.sma(r, 9); longEntry(ta.crossover(r, m)); longExit(ta.crossunder(r, m));" }, c);
  assert.equal(rsi.error, null);
  const rCross = rsi.sig.longEntry.findIndex(Boolean);
  assert.ok(rCross > 0);
  const btRsi = X.backtest(rsi, c, { closeExec: true });
  assert.equal(btRsi.trades[0].entryIdx, rCross);
  assert.equal(btRsi.trades[0].entry, c[rCross].close);
});
test('sanitizeSettings: btCloseExec پیش‌فرض خاموش و فقط boolean قبول است', () => {
  assert.equal(X.sanitizeSettings({}).btCloseExec, false);
  assert.equal(X.sanitizeSettings({ btCloseExec: true }).btCloseExec, true);
  assert.equal(X.sanitizeSettings({ btCloseExec: 'yes' }).btCloseExec, false);
});
