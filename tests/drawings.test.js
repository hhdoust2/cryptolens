const test = require('node:test'), assert = require('node:assert/strict'), load = require('./helpers');
const D = load('core.js', 'drawings.js');

test('posStats خرید: هدف +۱۰٪، ضرر ۵٪، R:R ‏۲', () => {
  const s = D.posStats(100, 110, 95, true);
  assert.equal(s.tpPct, 10); assert.equal(s.slPct, 5); assert.equal(s.rr, 2);
});
test('posStats فروش: هدف پایین‌تر سود است', () => {
  const s = D.posStats(100, 90, 105, false);
  assert.equal(s.tpPct, 10); assert.equal(s.slPct, 5); assert.equal(s.rr, 2);
});
test('posStats فروش با هدف بالاتر: سود منفی می‌شود', () => {
  const s = D.posStats(100, 110, 95, false);
  assert.equal(s.tpPct, -10); assert.equal(s.slPct, 5); assert.equal(s.rr, 2);
});
test('posStats ورودی نامعتبر: null', () => {
  assert.equal(D.posStats(0, 110, 95, true), null);
  assert.equal(D.posStats(100, 110, 100, true), null);   // حد ضرر برابر ورود
  assert.equal(D.posStats(100, NaN, 95, true), null);
  assert.equal(D.posStats(100, 110, 95, true).rr.toFixed(2), '2.00');
});

test('deoverlapChips: دسته‌ی هم‌پوشان حول مقدار واقعی وسط‌چین می‌شود، نه اینکه همه پایین رانده شوند', () => {
  const out = D.deoverlapChips(
    [{ y: 100, price: 1, color: '#fff' }, { y: 105, price: 2, color: '#fff' }, { y: 110, price: 3, color: '#fff' }], 500);
  assert.deepEqual(out.map(c => c.y), [87, 105, 123]);
});
test('deoverlapChips: برچسب قیمت آخر روی خط خودش می‌ماند و بقیه دور آن می‌نشینند', () => {
  const out = D.deoverlapChips([
    { y: 100, price: 1, color: '#fff' },
    { y: 102, price: 2, color: '#26a69a', weight: 100 },
    { y: 104, price: 3, color: '#fff' },
  ], 500);
  assert.deepEqual([...out.map(c => c.y)], [84, 102, 120]);
});
test('axisLabelTextColor: روی رنگ روشن متن تیره و روی رنگ تیره متن سفید', () => {
  assert.equal(D.axisLabelTextColor('#fff9c4'), '#111827');
  assert.equal(D.axisLabelTextColor('#ffc107'), '#111827');
  assert.equal(D.axisLabelTextColor('#26a69a'), '#fff');
  assert.equal(D.axisLabelTextColor('#ef5350'), '#fff');
  assert.equal(D.axisLabelTextColor('#2962ff'), '#fff');
});
test('deoverlapChips: خارج از محدوده حذف و مرتب می‌شوند', () => {
  const out = D.deoverlapChips(
    [{ y: 300, price: 3, color: '#fff' }, { y: -50, price: 1, color: '#fff' }, { y: 600, price: 4, color: '#fff' }, { y: 100, price: 2, color: '#fff' }], 500);
  assert.deepEqual(out.map(c => c.price), [2, 3]);
});

test('DRAW_DEFS: پوزیشن خرید/فروش ۳ نقطه‌ای', () => {
  assert.equal(D.$('DRAW_DEFS.long.n'), 3);
  assert.equal(D.$('DRAW_DEFS.short.n'), 3);
});
test('sanitizeDrawings: پوزیشن ناقص (کمتر از ۳ نقطه) حذف می‌شود', () => {
  const mk = pts => ({ type: 'long', color: '#f59e0b', pts });
  const out = D.sanitizeDrawings({
    BTCUSDT: [mk([{ t: 1, p: 100 }, { t: 2, p: 110 }]),
              mk([{ t: 1, p: 100 }, { t: 2, p: 110 }, { t: 3, p: 95 }]),
              { type: 'short', color: '#f59e0b', pts: [{ t: 1, p: 100 }, { t: 2, p: 90 }, { t: 3, p: 105 }] },
              { type: 'trend', color: '#f59e0b', pts: [{ t: 1, p: 100 }, { t: 2, p: 110 }] }]
  });
  assert.equal(out.BTCUSDT.length, 3);
  assert.deepEqual(out.BTCUSDT.map(d => d.type), ['long', 'short', 'trend']);
});

