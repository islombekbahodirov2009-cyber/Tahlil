import { db } from './config.js';
import { state, q, migrate, $, $$ } from './store.js';
import { initPersonal, render } from './personal.js';
import { initTeams, showTeams, showTeam, showTeacher } from './teams.js';
import { showChild, showRequests } from './parent.js';

const teacher = () => ['teacher', 'teacher_student'].includes(state.profile?.role);
const parent = () => state.profile?.role === 'parent';

async function route() {
  const allowed = parent() ? ['ota-ona', 'profil']
    : ['shaxsiy', 'jamoaviy', ...(state.user ? ['jamoa', 'profil'] : []), ...(teacher() ? ['ustoz'] : [])];
  const hash = location.hash.slice(1);
  const id = allowed.includes(hash) ? hash : allowed[0];
  $$('.view').forEach(v => v.hidden = v.id !== id);
  $$('.site-header nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + id));
  if (id === 'shaxsiy') await render();
  if (id === 'jamoaviy' && state.user) await showTeams();
  if (id === 'jamoa') await showTeam();
  if (id === 'ustoz') await showTeacher();
  if (id === 'ota-ona') await showChild();
  if (id === 'profil') {
    const f = $('#profile-form').elements;
    for (const k of ['first_name', 'last_name', 'grade']) f[k].value = state.profile[k] ?? '';
    if (!parent()) await showRequests();
  }
}

async function setSession(session) {
  if (session?.user.id === state.user?.id && session) return;
  state.user = session?.user ?? null;
  state.profile = state.user
    ? await q(db.from('profiles').select('*').eq('id', state.user.id).single()) : null;
  $$('[data-auth="user"]').forEach(e => e.hidden = !state.user);
  $$('[data-role="teacher"]').forEach(e => e.hidden = !teacher());
  $$('[data-role="parent"]').forEach(e => e.hidden = !parent());
  $('a[href="#shaxsiy"]:not(.logo)').hidden = $('a[href="#jamoaviy"]').hidden = parent();
  $('#open-auth').hidden = !!state.user;
  $('#guest-note').hidden = !!state.user;
  $$('#join-form input, #join-form button').forEach(e => e.disabled = !state.user || state.profile.role === 'teacher');
  if (state.user && !parent()) await migrate();
  await route();
}

addEventListener('unhandledrejection', e => alert('Xato: ' + e.reason.message));
$('#open-auth').onclick = () => $('#auth-dialog').showModal();
const role = $('#role-select');
role.onchange = () => $$('#signup-form [data-for]').forEach(label => {
  const show = label.dataset.for.split(' ').includes(role.value);
  label.hidden = !show;
  label.querySelector('input').required = show;
});
$('#signup-form').onsubmit = async e => {
  e.preventDefault();
  const { email, password, ...data } = Object.fromEntries(new FormData(e.target));
  await q(db.auth.signUp({ email, password, options: { data, emailRedirectTo: location.origin + location.pathname } }));
  alert('Pochtangizga kelgan tasdiqlash havolasini bosing.');
  $('#auth-dialog').close();
};
$('#login-form').onsubmit = async e => {
  e.preventDefault();
  await q(db.auth.signInWithPassword(Object.fromEntries(new FormData(e.target))));
  $('#auth-dialog').close();
};
$('#sign-out').onclick = async () => { await db.auth.signOut(); location.hash = ''; location.reload(); };
$('#profile-form').onsubmit = async e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  await q(db.from('profiles').update({ ...d, grade: d.grade || null }).eq('id', state.user.id));
  Object.assign(state.profile, d);
  alert('Saqlandi.');
};

initPersonal();
initTeams();
role.onchange();
addEventListener('hashchange', route);
db.auth.onAuthStateChange((_, s) => setTimeout(() => setSession(s)));
route();
