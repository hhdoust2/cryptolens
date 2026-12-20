// js/drawings.js — ابزارهای رسم: روند، افقی، فیبوناچی، الیوت؛ جابجایی، قفل، ذخیره

// ═══════════ ابزارهای رسم (روند، افقی، فیبوناچی، الیوت) ═══════════
const DR_KEY = 'ta_drawings_v1';
const DRAW_DEFS = {
  trend: { n: 2, hint: 'خط روند', short: 'روند' },
  hline: { n: 1, hint: 'خط افقی', short: 'افقی' },
  fib:   { n: 2, hint: 'فیبوناچی (شروع، پایان)', short: 'فیبوناچی' },
  ewi:   { n: 6, labels: ['0', '1', '2', '3', '4', '5'], hint: 'الیوت ۱-۵', short: 'الیوت ۱-۵' },
  ewc:   { n: 4, labels: ['0', 'A', 'B', 'C'], hint: 'الیوت ABC', short: 'الیوت ABC' },
  long:  { n: 3, hint: 'پوزیشن خرید (ورود، هدف، حد ضرر)', short: 'خرید' },
  short: { n: 3, hint: 'پوزیشن فروش (ورود، هدف، حد ضرر)', short: 'فروش' },
  range: { n: 2, hint: 'بازه قیمت (تغییر، درصد، تعداد کندل)', short: 'بازه قیمت' }
};
// راهنمای ابزار روی گوشی کوتاه‌تر است تا ردیف وضعیت از عرض صفحه بیرون نزند؛
// مرز ۹۰۰ همان مرز چیدمان دسکتاپ هدر در style.css است.
function isNarrowViewport(w) {
  const width = w != null ? w : (typeof window !== 'undefined' ? window.innerWidth : 1024);
  return width <= 899;
}
function drawHintText(tool, draftPts, narrow) {
  const d = DRAW_DEFS[tool];
  if (!d) return '';
  const name = narrow ? (d.short || d.hint) : d.hint;
  if (draftPts != null) return `${name}: نقطه ${draftPts + 1} از ${d.n}`;
  if (narrow) return d.n === 2 ? `${name}: بکشید و رها کنید` : `${name}: روی چارت بزنید`;
  return d.n === 2 ? `${d.hint}: فشار دهید، بکشید و رها کنید (یا دو کلیک)` : `${d.hint}: روی چارت کلیک کنید`;
}
function cursorHintText(hasSelected, locked, lockChart, narrow) {
  if (hasSelected) {
    if (locked || lockChart) return narrow ? 'قفل است' : 'قفل است — برای جابجایی قفل را باز کنید';
    return narrow ? 'بکشید تا جابجا شود' : 'بکشید تا جابجا شود؛ نقطه‌ها را هم می‌توان کشید';
  }
  if (lockChart) return narrow ? 'چارت قفل است' : 'چارت و ابزارها قفل‌اند';
  return '';
}
const FIB_COLORS = FIB_DEFAULT_COLORS;   // پیش‌فرض‌ها در core.js؛ رنگ هر سطح از تنظیمات کاربر می‌آید
function fibColor(i) {
  const c = S.fibColors && S.fibColors[i];
  return COLOR_RE.test(c || '') ? c : defaultFibColor(i);
}
let allDrawings = {}, drawSymbol = '', drawTool = 'cursor', draft = null, cursorPx = null;
let selectedId = null, hoverId = null, drawVersion = 0, dragging = null, lastDrawSig = '';
let dragCreate = null, suppressClickUntil = 0;   // رسم با فشار-کشیدن-رهاکردن (مثل TradingView)

function newDrawId() { return 'd' + Math.random().toString(36).slice(2, 9); }
function sanitizeDrawings(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  Object.keys(raw).slice(0, 200).forEach(sym => {
    if (!SYMBOL_RE.test(sym) || !Array.isArray(raw[sym])) return;
    const list = raw[sym].slice(0, 100).filter(d => d && DRAW_DEFS[d.type] && Array.isArray(d.pts)).map(d => ({
      id: newDrawId(), type: d.type, locked: d.locked === true, w: toWidth(d.w, 2),
      color: /^#[0-9a-fA-F]{6}$/.test(d.color) ? d.color : '#f59e0b',
      pts: d.pts.filter(p => p && isFinite(p.t) && isFinite(p.p)).slice(0, DRAW_DEFS[d.type].n).map(p => ({ t: +p.t, p: +p.p }))
    })).filter(d => d.pts.length >= (d.type === 'hline' ? 1 : (d.type === 'long' || d.type === 'short') ? 3 : 2));
    if (list.length) out[sym.toUpperCase()] = list;
  });
  return out;
}
function pruneDrawings() { const o = {}; Object.keys(allDrawings).forEach(k => { if (allDrawings[k].length) o[k] = allDrawings[k]; }); return o; }
function loadDrawings() { try { allDrawings = sanitizeDrawings(JSON.parse(localStorage.getItem(DR_KEY))); } catch (e) { allDrawings = {}; } }
function saveDrawings() { try { localStorage.setItem(DR_KEY, JSON.stringify(pruneDrawings())); } catch (e) {} }
function curDrawings() { if (!drawSymbol) return []; return allDrawings[drawSymbol] || (allDrawings[drawSymbol] = []); }
function onSymbolRendered(symbol) {
  if (symbol !== drawSymbol) { drawSymbol = symbol; selectedId = null; draft = null; refreshToolbar(); }
  drawVersion++;
}

