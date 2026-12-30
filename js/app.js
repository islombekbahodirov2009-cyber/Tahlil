import { initPersonal, render } from './personal.js';

const $$ = s => document.querySelectorAll(s);
const guestViews = ['shaxsiy', 'jamoaviy'];

function route() {
  const hash = location.hash.slice(1);
  const id = guestViews.includes(hash) ? hash : 'shaxsiy';
  $$('.view').forEach(v => v.hidden = v.id !== id);
  $$('.site-header nav a').forEach(a =>
    a.toggleAttribute('aria-current', a.hash === '#' + id));
  if (id === 'shaxsiy') render();
}

const dialog = document.querySelector('#auth-dialog');
document.querySelector('#open-auth').onclick = () => dialog.showModal();

const role = document.querySelector('#role-select');
role.onchange = () => {
  $$('#signup-form [data-for]').forEach(label => {
    const show = label.dataset.for.split(' ').includes(role.value);
    label.hidden = !show;
    label.querySelector('input').required = show;
  });
};

for (const id of ['#login-form', '#signup-form']) {
  document.querySelector(id).onsubmit = e => {
    e.preventDefault();
    alert('Hisoblar Supabase ulangandan keyin ishlaydi.');
  };
}

// Mehmon jamoaga qo‘shila olmaydi
$$('#join-form input, #join-form button').forEach(el => el.disabled = true);
document.querySelector('#join-form').insertAdjacentHTML('beforebegin',
  '<p>Jamoaga kirish uchun ro‘yxatdan o‘ting.</p>');

initPersonal();
role.onchange();
addEventListener('hashchange', route);
route();
