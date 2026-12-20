// Shared climbing crew data. One default crew for now; every row carries crew_id
// so a later gym or friend group is a filter, not a migration.
import { CLIMB_SCHEMA } from './climb-schema.mjs';

export const DEFAULT_CREW = 'default';
export const QUOTAS = { plansPerDay: 8, logsPerDay: 30, writesPerHour: 40, readsPerHour: 240, peoplePerPlan: 40 };

const BOULDER = ['VB', ...Array.from({ length: 15 }, (_, i) => `V${i}`)];

function ropeRank(grade) {
  const match = /^5\.(\d{1,2})([abcd])?$/.exec(grade);
  if (!match) return null;
  const number = Number(match[1]);
  if (!Number.isInteger(number) || number < 6 || number > 15) return null;
  if (number >= 15 && match[2] && match[2] !== 'a') return null;
  if (number < 10) return match[2] ? null : number * 10;
  const letter = match[2] ? { a: 1, b: 2, c: 3, d: 4 }[match[2]] : 0;
  return number * 10 + letter;
}

function ropeGrades() {
  const grades = [];
  for (let number = 6; number <= 9; number++) grades.push(`5.${number}`);
  for (let number = 10; number <= 14; number++) {
    grades.push(`5.${number}`);
    for (const letter of ['a', 'b', 'c', 'd']) grades.push(`5.${number}${letter}`);
  }
  grades.push('5.15', '5.15a');
  return grades.filter(grade => ropeRank(grade) != null).sort((a, b) => ropeRank(a) - ropeRank(b));
}

const ROPE = ropeGrades();
export const GRADE_LISTS = { boulder: BOULDER, rope: ROPE };

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const SCHEMA_STATEMENTS = CLIMB_SCHEMA.split(';').map(sql => sql.trim()).filter(Boolean);

function readBinding(env, key) {
  try {
    return env[key] || null;
  } catch {
    return null;
  }
}

export class ClimbError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function newId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const byte of bytes) out += ALPHABET[byte % ALPHABET.length];
  return out;
}

export function isDevice(id) {
  return typeof id === 'string' && /^[a-f0-9]{32}$/.test(id);
}

export function isPlanId(id) {
  return typeof id === 'string' && new RegExp(`^[${ALPHABET}]{8}$`).test(id);
}

export function pacificDay(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addDays(ymd, count) {
  const [year, month, day] = ymd.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function weekMonday(ymd) {
  const [year, month, day] = ymd.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = date.getUTCDay();
  date.setUTCDate(date.getUTCDate() - (weekday === 0 ? 6 : weekday - 1));
  return date.toISOString().slice(0, 10);
}

export function weekStreak(days, today) {
  const mondays = new Set(days.map(weekMonday));
  let cursor = weekMonday(today);
  if (!mondays.has(cursor)) {
    cursor = addDays(cursor, -7);
    if (!mondays.has(cursor)) return 0;
  }
  let count = 0;
  while (mondays.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -7);
  }
  return count;
}

export function isRealDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const [year, month, date] = day.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, date));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === date;
}

export function clockLabel(time) {
  const [hour, minute] = time.split(':').map(Number);
  const suffix = hour >= 12 ? 'pm' : 'am';
  const twelve = hour % 12 || 12;
  return minute ? `${twelve}:${String(minute).padStart(2, '0')}${suffix}` : `${twelve}${suffix}`;
}