test('rangeStats: تغییر قیمت، درصد و تعداد کندل', () => {
  const s = D.rangeStats({ t: 0, p: 100 }, { t: 14 * 3600, p: 110 }, 3600);
  assert.equal(s.diff, 10); assert.equal(s.pct, 10); assert.equal(s.bars, 15);
});
test('rangeStats نزولی: تغییر و درصد منفی', () => {
  const s = D.rangeStats({ t: 0, p: 200 }, { t: 4 * 3600, p: 190 }, 3600);
  assert.equal(s.diff, -10); assert.equal(s.pct, -5); assert.equal(s.bars, 5);
});
test('rangeStats: تعداد کندل از شماره‌ی کندل‌ها و حجم بازه', () => {
  D.$("globalCandles = Array.from({length: 20}, (_, i) => ({ time: i * 3600, volume: 10 })); currentIv = '1h';");
  const s = D.rangeStats({ t: 2 * 3600, p: 100 }, { t: 5 * 3600, p: 90 }, 3600);
  assert.equal(s.bars, 4); assert.equal(s.vol, 40); assert.equal(s.secs, 3 * 3600);
  D.$("globalCandles = [];");
});
test('fmtRangeDur و fmtVol', () => {
  assert.equal(D.fmtRangeDur(0), '');
  assert.equal(D.fmtRangeDur(90000), '1 روز و 1 ساعت');
  assert.equal(D.fmtVol(1234567), '1.23M');
  assert.equal(D.fmtVol(null), '');
});
test('toWidth: ضخامت خط بین ۱ تا ۴ با نیم‌پیکسل', () => {
  assert.equal(D.toWidth(9, 2), 4);
  assert.equal(D.toWidth(0.2, 2), 1);
  assert.equal(D.toWidth(2.4, 2), 2.5);
  assert.equal(D.toWidth('x', 2), 2);
});
test('sanitizeSettings: ضخامت رسم و اندیکاتورها پاک‌سازی می‌شود', () => {
  const o = D.sanitizeSettings({ drawWidth: 3, rsi: { w: 9 }, overlays: [{ type: 'bb', w: 4 }, { type: 'dc', w: 'x' }] });
  assert.equal(o.drawWidth, 3);
  assert.equal(o.rsi.w, 4);
  assert.equal(o.overlays[0].w, 4);
  assert.equal(o.overlays[1].w, 1.5);
});
test('sanitizeDrawings: ضخامت هر رسم نگه داشته می‌شود', () => {
  const out = D.sanitizeDrawings({ BTCUSDT: [{ type: 'trend', color: '#f59e0b', w: 3, pts: [{ t: 1, p: 1 }, { t: 2, p: 2 }] }] });
  assert.equal(out.BTCUSDT[0].w, 3);
});
test('rangeStats ورودی نامعتبر: null', () => {
  assert.equal(D.rangeStats({ t: 0, p: 0 }, { t: 3600, p: 110 }, 3600), null);
  assert.equal(D.rangeStats(null, { t: 3600, p: 110 }, 3600), null);
});
test('DRAW_DEFS: بازه قیمت ۲ نقطه‌ای', () => {
  assert.equal(D.$('DRAW_DEFS.range.n'), 2);
});
test('sanitizeDrawings: بازه قیمت با ۲ نقطه نگه داشته می‌شود', () => {
  const out = D.sanitizeDrawings({
    BTCUSDT: [{ type: 'range', color: '#f59e0b', pts: [{ t: 1, p: 100 }, { t: 2, p: 110 }] },
              { type: 'range', color: '#f59e0b', pts: [{ t: 1, p: 100 }] }]
  });
  assert.equal(out.BTCUSDT.length, 1);
  assert.equal(out.BTCUSDT[0].type, 'range');
});

