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
  $('#child-goals').replaceChildren(...goals.map(g =>
    el('li', `${g.book || g.type}: maqsad ${g.target}, muddat ${g.deadline || 'yo‘q'}`)));
  const recent = reports.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7).map(r =>
    el('p', `${r.date}: ${r.problems} masala. ${r.readings.map(x => `${x.book} (${x.pages} bet)`).join(', ')}`));
  const members = await q(db.from('team_members')
    .select('teams(id,name, teacher:profiles!teacher_id(first_name,last_name))').eq('student_id', id));
  const tasks = await q(db.from('tasks').select('*').order('due'));
  const subs = await q(db.from('task_submissions').select('*').eq('student_id', id));
  const teams = [];
  for (const { teams: t } of members) {
    const r = (await q(db.rpc('team_ranking', { t: t.id }))).find(x => x.student_id === id);
    teams.push(el('p', `${t.name}, ustoz ${fullName(t.teacher)}: ${r.done}/${r.assigned} vazifa, ${r.place}-o‘rin`));
    teams.push(el('ul', '', ...tasks.filter(k => k.team_id === t.id && (!k.student_id || k.student_id === id)).map(k => {
      const x = subs.find(y => y.task_id === k.id);
      return el('li', `${k.olympiad} ${k.year ?? ''} ${k.problem ?? ''}-masala, muddat ${k.due}: ${x ? (x.done ? 'bajarildi' : 'bajarilmadi') : 'javob yo‘q'}`);
    })));
  }
  $('#child-teams').replaceChildren(...teams, el('h3', 'Oxirgi hisobotlar'), ...recent);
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
