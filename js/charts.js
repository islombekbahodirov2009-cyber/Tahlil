import { localDate } from './store.js';

function bucket(date, period) {
  if (period === 'month') return date.slice(0, 7);
  if (period === 'day') return date;
  const d = new Date(date + 'T00:00');
  d.setDate(d.getDate() - (d.getDay() + 6) % 7); // dushanba
  return localDate(d);
}

export function drawChart(canvas, reports, period, value) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w) return;
  const totals = {};
  for (const r of reports) {
    const k = bucket(r.date, period);
    totals[k] = (totals[k] || 0) + value(r);
  }
  const keys = Object.keys(totals).sort().slice(-7);
  canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d');
  const css = getComputedStyle(document.body);
  c.font = '12px system-ui';
  c.textAlign = 'center';
  if (!keys.length) {
    c.fillStyle = css.color;
    c.fillText('Hisobot qo‘shing, diagramma shu yerda chiqadi', w / 2, h / 2);
    return;
  }
  const max = Math.max(1, ...keys.map(k => totals[k]));
  const step = w / keys.length;
  keys.forEach((k, i) => {
    const bar = totals[k] / max * (h - 40);
    const x = i * step + step / 2;
    c.fillStyle = css.getPropertyValue('--accent');
    c.fillRect(x - step * .3, h - 20 - bar, step * .6, bar);
    c.fillStyle = css.color;
    c.fillText(totals[k], x, h - 25 - bar);
    c.fillText(period === 'month' ? k : k.slice(5), x, h - 5);
  });
}