test('deoverlapChips: برچسب پایین پنل به بالا کشیده می‌شود، نه اینکه بریده شود', () => {
  const out = D.deoverlapChips(
    [{ y: 470, price: 1, color: '#fff' }, { y: 480, price: 2, color: '#fff' }, { y: 490, price: 3, color: '#fff' }], 500);
  assert.ok(out.every(c => c.y <= 491), 'none past bottom');
  assert.deepEqual(out.map(c => c.y), [455, 473, 491]);
});
test('deoverlapChips: دسته‌ی بلندتر از پنل برچسب بیرون از پنل نشان نمی‌دهد', () => {
  const chips = Array.from({ length: 10 }, (_, i) => ({ y: 90 + i * 5, price: i, color: '#fff' }));
  const out = D.deoverlapChips(chips, 100);
  assert.ok(out.length > 0);
  assert.ok(out.every(c => c.y >= 9 && c.y <= 91));
  for (let i = 1; i < out.length; i++) assert.ok(out[i].y - out[i - 1].y >= 18);
});
test('deoverlapChips: برچسب نزدیک لبه‌ها کامل داخل پنل می‌ماند', () => {
  assert.deepEqual(
    D.deoverlapChips([{ y: 2, price: 1 }, { y: 4, price: 2 }, { y: 6, price: 3 }], 100).map(c => c.y),
    [9, 27, 45]);
  assert.deepEqual(
    D.deoverlapChips([{ y: 94, price: 1 }, { y: 96, price: 2 }, { y: 98, price: 3 }], 100).map(c => c.y),
    [55, 73, 91]);
});

test('deoverlapChips: برچسب کراس‌هیر پوشاننده است؛ روی قیمت خودش می‌نشیند و بقیه را جابه‌جا نمی‌کند', () => {
  const out = D.deoverlapChips([
    { y: 100, price: 1, weight: 1 }, { y: 102, price: 2, weight: 1 }, { y: 104, price: 3, weight: 1000, kind: 'cross' },
    { y: 106, price: 4, weight: 1 }, { y: 108, price: 5, weight: 1 },
  ], 300);
  const cross = out.find(c => c.kind === 'cross');
  assert.equal(cross.y, 104);
  const rest = out.filter(c => c.kind !== 'cross').map(c => c.y).sort((a, b) => a - b);
  for (let i = 1; i < rest.length; i++) assert.ok(rest[i] - rest[i - 1] >= 18);
});

test('deoverlapChips: کراس‌هیر بلوک قیمت آخر را از خط قیمت جابه‌جا نمی‌کند', () => {
  const out = D.deoverlapChips([
    { y: 200, price: 100, weight: 100, kind: 'last', h: 36, anchor: 9, countdown: '01:00:00' },
    { y: 204, price: 99, weight: 1000, kind: 'cross' },
    { y: 196, price: 101, weight: 1 },
  ], 500);
  const last = out.find(c => c.kind === 'last');
  assert.equal(last.y, 200);
  assert.equal(last.top + last.h, 227);
  assert.equal(out.find(c => c.kind === 'cross').y, 204);
  assert.equal(out.find(c => c.price === 101).top + 18, 191);
});

