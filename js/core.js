// js/core.js — تنظیمات، ذخیره‌سازی (localStorage)، لیست ارزها، تایم‌فریم، پشتیبان‌گیری/بازیابی
// ترتیب بارگذاری در index.html مهم است: core → indicators → chart → drawings → scripts → panel → main

// ─── Globals ────────────────────────────────────────────────────────────────
let currentIv = '4h';

// ─── لیست ارزها (۱۰ ارز برتر + ذخیره‌شده‌های کاربر با localStorage) ──────────
const TOP_COINS = ['BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','NEARUSDT','XRPUSDT','GRAMUSDT','SUIUSDT','CRVUSDT','ADAUSDT','XLMUSDT','DOGEUSDT','PEPEUSDT',];

function getSavedSymbols() {
  try { return JSON.parse(localStorage.getItem('savedSymbols') || '[]'); }
  catch(e) { return []; }
}

function setSavedSymbols(arr) {
  try { localStorage.setItem('savedSymbols', JSON.stringify(arr)); } catch(e) {}
}

function populateSymbolDropdown() {
  const topGroup   = document.getElementById('topCoinsGroup');
  const savedGroup = document.getElementById('savedCoinsGroup');

  topGroup.innerHTML = TOP_COINS.map(s => `<option value="${s}">${s}</option>`).join('');

  const saved = getSavedSymbols();
  savedGroup.innerHTML = saved.length
    ? saved.map(s => `<option value="${s}">${s} ⭐</option>`).join('')
    : '';
  savedGroup.style.display = saved.length ? '' : 'none';
  refreshStar();
}

function onSymbolSelect(sel) {
  if (!sel.value) return;
  document.getElementById('symbolInput').value = sel.value;
  refreshStar();
  sel.value = ''; // برگردون به حالت پیش‌فرض تا دوباره قابل انتخاب باشه
  loadData();
}

function saveCurrentSymbol() {   // ستاره: ذخیره / برداشتن ذخیره‌ی ارز فعلی
  const symbol = document.getElementById('symbolInput').value.trim().toUpperCase();
  if (!SYMBOL_RE.test(symbol)) return;
  let saved = getSavedSymbols();
  const had = saved.includes(symbol);
  saved = had ? saved.filter(s => s !== symbol) : saved.concat(symbol);
  setSavedSymbols(saved);
  if (!had && S.watchlist.hidden.includes(symbol)) {   // ستاره دوباره = برگرداندن به لیست سایدبار
    S.watchlist.hidden = S.watchlist.hidden.filter(s => s !== symbol); saveSettings();
  }
  populateSymbolDropdown();
  if (typeof fetchWatchlist === 'function') fetchWatchlist();
  document.getElementById('status').textContent = had ? `${symbol} از ذخیره‌شده‌ها برداشته شد` : `⭐ ${symbol} ذخیره شد`;
}
function refreshStar() {
  const b = document.getElementById('saveSymbolBtn'); if (!b) return;
  const symbol = document.getElementById('symbolInput').value.trim().toUpperCase();
  const on = getSavedSymbols().includes(symbol);
  b.classList.toggle('saved', on);
  b.title = on ? 'برداشتن از ذخیره‌شده‌ها' : 'ذخیره‌ی این ارز';
}

