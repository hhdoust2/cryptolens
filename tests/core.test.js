const test = require('node:test'), assert = require('node:assert/strict'), load = require('./helpers');
const X = load('core.js');

test('fmtCrossTime: برچسب کراس‌هیر مثل TradingView', () => {
  X.$("currentIv = '1h'");
  assert.equal(X.fmtCrossTime(Date.UTC(2023, 10, 3, 12, 0) / 1000), "Fri 03 Nov '23  12:00");
  X.$("currentIv = '1d'");
  assert.equal(X.fmtCrossTime(Date.UTC(2023, 10, 3, 12, 0) / 1000), "Fri 03 Nov '23");
});
test('updateTimeShift: محلی = اختلاف ساعت دستگاه، UTC = صفر', () => {
  const t = Date.UTC(2026, 10, 3, 12) / 1000;
  X.$("S.tz = 'local'"); X.updateTimeShift([{ time: t }]);
  assert.equal(X.$('TIME_SHIFT'), -new Date(t * 1000).getTimezoneOffset() * 60);
  X.$("S.tz = 'utc'"); X.updateTimeShift([{ time: t }]); assert.equal(X.$('TIME_SHIFT'), 0);
  assert.equal(X.dt(100), 100);
});
test('withLevels: خطوط سطح همیشه داخل محدوده‌ی دید قرار می‌گیرند', () => {
  const p = X.withLevels({ color: 'x' }, () => [40, 70]).autoscaleInfoProvider;
  const r = p(() => ({ priceRange: { minValue: 45, maxValue: 55 }, margins: { above: 1, below: 2 } }));
  assert.equal(r.priceRange.minValue, 40); assert.equal(r.priceRange.maxValue, 70); assert.equal(r.margins.below, 2);
  const r2 = p(() => ({ priceRange: { minValue: 10, maxValue: 90 } })); assert.equal(r2.priceRange.minValue, 10); assert.equal(r2.priceRange.maxValue, 90);
  const r3 = p(() => null); assert.equal(r3.priceRange.minValue, 40); assert.equal(r3.priceRange.maxValue, 70);
  assert.equal(X.withLevels({}, () => []).autoscaleInfoProvider(() => null), null);
});
test('sanitizeSettings: ساعت نمایش و سطح‌های RSI+SMA', () => {
  const d = X.sanitizeSettings({});
  assert.equal(d.tz, 'local'); assert.equal(d.rsisma.hi, 70); assert.equal(d.rsisma.lo, 40);
  assert.equal(X.sanitizeSettings({ tz: 'utc' }).tz, 'utc'); assert.equal(X.sanitizeSettings({ tz: 'mars' }).tz, 'local');
  const o = X.sanitizeSettings({ rsisma: { hi: 60, lo: 30 } }); assert.equal(o.rsisma.hi, 60); assert.equal(o.rsisma.lo, 30);
  const bad = X.sanitizeSettings({ rsisma: { hi: 30, lo: 60 } }); assert.equal(bad.rsisma.lo, 40); assert.equal(bad.rsisma.hi, 70);
});

test('تایم‌فریم‌ها: 15m و 30m معتبرند و مقدار نامعتبر رد میشود', () => {
  for (const iv of ['15m', '30m', '1h', '4h', '1d', '1w']) assert.equal(X.sanitizeSettings({ iv }).iv, iv);
  assert.equal(X.sanitizeSettings({ iv: '5m' }).iv, '4h');
  const D = load('core.js', 'drawings.js'); assert.equal(D.$('IV_SEC["15m"]'), 900); assert.equal(D.$('IV_SEC["30m"]'), 1800);
});

test('sanitizeSettings: فاصله‌ی بروزرسانی خودکار', () => {
  assert.equal(X.sanitizeSettings({}).refresh, 60);
  for (const v of [0, 15, 30, 60, 300]) assert.equal(X.sanitizeSettings({ refresh: v }).refresh, v);
  assert.equal(X.sanitizeSettings({ refresh: '30' }).refresh, 30);
  assert.equal(X.sanitizeSettings({ refresh: 7 }).refresh, 60);
});

test('sanitizeSettings: CCI، Williams %R و ترتیب پنل‌ها', () => {
  const d = X.sanitizeSettings({}); assert.equal(d.cci.period, 20); assert.equal(d.wpr.period, 14); assert.equal(d.cci.on, false);
  const o = X.sanitizeSettings({ cci: { on: true, period: 1 }, wpr: { on: true, period: 99999 } });
  assert.equal(o.cci.period, 2); assert.equal(o.wpr.period, 300); assert.equal(o.cci.on, true);
  const p = X.sanitizeSettings({ paneOrder: ['macd', 'rsi', 'macd', '<x>', 5, 'cs_abc123'] });
  assert.deepEqual(Array.from(p.paneOrder), ['macd', 'rsi', 'cs_abc123']);
  assert.deepEqual(Array.from(X.sanitizeSettings({ paneOrder: 'x' }).paneOrder), []);
});

