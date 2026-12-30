import { load, add, localDate, sum, pagesOf } from './store.js';
import { drawChart } from './charts.js';

const $ = s => document.querySelector(s);

function progress(goal, reports) {
  if (goal.type === 'weekly_hours') {
    const d = new Date();
    d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    const week = reports.filter(r => r.date >= localDate(d) && r.date <= localDate());
    return sum(week, r => r.minutes) / 60;
  }
  const inRange = reports.filter(r => r.date >= goal.created && (!goal.deadline || r.date <= goal.deadline));
  if (goal.type === 'problems') return sum(inRange, r => r.problems);
  if (goal.type === 'pages') return sum(inRange, pagesOf);
  const name = goal.book.toLowerCase();
  return sum(reports.flatMap(r => r.readings).filter(x => x.book.toLowerCase() === name), x => x.pages);
}

export async function render() {
  const reports = await load('reports');
  const goals = await load('goals');
  const books = new Set(reports.flatMap(r => r.readings.map(x => x.book.toLowerCase())).filter(Boolean));
  $('#stat-problems').textContent = sum(reports, r => r.problems);
  $('#stat-books').textContent = books.size;
  $('#stat-pages').textContent = sum(reports, pagesOf);
  $('#stat-days').textContent = new Set(reports.map(r => r.date)).size;
  $('#stat-last').textContent = reports.map(r => r.date).sort().at(-1) || 'Hali yo‘q';

  const names = { problems: 'masala', pages: 'bet', weekly_hours: 'soat (shu hafta)', book: 'bet' };
  $('#goal-list').replaceChildren(...goals.map(g => {
    const done = progress(g, reports);
    const li = document.createElement('li');
    li.textContent = `${g.book ? g.book + ': ' : ''}${Math.round(done * 10) / 10} / ${g.target} ${names[g.type]}${g.deadline ? ', muddat ' + g.deadline : ''}`;
    const bar = document.createElement('progress');
    bar.max = g.target; bar.value = Math.min(done, g.target);
    li.append(bar);
    return li;
  }));

  const period = $('#chart-period').value;
  drawChart($('#chart-problems'), reports, period, r => r.problems);
  drawChart($('#chart-pages'), reports, period, pagesOf);
  drawChart($('#chart-time'), reports, period, r => r.minutes);
}

export function initPersonal() {
  const form = $('#report-form');
  const row = $('.reading-row').cloneNode(true);
  form.elements.date.value = localDate();
  $('#add-reading').onclick = () => $('#reading-list').append(row.cloneNode(true));

  form.onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(form);
    const pages = f.getAll('pages');
    await add('reports', {
      date: f.get('date'),
      problems: Number(f.get('problems')),
      minutes: Number(f.get('minutes')),
      readings: f.getAll('book').map((b, i) => ({ book: b.trim(), pages: Number(pages[i]) }))
        .filter(x => x.book || x.pages),
      topics: f.get('topics'),
      note: f.get('note')
    });
    form.reset();
    form.elements.date.value = localDate();
    $('#reading-list').replaceChildren(row.cloneNode(true));
    render();
  };

  $('#goal-form').onsubmit = async e => {
    e.preventDefault();
    const g = Object.fromEntries(new FormData(e.target));
    g.book = g.book.trim();
    if (g.type === 'book' && !g.book) return alert('Kitob nomini kiriting.');
    if (g.type !== 'book') g.book = '';
    await add('goals', { ...g, target: Number(g.target), created: localDate() });
    e.target.reset();
    render();
  };

  $('#chart-period').onchange = render;
  addEventListener('resize', render);
}
