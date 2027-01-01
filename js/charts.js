import { localDate } from './store.js';

const COLORS = ['#8b85ff', '#14b8a6', '#f59e0b', '#ec4899', '#38bdf8', '#84cc16', '#f97316', '#a855f7', '#ef4444'];
const MONTHS = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];

function bucket(date, period) {
  if (period === 'month') return date.slice(0, 7);
  if (period === 'day') return date;
  const d = new Date(date + 'T00:00');
  d.setDate(d.getDate() - (d.getDay() + 6) % 7); // dushanba
  return localDate(d);
}

// Oxirgi 7 davr, bo‘sh kunlar ham ko‘rinadi
function lastSeven(period) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    const back = 6 - i;
    if (period === 'month') d.setMonth(d.getMonth() - back, 1);
    else d.setDate(d.getDate() - back * (period === 'week' ? 7 : 1));
    return bucket(localDate(d), period);
  });
}

const label = (k, period) => period === 'month'
  ? MONTHS[Number(k.slice(5, 7)) - 1]
  : `${Number(k.slice(8))}-${MONTHS[Number(k.slice(5, 7)) - 1].toLowerCase()}`;

// Diagrammalarni bitta to‘rga yig‘ish
function wrap() {
  const first = document.querySelector('#chart-problems').closest('figure');
  if (first.parentElement.classList.contains('charts')) return;
  const grid = document.createElement('div');
  grid.className = 'charts';
  first.before(grid);
  for (const id of ['#chart-problems', '#chart-pages', '#chart-time']) {
    grid.append(document.querySelector(id).closest('figure'));
  }
}

export function drawChart(canvas, reports, period, value) {
  if (canvas.id === 'chart-problems') wrap();
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w) return;

  const figure = canvas.closest('figure');
  const color = COLORS[[...figure.parentElement.closest('.charts').querySelectorAll('figure')].indexOf(figure) % COLORS.length];
  figure.style.setProperty('--chart', color);

  const keys = lastSeven(period);
  const values = keys.map(k => reports
    .filter(r => bucket(r.date, period) === k)
    .reduce((t, r) => t + value(r), 0));
  const total = values.reduce((a, b) => a + b, 0);

  let summary = figure.querySelector('.chart-total');
  if (!summary) {
    summary = document.createElement('p');
    summary.className = 'chart-total';
    canvas.before(summary);
  }
  const strong = document.createElement('strong');
  strong.textContent = total;
  const unit = { day: 'kun', week: 'hafta', month: 'oy' }[period];
  summary.replaceChildren(strong, ` oxirgi 7 ${unit}da, o‘rtacha ${Math.round(total / 7 * 10) / 10}`);

  const dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const c = canvas.getContext('2d');
  c.scale(dpr, dpr);
  const css = getComputedStyle(document.body);
  const muted = css.getPropertyValue('--muted');
  const line = css.getPropertyValue('--line');
  c.font = '12px Manrope, system-ui';
  c.textAlign = 'center';

  const top = 22, base = h - 24;
  c.fillStyle = line;
  for (let i = 0; i <= 3; i++) c.fillRect(0, top + (base - top) * i / 3, w, 1);

  const max = Math.max(1, ...values);
  const step = w / 7;
  const bw = Math.min(34, step * .55);
  values.forEach((v, i) => {
    const x = i * step + step / 2;
    const height = v ? Math.max(6, v / max * (base - top)) : 3;
    const fill = c.createLinearGradient(0, base - height, 0, base);
    fill.addColorStop(0, color);
    fill.addColorStop(1, color + '55');
    c.fillStyle = v ? fill : line;
    c.beginPath();
    c.roundRect(x - bw / 2, base - height, bw, height, [Math.min(8, height), Math.min(8, height), 0, 0]);
    c.fill();
    if (v) {
      c.fillStyle = css.color;
      c.fillText(v, x, base - height - 7);
    }
    c.fillStyle = i === 6 ? color : muted;
    c.fillText(label(keys[i], period), x, h - 6);
  });
}