test('sanitizeSettings: Momentum، MFI و Alligator', () => {
  const d = X.sanitizeSettings({}); assert.equal(d.mom.period, 10); assert.equal(d.mfi.period, 14);
  const o = X.sanitizeSettings({ mom: { on: true, period: 0 }, mfi: { on: true, period: 9999 } });
  assert.equal(o.mom.period, 1); assert.equal(o.mfi.period, 300); assert.equal(o.mom.on, true);
  const al = X.sanitizeSettings({ overlays: [{ type: 'alligator', jaw: 21, teeth: 1, lips: 'x' }] }).overlays[0];
  assert.equal(al.type, 'alligator'); assert.equal(al.jaw, 21); assert.equal(al.teeth, 2); assert.equal(al.lips, 5);
});

test('sanitizeSettings: نوع کندل و کلید لنگر OBV برای همه‌ی تایم‌فریم‌ها و HA', () => {
  assert.equal(X.sanitizeSettings({}).chartType, 'candles'); assert.equal(X.sanitizeSettings({ chartType: 'ha' }).chartType, 'ha'); assert.equal(X.sanitizeSettings({ chartType: 'renko' }).chartType, 'candles');
  const a = { t: 1, v: 2 }, o = X.sanitizeSettings({ obv: { anchors: { 'BTCUSDT|15m': a, 'ETHUSDT|4h|ha': a, 'BTCUSDT|30m|ha': a, 'BTCUSDT|5m': a, 'BTCUSDT|4h|x': a } } });
  assert.deepEqual(Array.from(Object.keys(o.obv.anchors)).sort(), ['BTCUSDT|15m', 'BTCUSDT|30m|ha', 'ETHUSDT|4h|ha']);
});

test('sanitizeSettings: رنگ جداگانه هر خط اندیکاتور با پیش‌فرض و مهاجرت از تنظیمات قدیمی', () => {
  const d = X.sanitizeSettings({});
  assert.deepEqual(Array.from(d.rsisma.lineColors), ['#ffc107', '#3b82f6']);
  assert.deepEqual(Array.from(d.macd.lineColors), ['#2962ff', '#ff6d00', '#26a69a', '#ef5350']);
  assert.deepEqual(Array.from(d.adx.lineColors), ['#f59e0b', '#26a69a', '#ef5350']);
  const o = X.sanitizeSettings({
    rsisma: { lineColors: ['#111111', 'bad', '#222222'] },
    overlays: [
      { type: 'bb', color: '#fff3b0' },
      { type: 'alligator', color: '#123456' },
      { type: 'ema', color: '#654321', lineColors: ['#abcdef'] },
    ],
    volume: { on: true, lineColors: ['#00ff00', 'nope'] },
  });
  assert.deepEqual(Array.from(o.rsisma.lineColors), ['#111111', '#3b82f6']);
  assert.deepEqual(Array.from(o.overlays[0].lineColors), ['#fff3b0', '#fff3b0', '#fff3b0']);
  assert.deepEqual(Array.from(o.overlays[1].lineColors), ['#2962ff', '#ef5350', '#26a69a']);
  assert.deepEqual(Array.from(o.overlays[2].lineColors), ['#abcdef']);
  assert.equal(o.overlays[2].color, '#abcdef');
  assert.deepEqual(Array.from(o.volume.lineColors), ['#00ff00', '#ef5350']);
});

test('sanitizeSettings: قفل چارت و قفل اندیکاتورها جدا و مهاجرت از lockAll قدیمی', () => {
  const d = X.sanitizeSettings({});
  assert.equal(d.lockChart, false); assert.equal(d.lockIndicators, false);
  const old = X.sanitizeSettings({ lockAll: true });
  assert.equal(old.lockChart, true); assert.equal(old.lockIndicators, true);
  const separate = X.sanitizeSettings({ lockAll: true, lockChart: true, lockIndicators: false });
  assert.equal(separate.lockChart, true); assert.equal(separate.lockIndicators, false);
  const separate2 = X.sanitizeSettings({ lockChart: false, lockIndicators: true });
  assert.equal(separate2.lockChart, false); assert.equal(separate2.lockIndicators, true);
});

test('sanitizeSettings: دونچین، رنگ سطح‌های فیبوناچی و تنظیم‌های نمایشی تازه', () => {
  const d = X.sanitizeSettings({});
  assert.equal(d.showCountdown, true); assert.equal(d.showHighLow, true); assert.equal(d.haRealPrice, true);
  assert.equal(d.fibColors.length, d.fibLevels.length);
  assert.equal(d.fibColors[1], '#ef5350');
  const o = X.sanitizeSettings({ showCountdown: false, haRealPrice: false, fibLevels: [0, 0.5, 1], fibColors: ['#112233', 'bad'] });
  assert.equal(o.showCountdown, false); assert.equal(o.haRealPrice, false); assert.equal(o.showHighLow, true);
  assert.deepEqual(Array.from(o.fibColors), ['#112233', '#ef5350', '#f59e0b']);   // رنگ نامعتبر و سطح تازه: پیش‌فرض
  const dc = X.sanitizeSettings({ overlays: [{ type: 'dc', period: 30, lineColors: ['#111111', '#222222'] }] }).overlays[0];
  assert.equal(dc.type, 'dc'); assert.equal(dc.period, 30);
  assert.deepEqual(Array.from(dc.lineColors), ['#111111', '#222222', '#9ca3af']);   // Basis پیش‌فرض می‌ماند
  assert.equal(X.sanitizeSettings({ showHighLow: 'x' }).showHighLow, true);        // مقدار غیربولین: پیش‌فرض
});