// ═══════════ تنظیمات، اندیکاتورها و پشتیبان‌گیری ═══════════
const LS_KEY = 'ta_settings_v1';
const INTERVALS = ['15m', '30m', '1h', '4h', '1d', '1w'];
const ANCHOR_KEY_RE = new RegExp('^[A-Za-z0-9]{2,20}\\|(' + INTERVALS.join('|') + ')(\\|ha)?$');   // کلید لنگر OBV: نماد|تایم‌فریم(|ha)
const OV_TYPES = { sma: 'SMA', ema: 'EMA', bb: 'Bollinger', dc: 'Donchian', vwap: 'VWAP', alligator: 'Alligator' };
const OV_COLORS = ['#f59e0b', '#3b82f6', '#a855f7', '#14b8a6', '#ec4899', '#84cc16'];
// نام و رنگ پیش‌فرض هر خط؛ پنل تنظیمات برای هرکدام یک انتخاب رنگ جدا نشان می‌دهد
const LINE_DEFS = {
  sma: [['SMA', '#f59e0b']], ema: [['EMA', '#3b82f6']],
  bb: [['Mid', '#a855f7'], ['Up', '#a855f7'], ['Low', '#a855f7']],
  dc: [['Upper', '#2962ff'], ['Lower', '#ef5350'], ['Basis', '#9ca3af']],
  vwap: [['VWAP', '#14b8a6']],
  alligator: [['Jaw', '#2962ff'], ['Teeth', '#ef5350'], ['Lips', '#26a69a']],
  volume: [['Up', '#26a69a'], ['Down', '#ef5350']],
  rsi: [['RSI', '#ffc107']],
  macd: [['MACD', '#2962ff'], ['Signal', '#ff6d00'], ['Hist +', '#26a69a'], ['Hist −', '#ef5350']],
  stoch: [['%K', '#2962ff'], ['%D', '#ff6d00']], atr: [['ATR', '#ffc107']],
  rsisma: [['RSI', '#ffc107'], ['SMA', '#3b82f6']],
  obv: [['OBV', '#2962ff'], ['SMA', '#ff6d00']], roc: [['ROC', '#a855f7']],
  adx: [['ADX', '#f59e0b'], ['+DI', '#26a69a'], ['−DI', '#ef5350']],
  cci: [['CCI', '#2962ff']], wpr: [['%R', '#7e57c2']],
  mom: [['MOM', '#ffa726']], mfi: [['MFI', '#00bcd4']],
};
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
// رنگ پیش‌فرض هر سطح فیبوناچی (به ترتیب سطح‌ها؛ در پنل برای هر سطح جدا قابل تغییر است)
const FIB_DEFAULT_COLORS = ['#9ca3af', '#ef5350', '#f59e0b', '#26a69a', '#3b82f6', '#a855f7', '#9ca3af', '#ec4899', '#14b8a6'];
function defaultFibColor(i) { return FIB_DEFAULT_COLORS[i % FIB_DEFAULT_COLORS.length]; }
function defaultLineColors(key, baseColor) {
  const defs = (LINE_DEFS[key] || []).map(d => d[1]);
  if (COLOR_RE.test(baseColor || '')) {
    if (key === 'bb') return defs.map(() => baseColor);
    if (['sma', 'ema', 'vwap'].includes(key)) return [baseColor];
  }
  return defs;
}
function sanitizeLineColors(key, raw, baseColor) {
  const defs = defaultLineColors(key, baseColor);
  return defs.map((d, i) => Array.isArray(raw) && COLOR_RE.test(raw[i] || '') ? raw[i] : d);
}
function lineColor(key, cfg, i) {
  return (cfg && Array.isArray(cfg.lineColors) && COLOR_RE.test(cfg.lineColors[i] || ''))
    ? cfg.lineColors[i] : defaultLineColors(key, cfg && cfg.color)[i];
}
function hexToRgba(hex, alpha) {
  const h = COLOR_RE.test(hex || '') ? hex : '#6b7280';
  return `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${alpha})`;
}
const SYMBOL_RE = /^[A-Za-z0-9]{2,20}$/;
let ovSeq = 0;