const IV_SEC = { '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
function ptToXY(pt) {
  if (!globalCandles.length) return null;
  const lg = (pt.t - globalCandles[0].time) / IV_SEC[currentIv];
  const x = priceChart.timeScale().logicalToCoordinate(lg), y = candleSeries.priceToCoordinate(pt.p);
  return x == null || y == null ? null : { x, y };
}
function xyToPt(x, y) {
  if (!globalCandles.length) return null;
  const lg = priceChart.timeScale().coordinateToLogical(x), p = candleSeries.coordinateToPrice(y);
  if (lg == null || p == null) return null;
  return { t: globalCandles[0].time + Math.round(lg) * IV_SEC[currentIv], p };
}
function snapPoint(x, y) {
  const pt = xyToPt(x, y); if (!pt) return null;
  if (S.magnet) {
    const c = globalCandles[Math.round((pt.t - globalCandles[0].time) / IV_SEC[currentIv])];
    if (c) {
      let best = null, bd = 18;
      ['open', 'high', 'low', 'close'].forEach(k => {
        const yy = candleSeries.priceToCoordinate(c[k]);
        if (yy != null && Math.abs(yy - y) < bd) { bd = Math.abs(yy - y); best = c[k]; }
      });
      if (best != null) pt.p = best;
    }
  }
  return pt;
}
function plotRight() {
  const el = document.getElementById('chart-price'); let w = 56;
  try { w = priceChart.priceScale('right').width(); } catch (e) {}
  return Math.max(50, el.clientWidth - w);
}
function plotBottom() {
  const el = document.getElementById('chart-price'); let h = 26;
  try { h = priceChart.timeScale().height(); } catch (e) {}
  return Math.max(50, el.clientHeight - h);
}

function setTool(t) { if (S.lockChart && t !== 'cursor') return; drawTool = t; draft = null; if (t !== 'cursor') selectedId = null; drawVersion++; refreshToolbar(); }
// وقتی ابزار رسم فعال است، کشیدن روی چارت رسم می‌کند نه جابه‌جایی چارت (مثل TradingView)
function syncChartPan() {
  if (typeof priceChart === 'undefined' || !priceChart) return;
  try {
    if (S.lockChart) priceChart.applyOptions({ handleScroll: false, handleScale: false });
    else if (drawTool !== 'cursor') priceChart.applyOptions({ handleScroll: false, handleScale: true });
    else priceChart.applyOptions({ handleScroll: true, handleScale: true });
  } catch (e) {}
}
function refreshToolbar() {
  document.querySelectorAll('#toolbar [data-tool]').forEach(b => {
    b.classList.toggle('active', b.dataset.tool === drawTool);
    b.disabled = !!S.lockChart && b.dataset.tool !== 'cursor';
  });
  const hint = document.getElementById('drawHint'), done = document.getElementById('drawDone');
  syncChartPan();
  if (!hint) return;
  const sd = curDrawings().find(x => x.id === selectedId);
  const lb = document.getElementById('lockBtn');
  const lc = document.getElementById('lockChartBtn'), li = document.getElementById('lockIndicatorsBtn');
  if (lb) { lb.disabled = !sd || !!S.lockChart; lb.classList.toggle('locked', !!(sd && sd.locked)); lb.title = sd && sd.locked ? 'باز کردن قفل رسم انتخاب‌شده' : 'قفل رسم انتخاب‌شده'; }
  if (lc) { lc.classList.toggle('active', !!S.lockChart); lc.setAttribute('aria-pressed', String(!!S.lockChart)); }
  if (li) { li.classList.toggle('active', !!S.lockIndicators); li.setAttribute('aria-pressed', String(!!S.lockIndicators)); }
  const dc = document.getElementById('drawColor'); if (dc) dc.disabled = !!S.lockChart;
  const dw = document.getElementById('drawWidth');
  if (dw) { dw.disabled = !!S.lockChart; dw.value = String(sd ? toWidth(sd.w, S.drawWidth) : S.drawWidth); }
  const mb = document.getElementById('magnetBtn'); if (mb) mb.disabled = !!S.lockChart;
  document.querySelectorAll('#toolbar [data-chart-tool]').forEach(b => { b.disabled = !!S.lockChart; });
  const narrow = isNarrowViewport();
  hint.textContent = drawTool === 'cursor'
    ? cursorHintText(!!sd, !!(sd && sd.locked), !!S.lockChart, narrow)
    : drawHintText(drawTool, draft ? draft.pts.length : null, narrow);
  hint.title = hint.textContent;
  done.style.display = !S.lockChart && draft && draft.pts.length >= 2 && DRAW_DEFS[draft.type].n > 2 ? '' : 'none';
}
function updateMagnetBtn() { const b = document.getElementById('magnetBtn'); if (b) b.classList.toggle('active', !!S.magnet); }
function toggleMagnet() { if (!S.lockChart) updSetting('magnet', !S.magnet); }
function onDrawColor(v) {
  if (S.lockChart || !/^#[0-9a-fA-F]{6}$/.test(v)) return;
  S.drawColor = v; saveSettings();
  const d = curDrawings().find(x => x.id === selectedId);
  if (d) { d.color = v; saveDrawings(); }
  drawVersion++;
}
function onDrawWidth(v) {
  if (S.lockChart) return;
  const w = toWidth(v, S.drawWidth);
  S.drawWidth = w; saveSettings();
  const d = curDrawings().find(x => x.id === selectedId);
  if (d) { d.w = w; saveDrawings(); }
  drawVersion++;
}
function deleteSelected() {
  if (S.lockChart || !selectedId) return;
  const l = curDrawings(), i = l.findIndex(d => d.id === selectedId);
  if (i >= 0) { l.splice(i, 1); saveDrawings(); }
  selectedId = null; drawVersion++; refreshToolbar();
}
function undoDrawing() { if (S.lockChart) return; if (draft) { draft.pts.pop(); if (!draft.pts.length) draft = null; } else { curDrawings().pop(); saveDrawings(); selectedId = null; } drawVersion++; refreshToolbar(); }
function clearDrawings() {
  if (S.lockChart || !curDrawings().length || !confirm('همه‌ی رسم‌های ' + drawSymbol + ' پاک شود؟')) return;
  allDrawings[drawSymbol] = []; saveDrawings(); selectedId = null; drawVersion++; refreshToolbar();
}
function finishDraft() {
  if (S.lockChart) { draft = null; refreshToolbar(); return; }
  if (!draft || draft.pts.length < DRAW_DEFS[draft.type].n) { draft = null; refreshToolbar(); return; }
  const d = { id: newDrawId(), type: draft.type, color: S.drawColor, w: S.drawWidth, pts: draft.pts };
  curDrawings().push(d); selectedId = d.id; draft = null; drawTool = 'cursor';
  saveDrawings(); drawVersion++; refreshToolbar();
}
function finishDraftEarly() { if (draft) finishDraft(); }

function distSeg(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - a.x) * dx + (py - a.y) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}
function fibY(d, l) { return candleSeries.priceToCoordinate(d.pts[1].p + (d.pts[0].p - d.pts[1].p) * l); }
function hitTest(x, y) {
  const R = 16, list = curDrawings();
  for (let k = list.length - 1; k >= 0; k--) {
    const d = list[k], P = d.pts.map(ptToXY);
    if (P.some(q => !q)) continue;
    if (d.type === 'hline') { if (Math.abs(P[0].y - y) < R) return d.id; continue; }
    if (d.type === 'long' || d.type === 'short') { if (P.some(q => Math.abs(q.y - y) < R)) return d.id; continue; }
    if (d.type === 'range') {
      const x0 = Math.min(P[0].x, P[1].x) - R, x1 = Math.max(P[0].x, P[1].x) + R;
      const y0 = Math.min(P[0].y, P[1].y) - R, y1 = Math.max(P[0].y, P[1].y) + R;
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return d.id;
      continue;
    }
    for (let i = 0; i < P.length - 1; i++) if (distSeg(x, y, P[i], P[i + 1]) < R) return d.id;
    if (d.type === 'fib' && x >= Math.min(P[0].x, P[1].x) - R && x <= plotRight() &&
        S.fibLevels.some(l => { const yy = fibY(d, l); return yy != null && Math.abs(yy - y) < R; })) return d.id;
  }
  return null;
}
function onChartClick(param) {
  if (!param || !param.point || !globalCandles.length) return;
  if (Date.now() < suppressClickUntil) return;   // کلیکِ بعد از رهاکردنِ رسم کشیدنی نباید دوباره نقطه بگذارد
  if (param.time) placeCrosshair(param.time);   // کراس‌هیر (+) با کلیک/لمس روی کندل می‌نشیند
  if (S.lockChart || drawTool === 'cursor') { selectedId = hitTest(param.point.x, param.point.y); drawVersion++; refreshToolbar(); return; }
  const pt = snapPoint(param.point.x, param.point.y); if (!pt) return;
  if (!draft) draft = { type: drawTool, pts: [] };
  const lastPt = draft.pts[draft.pts.length - 1];
  if (lastPt && lastPt.t === pt.t && Math.abs(lastPt.p - pt.p) < 1e-12) return;   // همان نقطه‌ی فشار اول
  draft.pts.push(pt);
  if (draft.pts.length >= DRAW_DEFS[draft.type].n) finishDraft(); else { drawVersion++; refreshToolbar(); }
}

// درصد سود/زیان پوزیشن: tpPct سود هدف (مثبت یعنی سود)، slPct اندازه‌ی ضرر (همیشه مثبت)، rr نسبت سود به زیان
function posStats(entry, target, stop, isLong) {
  if (![entry, target, stop].every(v => typeof v === 'number' && isFinite(v)) || entry === 0) return null;
  const dir = isLong ? 1 : -1;
  const tp = (target - entry) / entry * 100 * dir;
  const sl = Math.abs((stop - entry) / entry * 100);
  if (!isFinite(tp) || !isFinite(sl) || sl === 0) return null;
  return { tpPct: tp, slPct: sl, rr: Math.abs(tp / sl) };
}
// بازه قیمت تریدینگ‌ویو: تغییر قیمت، درصد تغییر، تعداد کندل و حجم بین دو نقطه
// تعداد کندل از شماره‌ی کندل‌ها حساب می‌شود (نه از اختلاف زمان)، تا گپ‌های زمانی شمارش را خراب نکنند
function candleIndexOf(t) {
  if (typeof globalCandles === 'undefined' || !globalCandles.length || !isFinite(t)) return -1;
  const iv = IV_SEC[currentIv] || 1;
  const i = Math.round((t - globalCandles[0].time) / iv);
  return Math.max(0, Math.min(globalCandles.length - 1, i));
}
function rangeStats(p0, p1, ivSec) {
  if (!p0 || !p1 || ![p0.p, p1.p, p0.t, p1.t].every(v => typeof v === 'number' && isFinite(v)) || p0.p === 0 || !ivSec) return null;
  const diff = p1.p - p0.p;
  let bars, vol = null;
  const i0 = candleIndexOf(p0.t), i1 = candleIndexOf(p1.t);
  if (i0 >= 0 && i1 >= 0) {
    bars = Math.abs(i1 - i0) + 1;
    vol = 0;
    for (let i = Math.min(i0, i1); i <= Math.max(i0, i1); i++) vol += globalCandles[i].volume || 0;
  } else bars = Math.abs(Math.round((p1.t - p0.t) / ivSec)) + 1;
  return { diff, pct: diff / p0.p * 100, bars, vol, secs: (bars - 1) * ivSec };
}
function fmtRangeDur(secs) {
  if (!isFinite(secs) || secs <= 0) return '';
  const d = Math.floor(secs / 86400), h = Math.floor(secs % 86400 / 3600), m = Math.floor(secs % 3600 / 60);
  if (d) return h ? `${d} روز و ${h} ساعت` : `${d} روز`;
  if (h) return m ? `${h} ساعت و ${m} دقیقه` : `${h} ساعت`;
  return `${m} دقیقه`;
}
function fmtVol(v) {
  if (v == null || !isFinite(v)) return '';
  return v.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 });
}
function fmtPrice(p) { return p.toLocaleString('en-US', { maximumFractionDigits: lastPricePrecision }); }
function svgLine(x1, y1, x2, y2, col, w, dash) { return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`; }
function svgText(x, y, t, col, anchor) { return `<text x="${x}" y="${y}" fill="${col}" font-size="11" text-anchor="${anchor}" stroke="#0b0e17" stroke-width="3" paint-order="stroke">${t}</text>`; }
function drawOne(d, P, W, sel) {
  const c = d.color, locked = !!d.locked || S.lockChart;
  const baseW = toWidth(d.w, S.drawWidth), hot = sel || d.id === hoverId;
  const sw = baseW + (sel ? 1 : hot ? 0.7 : 0);
  // مثل TradingView: هر رسمِ بدون قفل مستقیم قابل گرفتن است؛ لازم نیست اول انتخاب شود
  const canHit = drawTool === 'cursor' && !d.temp && !locked;
  const HS = 'fill="none" stroke="transparent" stroke-width="34" style="pointer-events:stroke;cursor:move;touch-action:none"';
  const hl = (x1, y1, x2, y2) => canHit ? `<line class="dm" data-id="${d.id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${HS}/>` : '';
  let s = `<g opacity="${d.temp ? 0.7 : 1}">`;
  if (d.type === 'hline') {
    s += svgLine(0, P[0].y, W, P[0].y, c, sw, '6 4') + svgText(W - 4, P[0].y - 4, fmtPrice(d.pts[0].p), c, 'end') + hl(0, P[0].y, W, P[0].y);
  } else if (P.length < 2) {
    s += `<circle cx="${P[0].x}" cy="${P[0].y}" r="4" fill="${c}"/>`;
  } else if (d.type === 'range') {
    // مثل TradingView: کادر + خط مورب از نقطه‌ی شروع تا پایان + خط وسط + برچسب وسط کادر
    const x0 = Math.min(P[0].x, P[1].x), x1 = Math.max(P[0].x, P[1].x);
    const y0 = Math.min(P[0].y, P[1].y), y1 = Math.max(P[0].y, P[1].y);
    const st = rangeStats(d.pts[0], d.pts[1], IV_SEC[currentIv] || 1);
    const dirCol = st && st.diff < 0 ? '#ef5350' : '#26a69a';
    s += `<rect x="${x0}" y="${y0}" width="${Math.max(1, x1 - x0)}" height="${Math.max(1, y1 - y0)}" fill="${dirCol}" fill-opacity="0.10" stroke="${c}" stroke-width="${sw}"/>`;
    s += svgLine(P[0].x, P[0].y, P[1].x, P[1].y, c, Math.max(1, sw - 0.4));
    const yMid = (y0 + y1) / 2;
    s += svgLine(x0, yMid, x1, yMid, c, 1, '4 3');
    if (st) {
      const l1 = `${st.diff >= 0 ? '+' : ''}${fmtPrice(st.diff)} (${st.pct >= 0 ? '+' : ''}${st.pct.toFixed(2)}٪)`;
      const dur = fmtRangeDur(st.secs);
      const l2 = `${st.bars} کندل${st.vol != null ? ` · حجم ${fmtVol(st.vol)}` : ''}${dur ? ` · ${dur}` : ''}`;
      const lx = (x0 + x1) / 2, ly = yMid, lw = Math.max(l1.length, l2.length) * 6.4 + 14, lh = 34;
      s += `<rect x="${lx - lw / 2}" y="${ly - lh / 2}" width="${lw}" height="${lh}" rx="5" fill="#0b0e17" fill-opacity="0.94" stroke="${c}"/>`;
      s += `<text x="${lx}" y="${ly - 3}" fill="${dirCol}" font-size="12" font-weight="700" text-anchor="middle">${l1}</text>`;
      s += `<text x="${lx}" y="${ly + 12}" fill="#d1d4dc" font-size="10.5" text-anchor="middle">${l2}</text>`;
    }
    P.forEach(q => { s += `<circle cx="${q.x}" cy="${q.y}" r="4" fill="${c}"/>`; });
    if (canHit) {
      s += `<rect class="dm" data-id="${d.id}" x="${x0}" y="${y0}" width="${Math.max(10, x1 - x0)}" height="${Math.max(10, y1 - y0)}" fill="transparent" style="pointer-events:all;cursor:move;touch-action:none"/>`;
    }
  } else if (d.type === 'long' || d.type === 'short') {
    const isLong = d.type === 'long', e = d.pts[0], t = d.pts[1], st = d.pts[2];
    const ex = P[0].x;
    if (t && P.length >= 2) {   // ناحیه‌ی سود (سبز) و ضرر (قرمز) از خط ورود تا راست چارت
      const yT = P[1].y, yE = P[0].y;
      s += `<rect x="${ex}" y="${Math.min(yE, yT)}" width="${Math.max(0, W - ex)}" height="${Math.abs(yE - yT)}" fill="#26a69a" fill-opacity="0.12"/>`;
      if (st && P.length >= 3) {
        const yS = P[2].y;
        s += `<rect x="${ex}" y="${Math.min(yE, yS)}" width="${Math.max(0, W - ex)}" height="${Math.abs(yE - yS)}" fill="#ef5350" fill-opacity="0.12"/>`;
      }
    }
    s += svgLine(ex, P[0].y, W, P[0].y, '#2962ff', sw) + svgText(W - 4, P[0].y - 4, 'ورود ' + fmtPrice(e.p), '#2962ff', 'end');
    if (t && P.length >= 2) s += svgLine(ex, P[1].y, W, P[1].y, '#26a69a', sw, '6 4') + svgText(W - 4, P[1].y - 4, 'هدف ' + fmtPrice(t.p), '#26a69a', 'end');
    if (st && P.length >= 3) s += svgLine(ex, P[2].y, W, P[2].y, '#ef5350', sw, '6 4') + svgText(W - 4, P[2].y - 4, 'حد ضرر ' + fmtPrice(st.p), '#ef5350', 'end');
    if (t && st && P.length >= 3) {
      const stt = posStats(e.p, t.p, st.p, isLong);
      if (stt) {   // جعبه‌ی اطلاعات بالا-راست چارت: ورود، درصد هدف/ضرر، R:R
        const bx = W - 172, by = 6, bw = 166, bh = 66, tx = bx + 8;
        s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="#0b0e17" fill-opacity="0.92" stroke="#1e2535"/>`;
        s += svgText(tx, by + 17, `ورود ${fmtPrice(e.p)}`, '#d1d4dc', 'start');
        s += svgText(tx, by + 33, `هدف ${stt.tpPct >= 0 ? '+' : ''}${stt.tpPct.toFixed(2)}٪`, '#26a69a', 'start');
        s += svgText(tx, by + 49, `ضرر ${stt.slPct.toFixed(2)}٪`, '#ef5350', 'start');
        s += svgText(tx, by + 63, `R:R 1:${stt.rr.toFixed(2)}`, '#d1d4dc', 'start');
      }
    }
    P.forEach(q => { s += `<circle cx="${q.x}" cy="${q.y}" r="4" fill="${c}"/>`; });
    if (canHit) {
      P.forEach(q => { s += `<line class="dm" data-id="${d.id}" x1="${ex}" y1="${q.y}" x2="${W}" y2="${q.y}" ${HS}/>`; });
    }
  } else if (d.type === 'trend') {
    s += svgLine(P[0].x, P[0].y, P[1].x, P[1].y, c, sw) + hl(P[0].x, P[0].y, P[1].x, P[1].y);
  } else if (d.type === 'fib') {
    const xl = Math.min(P[0].x, P[1].x), ys = [];
    s += svgLine(P[0].x, P[0].y, P[1].x, P[1].y, '#6b7280', 1, '3 3');
    S.fibLevels.forEach((l, i) => {
      const price = d.pts[1].p + (d.pts[0].p - d.pts[1].p) * l, y = candleSeries.priceToCoordinate(price);
      if (y == null) return;
      ys.push(y);
      const col = fibColor(i);
      s += svgLine(xl, y, W, y, col, sw) + svgText(W - 4, y - 3, `${l} (${fmtPrice(price)})`, col, 'end');
    });
    if (canHit && ys.length) {   // کل ناحیه‌ی فیبو قابل گرفتن است
      const y0 = Math.min(...ys, P[0].y, P[1].y), y1 = Math.max(...ys, P[0].y, P[1].y);
      s += `<rect class="dm" data-id="${d.id}" x="${xl}" y="${y0}" width="${Math.max(10, W - xl)}" height="${Math.max(10, y1 - y0)}" fill="transparent" style="pointer-events:all;cursor:move;touch-action:none"/>`;
    }
  } else {
    const labels = DRAW_DEFS[d.type].labels, pts = P.map(q => q.x + ',' + q.y).join(' ');
    s += `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    if (canHit) s += `<polyline class="dm" data-id="${d.id}" points="${pts}" ${HS}/>`;
    P.forEach((q, i) => {
      const pr = d.pts[i].p, prev = d.pts[i - 1], next = d.pts[i + 1];
      const isHigh = (prev ? pr >= prev.p : true) && (next ? pr >= next.p : true), cy = q.y + (isHigh ? -16 : 16);
      s += `<circle cx="${q.x}" cy="${cy}" r="9" fill="#0b0e17" stroke="${c}" stroke-width="1.3"/><text x="${q.x}" y="${cy + 4}" fill="${c}" font-size="11" font-weight="700" text-anchor="middle">${labels[i] || ''}</text>`;
    });
  }
  if (hot && !d.temp) {
    if (locked) { if (sel) s += svgText(P[0].x + 8, P[0].y - 8, '🔒', c, 'start'); }
    else if (drawTool === 'cursor') {
      // دستگیره‌ها روی هاور هم دیده می‌شوند تا نقطه مستقیم گرفته شود؛ شعاع گرفتن برای لمس بزرگ است
      const handles = d.type === 'range' && P.length >= 2
        ? [{ x: P[0].x, y: P[0].y, i: 0 }, { x: P[1].x, y: P[1].y, i: 1 }, { x: P[0].x, y: P[1].y, i: 2 }, { x: P[1].x, y: P[0].y, i: 3 }]
        : P.map((q, i) => ({ x: q.x, y: q.y, i }));
      handles.forEach(h => {
        s += `<circle cx="${h.x}" cy="${h.y}" r="${sel ? 7 : 6}" fill="#fff" fill-opacity=".92" stroke="${c}" stroke-width="2" style="pointer-events:none"/>`;
        s += `<circle class="dh" data-id="${d.id}" data-hi="${h.i}" cx="${h.x}" cy="${h.y}" r="26" fill="transparent" style="pointer-events:all;cursor:move;touch-action:none"/>`;
      });
    }
  }
  return s + '</g>';
}
function drawingsSVG(W) {
  const list = curDrawings().slice();
  if (draft) {
    const pts = draft.pts.slice();
    if (cursorPx) { const cp = xyToPt(cursorPx.x, cursorPx.y); if (cp) pts.push(cp); }
    if (pts.length) list.push({ id: '_draft', type: draft.type, color: S.drawColor, w: S.drawWidth, pts: pts.slice(0, DRAW_DEFS[draft.type].n), temp: true });
  }
  let out = '';
  list.forEach(d => { const P = d.pts.map(ptToXY); if (!P.some(q => !q)) out += drawOne(d, P, W, d.id === selectedId); });
  return out;
}
// ═══════════ برچسب قیمت روی محور (مثل TradingView): هر خط و رسم روی چارت، قیمتش روی نوار کنار قیمت ارز ═══════════
function axisChipList() {
  const chips = [];
  const add = (price, color, weight = 1, kind = '', text = '', tag = '') => {
    const y = candleSeries.priceToCoordinate(price);
    if (y != null && isFinite(y)) chips.push({ y, price, color, weight, kind, text, tag });
  };
  // رسم‌ها: نقطه‌ها و سطح‌های فیبو و ورود/هدف/حد ضرر پوزیشن
  curDrawings().forEach(d => {
    const sel = d.id === selectedId, w = sel ? 500 : 1, k = sel ? 'selected' : '';
    if (d.type === 'hline') { if (d.pts[0]) add(d.pts[0].p, d.color, w, k); }
    else if (d.type === 'fib') {
      S.fibLevels.forEach((l, i) => add(d.pts[1].p + (d.pts[0].p - d.pts[1].p) * l, fibColor(i), w, k));
    } else if (d.type === 'long' || d.type === 'short') {
      if (d.pts[0]) add(d.pts[0].p, '#2962ff', w, k);
      if (d.pts[1]) add(d.pts[1].p, '#26a69a', w, k);
      if (d.pts[2]) add(d.pts[2].p, '#ef5350', w, k);
    } else d.pts.forEach(pt => add(pt.p, d.color, w, k));
  });
  // خط‌های روی قیمت (SMA، EMA، باندهای بولینگر، VWAP، Alligator): مقدار کندل زیر کراس‌هیر، وگرنه آخرین مقدار
  const idx = (typeof crossIdx === 'number' && crossIdx >= 0) ? crossIdx : -1;
  (typeof axisOverlayDefs !== 'undefined' ? axisOverlayDefs : []).forEach(o => {
    let v = idx >= 0 ? o.vals[idx] : null;
    if (v == null) { for (let i = o.vals.length - 1; i >= 0; i--) { if (o.vals[i] != null) { v = o.vals[i]; break; } } }
    if (v != null && isFinite(v)) add(v, o.color);
  });
  // قیمت کندل زیر کراس‌هیر: مثل TradingView بالاترین اولویت را دارد؛ برچسبش دقیقاً روی قیمت آن کندل می‌ماند
  if (typeof crossIdx === 'number' && crossIdx >= 0 && globalCandles[crossIdx]) {
    const c = globalCandles[crossIdx];
    add(c.close, '#758696', 1000, 'cross');
  }
  // سقف و کف محدوده‌ی قابل مشاهده (مثل TradingView): با جابجایی/زوم چارت به‌روز می‌شود
  if (S.showHighLow && globalCandles.length) {
    let range = null;
    try { range = priceChart.timeScale().getVisibleLogicalRange(); } catch (e) {}
    const hl = visibleHighLow(globalCandles, range ? range.from : 0, range ? range.to : globalCandles.length - 1);
    if (hl) {
      // مثل TradingView: برچسب High/Low دو تکه است؛ تگ «High»/«Low» سمت چپ محور و قیمت روی محور
      add(hl.high.price, '#1d4e89', 90, 'high', fmtPrice(hl.high.price), 'High');
      add(hl.low.price, '#1d4e89', 90, 'low', fmtPrice(hl.low.price), 'Low');
    }
  }
  // قیمت آخر ارز: لنگر دسته است تا برچسبش دقیقاً روی خط قیمت بماند
  // در هیکن‌آشی با تنظیم «قیمت واقعی»، برچسب قیمت واقعی بازار را نشان می‌دهد
  if (globalCandles.length) {
    const disp = globalCandles[globalCandles.length - 1];
    const real = (S.chartType === 'ha' && S.haRealPrice && typeof lastCandles !== 'undefined' && lastCandles.length)
      ? lastCandles[lastCandles.length - 1] : null;
    const lp = real ? real.close : disp.close;
    const lc = (real ? real.close >= real.open : disp.close >= disp.open) ? '#26a69a' : '#ef5350';
    const y = candleSeries.priceToCoordinate(lp);
    if (y != null && isFinite(y)) {
      // مثل TradingView: قیمت و شمارش معکوس یک بلوک واحد دوخطی‌اند؛ شمارش معکوس
      // برچسب جدا نیست تا هیچ برچسب دیگری بین قیمت و شمارش معکوس ننشیند و از آن جدا نشود.
      // ردیف قیمت روی خط قیمت می‌ماند و شمارش معکوس همیشه چسبیده زیر همان ردیف است.
      const rem = S.showCountdown ? candleCountdown(disp.time, IV_SEC[currentIv] || 1, Date.now() / 1000) : null;
      const countdown = rem != null ? fmtCountdown(rem) : '';
      chips.push({ y, price: lp, color: lc, weight: 100, kind: 'last', text: '', countdown, h: countdown ? 36 : 18, anchor: 9 });
    }
  }
  return chips;
}
function isotonicChips(list) {
  // کمینه‌کردن جابه‌جایی با قید «بدون هم‌پوشانی و با همان ترتیب قیمت»:
  // هر برچسب ارتفاع خودش را دارد (بلوک قیمت+شمارش معکوس ۳۶، بقیه ۱۸) و لنگرش مرکز ردیف قیمت است.
  // تبدیل z = top - (مجموع ارتفاع برچسب‌های قبلی) و رگرسیون ایزوتونیک وزن‌دار روی z:
  // ترتیب برچسب‌ها هرگز عوض نمی‌شود، پس نمایش همیشه به ترتیب قیمت است (بالا = قیمت بالاتر).
  const blocks = [];
  let prefix = 0;
  list.forEach(c => {
    c._prefix = prefix;
    let block = { w: c.weight, wz: c.weight * (c.targetTop - prefix), n: 1 };
    prefix += c.h;
    while (blocks.length && blocks[blocks.length - 1].wz / blocks[blocks.length - 1].w > block.wz / block.w) {
      const prev = blocks.pop();
      block = { w: prev.w + block.w, wz: prev.wz + block.wz, n: prev.n + block.n };
    }
    blocks.push(block);
  });
  let at = 0;
  blocks.forEach(block => {
    const z = block.wz / block.w;
    for (let k = 0; k < block.n; k++, at++) {
      list[at].top = z + list[at]._prefix;
      list[at].y = list[at].top + list[at].anchor;
    }
  });
  return list;
}
function deoverlapChips(chips, height) {
  // دقیقاً مثل TradingView:
  // - همه‌ی برچسب‌ها به ترتیب قیمت روی محور می‌نشینند (قیمت بالاتر، بالاتر) و هر برچسب
  //   روی قیمت واقعی خودش می‌ماند؛ فقط برچسب‌هایی که واقعاً روی هم می‌افتند به‌صورت یک
  //   دسته‌ی چسبیده دور هم می‌نشینند و برچسب‌های دور از دسته دست نمی‌خورند.
  // - بلوک قیمت آخر (قیمت + شمارش معکوس، یک واحد ۳۶ پیکسلی) لنگر ثابت است و هیچ‌وقت از
  //   خط قیمت جابه‌جا نمی‌شود؛ برچسب پایین‌تر از قیمت آخر زیر کل بلوک می‌نشیند، نه بین
  //   ردیف قیمت و شمارش معکوس. رسم انتخاب‌شده هم روی قیمت خودش می‌ماند (اولویت بعد از قیمت آخر).
  // - برچسب کراس‌هیر پوشاننده است: دقیقاً روی قیمت کراس‌هیر و روی بقیه می‌نشیند و هیچ
  //   برچسبی (از جمله بلوک قیمت آخر) را جابه‌جا نمی‌کند.
  const HALF = 9;
  const norm = chips
    .filter(c => c.y >= -HALF && c.y <= height + HALF)
    .map(c => {
      const h = c.h > 0 ? c.h : 18, anchor = c.anchor != null ? c.anchor : 9;
      const w = c.kind === 'last' ? 1e9 : c.kind === 'selected' ? 1e6 : 1;
      return { ...c, h, anchor, targetTop: c.y - anchor, weight: w };
    })
    .sort((a, b) => (a.targetTop - b.targetTop) || ((b.price || 0) - (a.price || 0)) || (b.weight - a.weight));
  if (!norm.length || height < 18) return [];

  const cross = norm.filter(c => c.kind === 'cross');
  cross.forEach(c => { c.top = Math.min(height - c.h, Math.max(0, c.targetTop)); c.y = c.top + c.anchor; });
  const list = norm.filter(c => c.kind !== 'cross');
  if (!list.length) return cross;

  isotonicChips(list);
  const last = list.find(c => c.kind === 'last');
  let shift = 0;
  if (last) {
    // لنگر قیمت آخر دقیقاً روی خط قیمت می‌ماند؛ فقط اگر خود قیمت بیرون پنل باشد به لبه می‌چسبد.
    // برچسب‌هایی که از پنل بیرون می‌افتند حذف می‌شوند، نه اینکه کل دسته جابه‌جا شود.
    shift = Math.min(height - last.h, Math.max(0, last.targetTop)) - last.top;
  } else {
    const top0 = list[0].top, bottom0 = list[list.length - 1].top + list[list.length - 1].h;
    if (top0 < 0) shift = -top0;
    if (bottom0 + shift > height) shift = height - bottom0;
    if (top0 + shift < 0) {
      const anchor = list.reduce((best, c) => c.weight > best.weight ? c : best, list[0]);
      shift = Math.min(height - anchor.h, Math.max(0, anchor.targetTop)) - anchor.top;
    }
  }
  list.forEach(c => {
    c.top = Math.round((c.top + shift) * 100) / 100;
    c.y = Math.round((c.top + c.anchor) * 100) / 100;
  });
  const placed = list.filter(c => c.top >= 0 && c.top + c.h <= height);
  return placed.concat(cross).sort((a, b) => a.top - b.top);
}
function renderAxisChips() {
  const el = document.getElementById('axisChips');
  if (!el || !priceChart || !candleSeries || !globalCandles.length) return;
  const H = plotBottom();
  const chips = deoverlapChips(axisChipList(), H);
  let w = 56; try { w = priceChart.priceScale('right').width(); } catch (e) {}
  w = Math.max(50, w);
  el.style.width = w + 'px'; el.style.height = H + 'px';
  el.innerHTML = chips.map(c => {
    const top = Math.round(c.top != null ? c.top : c.y - 9);
    const cls = `axis-chip${c.kind === 'cross' ? ' axis-chip--cross' : ''}${c.kind === 'selected' ? ' axis-chip--selected' : ''}${c.kind === 'high' || c.kind === 'low' ? ' axis-chip--hl' : ''}${c.kind === 'last' ? ' axis-chip--last' : ''}`;
    const style = `top:${top}px;background:${c.color};color:${axisLabelTextColor(c.color)}`;
    // بلوک قیمت آخر مثل TradingView: ردیف قیمت بالا و شمارش معکوس چسبیده زیر همان ردیف، در یک بلوک
    if (c.kind === 'last' && c.countdown)
      return `<div class="${cls} axis-chip--lastblock" style="${style};height:36px"><span class="axis-chip-price">${fmtPrice(c.price)}</span><span class="axis-chip-countdown">${c.countdown}</span></div>`;
    // High/Low مثل TradingView: تگ «High»/«Low» سمت چپ محور (روی لبه‌ی چارت) و قیمت روی محور
    if ((c.kind === 'high' || c.kind === 'low') && c.tag)
      return `<div class="${cls}" style="${style}"><span class="axis-chip-hltag" style="background:${c.color}">${c.tag}</span>${c.text || fmtPrice(c.price)}</div>`;
    return `<div class="${cls}" style="${style}">${c.text || fmtPrice(c.price)}</div>`;
  }).join('');
}
function drawLoop() {
  try {
    if (priceChart && candleSeries && globalCandles.length) {
      const el = document.getElementById('chart-price'), r = priceChart.timeScale().getVisibleLogicalRange();
      const ref = globalCandles[globalCandles.length - 1].close;
      const sig = [r && r.from, r && r.to, candleSeries.priceToCoordinate(ref), candleSeries.priceToCoordinate(ref * 1.05), el.clientWidth, el.clientHeight, drawVersion, drawTool, selectedId, hoverId, typeof crossIdx === 'number' ? crossIdx : -1].join('|');
      if (sig !== lastDrawSig) {
        lastDrawSig = sig;
        const svg = document.getElementById('drawSvg'), W = plotRight();
        svg.setAttribute('width', W); svg.setAttribute('height', plotBottom());
        svg.innerHTML = drawingsSVG(W);
        renderAxisChips();
      }
    }
  } catch (e) {}
  requestAnimationFrame(drawLoop);
}
function initDrawings() {
  loadDrawings();
  priceChart.subscribeClick(onChartClick);
  priceChart.subscribeCrosshairMove(p => { cursorPx = p.point || null; if (draft) drawVersion++; });
  const svgEl = document.getElementById('drawSvg');
  svgEl.addEventListener('pointerdown', e => {
    const t = e.target; if (!t.closest) return;
    const h = t.closest('[data-hi]'), m = t.closest('.dm');
    if (h) {
      const id = h.getAttribute('data-id');
      selectedId = id; drawVersion++; refreshToolbar();
      beginDrag(e, { id, i: +h.getAttribute('data-hi') });
    } else if (m) {
      const id = m.getAttribute('data-id'), d = curDrawings().find(x => x.id === id); if (!d) return;
      selectedId = id; drawVersion++; refreshToolbar();
      beginDrag(e, { id, i: null, sx: e.clientX, sy: e.clientY, origXY: d.pts.map(ptToXY) });
    }
  });
  // هاور: رسم زیر موس/انگشت برجسته می‌شود و دستگیره‌هایش دیده می‌شوند
  svgEl.addEventListener('pointerover', e => {
    const t = e.target; if (!t.closest) return;
    const m = t.closest('.dm, [data-hi]');
    const id = m ? m.getAttribute('data-id') : null;
    if (id !== hoverId) { hoverId = id; drawVersion++; }
  });
  svgEl.addEventListener('pointerleave', () => { if (hoverId) { hoverId = null; drawVersion++; } });
  // رسم دونقطه‌ای با فشار-کشیدن-رهاکردن (مثل TradingView)؛ کلیک ساده همان دو کلیک قدیمی می‌ماند
  document.getElementById('chart-price').addEventListener('pointerdown', e => {
    if (S.lockChart || drawTool === 'cursor' || DRAW_DEFS[drawTool].n !== 2 || draft || !globalCandles.length) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const r = document.getElementById('chart-price').getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < 0 || y < 0 || x > plotRight() || y > plotBottom()) return;
    const pt = snapPoint(x, y); if (!pt) return;
    draft = { type: drawTool, pts: [pt] };
    dragCreate = { sx: e.clientX, sy: e.clientY, moved: false };
    drawVersion++; refreshToolbar();   // syncChartPan حرکت چارت را در حالت رسم بسته نگه می‌دارد
    const mv = ev => {
      if (!dragCreate) return;
      if (Math.hypot(ev.clientX - dragCreate.sx, ev.clientY - dragCreate.sy) > 5) dragCreate.moved = true;
      const rr = document.getElementById('chart-price').getBoundingClientRect();
      cursorPx = { x: ev.clientX - rr.left, y: ev.clientY - rr.top };
      drawVersion++;
    };
    const up = ev => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      syncChartPan();
      const dc = dragCreate; dragCreate = null;
      if (!dc || !draft) return;
      if (dc.moved) {
        const rr = document.getElementById('chart-price').getBoundingClientRect();
        const pt2 = snapPoint(ev.clientX - rr.left, ev.clientY - rr.top);
        if (pt2) { draft.pts.push(pt2); suppressClickUntil = Date.now() + 400; finishDraft(); return; }
      }
      // کلیک ساده: نقطه‌ی اول ثبت شده؛ کلیک دوم رسم را کامل می‌کند
      suppressClickUntil = Date.now() + 400;
      drawVersion++; refreshToolbar();
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
  window.addEventListener('keydown', e => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.key === 'Escape') { draft = null; selectedId = null; setTool('cursor'); placeCrosshair(null); }
    else if (e.key === 'Enter') finishDraftEarly();
    else if (e.key === 'Delete' || e.key === 'Backspace') deleteSelected();
  });
  refreshToolbar();
  // با تغییر اندازه‌ی پنجره، متن راهنما بین حالت کوتاه موبایل و کامل دسکتاپ جابه‌جا می‌شود
  if (typeof window !== 'undefined') window.addEventListener('resize', () => refreshToolbar());
  // شمارش معکوس هر ثانیه فقط متن خودش را عوض می‌کند (بدون بازسازی کل برچسب‌ها)
  setInterval(() => {
    if (!S.showCountdown || !globalCandles.length) return;
    const el = document.querySelector('.axis-chip-countdown'); if (!el) return;
    const last = globalCandles[globalCandles.length - 1];
    el.textContent = fmtCountdown(candleCountdown(last.time, IV_SEC[currentIv] || 1, Date.now() / 1000));
  }, 1000);
  requestAnimationFrame(drawLoop);
}
function beginDrag(e, info) {
  dragging = info;
  dragShield(e, 'move', onDragMove, () => { dragging = null; saveDrawings(); });
}
function onDragMove(e) {
  if (!dragging) return;
  const d = curDrawings().find(x => x.id === dragging.id); if (!d) return;
  if (dragging.i != null) {
    const r = document.getElementById('chart-price').getBoundingClientRect();
    const pt = snapPoint(e.clientX - r.left, e.clientY - r.top);
    if (pt) {
      if (d.type === 'range' && dragging.i >= 2) {
        // گوشه‌های ترکیبی کادر: زمان از یک نقطه و قیمت از نقطه‌ی دیگر
        if (dragging.i === 2) { d.pts[0] = { t: pt.t, p: d.pts[0].p }; d.pts[1] = { t: d.pts[1].t, p: pt.p }; }
        else { d.pts[1] = { t: pt.t, p: d.pts[1].p }; d.pts[0] = { t: d.pts[0].t, p: pt.p }; }
      } else d.pts[dragging.i] = pt;
      drawVersion++;
    }
  } else {
    if (dragging.origXY.some(q => !q)) return;
    const dx = e.clientX - dragging.sx, dy = e.clientY - dragging.sy;
    const np = dragging.origXY.map(q => xyToPt(q.x + dx, q.y + dy));
    if (np.every(Boolean)) { d.pts = np; drawVersion++; }
  }
}

// ═══════════ قفل رسم‌ها، پنل‌های ثابت مثل TradingView ═══════════
function toggleLockSelected() {
  if (S.lockChart) return;
  const sd = curDrawings().find(x => x.id === selectedId); if (!sd) return;
  sd.locked = !sd.locked; saveDrawings(); drawVersion++; refreshToolbar();
}
function toggleLockChart() {
  S.lockChart = !S.lockChart;
  if (S.lockChart) { drawTool = 'cursor'; draft = null; }
  saveSettings(); drawVersion++; refreshToolbar(); applyLockState();
  msg(S.lockChart ? '🔒 چارت و ابزارهای رسم قفل شد' : '🔓 قفل چارت و ابزارها باز شد');
}
function toggleLockIndicators() {
  S.lockIndicators = !S.lockIndicators;
  saveSettings(); drawVersion++; refreshToolbar(); applyLockState();
  msg(S.lockIndicators ? '🔒 پنل‌های اندیکاتور قفل شد' : '🔓 قفل اندیکاتورها باز شد');
}