test('deoverlapChips: برچسب‌های دور از قیمت آخر دست نمی‌خورند؛ فقط دسته‌ی نزدیک جابه‌جا می‌شود', () => {
  const out = D.deoverlapChips([
    { y: 50, price: 120, weight: 90, kind: 'high' },
    { y: 196, price: 101, weight: 1 },
    { y: 200, price: 100, weight: 100, kind: 'last', h: 36, anchor: 9, countdown: '01:00:00' },
    { y: 400, price: 80, weight: 90, kind: 'low' },
  ], 500);
  assert.equal(out.find(c => c.kind === 'high').y, 50);
  assert.equal(out.find(c => c.kind === 'low').y, 400);
  assert.equal(out.find(c => c.kind === 'last').y, 200);
  assert.equal(out.find(c => c.price === 101).top + 18, 191);
});

test('deoverlapChips: در برخورد رسم انتخاب‌شده با قیمت آخر، قیمت آخر می‌ماند و رسم کنارش می‌نشیند', () => {
  const out = D.deoverlapChips([
    { y: 198, price: 101, weight: 500, kind: 'selected' },
    { y: 200, price: 100, weight: 100, kind: 'last', h: 36, anchor: 9, countdown: '01:00:00' },
  ], 500);
  assert.equal(out.find(c => c.kind === 'last').y, 200);
  assert.equal(out.find(c => c.kind === 'selected').top + 18, 191);
});

test('deoverlapChips: رسم انتخاب‌شده روی خط خودش می‌ماند', () => {
  const out = D.deoverlapChips([
    { y: 100, price: 1, weight: 1 }, { y: 103, price: 2, weight: 500, kind: 'selected' }, { y: 106, price: 3, weight: 1 },
  ], 300);
  assert.equal(out.find(c => c.kind === 'selected').y, 103);
});

test('deoverlapChips: بلوک قیمت+شمارش معکوس یک واحد است و برچسب پایین‌تر زیر کل بلوک می‌نشیند', () => {
  // قیمت آخر ۱۰۰ (بلوک ۳۶ پیکسلی: ردیف قیمت + شمارش معکوس)؛ EMA با قیمت ۹۹ فقط ۸ پیکسل پایین‌تر است
  const out = D.deoverlapChips([
    { y: 94, price: 101, weight: 1 },
    { y: 102, price: 100, weight: 100, kind: 'last', h: 36, anchor: 9, countdown: '01:00:00' },
    { y: 110, price: 99, weight: 1 },
  ], 500);
  const last = out.find(c => c.kind === 'last');
  assert.equal(last.y, 102);                    // ردیف قیمت دقیقاً روی خط قیمت
  assert.equal(last.top + last.h, 129);         // شمارش معکوس چسبیده زیر ردیف قیمت، داخل همان بلوک
  assert.deepEqual([...out.map(c => c.price)], [101, 100, 99]);   // ترتیب قیمت از بالا به پایین
  assert.equal(out.find(c => c.price === 99).top, 129);      // زیر کل بلوک، نه بین قیمت و شمارش معکوس
  assert.equal(out.find(c => c.price === 101).top + 18, 93); // بالای بلوک چسبیده
});

test('deoverlapChips: بلوک قیمت آخر نزدیک پایین پنل کامل داخل پنل می‌ماند و شمارش معکوس جدا نمی‌شود', () => {
  const out = D.deoverlapChips([
    { y: 490, price: 100, weight: 100, kind: 'last', h: 36, anchor: 9, countdown: '00:10:00' },
    { y: 496, price: 99, weight: 1 },
  ], 500);
  const last = out.find(c => c.kind === 'last');
  assert.equal(last.top, 464);
  assert.equal(last.top + last.h, 500);
  assert.ok(out.every(c => c.top >= 0 && c.top + c.h <= 500));
  for (let i = 1; i < out.length; i++) assert.ok(out[i].top >= out[i - 1].top + out[i - 1].h);
});

