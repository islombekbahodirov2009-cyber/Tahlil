import { KINDS, progress } from './personal.js';
import { db } from './config.js';
import { state, q, load, localDate, sum, pagesOf, $, el, fullName } from './store.js';

export async function showChild() {
  const link = (await q(db.from('parent_links').select('student_id').eq('approved', true)))[0];
  if (!link) return void $('#child-teams').replaceChildren(el('p', 'Farzandingiz hali so‘rovni tasdiqlamagan.'));
  const id = link.student_id;
  const reports = await load('reports', id);
  const week = localDate(new Date(Date.now() - 6 * 864e5));
  $('#child-today').textContent = sum(reports.filter(r => r.date === localDate()), r => r.problems) + ' masala';
  $('#child-week').textContent = sum(reports.filter(r => r.date >= week), r => r.problems) + ' masala';
  $('#child-problems').textContent = sum(reports, r => r.problems);
  $('#child-pages').textContent = sum(reports, pagesOf);
  $('#child-time').textContent = Math.round(sum(reports, r => r.minutes) / 6) / 10 + ' soat';

  const goals = await load('goals', id);
  $('#child-goals').replaceChildren(...goals.map(g => {
    const done = Math.round(progress(g, reports) * 10) / 10;
    const unit = g.type === 'work' ? `${KINDS[g.kind][1]} (${KINDS[g.kind][0].toLowerCase()})`
      : { problems: 'masala', pages: 'bet', book: 'bet', weekly_hours: 'soat (shu hafta)' }[g.type];
    const bar = el('progress');
    bar.max = g.target; bar.value = Math.min(done, g.target);
    return el('li', `${g.subject || 'Barcha fanlar'}. ${g.book ? g.book + ': ' : ''}${done} / ${g.target} ${unit}${g.deadline ? ', muddat ' + g.deadline : ''}`, bar);
  }));

  const members = await q(db.from('team_members')
    .select('teams(id,name, teacher:profiles!teacher_id(first_name,last_name))').eq('student_id', id));
  const teamIds = members.map(m => m.teams.id);
  const tasks = (await q(db.from('tasks').select('*').order('due')))
    .filter(k => teamIds.includes(k.team_id) && (!k.student_id || k.student_id === id));
  const subs = await q(db.from('task_submissions').select('*').eq('student_id', id));
  const answer = k => subs.find(s => s.task_id === k.id);

  const subjectOf = r => r.subject || 'Kimyo';
  const names = [...new Set([...reports.map(subjectOf), ...tasks.map(k => k.subject)])].sort();
  const rows = names.map(name => {
    const own = reports.filter(r => subjectOf(r) === name);
    const list = tasks.filter(k => k.subject === name);
    const work = {};
    for (const x of own.flatMap(r => r.items || [])) work[x.kind] = (work[x.kind] || 0) + x.amount;
    const other = Object.entries(work).map(([k, n]) => `${KINDS[k][0].toLowerCase()}: ${n} ${KINDS[k][1]}`);
    return el('li', [`${name}: ${sum(own, r => r.problems)} masala`, `${sum(own, pagesOf)} bet`,
      `${sum(own, r => r.minutes)} daqiqa`, ...other,
      `vazifalar ${list.filter(k => answer(k)?.done).length}/${list.length}`].join(', '));
  });

  const teams = [];
  for (const { teams: t } of members) {
    const r = (await q(db.rpc('team_ranking', { t: t.id }))).find(x => x.student_id === id);
    teams.push(el('p', `${t.name}, ustoz ${fullName(t.teacher)}` +
      (r ? `: ${r.done}/${r.assigned} vazifa, ${r.place}-o‘rin` : '')));
    teams.push(el('ul', '', ...tasks.filter(k => k.team_id === t.id).map(k => {
      const x = answer(k);
      return el('li', `${k.subject}: ${k.title} (${KINDS[k.kind][0].toLowerCase()}${k.amount ? ', ' + k.amount + ' ' + k.unit : ''}), muddat ${k.due}: ${x ? (x.done ? 'bajarildi' : 'bajarilmadi') : 'javob yo‘q'}`);
    })));
  }

  const recent = reports.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7).map(r =>
    el('p', [`${r.date}, ${subjectOf(r)}: ${r.problems} masala`,
      ...r.readings.map(x => `${x.book} (${x.pages} bet)`),
      ...(r.items || []).map(x => `${KINDS[x.kind][0].toLowerCase()}: ${x.amount} ${KINDS[x.kind][1]}`),
      r.topics ? `mavzular: ${r.topics}` : ''].filter(Boolean).join(', ')));

  $('#child-teams').replaceChildren(...teams,
    el('h2', 'Fanlar bo‘yicha'), el('ul', '', ...rows),
    el('h2', 'Oxirgi hisobotlar'), ...recent);
}

export async function showRequests() {
  const list = await q(db.rpc('my_parent_requests'));
  $('#parent-requests').replaceChildren(...list.map(p => {
    const act = (text, query) => {
      const b = el('button', text);
      b.onclick = async () => { await q(query().eq('parent_id', p.parent_id).eq('student_id', state.user.id)); await showRequests(); };
      return b;
    };
    return el('li', `${p.full_name} (${p.email}) `,
      ...(p.approved ? [] : [act('Tasdiqlash', () => db.from('parent_links').update({ approved: true }))]),
      act(p.approved ? 'Uzish' : 'Rad etish', () => db.from('parent_links').delete()));
  }));
}

const childInput = el('input');
childInput.type = 'email';
childInput.required = true;
const childForm = el('form', '',
  el('label', 'Farzandingiz pochtasi', childInput),
  el('button', 'So‘rov yuborish'));
childForm.onsubmit = async e => {
  e.preventDefault();
  await q(db.rpc('request_child', { child_email: childInput.value.trim() }));
  childForm.reset();
  alert('Pochta to‘g‘ri bo‘lsa, so‘rov farzandingiz profilida chiqadi.');
};
$('#ota-ona h1').after(childForm);