export function weekdayName(ymd) {
  const [year, month, day] = ymd.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function longDate(ymd) {
  const [year, month, day] = ymd.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function shareSentence(name, place, day, time) {
  return `${name} is climbing at ${place} on ${weekdayName(day)} ${clockLabel(time)}, who's in?`;
}

export function typeLabel(type) {
  if (type === 'boulder') return 'Boulder';
  if (type === 'toprope') return 'Top rope';
  if (type === 'lead') return 'Lead';
  return type;
}

export function outcomeLabel(outcome) {
  return outcome === 'send' ? 'Sent' : 'Project';
}

export function kindLabel(kind) {
  return kind === 'crag' ? 'Crag' : 'Gym';
}

export function cleanPersonName(value) {
  const text = stripControls(value);
  if (!text || text.length > 40 || !/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .'-]*$/u.test(text)) return null;
  return text;
}

export function cleanPlaceName(value) {
  const text = stripControls(value);
  if (text.length < 2 || text.length > 80 || !/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .,'&()/:+-]*$/u.test(text)) return null;
  return text;
}

export function normalizePlace(name) {
  return name.normalize('NFKC').toLocaleLowerCase('en-US').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

function stripControls(value) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim();
}

function cleanKind(value) {
  if (value == null || value === '') return 'gym';
  if (value === 'gym' || value === 'crag') return value;
  return null;
}

function cleanTime(value) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(String(value ?? ''));
  return match ? `${match[1]}:${match[2]}` : null;
}

export function gradeRank(type, grade) {
  if (type === 'boulder') {
    const index = BOULDER.indexOf(grade);
    return index < 0 ? null : index;
  }
  if (type === 'toprope' || type === 'lead') return ropeRank(grade);
  return null;
}

function personFields(name, device) {
  const cleanName = cleanPersonName(name);
  if (!cleanName) throw new ClimbError('Enter a name, up to 40 letters.');
  if (!isDevice(device)) throw new ClimbError('Reload the page and try again.');
  return { name: cleanName, device };
}

function placeFields(place, kind) {
  const name = cleanPlaceName(place);
  if (!name) throw new ClimbError('Enter the gym or crag.');
  const clean = cleanKind(kind);
  if (!clean) throw new ClimbError('Choose gym or crag.');
  return { name, kind: clean, normalized: normalizePlace(name) };
}

function dayOrThrow(day) {
  if (!isRealDay(day)) throw new ClimbError('Enter a real day.');
  return day;
}

export function wrapD1(d1) {
  return {
    exec: sql => d1.exec(sql),
    prepare(sql) {
      return {
        bind(...params) {
          const stmt = params.length ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
          return {
            run: () => stmt.run(),
            all: async () => {
              const out = await stmt.all();
              return { results: out.results || [] };
            },
            first: () => stmt.first(),
          };
        },
      };
    },
  };
}

export function openClimbDb(env) {
  // A missing optional binding can throw when read. Do not use the binding
  // object as a WeakMap key: that throws on the Workers binding and the
  // request dies before any SQL runs.
  const d1 = readBinding(env, 'CLIMB_DB') || readBinding(env, 'CATALOG_DB');
  if (!d1 || typeof d1.prepare !== 'function') return null;
  return wrapD1(d1);
}

export async function ensureClimb(db) {
  if (!db.ready) {
    db.ready = (async () => {
      // D1's exec stops at the first newline, so "CREATE TABLE climb_crews (" is
      // all it sees and SQLite reports incomplete input. One flat statement each.
      for (const statement of SCHEMA_STATEMENTS) await db.exec(statement.replace(/\s+/g, ' '));
      await db.prepare(
        'INSERT OR IGNORE INTO climb_crews (id, slug, name, created_at) VALUES (?, ?, ?, ?)',
      ).bind(DEFAULT_CREW, 'crew', 'The crew', new Date().toISOString()).run();
    })().catch(err => {
      db.ready = null;
      throw err;
    });
  }
  await db.ready;
}

async function rows(db, sql, ...params) {
  const out = await db.prepare(sql).bind(...params).all();
  return out.results || [];
}

async function insertId(db, sql, params) {
  let last;
  for (let attempt = 0; attempt < 5; attempt++) {
    const id = newId();
    try {
      await db.prepare(sql).bind(id, ...params).run();
      return id;
    } catch (err) {
      last = err;
      if (!/unique/i.test(String(err && err.message))) throw err;
    }
  }
  throw last;
}

async function upsertPlace(db, fields, now) {
  await db.prepare(`INSERT INTO climb_places (id, crew_id, name, kind, normalized, last_used_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(crew_id, normalized) DO UPDATE SET
      kind = excluded.kind,
      last_used_at = excluded.last_used_at`).bind(newId(), DEFAULT_CREW, fields.name, fields.kind, fields.normalized, now).run();
  const row = await db.prepare('SELECT id, name FROM climb_places WHERE crew_id = ? AND normalized = ?').bind(DEFAULT_CREW, fields.normalized).first();
  if (!row) throw new ClimbError('The place could not be saved.', 500);
  const capitals = name => (name.match(/\p{Lu}/gu) || []).length;
  if (capitals(fields.name) > capitals(row.name)) {
    await db.prepare('UPDATE climb_places SET name = ? WHERE id = ?').bind(fields.name, row.id).run();
  }
  return row.id;
}

async function upsertRsvp(db, planId, name, device, now) {
  await db.prepare(`INSERT INTO climb_rsvps (plan_id, device_id, name, created_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(plan_id, device_id) DO UPDATE SET name = excluded.name`).bind(planId, device, name, now).run();
  await db.prepare('UPDATE climb_plans SET created_by_name = ? WHERE id = ? AND created_by_device = ?').bind(name, planId, device).run();
}

function presentPeople(list, device) {
  return list.filter(person => person.name).map(person => ({ name: person.name, you: Boolean(device) && person.device_id === device }));
}

function presentPlan(row, people, device) {
  return {
    id: row.id,
    day: row.day,
    time: row.time,
    dayLabel: longDate(row.day),
    timeLabel: clockLabel(row.time),
    place: row.place,
    kind: row.kind,
    kindLabel: kindLabel(row.kind),
    people: presentPeople(people, device),
    you: presentPeople(people, device).some(person => person.you),
    yours: Boolean(device) && row.created_by_device === device,
    past: false,
    shareText: shareSentence(row.created_by_name, row.place, row.day, row.time),
  };
}

async function peopleFor(db, ids) {
  if (!ids.length) return new Map();
  const marks = ids.map(() => '?').join(', ');
  const list = await rows(db, `SELECT plan_id, device_id, name, created_at FROM climb_rsvps WHERE plan_id IN (${marks}) ORDER BY created_at, name`, ...ids);
  const grouped = new Map();
  for (const person of list) {
    if (!grouped.has(person.plan_id)) grouped.set(person.plan_id, []);
    grouped.get(person.plan_id).push(person);
  }
  return grouped;
}

const PLAN_SELECT = `SELECT p.id, p.day, p.time, p.created_by_name, p.created_by_device, pl.name AS place, pl.kind
  FROM climb_plans p JOIN climb_places pl ON pl.id = p.place_id`;

export async function readPlan(db, id, device, today) {
  await ensureClimb(db);
  if (!isPlanId(id)) return null;
  const row = await db.prepare(`${PLAN_SELECT} WHERE p.id = ? AND p.crew_id = ?`).bind(id, DEFAULT_CREW).first();
  if (!row) return null;
  const grouped = await peopleFor(db, [id]);
  const plan = presentPlan(row, grouped.get(id) || [], device);
  plan.past = plan.day < today;
  return plan;
}

export async function readBoard(db, device, today) {
  await ensureClimb(db);
  const planRows = await rows(db, `${PLAN_SELECT} WHERE p.crew_id = ? AND p.day >= ? ORDER BY p.day, p.time, pl.name LIMIT 40`, DEFAULT_CREW, today);
  const grouped = await peopleFor(db, planRows.map(row => row.id));
  const plans = planRows.map(row => presentPlan(row, grouped.get(row.id) || [], device));
  const places = await rows(db, 'SELECT name, kind FROM climb_places WHERE crew_id = ? ORDER BY last_used_at DESC LIMIT 8', DEFAULT_CREW);
  const mine = device ? await rows(db, `SELECT l.id, l.climbed_on, l.grade, l.grade_rank, l.climb_type, l.outcome, l.created_at, pl.name AS place, pl.kind
    FROM climb_logs l JOIN climb_places pl ON pl.id = l.place_id
    WHERE l.crew_id = ? AND l.device_id = ? ORDER BY l.climbed_on DESC, l.created_at DESC LIMIT 500`, DEFAULT_CREW, device) : [];
  const month = today.slice(0, 7);
  const monthLogs = await rows(db, `SELECT device_id, name, climbed_on, outcome, grade, grade_rank, climb_type, created_at
    FROM climb_logs WHERE crew_id = ? AND climbed_on >= ? AND climbed_on <= ? LIMIT 2000`, DEFAULT_CREW, `${month}-01`, today);
  return {
    today,
    crew: { id: DEFAULT_CREW, slug: 'crew', name: 'The crew' },
    places: places.map(place => ({ name: place.name, kind: place.kind, kindLabel: kindLabel(place.kind) })),
    plans,
    you: device ? { ...summarize(mine, today), history: mine.slice(0, 12).map(presentLog) } : null,
    leaderboard: tally(monthLogs, device),
    grades: GRADE_LISTS,
  };
}

function presentLog(log) {
  return {
    id: log.id,
    day: log.climbed_on,
    dayLabel: longDate(log.climbed_on),
    place: log.place,
    kind: log.kind,
    kindLabel: kindLabel(log.kind),
    type: log.climb_type,
    typeLabel: typeLabel(log.climb_type),
    grade: log.grade,
    outcome: log.outcome,
    outcomeLabel: outcomeLabel(log.outcome),
  };
}

export function summarize(logs, today) {
  const month = today.slice(0, 7);
  const days = new Set();
  const monthDays = new Set();
  const hardest = { boulder: null, rope: null };
  for (const log of logs) {
    days.add(log.climbed_on);
    if (String(log.climbed_on).startsWith(month)) monthDays.add(log.climbed_on);
    if (log.outcome !== 'send') continue;
    const family = log.climb_type === 'boulder' ? 'boulder' : 'rope';
    if (!hardest[family] || log.grade_rank > hardest[family].grade_rank) hardest[family] = log;
  }
  return {
    streak: weekStreak([...days], today),
    sessions: monthDays.size,
    hardest: [hardest.boulder, hardest.rope].filter(Boolean).map(log => ({
      grade: log.grade,
      type: log.climb_type,
      label: `${log.grade} ${typeLabel(log.climb_type).toLowerCase()}`,
    })),
  };
}

function tally(logs, device) {
  const byDevice = new Map();
  for (const log of logs) {
    let row = byDevice.get(log.device_id);
    if (!row) {
      row = { name: log.name, latest: '', days: new Set(), sends: 0, boulder: null, rope: null, device: log.device_id };
      byDevice.set(log.device_id, row);
    }
    if (log.created_at >= row.latest) {
      row.latest = log.created_at;
      row.name = log.name;
    }
    row.days.add(log.climbed_on);
    if (log.outcome !== 'send') continue;
    row.sends += 1;
    const family = log.climb_type === 'boulder' ? 'boulder' : 'rope';
    if (!row[family] || log.grade_rank > row[family].grade_rank) row[family] = log;
  }
  const list = [...byDevice.values()].map(row => ({
    name: row.name,
    sessions: row.days.size,
    sends: row.sends,
    hardest: [row.boulder, row.rope].filter(Boolean).map(log => `${log.grade} ${typeLabel(log.climb_type).toLowerCase()}`).join(' · '),
    you: Boolean(device) && row.device === device,
    rank: 0,
  }));
  list.sort((a, b) => b.sends - a.sends || b.sessions - a.sessions || a.name.localeCompare(b.name));
  const ranked = list.filter(row => row.sends > 0 || row.you);
  ranked.forEach((row, index) => { row.rank = index + 1; });
  const top = ranked.slice(0, 8);
  if (device && !top.some(row => row.you)) {
    const mine = ranked.find(row => row.you);
    if (mine) top.push(mine);
  }
  return top;
}

async function findSlot(db, normalized, day, time) {
  return db.prepare(`SELECT p.id, p.place_id, p.created_by_device FROM climb_plans p
    JOIN climb_places pl ON pl.id = p.place_id
    WHERE p.crew_id = ? AND pl.normalized = ? AND p.day = ? AND p.time = ?`).bind(DEFAULT_CREW, normalized, day, time).first();
}

export async function createPlan(db, input, today) {
  await ensureClimb(db);
  const who = personFields(input.name, input.device);
  const where = placeFields(input.place, input.kind);
  const day = dayOrThrow(input.day);
  const time = cleanTime(input.time);
  if (!time) throw new ClimbError('Enter a time.');
  if (day < today) throw new ClimbError('Pick today or a coming day.');
  if (day > addDays(today, 120)) throw new ClimbError('Pick a day in the next few months.');
  const now = new Date().toISOString();
  const existing = await findSlot(db, where.normalized, day, time);
  if (existing) {
    await upsertPlace(db, where, now);
    await upsertRsvp(db, existing.id, who.name, who.device, now);
    return { plan: await readPlan(db, existing.id, who.device, today), joined: true };
  }
  const made = await db.prepare('SELECT COUNT(*) AS n FROM climb_plans WHERE crew_id = ? AND created_by_device = ? AND created_day = ?')
    .bind(DEFAULT_CREW, who.device, today).first();
  if (Number(made?.n || 0) >= QUOTAS.plansPerDay) throw new ClimbError('That is enough new sessions for today. Join one that is already up.');
  const placeId = await upsertPlace(db, where, now);
  const id = await insertId(db, `INSERT INTO climb_plans
    (id, crew_id, place_id, day, time, created_by_name, created_by_device, created_day, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [DEFAULT_CREW, placeId, day, time, who.name, who.device, today, now]);
  await upsertRsvp(db, id, who.name, who.device, now);
  return { plan: await readPlan(db, id, who.device, today), joined: false };
}

export async function joinPlan(db, id, input, today) {
  await ensureClimb(db);
  const who = personFields(input.name, input.device);
  const row = await db.prepare('SELECT id, day FROM climb_plans WHERE id = ? AND crew_id = ?').bind(id, DEFAULT_CREW).first();
  if (!row) throw new ClimbError('That session is already gone.', 404);
  if (row.day < today) throw new ClimbError('That session already happened.');
  const already = await db.prepare('SELECT 1 AS ok FROM climb_rsvps WHERE plan_id = ? AND device_id = ?').bind(id, who.device).first();
  const count = await db.prepare('SELECT COUNT(*) AS n FROM climb_rsvps WHERE plan_id = ?').bind(id).first();
  if (!already && Number(count?.n || 0) >= QUOTAS.peoplePerPlan) throw new ClimbError('This session is full.');
  await upsertRsvp(db, id, who.name, who.device, new Date().toISOString());
  return readPlan(db, id, who.device, today);
}

export async function leavePlan(db, id, device, today) {
  await ensureClimb(db);
  if (!isDevice(device)) throw new ClimbError('Reload the page and try again.');
  const row = await db.prepare('SELECT id FROM climb_plans WHERE id = ? AND crew_id = ?').bind(id, DEFAULT_CREW).first();
  if (!row) throw new ClimbError('That session is already gone.', 404);
  await db.prepare('DELETE FROM climb_rsvps WHERE plan_id = ? AND device_id = ?').bind(id, device).run();
  return readPlan(db, id, device, today);
}

export async function removePlan(db, id, device, admin) {
  await ensureClimb(db);
  const row = await db.prepare('SELECT created_by_device FROM climb_plans WHERE id = ? AND crew_id = ?').bind(id, DEFAULT_CREW).first();
  if (!row) throw new ClimbError('That session is already gone.', 404);
  if (!admin && row.created_by_device !== device) throw new ClimbError('Only the person who posted this can remove it.', 403);
  await db.prepare('DELETE FROM climb_rsvps WHERE plan_id = ?').bind(id).run();
  await db.prepare('DELETE FROM climb_plans WHERE id = ?').bind(id).run();
}

export async function createLog(db, input, today) {
  await ensureClimb(db);
  const who = personFields(input.name, input.device);
  const where = placeFields(input.place, input.kind);
  const day = dayOrThrow(input.day);
  if (day > today) throw new ClimbError('Pick today or a day that already happened.');
  if (day < addDays(today, -400)) throw new ClimbError('That day is too far back.');
  const type = input.type === 'boulder' || input.type === 'toprope' || input.type === 'lead' ? input.type : null;
  if (!type) throw new ClimbError('Choose boulder, top rope, or lead.');
  const outcome = input.outcome === 'send' || input.outcome === 'project' ? input.outcome : null;
  if (!outcome) throw new ClimbError('Mark it sent or still a project.');
  const rank = gradeRank(type, input.grade);
  if (rank == null) throw new ClimbError('Choose a grade.');
  const made = await db.prepare('SELECT COUNT(*) AS n FROM climb_logs WHERE crew_id = ? AND device_id = ? AND created_day = ?')
    .bind(DEFAULT_CREW, who.device, today).first();
  if (Number(made?.n || 0) >= QUOTAS.logsPerDay) throw new ClimbError('That is enough climbs for today.');
  const now = new Date().toISOString();
  const placeId = await upsertPlace(db, where, now);
  const id = await insertId(db, `INSERT INTO climb_logs
    (id, crew_id, device_id, name, place_id, climbed_on, grade, grade_rank, climb_type, outcome, created_day, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  [DEFAULT_CREW, who.device, who.name, placeId, day, input.grade, rank, type, outcome, today, now]);
  return id;
}

export async function removeLog(db, id, device, admin) {
  await ensureClimb(db);
  const row = await db.prepare('SELECT device_id FROM climb_logs WHERE id = ? AND crew_id = ?').bind(id, DEFAULT_CREW).first();
  if (!row) throw new ClimbError('That climb is already gone.', 404);
  if (!admin && row.device_id !== device) throw new ClimbError('Only the person who logged this can remove it.', 403);
  await db.prepare('DELETE FROM climb_logs WHERE id = ?').bind(id).run();
}

export async function adminLists(db) {
  await ensureClimb(db);
  const plans = await rows(db, `${PLAN_SELECT} WHERE p.crew_id = ? ORDER BY p.day DESC, p.time DESC LIMIT 40`, DEFAULT_CREW);
  const logs = await rows(db, `SELECT l.id, l.climbed_on, l.name, l.grade, l.climb_type, l.outcome, pl.name AS place
    FROM climb_logs l JOIN climb_places pl ON pl.id = l.place_id
    WHERE l.crew_id = ? ORDER BY l.created_at DESC LIMIT 40`, DEFAULT_CREW);
  return {
    plans: plans.map(plan => ({ id: plan.id, day: plan.day, time: plan.time, place: plan.place, name: plan.created_by_name })),
    logs: logs.map(log => ({
      id: log.id, day: log.climbed_on, place: log.place, name: log.name, grade: log.grade,
      type: log.climb_type, outcome: log.outcome,
    })),
  };
}

export async function takeLimit(db, bucket, max, windowMs, now = Date.now()) {
  await ensureClimb(db);
  await db.prepare('DELETE FROM climb_limits WHERE expires_at <= ?').bind(now).run();
  await db.prepare(`INSERT INTO climb_limits (bucket, n, expires_at) VALUES (?, 1, ?)
    ON CONFLICT(bucket) DO UPDATE SET
      n = CASE WHEN climb_limits.expires_at <= ? THEN 1 ELSE climb_limits.n + 1 END,
      expires_at = CASE WHEN climb_limits.expires_at <= ? THEN excluded.expires_at ELSE climb_limits.expires_at END`)
    .bind(bucket, now + windowMs, now, now).run();
  const row = await db.prepare('SELECT n FROM climb_limits WHERE bucket = ?').bind(bucket).first();
  return (row?.n || 1) <= max;
}