function defaultSettings() {
  return {
    v: 2, symbol: 'BTCUSDT', iv: '4h', limit: 500, paneH: {}, lockChart: false, lockIndicators: false, magnet: true, drawColor: '#f59e0b', drawWidth: 2,
    fibLevels: [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.618],
    fibColors: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(defaultFibColor),
    showCountdown: true, showHighLow: true, haRealPrice: true,
    overlays: [], volume: { on: false, w: 1.5, lineColors: defaultLineColors('volume') },
    rsi:   { on: true, period: 14, ob: 70, os: 30, w: 1.5, lineColors: defaultLineColors('rsi') },
    macd:  { on: true, fast: 12, slow: 26, sig: 9, w: 1.5, lineColors: defaultLineColors('macd') },
    stoch: { on: false, k: 14, d: 3, smooth: 3, w: 1.5, lineColors: defaultLineColors('stoch') },
    atr:   { on: false, period: 14, w: 1.5, lineColors: defaultLineColors('atr') },
    obv:   { on: false, sma: 20, anchors: {}, w: 1.5, lineColors: defaultLineColors('obv') },
    rsisma: { on: false, period: 14, sma: 9, hi: 70, lo: 40, w: 1.5, lineColors: defaultLineColors('rsisma') },
    tz: 'local', refresh: 60, chartType: 'candles',
    roc:   { on: false, period: 9, w: 1.5, lineColors: defaultLineColors('roc') },
    adx:   { on: false, period: 14, w: 2, lineColors: defaultLineColors('adx') },
    cci:   { on: false, period: 20, w: 1.5, lineColors: defaultLineColors('cci') },
    wpr:   { on: false, period: 14, w: 1.5, lineColors: defaultLineColors('wpr') },
    mom:   { on: false, period: 10, w: 1.5, lineColors: defaultLineColors('mom') },
    mfi:   { on: false, period: 14, w: 1.5, lineColors: defaultLineColors('mfi') },
    paneOrder: [],
    watchlist: { open: false, pinned: false, sort: 'default', hidden: [] },
    customIndicators: [], btCloseExec: false
  };
}
let S = defaultSettings();

function toNum(v, def, min, max) { v = parseFloat(v); return isFinite(v) ? Math.min(max, Math.max(min, v)) : def; }
function toInt(v, def, min, max) { return Math.round(toNum(v, def, min, max)); }
function toBool(v, def) { return typeof v === 'boolean' ? v : def; }
// ضخامت خط مجاز: ۱ تا ۴ (نیم‌پیکسل هم مجاز است تا پیش‌فرض ۱٫۵ قدیمی حفظ شود)
function toWidth(v, def) { const n = parseFloat(v); return isFinite(n) ? Math.min(4, Math.max(1, Math.round(n * 2) / 2)) : def; }

