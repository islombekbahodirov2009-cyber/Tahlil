import { db } from './config.js';
export const state = { user: null, profile: null };
export async function q(promise) {
  const { data, error } = await promise;
  if (error) throw new Error(error.message);
  return data;
}
const table = k => k === 'reports' ? 'daily_reports' : 'goals';
const local = k => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
export async function load(k, userId = state.user?.id) {
  return userId ? q(db.from(table(k)).select('*').eq('user_id', userId)) : local(k);
}
export async function add(k, item) {
  if (state.user) await q(db.from(table(k)).insert({ ...item, deadline: undefined, ...('deadline' in item && { deadline: item.deadline || null }) }));
  else localStorage.setItem(k, JSON.stringify([...local(k), { id: crypto.randomUUID(), ...item }]));
}
// Mehmon ma'lumotlarini hisobga ko'chirish
export async function migrate() {
  for (const k of ['reports', 'goals']) {
    const rows = local(k).map(({ id, ...r }) => ({ ...r, id, ...(k === 'goals' && { deadline: r.deadline || null }) }));
    if (!rows.length || !confirm(`Mehmon sifatidagi ${k === 'reports' ? 'hisobotlar' : 'maqsadlar'} hisobingizga ko‘chirilsinmi?`)) continue;
    await q(db.from(table(k)).insert(rows));
    localStorage.removeItem(k);
  }
}
export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const sum = (list, fn) => list.reduce((t, x) => t + fn(x), 0);
export const pagesOf = r => sum(r.readings, x => x.pages);
export const $ = s => document.querySelector(s);
export const $$ = s => document.querySelectorAll(s);
export function el(tag, text, ...kids) {
  const e = document.createElement(tag);
  e.textContent = text ?? '';
  e.append(...kids);
  return e;
}
export const fullName = p => p ? `${p.first_name} ${p.last_name}` : '';
