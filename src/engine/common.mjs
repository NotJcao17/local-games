export const HOST = "local";
export const PASS = "-";
export const randomId = () => crypto.getRandomValues(new Uint32Array(4)).join("-");
export function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}

export function clean(value, max = 80) {
  return typeof value === "string" ? value.trim().replace(/[\u0000-\u001F\u007F]/g, "").slice(0, max) : "";
}

export function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

export function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function bounded(value, fallback, min, max) {
  if (value === "" || value === null || value === undefined) return fallback;
  const number = Number(value);
  return Number.isInteger(number) ? Math.max(min, Math.min(max, number)) : fallback;
}

export function inList(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

export function stage(match, name, now, seconds = 0) {
  match.stage = name;
  match.step++;
  match.deadline = seconds ? now + seconds * 1000 : 0;
  match.answers = {};
}

export function canClose(match, now) {
  return Boolean(match.deadline && now >= match.deadline);
}

export function nameOf(room, id) {
  return room.players.find(p => p.id === id)?.name ?? "—";
}

export function onlyHost(room, actor) {
  check(actor === room.host, "Solo el anfitrión puede hacer eso.", 403);
}

export function pluralTop(votes, weights = {}) {
  const totals = {};
  for (const [who, vote] of Object.entries(votes)) {
    if (!vote || vote === PASS) continue;
    totals[vote] = (totals[vote] ?? 0) + (weights[who] ?? 1);
  }
  const max = Math.max(0, ...Object.values(totals));
  return Object.keys(totals).filter(k => totals[k] === max);
}

export function answer(match, actor, value, pending) {
  check(pending.includes(actor), "Ya enviaste tu respuesta o no te toca.", 409);
  match.answers[actor] = value;
  return pending.length === 1;
}