// هر ورودی بیرونی (localStorage یا فایل پشتیبان) قبل از استفاده اینجا پاک‌سازی میشه
function sanitizeSettings(raw, imported) {
  const o = defaultSettings();
  if (!raw || typeof raw !== 'object') return o;
  if (typeof raw.symbol === 'string' && SYMBOL_RE.test(raw.symbol)) o.symbol = raw.symbol.toUpperCase();
  if (INTERVALS.includes(raw.iv)) o.iv = raw.iv;
  o.limit = [300, 500, 1000].includes(+raw.limit) ? +raw.limit : 500;
  o.magnet = toBool(raw.magnet, true);
  o.paneH = {};
  if (raw.paneH && typeof raw.paneH === 'object') Object.keys(raw.paneH).slice(0, 40).forEach(k => {
    if (/^\w{1,40}$/.test(k) && k !== '__proto__') { const v = toInt(raw.paneH[k], 0, 0, 2000); if (v >= 80) o.paneH[k] = v; }
  });
  if (!o.paneH.price && raw.priceH >= 200) o.paneH.price = toInt(raw.priceH, 0, 0, 2000);
  // مهاجرت از «قفل همه» قدیمی: اگر مقدار جدا ذخیره نشده، هر دو قفل همان وضعیت قبلی را می‌گیرند
  o.lockChart = toBool(raw.lockChart, toBool(raw.lockAll, false));
  o.lockIndicators = toBool(raw.lockIndicators, toBool(raw.lockAll, false));
  if (/^#[0-9a-fA-F]{6}$/.test(raw.drawColor)) o.drawColor = raw.drawColor;
  o.drawWidth = toWidth(raw.drawWidth, 2);   // ضخامت پیش‌فرض رسم‌های تازه
  if (Array.isArray(raw.fibLevels)) {
    const f = raw.fibLevels.map(parseFloat).filter(x => isFinite(x) && x >= -10 && x <= 20).slice(0, 15);
    if (f.length) o.fibLevels = f;
  }
  // رنگ هر سطح فیبوناچی هم‌طول سطح‌ها می‌ماند (سطح تازه رنگ پیش‌فرض می‌گیرد)
  o.fibColors = o.fibLevels.map((_, i) => Array.isArray(raw.fibColors) && COLOR_RE.test(raw.fibColors[i] || '') ? raw.fibColors[i] : defaultFibColor(i));
  o.showCountdown = toBool(raw.showCountdown, true);   // شمارش معکوس بسته‌شدن کندل زیر برچسب قیمت
  o.showHighLow = toBool(raw.showHighLow, true);       // برچسب High/Low محدوده‌ی قابل مشاهده
  o.haRealPrice = toBool(raw.haRealPrice, true);       // در هیکن‌آشی، قیمت واقعی روی محور (مثل TradingView)
  if (Array.isArray(raw.overlays)) {
    o.overlays = raw.overlays.slice(0, 12).filter(x => x && OV_TYPES[x.type]).map((x, i) => {
      const base = COLOR_RE.test(x.color || '') ? x.color : OV_COLORS[i % OV_COLORS.length];
      const lineColors = sanitizeLineColors(x.type, x.lineColors, base);
      return {
        id: 'ov' + (++ovSeq), type: x.type, on: toBool(x.on, true),
        period: toInt(x.period, 20, 1, 500), mult: toNum(x.mult, 2, 0.1, 10),
        jaw: toInt(x.jaw, 13, 2, 200), teeth: toInt(x.teeth, 8, 2, 200), lips: toInt(x.lips, 5, 2, 200),
        color: lineColors[0], lineColors, w: toWidth(x.w, x.type === 'bb' ? 1 : 1.5),
      };
    });
  }
  o.volume = { on: toBool(raw.volume && raw.volume.on, false), w: toWidth(raw.volume && raw.volume.w, 1.5),
    lineColors: sanitizeLineColors('volume', raw.volume && raw.volume.lineColors) };
  const r = raw.rsi || {};
  o.rsi = { on: toBool(r.on, true), period: toInt(r.period, 14, 2, 200), ob: toNum(r.ob, 70, 50, 100), os: toNum(r.os, 30, 0, 50), w: toWidth(r.w, 1.5), lineColors: sanitizeLineColors('rsi', r.lineColors) };
  if (o.rsi.os >= o.rsi.ob) { o.rsi.ob = 70; o.rsi.os = 30; }
  const m = raw.macd || {};
  o.macd = { on: toBool(m.on, true), fast: toInt(m.fast, 12, 2, 200), slow: toInt(m.slow, 26, 3, 400), sig: toInt(m.sig, 9, 1, 200), w: toWidth(m.w, 1.5), lineColors: sanitizeLineColors('macd', m.lineColors) };
  if (o.macd.fast >= o.macd.slow) { o.macd.fast = 12; o.macd.slow = 26; }
  const s = raw.stoch || {};
  o.stoch = { on: toBool(s.on, false), k: toInt(s.k, 14, 2, 200), d: toInt(s.d, 3, 1, 50), smooth: toInt(s.smooth, 3, 1, 50), w: toWidth(s.w, 1.5), lineColors: sanitizeLineColors('stoch', s.lineColors) };
  const a = raw.atr || {};
  o.atr = { on: toBool(a.on, false), period: toInt(a.period, 14, 2, 200), w: toWidth(a.w, 1.5), lineColors: sanitizeLineColors('atr', a.lineColors) };
  const ob = raw.obv || {}, ro = raw.roc || {}, ad = raw.adx || {};
  o.obv = { on: toBool(ob.on, false), sma: toInt(ob.sma, 20, 1, 500), anchors: {}, w: toWidth(ob.w, 1.5), lineColors: sanitizeLineColors('obv', ob.lineColors) };
  if (ob.anchors && typeof ob.anchors === 'object') Object.keys(ob.anchors).slice(0, 60).forEach(k => {
    const a = ob.anchors[k];
    if (ANCHOR_KEY_RE.test(k) && a && isFinite(a.t) && isFinite(a.v)) o.obv.anchors[k] = { t: +a.t, v: +a.v };
  });
  const mo = raw.mom || {}, mf = raw.mfi || {};
  o.mom = { on: toBool(mo.on, false), period: toInt(mo.period, 10, 1, 500), w: toWidth(mo.w, 1.5), lineColors: sanitizeLineColors('mom', mo.lineColors) };
  o.mfi = { on: toBool(mf.on, false), period: toInt(mf.period, 14, 2, 300), w: toWidth(mf.w, 1.5), lineColors: sanitizeLineColors('mfi', mf.lineColors) };
  const cc = raw.cci || {}, wp = raw.wpr || {};
  o.cci = { on: toBool(cc.on, false), period: toInt(cc.period, 20, 2, 300), w: toWidth(cc.w, 1.5), lineColors: sanitizeLineColors('cci', cc.lineColors) };
  o.wpr = { on: toBool(wp.on, false), period: toInt(wp.period, 14, 2, 300), w: toWidth(wp.w, 1.5), lineColors: sanitizeLineColors('wpr', wp.lineColors) };
  o.paneOrder = Array.isArray(raw.paneOrder) ? [...new Set(raw.paneOrder.filter(k => typeof k === 'string' && /^\w{1,40}$/.test(k) && k !== '__proto__'))].slice(0, 40) : [];
  const rs = raw.rsisma || {};
  o.rsisma = { on: toBool(rs.on, false), period: toInt(rs.period, 14, 2, 200), sma: toInt(rs.sma, 9, 1, 500), hi: toNum(rs.hi, 70, 1, 100), lo: toNum(rs.lo, 40, 0, 99), w: toWidth(rs.w, 1.5), lineColors: sanitizeLineColors('rsisma', rs.lineColors) };
  if (o.rsisma.lo >= o.rsisma.hi) { o.rsisma.hi = 70; o.rsisma.lo = 40; }
  o.tz = raw.tz === 'utc' ? 'utc' : 'local';
  o.chartType = raw.chartType === 'ha' ? 'ha' : 'candles';
  o.refresh = [0, 15, 30, 60, 300].includes(+raw.refresh) ? +raw.refresh : 60;   // ثانیه؛ 0 = خاموش
  o.roc = { on: toBool(ro.on, false), period: toInt(ro.period, 9, 1, 500), w: toWidth(ro.w, 1.5), lineColors: sanitizeLineColors('roc', ro.lineColors) };
  o.adx = { on: toBool(ad.on, false), period: toInt(ad.period, 14, 2, 100), w: toWidth(ad.w, 2), lineColors: sanitizeLineColors('adx', ad.lineColors) };
  o.customIndicators = sanitizeScripts(raw.customIndicators, imported);
  o.btCloseExec = toBool(raw.btCloseExec, false);
  const wl = raw.watchlist || {};
  o.watchlist = { open: toBool(wl.open, false), pinned: toBool(wl.pinned, false), sort: ['default', 'change', 'volume'].includes(wl.sort) ? wl.sort : 'default',
    hidden: Array.isArray(wl.hidden) ? [...new Set(wl.hidden.filter(s => typeof s === 'string' && SYMBOL_RE.test(s.toUpperCase())).map(s => s.toUpperCase()))].slice(0, 50) : [] };
  return o;
}
function saveSettings() {
  const sym = document.getElementById('symbolInput').value.trim().toUpperCase();
  if (SYMBOL_RE.test(sym)) S.symbol = sym;
  S.iv = currentIv;
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) {}
}
function applySettingsToUI() {
  document.getElementById('symbolInput').value = S.symbol;
  setIv(S.iv);
  const dc = document.getElementById('drawColor'); if (dc) dc.value = S.drawColor;
  const dw = document.getElementById('drawWidth'); if (dw) dw.value = String(S.drawWidth);
  updateHaBtn();
  updateMagnetBtn();
}
function loadSettings() {
  try { const raw = JSON.parse(localStorage.getItem(LS_KEY)); if (raw) S = sanitizeSettings(raw); } catch (e) {}
  applySettingsToUI();
}
function msg(t) {
  document.getElementById('status').textContent = t;
  const el = document.getElementById('indMsg'); if (el) el.textContent = t;
}

