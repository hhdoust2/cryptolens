const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('نوار ابزار دو دکمه قفل جدا دارد و قفل همه قدیمی حذف شده است', () => {
  const html = read('index.html');
  assert.match(html, /id="lockChartBtn"[^>]*onclick="toggleLockChart\(\)"/);
  assert.match(html, /id="lockIndicatorsBtn"[^>]*onclick="toggleLockIndicators\(\)"/);
  assert.doesNotMatch(html, /lockAllBtn|toggleLockAll/);
});

test('قفل چارت فقط چارت و ابزارها و قفل اندیکاتور فقط پنل‌ها را می‌بندد', () => {
  const drawings = read('js/drawings.js');
  const chart = read('js/chart.js');
  assert.match(drawings, /locked = !!d\.locked \|\| S\.lockChart/);
  assert.doesNotMatch(drawings, /S\.lockAll/);
  assert.match(chart, /S\.lockIndicators \? PANE_LOCKED : PANE_INTERACT/);
  assert.match(chart, /priceChart\.applyOptions\(S\.lockChart \? CHART_LOCKED : CHART_INTERACT\)/);
});