test('deoverlapChips: همه‌ی برچسب‌ها به ترتیب قیمت می‌نشینند و هیچ‌کدام از قیمت آخر رد نمی‌شوند', () => {
  const out = D.deoverlapChips([
    { y: 202, price: 95, weight: 1 },
    { y: 196, price: 105, weight: 90, kind: 'high' },
    { y: 198, price: 100, weight: 100, kind: 'last', h: 36, anchor: 9, countdown: '02:00:00' },
    { y: 200, price: 98, weight: 1 },
    { y: 204, price: 90, weight: 90, kind: 'low' },
  ], 500);
  assert.deepEqual([...out.map(c => c.price)], [105, 100, 98, 95, 90]);
  assert.equal(out.find(c => c.kind === 'last').y, 198);
  for (let i = 1; i < out.length; i++) assert.ok(out[i].top >= out[i - 1].top + out[i - 1].h);
});

test('drawHintText موبایل: هر ۸ ابزار متن کوتاه دارد و از متن دسکتاپ کوتاه‌تر است', () => {
  const tools = ['trend', 'hline', 'fib', 'ewi', 'ewc', 'long', 'short', 'range'];
  for (const t of tools) {
    const mobile = D.drawHintText(t, null, true);
    const desktop = D.drawHintText(t, null, false);
    assert.ok(mobile.length > 0, t);
    assert.ok(mobile.length < desktop.length, `${t}: موبایل باید کوتاه‌تر باشد`);
    assert.ok(mobile.length <= 30, `${t}: متن موبایل بیش از حد بلند است: ${mobile}`);
  }
  assert.equal(D.drawHintText('range', null, true), 'بازه قیمت: بکشید و رها کنید');
  assert.equal(D.drawHintText('long', null, true), 'خرید: روی چارت بزنید');
  assert.equal(D.drawHintText('range', null, false), 'بازه قیمت (تغییر، درصد، تعداد کندل): فشار دهید، بکشید و رها کنید (یا دو کلیک)');
});

test('drawHintText وسط رسم: شماره نقطه با نام کوتاه موبایل می‌آید', () => {
  assert.equal(D.drawHintText('fib', 0, true), 'فیبوناچی: نقطه 1 از 2');
  assert.equal(D.drawHintText('long', 1, true), 'خرید: نقطه 2 از 3');
  assert.equal(D.drawHintText('fib', 0, false), 'فیبوناچی (شروع، پایان): نقطه 1 از 2');
  assert.equal(D.drawHintText('unknown', null, true), '');
});

test('cursorHintText موبایل: راهنمای انتخاب و قفل کوتاه است', () => {
  assert.equal(D.cursorHintText(true, false, false, true), 'بکشید تا جابجا شود');
  assert.equal(D.cursorHintText(true, true, false, true), 'قفل است');
  assert.equal(D.cursorHintText(false, false, true, true), 'چارت قفل است');
  assert.equal(D.cursorHintText(false, false, false, true), '');
  assert.equal(D.cursorHintText(true, false, false, false), 'بکشید تا جابجا شود؛ نقطه‌ها را هم می‌توان کشید');
});

test('isNarrowViewport: مرز ۹۰۰ پیکسل همان مرز چیدمان هدر است', () => {
  assert.equal(D.isNarrowViewport(390), true);
  assert.equal(D.isNarrowViewport(899), true);
  assert.equal(D.isNarrowViewport(900), false);
  assert.equal(D.isNarrowViewport(1440), false);
});

test('style.css: راهنمای موبایل خط جدا دارد و سرریز هدر قفل است', () => {
  const fs = require('node:fs'), path = require('node:path');
  const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
  assert.match(css, /#drawHint \{[^}]*min-width: 0;[^}]*text-overflow: ellipsis;/);
  assert.match(css, /@media \(max-width: 899px\) \{[\s\S]*?#drawHint \{ flex: 1 1 100%; order: 3; white-space: normal;/);
  assert.match(css, /\.tb-status \{[^}]*min-width: 0; max-width: 100%; overflow: hidden;/);
  assert.match(css, /header\.topbar \{[\s\S]*?min-width: 0; max-width: 100%; overflow: hidden;/);
  assert.match(css, /#drawHint:empty \{ display: none; \}/);
});
