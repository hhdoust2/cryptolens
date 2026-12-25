// js/panel.js — پنل 📈 اندیکاتورها و تنظیمات

// ─── پنل تنظیمات اندیکاتورها ────────────────────────────────────────────────
function onIndChange() {
  saveSettings(); applyIndicatorVisibility();
  if (lastCandles.length) renderAll(false);
  renderPanel();
}
function addOv(type) {
  if (S.overlays.length >= 12) return msg('حداکثر ۱۲ اندیکاتور');
  const color = OV_COLORS[S.overlays.length % OV_COLORS.length];
  S.overlays.push({ id: 'ov' + (++ovSeq), type, on: true, period: type === 'vwap' ? 1 : 20, mult: 2, jaw: 13, teeth: 8, lips: 5, w: type === 'bb' ? 1 : 1.5,
    color, lineColors: defaultLineColors(type, color) });
  onIndChange();
}
function delOv(id) { S.overlays = S.overlays.filter(o => o.id !== id); onIndChange(); }
function updOv(id, prop, val) {
  const o = S.overlays.find(x => x.id === id); if (!o) return;
  if (prop === 'on') o.on = !!val;
  else if (prop === 'period') o.period = toInt(val, o.period, 1, 500);
  else if (prop === 'mult') o.mult = toNum(val, o.mult, 0.1, 10);
  else if (prop === 'color' && COLOR_RE.test(val)) { o.color = val; o.lineColors = sanitizeLineColors(o.type, o.lineColors, val); o.lineColors[0] = val; }
  else if (prop === 'jaw' || prop === 'teeth' || prop === 'lips') o[prop] = toInt(val, o[prop], 2, 200);
  else if (prop === 'w') o.w = toWidth(val, o.w);
  onIndChange();
}
function updOvLineColor(id, i, val) {
  const o = S.overlays.find(x => x.id === id); if (!o || !COLOR_RE.test(val)) return;
  o.lineColors = sanitizeLineColors(o.type, o.lineColors, o.color);
  o.lineColors[i] = val;
  if (i === 0) o.color = val;
  onIndChange();
}
function updPane(key, prop, val) {
  S[key][prop] = prop === 'on' ? !!val : val;
  S = sanitizeSettings(S);
  onIndChange();
}
function updFibColor(i, val) {
  if (!COLOR_RE.test(val)) return;
  S.fibColors = S.fibLevels.map((_, j) => (S.fibColors && COLOR_RE.test(S.fibColors[j] || '')) ? S.fibColors[j] : defaultFibColor(j));
  S.fibColors[i] = val;
  saveSettings(); drawVersion++;
  renderPanel();
}
function updLineColor(key, i, val) {
  if (!S[key] || !COLOR_RE.test(val)) return;
  S[key].lineColors = sanitizeLineColors(key, S[key].lineColors);
  S[key].lineColors[i] = val;
  onIndChange();
}
function openInd() { renderPanel(); document.getElementById('indOverlay').classList.add('show'); }
function closeInd() { document.getElementById('indOverlay').classList.remove('show'); }
function fld(key, prop, label, attrs) {
  return `<label><span>${label}</span><input type="number" ${attrs || ''} value="${S[key][prop]}" onchange="updPane('${key}','${prop}',this.value)"></label>`;
}
// چیدمان ثابت هر اندیکاتور مثل اپ: سطر ۱ نام و فعال‌سازی، سطر ۲ مشخصه‌ها، سطر ۳ رنگ هر خط
function indCard(title, on, onToggle, params, colors, actions) {
  return `<div class="ind-card">
    <div class="ind-title-row">
      <input type="checkbox" ${on ? 'checked' : ''} onchange="${onToggle}" aria-label="فعال‌سازی ${title}">
      <span class="nm">${title}</span>${actions || ''}
    </div>
    <div class="ind-params-row">${params || '<span class="no-data">بدون پارامتر</span>'}</div>
    <div class="ind-colors-row"><span class="ind-row-label">رنگ خط‌ها</span>${colors || '<span class="no-data">—</span>'}</div>
  </div>`;
}
function colorFields(key, cfg, onchangeFor) {
  return (LINE_DEFS[key] || []).map(([label], i) =>
    `<label class="line-color"><input type="color" value="${lineColor(key, cfg, i)}" onchange="${onchangeFor(i)}" aria-label="رنگ ${label}"><span>${label}</span></label>`).join('');
}
const WIDTH_OPTS = [1, 1.5, 2, 2.5, 3, 4];
function widthSelect(cur, onchange) {
  return `<label><span>ضخامت خط</span><select onchange="${onchange}">${WIDTH_OPTS.map(w => `<option value="${w}" ${+cur === w ? 'selected' : ''}>${w}</option>`).join('')}</select></label>`;
}
function paneRow(key, title, fields, extra, noWidth) {
  return indCard(title, S[key].on, `updPane('${key}','on',this.checked)`,
    (fields || '') + (noWidth ? '' : widthSelect(S[key].w, `updPane('${key}','w',this.value)`)) + (extra || ''),
    colorFields(key, S[key], i => `updLineColor('${key}',${i},this.value)`));
}
function overlayRow(o) {
  const num = (prop, label, attrs) =>
    `<label><span>${label}</span><input type="number" ${attrs || ''} value="${o[prop]}" onchange="updOv('${o.id}','${prop}',this.value)"></label>`;
  let params = '';
  if (o.type === 'alligator') {
    params = [['jaw', 'فک'], ['teeth', 'دندان'], ['lips', 'لب']]
      .map(([k, t]) => num(k, t, 'min="2" max="200"')).join('');
  } else if (o.type !== 'vwap') {
    params = num('period', 'دوره', 'min="1" max="500"');
    if (o.type === 'bb') params += num('mult', 'ضریب', 'step="0.1" min="0.1" max="10"');
  }
  params += widthSelect(o.w, `updOv('${o.id}','w',this.value)`);
  return indCard(OV_TYPES[o.type], o.on, `updOv('${o.id}','on',this.checked)`, params,
    colorFields(o.type, o, i => `updOvLineColor('${o.id}',${i},this.value)`),
    `<button class="ind-del" onclick="delOv('${o.id}')" title="حذف" aria-label="حذف ${OV_TYPES[o.type]}">🗑</button>`);
}
function renderPanel() {
  const ovRows = S.overlays.map(overlayRow).join('')
    || '<p class="no-data">هنوز اندیکاتوری روی نمودار قیمت اضافه نشده</p>';
  const scRows = S.customIndicators.map(sc => {
    const info = scriptInfo[sc.id] || {};
    const kind = info.kind === 'strategy' ? 'استراتژی' : info.kind === 'indicator' ? 'اندیکاتور' : '—';
    const params = (info.inputs || []).map(inp => inputField(sc, inp)).join('');
    return indCard(`${escHtml(sc.name)} <span class="tag">${kind}</span>`, sc.on,
      `updScript('${sc.id}',this.checked)`,
      params || '<span class="no-data">بدون پارامتر</span>',
      '<span class="no-data">رنگ خط‌ها در کد اسکریپت تعیین می‌شود</span>',
      `<button onclick="openEditor('${sc.id}')">✎ ویرایش</button><button class="ind-del" onclick="delScript('${sc.id}')" title="حذف">🗑</button>`)
      + (info.error ? `<div class="ind-err">${escHtml(info.error)}</div>` : '');
  }).join('') || '<p class="no-data">هنوز اسکریپتی ننوشته‌اید</p>';
  document.getElementById('indModal').innerHTML = `
    <div class="ind-head"><h3>📈 اندیکاتورها و تنظیمات</h3><button onclick="closeInd()">✕</button></div>
    <div class="ind-sec"><h4>روی نمودار قیمت</h4>${ovRows}
      <div class="ind-add">
        <button onclick="addOv('ema')">+ EMA</button><button onclick="addOv('sma')">+ SMA</button>
        <button onclick="addOv('bb')">+ Bollinger</button><button onclick="addOv('dc')">+ Donchian</button><button onclick="addOv('vwap')">+ VWAP</button>
        <button onclick="addOv('alligator')">+ Alligator</button>
      </div>
      ${paneRow('volume', 'Volume', '<span class="no-data">نمایش حجم زیر نمودار قیمت</span>', '', true)}
    </div>
    <div class="ind-sec"><h4>پنل‌های جدا</h4>
      ${paneRow('rsi', 'RSI', fld('rsi', 'period', 'دوره', 'min="2" max="200"') + fld('rsi', 'ob', 'اشباع خرید', 'min="50" max="100"') + fld('rsi', 'os', 'اشباع فروش', 'min="0" max="50"'))}
      ${paneRow('macd', 'MACD', fld('macd', 'fast', 'سریع', 'min="2"') + fld('macd', 'slow', 'کند', 'min="3"') + fld('macd', 'sig', 'سیگنال', 'min="1"'))}
      ${paneRow('stoch', 'Stochastic', fld('stoch', 'k', 'K', 'min="2"') + fld('stoch', 'd', 'D', 'min="1"') + fld('stoch', 'smooth', 'نرم‌سازی', 'min="1"'))}
      ${paneRow('atr', 'ATR', fld('atr', 'period', 'دوره', 'min="2" max="200"'))}
      ${paneRow('rsisma', 'RSI + SMA', fld('rsisma', 'period', 'دوره RSI', 'min="2" max="200"') + fld('rsisma', 'sma', 'دوره SMA', 'min="1" max="500"') + fld('rsisma', 'hi', 'خط بالا', 'min="1" max="100"') + fld('rsisma', 'lo', 'خط پایین', 'min="0" max="99"'))}
      ${paneRow('obv', 'OBV + SMA', fld('obv', 'sma', 'دوره SMA', 'min="1" max="500"'),
        `<div class="ind-extra-row">
          <label style="flex:1"><span>همتراز با TradingView</span><input id="obvTv" type="text" placeholder="OBV آخرین کندل در TV، مثلاً 40.5K" style="flex:1;direction:ltr"></label>
          <button onclick="calibrateObv()">همتراز کن</button><button onclick="clearObvAnchor()">حذف</button>
          <span class="tag">${S.obv.anchors[obvKey()] ? 'همتراز شده' : 'همتراز نیست'}</span>
        </div>
        <div class="ind-extra-row"><span class="no-data">OBV تجمعی است و مقدار مطلقش به کندل شروع بستگی دارد (TradingView از ابتدای تاریخچه‌ی خودش حساب می‌کند). شکل نمودار یکی است؛ با وارد کردن عدد فعلی TV، مقدار ثابت اختلاف جبران میشود. برای هر ارز و تایم‌فریم جداست.</span></div>`)}
      ${paneRow('roc', 'ROC', fld('roc', 'period', 'دوره', 'min="1" max="500"'))}
      ${paneRow('adx', 'ADX / +DI / −DI', fld('adx', 'period', 'دوره', 'min="2" max="100"'))}
      ${paneRow('cci', 'CCI', fld('cci', 'period', 'دوره', 'min="2" max="300"'))}
      ${paneRow('wpr', 'Williams %R', fld('wpr', 'period', 'دوره', 'min="2" max="300"'))}
      ${paneRow('mom', 'Momentum', fld('mom', 'period', 'دوره', 'min="1" max="500"'))}
      ${paneRow('mfi', 'MFI', fld('mfi', 'period', 'دوره', 'min="2" max="300"'))}
      <div class="ind-row sub"><span class="no-data">جابجایی پنل‌ها: با ▲ ▼ روی عنوان هر پنل در چارت.</span></div>
    </div>
    <div class="ind-sec"><h4>اسکریپت‌های من (اندیکاتور و استراتژی با کد)</h4>
      <div class="ind-row sub"><label><input type="checkbox" ${S.btCloseExec ? 'checked' : ''} onchange="updBtCloseExec(this.checked)"> اجرای سیگنال در کلوز همان کندل (بک‌تست)</label><span class="no-data">خاموش = ورود در باز کندل بعد از سیگنال (پیش‌فرض)؛ روشن = ورود/خروج روی همان کندل سیگنال با قیمت کلوزش</span></div>${scRows}
      <div class="ind-add">
        <button onclick="openEditor(null,'ema_cross')">+ اندیکاتور جدید</button>
        <button onclick="openEditor(null,'strat_ema')">+ استراتژی جدید</button>
      </div>
    </div>
    ${btReport()}
    <div class="ind-sec"><h4>داده و ابزارهای رسم</h4>
      <div class="ind-card">
      <div class="ind-params-row ind-general-row">
        <label>تعداد کندل<select onchange="updSetting('limit',this.value)">${[300, 500, 1000].map(n => `<option value="${n}" ${S.limit === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label><input type="checkbox" ${S.magnet ? 'checked' : ''} onchange="updSetting('magnet',this.checked)">Magnet (چسبیدن به OHLC)</label>
        <label>ضخامت پیش‌فرض رسم‌ها<select onchange="updSetting('drawWidth',this.value)">${WIDTH_OPTS.map(w => `<option value="${w}" ${+S.drawWidth === w ? 'selected' : ''}>${w}</option>`).join('')}</select></label>
        <label>نوع کندل<select onchange="updSetting('chartType',this.value)"><option value="candles" ${S.chartType === 'candles' ? 'selected' : ''}>معمولی</option><option value="ha" ${S.chartType === 'ha' ? 'selected' : ''}>هیکن آشی</option></select></label>
        <label>ساعت کندل‌ها<select onchange="updSetting('tz',this.value)"><option value="local" ${S.tz === 'local' ? 'selected' : ''}>محلی (مثل TradingView)</option><option value="utc" ${S.tz === 'utc' ? 'selected' : ''}>UTC</option></select></label>
        <label>بروزرسانی خودکار قیمت<select onchange="updSetting('refresh',this.value)">${[[0, 'خاموش'], [15, 'هر ۱۵ ثانیه'], [30, 'هر ۳۰ ثانیه'], [60, 'هر ۱ دقیقه'], [300, 'هر ۵ دقیقه']].map(([v, t]) => `<option value="${v}" ${S.refresh === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      </div>
      <div class="ind-params-row ind-general-row"><label style="flex:1"><span>سطوح فیبوناچی</span><input type="text" style="flex:1;direction:ltr" value="${S.fibLevels.join(', ')}" onchange="updSetting('fibLevels',this.value)"></label></div>
      <div class="ind-colors-row"><span class="ind-row-label">رنگ سطوح فیبوناچی</span>${S.fibLevels.map((l, i) => `<label class="line-color"><input type="color" value="${fibColor(i)}" onchange="updFibColor(${i},this.value)" aria-label="رنگ سطح ${l}"><span>${l}</span></label>`).join('')}</div>
      <div class="ind-params-row ind-general-row">
        <label><input type="checkbox" ${S.showCountdown ? 'checked' : ''} onchange="updSetting('showCountdown',this.checked)">شمارش معکوس بسته‌شدن کندل زیر برچسب قیمت</label>
        <label><input type="checkbox" ${S.showHighLow ? 'checked' : ''} onchange="updSetting('showHighLow',this.checked)">برچسب High/Low محدوده‌ی قابل مشاهده</label>
        <label><input type="checkbox" ${S.haRealPrice ? 'checked' : ''} onchange="updSetting('haRealPrice',this.checked)">در هیکن‌آشی: نمایش قیمت واقعی روی محور</label>
      </div>
      <div class="ind-params-row ind-general-row"><button onclick="resetLayout()">↺ بازنشانی اندازه و ترتیب پنل‌ها</button></div>
      </div>
    </div>
    <div class="ind-sec"><h4>پشتیبان‌گیری و بازیابی (تنظیمات، اندیکاتورها، اسکریپت‌ها، رسم‌ها، ارزهای ذخیره‌شده)</h4>
      <div class="ind-card">
      <div class="ind-add">
        <button onclick="downloadBackup()">⬇ دانلود فایل پشتیبان</button>
        <button onclick="document.getElementById('restoreFile').click()">⬆ بازیابی از فایل</button>
        <button onclick="copyBackup()">📋 کپی متن پشتیبان</button>
        <button onclick="resetSettings()">↺ بازنشانی اندیکاتورها</button>
      </div>
      <input type="file" id="restoreFile" accept=".json,application/json" hidden onchange="restoreFromFile(this)">
      <textarea id="restoreText" placeholder="یا متن پشتیبان را اینجا بچسبانید..."></textarea>
      <div class="ind-add" style="margin-top:6px"><button onclick="restoreFromText(document.getElementById('restoreText').value)">بازیابی از متن</button></div>
      <div class="ind-msg" id="indMsg"></div>
      </div>
    </div>`;
}

// ─── OBV: همترازی با TradingView ────────────────────────────────────────────
function obvKey() { return `${lastSymbol}|${currentIv}${S.chartType === 'ha' ? '|ha' : ''}`; }
function calibrateObv() {
  const v = parseCompact(document.getElementById('obvTv').value);
  if (v == null) return msg('❌ عدد معتبر وارد کنید (مثلاً 40.5K یا 1250000)');
  if (lastCandles.length < 3) return msg('ابتدا داده بارگذاری شود');
  S.obv.anchors[obvKey()] = makeObvAnchor(calcOBV(globalCandles), globalCandles.map(c => c.time), v);
  S.obv.on = true;
  onIndChange(); msg('✅ OBV با TradingView همتراز شد');
}
function clearObvAnchor() { delete S.obv.anchors[obvKey()]; onIndChange(); msg('همترازی OBV حذف شد'); }
