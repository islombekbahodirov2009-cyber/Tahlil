import { db } from './config.js';
import { state, q } from './store.js';
import { load, add, localDate, sum, pagesOf } from './store.js';
import { drawChart } from './charts.js';

const $ = s => document.querySelector(s);
export const SUBJECTS = ['Matematika', 'Fizika', 'Kimyo', 'Biologiya', 'Informatika', 'Ona tili', 'Adabiyot',
  'Ingliz tili', 'Rus tili', 'Tarix', 'Geografiya', 'Huquq', 'Iqtisodiyot', 'Boshqa'];
export const KINDS = {
  problems: ['Masala va mashqlar', 'dona'], reading: ['Kitob o‘qish', 'bet'], study: ['Mavzu o‘rganish', 'mavzu'],
  writing: ['Yozma ish', 'dona'], memorize: ['Yodlash', 'dona'], test: ['Test', 'savol'],
  practice: ['Amaliy ish yoki loyiha', 'dona'], other: ['Boshqa', 'dona']
};
const extraKinds = Object.keys(KINDS).filter(k => k !== 'problems' && k !== 'reading');
const fill = (select, list) => select.replaceChildren(...list.map(([v, t]) => new Option(t, v)));
const subjects = SUBJECTS.map(s => [s, s]);
const workText = r => (r.items || []).map(x => `${KINDS[x.kind][0].toLowerCase()}: ${x.amount} ${KINDS[x.kind][1]}`).join(', ');

function delButton(key, id) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'del'; b.textContent = 'O‘chirish';
  b.onclick = async () => {
    if (!confirm('Rostdan ham o‘chirilsinmi?')) return;
    if (state.user) {
      await q(db.from(key === 'reports' ? 'daily_reports' : 'goals').delete().eq('id', id));
    } else {
      localStorage.setItem(key, JSON.stringify((await load(key)).filter(x => x.id !== id)));
    }
    await render();
  };
  return b;
}

function renderReports(reports) {
  let box = $('#report-list');
  if (!box) {
    box = document.createElement('ul');
    box.id = 'report-list';
    const title = document.createElement('h2');
    title.textContent = 'So‘nggi hisobotlar';
    $('#report-form').after(title, box);
  }
  box.replaceChildren(...[...reports].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10).map(r => {
    const li = document.createElement('li');
    li.textContent = `${r.date}, ${r.subject || 'Kimyo'}: ${r.problems} masala, ${pagesOf(r)} bet, ${r.minutes} daqiqa ${workText(r)} `;
    li.append(delButton('reports', r.id));
    return li;
  }));
}

export function progress(goal, all) {
  const reports = goal.subject ? all.filter(r => (r.subject || 'Kimyo') === goal.subject) : all;
  if (goal.type === 'weekly_hours') {
    const d = new Date();
    d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    const week = reports.filter(r => r.date >= localDate(d) && r.date <= localDate());
    return sum(week, r => r.minutes) / 60;
  }
  const inRange = reports.filter(r => r.date >= goal.created && (!goal.deadline || r.date <= goal.deadline));
  if (goal.type === 'problems') return sum(inRange, r => r.problems);
  if (goal.type === 'pages') return sum(inRange, pagesOf);
  if (goal.type === 'work') return sum(inRange.flatMap(r => r.items || []).filter(x => x.kind === goal.kind), x => x.amount);
  const name = goal.book.toLowerCase();
  return sum(reports.flatMap(r => r.readings).filter(x => x.book.toLowerCase() === name), x => x.pages);
}

function renderWorkCharts(reports, period) {
  let box = $('#work-charts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'work-charts';
    $('#chart-time').closest('figure').after(box);
  }
  box.replaceChildren();
  for (const kind of extraKinds) {
    const amount = r => sum((r.items || []).filter(x => x.kind === kind), x => x.amount);
    if (!reports.some(r => amount(r) > 0)) continue;
    const figure = document.createElement('figure');
    const caption = document.createElement('figcaption');
    const canvas = document.createElement('canvas');
    caption.textContent = `${KINDS[kind][0]} (${KINDS[kind][1]})`;
    figure.append(caption, canvas);
    box.append(figure);
    drawChart(canvas, reports, period, amount);
  }
}

