// Hozircha brauzerda saqlaydi. Keyin shu funksiyalar Supabase'ga ulanadi.
export function load(key) {
  try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; }
}
export function add(key, item) {
  const list = load(key);
  list.push({ id: crypto.randomUUID(), ...item });
  try { localStorage.setItem(key, JSON.stringify(list)); }
  catch { alert('Ma’lumot saqlanmadi: brauzer xotirasi yopiq yoki to‘lgan.'); }
}
export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const sum = (list, fn) => list.reduce((t, x) => t + fn(x), 0);
export const pagesOf = r => sum(r.readings, x => x.pages);
