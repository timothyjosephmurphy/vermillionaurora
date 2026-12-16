const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const state = {
  device: '',
  name: '',
  editingName: true,
  tab: 'going',
  board: null,
  plan: null,
  planId: '',
  planMissing: false,
  pendingTitle: '',
  error: '',
  notice: '',
  busy: false,
  shareId: '',
  admin: '',
  tidy: null,
  tidyError: '',
};

const root = document.getElementById('climb-root');

function el(tag, props, children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children || []) {
    if (child == null || child === false) continue;
    node.append(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
  }
  return node;
}

function planIdFromPath() {
  const match = location.pathname.match(new RegExp(`^/climb/p/([${ALPHABET}]{8})/?$`));
  return match ? match[1] : '';
}

function loadIdentity() {
  try {
    state.name = localStorage.getItem('tjm-climb-name') || '';
    state.device = localStorage.getItem('tjm-climb-device') || '';
  } catch { /* private mode keeps the id in memory */ }
  if (!/^[a-f0-9]{32}$/.test(state.device)) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    state.device = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem('tjm-climb-device', state.device); } catch { /* ignore */ }
  }
  state.editingName = !cleanName(state.name);
}

function cleanName(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function rememberName(value) {
  state.name = value;
  const clean = cleanName(value);
  if (!clean) return;
  try { localStorage.setItem('tjm-climb-name', clean); } catch { /* ignore */ }
}

function nameValue() {
  const input = document.getElementById('climb-name');
  return cleanName(input ? input.value : state.name);
}

function requireName() {
  const name = nameValue();
  if (name) {
    rememberName(name);
    state.editingName = false;
    return name;
  }
  state.editingName = true;
  state.error = 'Enter your name first. It stays on this phone.';
  paint();
  document.getElementById('climb-name')?.focus();
  return '';
}

async function api(path, options = {}) {
  const headers = { accept: 'application/json', 'x-climb-device': state.device };
  if (options.body) headers['content-type'] = 'application/json';
  if (options.admin) headers['x-climb-admin'] = options.admin;
  const response = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Something went wrong.');
    error.status = response.status;
    throw error;
  }
  return data;
}

async function refresh() {
  const board = api('/climb/api/board');
  const plan = state.planId ? api(`/climb/api/plans/${state.planId}`).catch(error => {
    if (error.status === 404) return null;
    throw error;
  }) : Promise.resolve(null);
  const [nextBoard, nextPlan] = await Promise.all([board, plan]);
  state.board = nextBoard;
  state.plan = nextPlan;
  state.planMissing = Boolean(state.planId) && !nextPlan;
  paint();
}

async function act(work) {
  if (state.busy) return;
  state.busy = true;
  state.error = '';
  state.notice = '';
  paint();
  try {
    await work();
    await refresh();
  } catch (error) {
    state.error = error.message || 'Something went wrong.';
    state.notice = '';
    paint();
  } finally {
    state.busy = false;
    paint();
  }
}

function choice(name, legend, options, selected) {
  const field = el('fieldset', { class: 'climb-choice' }, [el('legend', {}, [legend])]);
  for (const option of options) {
    const input = el('input', { type: 'radio', name, value: option.value });
    if (option.value === selected) input.checked = true;
    const label = el('label', {}, [input, option.label]);
    input.addEventListener('change', () => {
      markChoice(field);
      if (name === 'log-type') fillGrades(true);
    });
    field.append(label);
  }
  markChoice(field);
  return field;
}

function markChoice(field) {
  for (const label of field.querySelectorAll('label')) {
    label.classList.toggle('is-on', Boolean(label.querySelector('input')?.checked));
  }
}

function chipRow(id, inputId, kindName) {
  const host = el('div', { class: 'climb-chips', id });
  host.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !host.contains(button)) return;
    const input = document.getElementById(inputId);
    if (input) input.value = button.dataset.place || '';
    const kind = document.querySelector(`input[name="${kindName}"][value="${button.dataset.kind}"]`);
    if (kind) {
      kind.checked = true;
      markChoice(kind.closest('fieldset'));
    }
    paintChips();
  });
  return host;
}