// ─── پشتیبان‌گیری / بازیابی ─────────────────────────────────────────────────
function buildBackup() {
  saveSettings();
  return { app: 'ta-dashboard', version: 2, exportedAt: new Date().toISOString(),
           settings: S, savedSymbols: getSavedSymbols(), drawings: pruneDrawings(),
           alerts: typeof allAlerts === 'function' ? allAlerts() : [] };
}
function downloadBackup() {
  const blob = new Blob([JSON.stringify(buildBackup(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'ta-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  msg('✅ فایل پشتیبان دانلود شد');
}
function copyBackup() {
  const json = JSON.stringify(buildBackup());
  const fallback = () => { const t = document.getElementById('restoreText'); t.value = json; t.select(); msg('متن در کادر پایین قرار گرفت؛ کپی کنید'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(json).then(() => msg('✅ کپی شد'), fallback);
  else fallback();
}
function restoreFromText(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return msg('❌ متن/فایل JSON معتبر نیست'); }
  if (!data || data.app !== 'ta-dashboard' || !data.settings) return msg('❌ این فایل، پشتیبان این برنامه نیست');
  if (!confirm('تنظیمات فعلی با پشتیبان جایگزین شود؟')) return;
  S = sanitizeSettings(data.settings, true);
  const nScripts = S.customIndicators.length;
  if (Array.isArray(data.savedSymbols)) {
    const clean = [...new Set(data.savedSymbols.filter(s => typeof s === 'string' && SYMBOL_RE.test(s)).map(s => s.toUpperCase()))].slice(0, 100);
    setSavedSymbols(clean); populateSymbolDropdown();
  }
  if (data.drawings) { allDrawings = sanitizeDrawings(data.drawings); saveDrawings(); }
  if (data.alerts && typeof importAlertsData === 'function') importAlertsData(data.alerts);
  applySettingsToUI(); saveSettings(); applyIndicatorVisibility(); if (typeof refreshToolbar === 'function') refreshToolbar(); drawVersion++;
  loadData();
  renderPanel();
  msg('✅ بازیابی انجام شد' + (nScripts ? ` — ${nScripts} اسکریپت غیرفعال وارد شد؛ کدها را مرور و سپس فعال کنید` : ''));
}
function restoreFromFile(inp) {
  const f = inp.files[0]; if (!f) return;
  if (f.size > 2e6) { inp.value = ''; return msg('❌ فایل خیلی بزرگ است'); }
  const r = new FileReader();
  r.onload = () => restoreFromText(String(r.result));
  r.readAsText(f); inp.value = '';
}
function resetSettings() {
  if (!confirm('تنظیمات اندیکاتورهای آماده به پیش‌فرض برگردد؟ (اسکریپت‌ها، رسم‌ها و ارزهای ذخیره‌شده حفظ می‌شوند)')) return;
  const keep = { symbol: S.symbol, iv: S.iv, limit: S.limit, magnet: S.magnet, drawColor: S.drawColor, drawWidth: S.drawWidth, fibLevels: S.fibLevels, fibColors: S.fibColors, showCountdown: S.showCountdown, showHighLow: S.showHighLow, haRealPrice: S.haRealPrice, paneH: S.paneH, lockChart: S.lockChart, lockIndicators: S.lockIndicators, customIndicators: S.customIndicators, btCloseExec: S.btCloseExec };
  S = sanitizeSettings(Object.assign(defaultSettings(), keep));
  saveSettings(); applyIndicatorVisibility(); if (typeof refreshToolbar === 'function') refreshToolbar();
  if (lastCandles.length) renderAll(false);
  renderPanel();
  msg('↺ بازنشانی شد');
}

// ─── Interval ───────────────────────────────────────────────────────────────
function setIv(iv) {
  currentIv = iv;
  INTERVALS.forEach(i => {
    const b = document.getElementById('btn-' + i);
    if (b) b.classList.toggle('active', i === iv);
  });
  saveSettings();
}

// ─── چیدمان موبایل — مستقل از CSS media query، مستقیم با JS اعمال میشه ──────
// (بعضی مرورگرها/وب‌ویوها عرض واقعی صفحه رو درست به CSS گزارش نمی‌دن)
function applyResponsiveLayout() {
  // چیدمان فقط با CSS کنترل میشه
}

// ═══════════ کمکی‌ها ═══════════
function escHtml(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
// رنگ متن برچسب محور: روی پس‌زمینه‌ی روشن (مثل زرد/کرمی) متن تیره، وگرنه سفید
function axisLabelTextColor(color) {
  const s = String(color || '').trim();
  let r, g, b;
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  const rgb = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split('').map(c => c + c).join('') : hex[1];
    r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
  } else if (rgb) {
    r = +rgb[1]; g = +rgb[2]; b = +rgb[3];
  } else return '#fff';
  return (r * 299 + g * 587 + b * 114) / 1000 >= 170 ? '#111827' : '#fff';
}
function newScriptId() { return 'cs' + Math.random().toString(36).slice(2, 9); }
function sanitizeScripts(arr, imported) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  return arr.slice(0, 30).filter(x => x && typeof x.code === 'string').map(x => {
    let id = typeof x.id === 'string' && /^cs[a-z0-9]{3,14}$/.test(x.id) && !seen.has(x.id) ? x.id : newScriptId();
    seen.add(id);
    const params = {};
    if (x.params && typeof x.params === 'object') Object.keys(x.params).slice(0, 30).forEach(k => {
      const v = x.params[k];
      if (/^\w{1,30}$/.test(k) && k !== '__proto__' && ((typeof v === 'number' && isFinite(v)) || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 50))) params[k] = v;
    });
    return { id, name: String(x.name || 'اسکریپت').slice(0, 60), code: x.code.slice(0, 20000), on: imported ? false : toBool(x.on, true), params };
  });
}
function updSetting(k, v) {
  if (k === 'fibLevels') v = String(v).split(/[\s,،]+/).map(parseFloat).filter(isFinite);
  S[k] = v; S = sanitizeSettings(S); saveSettings(); updateMagnetBtn(); drawVersion++;
  if (k === 'tz' && lastCandles.length) renderAll(false);
  if (k === 'refresh') { startAutoRefresh(); if (typeof startWlAutoRefresh === 'function') startWlAutoRefresh(); }
  if (k === 'chartType') { updateHaBtn(); if (lastCandles.length) renderAll(false); }
  if (k === 'haRealPrice' && lastCandles.length) renderAll(false);
  if ((k === 'showHighLow' || k === 'showCountdown') && typeof scheduleAlign === 'function') scheduleAlign();
  renderPanel();
  if (k === 'limit') loadData();
}

function chooseIv(iv) { setIv(iv); loadData(); }

// ─── زمان نمایش (مثل TradingView: ساعت محلی) ────────────────────────────────
// داده‌ی چارت به اندازه‌ی اختلاف ساعت محلی شیفت میشود تا محور زمان، کراس‌هیر و تغییر روز با ساعت دستگاه یکی باشد؛
// داده‌ی اصلی، رسم‌ها و لنگر OBV همچنان با زمان UTC ذخیره میشوند.
let TIME_SHIFT = 0;
function dt(t) { return t + TIME_SHIFT; }
function updateTimeShift(candles) {
  TIME_SHIFT = S.tz === 'utc' || !candles.length ? 0 : -new Date(candles[candles.length - 1].time * 1000).getTimezoneOffset() * 60;
}
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtCrossTime(t) {   // برچسب کراس‌هیر مثل TradingView: Fri 03 Nov '23  12:00
  const d = new Date(t * 1000), p = n => String(n).padStart(2, '0');
  const day = `${WD[d.getUTCDay()]} ${p(d.getUTCDate())} ${MO[d.getUTCMonth()]} '${String(d.getUTCFullYear()).slice(2)}`;
  return currentIv === '1d' || currentIv === '1w' ? day : `${day}  ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}
// خطوط سطح (مثل ۷۰/۴۰) در محدوده‌ی قیمتی پنل لحاظ شوند تا هیچ‌وقت بیرون از دید نمانند
function withLevels(opts, getLevels) {
  return { ...opts, autoscaleInfoProvider: orig => {
    const r = orig(), lv = getLevels().filter(isFinite);
    if (!lv.length) return r;
    const lo = Math.min(...lv), hi = Math.max(...lv);
    if (!r || !r.priceRange) return { priceRange: { minValue: lo, maxValue: hi } };
    return { priceRange: { minValue: Math.min(r.priceRange.minValue, lo), maxValue: Math.max(r.priceRange.maxValue, hi) }, margins: r.margins };
  } };
}
