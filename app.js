// Quick Notes: example fixture for the studio. It exercises spatial nav,
// the system text composer, history-based Back (max depth 3), speech,
// storage and a scrolling list.

const APP = 'example-quick-notes';

const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(`${APP}:${key}`);
      return v === null ? fallback : JSON.parse(v);
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`${APP}:${key}`, JSON.stringify(value)); return true; } catch { return false; }
  },
};

const $ = (id) => document.getElementById(id);
const HOME = { screen: 'home' };
const screens = [...document.querySelectorAll('[data-screen]')];
let notes = store.get('notes', []);
let flash = '';

function speak(text) {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.onerror = () => {};
  speechSynthesis.speak(u);
}

function when(ts) {
  const d = new Date(ts);
  return d.toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
}

function render(state) {
  if (state.screen === 'home') {
    $('recent-count').textContent = notes.length ? String(notes.length) : '';
    $('status').textContent = flash;
    flash = '';
  }
  if (state.screen === 'editor') {
    $('note-text').value = '';
    $('save').disabled = true;
  }
  if (state.screen === 'recent') {
    const list = $('notes-list');
    list.innerHTML = '';
    for (const n of notes) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      b.id = `note-${n.id}`;
      b.dataset.note = n.id;
      b.textContent = n.text.length > 42 ? n.text.slice(0, 40) + '…' : n.text;
      li.append(b);
      list.append(li);
    }
    $('empty').hidden = notes.length > 0;
    list.hidden = notes.length === 0;
  }
  if (state.screen === 'detail') {
    const n = notes.find((x) => x.id === state.id);
    $('detail-text').textContent = n ? n.text : 'This note was deleted.';
    $('detail-date').textContent = n ? when(n.at) : '';
    $('delete').hidden = !n;
  }
}

function show(state) {
  for (const s of screens) s.hidden = s.dataset.screen !== state.screen;
  render(state);
  const screen = screens.find((s) => s.dataset.screen === state.screen);
  const target = (state.focus && document.getElementById(state.focus)) ||
    screen.querySelector('button:not([disabled]):not([hidden]), textarea, input');
  if (target) target.focus();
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
  const noteBtn = e.target.closest('[data-note]');
  if (noteBtn) return go('detail', { id: noteBtn.dataset.note });
});

$('note-text').addEventListener('input', () => {
  $('save').disabled = $('note-text').value.trim() === '';
});

$('save').addEventListener('click', () => {
  const text = $('note-text').value.trim();
  if (!text) return;
  notes.unshift({ id: Date.now().toString(36), text, at: Date.now() });
  notes = notes.slice(0, 50);
  const ok = store.set('notes', notes);
  flash = ok ? 'Saved' : 'Could not save on this device';
  speak(ok ? 'Note saved' : 'Could not save');
  history.back();
});

$('delete').addEventListener('click', () => {
  const id = history.state?.id;
  notes = notes.filter((n) => n.id !== id);
  store.set('notes', notes);
  history.back();
});

history.replaceState(HOME, '');
show(HOME);
