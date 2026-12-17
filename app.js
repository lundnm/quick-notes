// Quick Notes v2 "Thought Stream". The owner's most-used app.
//
// DATA SAFETY FIRST (brief AC-3, principle 6):
// - Notes live under the SAME key as the deployed v1: `example-quick-notes:notes`,
//   an array of { id, text, at }, newest first. v2 writes that exact shape.
// - The pin lives in its own key, `example-quick-notes:pin`, so the old array
//   is never rewritten in a new format.
// - An unreadable notes value is copied to a backup key before anything else
//   is written, and if that backup can't be made, the app refuses to write.
// - Storage is written BEFORE any animation starts. The field is cleared only
//   after a successful write, so a failed save never loses the text.

const APP = 'example-quick-notes';
const NOTES_KEY = `${APP}:notes`;
const PIN_KEY = `${APP}:pin`;
const LIMIT = 500;

const $ = (id) => document.getElementById(id);
const HOME = { screen: 'home' };
const screens = [...document.querySelectorAll('[data-screen]')];

// ------------------------------------------------------------------ storage
let writable = true; // false when stored notes are unreadable and couldn't be backed up

function readNotes() {
  let raw;
  try { raw = localStorage.getItem(NOTES_KEY); } catch { return null; } // unknown, not empty
  if (raw === null) return [];
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) return v;
  } catch { /* fall through */ }
  // Unreadable: keep a copy so a later write can never destroy it.
  try {
    localStorage.setItem(`${NOTES_KEY}-backup-${Date.now()}`, raw);
    localStorage.removeItem(NOTES_KEY);
  } catch { writable = false; }
  return [];
}

function writeNotes(list) {
  if (!writable) return false;
  try { localStorage.setItem(NOTES_KEY, JSON.stringify(list)); return true; } catch { return false; }
}

function readPin() {
  try { return localStorage.getItem(PIN_KEY) || null; } catch { return null; }
}

function writePin(id) {
  try {
    if (id) localStorage.setItem(PIN_KEY, id); else localStorage.removeItem(PIN_KEY);
    return true;
  } catch { return false; }
}

const valid = (n) => n && typeof n === 'object' && typeof n.text === 'string';
const idOf = (n) => String(n.id ?? n.at);
const timeOf = (n) => (typeof n.at === 'number' ? n.at : Number(n.at) || 0);

// Raw array as stored (unknown entries are kept untouched), plus the pin.
let raw = readNotes() || [];
let pin = readPin();

// Display order: pinned first, then newest first.
function ordered() {
  const list = raw.filter(valid).slice().sort((a, b) => timeOf(b) - timeOf(a));
  const i = pin ? list.findIndex((n) => idOf(n) === pin) : -1;
  if (i > 0) list.unshift(list.splice(i, 1)[0]);
  return list;
}
const count = () => raw.filter(valid).length;
const find = (id) => raw.find((n) => valid(n) && idOf(n) === id);

function addNote(text) {
  const fresh = readNotes(); // re-read so we never write over newer data
  if (fresh === null) return null; // can't read storage: don't risk a write
  if (writable) raw = fresh;
  const now = Date.now();
  let id = now.toString(36);
  while (raw.some((n) => n && idOf(n) === id)) id += 'x';
  const next = [{ id, text, at: now }, ...raw];
  // Keep up to LIMIT; drop the oldest unpinned note only past it.
  while (next.length > LIMIT) {
    let oldest = -1;
    next.forEach((n, i) => {
      if (n && idOf(n) === pin) return;
      if (oldest < 0 || timeOf(n) < timeOf(next[oldest])) oldest = i;
    });
    if (oldest < 0) break;
    next.splice(oldest, 1);
  }
  if (!writeNotes(next)) return null;
  raw = next;
  return id;
}

function deleteNote(id) {
  const next = raw.filter((n) => !(n && idOf(n) === id));
  if (!writeNotes(next)) return false;
  raw = next;
  if (pin === id) { pin = null; writePin(null); }
  return true;
}