function hiddenWebsite(id) {
  return el('div', { class: 'climb-trap', 'aria-hidden': 'true' }, [
    el('label', { for: id }, ['Leave blank']),
    el('input', { id, name: 'website', tabindex: '-1', autocomplete: 'off' }),
  ]);
}

function buildShell() {
  const going = el('form', { id: 'going-form' }, [
    el('h2', {}, ['Add a session']),
    el('div', { class: 'climb-when' }, [
      el('label', { class: 'climb-field' }, [el('span', {}, ['Day']), el('input', { id: 'going-day', type: 'date', required: 'required' })]),
      el('label', { class: 'climb-field' }, [el('span', {}, ['Time']), el('input', { id: 'going-time', type: 'time', required: 'required', value: '18:00' })]),
    ]),
    el('div', { class: 'climb-field' }, [
      el('label', { for: 'going-place' }, [el('span', {}, ['Where'])]),
      chipRow('going-chips', 'going-place', 'going-kind'),
      el('input', { id: 'going-place', maxlength: '80', autocomplete: 'off', autocapitalize: 'words', required: 'required' }),
    ]),
    choice('going-kind', 'Gym or crag', [{ value: 'gym', label: 'Gym' }, { value: 'crag', label: 'Crag' }], 'gym'),
    hiddenWebsite('going-website'),
    el('button', { class: 'button button-solid climb-block', type: 'submit' }, ["I'm going"]),
    el('p', { class: 'climb-note' }, ['Times are Pacific, the way the crew talks about them.']),
  ]);
  going.addEventListener('submit', event => {
    event.preventDefault();
    const name = requireName();
    if (!name) return;
    const payload = {
      name,
      day: document.getElementById('going-day').value,
      time: document.getElementById('going-time').value,
      place: document.getElementById('going-place').value,
      kind: document.querySelector('input[name="going-kind"]:checked')?.value || 'gym',
      website: document.getElementById('going-website').value,
    };
    act(async () => {
      await api('/climb/api/plans', { method: 'POST', body: payload });
      state.notice = "You're on the list.";
    });
  });

  const log = el('form', { id: 'log-form' }, [
    el('div', { class: 'climb-field' }, [
      el('label', { for: 'log-place' }, [el('span', {}, ['Where'])]),
      chipRow('log-chips', 'log-place', 'log-kind'),
      el('input', { id: 'log-place', maxlength: '80', autocomplete: 'off', autocapitalize: 'words', required: 'required' }),
    ]),
    choice('log-kind', 'Gym or crag', [{ value: 'gym', label: 'Gym' }, { value: 'crag', label: 'Crag' }], 'gym'),
    el('label', { class: 'climb-field' }, [el('span', {}, ['Day']), el('input', { id: 'log-day', type: 'date', required: 'required' })]),
    choice('log-type', 'Type', [
      { value: 'boulder', label: 'Boulder' },
      { value: 'toprope', label: 'Top rope' },
      { value: 'lead', label: 'Lead' },
    ], 'boulder'),
    el('label', { class: 'climb-field' }, [
      el('span', {}, ['Grade']),
      el('select', { id: 'log-grade', required: 'required' }, [el('option', { value: '' }, ['Choose a grade'])]),
    ]),
    choice('log-outcome', 'How it went', [{ value: 'send', label: 'Sent' }, { value: 'project', label: 'Project' }], 'send'),
    hiddenWebsite('log-website'),
    el('button', { class: 'button button-solid climb-block', type: 'submit' }, ['Save climb']),
  ]);
  log.addEventListener('submit', event => {
    event.preventDefault();
    const name = requireName();
    if (!name) return;
    const type = document.querySelector('input[name="log-type"]:checked')?.value || 'boulder';
    const payload = {
      name,
      place: document.getElementById('log-place').value,
      kind: document.querySelector('input[name="log-kind"]:checked')?.value || 'gym',
      day: document.getElementById('log-day').value,
      type,
      grade: document.getElementById('log-grade').value,
      outcome: document.querySelector('input[name="log-outcome"]:checked')?.value || 'send',
      website: document.getElementById('log-website').value,
    };
    act(async () => {
      await api('/climb/api/logs', { method: 'POST', body: payload });
      state.notice = 'Saved.';
      state.tab = 'progress';
    });
  });

  const tidy = el('details', { class: 'climb-tidy' }, [
    el('summary', {}, ['Remove a listing']),
    el('p', { class: 'climb-note' }, ['You can remove a session or a climb you added. The passphrase clears anyone\'s.']),
    el('form', { id: 'tidy-form' }, [
      el('label', { class: 'climb-field' }, [
        el('span', {}, ['Admin passphrase']),
        el('input', { id: 'tidy-pass', type: 'password', maxlength: '200', autocomplete: 'current-password' }),
      ]),
      el('button', { class: 'button button-ghost', type: 'submit' }, ['Show everything']),
    ]),
    el('p', { id: 'tidy-note', class: 'climb-note' }),
    el('div', { id: 'tidy-list' }),
  ]);
  tidy.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    state.admin = document.getElementById('tidy-pass').value;
    act(async () => {
      try {
        state.tidy = await api('/climb/api/admin', { admin: state.admin });
        state.tidyError = state.tidy.configured
          ? ''
          : 'No admin passphrase is set, so only the person who added a listing can remove it. Set CLIMB_ADMIN_SECRET on the vermillionaurora worker to remove anything.';
      } catch (error) {
        state.tidy = null;
        state.tidyError = error.message;
        throw error;
      }
    });
  });

  root.replaceChildren(
    el('p', { class: 'eyebrow dark' }, ['Climbing crew']),
    el('h1', { id: 'climb-title' }),
    el('p', { id: 'climb-lede', class: 'climb-lede' }),
    el('div', { id: 'climb-alert' }),
    el('div', { id: 'climb-identity' }),
    el('div', { id: 'climb-hero' }),
    el('div', { class: 'climb-tabs', role: 'tablist', 'aria-label': 'Climbing crew' }, [
      tabButton('going', 'Going'),
      tabButton('log', 'Log a climb'),
      tabButton('progress', 'My climbing'),
    ]),
    el('section', { id: 'panel-going', role: 'tabpanel' }, [el('div', { id: 'going-list' }), going]),
    el('section', { id: 'panel-log', role: 'tabpanel' }, [log]),
    el('section', { id: 'panel-progress', role: 'tabpanel' }, [el('div', { id: 'progress-body' }), tidy]),
  );
  paint();
}

