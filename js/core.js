'use strict';
// ============================================================ STATE
// PHONE is set in index.html: true on an iPhone, false on a computer. It decides how Aura Player works.
// SLIM decides how Aura Player looks: one column with tabs at the bottom. Always on an iPhone, and on a computer while the window is narrow.
const NARROW = matchMedia('(max-width: 699px)');
let SLIM = PHONE || NARROW.matches;
const $ = id => document.getElementById(id),
  qa = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ic = (n, f) => `<svg class="i${f ? ' f' : ''}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const EXT = ['mp3', 'm4a', 'flac', 'wav', 'ogg', 'aac', 'opus', 'webm', 'mp4'],
  RATES = [0.5, 0.75, 1, 1.1, 1.2];
const DATA = 'player-data.json',
  HIST = 'listening-history.json',
  SOUND = 'song-sounds.json',
  TRASH = '_Aura Trash',
  INBOX = PHONE ? 'iPhone Downloaded' : 'New Downloads';
const blank = () => ({
  favorites: [],
  recent: [],
  playlists: [],
  metadata: {},
  eq: { enabled: true, preset: 'Flat', preamp: 0, bands: Array(10).fill(0), bass: 0, treble: 0, customPresets: [] },
  settings: { theme: 'dark', volume: 0.8, shuffle: false, repeat: 'none', playbackRate: 1 },
  trackInfo: {},
  wishlist: [],
  trash: [],
  files: 0,
  recentAt: 0,
  last: null,
  ai: { mood: '', moodAt: 0, x: 0.5, y: 0.5, autoplay: true, words: {}, lang: 'en-IN' },
  sound: { even: true, fade: true },
});
const S = {
  root: null,
  rootName: '',
  dir: null,
  tracks: [],
  map: new Map(),
  folders: new Map(),
  own: new Set(),
  view: { t: 'home' },
  q: '',
  data: blank(),
  ear: {},
  hist: { version: 1, startedAt: Date.now(), clearedAt: 0, events: [] },
  queue: [],
  base: [],
  qi: -1,
  cur: null,
  shuffle: false,
  repeat: 'none',
  vol: 0.8,
  muted: false,
  rate: 1,
  src: '',
  wave: null,
  mixes: new Map(),
  seed: 0,
  sel: new Set(),
  said: null,
  sort: 'folder',
  srv: null,
  disc: { tab: 'similar' },
  sleep: null,
  cue: null,
  stale: null,
  since: 0,
  scanAt: 0,
};
const fmt = s =>
  !s || !isFinite(s)
    ? '0:00'
    : s >= 3600
      ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
      : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const num = n => n.toLocaleString(),
  pl = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
const dur = s => {
  const m = Math.round(s / 60);
  return m < 1 ? `${Math.round(s)} sec` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};
const day = t =>
  new Date(t).toLocaleDateString([], {
    day: 'numeric',
    month: 'long',
    year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
const when = t => {
  const d = new Date(t),
    n = new Date(),
    y = new Date(Date.now() - 864e5),
    h = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === n.toDateString()
    ? h
    : d.toDateString() === y.toDateString()
      ? 'Yesterday ' + h
      : d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ' ' + h;
};
function toast(m, k = '', act) {
  const t = document.createElement('div');
  t.className = 'toast ' + k;
  t.textContent = m;
  if (act) {
    const b = document.createElement('button');
    b.textContent = act[0];
    b.onclick = () => {
      t.remove();
      act[1]();
    };
    t.append(b);
  }
  const T = $('toasts');
  while (T.children.length > 2) T.firstChild.remove();
  T.append(t);
  setTimeout(() => t.remove(), act ? 8000 : 3200);
}
const loading = (a, b = '') => {
    $('loadT').textContent = a;
    $('loadS').textContent = b;
    $('load').classList.remove('hidden');
  },
  loaded = () => $('load').classList.add('hidden');
const flabel = f => (f === '/' ? S.rootName : f);
function tip(s, x, y) {
  const t = $('tip');
  t.classList.toggle('hidden', !s);
  if (s) {
    t.textContent = s;
    t.style.left = clamp(x + 14, 8, innerWidth - t.offsetWidth - 8) + 'px';
    t.style.top = clamp(y - 40, 8, innerHeight - 40) + 'px';
  }
}

// ============================================================ STORAGE
let dbc = null;
const idb = () =>
  (dbc ||= new Promise((y, n) => {
    const r = indexedDB.open('AuraMusicPlayer', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => {
      r.result.onclose = () => (dbc = null);
      r.result.onversionchange = () => {
        r.result.close();
        dbc = null;
      };
      y(r.result);
    };
    r.onerror = () => {
      dbc = null;
      n(r.error);
    };
  }));
const dbGet = async k => {
  const d = await idb();
  return new Promise((y, n) => {
    const r = d.transaction('kv').objectStore('kv').get(k);
    r.onsuccess = () => y(r.result);
    r.onerror = () => n(r.error);
  });
};
const dbSet = async (k, v) => {
  const d = await idb();
  return new Promise((y, n) => {
    const t = d.transaction('kv', 'readwrite');
    t.objectStore('kv').put(v, k);
    t.oncomplete = () => y();
    t.onerror = () => n(t.error);
  });
};
async function writeFile(dir, name, body) {
  const f = await dir.getFileHandle(name, { create: true }),
    w = await f.createWritable();
  try {
    await w.write(body);
    await w.close();
  } catch (e) {
    await w.abort?.().catch(() => {});
    throw e;
  }
  return f;
}
async function readJson(dir, name) {
  let txt;
  try {
    const f = await (await dir.getFileHandle(name)).getFile();
    if (dir === S.dir) stamp[name] = f.lastModified;
    txt = await f.text();
  } catch (e) {
    if (e.name === 'NotFoundError') return null;
    throw e;
  }
  if (!txt.trim()) return null;
  try {
    return JSON.parse(txt);
  } catch {
    await writeFile(dir, name.replace('.json', `.damaged-${Date.now()}.json`), txt);
    toast(`${name} was damaged. A copy was kept.`, 'err');
    return null;
  }
}
let saveT = 0,
  histT = 0,
  earT = 0,
  saved = '{}',
  chain = Promise.resolve();
const stamp = {};
async function put(name, body) {
  const f = await writeFile(S.dir, name, body);
  stamp[name] = (await f.getFile().catch(() => 0)).lastModified;
}
const store = async (name, make) => put(name, await make());
const lost = (e, w) => toast(`Could not save ${w}: ${e.message}`, 'err');
// The same file may be changed by a second Aura Player window. Then both sets of changes are kept.
async function theirs(name) {
  try {
    const f = await (await S.dir.getFileHandle(name)).getFile();
    return f.lastModified === stamp[name] ? null : await readJson(S.dir, name);
  } catch {
    return null;
  }
}
const alikeJ = (a, b) => JSON.stringify(a) === JSON.stringify(b),
  plain = x => !!x && typeof x === 'object' && !Array.isArray(x);
function merge3(b, a, c) {
  // b: as last saved, a: this window, c: the file now
  if (alikeJ(a, b)) return c;
  if (alikeJ(c, b) || alikeJ(a, c)) return a;
  if (plain(a) && plain(c)) {
    const B = plain(b) ? b : {},
      o = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(c)])) {
      const v = k === 'last' && a[k] && c[k] ? (a[k].t >= c[k].t ? a[k] : c[k]) : merge3(B[k], a[k], c[k]);
      if (v !== undefined) o[k] = v;
    }
    return o;
  }
  if (Array.isArray(a) && Array.isArray(c) && !a.some(x => typeof x === 'number')) {
    const K = x => (typeof x === 'string' ? x : x.n || x.id || x.name || x.title + '|' + x.artist),
      m = l => new Map((Array.isArray(l) ? l : []).map(x => [K(x), x])),
      B = m(b),
      A = m(a),
      C = m(c);
    return [
      ...[...C].filter(([k]) => !B.has(k) && !A.has(k)).map(x => x[1]),
      ...a
        .filter(x => C.has(K(x)) || !B.has(K(x)))
        .map(x => (typeof x === 'string' || !C.has(K(x)) ? x : merge3(B.get(K(x)), x, C.get(K(x))))),
    ];
  }
  return a;
}
async function join() {
  const o = await theirs(DATA);
  if (!o) return false;
  const m = merge3(JSON.parse(saved), S.data, o);
  saved = JSON.stringify(o);
  if (alikeJ(m, S.data)) return false;
  Object.assign(S.data, m);
  Brain.favs = new Set(S.data.favorites);
  Brain.info = S.data.trackInfo;
  Brain._v.clear();
  Brain.touch();
  return true;
}
const sync = () =>
  (chain = chain
    .then(async () => {
      if (!S.dir || !S.root) return;
      const p = {};
      if (await join()) p.data = 1;
      const h = await theirs(HIST);
      if (h && mergeHist(h)) p.hist = 1;
      const s = await theirs(SOUND);
      if (s?.songs && unpackEar(s.songs)) p.ear = 1;
      if (p.data || p.hist || p.ear) refresh(p);
    })
    .catch(() => {}));
// Every window follows the files. What you play, like or change in one shows up in the others within two seconds.
let watching = false;
async function watch() {
  if (PHONE || watching || !S.dir || !S.root || (document.hidden && au.paused)) return;
  watching = true;
  try {
    const N = [DATA, HIST, SOUND],
      f = Object.fromEntries(
        await Promise.all(
          N.map(async n => [
            n,
            await S.dir
              .getFileHandle(n)
              .then(h => h.getFile())
              .then(
                x => x.lastModified,
                () => 0,
              ),
          ]),
        ),
      );
    if (N.some(n => f[n] && f[n] !== stamp[n])) await sync();
    if (S.stale) refresh();
  } catch {
  } finally {
    watching = false;
  }
}
setInterval(watch, 2000);
const save = () => {
  clearTimeout(saveT);
  saveT = setTimeout(saveNow, 500);
};
function saveNow() {
  clearTimeout(saveT);
  saveT = 0;
  return (chain = chain.then(async () => {
    if (!S.dir) return;
    let t;
    try {
      await store(DATA, async () => {
        if (await join()) refresh({ data: 1 });
        return (t = JSON.stringify(S.data, null, 1));
      });
      saved = t;
    } catch (e) {
      lost(e, 'your data');
    }
  }));
}
const saveHist = () => {
  if (PHONE) shareSoon();
  clearTimeout(histT);
  histT = setTimeout(saveHistNow, 400);
};
function saveHistNow() {
  clearTimeout(histT);
  histT = 0;
  return (chain = chain.then(async () => {
    await dbSet('history', S.hist).catch(() => {});
    if (!S.dir) return;
    try {
      await store(HIST, async () => {
        const f = await theirs(HIST);
        if (f && mergeHist(f)) refresh({ hist: 1 });
        const { events, ...h } = S.hist;
        return JSON.stringify(h).slice(0, -1) + ',"events":[\n' + events.map(e => JSON.stringify(e)).join(',\n') + '\n]}';
      });
    } catch (e) {
      lost(e, 'listening history');
    }
  }));
}
function mergeHist(o) {
  // same start time means the same listen: the longer record is the finished one
  if (!o || !Array.isArray(o.events)) return false;
  const cl = Math.max(S.hist.clearedAt || 0, o.clearedAt || 0),
    by = new Map(S.hist.events.map(e => [e.t, e]));
  let ch = S.hist.clearedAt !== cl;
  for (const e of o.events) {
    if (!e || !e.id || !(e.t > cl)) continue;
    const q = by.get(e.t);
    if (!q || (q.id === e.id && (e.s || 0) > (q.s || 0))) {
      by.set(e.t, e);
      ch = true;
    }
  }
  S.hist.startedAt = cl || Math.min(S.hist.startedAt, o.startedAt || Infinity);
  S.hist.clearedAt = cl;
  if (ch) {
    S.hist.events = [...by.values()].filter(e => e.t > cl).sort((a, b) => a.t - b.t);
    Brain.events = S.hist.events;
    Brain.touch();
  }
  return ch;
}
const packEar = () => {
  const o = {};
  for (const k in S.ear) {
    const { v, ...e } = S.ear[k];
    o[k] = v ? { ...e, v: b64(v) } : e;
  }
  return JSON.stringify({ version: 1, songs: o });
};
const saveEar = () => {
  if (!earT) earT = setTimeout(saveEarNow, 25000);
};
function saveEarNow() {
  clearTimeout(earT);
  earT = 0;
  return (chain = chain.then(async () => {
    if (!S.dir) return;
    try {
      await store(SOUND, async () => {
        const o = await theirs(SOUND);
        if (o?.songs && unpackEar(o.songs)) refresh({ ear: 1 });
        return packEar();
      });
    } catch (e) {
      lost(e, 'what Aura Player heard');
    }
  }));
}
function unpackEar(o) {
  let n = 0;
  for (const k in o) {
    const e = o[k];
    if (!S.ear[k])
      try {
        S.ear[k] = e.v ? { ...e, v: unb64(e.v) } : e;
        const t = S.map.get(k);
        if (t) {
          delete t.g1;
          delete t.pos;
        }
        n++;
      } catch {}
  }
  return n;
}
async function loadData() {
  const d = await readJson(S.dir, DATA);
  const b = blank();
  if (d && typeof d === 'object')
    for (const k in d) {
      if (!(k in b)) b[k] = d[k];
      else if (Array.isArray(b[k])) {
        if (Array.isArray(d[k])) b[k] = d[k];
      } else if (d[k] && typeof d[k] === 'object') b[k] = b[k] && typeof b[k] === 'object' ? Object.assign(b[k], d[k]) : d[k];
      else if (typeof d[k] === typeof b[k] && d[k] !== null) b[k] = d[k];
    }
  if (!Array.isArray(b.eq.bands) || b.eq.bands.length !== 10) b.eq.bands = Array(10).fill(0);
  if (!Array.isArray(b.eq.customPresets)) b.eq.customPresets = [];
  if (b.eq.preset === 'Bass + Treble') b.eq.preset = 'Bass & Treble'; // its old name
  S.data = b;
  mergeHist(await readJson(S.dir, HIST));
  mergeHist(await dbGet('history').catch(() => null));
  Brain.events = S.hist.events;
  const s = await readJson(S.dir, SOUND).catch(() => null);
  S.ear = {};
  if (s?.songs) unpackEar(s.songs);
  saved = JSON.stringify(S.data);
  // songs that were played but are missing from "Recently played" come back from the history
  const D = S.data,
    r = new Set();
  for (const e of [...S.hist.events].reverse()) {
    if (e.t < D.recentAt || r.size > 49) break;
    if (e.o !== 'bounce') r.add(e.id);
  }
  if (D.recent.length < 50 && [...r].some(i => !D.recent.includes(i))) {
    const k = D.recent.findIndex(i => r.has(i));
    D.recent = [...new Set([...D.recent.slice(0, k < 0 ? 1 : k), ...r, ...D.recent])].slice(0, 50);
    save();
  }
  recoverListen();
}

// ============================================================ LIBRARY
async function pickDir(o) {
  if (!window.showDirectoryPicker) {
    toast('This browser cannot open folders. Use Chrome, Edge or Brave.', 'err');
    return null;
  }
  try {
    return await showDirectoryPicker({ mode: 'readwrite', ...o });
  } catch (e) {
    if (e.name !== 'AbortError') toast('Could not open the folder: ' + e.message, 'err');
    return null;
  }
}
async function scan() {
  const out = [],
    at = Date.now();
  let n = 0;
  S.skipped = 0;
  async function walk(d, base) {
    for await (const e of d.values()) {
      if (e.name.startsWith('.')) continue;
      const path = base ? base + '/' + e.name : e.name;
      if (e.kind === 'directory') {
        if (!base && e.name === TRASH) continue;
        try {
          await walk(e, path);
        } catch (x) {
          console.warn('Skipped folder', path, x);
          S.skipped++;
        }
        continue;
      }
      if (!EXT.includes(e.name.split('.').pop().toLowerCase())) continue;
      const m = parseFilename(e.name),
        folder = base || '/';
      out.push({ id: path, name: e.name, title: m.title, artist: m.artist, folder, h: e });
      if (++n % 60 === 0) $('loadS').textContent = `${num(n)} songs found`;
    }
  }
  await walk(S.root, '');
  untangle(out);
  for (const t of out) t.g0 = guessGenre(`${t.title} ${t.artist} ${t.folder} ${t.name}`.replace(/\//g, ' '));
  const col = new Intl.Collator(undefined, { numeric: true });
  S.scanAt = at;
  return out.sort((a, b) => col.compare(a.folder, b.folder) || col.compare(a.name, b.name));
}
const filesChanged = () => (S.data.files = Date.now());
async function rescan(quiet) {
  if (!S.root) return;
  if (!quiet) loading('Looking for songs', S.rootName);
  try {
    const old = S.map,
      t = await scan();
    for (const x of t) {
      const o = old.get(x.id);
      if (o) {
        x.dur = o.dur;
        x.art = o.art;
        x.tagged = o.tagged;
      }
    }
    S.tracks = t;
    index();
    if (!quiet) toast(`Found ${pl(t.length, 'song')}` + (S.skipped ? `. ${pl(S.skipped, 'folder')} could not be opened.` : ''));
  } catch (e) {
    toast(
      e.name === 'NotFoundError'
        ? 'The music folder is not there any more. Choose it again in Settings.'
        : 'Could not read the folder: ' + e.message,
      'err',
    );
  } finally {
    if (!quiet) loaded();
  }
  render();
}
function index() {
  S.map = new Map(S.tracks.map(t => [t.id, t]));
  S.folders = new Map();
  for (const t of S.tracks) {
    const o = S.data.metadata[t.id] || {},
      x = S.data.trackInfo[t.id] || {};
    if (o.title) t.title = o.title;
    if (o.artist) t.artist = o.artist;
    else if (!t.artist && x.ar) t.artist = x.ar;
    S.folders.set(t.folder, (S.folders.get(t.folder) || 0) + 1);
  }
  S.own = new Set(S.tracks.map(t => norm(t.title)));
  Brain.events = S.hist.events;
  Brain.setLibrary(S.tracks, S.map, S.data.trackInfo, S.ear, S.data.favorites);
  S.mixes.clear();
}
const info = id => S.data.trackInfo[id] || (S.data.trackInfo[id] = {});
async function moveFile(from, h, to, name) {
  // moving works differently between browsers, so fall back to copy, check, then delete
  if (h.move) {
    try {
      if (from === to) await h.move(name);
      else await h.move(to, name);
      return;
    } catch (e) {
      if (e.name === 'NotAllowedError') throw e;
    }
  }
  if (from === to && h.name.toLowerCase() === name.toLowerCase()) throw new Error('this browser cannot change only capital letters');
  const src = await h.getFile(),
    n = await writeFile(to, name, src);
  if ((await n.getFile()).size !== src.size) {
    await to.removeEntry(name);
    throw new Error('the copy was not complete');
  }
  await from.removeEntry(h.name);
}
async function dirOf(path, create) {
  let d = S.root;
  for (const p of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(p, { create: !!create });
  return d;
}
const exists = async (d, n) => {
  try {
    await d.getFileHandle(n);
    return true;
  } catch (e) {
    if (e.name === 'NotFoundError') return false;
    throw e;
  }
};
async function freeName(d, n) {
  let i = 1,
    x = n;
  const m = n.match(/^(.*?)(\.[^.]*)?$/);
  while (await exists(d, x)) x = `${m[1]} (${++i})${m[2] || ''}`;
  return x;
}
function dropIds(ids) {
  const s = new Set(ids),
    D = S.data;
  S.tracks = S.tracks.filter(t => !s.has(t.id));
  D.favorites = D.favorites.filter(i => !s.has(i));
  D.recent = D.recent.filter(i => !s.has(i));
  for (const p of D.playlists) p.trackIds = p.trackIds.filter(i => !s.has(i));
  const cur = S.queue[S.qi],
    gone = s.has(cur),
    before = S.queue.slice(0, S.qi).filter(i => !s.has(i)).length;
  S.queue = S.queue.filter(i => !s.has(i));
  S.base = S.base.filter(i => !s.has(i));
  S.qi = gone ? before - 1 : S.queue.length ? before : -1;
  for (const i of ids) S.sel.delete(i);
  index();
}
async function trash(ids) {
  loading('Moving to Trash', pl(ids.length, 'song'));
  const done = [];
  let err;
  try {
    const T = await S.root.getDirectoryHandle(TRASH, { create: true });
    for (const id of ids) {
      const t = S.map.get(id);
      if (!t) continue;
      try {
        if (id === S.cur) stop();
        if (preId === id) unload(1 - di);
        const name = await freeName(T, t.name);
        await moveFile(await dirOf(t.folder === '/' ? '' : t.folder), t.h, T, name);
        S.data.trash.push({
          n: name,
          id,
          at: Date.now(),
          fav: S.data.favorites.includes(id),
          pls: S.data.playlists.filter(p => p.trackIds.includes(id)).map(p => p.id),
        });
        done.push(id);
      } catch (e) {
        err = e;
      }
    }
  } catch (e) {
    err = e;
  }
  dropIds(done);
  S.scanAt = filesChanged();
  await saveNow();
  loaded();
  render();
  if (err) toast(`Moved ${done.length} of ${ids.length}. ${err.message}`, 'err');
  else
    toast(`Moved ${pl(done.length, 'song')} to Trash`, '', [
      'Undo',
      () => restore(S.data.trash.filter(x => done.includes(x.id)).map(x => x.n)),
    ]);
}
async function restore(names) {
  loading('Restoring', pl(names.length, 'song'));
  let ok = 0,
    err;
  try {
    const T = await S.root.getDirectoryHandle(TRASH);
    for (const n of names) {
      const x = S.data.trash.find(y => y.n === n);
      if (!x) continue;
      try {
        const parts = x.id.split('/'),
          f = parts.pop(),
          d = await dirOf(parts.join('/'), true),
          nm = await freeName(d, f);
        await moveFile(T, await T.getFileHandle(n), d, nm);
        const id = [...parts, nm].join('/');
        if (id !== x.id) for (const k of [S.ear, S.data.trackInfo, S.data.metadata]) if (k[x.id]) k[id] = k[x.id];
        if (x.fav && !S.data.favorites.includes(id)) S.data.favorites.push(id);
        for (const p of S.data.playlists) if (x.pls?.includes(p.id)) p.trackIds.push(id);
        S.data.trash = S.data.trash.filter(y => y !== x);
        ok++;
      } catch (e) {
        err = e;
      }
    }
  } catch (e) {
    err = e;
  }
  filesChanged();
  await saveNow();
  loaded();
  await rescan(true);
  toast(err ? `Restored ${ok} of ${names.length}. ${err.message}` : `Restored ${pl(ok, 'song')}`, err ? 'err' : '');
}
async function emptyTrash() {
  loading('Deleting for good');
  let bad = 0;
  try {
    const T = await S.root.getDirectoryHandle(TRASH);
    for (const x of [...S.data.trash]) {
      try {
        await T.removeEntry(x.n);
      } catch (e) {
        if (e.name !== 'NotFoundError') {
          bad++;
          continue;
        }
      }
      S.data.trash = S.data.trash.filter(y => y !== x);
    }
  } catch (e) {
    if (e.name === 'NotFoundError') S.data.trash = [];
    else bad++;
  }
  await saveNow();
  loaded();
  render();
  toast(bad ? `${pl(bad, 'song')} could not be deleted` : 'Trash emptied', bad ? 'err' : '');
}
const safe = s =>
  s
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
const fileName = (t, a, x) => (safe(t) + (a && safe(a) ? ' - ' + safe(a) : '')).slice(0, 200) + x;
function switchId(id, nid) {
  const sw = a => a.map(i => (i === id ? nid : i)),
    D = S.data;
  D.favorites = sw(D.favorites);
  D.recent = sw(D.recent);
  for (const p of D.playlists) p.trackIds = sw(p.trackIds);
  delete D.metadata[id];
  for (const k of [D.trackInfo, S.ear])
    if (k[id]) {
      k[nid] = k[id];
      delete k[id];
    }
  for (const e of S.hist.events) if (e.id === id) e.id = nid;
  S.queue = sw(S.queue);
  S.base = sw(S.base);
  if (S.cur === id) S.cur = nid;
  if (L?.id === id) L.id = nid;
  if (preId === id) preId = nid;
  if (PHONE) moveUrl(id, nid);
}
async function rename(id, title, artist) {
  const t = S.map.get(id),
    ext = (t.name.match(/\.[^/.]+$/) || [''])[0],
    nn = fileName(title, artist, ext);
  if (nn === t.name) return toast('The name already matches');
  const path = t.folder === '/' ? '' : t.folder;
  loading('Renaming', t.name);
  try {
    const d = await dirOf(path);
    if (nn.toLowerCase() !== t.name.toLowerCase() && (await exists(d, nn)))
      throw new Error('a song with that name is already in this folder');
    await moveFile(d, t.h, d, nn);
    switchId(id, path ? path + '/' + nn : nn);
    filesChanged();
    await saveNow();
    saveHist();
    saveEar();
    loaded();
    await rescan(true);
    renderNow();
    toast('Renamed');
  } catch (e) {
    loaded();
    toast('Could not rename: ' + e.message, 'err');
  }
}
async function importFiles(files) {
  files = [...files].filter(f => EXT.includes(f.name.split('.').pop().toLowerCase()));
  if (!files.length) return toast('No songs in that. Use mp3, m4a, flac, wav, ogg or opus files.', 'err');
  if (!S.root) return;
  loading('Adding songs', INBOX);
  let n = 0,
    err;
  try {
    const d = await S.root.getDirectoryHandle(INBOX, { create: true });
    for (const f of files) {
      try {
        await writeFile(d, await freeName(d, f.name), f);
        n++;
      } catch (e) {
        err = e;
      }
    }
  } catch (e) {
    err = e;
  }
  filesChanged();
  save();
  loaded();
  await rescan(true);
  if (PHONE && n) syncDrive('add');
  err
    ? toast(`Added ${n} of ${files.length}. ${err.message}`, 'err')
    : toast(`Added ${pl(n, 'song')} to ${INBOX}`, '', ['Show', () => go({ t: 'folder', v: INBOX })]);
  if (n) Ear.fresh();
}

// ============================================================ TAGS AND ARTWORK
function parseTag(b) {
  if (b.length < 20 || b[0] !== 73 || b[1] !== 68 || b[2] !== 51) return null;
  const v = b[3],
    sy = i => ((b[i] & 127) << 21) | ((b[i + 1] & 127) << 14) | ((b[i + 2] & 127) << 7) | (b[i + 3] & 127),
    be = i => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  const end = Math.min(10 + sy(6), b.length),
    o = {};
  let p = 10;
  if (b[5] & 64 && v > 2) p += v >= 4 ? sy(10) : be(10) + 4;
  const h = v === 2 ? 6 : 10;
  const txt = (e, a) => {
    try {
      return new TextDecoder(e === 1 ? 'utf-16' : e === 2 ? 'utf-16be' : e === 3 ? 'utf-8' : 'windows-1252')
        .decode(a)
        .replace(/\0+/g, ' ')
        .trim();
    } catch {
      return '';
    }
  };
  while (p + h < end) {
    const id = String.fromCharCode(...b.subarray(p, p + (v === 2 ? 3 : 4)));
    if (!/^[A-Z0-9]+$/.test(id)) break;
    let n = v === 2 ? (b[p + 3] << 16) | (b[p + 4] << 8) | b[p + 5] : v >= 4 ? sy(p + 4) : be(p + 4);
    const s = p + h;
    if (v >= 4 && s + n > end) n = be(p + 4);
    const e = s + n;
    if (!n || e > end) break;
    if (id === 'TCON' || id === 'TCO') o.genre = txt(b[s], b.subarray(s + 1, e));
    else if (id === 'TPE1' || id === 'TP1') o.artist = txt(b[s], b.subarray(s + 1, e));
    else if (id === 'TALB' || id === 'TAL') o.album = txt(b[s], b.subarray(s + 1, e));
    else if (id === 'TDRC' || id === 'TYER' || id === 'TYE' || (id === 'TDRL' && !o.year)) o.year = txt(b[s], b.subarray(s + 1, e));
    else if ((id === 'APIC' || id === 'PIC') && !o.img) {
      const enc = b[s];
      let q = s + 1,
        mime = 'image/jpeg';
      if (v === 2) {
        if (String.fromCharCode(...b.subarray(q, q + 3)).toUpperCase() === 'PNG') mime = 'image/png';
        q += 4;
      } else {
        let m = '';
        while (q < e && b[q]) m += String.fromCharCode(b[q++]);
        if (/^image\//.test(m)) mime = m;
        q += 2;
      }
      if (enc === 1 || enc === 2) {
        while (q + 1 < e && (b[q] || b[q + 1])) q += 2;
        q += 2;
      } else {
        while (q < e && b[q]) q++;
        q++;
      }
      if (e - q > 100) o.img = new Blob([b.slice(q, e)], { type: mime });
    }
    p = e;
  }
  return o;
}
async function thumb(blob, n) {
  const bm = await createImageBitmap(blob),
    c = document.createElement('canvas');
  c.width = c.height = n;
  const k = Math.max(n / bm.width, n / bm.height);
  c.getContext('2d').drawImage(bm, (n - bm.width * k) / 2, (n - bm.height * k) / 2, bm.width * k, bm.height * k);
  bm.close();
  return new Promise(y => c.toBlob(b => y(b || blob), 'image/jpeg', 0.87));
}
const readTags = t =>
  t.tagged || (PHONE && !t.h.here) ? Promise.resolve(t.art) : (t.tagJob ||= readTags0(t).finally(() => (t.tagJob = null)));
// Album names often hold the name of a download site instead. Those are not albums.
const albumOf = a => {
  const x = clean(a || '')
    .replace(/[\s\-–|:.]+$/, '')
    .trim();
  return x.length < 2 ||
    x.length > 90 ||
    /https?:|www\.|\.(com|in|net|org|me|pk|co|info|mobi|fun|live|club|site|xyz|cc|to)\b/i.test(x) ||
    /^(unknown|various|album|untitled|single|youtube|audio library|music|none|n\/?a)\b/i.test(x)
    ? ''
    : x;
};
const albumTag = o => {
  const al = albumOf(o.album),
    y = +(String(o.year || '').match(/(19|20)\d\d/) || [0])[0];
  return { ...(al ? { al } : {}), ...(y ? { y } : {}) };
};
function tagInfo(t, c) {
  const x = S.data.trackInfo[t.id] || {};
  let ch = false;
  for (const [k, v] of [
    ['g', c.g],
    ['al', c.al],
    ['y', c.y],
  ])
    if (v && !x[k]) {
      x[k] = v;
      ch = true;
    }
  if (!t.artist && c.ar) {
    t.artist = x.ar = c.ar;
    ch = true;
  }
  if (ch) {
    S.data.trackInfo[t.id] = x;
    if (Tags.on) Tags.dirty = true;
    else save();
    Brain._v.delete(t.id);
  }
}
async function readTags0(t) {
  // read once, then remembered in the browser: opening a song that lives in the cloud is slow
  try {
    let c = await dbGet('t:' + t.id).catch(() => 0);
    if (!c) {
      c = { v: 2, a: null };
      const f = await t.h.getFile(),
        hd = new Uint8Array(await f.slice(0, 10).arrayBuffer());
      if (hd[0] === 73 && hd[1] === 68 && hd[2] === 51) {
        const n = ((hd[6] & 127) << 21) | ((hd[7] & 127) << 14) | ((hd[8] & 127) << 7) | (hd[9] & 127);
        if (n > 40 && n < 15e6) {
          const o = parseTag(new Uint8Array(await f.slice(0, n + 10).arrayBuffer()));
          if (o) {
            Object.assign(c, albumTag(o));
            c.g = tagGenre(o.genre) || '';
            const a = clean(o.artist || '');
            if (a && a.length < 70 && !/https?:|www\.|^unknown|^various/i.test(a)) c.ar = a;
            if (o.img) c.a = await thumb(o.img, 360).catch(() => null);
          }
        }
      }
      dbSet('t:' + t.id, c).catch(() => {});
    }
    if (c.a && !t.art) t.art = URL.createObjectURL(c.a);
    tagInfo(t, c);
    t.tagged = true;
  } catch {}
  return t.art;
}

// Opening a whole song takes much memory, and iOS closes an app that takes too much. So on the iPhone these jobs run one after another.
const Heavy = {
  q: [],
  now: '',
  run(what, fn, first) {
    if (!PHONE) return fn();
    return new Promise((y, n) => {
      this.q[first ? 'unshift' : 'push']({ what, fn, y, n });
      this.go();
    });
  },
  async go() {
    if (this.now) return;
    const j = this.q.shift();
    if (!j) return;
    this.now = j.what;
    alive();
    try {
      j.y(await j.fn());
    } catch (e) {
      j.n(e);
    }
    await new Promise(r => setTimeout(r, 120)); // the browser gets a moment to free the memory
    this.now = '';
    alive();
    this.go();
  },
};

// ============================================================ THE EAR: decode a song, let the networks listen in the background
const Ear = {
  w: [],
  jobs: new Map(),
  n: 0,
  state: '',
  async start() {
    if (this.boot) return this.boot;
    return (this.boot = (async () => {
      if (!window.AURA_EAR)
        await new Promise(y => {
          const x = document.createElement('script');
          x.src = 'assets/ear.js';
          x.onload = x.onerror = y;
          document.head.append(x);
        });
      const A = window.AURA_EAR;
      if (!A || !window.Worker) {
        this.state = 'missing';
        return false;
      }
      const raw = s => unb64(s),
        gz = async s =>
          new Uint8Array(await new Response(new Blob([raw(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      const d = { init: 1, fast: raw(A.fast), wasm: raw(A.wasm), nets: await Promise.all(A.nets.map(gz)) },
        url = URL.createObjectURL(new Blob([A.worker], { type: 'text/javascript' })),
        N = !PHONE && (navigator.hardwareConcurrency || 4) >= 8 ? 2 : 1;
      for (let i = 0; i < N; i++) {
        const w = new Worker(url);
        w.busy = 0;
        w.onmessage = ({ data: m }) => {
          if (m.ready) return w.ok();
          const j = this.jobs.get(m.id);
          this.jobs.delete(m.id);
          w.busy--;
          j && (m.err ? j.n(new Error(m.err)) : j.y(m.r));
        };
        w.onerror = e => {
          w.bad = true;
          w.ok?.();
          for (const [k, j] of this.jobs)
            if (j.w === w) {
              this.jobs.delete(k);
              j.n(new Error('worker stopped'));
            }
        };
        await new Promise(y => {
          w.ok = y;
          w.postMessage(d);
        });
        if (!w.bad) this.w.push(w);
      }
      this.state = this.w.length ? 'ready' : 'missing';
      return this.w.length > 0;
    })().catch(e => {
      console.warn('Ear could not start', e);
      this.state = 'missing';
      return false;
    }));
  },
  send(pcm) {
    const w = this.w.reduce((a, b) => (b.busy < a.busy ? b : a)),
      id = ++this.n;
    w.busy++;
    return new Promise((y, n) => {
      this.jobs.set(id, { y, n, w });
      w.postMessage({ id, pcm }, [pcm.buffer]);
    });
  },
  async decode(t) {
    const f = await t.h.getFile(),
      mp3 = /\.mp3$/i.test(t.name),
      oc = () => new OfflineAudioContext(1, 1, 16000),
      mono = a => {
        const l = a.getChannelData(0).slice();
        if (a.numberOfChannels > 1) {
          const r = a.getChannelData(1);
          for (let i = 0; i < l.length; i++) l[i] = (l[i] + r[i]) / 2;
        }
        return l;
      };
    if (f.size > (PHONE ? 14e6 : 26e6) && mp3) {
      const p = [];
      for (const q of [0.18, 0.45, 0.72])
        p.push(mono(await oc().decodeAudioData(await f.slice(Math.floor(f.size * q), Math.floor(f.size * q) + 13e5).arrayBuffer())));
      const o = new Float32Array(p.reduce((s, x) => s + x.length, 0));
      let i = 0;
      for (const x of p) {
        o.set(x, i);
        i += x.length;
      }
      return { pcm: o, whole: false };
    }
    if (f.size > (PHONE ? 3e7 : 12e7)) throw new Error('too long to listen to');
    return { pcm: mono(await oc().decodeAudioData(await f.arrayBuffer())), whole: true };
  },
  async hear(t) {
    // returns the waveform; stores what was heard
    const have = S.ear[t.id];
    let w = await dbGet('w:' + t.id).catch(() => null);
    if ((have && (w || have.x)) || (PHONE && !t.h.here)) return w;
    let d;
    try {
      d = await Heavy.run('hearing', () => this.decode(t));
    } catch (e) {
      if (!have && (e.name === 'EncodingError' || /too long/.test(e.message))) {
        S.ear[t.id] = { x: 1 };
        saveEar();
      }
      return w;
    }
    if (d.pcm.length < 16000 * 3) {
      if (!have) {
        S.ear[t.id] = { x: 1 };
        saveEar();
      }
      return w;
    }
    if (!(await this.start())) {
      if (!d.whole) return null;
      w = roughWave(d.pcm);
      dbSet('w:' + t.id, w).catch(() => {});
      return w;
    }
    const r = await this.send(d.pcm);
    if (d.whole) {
      w = r.w;
      dbSet('w:' + t.id, w).catch(() => {});
    }
    if (!have && S.map.has(t.id)) {
      S.ear[t.id] = { v: packV(r.tags[0], r.tags[1]), l: r.l, b: r.b, t: r.t, o: r.o, r: r.r, k: r.k, m: r.m };
      delete t.g1;
      saveEar();
      Brain.hear();
      Brain.touch();
    }
    return w;
  },
  pool() {
    return PHONE ? S.tracks.filter(t => t.h.here || S.ear[t.id]) : S.tracks;
  }, // the phone can only hear songs that are saved on it
  left() {
    return this.pool().filter(t => !S.ear[t.id]);
  },
  async all() {
    if (this.run) {
      this.run.stop = true;
      this.run = null;
      paintJob();
      return;
    }
    const job = (this.run = { i: 0, t0: Date.now() });
    if (!(await this.start())) {
      this.run = null;
      paintJob();
      return toast('The hearing file is missing. Keep the “aura” folder next to this page.', 'err');
    }
    // songs you already like first: they teach the most
    const fav = new Set([...S.data.favorites, ...S.hist.events.map(e => e.id)]),
      list = this.left().sort((a, b) => fav.has(b.id) - fav.has(a.id));
    job.n = list.length;
    paintJob();
    let k = 0;
    const go1 = async () => {
      while (k < list.length && !job.stop) {
        const t = list[k++];
        await readTags(t);
        await this.hear(t).catch(() => {});
        job.i++;
        Map2.move(t.id);
        if (job.i % 20 === 0) {
          Map2.sync();
          S.mixes.clear();
        }
        paintJob();
      }
    };
    await Promise.all(Array.from({ length: this.w.length }, go1));
    if (!job.stop) {
      this.run = null;
      await saveEarNow();
      index();
      render();
      toast(`Aura Player has listened to ${pl(job.i, 'song')}`);
    } else {
      saveEarNow();
      index();
    }
    paintJob();
  },
  fresh() {
    if (PHONE || this.run || !Object.keys(S.ear).length) return;
    const l = this.left();
    if (l.length && l.length <= 25) this.all();
  }, // a few new songs: just listen to them
};
function roughWave(a) {
  const B = 240,
    o = new Uint8Array(B),
    v = [];
  for (let i = 0; i < B; i++) {
    let s = 0,
      c = 0;
    for (let j = Math.floor((a.length * i) / B), e = Math.floor((a.length * (i + 1)) / B); j < e; j += 4) {
      s += a[j] * a[j];
      c++;
    }
    v.push(Math.sqrt(s / Math.max(1, c)));
  }
  const m = [...v].sort((x, y) => x - y)[Math.floor(B * 0.97)] || 1e-6;
  v.forEach((x, i) => (o[i] = Math.min(255, 255 * Math.pow(x / m, 0.8))));
  return o;
}

// ============================================================ LISTENING RECORDER
let L = null; // the listen happening now
function startListen(t) {
  let now = Date.now();
  const last = S.hist.events.at(-1);
  if (last && last.t >= now) now = last.t + 1;
  L = { id: t.id, t: now, s: 0, d: 0, x: 0, m: mood(), ms: moodOn() ? 'you' : 'auto', v: S.src, last: null };
  if (!L.m) {
    L.m = Brain.topMood(t);
    L.ms = 'song';
  }
}
function tickListen() {
  if (!L) return;
  const c = au.currentTime;
  if (L.last !== null) {
    const d = c - L.last;
    if (d > 0 && d < 6) L.s += d;
  }
  L.last = c;
  if (au.duration && isFinite(au.duration)) L.d = au.duration;
  if (!L.ck || Date.now() - L.ck > 4000) checkpoint();
}
function checkpoint() {
  try {
    if (L) {
      L.ck = Date.now();
      localStorage.setItem('aura-listen', JSON.stringify(L));
      alive();
    } else localStorage.removeItem('aura-listen');
  } catch {}
}
function record(l, why) {
  const s = Math.round(l.s * 10) / 10,
    p = l.d ? l.s / l.d : 0;
  if (s < 0.5) return null;
  const o =
    p >= 0.8 || (why === 'ended' && p >= 0.6) ? 'complete' : why === 'user' ? (s < 3 ? 'bounce' : p < 0.5 ? 'skip' : 'partial') : 'partial';
  const e = { id: l.id, t: l.t, s, d: Math.round(l.d), o };
  if (o !== 'complete' && l.last) e.p = Math.round(l.last);
  if (l.m) {
    e.m = l.m;
    e.ms = l.ms;
  }
  if (l.v) e.v = l.v;
  if (l.x) e.x = l.x;
  if (o === 'complete' && S.hist.events.some(q => q.id === l.id && q.o === 'complete' && l.t - q.t < 864e5 && q.t < l.t)) e.r = 1;
  S.hist.events.push(e);
  Brain.events = S.hist.events;
  Brain.touch();
  return e;
}
function endListen(why) {
  if (!L) return null;
  if (why !== 'user') tickListen();
  const e = record(L, why);
  L = null;
  checkpoint();
  if (e) {
    saveHist();
    adapt(e);
  }
  return e;
}
function recoverListen() {
  try {
    const l = JSON.parse(localStorage.getItem('aura-listen') || 'null');
    localStorage.removeItem('aura-listen');
    const b = S.data.last;
    if (l && b && b.id === l.id && l.last > b.p && b.t <= (l.ck || 0) + 5000) b.p = Math.round(l.last);
    if (l && l.id && l.t > (S.hist.clearedAt || 0) && !S.hist.events.some(e => e.t === l.t)) {
      if (record(l, 'close')) {
        S.hist.events.sort((a, b) => a.t - b.t);
        saveHist();
      }
    }
  } catch {}
}
// Two skips in a row inside an Aura Player list: songs like those go to the back
let skips = [];
function adapt(e) {
  if (e.o !== 'skip') {
    if (e.o === 'complete') skips = [];
    return;
  }
  skips.push(e.id);
  if (skips.length < 2 || !/^(mix|auto)/.test(S.src)) return;
  const bad = skips
      .splice(0)
      .map(i => S.map.get(i))
      .filter(Boolean),
    as = new Set(bad.map(t => norm(t.artist)).filter(Boolean)),
    g = bad.map(t => Brain.genre(t)),
    same = g[0] && g[0] === g[1] ? g[0] : '',
    sm = bad.map(t => Brain.sims(t.id)).filter(Boolean);
  const no = i => {
      const t = S.map.get(i),
        k = Brain.ix?.get(i);
      return t && (as.has(norm(t.artist)) || (same && Brain.genre(t) === same) || (k !== undefined && sm.some(r => r[k] > 0.42)));
    },
    head = S.queue.slice(0, S.qi + 1),
    rest = S.queue.slice(S.qi + 1),
    a = rest.filter(i => !no(i)),
    b = rest.filter(no);
  if (a.length && b.length) {
    S.queue = [...head, ...a, ...b];
    toast('Two skips. Changing what comes next.');
  }
}

// ============================================================ MOOD AND LISTS
const moodOn = () => S.data.ai.moodAt > 0 && Date.now() - S.data.ai.moodAt < 4 * 36e5;
const mood = () => (moodOn() ? S.data.ai.mood : '');
const usual = () => Brain.usual(new Date().getHours(), Date.now());
const ctx = (m, h) => ({ hour: h ?? new Date().getHours(), mood: m || '', now: Date.now() });
function setSpot(x, y, k) {
  const A = S.data.ai,
    n = Brain.nearMood(x, y);
  A.x = x;
  A.y = y;
  A.mood = k || (n[0][0] < 0.19 ? n[0][1] : '');
  A.moodAt = Date.now();
  S.mixes.clear();
  save();
  paintMood();
}
const setMood = k => setSpot(MOODS[k].x, MOODS[k].y, k);
function clearMood() {
  S.data.ai.moodAt = 0;
  S.data.ai.mood = '';
  S.said = null;
  S.mixes.clear();
  save();
  paintMood();
}
function restPlace() {
  const u = usual();
  return u ? { x: MOODS[u].x, y: MOODS[u].y } : { x: 0.5, y: 0.5 };
}
function paintMood() {
  const A = S.data.ai,
    u = moodOn() ? null : usual();
  setHue(moodOn() ? hueAt(A.x, A.y) : u ? MOODS[u].h : hourHue(new Date().getHours()));
  const p = moodOn() ? A : restPlace();
  Map2.active = moodOn() ? A.mood : '';
  if (!Map2.drag) Map2.go(p.x, p.y);
}
const spotName = (x, y) => {
  const n = Brain.nearMood(x, y);
  return n[0][0] < 0.13 ? MOODS[n[0][1]].n : `Between ${MOODS[n[0][1]].n.toLowerCase()} and ${MOODS[n[1][1]].n.toLowerCase()}`;
};
function mix(key) {
  const hr = new Date().getHours(),
    ck = key + '|' + slot(hr).k;
  if (S.mixes.has(ck)) {
    const m = S.mixes.get(ck);
    m.ids = m.ids.filter(i => S.map.has(i));
    return m;
  }
  const seed = new Date().toDateString() + S.seed + ck,
    T = S.tracks,
    cut = key.indexOf(':'),
    k = cut < 0 ? key : key.slice(0, cut),
    v = cut < 0 ? '' : key.slice(cut + 1),
    u = usual(),
    c = ctx(mood() || u),
    M = Brain.model(c);
  let r = { key, m: '', n: '', d: '' },
    l = [],
    wc = c;
  const P = t => t.pos || (t.pos = Brain.place(t)),
    flow = l => Brain.flow(l, seed);
  if (k === 'now') {
    r.n = 'Right now';
    if (moodOn()) {
      const A = S.data.ai;
      l = near(A.x, A.y, 30, c, seed);
      r.m = mood();
      r.d = `${slot(hr).n}, ${spotName(A.x, A.y).toLowerCase()}`;
    } else {
      l = Brain.blend(T, c, 30, seed);
      r.m = u || '';
      r.d = Brain.events.length < 8 ? 'A first guess. It gets better as you listen.' : `What suits you ${slot(hr).say}`;
    }
    l = flow(l);
  } else if (k === 'mood') {
    wc = ctx(v);
    let pool = T.filter(t => Brain.mood(t)[v] >= 0.34);
    if (pool.length < 14)
      pool = [...T]
        .sort((a, b) => Brain.mood(b)[v] - Brain.mood(a)[v])
        .slice(0, 20)
        .filter(t => Brain.mood(t)[v] >= 0.17);
    l = flow(Brain.blend(pool, wc, 30, seed));
    r.m = v;
    r.n = MOODS[v].n;
    r.d = {
      happy: 'Bright songs that lift the room',
      sad: 'For when you want company, not cheering up',
      love: 'Warm and close',
      party: 'Loud, fast and made for dancing',
      energy: 'Hard and steady, to keep you moving',
      chill: 'Easy songs to slow down with',
      focus: 'Few words, steady pace',
      devotional: 'Bhajans, aartis and quiet prayer',
    }[v];
  } else if (k === 'spot') {
    const [x, y] = v.split(',').map(Number);
    l = flow(near(x, y, 30, c, seed));
    r.m = Brain.nearMood(x, y)[0][1];
    r.n = spotName(x, y);
    r.d = 'Songs from the place you picked on the map';
  } else if (k === 'lift') {
    l = lift(c, M, seed);
    r.m = 'sad';
    r.n = 'From low to lighter';
    r.d = 'Starts soft to match how you feel, then slowly lifts';
  } else if (k === 'genre') {
    l = flow(
      Brain.blend(
        T.filter(t => Brain.genre(t) === v),
        c,
        40,
        seed,
      ),
    );
    r.n = v;
    r.m = Object.entries(GPRIOR[v] || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    r.d = `Your ${v} songs, best for you first`;
  } else if (k === 'artist') {
    l = Brain.pick(
      T.filter(t => norm(t.artist).includes(norm(v))),
      c,
      60,
      seed,
    );
    r.n = v;
    r.d = `Songs by ${v}`;
  } else if (k === 'fresh') {
    const h = Brain.heardIds();
    l = flow(
      Brain.pick(
        T.filter(t => !h.has(t.id) && !M.skips.has(t.id)),
        c,
        30,
        seed,
      ),
    );
    r.n = 'Never played';
    r.d = 'Songs you own but have not heard here, closest to your taste';
  } else if (k === 'repeat') {
    const n = new Map();
    for (const e of Brain.events) if (e.o === 'complete' && Date.now() - e.t < 45 * 864e5) n.set(e.id, (n.get(e.id) || 0) + 1);
    l = T.filter(t => n.get(t.id) > 1)
      .sort((a, b) => n.get(b.id) - n.get(a.id))
      .slice(0, 30);
    r.n = 'On repeat';
    r.d = 'What you finish again and again';
    r.w = t => `Finished ${n.get(t.id)} times`;
  } else if (k === 'second') {
    const s = second();
    l = s.map(x => x.t);
    const w = new Map(s.map(x => [x.t.id, x.say]));
    r.n = 'Second chances';
    r.d = 'Skipped once, then enjoyed at another time';
    r.w = t => w.get(t.id);
  } else if (k === 'forgot') {
    l = T.filter(
      t =>
        (S.data.favorites.includes(t.id) || (M.plays.get(t.id) || 0) > 1) && M.last.has(t.id) && Date.now() - M.last.get(t.id) > 21 * 864e5,
    ).slice(0, 30);
    r.n = 'Forgotten favorites';
    r.d = 'You loved these but have not played them for weeks';
  } else if (k === 'like') {
    const t = S.map.get(v);
    if (t) {
      l = [t, ...alike(t, 30)];
      r.m = Brain.topMood(t);
      r.n = `Like ${t.title}`;
      r.d = S.ear[v]?.v ? 'Songs that sound close to it' : 'Songs with a similar feel';
    }
  }
  r.ids = l.map(t => t.id);
  const WM = Brain.model(wc);
  r.why = Object.fromEntries(l.map(t => [t.id, r.w ? r.w(t) : Brain.why(t, wc, WM)]));
  l.forEach(P);
  S.mixes.set(ck, r);
  return r;
}
function near(x, y, n, c, seed) {
  const M = Brain.model(c),
    fit = t => {
      const p = t.pos || (t.pos = Brain.place(t));
      return Math.exp(-((p.x - x) ** 2 + ((p.y - y) * 0.85) ** 2) / 0.03);
    };
  let pool = S.tracks.filter(t => fit(t) > 0.3);
  if (pool.length < 20) pool = [...S.tracks].sort((a, b) => fit(b) - fit(a)).slice(0, 40);
  return Brain.pick(pool, c, n, seed, t => 2 * fit(t) + Brain.score(t, { ...c, mood: '' }, M));
}
const nearCount = (x, y) =>
  S.tracks.reduce((n, t) => {
    const p = t.pos || (t.pos = Brain.place(t));
    return n + (Math.exp(-((p.x - x) ** 2 + ((p.y - y) * 0.85) ** 2) / 0.03) > 0.3);
  }, 0);
function lift(c, M, seed) {
  // walk across the map from low to bright, taking the best song near each step
  const N = Math.min(24, S.tracks.length),
    r = rng(seed),
    used = new Set(),
    out = [],
    cn = {},
    q = S.tracks.map(t => ({ t, p: t.pos || (t.pos = Brain.place(t)), s: clamp(Brain.score(t, { ...c, mood: '' }, M), -1.5, 2) }));
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1 || 1),
      x = (1 - u) ** 2 * 0.17 + 2 * u * (1 - u) * 0.2 + u * u * 0.68,
      y = (1 - u) ** 2 * 0.2 + 2 * u * (1 - u) * 0.62 + u * u * 0.82;
    let b = null,
      bs = 1e9;
    for (const o of q) {
      if (used.has(o.t.id)) continue;
      const a = norm(o.t.artist),
        d =
          ((o.p.x - x) ** 2 + (o.p.y - y) ** 2) / 0.02 -
          o.s * 0.45 +
          (o.p.k < 0.3 ? 0.8 : 0) +
          (a && out.at(-1) && norm(out.at(-1).artist) === a ? 1 : 0) +
          (cn[a] || 0) * 0.35 +
          r() * 0.3;
      if (d < bs) {
        bs = d;
        b = o;
      }
    }
    if (!b) break;
    if (out.length >= 6 && Math.hypot(b.p.x - x, b.p.y - y) > 0.24) continue;
    used.add(b.t.id);
    const a = norm(b.t.artist);
    if (a) cn[a] = (cn[a] || 0) + 1;
    out.push(b.t);
  }
  return out;
}
function alike(t, n) {
  const s = Brain.sims(t.id),
    v = Brain.mood(t),
    g = Brain.genre(t),
    p = t.pos || Brain.place(t);
  return Brain.pick(
    S.tracks.filter(o => o !== t),
    ctx(''),
    n,
    t.id,
    o => {
      const i = Brain.ix?.get(o.id),
        q = o.pos || Brain.place(o);
      let z = s && i !== undefined ? s[i] * 4 : -0.4;
      const w = Brain.mood(o);
      for (const k of MK) z -= Math.abs(v[k] - w[k]) * 0.35;
      z -= Math.hypot(p.x - q.x, p.y - q.y);
      if (g && Brain.genre(o) === g) z += 0.6;
      if (t.artist && norm(o.artist) === norm(t.artist)) z += 0.5;
      if (!s && o.folder === t.folder && t.folder !== '/') z += 0.3;
      return z;
    },
    0.2,
  );
}
function second() {
  const sk = new Map(),
    out = new Map();
  for (const e of Brain.events) {
    if (e.o === 'skip') sk.set(e.id, e);
    else if (e.o === 'complete' && sk.has(e.id) && S.map.has(e.id)) {
      const s = sk.get(e.id),
        q = (a, b) => (a.ms === 'you' && a.m && a.m !== b.m ? `when ${MOODS[a.m].n.toLowerCase()}` : slot(new Date(a.t).getHours()).say),
        a = q(s, e),
        b = q(e, s);
      out.set(e.id, { t: S.map.get(e.id), say: a === b ? 'Skipped first, finished later' : `Skipped ${a}, finished ${b}` });
    }
  }
  return [...out.values()].reverse();
}
function feel(text) {
  const arts = [...new Set(S.tracks.map(t => t.artist).filter(Boolean))].sort((a, b) => b.length - a.length),
    u = understand(text, arts, S.data.ai.words);
  let key = '';
  if (u.mood) setMood(u.mood);
  if (u.taught) key = u.mood === 'sad' ? 'lift' : 'mood:' + u.mood;
  else if (u.artist) key = 'artist:' + u.artist;
  else if (u.genre && S.tracks.some(t => Brain.genre(t) === u.genre)) key = 'genre:' + u.genre;
  else if (u.fresh) key = 'fresh';
  else if (u.mood === 'sad') key = 'lift';
  else if (u.mood) key = 'mood:' + u.mood;
  else if (u.any) key = 'now';
  if (!key) {
    S.said = { text, none: true };
    return render();
  }
  let m = mix(key);
  if (!m.ids.length && u.mood) m = mix('now');
  S.said = { text, key: m.key };
  if (m.ids.length) playMix(m.key);
  render();
}
function playMix(key, start) {
  const m = mix(key);
  if (!m.ids.length) return toast('No songs fit this yet. Let Aura Player listen to your library, or set moods from a song’s menu.');
  S.src = 'mix:' + key;
  if (key.startsWith('mood:') && mood() !== key.slice(5)) setMood(key.slice(5));
  Map2.path = key === 'lift' || key === 'now' || /^(mood|spot)/.test(key) ? m.ids.slice(0, key === 'lift' ? 24 : 8) : null;
  play(m.ids, start, true);
}

// ============================================================ PLAYBACK: two decks, so one song can melt into the next
const decks = [$('a0'), $('a1')];
let di = 0,
  au = decks[0],
  preId = null,
  preOk = false,
  fading = 0,
  tok = 0,
  fails = 0;
let ac = null,
  G = [],
  an,
  pre,
  flt,
  lo,
  hi,
  vol,
  fd;
const FQ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
  FL = ['31', '62', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'];
const PRE = [
  ['Flat', 0, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['Bass', -3, [3, 6, 6, 3, 0, 0, 0, 0, 0, 0]],
  ['Bass Boost', -3, [7, 6, 5, 3, 1, 0, 0, 0, 0, 0]],
  ['Super Bass', -5, [10, 9, 7, 4, 1, 0, 0, 0, 0, 0]],
  ['Bass Extreme', -7, [12, 12, 10, 6, 2, 0, 0, 0, 0, 0]],
  ['Deep Bass', -4, [9, 7, 5, 2, 0, 0, 0, 0, 1, 2]],
  ['Soft Bass', -2, [3, 4, 3, 1, 0, 0, -1, -2, -2, -3]],
  ['Bass & Treble', -2, [6, 4, 2, 0, -2, -1, 1, 3, 5, 6]],
  ['Treble', -3, [0, 0, 0, 0, 0, 1, 2, 4, 6, 7]],
  ['Soft Treble', -1, [0, 0, 0, 0, 0, 0, 1, 2, 3, 3]],
  ['Soft', 0, [0, 0, 0, 0, 0, 0, -1, -3, -5, -6]],
  ['Vocal Boost', -1, [-2, -1, 0, 2, 4, 4, 3, 1, 0, 0]],
  ['Speaker (Loud)', 0, [-8, -4, 2, 4, 2, 1, 3, 4, 3, 1]],
  ['Classical', -1, [4, 3, 2, 0, 0, 0, 0, 0, 3, 4]],
  ['Dance', -4, [4, 8, 6, 1, 0, 0, 1, 3, 5, 3]],
  ['Electronic', -3, [6, 5, 1, 0, -2, 2, 1, 2, 5, 6]],
  ['Hip-Hop', -3, [7, 6, 3, 2, -1, -1, 1, 2, 4, 4]],
  ['Jazz', -1, [3, 2, 1, 2, -1, -1, 0, 1, 2, 3]],
  ['Pop', -1, [-1, -1, 0, 2, 3, 3, 2, 0, -1, -1]],
  ['Rock', -2, [5, 4, 2, -1, -2, 0, 3, 4, 5, 5]],
  ['Techno', -4, [9, 5, 0, -3, -4, -3, 0, 4, 7, 5]],
].map(([name, preamp, bands]) => ({ name, preamp, bands }));
async function wire() {
  if (PHONE) return;
  if (!ac) {
    try {
      ac = new AudioContext({ latencyHint: 'playback' });
      pre = ac.createGain();
      G = decks.map(d => {
        const g = ac.createGain();
        g.gain.value = 0;
        ac.createMediaElementSource(d).connect(g);
        g.connect(pre);
        return g;
      });
      let p = pre;
      flt = FQ.map(f => {
        const b = ac.createBiquadFilter();
        b.type = 'peaking';
        b.frequency.value = f;
        b.Q.value = f < 100 ? 1 : 1.4;
        p.connect(b);
        return (p = b);
      });
      lo = ac.createBiquadFilter();
      lo.type = 'lowshelf';
      lo.frequency.value = 200;
      hi = ac.createBiquadFilter();
      hi.type = 'highshelf';
      hi.frequency.value = 4500;
      const lim = ac.createDynamicsCompressor();
      lim.threshold.value = -1.5;
      lim.knee.value = 0;
      lim.ratio.value = 20;
      lim.attack.value = 0.002;
      lim.release.value = 0.12;
      an = ac.createAnalyser();
      an.fftSize = 1024;
      an.smoothingTimeConstant = 0.72;
      fd = new Uint8Array(an.frequencyBinCount);
      vol = ac.createGain();
      for (const d of decks) d.volume = 1;
      p.connect(lo);
      lo.connect(hi);
      hi.connect(lim);
      lim.connect(an);
      an.connect(vol);
      vol.connect(ac.destination);
      applyEq();
      setVol(S.vol, true);
    } catch (e) {
      console.error(e);
      ac = null;
    }
  }
  if (ac && ac.state === 'suspended') await Promise.race([ac.resume(), new Promise(r => setTimeout(r, 400))]).catch(() => {});
}
function applyEq() {
  if (!ac) return;
  const e = S.data.eq,
    on = e.enabled,
    n = ac.currentTime,
    s = (p, v) => p.setTargetAtTime(v, n, 0.03);
  s(pre.gain, on ? 10 ** (e.preamp / 20) : 1);
  flt.forEach((f, i) => s(f.gain, on ? e.bands[i] : 0));
  s(lo.gain, on ? e.bass : 0);
  s(hi.gain, on ? e.treble : 0);
}
const evenGain = id => {
  if (!S.data.sound.even) return 1;
  const l = S.ear[id]?.l;
  return clamp(10 ** ((-13 - (typeof l === 'number' && l > -60 ? l : -9.5)) / 20), 0.3, 1.7);
};
function ramp(i, v, sec) {
  if (PHONE) return;
  if (!ac) {
    if (decks[i].src) decks[i].volume = clamp(v ? (S.muted ? 0 : S.vol) : 0);
    return;
  }
  decks[i].volume = 1;
  const g = G[i].gain,
    n = ac.currentTime;
  g.cancelScheduledValues(n);
  g.setValueAtTime(g.value, n);
  if (sec > 1 && v === 0) {
    const a = g.value,
      c = new Float32Array(32);
    for (let k = 0; k < 32; k++) c[k] = a * Math.cos(((k / 31) * Math.PI) / 2);
    g.setValueCurveAtTime(c, n + 0.005, sec);
  } else g.linearRampToValueAtTime(v, n + Math.max(0.02, sec));
}
let lvS = 0,
  lvT = 0;
function level() {
  if (PHONE) return levelP();
  const n = performance.now();
  if (n - lvT < 14) return lvS;
  lvT = n;
  let b = 0;
  if (ac && an && !au.paused) {
    an.getByteFrequencyData(fd);
    for (let i = 1; i < 7; i++) b += fd[i];
    b = Math.pow(b / (6 * 255), 2.2);
  }
  lvS += (b - lvS) * (b > lvS ? 0.42 : 0.12);
  if (lvS < 0.002) lvS = 0;
  return lvS;
}
const shuf = a => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
function play(ids, start, keep) {
  if (!ids.length) return toast('No songs here to play');
  S.base = [...ids];
  if (S.shuffle && !keep) {
    S.queue = shuf(ids);
    if (start) S.queue = [start, ...S.queue.filter(i => i !== start)];
    S.qi = 0;
  } else {
    S.queue = [...ids];
    S.qi = start ? Math.max(0, ids.indexOf(start)) : 0;
  }
  load(S.queue[S.qi], 'user');
  skips = [];
}
function unload(i) {
  const d = decks[i];
  d.pause();
  if (d.src.startsWith('blob:')) URL.revokeObjectURL(d.src);
  d.removeAttribute('src');
  d.load();
  if (i !== di) {
    preId = null;
    preOk = false;
  }
}
function setSrc(i, f) {
  const d = decks[i];
  if (d.src.startsWith('blob:')) URL.revokeObjectURL(d.src);
  d.src = URL.createObjectURL(f);
  d.preload = 'auto';
}
async function load(id, why, fade = 0, at = 0) {
  if (PHONE) return loadP(id, why, at);
  S.cue = null;
  endListen(why);
  const t = S.map.get(id);
  if (!t) return;
  const k = ++tok,
    old = di,
    nd = 1 - di;
  clearTimeout(fading);
  fading = 0;
  S.cur = id;
  S.wave = null;
  pv.pause();
  renderNow();
  markRow();
  document.body.classList.add('busy');
  const quiet = fade ? fade : 0.16;
  try {
    if (!fade) ramp(old, 0, quiet);
    let ready = preId === id && !!decks[nd].src;
    if (!ready) {
      decks[nd].pause();
      const f = await t.h.getFile();
      if (k !== tok) return;
      setSrc(nd, f);
    } else if (decks[nd].currentTime > 0) decks[nd].currentTime = 0;
    preId = null;
    preOk = false;
    await wire();
    if (k !== tok) return;
    const el = decks[nd],
      od = decks[old];
    di = nd;
    au = el;
    el.playbackRate = S.rate;
    el.preservesPitch = true;
    el.volume = ac ? 1 : S.muted ? 0 : S.vol;
    if (fade) ramp(old, 0, fade);
    const done = () => {
      if (decks[di] !== od) od.pause();
    };
    fading = setTimeout(
      () => {
        fading = 0;
        done();
      },
      quiet * 1000 + 60,
    );
    ramp(nd, evenGain(id), fade ? Math.min(fade * 0.7, 2.4) : 0.05);
    startListen(t);
    if (at) el.currentTime = at;
    await el.play();
    if (k !== tok) return;
    fails = 0;
  } catch (e) {
    if (k !== tok || e.name === 'AbortError') return;
    document.body.classList.remove('busy');
    L = null;
    const na = e.name === 'NotAllowedError';
    toast(na ? 'Press play to start' : `Could not play ${t.title}`, na ? '' : 'err');
    if (!na && ++fails < 4 && S.queue.length > 1) setTimeout(() => k === tok && next('auto'), 900);
    return;
  }
  S.data.recent = [id, ...S.data.recent.filter(i => i !== id)].slice(0, 50);
  bookmark();
  save();
  session(t);
  Map2.cur = id;
  if (S.src === 'mix:lift') {
    const p = t.pos || Brain.place(t);
    S.data.ai.x = p.x;
    S.data.ai.y = p.y;
    setHue(hueAt(p.x, p.y));
    Map2.go(p.x, p.y);
  }
  Map2.wake();
  if (S.view.t === 'recent') render();
  onSong(t);
  await readTags(t);
  if (S.cur === id) {
    renderNow();
    session(t);
  }
  setTimeout(
    async () => {
      if (S.cur !== id) return;
      const had = !!S.ear[id];
      const w = await Ear.hear(t).catch(() => null);
      if (S.cur !== id) return;
      if (w) {
        S.wave = w;
        paintWave();
      }
      if (!had && S.ear[id]?.v) {
        ramp(di, evenGain(id), 2.5);
        Map2.move(id);
        renderNow();
      }
    },
    had0(id) ? 50 : 900,
  );
}
const had0 = id => !!S.ear[id];
function bookmark(on = !au.paused) {
  if (!S.map.has(S.cur) || S.cue) return;
  const a = Math.max(0, S.qi - 3),
    wait = PHONE && waitK, // the song is still on its way from Drive
    d = wait ? 0 : heard().duration;
  S.data.last = {
    on,
    w: WIN.trim(),
    id: S.cur,
    p: wait ? 0 : Math.round(heard().currentTime || 0),
    d: Math.round(d && isFinite(d) ? d : S.map.get(S.cur).dur || 0),
    src: S.src,
    q: S.queue.slice(a, a + 100),
    t: Date.now(),
  };
}
function cue() {
  // nothing plays in this window: show the last song, whichever window played it, ready to go on
  const r = S.data.recent[0],
    l = S.data.last || (r && { id: r, p: 0, d: 0, src: 'recent', q: [r] });
  if ((S.cur && !S.cue) || !l || !S.map.has(l.id) || (S.cue && S.cue.t === l.t)) return;
  const q = (l.q || []).filter(i => S.map.has(i));
  S.queue = q.includes(l.id) ? q : [l.id];
  S.base = [...S.queue];
  S.qi = S.queue.indexOf(l.id);
  S.src = l.src || 'recent';
  S.cur = l.id;
  S.cue = { p: l.d && l.p > l.d - 8 ? 0 : l.p || 0, d: l.d || 0, t: l.t };
  S.wave = null;
  Map2.cur = l.id;
  renderNow();
  markRow();
  const id = l.id;
  dbGet('w:' + id)
    .then(w => {
      if (w && S.cue && S.cur === id) {
        S.wave = w;
        paintWave();
      }
    })
    .catch(() => {});
  readTags(S.map.get(id)).then(() => {
    if (S.cue && S.cur === id) renderNow();
  });
}
function stop() {
  S.cue = null;
  tok++;
  endListen('user');
  for (const d of [0, 1]) unload(d);
  S.cur = null;
  S.wave = null;
  Map2.cur = null;
  Map2.path = null;
  document.body.classList.remove('busy');
  document.body.classList.remove('has');
  renderNow();
}
function toggle() {
  if (PHONE) Swap.end();
  if (S.cue) return load(S.cur, 'user', 0, S.cue.p);
  if (!S.cur) {
    if (S.view.t === 'home') return playMix('now');
    const a = ids_();
    return a.length ? ((S.src = srcName()), play(a)) : playMix('now');
  }
  if (au.paused) {
    if (!L) startListen(S.map.get(S.cur));
    wire();
    if (ac && G[di].gain.value < 0.05) ramp(di, evenGain(S.cur), 0.05);
    au.play().catch(() => {});
  } else au.pause();
}
function extend() {
  // keep the music going with songs that suit this moment
  if (!S.data.ai.autoplay || !S.tracks.length) return false;
  const seen = new Set(S.queue.slice(-150)),
    pool = S.tracks.filter(t => !seen.has(t.id) && (!PHONE || canPlay(t.id)));
  if (!pool.length) return false;
  const cur = S.map.get(S.cur),
    c = ctx(mood() || (cur ? Brain.topMood(cur) : '')),
    seed = 'x' + Date.now();
  const l = moodOn()
    ? near(S.data.ai.x, S.data.ai.y, 20, c, seed).filter(t => !seen.has(t.id) && (!PHONE || canPlay(t.id)))
    : Brain.blend(pool, c, 20, seed);
  const more = l.length ? l : Brain.blend(pool, c, 20, seed);
  S.queue.push(...Brain.flow(more, seed).map(t => t.id));
  if (!/^auto/.test(S.src)) S.src = 'auto|' + S.src;
  return true;
}
const showPaused = () => {
  document.body.classList.add('paused');
  qa('.ppi').forEach(u => u.setAttribute('href', '#i-play'));
  checkpoint();
  if (S.yield) S.yield = false;
  else if (L || au.ended) {
    bookmark(false);
    save();
  }
};
function peek() {
  if (!S.queue.length) return -1;
  if (PHONE) {
    const n = nextP(S.qi);
    if (n >= 0) return n;
    if (S.repeat === 'all') return nextP(-1);
    const k = S.queue.length;
    return extend() && S.queue.length > k ? nextP(k - 1) : -1;
  }
  if (S.qi + 1 < S.queue.length) return S.qi + 1;
  if (S.repeat === 'all') return 0;
  return extend() ? S.qi + 1 : -1;
}
function next(why = 'user', fade = 0) {
  if (!S.queue.length) return;
  let n = peek();
  if (n < 0) {
    if (why !== 'user') {
      endListen('ended');
      if (PHONE) au.pause();
      showPaused();
      return;
    }
    n = 0;
  }
  S.qi = n;
  load(S.queue[n], why === 'user' ? 'user' : 'ended', fade);
  renderQueue();
}
// Previous starts the song again when it has played for a while. With "always" it goes to the song before in any case.
function prev(always) {
  if (always !== true && au.currentTime > 3) {
    seekTo(0);
    return;
  }
  if (!S.queue.length) return;
  S.qi = (S.qi - 1 + S.queue.length) % S.queue.length;
  if (PHONE) for (let k = 0; k < S.queue.length && !canPlay(S.queue[S.qi]); k++) S.qi = (S.qi - 1 + S.queue.length) % S.queue.length;
  load(S.queue[S.qi], 'user');
  renderQueue();
}
function jump(i) {
  S.qi = i;
  load(S.queue[i], 'user');
  renderQueue();
}
function setShuffle(v) {
  S.shuffle = v;
  if (S.queue.length && S.cur) {
    const c = S.queue[S.qi];
    if (v) S.queue = [...S.queue.slice(0, S.qi + 1), ...shuf(S.queue.slice(S.qi + 1))];
    else if (S.base.includes(c)) {
      S.queue = [...S.base];
      S.qi = S.base.indexOf(c);
    }
  }
  S.data.settings.shuffle = v;
  save();
  renderBtns();
  renderQueue();
}
function setVol(v, quiet) {
  S.vol = clamp(v);
  if (S.vol > 0 && !quiet) S.muted = false;
  const g = S.muted ? 0 : Math.pow(S.vol, 1.6);
  if (ac) vol.gain.setTargetAtTime(g, ac.currentTime, 0.02);
  else for (const d of decks) d.volume = S.muted ? 0 : S.vol;
  if (!quiet) {
    S.data.settings.volume = S.vol;
    save();
  }
  renderBtns();
}
function session(t) {
  if (!navigator.mediaSession) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: t.title,
    artist: t.artist || 'Unknown artist',
    album: flabel(t.folder),
    artwork: t.art
      ? [{ src: t.art, sizes: '360x360', type: 'image/jpeg' }]
      : PHONE
        ? [{ src: coverP(t), sizes: '512x512', type: 'image/jpeg' }]
        : [],
  });
}
const seekTo = v => {
  if (PHONE) {
    if (Swap.job) return Swap.end(v);
    mineT = Date.now();
    lastT = v;
  }
  au.currentTime = v;
  if (PHONE) placeNow();
};
const giveWay = () => {
  if (!au.paused) {
    S.yield = true;
    au.pause();
  }
};
const pv = new Audio(),
  WIN = Math.random().toString(36).slice(2, 8) + ' ';
addEventListener('storage', e => {
  if (e.key === 'aura-now' && e.newValue && !e.newValue.startsWith(WIN)) {
    giveWay();
    pv.pause();
  }
});
function onTime() {
  if (PHONE) return onTimeP();
  tickListen();
  paintSeek();
  const d = au.duration,
    left = d - au.currentTime;
  if (!d || !isFinite(d) || S.repeat === 'one') return;
  if (!fading && (au.currentTime > 10 || left < 30) && left > 0.4) {
    const n = peek(),
      id = n < 0 ? null : S.queue[n];
    if (id && id !== preId && id !== S.cur && S.map.has(id)) {
      preId = id;
      preOk = false;
      const t = S.map.get(id),
        nd = 1 - di;
      t.h
        .getFile()
        .then(f => {
          if (preId === id && 1 - di === nd && !fading) setSrc(nd, f);
        })
        .catch(() => {
          if (preId === id) preId = null;
        });
    }
  }
  if (S.data.sound.fade && preOk && !fading && d > 45 && left <= 4.2 && left > 0.3 && S.sleep !== 'end' && S.queue[peek()] === preId)
    next('auto', Math.max(1, left - 0.15));
}
decks.forEach((d, i) => {
  const me = f => e => {
    if (d === au) f(e);
  };
  d.addEventListener('canplaythrough', () => {
    if (i !== di && preId) preOk = true;
  });
  d.addEventListener('timeupdate', me(onTime));
  d.addEventListener(
    'seeking',
    me(() => {
      if (PHONE && Swap.job) return;
      if (PHONE && !mineT) {
        if (!waitK && lastT > 1 && lastT > d.duration - 4) songOver();
        return;
      }
      if (L) {
        L.last = null;
        L.x++;
      }
    }),
  );
  d.addEventListener(
    'seeked',
    me(() => {
      if (PHONE) {
        if (Swap.job) return;
        mineT = 0;
        lastT = au.currentTime;
        placeNow();
      }
      if (L) L.last = au.currentTime;
      paintSeek();
    }),
  );
  d.addEventListener(
    'playing',
    me(() => {
      if (PHONE) {
        if (waitK || Swap.job) return;
        holdOff();
        arm();
        placeNow();
      }
      document.body.classList.remove('busy');
    }),
  );
  d.addEventListener(
    'waiting',
    me(() => (PHONE && Swap.job) || document.body.classList.add('busy')),
  );
  d.addEventListener(
    'loadedmetadata',
    me(() => {
      if (PHONE && (waitK || Swap.job)) return;
      if (L) {
        L.x = 0;
        L.last = 0;
      }
      const t = S.map.get(S.cur);
      if (t) {
        t.dur = au.duration;
        const e = document.querySelector(`.row[data-id="${CSS.escape(t.id)}"] .d`);
        if (e) e.textContent = fmt(t.dur);
      }
      paintSeek();
    }),
  );
  d.addEventListener(
    'ended',
    me(() => {
      if (S.sleep === 'end') {
        S.sleep = null;
        endListen('ended');
        renderBtns();
        showPaused();
        return;
      }
      if (S.repeat === 'one') {
        endListen('ended');
        const t = S.map.get(S.cur);
        if (t) {
          startListen(t);
          L.last = 0;
          au.currentTime = 0;
          au.play();
          return;
        }
      }
      next('auto');
    }),
  );
  d.addEventListener(
    'play',
    me(() => {
      if (PHONE && Swap.job) return;
      if (!pv.paused) pv.pause();
      S.since = Date.now();
      bookmark(true);
      save();
      try {
        localStorage.setItem('aura-now', WIN + Date.now());
      } catch {}
      document.body.classList.remove('paused');
      qa('.ppi').forEach(u => u.setAttribute('href', '#i-pause'));
      Map2.wake();
      Full.wake();
    }),
  );
  d.addEventListener(
    'pause',
    me(() => {
      if ((d.ended && d.duration) || (PHONE && Swap.job)) return;
      showPaused();
    }),
  );
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    checkpoint();
    if (!au.paused && !S.cue) {
      bookmark();
      save();
    }
  } else {
    Map2.wake();
    Full.wake();
    watch();
  }
});
addEventListener('focus', () => watch());
setInterval(() => {
  if (typeof S.sleep === 'number' && Date.now() >= S.sleep) {
    S.sleep = null;
    renderBtns();
    if (!au.paused) {
      if (PHONE) {
        Swap.end();
        return au.pause();
      }
      const v = S.vol,
        m = S.muted;
      if (ac) {
        vol.gain.cancelScheduledValues(ac.currentTime);
        vol.gain.setTargetAtTime(0, ac.currentTime, 5);
      }
      setTimeout(() => {
        au.pause();
        S.muted = m;
        setVol(v, true);
      }, 16000);
    }
  }
}, 1000);