// ------------------------------------------------------------------ text helpers
function age(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60) || 1}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)}d ago`;
  return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function fullDate(ts) {
  return new Date(ts).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function speak(text) {
  try {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.onerror = () => {};
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch { /* speech is optional; the visible status is the equivalent */ }
}

// Status lines fade out, then are emptied so no invisible text stays in the
// layout (TEST_REPORT BUG-1: audit text-dark + off-centre title).
function setStatus(el, text, kind = 'good', hold = 2600) {
  clearTimeout(el._t);
  el.textContent = text;
  el.dataset.kind = kind;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  if (hold) {
    el._t = setTimeout(() => {
      el.classList.remove('show');
      el._t = setTimeout(() => { el.textContent = ''; delete el.dataset.kind; }, 260);
    }, hold);
  }
}

// ------------------------------------------------------------------ render
function renderHome() {
  const list = ordered();
  const top = list[0];
  const pinned = top && idOf(top) === pin;
  $('glance').classList.toggle('pinned', !!pinned);
  $('glance').classList.toggle('none', !top);
  $('glance-tag').textContent = top ? (pinned ? '◆ Pinned' : 'Latest') : '';
  $('glance-text').textContent = top ? top.text : 'No notes yet';
  $('glance-age').textContent = top ? age(timeOf(top)) : 'Your thoughts will land here';
  $('stream-count').textContent = String(list.length);
}

function renderStream() {
  const list = ordered();
  const ul = $('notes-list');
  ul.textContent = '';
  $('stream-title-count').textContent = `· ${list.length}`;
  const frag = document.createDocumentFragment();
  for (const n of list) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'card';
    b.id = `note-${idOf(n)}`;
    b.dataset.note = idOf(n);
    const isPin = idOf(n) === pin;
    if (isPin) b.classList.add('pinned');
    const tag = document.createElement('span');
    tag.className = 'card-meta';
    tag.textContent = (isPin ? '◆ Pinned · ' : '') + age(timeOf(n));
    const t = document.createElement('span');
    t.className = 'card-text';
    t.textContent = n.text;
    b.append(t, tag);
    li.append(b);
    frag.append(li);
  }
  ul.append(frag);
  $('empty').hidden = list.length > 0;
  ul.hidden = list.length === 0;
  cards = [...ul.querySelectorAll('.card')];
}

function renderDetail(state) {
  const n = find(state.id);
  $('detail-text').textContent = n ? n.text : 'This note was deleted.';
  $('detail-text').classList.toggle('short', !!n && n.text.length <= 90);
  $('detail-date').textContent = n ? fullDate(timeOf(n)) : 'Note';
  $('detail-pin').hidden = !(n && idOf(n) === pin);
  $('pin').textContent = n && idOf(n) === pin ? 'Unpin' : 'Pin';
  $('pin').hidden = !n;
  disarm();
  $('delete').hidden = !n;
  const reader = $('reader');
  reader.scrollTop = 0;
  // Only a long note makes the reader a focus stop (so arrows scroll it).
  requestAnimationFrame(() => {
    if (reader.scrollHeight > reader.clientHeight + 2) reader.tabIndex = 0; else reader.removeAttribute('tabindex');
  });
}

// ------------------------------------------------------------------ screens + history
let current = HOME;
let focusAfterDelete = -1;

function show(state) {
  current = state;
  for (const s of screens) s.hidden = s.dataset.screen !== state.screen;
  if (state.screen === 'home') renderHome();
  if (state.screen === 'stream') renderStream();
  if (state.screen === 'detail') renderDetail(state);
  const screen = screens.find((s) => s.dataset.screen === state.screen);
  let target = state.focus && document.getElementById(state.focus);
  if (!target && state.screen === 'stream' && cards.length) {
    target = cards[Math.max(0, Math.min(focusAfterDelete < 0 ? 0 : focusAfterDelete, cards.length - 1))];
  }
  focusAfterDelete = -1;
  if (!target && state.screen === 'detail') target = $('pin').hidden ? null : $('pin');
  if (!target) target = screen.querySelector('textarea, button:not([disabled]):not([hidden])');
  if (target) {
    target.focus({ preventScroll: true });
    if (target.classList.contains('card')) centerCard(target, false);
  }
  if (state.screen === 'stream') requestAnimationFrame(depth);
}

function go(screen, extra = {}) {
  // Remember which control opened the next screen so Back restores focus to it.
  history.replaceState({ ...history.state, focus: document.activeElement?.id || null }, '');
  history.pushState({ screen, ...extra }, '');
  show({ screen, ...extra });
}

window.addEventListener('popstate', (e) => show(e.state ?? HOME));

document.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-go]');
  if (nav) return go(nav.dataset.go);
  const card = e.target.closest('[data-note]');
  if (card) return go('detail', { id: card.dataset.note });
});

// ------------------------------------------------------------------ capture (AC-1, AC-2)
const field = $('note-text');
let inputTimer = 0;

function capture() {
  clearTimeout(inputTimer);
  const text = field.value.trim();
  field.classList.toggle('has-text', field.value !== '');
  if (!text) { if (field.value) field.value = ''; field.classList.remove('has-text'); return; }
  const id = addNote(text); // storage first, before any motion
  if (!id) {
    setStatus($('status'), 'Not saved', 'bad', 0);
    speak('Could not save');
    field.classList.add('has-text'); // text stays in the field
    return;
  }
  field.value = '';
  field.classList.remove('has-text');
  setStatus($('status'), 'Saved', 'good');
  speak('Note saved');
  renderHome();
  streak(text);
}

// The composer commits through `change` (and `input`). `change` saves at once;
// `input` alone saves after a short pause, in case a runtime only fires input.
field.addEventListener('change', capture);
field.addEventListener('input', () => {
  field.classList.toggle('has-text', field.value !== '');
  clearTimeout(inputTimer);
  inputTimer = setTimeout(capture, 900);
});

// ------------------------------------------------------------------ save streak (AC-9)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function streak(text) {
  const core = $('core'), btn = $('stream');
  const ripple = $('ripple');
  ripple.classList.remove('go'); void ripple.offsetWidth; ripple.classList.add('go');
  const cnt = $('stream-count');
  cnt.classList.remove('bump'); void cnt.offsetWidth; cnt.classList.add('bump');
  if (reduced || !Element.prototype.animate) return;
  const a = core.getBoundingClientRect(), b = btn.getBoundingClientRect();
  const g = document.createElement('div');
  g.className = 'ghost';
  g.setAttribute('aria-hidden', 'true');
  g.textContent = text;
  document.body.append(g);
  core.classList.add('streaking'); // the ghost is light too: hide the label it passes over
  const gr = g.getBoundingClientRect();
  const x0 = a.left + a.width / 2 - gr.width / 2, y0 = a.top + a.height / 2 - gr.height / 2;
  const dx = b.left + b.width / 2 - (x0 + gr.width / 2);
  const dy = b.top - (y0 + gr.height / 2) - gr.height * 0.05; // end just above the button
  g.style.left = `${x0}px`; g.style.top = `${y0}px`;
  const anim = g.animate([
    { opacity: 0, transform: 'translate(0,0) scale(0.86)' },
    { opacity: 1, transform: 'translate(0,0) scale(1)', offset: 0.22 },
    { opacity: 1, transform: 'translate(0,0) scale(1)', offset: 0.42 },
    { opacity: 0.85, transform: `translate(${dx}px, ${dy}px) scale(0.16, 0.1)`, offset: 0.9 },
    { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0.06, 0.04)` },
  ], { duration: 760, easing: 'cubic-bezier(.5,0,.2,1)' });
  const done = () => { g.remove(); core.classList.remove('streaking'); };
  anim.onfinish = done; anim.oncancel = done;
  setTimeout(done, 1200);
}