function tabButton(id, label) {
  const button = el('button', { type: 'button', role: 'tab', id: `tab-${id}`, 'aria-controls': `panel-${id}` }, [label]);
  button.addEventListener('click', () => {
    state.tab = id;
    paint();
  });
  return button;
}

function paint() {
  if (!document.getElementById('climb-title')) return;
  document.getElementById('climb-title').textContent = titleText();
  document.getElementById('climb-lede').textContent = ledeText();
  const alert = document.getElementById('climb-alert');
  alert.replaceChildren();
  if (state.error) alert.append(el('p', { class: 'climb-alert', role: 'alert' }, [state.error]));
  else if (state.notice) alert.append(el('p', { class: 'climb-status', role: 'status' }, [state.notice]));
  paintIdentity();
  paintHero();
  for (const id of ['going', 'log', 'progress']) {
    const tab = document.getElementById(`tab-${id}`);
    const panel = document.getElementById(`panel-${id}`);
    const on = state.tab === id;
    tab.setAttribute('aria-selected', on ? 'true' : 'false');
    panel.hidden = !on;
  }
  paintList();
  paintChips();
  fillDefaults();
  fillGrades(false);
  paintProgress();
  paintTidy();
  for (const button of root.querySelectorAll('button, input, select')) button.disabled = state.busy && button.type !== 'radio';
}

function titleText() {
  if (state.plan?.share?.text) return state.plan.share.text;
  if (state.planMissing) return 'This climb was removed';
  if (state.planId && !state.board) return state.pendingTitle || 'Climbing crew';
  return 'Climbing crew';
}

