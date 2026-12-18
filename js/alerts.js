// js/alerts.js — هشدارهای شرطی نسخه وب (قیمت و همه اندیکاتورها)
// منطق خالص (بدون DOM) تا در Node قابل تست باشد؛ اتصال به DOM/نوتیفیکیشن مرورگر
// پایین فایل است. هشدارها در localStorage با کلید ta_alerts_v1 ذخیره می‌شوند.
// توجه: نوتیفیکیشن مرورگر فقط وقتی صفحه/مرورگر باز است می‌رسد؛ با بسته‌شدن کامل
// مرورگر، چک پس‌زمینه‌ای وجود ندارد (برخلاف اپ اندروید که WorkManager دارد).
const ALERT_KEY = 'ta_alerts_v1';

const ALERT_CATS = { price: 'قیمت', trend: 'روند و میانگین‌ها', osc: 'نوسانگرها' };
const ALERT_KINDS = [
  { id: 'priceAbove', label: 'قیمت بالاتر از سطح', cat: 'price', param: 'level', priceDomain: true },
  { id: 'priceBelow', label: 'قیمت پایین‌تر از سطح', cat: 'price', param: 'level', priceDomain: true },
  { id: 'smaCrossUp', label: 'قیمت SMA را به بالا قطع کرد', cat: 'trend', param: 'period', defPeriod: 20, priceDomain: true },
  { id: 'smaCrossDown', label: 'قیمت SMA را به پایین قطع کرد', cat: 'trend', param: 'period', defPeriod: 20, priceDomain: true },
  { id: 'emaPriceCrossUp', label: 'قیمت EMA را به بالا قطع کرد', cat: 'trend', param: 'period', defPeriod: 20, priceDomain: true },
  { id: 'emaPriceCrossDown', label: 'قیمت EMA را به پایین قطع کرد', cat: 'trend', param: 'period', defPeriod: 20, priceDomain: true },
  { id: 'emaCrossUp', label: 'EMA سریع، کند را به بالا قطع کرد', cat: 'trend', param: 'fastSlow', defFast: 9, defSlow: 21, priceDomain: true },
  { id: 'emaCrossDown', label: 'EMA سریع، کند را به پایین قطع کرد', cat: 'trend', param: 'fastSlow', defFast: 9, defSlow: 21, priceDomain: true },
  { id: 'smaFastCrossUp', label: 'SMA سریع، کند را به بالا قطع کرد', cat: 'trend', param: 'fastSlow', defFast: 9, defSlow: 21, priceDomain: true },
  { id: 'smaFastCrossDown', label: 'SMA سریع، کند را به پایین قطع کرد', cat: 'trend', param: 'fastSlow', defFast: 9, defSlow: 21, priceDomain: true },
  { id: 'bbUpperUp', label: 'قیمت باند بالای بولینگر را شکست', cat: 'trend', param: 'period', defPeriod: 20, priceDomain: true },
  { id: 'bbLowerDown', label: 'قیمت باند پایین بولینگر را شکست', cat: 'trend', param: 'period', defPeriod: 20, priceDomain: true },
  { id: 'bbMidUp', label: 'قیمت خط وسط بولینگر را به بالا قطع کرد', cat: 'trend', param: 'period', defPeriod: 20, priceDomain: true },
  { id: 'bbMidDown', label: 'قیمت خط وسط بولینگر را به پایین قطع کرد', cat: 'trend', param: 'period', defPeriod: 20, priceDomain: true },
  { id: 'dcUpperUp', label: 'قیمت سقف دونچین را شکست', cat: 'trend', param: 'period', defPeriod: 20, priceDomain: true },
  { id: 'dcLowerDown', label: 'قیمت کف دونچین را شکست', cat: 'trend', param: 'period', defPeriod: 20, priceDomain: true },
  { id: 'dcMidUp', label: 'قیمت خط وسط دونچین را به بالا قطع کرد', cat: 'trend', param: 'period', defPeriod: 20, priceDomain: true },
  { id: 'dcMidDown', label: 'قیمت خط وسط دونچین را به پایین قطع کرد', cat: 'trend', param: 'period', defPeriod: 20, priceDomain: true },
  { id: 'vwapCrossUp', label: 'قیمت VWAP را به بالا قطع کرد', cat: 'trend', param: 'none', priceDomain: true },
  { id: 'vwapCrossDown', label: 'قیمت VWAP را به پایین قطع کرد', cat: 'trend', param: 'none', priceDomain: true },
  { id: 'alligatorUp', label: 'لب‌های تمساح دندان را به بالا قطع کرد', cat: 'trend', param: 'none', priceDomain: true },
  { id: 'alligatorDown', label: 'لب‌های تمساح دندان را به پایین قطع کرد', cat: 'trend', param: 'none', priceDomain: true },
  { id: 'rsiAbove', label: 'RSI بالاتر از سطح', cat: 'osc', param: 'level', defLevel: 70 },
  { id: 'rsiBelow', label: 'RSI پایین‌تر از سطح', cat: 'osc', param: 'level', defLevel: 30 },
  { id: 'rsiCrossSmaUp', label: 'RSI میانگین خودش را به بالا قطع کرد', cat: 'osc', param: 'period', defPeriod: 14 },
  { id: 'rsiCrossSmaDown', label: 'RSI میانگین خودش را به پایین قطع کرد', cat: 'osc', param: 'period', defPeriod: 14 },
  { id: 'macdCrossUp', label: 'مکدی خط سیگنال را به بالا قطع کرد', cat: 'osc', param: 'macd' },
  { id: 'macdCrossDown', label: 'مکدی خط سیگنال را به پایین قطع کرد', cat: 'osc', param: 'macd' },
  { id: 'macdHistUp', label: 'هیستوگرام مکدی از صفر به بالا گذشت', cat: 'osc', param: 'macd' },
  { id: 'macdHistDown', label: 'هیستوگرام مکدی از صفر به پایین گذشت', cat: 'osc', param: 'macd' },
  { id: 'stochCrossUp', label: '%K خط %D را به بالا قطع کرد', cat: 'osc', param: 'none' },
  { id: 'stochCrossDown', label: '%K خط %D را به پایین قطع کرد', cat: 'osc', param: 'none' },
  { id: 'stochAbove', label: '%K بالاتر از سطح', cat: 'osc', param: 'level', defLevel: 80 },
  { id: 'stochBelow', label: '%K پایین‌تر از سطح', cat: 'osc', param: 'level', defLevel: 20 },
  { id: 'rocCrossZeroUp', label: 'ROC از صفر به بالا گذشت', cat: 'osc', param: 'period', defPeriod: 9 },
  { id: 'rocCrossZeroDown', label: 'ROC از صفر به پایین گذشت', cat: 'osc', param: 'period', defPeriod: 9 },
  { id: 'rocCrossMaUp', label: 'ROC میانگین خودش را به بالا قطع کرد', cat: 'osc', param: 'period', defPeriod: 9 },
  { id: 'rocCrossMaDown', label: 'ROC میانگین خودش را به پایین قطع کرد', cat: 'osc', param: 'period', defPeriod: 9 },
  { id: 'cciAbove', label: 'CCI بالاتر از سطح', cat: 'osc', param: 'level', defLevel: 100 },
  { id: 'cciBelow', label: 'CCI پایین‌تر از سطح', cat: 'osc', param: 'level', defLevel: -100 },
  { id: 'cciCrossZeroUp', label: 'CCI از صفر به بالا گذشت', cat: 'osc', param: 'period', defPeriod: 20 },
  { id: 'cciCrossZeroDown', label: 'CCI از صفر به پایین گذشت', cat: 'osc', param: 'period', defPeriod: 20 },
  { id: 'wprAbove', label: 'WPR بالاتر از سطح', cat: 'osc', param: 'level', defLevel: -20 },
  { id: 'wprBelow', label: 'WPR پایین‌تر از سطح', cat: 'osc', param: 'level', defLevel: -80 },
  { id: 'mfiAbove', label: 'MFI بالاتر از سطح', cat: 'osc', param: 'level', defLevel: 80 },
  { id: 'mfiBelow', label: 'MFI پایین‌تر از سطح', cat: 'osc', param: 'level', defLevel: 20 },
  { id: 'momCrossZeroUp', label: 'مومنتوم از صفر به بالا گذشت', cat: 'osc', param: 'period', defPeriod: 10 },
  { id: 'momCrossZeroDown', label: 'مومنتوم از صفر به پایین گذشت', cat: 'osc', param: 'period', defPeriod: 10 },
  { id: 'adxAbove', label: 'ADX بالاتر از سطح', cat: 'osc', param: 'level', defLevel: 25 },
  { id: 'adxBelow', label: 'ADX پایین‌تر از سطح', cat: 'osc', param: 'level', defLevel: 20 },
  { id: 'atrAbove', label: 'ATR بالاتر از مقدار', cat: 'osc', param: 'level', priceDomain: true },
  { id: 'atrBelow', label: 'ATR پایین‌تر از مقدار', cat: 'osc', param: 'level', priceDomain: true },
  { id: 'obvCrossSmaUp', label: 'OBV میانگین خودش را به بالا قطع کرد', cat: 'osc', param: 'period', defPeriod: 20 },
  { id: 'obvCrossSmaDown', label: 'OBV میانگین خودش را به پایین قطع کرد', cat: 'osc', param: 'period', defPeriod: 20 },
];
function alertKindSpec(id) { return ALERT_KINDS.find(k => k.id === id) || ALERT_KINDS[0]; }
function newAlertId() { return 'al' + Math.random().toString(36).slice(2, 9); }
function clampInt(v, def, min, max) { v = parseInt(v, 10); return isFinite(v) ? Math.min(max, Math.max(min, v)) : def; }
function sanitizeAlert(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const spec = alertKindSpec(raw.kind);
  const sym = typeof raw.symbol === 'string' ? raw.symbol.trim().toUpperCase() : '';
  if (!SYMBOL_RE.test(sym)) return null;
  const level = raw.level == null || raw.level === '' ? null : parseFloat(raw.level);
  return {
    id: typeof raw.id === 'string' && /^al[a-z0-9]{3,14}$/.test(raw.id) ? raw.id : newAlertId(),
    symbol: sym, kind: spec.id,
    level: level != null && isFinite(level) ? level : (spec.defLevel != null ? spec.defLevel : null),
    period: clampInt(raw.period, spec.defPeriod != null ? spec.defPeriod : 14, 2, 500),
    fast: clampInt(raw.fast, spec.defFast != null ? spec.defFast : 9, 2, 500),
    slow: clampInt(raw.slow, spec.defSlow != null ? spec.defSlow : 21, 2, 500),
    interval: INTERVALS.includes(raw.interval) ? raw.interval : '1h',
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true,
    armed: typeof raw.armed === 'boolean' ? raw.armed : true,
    lastFired: typeof raw.lastFired === 'string' ? raw.lastFired : null,
  };
}
function sanitizeAlerts(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 100).map(sanitizeAlert).filter(Boolean);
}
function alertParamText(r) {
  const spec = alertKindSpec(r.kind);
  if (spec.param === 'level') return r.level != null ? 'سطح ' + fmtAlertNum(r.level, spec.priceDomain) : '';
  if (spec.param === 'period') return 'دوره ' + r.period;
  if (spec.param === 'fastSlow') return r.fast + ' / ' + r.slow;
  if (spec.param === 'macd') return '۱۲ / ۲۶ / ۹';
  return '';
}
function describeAlert(r) {
  const spec = alertKindSpec(r.kind), p = alertParamText(r);
  return r.symbol + ' · ' + spec.label + (p ? ' · ' + p : '') + ' · ' + r.interval;
}
function fmtAlertNum(v, priceDomain) {
  if (v == null || !isFinite(v)) return '—';
  if (!priceDomain) return (+v).toFixed(1);
  const p = calcPricePrecision(v);
  let s = v.toFixed(p);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s;
}
// ─── ارزیابی خالص ───
function lastVal(a) { for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return a[i]; return null; }
function above(a, b) { const x = lastVal(a), y = lastVal(b); return x != null && y != null && x > y; }
function below(a, b) { const x = lastVal(a), y = lastVal(b); return x != null && y != null && x < y; }
function aboveLevel(a, level) { const x = lastVal(a); return x != null && level != null && x > level; }
function belowLevel(a, level) { const x = lastVal(a); return x != null && level != null && x < level; }
function evaluateRule(r, candles) {
  if (!Array.isArray(candles) || candles.length < 2) return { hit: false, detail: '' };
  const closes = candles.map(c => c.close), pd = alertKindSpec(r.kind).priceDomain;
  const det = s => fmtAlertNum(lastVal(s), pd);
  switch (r.kind) {
    case 'priceAbove': return { hit: aboveLevel(closes, r.level), detail: 'قیمت ' + fmtAlertNum(closes[closes.length - 1], true) };
    case 'priceBelow': return { hit: belowLevel(closes, r.level), detail: 'قیمت ' + fmtAlertNum(closes[closes.length - 1], true) };
    case 'smaCrossUp': { const s = calcSMA(closes, r.period); return { hit: above(closes, s), detail: 'SMA ' + det(s) }; }
    case 'smaCrossDown': { const s = calcSMA(closes, r.period); return { hit: below(closes, s), detail: 'SMA ' + det(s) }; }
    case 'emaPriceCrossUp': { const s = calcEMA(closes, r.period); return { hit: above(closes, s), detail: 'EMA ' + det(s) }; }
    case 'emaPriceCrossDown': { const s = calcEMA(closes, r.period); return { hit: below(closes, s), detail: 'EMA ' + det(s) }; }
    case 'emaCrossUp': { const f = calcEMA(closes, r.fast), s = calcEMA(closes, r.slow); return { hit: above(f, s), detail: 'EMA ' + det(f) }; }
    case 'emaCrossDown': { const f = calcEMA(closes, r.fast), s = calcEMA(closes, r.slow); return { hit: below(f, s), detail: 'EMA ' + det(f) }; }
    case 'smaFastCrossUp': { const f = calcSMA(closes, r.fast), s = calcSMA(closes, r.slow); return { hit: above(f, s), detail: 'SMA ' + det(f) }; }
    case 'smaFastCrossDown': { const f = calcSMA(closes, r.fast), s = calcSMA(closes, r.slow); return { hit: below(f, s), detail: 'SMA ' + det(f) }; }
    case 'bbUpperUp': { const b = calcBB(closes, r.period, 2); return { hit: above(closes, b.up), detail: 'باند بالا ' + det(b.up) }; }
    case 'bbLowerDown': { const b = calcBB(closes, r.period, 2); return { hit: below(closes, b.lo), detail: 'باند پایین ' + det(b.lo) }; }
    case 'bbMidUp': { const b = calcBB(closes, r.period, 2); return { hit: above(closes, b.mid), detail: 'خط وسط ' + det(b.mid) }; }
    case 'bbMidDown': { const b = calcBB(closes, r.period, 2); return { hit: below(closes, b.mid), detail: 'خط وسط ' + det(b.mid) }; }
    // دونچین با کانال کندل قبلی سنجیده می‌شود: سقف/کف شامل کندل جاری است و قیمت نمی‌تواند از آن رد شود؛ شکست یعنی ردشدن از کانال قبلی
    case 'dcUpperUp': { const d = calcDonchian(candles, r.period), s = [null, ...d.up.slice(0, -1)]; return { hit: above(closes, s), detail: 'سقف دونچین ' + det(s) }; }
    case 'dcLowerDown': { const d = calcDonchian(candles, r.period), s = [null, ...d.lo.slice(0, -1)]; return { hit: below(closes, s), detail: 'کف دونچین ' + det(s) }; }
    case 'dcMidUp': { const d = calcDonchian(candles, r.period), s = [null, ...d.mid.slice(0, -1)]; return { hit: above(closes, s), detail: 'خط وسط دونچین ' + det(s) }; }
    case 'dcMidDown': { const d = calcDonchian(candles, r.period), s = [null, ...d.mid.slice(0, -1)]; return { hit: below(closes, s), detail: 'خط وسط دونچین ' + det(s) }; }
    case 'vwapCrossUp': { const v = calcVWAP(candles, r.interval); return { hit: above(closes, v), detail: 'VWAP ' + det(v) }; }
    case 'vwapCrossDown': { const v = calcVWAP(candles, r.interval); return { hit: below(closes, v), detail: 'VWAP ' + det(v) }; }
    case 'alligatorUp': { const g = calcAlligator(candles, 13, 8, 5); return { hit: above(g.lips, g.teeth), detail: 'لب‌ها ' + det(g.lips) }; }
    case 'alligatorDown': { const g = calcAlligator(candles, 13, 8, 5); return { hit: below(g.lips, g.teeth), detail: 'لب‌ها ' + det(g.lips) }; }
    case 'rsiAbove': { const s = calcRSI(closes); return { hit: aboveLevel(s, r.level), detail: 'RSI ' + det(s) }; }
    case 'rsiBelow': { const s = calcRSI(closes); return { hit: belowLevel(s, r.level), detail: 'RSI ' + det(s) }; }
    case 'rsiCrossSmaUp': { const s = calcRSI(closes, r.period), m = calcSMA(s, 9); return { hit: above(s, m), detail: 'RSI ' + det(s) }; }
    case 'rsiCrossSmaDown': { const s = calcRSI(closes, r.period), m = calcSMA(s, 9); return { hit: below(s, m), detail: 'RSI ' + det(s) }; }
    case 'macdCrossUp': { const m = calcMACD(closes); return { hit: above(m.ml, m.sl), detail: 'MACD ' + det(m.ml) }; }
    case 'macdCrossDown': { const m = calcMACD(closes); return { hit: below(m.ml, m.sl), detail: 'MACD ' + det(m.ml) }; }
    case 'macdHistUp': { const m = calcMACD(closes); return { hit: aboveLevel(m.hl, 0), detail: 'هیستوگرام ' + det(m.hl) }; }
    case 'macdHistDown': { const m = calcMACD(closes); return { hit: belowLevel(m.hl, 0), detail: 'هیستوگرام ' + det(m.hl) }; }
    case 'stochCrossUp': { const s = calcStoch(candles, 14, 3, 3); return { hit: above(s.k, s.d), detail: '%K ' + det(s.k) }; }
    case 'stochCrossDown': { const s = calcStoch(candles, 14, 3, 3); return { hit: below(s.k, s.d), detail: '%K ' + det(s.k) }; }
    case 'stochAbove': { const s = calcStoch(candles, 14, 3, 3); return { hit: aboveLevel(s.k, r.level), detail: '%K ' + det(s.k) }; }
    case 'stochBelow': { const s = calcStoch(candles, 14, 3, 3); return { hit: belowLevel(s.k, r.level), detail: '%K ' + det(s.k) }; }
    case 'rocCrossZeroUp': { const s = calcROC(closes, r.period); return { hit: aboveLevel(s, 0), detail: 'ROC ' + det(s) }; }
    case 'rocCrossZeroDown': { const s = calcROC(closes, r.period); return { hit: belowLevel(s, 0), detail: 'ROC ' + det(s) }; }
    case 'rocCrossMaUp': { const s = calcROC(closes, r.period), m = calcSMA(s, 14); return { hit: above(s, m), detail: 'ROC ' + det(s) }; }
    case 'rocCrossMaDown': { const s = calcROC(closes, r.period), m = calcSMA(s, 14); return { hit: below(s, m), detail: 'ROC ' + det(s) }; }
    case 'cciAbove': { const s = calcCCI(candles, 20); return { hit: aboveLevel(s, r.level), detail: 'CCI ' + det(s) }; }
    case 'cciBelow': { const s = calcCCI(candles, 20); return { hit: belowLevel(s, r.level), detail: 'CCI ' + det(s) }; }
    case 'cciCrossZeroUp': { const s = calcCCI(candles, r.period); return { hit: aboveLevel(s, 0), detail: 'CCI ' + det(s) }; }
    case 'cciCrossZeroDown': { const s = calcCCI(candles, r.period); return { hit: belowLevel(s, 0), detail: 'CCI ' + det(s) }; }
    case 'wprAbove': { const s = calcWPR(candles, 14); return { hit: aboveLevel(s, r.level), detail: 'WPR ' + det(s) }; }
    case 'wprBelow': { const s = calcWPR(candles, 14); return { hit: belowLevel(s, r.level), detail: 'WPR ' + det(s) }; }
    case 'mfiAbove': { const s = calcMFI(candles, 14); return { hit: aboveLevel(s, r.level), detail: 'MFI ' + det(s) }; }
    case 'mfiBelow': { const s = calcMFI(candles, 14); return { hit: belowLevel(s, r.level), detail: 'MFI ' + det(s) }; }
    case 'momCrossZeroUp': { const s = calcMOM(closes, r.period); return { hit: aboveLevel(s, 0), detail: 'مومنتوم ' + det(s) }; }
    case 'momCrossZeroDown': { const s = calcMOM(closes, r.period); return { hit: belowLevel(s, 0), detail: 'مومنتوم ' + det(s) }; }
    case 'adxAbove': { const s = calcADX(candles, 14).adx; return { hit: aboveLevel(s, r.level), detail: 'ADX ' + det(s) }; }
    case 'adxBelow': { const s = calcADX(candles, 14).adx; return { hit: belowLevel(s, r.level), detail: 'ADX ' + det(s) }; }
    case 'atrAbove': { const s = calcATR(candles, 14); return { hit: aboveLevel(s, r.level), detail: 'ATR ' + det(s) }; }
    case 'atrBelow': { const s = calcATR(candles, 14); return { hit: belowLevel(s, r.level), detail: 'ATR ' + det(s) }; }
    case 'obvCrossSmaUp': { const o = calcOBV(candles), m = calcSMA(o, r.period); return { hit: above(o, m), detail: 'OBV ' + det(o) }; }
    case 'obvCrossSmaDown': { const o = calcOBV(candles), m = calcSMA(o, r.period); return { hit: below(o, m), detail: 'OBV ' + det(o) }; }
    default: return { hit: false, detail: '' };
  }
}
// منطق وضعیت + مسلح‌شدن: وقتی شرط برقرار باشد و قانون مسلح باشد شلیک می‌شود —
// حتی اگر شرط از قبل برقرار بوده باشد؛ وقتی شرط برطرف شد، قانون دوباره مسلح می‌شود.
function evaluateAll(rules, byKey) {
  const fired = [];
  rules.forEach(r => {
    if (!r.enabled) return;
    const candles = byKey[r.symbol + '|' + r.interval];
    if (!candles || candles.length < 2) return;
    const ev = evaluateRule(r, candles);
    if (ev.hit) {
      if (r.armed) { r.armed = false; r.lastFired = new Date().toISOString(); fired.push({ rule: r, message: describeAlert(r) + ' — ' + ev.detail }); }
    } else r.armed = true;
  });
  return fired;
}
// ─── ذخیره‌سازی و اجرا در مرورگر ───
let webAlerts = [];
function loadAlerts() { try { webAlerts = sanitizeAlerts(JSON.parse(localStorage.getItem(ALERT_KEY))); } catch (e) { webAlerts = []; } }
function saveAlerts() { try { localStorage.setItem(ALERT_KEY, JSON.stringify(webAlerts)); } catch (e) {} }
function allAlerts() { return webAlerts; }
function importAlertsData(raw) { webAlerts = sanitizeAlerts(raw); saveAlerts(); if (typeof renderAlerts === 'function') renderAlerts(); }
function addAlert(raw) {
  const r = sanitizeAlert(raw);
  if (!r) return null;
  if (r.kind === 'priceAbove' || r.kind === 'priceBelow') {
    const lv = parseCompact(String(raw.levelText != null ? raw.levelText : raw.level));
    if (lv == null || !isFinite(lv)) return null;
    r.level = lv;
  }
  webAlerts.push(r); saveAlerts(); return r;
}
function delAlert(id) { webAlerts = webAlerts.filter(r => r.id !== id); saveAlerts(); }
function toggleAlert(id, on) { const r = webAlerts.find(x => x.id === id); if (r) { r.enabled = !!on; r.armed = true; saveAlerts(); } }
let alertCache = {}, alertBusy = false;
async function fetchAlertCandles(symbol, interval) {
  const key = symbol + '|' + interval, now = Date.now();
  if (alertCache[key] && now - alertCache[key].at < 60000) return alertCache[key].candles;
  // داده‌ی چارت فعلی (کندل واقعی، نه هیکن‌آشی) برای همان نماد/تایم‌فریم
  if (typeof lastCandles !== 'undefined' && lastCandles && lastCandles.length && symbol === lastSymbol && interval === currentIv) {
    alertCache[key] = { at: now, candles: lastCandles }; return lastCandles;
  }
  const res = await fetch('/api/klines?symbol=' + encodeURIComponent(symbol) + '&interval=' + interval + '&limit=500');
  const json = await res.json();
  if (!json.success || !Array.isArray(json.data)) throw new Error(json.error || 'خطا در دریافت داده');
  alertCache[key] = { at: now, candles: json.data };
  return json.data;
}
async function checkWebAlerts() {
  if (alertBusy || !webAlerts.some(r => r.enabled) || (typeof document !== 'undefined' && document.hidden)) return;
  alertBusy = true;
  try {
    const keys = [...new Set(webAlerts.filter(r => r.enabled).map(r => r.symbol + '|' + r.interval))];
    const byKey = {};
    for (const key of keys) {
      const [symbol, interval] = key.split('|');
      try { byKey[key] = await fetchAlertCandles(symbol, interval); } catch (e) {}
    }
    const fired = evaluateAll(webAlerts, byKey);
    if (fired.length) { saveAlerts(); fired.forEach(f => notifyAlert(f.rule, f.message)); if (typeof renderAlerts === 'function') renderAlerts(); }
  } finally { alertBusy = false; }
}
function notifyAlert(rule, message) {
  if (typeof document !== 'undefined') {
    const toast = document.getElementById('alertToast');
    if (toast) { toast.textContent = '🔔 ' + message; toast.classList.add('show'); clearTimeout(notifyAlert._t); notifyAlert._t = setTimeout(() => toast.classList.remove('show'), 8000); }
    if (typeof msg === 'function') msg('🔔 ' + message);
  }
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification('هشدار کریپتو لنز', { body: message, tag: rule.id });
    }
  } catch (e) {}
}
let alertTimer = null;
function initAlerts() {
  loadAlerts();
  if (typeof document !== 'undefined') {
    clearInterval(alertTimer);
    alertTimer = setInterval(checkWebAlerts, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkWebAlerts(); });
  }
  updateAlertBadge();
}
function updateAlertBadge() {
  const b = typeof document !== 'undefined' ? document.getElementById('alertBadge') : null;
  if (!b) return;
  const n = webAlerts.filter(r => r.enabled).length;
  b.textContent = n ? String(n) : '';
  b.style.display = n ? '' : 'none';
}
// ─── رابط کاربری (صفحه‌ی هشدارها) ───
function alertKindOptions(cat) {
  return ALERT_KINDS.filter(k => k.cat === cat).map(k => `<option value="${k.id}">${k.label}</option>`).join('');
}
function openAlerts() { renderAlerts(); document.getElementById('alertOverlay').classList.add('show'); }
function closeAlerts() { document.getElementById('alertOverlay').classList.remove('show'); }
function onAlertCatChange() {
  const cat = document.getElementById('alCat').value;
  document.getElementById('alKind').innerHTML = alertKindOptions(cat);
  onAlertKindChange();
}
function onAlertKindChange() {
  const spec = alertKindSpec(document.getElementById('alKind').value);
  const lv = document.getElementById('alLevelWrap'), pe = document.getElementById('alPeriodWrap'), fs = document.getElementById('alFastSlowWrap');
  if (lv) lv.style.display = spec.param === 'level' ? '' : 'none';
  if (pe) pe.style.display = spec.param === 'period' ? '' : 'none';
  if (fs) fs.style.display = spec.param === 'fastSlow' ? '' : 'none';
  const lvIn = document.getElementById('alLevel');
  if (lvIn && spec.param === 'level' && spec.defLevel != null) lvIn.value = spec.defLevel;
  const peIn = document.getElementById('alPeriod');
  if (peIn && spec.param === 'period') peIn.value = spec.defPeriod != null ? spec.defPeriod : 14;
}
async function requestAlertPermission() {
  if (typeof Notification === 'undefined') { msg('این مرورگر اعلان پشتیبانی نمی‌کند'); return; }
  const p = await Notification.requestPermission();
  msg(p === 'granted' ? '✅ اعلان مرورگر فعال شد' : p === 'denied' ? '❌ اعلان مرورگر رد شد؛ از تنظیمات مرورگر فعالش کنید' : 'اعلان مرورگر فعال نشد');
  renderAlerts();
}
function testAlertNotification() {
  notifyAlert({ id: 'test' }, 'اعلان آزمایشی — اگر این را می‌بینید، هشدارها کار می‌کنند');
}
function createAlertFromForm() {
  const sym = (document.getElementById('alSymbol').value || '').trim().toUpperCase();
  const r = addAlert({
    symbol: sym,
    kind: document.getElementById('alKind').value,
    levelText: document.getElementById('alLevel').value,
    level: document.getElementById('alLevel').value,
    period: document.getElementById('alPeriod').value,
    fast: document.getElementById('alFast').value,
    slow: document.getElementById('alSlow').value,
    interval: document.getElementById('alInterval').value,
  });
  if (!r) { msg('❌ نماد یا مقدار هشدار معتبر نیست'); return; }
  msg('✅ هشدار ساخته شد: ' + describeAlert(r));
  renderAlerts(); updateAlertBadge(); checkWebAlerts();
}
function renderAlerts() {
  const el = document.getElementById('alertModal');
  if (!el) return;
  const perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
  const permText = perm === 'granted' ? '✅ اعلان مرورگر فعال است' : perm === 'denied' ? '❌ اعلان مرورگر رد شده' : 'اعلان مرورگر هنوز فعال نشده';
  const rows = webAlerts.length ? webAlerts.map(r => `
    <div class="ind-card">
      <div class="ind-title-row">
        <input type="checkbox" ${r.enabled ? 'checked' : ''} onchange="toggleAlert('${r.id}',this.checked);renderAlerts();updateAlertBadge()" aria-label="فعال‌سازی هشدار">
        <span class="nm" style="text-align:right;direction:rtl">${escHtml(describeAlert(r))}</span>
        <button class="ind-del" onclick="delAlert('${r.id}');renderAlerts();updateAlertBadge()" title="حذف" aria-label="حذف هشدار">🗑</button>
      </div>
      <div class="ind-params-row"><span class="no-data">${r.armed ? 'آماده‌ی شلیک' : 'شلیک شده — با برطرف‌شدن شرط دوباره مسلح می‌شود'}${r.lastFired ? ' · آخرین شلیک: ' + new Date(r.lastFired).toLocaleString('fa-IR') : ''}</span></div>
    </div>`).join('') : '<p class="no-data">هنوز هشداری نساخته‌اید</p>';
  el.innerHTML = `
    <div class="ind-head"><h3>🔔 هشدارها</h3><button onclick="closeAlerts()">✕</button></div>
    <div class="ind-sec"><h4>هشدار تازه</h4>
      <div class="ind-card"><div class="ind-params-row">
        <label><span>ارز</span><input id="alSymbol" type="text" style="width:110px;direction:ltr" value="${escHtml((typeof lastSymbol !== 'undefined' && lastSymbol) || (typeof S !== 'undefined' ? S.symbol : 'BTCUSDT'))}"></label>
        <label><span>نوع</span><select id="alCat" onchange="onAlertCatChange()">${Object.keys(ALERT_CATS).map(c => `<option value="${c}">${ALERT_CATS[c]}</option>`).join('')}</select></label>
        <label><span>شرط</span><select id="alKind" onchange="onAlertKindChange()"></select></label>
        <label><span>تایم‌فریم</span><select id="alInterval">${INTERVALS.map(i => `<option value="${i}" ${i === (typeof currentIv !== 'undefined' ? currentIv : '1h') ? 'selected' : ''}>${i}</option>`).join('')}</select></label>
      </div>
      <div class="ind-params-row">
        <span id="alLevelWrap"><label><span>سطح / مقدار</span><input id="alLevel" type="text" style="width:110px;direction:ltr" placeholder="مثلاً 59000 یا 100K"></label></span>
        <span id="alPeriodWrap" style="display:none"><label><span>دوره</span><input id="alPeriod" type="number" min="2" max="500" value="20"></label></span>
        <span id="alFastSlowWrap" style="display:none"><label><span>سریع</span><input id="alFast" type="number" min="2" max="500" value="9"></label><label><span>کند</span><input id="alSlow" type="number" min="2" max="500" value="21"></label></span>
        <button onclick="createAlertFromForm()" style="background:var(--accent);color:#fff">+ ساخت هشدار</button>
      </div></div>
      <div class="ind-params-row"><span class="no-data">${permText} — هشدارها وقتی صفحه/مرورگر باز است چک می‌شوند (هر دقیقه و با هر بروزرسانی قیمت)؛ با بسته‌شدن کامل مرورگر، اعلانی نمی‌رسد.</span></div>
      <div class="ind-add"><button onclick="requestAlertPermission()">فعال‌کردن اعلان مرورگر</button><button onclick="testAlertNotification()">🔔 اعلان آزمایشی</button></div>
    </div>
    <div class="ind-sec"><h4>هشدارهای من</h4>${rows}</div>`;
  document.getElementById('alKind').innerHTML = alertKindOptions(document.getElementById('alCat').value);
  onAlertKindChange();
  updateAlertBadge();
}