// ------------------------------------------------------------------ stream depth carousel (AC-5, AC-9)
let cards = [];
const tunnel = $('tunnel');

function centerCard(card, smooth = true) {
  const top = card.offsetTop - (tunnel.clientHeight - card.offsetHeight) / 2;
  tunnel.scrollTo({ top, behavior: smooth && !reduced ? 'smooth' : 'auto' });
}

let depthQueued = false;
function depth() {
  depthQueued = false;
  if (current.screen !== 'stream' || !cards.length) return;
  const mid = tunnel.scrollTop + tunnel.clientHeight / 2;
  const span = tunnel.clientHeight / 2 || 1;
  for (const c of cards) {
    const d = (c.offsetTop + c.offsetHeight / 2 - mid) / span; // -1..1 across the view
    const ad = Math.min(1.4, Math.abs(d));
    const key = Math.round(d * 40);
    if (c._k === key) continue;
    c._k = key;
    if (ad >= 1.4) { c.style.transform = 'scale(0.7)'; c.style.opacity = '0.25'; continue; }
    const s = 1 - 0.22 * ad;
    const rx = Math.max(-1, Math.min(1, d)) * -18;
    c.style.transform = `perspective(700px) rotateX(${rx.toFixed(1)}deg) scale(${s.toFixed(3)})`;
    c.style.opacity = (1 - 0.5 * ad).toFixed(2);
  }
}
const queueDepth = () => { if (!depthQueued) { depthQueued = true; requestAnimationFrame(depth); } };
tunnel.addEventListener('scroll', queueDepth, { passive: true });
$('notes-list').addEventListener('focusin', (e) => {
  const c = e.target.closest('.card');
  if (c) centerCard(c);
});