function ledeText() {
  if (state.plan) return state.plan.past ? 'This session already happened.' : 'One tap if you are in. Your name stays on this phone.';
  if (state.planMissing) return 'It may have been removed. The rest of the crew list is below.';
  return 'Who is going, and a light log of what you climbed. Your name stays on this phone.';
}

function paintIdentity() {
  const host = document.getElementById('climb-identity');
  const current = document.getElementById('climb-name');
  if (current && document.activeElement === current) return;
  host.replaceChildren();
  if (state.editingName || !cleanName(state.name)) {
    const input = el('input', {
      id: 'climb-name', maxlength: '40', autocomplete: 'name', autocapitalize: 'words', placeholder: 'Your name', 'aria-label': 'Your name',
    });
    input.value = state.name || '';
    input.addEventListener('input', () => rememberName(input.value));
    host.append(el('label', { class: 'climb-field' }, [el('span', {}, ['Your name']), input]));
    return;
  }
  const line = el('p', { class: 'climb-as' }, ['Climbing as ', el('strong', {}, [cleanName(state.name)])]);
  const button = el('button', { type: 'button', class: 'climb-name-button' }, ['Change']);
  button.addEventListener('click', () => {
    state.editingName = true;
    paint();
    document.getElementById('climb-name')?.focus();
  });
  line.append(button);
  host.append(line);
}

function peopleLine(people) {
  const line = el('p', { class: 'climb-people' });
  if (!people.length) {
    line.textContent = 'No one yet';
    return line;
  }
  people.forEach((person, index) => {
    if (index) line.append(index === people.length - 1 ? ' and ' : ', ');
    line.append(person.you ? el('strong', {}, [person.name]) : person.name);
  });
  return line;
}

