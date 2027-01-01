import { db } from './config.js';
import { state, q, $, $$, el, fullName } from './store.js';
import { SUBJECTS, KINDS } from './personal.js';
let team;
const mine = () => q(db.from('teams').select('*, teacher:profiles!teacher_id(first_name,last_name)'));
const title = k => `${k.subject}: ${k.title}`;

export async function showTeams() {
  const teams = await mine();
  $('#team-list').replaceChildren(...(teams.length ? teams.map(t => {
    const a = el('a', `${t.name} (№ ${t.number}), ustoz: ${fullName(t.teacher)}`);
    a.href = '#jamoa'; a.onclick = () => { team = t; };
    return el('li', '', a);
  }) : [el('li', 'Hali hech bir jamoaga kirmagansiz.')]));
}

export async function showTeam() {
  if (!team) return void (location.hash = 'jamoaviy');
  const own = team.teacher_id === state.user.id;
  $('#team-name').textContent = team.name;
  $('#team-info').textContent = `Jamoa raqami: ${team.number}. Ustoz: ${fullName(team.teacher)}.`;
  if (own) {
    const c = await q(db.from('team_codes').select('code').eq('team_id', team.id).single());
    $('#team-info').textContent += ` Qo‘shilish kodi: ${c.code}`;
  }
  $('[data-tab="settings"]').hidden = !own;
  $('#team-settings-form').elements.name.value = team.name;

  const tasks = await q(db.from('tasks').select('*').eq('team_id', team.id).order('due'));
  const subs = await q(db.from('task_submissions').select('*').eq('student_id', state.user.id));
  $('#task-list').replaceChildren(...tasks.map(k => {
    const card = $('#task-template').content.cloneNode(true);
    card.querySelector('.task-title').textContent = title(k);
    const s = subs.find(x => x.task_id === k.id);
    card.querySelector('.task-meta').textContent = `${KINDS[k.kind][0]}${k.amount ? ', ' + k.amount + ' ' + k.unit : ''}. Muddat: ${k.due}. ${k.note || ''} ` +
      (s ? `Javobingiz: ${s.done ? 'bajarildi' : 'bajarilmadi'}` : '');
    if (k.source) {
      const link = /^https?:\/\//.test(k.source);
      const src = el(link ? 'a' : 'span', link ? 'Manbani ochish' : `Manba: ${k.source}`);
      if (link) { src.href = k.source; src.target = '_blank'; src.rel = 'noopener'; }
      card.querySelector('.task-meta').after(el('p', '', src));
    }
    card.querySelectorAll('[data-status]').forEach(b => {
      b.disabled = own;
      b.onclick = async () => {
        await q(db.from('task_submissions').upsert(
          { task_id: k.id, student_id: state.user.id, done: b.dataset.status === 'done' }));
        await showTeam();
      };
    });
    return card;
  }));

  const members = await q(db.from('team_members').select('profiles(first_name,last_name,grade)').eq('team_id', team.id));
  $('#member-list').replaceChildren(...members.map(m =>
    el('li', `${fullName(m.profiles)}, ${m.profiles.grade ?? '?'}-sinf`)));
  const rank = await q(db.rpc('team_ranking', { t: team.id }));
  $('#ranking-body').replaceChildren(...rank.map(r => el('tr', '',
    ...[r.place, r.full_name, r.percent + '%', `${r.done}/${r.assigned}`, r.on_time].map(v => el('td', v)))));
  const total = rank.reduce((a, r) => a + Number(r.assigned), 0);
  const done = rank.reduce((a, r) => a + Number(r.done), 0);
  $('#team-total').textContent = total;
  $('#team-done').textContent = done;
  $('#team-missed').textContent = total - done;
  $('#team-percent').textContent = (total ? Math.round(done / total * 100) : 0) + '%';
}

export async function showTeacher() {
  const teams = (await mine()).filter(t => t.teacher_id === state.user.id);
  const select = $('#task-form').elements.team_id;
  const old = select.value;
  select.replaceChildren(...teams.map(t => new Option(t.name, t.id)));
  if (teams.some(t => t.id === old)) select.value = old;
  await fillStudents();
  const subs = teams.length ? await q(db.from('task_submissions')
    .select('done, submitted_at, profiles(first_name,last_name), tasks!inner(subject,title,team_id)')
    .in('tasks.team_id', teams.map(t => t.id)).order('submitted_at', { ascending: false })) : [];
  $('#submission-list').replaceChildren(...subs.map(s => el('li',
    `${fullName(s.profiles)}: ${title(s.tasks)}, ${s.done ? 'bajarildi' : 'bajarilmadi'} (${new Date(s.submitted_at).toLocaleString('uz')})`)));
}

async function fillStudents() {
  const form = $('#task-form');
  const id = form.elements.team_id.value;
  const list = id ? await q(db.from('team_members').select('student_id, profiles(first_name,last_name)').eq('team_id', id)) : [];
  form.elements.student_id.replaceChildren(new Option('Butun jamoaga', ''),
    ...list.map(m => new Option(fullName(m.profiles), m.student_id)));
}

export function initTeams() {
  const task = $('#task-form').elements;
  task.subject.replaceChildren(...SUBJECTS.map(s => new Option(s)));
  task.kind.replaceChildren(...Object.entries(KINDS).map(([v, [t]]) => new Option(t, v)));
  $('#create-team-form').onsubmit = async e => {
    e.preventDefault();
    const f = e.target.elements;
    const code = await q(db.rpc('create_team', { team_name: f.name.value.trim(), team_number: f.number.value.trim() }));
    $('#team-created').textContent = `Jamoa: ${f.name.value}, raqami: ${f.number.value}, kodi: ${code}`;
    e.target.reset(); await showTeams();
  };
  $('#join-form').onsubmit = async e => {
    e.preventDefault();
    const f = e.target.elements;
    const ok = await q(db.rpc('join_team', { team_number: f.number.value.trim(), join_code: f.code.value.trim() }));
    if (!ok) return alert('Raqam yoki kod noto‘g‘ri.');
    e.target.reset(); await showTeams();
  };
  $('#task-form').elements.team_id.onchange = fillStudents;
  $('#task-form').onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    await q(db.from('tasks').insert({ ...d, student_id: d.student_id || null, amount: d.amount || null, unit: d.unit.trim() || KINDS[d.kind][1] }));
    e.target.reset(); await showTeacher(); alert('Vazifa belgilandi.');
  };
  $('#team-settings-form').onsubmit = async e => {
    e.preventDefault();
    team.name = e.target.elements.name.value.trim();
    await q(db.from('teams').update({ name: team.name }).eq('id', team.id));
    await showTeam();
  };
  $$('[data-tab]').forEach(b => b.onclick = () =>
    $$('.tab-panel').forEach(p => p.hidden = p.id !== b.dataset.tab));
}