// ------------------------------------------------------------------ pin (AC-6)
$('pin').addEventListener('click', () => {
  const id = current.id;
  if (!find(id)) return;
  const next = pin === id ? null : id;
  if (!writePin(next)) { $('pin').textContent = 'Not saved'; return; }
  pin = next;
  renderDetail(current);
  $('pin').focus();
});

// ------------------------------------------------------------------ delete with confirmation (AC-7)
const del = $('delete');
function disarm() {
  del.classList.remove('armed');
  del.textContent = 'Delete';
}
del.addEventListener('click', () => {
  if (!del.classList.contains('armed')) {
    del.classList.add('armed');
    del.textContent = 'Confirm delete';
    return;
  }
  const id = current.id;
  const index = cards.findIndex((c) => c.dataset.note === id);
  if (!deleteNote(id)) { del.textContent = 'Not deleted'; return; }
  disarm();
  focusAfterDelete = index;
  // Drop the remembered focus (that card is gone) before going back.
  history.back();
  pendingStreamStatus = 'Deleted';
});
del.addEventListener('blur', disarm);
let pendingStreamStatus = '';
window.addEventListener('popstate', () => {
  if (pendingStreamStatus && current.screen === 'stream') setStatus($('stream-status'), pendingStreamStatus, 'warn');
  pendingStreamStatus = '';
});

// ------------------------------------------------------------------ viewport (calculator BUG-1 lesson)
// The glasses' WebView may report a tiny or late height. Take the largest any
// API reports; if it's still implausibly short, the display is square.
function fitViewport() {
  const de = document.documentElement, vv = window.visualViewport;
  const w = Math.max(window.innerWidth || 0, de.clientWidth || 0, (vv && vv.width) || 0);
  let h = Math.max(window.innerHeight || 0, de.clientHeight || 0, (vv && vv.height) || 0);
  if (!w) return;
  if (h < w * 0.6) h = w;
  de.style.setProperty('--app-h', `${Math.round(h)}px`);
  de.style.setProperty('--u', `${(Math.min(w, h) / 100).toFixed(2)}px`);
  queueDepth();
}
fitViewport();
addEventListener('resize', fitViewport);
addEventListener('load', fitViewport);
try { visualViewport.addEventListener('resize', fitViewport); } catch { /* optional */ }

// ------------------------------------------------------------------ lifecycle
// Pause all motion when hidden; refresh ages while visible.
let ageTimer = 0;
function onVisibility() {
  const hidden = document.hidden;
  document.documentElement.classList.toggle('paused', hidden);
  clearInterval(ageTimer);
  if (!hidden) {
    ageTimer = setInterval(() => { if (current.screen === 'home') renderHome(); }, 30000);
    if (current.screen === 'home') renderHome();
  }
}
document.addEventListener('visibilitychange', onVisibility);
// Another tab or a restart may have changed storage: pick it up.
addEventListener('storage', (e) => {
  if (e.key === NOTES_KEY || e.key === PIN_KEY) { raw = readNotes() || raw; pin = readPin(); if (current.screen === 'home') renderHome(); }
});

// Test hook for the Tester (read-only view of what the app believes).
window.quickNotes = Object.freeze({
  keys: { notes: NOTES_KEY, pin: PIN_KEY },
  limit: LIMIT,
  ordered: () => ordered().map((n) => ({ id: idOf(n), text: n.text, at: timeOf(n) })),
  pin: () => pin,
  writable: () => writable,
});

history.replaceState(HOME, '');
show(HOME);
onVisibility();

// Offline shell (AC-10). Scoped to this folder; caches are prefixed.
try {
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('./sw.js').catch(() => {});
} catch { /* unavailable */ }