function shareBox(plan) {
  const box = el('div', { class: 'climb-share' });
  const url = plan.share?.url || '';
  const text = plan.share?.text || '';
  const links = [
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`],
    ['WhatsApp', `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`],
    ['X', `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`],
  ];
  for (const [label, href] of links) {
    box.append(el('a', { class: 'button button-ghost', href, target: '_blank', rel: 'noopener noreferrer' }, [label]));
  }
  const copy = el('button', { type: 'button', class: 'button button-ghost' }, ['Copy link']);
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(url);
      copy.textContent = 'Copied';
    } catch {
      const field = el('input', { readonly: 'readonly', value: url, 'aria-label': 'Plan link' });
      copy.after(field);
      field.focus();
      field.select();
    }
  });
  box.append(copy);
  return box;
}

function planCard(plan, hero) {
  const card = el('article', { class: hero ? 'climb-hero' : 'climb-card' });
  if (!hero) card.append(el('p', { class: 'climb-time' }, [`${plan.timeLabel} · ${plan.kindLabel}`]));
  else card.append(el('p', { class: 'climb-time' }, [`${plan.dayLabel} · ${plan.timeLabel}`]), el('p', { class: 'climb-kind' }, [plan.place, ' · ', plan.kindLabel]));
  card.append(peopleLine(plan.people || []));
  if (plan.you) card.append(el('p', { class: 'climb-you' }, ["You're in"]));
  const actions = el('div', { class: 'climb-actions' });
  if (!plan.past) {
    const primary = el('button', { type: 'button', class: plan.you ? 'button button-ghost' : 'button button-solid' }, [plan.you ? "Can't make it" : "I'm in"]);
    primary.addEventListener('click', () => {
      if (plan.you) {
        act(async () => {
          await api(`/climb/api/plans/${plan.id}/out`, { method: 'POST', body: { website: '' } });
          state.notice = "You're off that session.";
        });
        return;
      }
      const name = requireName();
      if (!name) return;
      act(async () => {
        await api(`/climb/api/plans/${plan.id}/in`, { method: 'POST', body: { name, website: '' } });
        state.notice = "You're on the list.";
      });
    });
    actions.append(primary);
  }
  const share = el('button', { type: 'button', class: 'button button-ghost' }, ['Share']);
  share.addEventListener('click', () => {
    state.shareId = state.shareId === plan.id ? '' : plan.id;
    paint();
  });
  actions.append(share);
  card.append(actions);
  if (state.shareId === plan.id) card.append(shareBox(plan));
  if (plan.yours) {
    const remove = el('button', { type: 'button', class: 'climb-text' }, ['Remove plan']);
    remove.addEventListener('click', () => {
      act(async () => {
        await api(`/climb/api/plans/${plan.id}`, { method: 'DELETE' });
        state.notice = 'Removed.';
        if (state.planId === plan.id) state.planMissing = true;
      });
    });
    card.append(remove);
  }
  return card;
}

function paintHero() {
  const host = document.getElementById('climb-hero');
  host.replaceChildren();
  if (state.plan) host.append(planCard(state.plan, true));
}

function paintList() {
  const host = document.getElementById('going-list');
  host.replaceChildren();
  const plans = (state.board?.plans || []).filter(plan => plan.id !== state.planId);
  if (!state.board) {
    if (!state.error) host.append(el('p', { class: 'climb-note' }, ['Loading the crew…']));
    return;
  }
  if (!plans.length) {
    host.append(el('p', { class: 'climb-note' }, [state.plan ? 'Nothing else is coming up.' : 'No sessions yet. Add a day, a time, and a place.']));
    return;
  }
  let lastDay = '';
  for (const plan of plans) {
    if (plan.day !== lastDay) {
      host.append(el('h2', {}, [plan.dayLabel]));
      lastDay = plan.day;
    }
    const previous = host.lastElementChild;
    const samePlace = previous?.dataset.place === plan.place && previous?.dataset.day === plan.day;
    let group = samePlace ? previous : el('section', { class: 'climb-place-group' });
    if (!samePlace) {
      group.dataset.place = plan.place;
      group.dataset.day = plan.day;
      group.append(el('h3', {}, [plan.place]));
      host.append(group);
    }
    group.append(planCard(plan, false));
  }
}

function paintChips() {
  fillChipHost('going-chips', 'going-place');
  fillChipHost('log-chips', 'log-place');
}

function fillChipHost(hostId, inputId) {
  const host = document.getElementById(hostId);
  if (!host) return;
  const current = document.getElementById(inputId)?.value || '';
  host.replaceChildren();
  for (const place of state.board?.places || []) {
    const button = el('button', { type: 'button', class: 'climb-chip', 'data-place': place.name, 'data-kind': place.kind }, [place.name]);
    if (current === place.name) button.setAttribute('aria-pressed', 'true');
    host.append(button);
  }
}

function fillDefaults() {
  const today = state.board?.today;
  if (!today) return;
  for (const id of ['going-day', 'log-day']) {
    const input = document.getElementById(id);
    if (input && !input.dataset.filled) {
      input.value = today;
      input.dataset.filled = '1';
    }
  }
}

function fillGrades(reset) {
  const select = document.getElementById('log-grade');
  const grades = state.board?.grades;
  if (!select || !grades) return;
  const type = document.querySelector('input[name="log-type"]:checked')?.value || 'boulder';
  if (!reset && select.dataset.type === type && select.options.length > 1) return;
  const previous = reset ? '' : select.value;
  const list = type === 'boulder' ? grades.boulder : grades.rope;
  select.replaceChildren(el('option', { value: '' }, ['Choose a grade']));
  for (const grade of list || []) select.append(el('option', { value: grade }, [grade]));
  select.value = previous && [...select.options].some(option => option.value === previous) ? previous : '';
  select.dataset.type = type;
}

function paintProgress() {
  const host = document.getElementById('progress-body');
  if (!host) return;
  host.replaceChildren();
  const you = state.board?.you;
  if (!you) {
    host.append(el('p', { class: 'climb-note' }, ['Log a climb after a session and your streak shows up here.']));
    return;
  }
  const stats = el('div', { class: 'climb-stats' });
  stats.append(stat(String(you.streak), you.streak === 1 ? 'week in a row' : 'weeks in a row'));
  stats.append(stat(String(you.sessions), 'sessions this month'));
  if (you.hardest?.length) {
    for (const send of you.hardest) stats.append(stat(send.grade, `hardest ${send.label.replace(send.grade, '').trim()}`));
  } else stats.append(stat('—', 'hardest send'));
  host.append(stats, el('h2', {}, ['Your climbs']));
  if (!you.history?.length) host.append(el('p', { class: 'climb-note' }, ['Nothing logged yet.']));
  else {
    const list = el('div', { class: 'climb-list' });
    for (const log of you.history) {
      const row = el('article', { class: 'climb-row' }, [
        el('p', {}, [log.dayLabel, ' · ', log.place]),
        el('p', { class: 'climb-meta' }, [`${log.grade} ${log.typeLabel.toLowerCase()} · ${log.outcomeLabel}`]),
      ]);
      const remove = el('button', { type: 'button', class: 'climb-text' }, ['Remove']);
      remove.addEventListener('click', () => {
        act(async () => {
          await api(`/climb/api/logs/${log.id}`, { method: 'DELETE' });
          state.notice = 'Removed.';
        });
      });
      row.append(remove);
      list.append(row);
    }
    host.append(list);
  }
  host.append(el('h2', {}, ['Crew this month']));
  const board = state.board?.leaderboard || [];
  if (!board.length) {
    host.append(el('p', { class: 'climb-note' }, ['No climbs logged this month yet.']));
    return;
  }
  const items = el('ol', { class: 'climb-board' });
  board.forEach((row, index) => {
    const item = el('li', { class: row.you ? 'climb-row you' : 'climb-row' }, [
      el('p', {}, [el('span', { class: 'climb-rank' }, [`${row.rank || index + 1}`]), row.name]),
      el('p', { class: 'climb-meta' }, [
        `${row.sends} ${row.sends === 1 ? 'send' : 'sends'} · ${row.sessions} ${row.sessions === 1 ? 'session' : 'sessions'}`,
        row.hardest ? ` · ${row.hardest}` : '',
      ]),
    ]);
    items.append(item);
  });
  host.append(items);
}

function stat(value, caption) {
  return el('article', { class: 'climb-stat' }, [el('b', {}, [value]), el('span', {}, [caption])]);
}

function paintTidy() {
  const note = document.getElementById('tidy-note');
  const list = document.getElementById('tidy-list');
  if (!note || !list) return;
  note.textContent = state.tidyError || '';
  list.replaceChildren();
  if (!state.tidy?.configured) return;
  for (const plan of state.tidy.plans || []) list.append(tidyRow(`${plan.name} · ${plan.place} · ${plan.day} ${plan.time}`, () => deleteTidy(`/climb/api/plans/${plan.id}`)));
  for (const log of state.tidy.logs || []) list.append(tidyRow(`${log.name} · ${log.place} · ${log.grade} ${log.type}`, () => deleteTidy(`/climb/api/logs/${log.id}`)));
  if (!(state.tidy.plans || []).length && !(state.tidy.logs || []).length) list.append(el('p', { class: 'climb-note' }, ['Nothing to remove.']));
}

function tidyRow(label, onRemove) {
  const row = el('article', { class: 'climb-row' }, [el('p', {}, [label])]);
  const button = el('button', { type: 'button', class: 'climb-text' }, ['Delete']);
  button.addEventListener('click', onRemove);
  row.append(button);
  return row;
}

function deleteTidy(path) {
  act(async () => {
    await api(path, { method: 'DELETE', admin: state.admin });
    state.notice = 'Removed.';
    state.tidy = await api('/climb/api/admin', { admin: state.admin });
    state.tidyError = '';
  });
}

loadIdentity();
state.planId = planIdFromPath() || root?.dataset.plan || '';
state.planMissing = root?.dataset.missing === '1';
state.pendingTitle = root?.querySelector('h1')?.textContent?.trim() || '';
buildShell();
refresh().catch(error => {
  state.error = error.message || 'The crew list is unavailable right now.';
  paint();
});