export async function render() {
  const all = await load('reports');
  const only = $('#filter-subject').value;
  const reports = only ? all.filter(r => (r.subject || 'Kimyo') === only) : all;
  const goals = await load('goals');
  const books = new Set(reports.flatMap(r => r.readings.map(x => x.book.toLowerCase())).filter(Boolean));
  $('#stat-problems').textContent = sum(reports, r => r.problems);
  $('#stat-books').textContent = books.size;
  $('#stat-pages').textContent = sum(reports, pagesOf);
  $('#stat-days').textContent = new Set(reports.map(r => r.date)).size;
  $('#stat-last').textContent = reports.map(r => r.date).sort().at(-1) || 'Hali yo‘q';

  const names = { problems: 'masala', pages: 'bet', weekly_hours: 'soat (shu hafta)', book: 'bet' };
  $('#goal-list').replaceChildren(...goals.map(g => {
    const done = progress(g, all);
    const li = document.createElement('li');
    li.textContent = `${g.subject ? g.subject + '. ' : ''}${g.book ? g.book + ': ' : ''}${Math.round(done * 10) / 10} / ${g.target} ${g.type === 'work' ? KINDS[g.kind][1] + ' (' + KINDS[g.kind][0].toLowerCase() + ')' : names[g.type]}${g.deadline ? ', muddat ' + g.deadline : ''}`;
    const bar = document.createElement('progress');
    bar.max = g.target; bar.value = Math.min(done, g.target);
    li.append(bar, delButton('goals', g.id));
    return li;
  }));

  renderReports(reports);

  const period = $('#chart-period').value;
  drawChart($('#chart-problems'), reports, period, r => r.problems);
  drawChart($('#chart-pages'), reports, period, pagesOf);
  drawChart($('#chart-time'), reports, period, r => r.minutes);
  renderWorkCharts(reports, period);
}

export function initPersonal() {
  const form = $('#report-form');
  const goalForm = $('#goal-form').elements;
  fill(form.elements.subject, subjects);
  fill(goalForm.subject, [['', 'Barcha fanlar'], ...subjects]);
  fill($('#filter-subject'), [['', 'Barcha fanlar'], ...subjects]);
  for (const s of [$('.work-row select'), goalForm.kind]) fill(s, extraKinds.map(k => [k, KINDS[k][0]]));
  const row = $('#reading-list .reading-row').cloneNode(true);
  const workRow = $('.work-row').cloneNode(true);
  $('#add-work').onclick = () => $('#work-list').append(workRow.cloneNode(true));
  $('#filter-subject').onchange = render;
  form.elements.date.value = localDate();
  $('#add-reading').onclick = () => $('#reading-list').append(row.cloneNode(true));

  form.onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(form);
    const pages = f.getAll('pages');
    await add('reports', {
      date: f.get('date'),
      subject: f.get('subject'),
      items: f.getAll('kind').map((kind, i) => ({ kind, amount: Number(f.getAll('amount')[i]) }))
        .filter(x => x.amount),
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
    $('#work-list').replaceChildren(workRow.cloneNode(true));
    render();
  };

  $('#goal-form').onsubmit = async e => {
    e.preventDefault();
    const g = Object.fromEntries(new FormData(e.target));
    g.book = g.book.trim();
    if (g.type === 'book' && !g.book) return alert('Kitob nomini kiriting.');
    if (g.type !== 'book') g.book = '';
    g.subject = g.subject || null;
    g.kind = g.type === 'work' ? g.kind : null;
    await add('goals', { ...g, target: Number(g.target), created: localDate() });
    e.target.reset();
    render();
  };

  $('#chart-period').onchange = render;
  addEventListener('resize', render);
}
