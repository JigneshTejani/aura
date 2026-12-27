'use strict';
// ============================================================ PICTURES
// Every list opens with the pictures of its own songs, and every list can be a wall of pictures.
const gridOn = k => S.data.settings.grid?.[k] ?? k === 'cards';
const gridBtn = k => {
  const on = k.split(',').every(gridOn),
    l = on ? 'Show as a list' : 'Show as pictures';
  return `<button class="btn sq" data-act="grid" data-k="${k}" aria-label="${l}" title="${l}">${ic(on ? 'rows' : 'grid')}</button>`;
};
function setGrid(b) {
  const k = b.dataset.k.split(','),
    on = !k.every(gridOn),
    y = $('view').scrollTop;
  S.data.settings.grid = { ...S.data.settings.grid, ...Object.fromEntries(k.map(x => [x, on])) };
  save();
  render();
  $('view').scrollTop = y;
}
function mosaic(ids) {
  const N = SLIM ? 12 : 26,
    l = [],
    seen = new Set();
  for (const any of [0, 1])
    for (const i of ids) {
      if (l.length >= N) break;
      const t = S.map.get(i),
        k = any ? i : t && 'a' + norm(t.artist || t.title);
      if (!t || seen.has(k) || seen.has(i)) continue;
      seen.add(k);
      seen.add(i);
      l.push(t);
    }
  const n = l.length;
  if (!n) return '';
  if (n > 3) while (l.length < N) l.push(l[l.length - n]);
  return `<div class="mos${n < 4 ? ' one' : ''}" aria-hidden="true">${(n < 4 ? l.slice(0, 1) : l).map(t => artHtml(t).replace(' data-aid=', ' data-c="1" data-aid=')).join('')}</div>`;
}
const headP = (h, sub, ids, o = {}) => {
  const low = !o.cov && !ids?.length;
  return `<div class="lh${low ? ' low' : ''}">${o.cov ? `<canvas class="cov" data-cover="${esc(o.cov)}" data-big="1"></canvas>` : low ? '' : mosaic(ids)}<div>${o.crumb || ''}<h1>${h}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${o.acts ? `<div class="acts">${o.acts}</div>` : ''}</div>`;
};
// One card: go and v say where it leads, n is its name, s the line below, i the small icon, ids its songs
const cardArt = x => {
  const l = (x.ids || [])
      .slice(0, 5)
      .map(i => S.map.get(i))
      .filter(Boolean),
    a = l.find(t => t.art);
  return a
    ? `<span class="art" style="background:url(${a.art})"></span>`
    : `<span class="art" style="${l[0] ? tint(l[0]) : `--k:${hash(x.n) % 360}`}"${
        l[0]
          ? ` data-aid="${esc(l[0].id)}" data-more="${esc(
              l
                .slice(1)
                .map(t => t.id)
                .join('\n'),
            )}"`
          : ''
      }>${esc(initial(x.n))}</span>`;
};
const cardOf = x =>
  `<button class="fold" data-go="${x.go}" data-v="${esc(x.v)}"><span class="pic">${cardArt(x)}<span class="bd">${ic(x.i)}</span></span><div class="nw"><div class="tt">${esc(x.n)}</div><div class="ts">${esc(x.s)}</div>${x.f || ''}</div></button>`;
const cards = (l, c = '') => `<div class="folders${gridOn('cards') ? ' grid' : ''}${c}">${l.map(cardOf).join('')}</div>`;

// ============================================================ ARTISTS, ALBUMS, GENRES
const SEP = /\s*(?:,|;|\/|\||\bfeat\b\.?|\bft\b\.?)\s*/i,
  DUO = /\s+(?:&|and|x)\s+/i;
const artistsIn = a =>
  String(a || '')
    .split(SEP)
    .map(s => s.trim())
    .filter(s => norm(s).length > 1);
const Lib = {
  c: {},
  T: null,
  at: 0,
  sp: new Map(),
  nk: new Map(),
  get(k) {
    if (this.T !== S.tracks || Date.now() - this.at > 4000) {
      this.T = S.tracks;
      this.at = Date.now();
      this.c = {};
    }
    return (this.c[k] ||= this[k]().map(g => ({ ...g, n: Object.entries(g.names).sort((a, b) => b[1] - a[1])[0][0] })));
  },
  put(m, k, n, t) {
    let g = m.get(k);
    if (!g) m.set(k, (g = { v: k, names: {}, ids: [] }));
    g.names[n] = (g.names[n] || 0) + 1;
    g.ids.push(t.id);
  },
  artists() {
    // “A & B” are two singers when both also sing alone, otherwise it is the name of a duo
    const solo = new Set(),
      raw = new Map(),
      m = new Map(),
      N = s => {
        let k = this.nk.get(s);
        if (k === undefined) this.nk.set(s, (k = norm(s)));
        return k;
      };
    for (const t of S.tracks)
      if (t.artist && !raw.has(t.artist)) {
        let p = this.sp.get(t.artist);
        if (!p) this.sp.set(t.artist, (p = artistsIn(t.artist)));
        raw.set(t.artist, p);
        for (const s of p) if (!DUO.test(s)) solo.add(N(s));
      }
    for (const [a, p] of raw)
      raw.set(a, [
        ...new Set(
          p.flatMap(s => {
            const q = s.split(DUO);
            return q.length > 1 && q.every(z => solo.has(N(z))) ? q : [s];
          }),
        ),
      ]);
    for (const t of S.tracks) for (const s of raw.get(t.artist) || []) this.put(m, N(s), s, t);
    return [...m.values()];
  },
  albums() {
    const m = new Map();
    for (const t of S.tracks) {
      const a = S.data.trackInfo[t.id]?.al;
      if (a) this.put(m, norm(a), a, t);
    }
    return [...m.values()];
  },
  genres() {
    const m = new Map();
    for (const t of S.tracks) {
      const g = Brain.genre(t);
      if (g) this.put(m, g, g, t);
    }
    return [...m.values()];
  },
  one(t, v) {
    return this.get(t + 's').find(g => g.v === v);
  },
  of(t) {
    return this.get('artists').filter(g => g.ids.includes(t.id));
  },
};
const GKIND = { artists: ['Artists', 'artist', 'user'], albums: ['Albums', 'album', 'disc'], genres: ['Genres', 'genre', 'tag'] };
function groups(k) {
  const [h, w, i] = GKIND[k],
    s = S.csort || 'n',
    c = new Intl.Collator(undefined, { numeric: true }),
    l = [...Lib.get(k)].sort((a, b) => (s === 'n' && b.ids.length - a.ids.length) || c.compare(a.n, b.n)),
    left = k === 'albums' ? Tags.left : 0,
    rest = k === 'albums' && !Tags.on ? Tags.rest : 0;
  const V = $('view');
  V.innerHTML = headP(
    h,
    `${pl(l.length, w)}${left ? `. Reading album names, ${pl(left, 'song')} left` : ''}`,
    l.slice(0, 40).map(g => g.ids[0]),
    {
      acts: l.length
        ? `<span class="sp"></span>${gridBtn('cards')}<select class="btn" id="csort" aria-label="Sort by">${[
            ['n', 'Most songs'],
            ['a', 'Name'],
          ]
            .map(([v, n]) => `<option value="${v}" ${s === v ? 'selected' : ''}>${n}</option>`)
            .join('')}</select>`
        : '',
    },
  );
  if (rest)
    V.insertAdjacentHTML(
      'beforeend',
      `<div class="learn"><div><h2>${pl(rest, 'song')} not read yet</h2><p>Album names are inside the song files. Aura Player opens each song once. Songs that are only in Google Drive are downloaded for that.</p></div><button class="btn" data-act="read-albums">Read them</button></div>`,
    );
  if (!l.length)
    return rest
      ? 0
      : V.insertAdjacentHTML(
          'beforeend',
          k === 'albums'
            ? empty(
                'No album names yet',
                left
                  ? 'Aura Player is reading them from your songs. This takes a while the first time.'
                  : 'The names come from inside your song files. Songs without an album name are not listed here.',
              )
            : empty(`No ${w} names yet`, 'They come from the names of your songs.'),
        );
  const e = document.createElement('div');
  e.className = 'folders' + (gridOn('cards') ? ' grid' : '') + (k === 'artists' ? ' round' : '');
  let at = 0;
  const more = () => {
    e.insertAdjacentHTML(
      'beforeend',
      l
        .slice(at, at + 90)
        .map(g => cardOf({ go: w, v: g.v, n: g.n, s: pl(g.ids.length, 'song'), i, ids: g.ids }))
        .join(''),
    );
    at += 90;
    watchArt(e);
    if (at >= l.length) rowsLeft = null;
  };
  rowsLeft = more;
  more();
  V.append(e);
  watchArt(V);
}
function groupView(t) {
  const g = Lib.one(t, S.view.v),
    a = ids_(),
    y = t === 'album' && a.map(i => S.data.trackInfo[i]?.y).find(Boolean);
  listView(esc(g?.n || 'Not found'), `${pl(a.length, 'song')}${y ? `, ${y}` : ''}`, a, {
    sort: 1,
    crumb: `<div class="crumb"><button data-go="${t}s">${GKIND[t + 's'][0]}</button></div>`,
    none: ['Nothing here any more', 'The songs may have a new name now.'],
  });
}
// Album names are inside the song files. They are read once, one song after the other, when nothing else is going on.
// On the Mac, songs Aura Player has never opened may exist only in Google Drive. Those are not opened by themselves, only when you ask for it.
const Tags = {
  on: false,
  left: 0,
  rest: 0,
  dirty: false,
  async run(all) {
    if (this.on) return;
    this.on = true;
    const l = [];
    let rest = 0;
    for (const t of S.tracks) {
      if ((PHONE && !t.h.here) || S.data.trackInfo[t.id]?.al) continue;
      const c = await dbGet('t:' + t.id).catch(() => 0);
      if (c?.v === 2) {
        if (c.al || c.y) tagInfo(t, c);
        continue;
      }
      if (!c && !PHONE && !all) {
        rest++;
        continue;
      }
      l.push([t, c]);
    }
    this.left = l.length;
    this.rest = rest;
    let n = 0,
      at = Date.now();
    const show = () => {
      if (this.dirty) {
        this.dirty = false;
        save();
      }
      if (S.view.t === 'albums' && !busyUI()) render();
    };
    if (l.length || S.view.t === 'albums') show();
    for (const [t, c] of l) {
      while (Ear.run && !PHONE) await sleepT(4000);
      if (S.map.has(t.id))
        try {
          if (!c) {
            t.tagged = false;
            await readTags(t);
          } else {
            const f = await t.h.getFile(),
              h = new Uint8Array(await f.slice(0, 10).arrayBuffer());
            let o = null;
            if (h[0] === 73 && h[1] === 68 && h[2] === 51)
              o = parseTag(
                new Uint8Array(
                  await f
                    .slice(0, Math.min(3e5, (((h[6] & 127) << 21) | ((h[7] & 127) << 14) | ((h[8] & 127) << 7) | (h[9] & 127)) + 10))
                    .arrayBuffer(),
                ),
              );
            const z = { ...c, v: 2, ...(o ? albumTag(o) : {}) };
            await dbSet('t:' + t.id, z);
            tagInfo(t, z);
          }
        } catch {}
      this.left--;
      if (++n % 150 === 0 || Date.now() - at > 6e4) {
        at = Date.now();
        show();
      }
      await sleepT(PHONE ? 12 : 4);
    }
    this.on = false;
    this.left = 0;
    show();
  },
};
const sleepT = ms => new Promise(r => setTimeout(r, ms));

// ============================================================ WHAT KIND OF FILE A SONG IS
const BR1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  BR2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
async function sniff(f, name) {
  // reads only small parts of the file
  const rd = async (a, n) => new Uint8Array(await f.slice(a, a + n).arrayBuffer()),
    r = { t: (name.match(/\.([^.]+)$/) || ['', ''])[1].toUpperCase(), n: f.size };
  let p = 0,
    b = await rd(0, 4096),
    s = (o, n) => String.fromCharCode(...b.subarray(o, o + n)),
    u = o => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0,
    le = o => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  if (s(0, 3) === 'ID3') {
    p = 10 + (((b[6] & 127) << 21) | ((b[7] & 127) << 14) | ((b[8] & 127) << 7) | (b[9] & 127));
    b = await rd(p, 65536);
  }
  if (s(0, 4) === 'fLaC') {
    r.t = 'FLAC';
    r.hz = (b[18] << 12) | (b[19] << 4) | (b[20] >> 4);
    r.ch = ((b[20] >> 1) & 7) + 1;
    r.bit = (((b[20] & 1) << 4) | (b[21] >> 4)) + 1;
    const N = (b[21] & 15) * 2 ** 32 + u(22);
    if (N && r.hz) r.d = N / r.hz;
  } else if (s(0, 4) === 'RIFF') {
    for (let o = 12; o + 24 < b.length; o += 8 + le(o + 4) + (le(o + 4) & 1))
      if (s(o, 4) === 'fmt ') {
        r.t = 'WAV';
        r.ch = b[o + 10];
        r.hz = le(o + 12);
        r.k = Math.round((le(o + 16) * 8) / 1000);
        r.bit = b[o + 22];
        break;
      }
  } else if (s(0, 4) === 'OggS') {
    const o = 28;
    if (s(o, 8) === 'OpusHead') {
      r.t = 'OPUS';
      r.ch = b[o + 9];
      r.hz = 48000;
    } else if (s(o + 1, 6) === 'vorbis') {
      r.t = 'OGG';
      r.ch = b[o + 11];
      r.hz = le(o + 12);
    }
  } else if (s(4, 4) === 'ftyp') {
    const find = () => {
      for (let i = 0; i < b.length - 36; i++)
        if (
          (b[i] === 109 && b[i + 1] === 112 && b[i + 2] === 52 && b[i + 3] === 97) ||
          (b[i] === 97 && b[i + 1] === 108 && b[i + 2] === 97 && b[i + 3] === 99)
        ) {
          const hz = (b[i + 28] << 8) | b[i + 29],
            ch = (b[i + 20] << 8) | b[i + 21];
          if (hz > 7999 && ch && ch < 9) {
            r.t = b[i] === 97 ? 'ALAC' : 'AAC';
            r.hz = hz;
            r.ch = ch;
            return true;
          }
        }
      return false;
    };
    b = await rd(0, 4e5);
    if (!find()) {
      b = await rd(Math.max(0, f.size - 15e5), 15e5);
      find();
    }
  } else
    for (let i = 0; i < b.length - 4; i++) {
      if (b[i] !== 255 || (b[i + 1] & 224) !== 224) continue;
      const v = (b[i + 1] >> 3) & 3,
        l = (b[i + 1] >> 1) & 3,
        x = b[i + 2] >> 4,
        q = (b[i + 2] >> 2) & 3;
      if (l === 0 && (b[i + 1] & 246) === 240) {
        r.t = 'AAC';
        r.hz = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000][(b[i + 2] >> 2) & 15];
        r.ch = ((b[i + 2] & 1) << 2) | (b[i + 3] >> 6);
        break;
      }
      if (l !== 1 || v === 1 || x < 1 || x > 14 || q === 3) continue;
      const one = v === 3,
        k = (one ? BR1 : BR2)[x],
        hz = [44100, 48000, 32000][q] / (one ? 1 : v === 2 ? 2 : 4),
        len = Math.floor(((one ? 144 : 72) * k * 1000) / hz) + ((b[i + 2] >> 1) & 1),
        n = i + len;
      if (n + 1 < b.length && (b[n] !== 255 || (b[n + 1] & 224) !== 224)) continue; // the next frame must follow, else this was only by chance
      r.t = 'MP3';
      r.hz = hz;
      r.ch = b[i + 3] >> 6 === 3 ? 1 : 2;
      r.k = k;
      const o = i + (one ? (r.ch === 1 ? 21 : 36) : r.ch === 1 ? 13 : 21),
        h = s(o, 4);
      if ((h === 'Xing' || h === 'Info') && u(o + 4) & 1) {
        const N = u(o + 8),
          spf = one ? 1152 : 576;
        r.d = (N * spf) / hz;
        if (h === 'Xing') {
          r.vbr = true;
          r.k = Math.round(((f.size - p) * 8) / r.d / 1000);
        }
      } else r.d = ((f.size - p - i) * 8) / k / 1000;
      break;
    }
  return r;
}
const infOf = t =>
  t.inf
    ? Promise.resolve(t.inf)
    : (t.infJob ||= (async () => {
        const far = PHONE && !t.h.here,
          r = far
            ? { t: (t.name.match(/\.([^.]+)$/) || ['', ''])[1].toUpperCase(), n: LIB.files[t.id]?.n || 0 }
            : await sniff(await t.h.getFile(), t.name);
        const d = t.dur || r.d;
        if (!r.k && d && r.n && !far) r.k = Math.round((r.n * 8) / d / 1000);
        if (!far) t.inf = r;
        return r;
      })().finally(() => (t.infJob = null)));
const infLine = r => [r.t, r.k && `${r.k} kbps`, r.hz && `${+(r.hz / 1000).toFixed(2)} kHz`].filter(Boolean).join('  '),
  MBS = n => (n >= 1e9 ? (n / 1e9).toFixed(2) + ' GB' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB');
const KEYN = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
async function infoBox(id) {
  const t = S.map.get(id);
  if (!t) return;
  let r = { t: '', n: 0 };
  const x = S.data.trackInfo[id] || {},
    e = S.ear[id] || {},
    h = Brain.sayHeard(id),
    c = ctx(mood()),
    w = Brain.why(t, c, Brain.model(c)),
    ev = Brain.events.filter(q => q.id === id && q.o !== 'bounce'),
    fin = ev.filter(q => q.o === 'complete').length;
  const row = (a, b) => (b ? `<dt>${a}</dt><dd>${esc(b)}</dd>` : ''),
    draw = () =>
      `<div class="ih">${artHtml(t)}<div class="nw"><h2>${esc(t.title)}</h2><p>${esc(t.artist || 'No artist name')}</p></div></div><dl class="kv">${row('Quality', [r.t, r.k && `${r.k} kbps${r.vbr ? ' on average' : ''}`].filter(Boolean).join(', '))}${row('Sampling', r.hz && [`${+(r.hz / 1000).toFixed(2)} kHz`, r.bit && r.bit + ' bit', r.ch === 1 ? 'mono' : r.ch === 2 ? 'stereo' : r.ch && r.ch + ' channels'].filter(Boolean).join(', '))}${row('Size', r.n && MBS(r.n))}${row('Length', (t.dur || r.d) && fmt(t.dur || r.d))}${row('Album', x.al && x.al + (x.y ? `, ${x.y}` : ''))}${row('Genre', Brain.genre(t))}${row('Folder', flabel(t.folder))}${row('File', t.name)}${row('What Aura Player hears', [...h, e.b && `${e.b} beats a minute`, e.v && `${KEYN[e.k >> 1]} ${e.k & 1 ? 'major' : 'minor'}`].filter(Boolean).join(', '))}${row('Why now', id === S.cur && w)}${row('You played it', ev.length ? `${pl(ev.length, 'time')}, ${fin} to the end` : 'Not yet')}</dl><div class="acts"><button class="btn go" data-close>Done</button></div>`;
  modal(draw(), false);
  watchArt($('md'));
  const me = $('md').querySelector('.ih');
  try {
    r = await infOf(t);
  } catch (q) {
    r = { t: 'Could not read the file', n: 0 };
  }
  if (me.isConnected) {
    $('md').innerHTML = draw();
    watchArt($('md'));
    $('md').querySelector('.go')?.focus();
  }
}

// ============================================================ COLOURS OF A COVER
const BigP = {
  id: null,
  u: '',
  async of(t) {
    // the lists keep small pictures; the big card gets the real one from the file
    if (this.id === t.id) return this.u;
    if (!t.art || (PHONE && !t.h.here)) return '';
    const id = t.id;
    try {
      const f = await t.h.getFile(),
        h = new Uint8Array(await f.slice(0, 10).arrayBuffer());
      if (h[0] !== 73 || h[1] !== 68 || h[2] !== 51) return '';
      const n = ((h[6] & 127) << 21) | ((h[7] & 127) << 14) | ((h[8] & 127) << 7) | (h[9] & 127);
      if (n > 15e6) return '';
      const o = parseTag(new Uint8Array(await f.slice(0, n + 10).arrayBuffer()));
      if (!o?.img || o.img.size > 8e6) return '';
      const u = URL.createObjectURL(o.img),
        m = new Image();
      m.src = u;
      await m.decode();
      if (S.cur !== id || Math.min(m.naturalWidth, m.naturalHeight) <= 360) {
        URL.revokeObjectURL(u);
        if (S.cur === id) {
          this.drop();
          this.id = id;
        }
        return '';
      }
      this.drop();
      this.id = id;
      this.u = u;
      return u;
    } catch {
      return '';
    }
  },
  drop() {
    const u = this.u;
    if (u) setTimeout(() => URL.revokeObjectURL(u), 4000);
    this.u = '';
    this.id = null;
  },
};
async function palette(t) {
  // the four main colours of a picture, the strongest first
  if (t.pal !== undefined) return t.pal;
  if (!t.art) return null;
  t.pal = null;
  try {
    const m = new Image();
    m.src = t.art;
    await m.decode();
    const N = 20,
      c = document.createElement('canvas');
    c.width = c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(m, 0, 0, N, N);
    const d = x.getImageData(0, 0, N, N).data,
      P = [];
    const lin = v => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    for (let i = 0; i < d.length; i += 4) {
      const r = lin(d[i]),
        g = lin(d[i + 1]),
        b = lin(d[i + 2]),
        l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
        q = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
        s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b),
        A = 1.9779984951 * l - 2.428592205 * q + 0.4505937099 * s,
        B = 0.0259040371 * l + 0.7827717662 * q - 0.808675766 * s;
      P.push([0.2104542553 * l + 0.793617785 * q - 0.0040720468 * s, A, B, 0.12 + Math.hypot(A, B) * 9]);
    }
    const D = (p, q) => (p[0] - q[0]) ** 2 * 0.35 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
    let K = [P.reduce((a, b) => (b[3] > a[3] ? b : a))];
    while (K.length < 4)
      K.push(
        P.reduce(
          (a, p) => {
            const v = Math.min(...K.map(k => D(p, k))) * p[3];
            return v > a[0] ? [v, p] : a;
          },
          [-1, P[0]],
        )[1],
      );
    for (let n = 0; n < 7; n++) {
      const s = K.map(() => [0, 0, 0, 0]);
      for (const p of P) {
        let j = 0,
          b = 9;
        K.forEach((k, i) => {
          const v = D(p, k);
          if (v < b) {
            b = v;
            j = i;
          }
        });
        for (let i = 0; i < 3; i++) s[j][i] += p[i] * p[3];
        s[j][3] += p[3];
      }
      K = s.map((q, i) => (q[3] ? [q[0] / q[3], q[1] / q[3], q[2] / q[3], q[3]] : [...K[i].slice(0, 3), 0]));
    }
    t.pal = K.filter(k => k[3] > 0.5).sort((a, b) => b[3] - a[3]);
  } catch {
    t.pal = null;
  }
  return t.pal;
}
const glowC = (c, l, k = 1) => {
  const C = Math.hypot(c[1], c[2]),
    f = C < 0.012 ? 1 : Math.min(1.9, Math.max(1, 0.115 / C), 0.21 / C) * k;
  return [l, c[1] * f, c[2] * f];
};

// ============================================================ THE WAVEFORM
// Big player: now is always in the middle, right under the play button, and you pull the wave to move in the song.
// Bar at the bottom of the Mac page: the whole song at once. Its middle lies under the buttons, so the wave leaves room there and no second of the song is hidden.
const heard = () => (PHONE && Swap.a) || au, // the player you hear right now
  durNow = () => (S.cue ? S.cue.d : PHONE && waitK ? 0 : heard().duration && isFinite(heard().duration) ? heard().duration : 0),
  posNow = () => {
    const d = durNow();
    return !d || !S.cur ? 0 : clamp((S.cue ? S.cue.p : heard().currentTime) / d);
  };
const PITCH = PHONE ? 9 : 10,
  rollN = () => S.wave?.length || 240;
let pull = null;
const shownPos = () => {
  if (pull) return pull.p;
  const k = document.querySelector('.sk[data-k]');
  return k ? k.value / 1000 : posNow();
};
function sizeCv(cv) {
  const d = Math.min(2, devicePixelRatio || 1),
    W = cv.clientWidth,
    H = cv.clientHeight,
    w = Math.round(W * d),
    h = Math.round(H * d);
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
  const x = cv.getContext('2d');
  x.setTransform(d, 0, 0, d, 0, 0);
  x.clearRect(0, 0, W, H);
  return [x, W, H];
}
const inkOf = cv => {
  const s = getComputedStyle(cv);
  return [s.getPropertyValue('--won').trim(), s.getPropertyValue('--woff').trim()];
};
function drawRoll(cv, w, p, marks) {
  const [x, W, H] = sizeCv(cv);
  if (!W) return;
  const [on, off] = inkOf(cv),
    N = rollN(),
    c = W / 2,
    off0 = c - p * N * PITCH,
    a = Math.max(0, Math.floor(-off0 / PITCH)),
    b = Math.min(N, Math.ceil((W - off0) / PITCH)),
    bw = PITCH - 3;
  const bars = () => {
    x.beginPath();
    for (let i = a; i < b; i++) {
      const v = w ? 0.08 + 0.92 * (w[Math.floor((i / N) * w.length)] / 255) : 0.06,
        h = Math.max(bw, v * H * 0.94);
      x.roundRect(off0 + i * PITCH + 1.5, (H - h) / 2, bw, h, bw / 2);
    }
    x.fill();
  };
  x.save();
  x.beginPath();
  x.rect(0, 0, c, H);
  x.clip();
  x.fillStyle = on;
  bars();
  x.restore();
  x.save();
  x.beginPath();
  x.rect(c, 0, W - c, H);
  x.clip();
  x.fillStyle = off;
  bars();
  x.restore();
  if (marks)
    for (const m of marks) {
      const q = off0 + m * N * PITCH;
      if (q > 0 && q < W) {
        x.fillStyle = '#fff';
        x.beginPath();
        x.arc(q, H - 3, 2.5, 0, 7);
        x.fill();
      }
    }
}
const roomOf = w => {
  const t = w.closest('.pb')?.querySelector('.tr'),
    r = w.getBoundingClientRect(),
    k = t?.getBoundingClientRect(),
    W = r.width;
  if (!k || !k.width || k.left > r.right || k.right < r.left) return [W / 2, W / 2, W];
  return [clamp(k.left - r.left - 4, 0, W), clamp(k.right - r.left + 4, 0, W), W];
};
const barX = (p, [a, b, W]) => (p < 0.5 ? p * 2 * a : b + (p - 0.5) * 2 * (W - b)),
  barP = (x, [a, b, W]) => (x < a ? x / a / 2 : x > b ? 0.5 + (x - b) / (W - b) / 2 : 0.5);
function drawBar(w, p, hov) {
  const cv = w.querySelector('canvas'),
    [x, W, H] = sizeCv(cv);
  if (!W) return;
  const [on, off] = inkOf(cv),
    R = roomOf(w),
    s = S.wave,
    n = Math.floor(W / 5),
    at = barX(p, R),
    hx = hov >= 0 ? barX(hov, R) : -1;
  for (let i = 0; i < n; i++) {
    const q = i * 5 + 1.5,
      u = q < R[0] || q > R[1] ? barP(q, R) : 0.5 + ((q - (R[0] + R[1]) / 2) / W) * 0.25,
      v = s ? 0.07 + (0.93 * Math.max(...[0, 1].map(k => s[clamp(Math.floor(u * s.length) + k, 0, s.length - 1)]))) / 255 : 0.05,
      h = Math.max(3, v * H * 0.92),
      past = q < at;
    x.fillStyle = past ? on : off;
    x.globalAlpha = !past && hx >= 0 && q <= hx ? 0.6 : 1;
    x.beginPath();
    x.roundRect(q - 1.5, (H - h) / 2, 3.2, h, 1.6);
    x.fill();
  }
  x.globalAlpha = 1;
}
function paintWave() {
  const p = shownPos();
  for (const w of qa('.wr')) {
    if (!w.offsetParent) continue;
    w.closest('.full') ? drawRoll(w.querySelector('canvas'), S.wave, p, marksOf(S.cur)) : drawBar(w, p, w.hov ?? -1);
  }
}
{
  const at = (w, x) => {
    const r = w.getBoundingClientRect();
    return barP(clamp(x - r.left, 0, r.width), roomOf(w));
  };
  const done = e => {
    const d = pull;
    if (!d || (e && e.pointerId !== d.id)) return;
    pull = null;
    if (e?.type === 'pointerup') {
      const D = durNow();
      if (!d.go && d.full) {
        const r = d.w.getBoundingClientRect(),
          k = e.clientX - r.left - r.width / 2;
        if (Math.abs(k) < 16) return paintSeek(); // a touch on the line where the song is now: it just goes on
        d.p = clamp(d.p0 + k / (rollN() * PITCH));
      }
      if (D) {
        if (S.cue) S.cue.p = d.p * D;
        else seekTo(d.p * D);
      }
    }
    paintSeek();
    Full.wake();
  };
  document.addEventListener('pointerdown', e => {
    const w = e.target.closest?.('.wr');
    if (!w || e.button || !durNow()) return;
    const full = !!w.closest('.full');
    pull = { w, full, id: e.pointerId, x: e.clientX, p0: posNow(), p: full ? posNow() : at(w, e.clientX), go: !full };
    try {
      w.setPointerCapture(e.pointerId);
    } catch {}
    paintSeek();
  });
  document.addEventListener('pointermove', e => {
    const d = pull;
    if (!d || e.pointerId !== d.id) return;
    if (d.full) {
      const k = e.clientX - d.x;
      if (!d.go && Math.abs(k) < 5) return;
      d.go = true;
      d.p = clamp(d.p0 - k / (rollN() * PITCH));
    } else d.p = at(d.w, e.clientX);
    paintSeek();
  });
  document.addEventListener('pointerup', done);
  document.addEventListener('pointercancel', done);
  let wt = 0;
  document.addEventListener(
    'wheel',
    e => {
      const w = e.target.closest?.('.full .wr');
      if (!w || !durNow()) return;
      e.preventDefault();
      const k = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!pull) pull = { w, full: true, id: -1, p0: posNow(), p: posNow(), go: true };
      if (pull.id !== -1) return;
      pull.p = clamp(pull.p + k / (rollN() * PITCH));
      paintSeek();
      clearTimeout(wt);
      wt = setTimeout(() => {
        if (pull?.id === -1) done({ pointerId: -1, type: 'pointerup' });
      }, 160);
    },
    { passive: false },
  );
}

// ============================================================ THE MOVING PICTURE: a rangoli that opens with the music
// On the Mac it follows the sound itself. On the iPhone the song is measured once before, because iOS stops live sound analysis on a locked screen.
const Viz = {
  b: new Float32Array(16),
  sp: null,
  id: null,
  job: 0,
  spin: 0,
  get on() {
    return !!S.data.settings.viz;
  },
  async load() {
    // sixteen bands, 25 times a second
    const t = S.map.get(S.cur);
    if (!PHONE || !this.on || !t || this.id === t.id || !t.h.here) return;
    const id = (this.id = t.id),
      k = ++this.job;
    this.sp = null;
    try {
      const d = await Heavy.run('picture', () => (k === this.job ? Ear.decode(t) : {}));
      if (!d.whole || k !== this.job) return;
      const x = d.pcm,
        F = Math.floor(x.length / 640),
        o = new Uint8Array(F * 16),
        L = new Float32Array(F * 16),
        re = new Float32Array(512),
        im = new Float32Array(512),
        win = Float32Array.from({ length: 512 }, (_, i) => 0.5 - 0.5 * Math.cos((i * Math.PI) / 255.5)),
        E = Array.from({ length: 17 }, (_, i) => Math.max(i + 1, Math.round(1.6 * (250 / 1.6) ** (i / 16)))),
        C = Float32Array.from({ length: 256 }, (_, i) => Math.cos((i * Math.PI) / 256)),
        N = Float32Array.from({ length: 256 }, (_, i) => -Math.sin((i * Math.PI) / 256)),
        rev = Uint16Array.from({ length: 512 }, (_, i) => {
          let r = 0;
          for (let j = 0; j < 9; j++) r |= ((i >> j) & 1) << (8 - j);
          return r;
        });
      for (let f = 0; f < F; f++) {
        if (f % 400 === 399) {
          await sleepT(0);
          if (k !== this.job) return;
        }
        const a = f * 640;
        for (let i = 0; i < 512; i++) {
          re[rev[i]] = (x[a + i] || 0) * win[i];
          im[i] = 0;
        }
        for (let n = 1; n < 512; n *= 2)
          for (let i = 0; i < 512; i += n * 2)
            for (let j = 0; j < n; j++) {
              const q = j * (256 / n),
                u = i + j,
                v = u + n,
                r = re[v] * C[q] - im[v] * N[q],
                m = re[v] * N[q] + im[v] * C[q];
              re[v] = re[u] - r;
              im[v] = im[u] - m;
              re[u] += r;
              im[u] += m;
            }
        for (let z = 0; z < 16; z++) {
          let s = 0;
          for (let i = E[z]; i < Math.max(E[z] + 1, E[z + 1]); i++) s = Math.max(s, re[i] * re[i] + im[i] * im[i]);
          L[f * 16 + z] = 10 * Math.log10(s + 1e-9) + z * 1.1;
        }
      }
      let top = -90;
      const q = [];
      for (let i = 0; i < L.length; i += 37) q.push(L[i]);
      q.sort((a, b) => a - b);
      top = Math.max(-70, q[Math.floor(q.length * 0.985)] || -70);
      for (let i = 0; i < L.length; i++) o[i] = clamp((L[i] - top + 44) / 46) * 255;
      if (k === this.job) this.sp = o;
    } catch (e) {
      rep('picture: ' + e.message);
    }
  },
  read() {
    // how strong each band is right now
    const b = this.b,
      run = !au.paused && !(PHONE && waitK);
    let v = null;
    if (run && !PHONE && ac && an) {
      an.getByteFrequencyData(fd);
      const hz = ac.sampleRate / 1024;
      v = i => {
        const a = Math.max(1, Math.round((45 * 270 ** (i / 16)) / hz)),
          z = Math.max(a + 1, Math.round((45 * 270 ** ((i + 1) / 16)) / hz));
        let m = 0;
        for (let k = a; k < z && k < fd.length; k++) m = Math.max(m, fd[k]);
        return Math.pow(m / 255, 1.9) * (1 + i * 0.035);
      };
    } else if (run && this.sp && this.id === S.cur) {
      const f = heard().currentTime * 25,
        a = Math.min(Math.floor(f), this.sp.length / 16 - 2) * 16,
        q = f % 1;
      if (a >= 0) v = i => Math.pow((this.sp[a + i] * (1 - q) + this.sp[a + 16 + i] * q) / 255, 1.7);
    } else if (run) {
      const l = level(),
        c = heard().currentTime;
      v = i => clamp(l * (1.5 + 1.1 * Math.sin(c * (2.1 + i * 0.37) + i * 1.9)));
    }
    let m = 0;
    const raw = v ? b.map((_, i) => v(i)) : null;
    if (raw) {
      m = Math.max(...raw);
      this.pk = Math.max(m, 0.03, (this.pk || 0.3) * 0.9985);
    } // quiet songs move too: the loudest moment of the last seconds is full height
    for (let i = 0; i < 16; i++) {
      const n = raw ? clamp((raw[i] / this.pk) * 0.96) : 0;
      b[i] += (n - b[i]) * (n > b[i] ? 0.55 : 0.13);
    }
    return b;
  },
  draw(cv, ts, P) {
    const d = Math.min(2, devicePixelRatio || 1),
      W = cv.clientWidth,
      H = cv.clientHeight,
      w = Math.round(W * d),
      h = Math.round(H * d);
    if (!W) return;
    const x = cv.getContext('2d');
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    const b = this.read(),
      R = Math.min(W, H) / 2,
      dt = Math.min(60, ts - (this.t || ts));
    this.t = ts;
    const bass = (b[0] + b[1] + b[2]) / 3,
      sum = b.reduce((s, v) => s + v, 0) / 16;
    if (!calm.matches) this.spin += dt * (0.00006 + bass * 0.00032);
    x.setTransform(d, 0, 0, d, 0, 0);
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = `rgba(6,4,10,${calm.matches ? 1 : 0.3})`;
    x.fillRect(0, 0, W, H);
    x.translate(W / 2, H / 2);
    x.globalCompositeOperation = 'lighter';
    x.lineJoin = 'round';
    const col = (i, l, a) => {
      const c = P[i % P.length];
      return `oklab(${l} ${c[1].toFixed(3)} ${c[2].toFixed(3)} / ${a.toFixed(3)})`;
    };
    const petal = (r, l, g) => {
      x.beginPath();
      x.moveTo(r, 0);
      x.bezierCurveTo(r + l * 0.28, -g, r + l * 0.72, -g * 0.92, r + l, 0);
      x.bezierCurveTo(r + l * 0.72, g * 0.92, r + l * 0.28, g, r, 0);
    };
    // [petals, start, shortest, how far it opens, width, first band, bands, turns, colour]
    for (const [n, r0, l0, op, g, z, m, dir, c] of [
      [8, 0.05, 0.12, 0.2, 0.075, 0, 2, 1, 0],
      [8, 0.13, 0.14, 0.27, 0.1, 1, 3, -1, 1],
      [16, 0.3, 0.1, 0.27, 0.062, 3, 4, 0.7, 2],
      [16, 0.44, 0.09, 0.26, 0.05, 6, 4, -0.6, 0],
      [32, 0.62, 0.05, 0.23, 0.026, 9, 4, 0.45, 1],
      [32, 0.76, 0.03, 0.18, 0.018, 12, 4, -0.35, 2],
    ]) {
      for (let i = 0; i < n; i++) {
        const k = i % 2 ? i % n : (n - i) % n,
          v = b[Math.min(15, z + (Math.min(k, n - k) % m))],
          l = (l0 + op * v) * R,
          a = (i / n) * Math.PI * 2 + this.spin * dir;
        x.save();
        x.rotate(a);
        petal(r0 * R * (1 + bass * 0.05), l, g * R * (0.72 + v * 0.6));
        x.fillStyle = col(c, 0.56, 0.04 + v * 0.12);
        x.fill();
        x.strokeStyle = col(c, 0.78, 0.16 + v * 0.5);
        x.lineWidth = 1.1 + v * 1.5;
        x.stroke();
        x.restore();
      }
    }
    for (let i = 0; i < 32; i++) {
      const v = b[15 - Math.min(i % 16, 15 - (i % 16))],
        a = ((i + 0.5) / 32) * Math.PI * 2 + this.spin * 0.45;
      x.fillStyle = col(i % 2 ? 1 : 2, 0.88, 0.3 + v * 0.7);
      x.beginPath();
      x.arc(Math.cos(a) * R * (0.93 + v * 0.02), Math.sin(a) * R * (0.93 + v * 0.02), R * (0.006 + v * 0.011), 0, 7);
      x.fill();
    }
    const G = x.createRadialGradient(0, 0, 0, 0, 0, R * (0.07 + bass * 0.07));
    G.addColorStop(0, col(0, 0.9, 0.16 + sum * 0.22));
    G.addColorStop(1, col(0, 0.7, 0));
    x.fillStyle = G;
    x.beginPath();
    x.arc(0, 0, R * 0.24, 0, 7);
    x.fill();
    return sum;
  },
};
function vizSet(on) {
  S.data.settings.viz = on;
  save();
  const c = Full.el.querySelector('.viz');
  if (c) {
    c.hidden = !on;
    if (on) {
      const x = c.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = '#06040a';
      x.fillRect(0, 0, c.width, c.height);
    }
  }
  renderBtns();
  Viz.load();
  Full.wake();
}

// ============================================================ NOW PLAYING: the song fills the room
const AIR = PHONE && !!window.WebKitPlaybackTargetAvailabilityEvent && !!$('a0').webkitShowPlaybackTargetPicker;
const pill = (a, i, l, t) => `<button class="ib" data-act="${a}" aria-label="${l}" title="${t || l}">${ic(i)}</button>`;
const Full = {
  el: $('full'),
  raf: 0,
  cols: null,
  open() {
    const t = S.map.get(S.cur);
    if (!t) return;
    const a = $('npArt');
    this.back = document.activeElement;
    vt(() => {
      this.el.classList.remove('hidden');
      document.body.classList.add('big');
      this.fill();
      a.style.viewTransitionName = '';
      const b = this.el.querySelector('.big');
      if (b) b.style.viewTransitionName = 'art';
      if (!PHONE) this.el.querySelector('.ib').focus();
    }, [a, 'art']);
  },
  shut() {
    this.el.classList.add('hidden');
    this.el.replaceChildren();
    document.body.classList.remove('big');
    Map2.wake();
    requestAnimationFrame(paintWave);
  },
  close() {
    if (this.el.classList.contains('hidden')) return;
    const b = this.el.querySelector('.big');
    vt(
      () => {
        this.shut();
        $('npArt').style.viewTransitionName = 'art';
        this.back?.focus?.({ preventScroll: true });
      },
      b && [b, 'art'],
    );
  },
  fill() {
    const t = S.map.get(S.cur),
      e = this.el;
    if (!t) return;
    const q = S.map.get(S.queue[S.qi + 1]),
      f = S.data.favorites.includes(t.id),
      mk = marksOf(t.id).length,
      v = Viz.on;
    const inner = `<div class="card">${t.art ? `<div class="art big" style="background:url(${(BigP.id === t.id && BigP.u) || t.art})"></div>` : `<canvas class="art big" data-cover="like:${esc(t.id)}" data-big="1" role="img" aria-label="Stars show songs that sound like this one"></canvas>`}<canvas class="viz" ${v ? '' : 'hidden'} data-act="viz" aria-hidden="true"></canvas>
       <button class="ib tl" data-act="full" aria-label="Close" title="Close (Esc)">${ic('down')}</button>${AIR ? `<button class="ib tr1${a0Far() ? ' on' : ''}" data-act="air" aria-label="Play on another speaker">${ic('spk')}</button>` : ''}
       <button class="ib bl fav${f ? ' on' : ''}" data-act="fav-now" aria-label="Favorite" aria-pressed="${f}" title="Favorite (F)">${ic('heart')}</button><button class="ib br" data-act="menu-now" aria-label="More for this song" title="More">${ic('dots')}</button></div>
     <div class="fr"><h1 id="fT"><span>${esc(t.title)}</span></h1><div class="who"><span>${esc(t.artist || flabel(t.folder))}</span></div>
       <div class="md2">${pill('viz', 'rang', 'Moving picture')}${pill('timer', 'moon', 'Sleep timer and speed')}<span class="sp"></span>${pill('sound', 'eq', 'Equalizer', 'Equalizer (E)')}${pill('queue', 'list', 'Up next', 'Up next (Q)')}</div>
       <div class="dk"><div class="wv" ${mk ? 'title="The dots show where you skipped before"' : ''}><span class="cur">0:00</span><div class="wr"><canvas></canvas><input class="sk" type="range" min="0" max="1000" value="0" aria-label="Position in song"></div><span class="tot">0:00</span></div>
        <div class="tr"><button class="ib o" data-act="shuffle" aria-label="Shuffle" title="Shuffle (S)">${ic('shuf')}</button><button class="ib" data-act="prev" aria-label="Previous" title="Previous (←)">${ic('prev', 1)}</button><button class="pp" data-act="toggle" aria-label="Play or pause" title="Play or pause (Space)"><svg class="i f"><use class="ppi" href="#i-${au.paused ? 'play' : 'pause'}"/></svg></button><button class="ib" data-act="next" aria-label="Next" title="Next (→)">${ic('next', 1)}</button><button class="ib o" data-act="repeat" aria-label="Repeat" title="Repeat (L)">${ic('rep')}</button></div></div>
       <button class="inf" data-act="info-now" aria-label="Song info"></button>${q ? `<div class="nx tt">Next: ${esc(q.title)}</div>` : ''}</div>`;
    if (this.f && e.querySelector('.field')) {
      const act = document.activeElement?.closest?.('#full') && document.activeElement.dataset.act;
      [...e.children].slice(1).forEach(n => n.remove());
      e.insertAdjacentHTML('beforeend', inner);
      if (act) e.querySelector(`[data-act="${act}"]`)?.focus();
    } else {
      if (!this.cv) {
        this.cv = document.createElement('canvas');
        this.cv.className = 'field';
        this.f = new Field(this.cv, PHONE ? 0.35 : 0.4);
        this.f.gain = 2.6;
        this.f.fold = 0.3;
      }
      e.replaceChildren(this.cv);
      e.insertAdjacentHTML('beforeend', inner);
    }
    if (t.art)
      BigP.of(t).then(u => {
        const b = e.querySelector('div.big');
        if (u && b && S.cur === t.id) b.style.background = `url(${u})`;
      });
    const m = Brain.mood(t),
      l = MK.map(k => [m[k], MOODS[k].h]).sort((a, b) => b[0] - a[0]),
      h0 = l[0][0] > 0.2 ? l[0][1] : hueOf(t),
      h1 = l[1][0] > 0.25 ? l[1][1] : h0 + 58;
    this.paint(
      t.pal?.length
        ? t.pal.map(c => glowC(c, 0.5))
        : [lab(0.52, 0.16, h0), lab(0.42, 0.17, h1), lab(0.5, 0.17, h0 - 26), lab(0.36, 0.13, h0 + 40)],
    );
    if (t.art && t.pal === undefined)
      palette(t).then(p => {
        if (p?.length && S.cur === t.id && !e.classList.contains('hidden')) {
          this.paint(p.map(c => glowC(c, 0.5)));
          this.wake();
        }
      });
    const k = t.id;
    infOf(t)
      .then(r => {
        const o = e.querySelector('.inf');
        if (o && S.cur === k) o.textContent = infLine(r);
      })
      .catch(() => {});
    requestAnimationFrame(() =>
      qa('h1>span,.who>span', e).forEach(s => {
        const o = s.scrollWidth - s.parentNode.clientWidth + (SLIM ? 34 : 42);
        if (o > 43) {
          s.style.setProperty('--mx', -o + 'px');
          s.style.setProperty('--ms', (3 + o / 34).toFixed(1) + 's');
          s.classList.add('run');
        }
      }),
    );
    Viz.load();
    this.wake();
    paintCovers(e);
    paintSeek();
    renderBtns();
    Swipe.enter();
  },
  paint(C) {
    const c = i => C[i % C.length],
      dk = (q, l) => [l, q[1] * 0.8, q[2] * 0.8];
    this.cols = C;
    this.f.b = [
      { x: 0.2, y: 0.82, r: 0.5, w: 0.9, c: c(0) },
      { x: 0.86, y: 0.74, r: 0.5, w: 0.85, c: c(1) },
      { x: 0.5, y: 0.4, r: 0.42, w: 0.65, c: c(2) },
      { x: 0.05, y: 0.12, r: 0.46, w: 0.95, c: dk(c(3), 0.26) },
      { x: 0.95, y: 0.06, r: 0.5, w: 0.95, c: dk(c(1), 0.22) },
      { x: 0.5, y: 1.08, r: 0.36, w: 0.5, c: [Math.min(0.66, c(0)[0] + 0.14), c(0)[1], c(0)[2]] },
    ];
  },
  wake() {
    if (!this.raf && !this.el.classList.contains('hidden')) this.raf = requestAnimationFrame(t => this.frame(t));
  },
  frame(ts) {
    this.raf = 0;
    if (this.el.classList.contains('hidden') || document.hidden || !this.f) return;
    const lv = level();
    if (!this.last || ts - this.last > 30) {
      this.last = ts;
      this.f.draw(ts, lv);
      if (pull || !au.paused) paintWave();
    }
    let still = 0;
    if (Viz.on) {
      const c = this.el.querySelector('.viz');
      if (c && !c.hidden) still = Viz.draw(c, ts, this.cols || [lab(0.6, 0.17, hueNow)]) || 0;
    }
    if (!au.paused || lv > 0 || still > 0.004 || pull) this.raf = requestAnimationFrame(t => this.frame(t));
  },
};

// ---------------- Swipe the big picture: to the left for the next song, to the right for the one before
const Swipe = {
  on: false, // a finger moves the picture right now
  side: 0, // the new picture comes from here: 1 is right, -1 is left
  far: c => (SLIM ? innerWidth : c.offsetWidth * 0.45),
  put(c, x, ms) {
    c.style.transition = ms ? `transform ${ms}ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity ${ms}ms` : 'none';
    c.style.transform = x ? `translateX(${x}px) rotate(${(x / 40).toFixed(2)}deg)` : '';
    c.style.opacity = x ? Math.max(0, 1 - Math.abs(x) / this.far(c)) : '';
  },
  change(forward) {
    const c = Full.el.querySelector('.card'),
      go = () => (forward ? next('user') : prev(true));
    if (!c || calm.matches) return go();
    this.side = forward ? 1 : -1;
    this.was = S.cur;
    this.put(c, -this.side * this.far(c), 160);
    setTimeout(go, 130);
    clearTimeout(this.back);
    this.back = setTimeout(() => {
      const c = Full.el.querySelector('.card');
      if (this.side && c) this.put(c, 0, 250); // there is no other song: the same picture comes back
      this.side = 0;
    }, 1200);
  },
  // Full.fill calls this: the picture of the new song comes in
  enter() {
    const c = Full.el.querySelector('.card');
    if (!this.side || !c || S.cur === this.was) return;
    this.put(c, this.side * this.far(c));
    this.side = 0;
    c.getBoundingClientRect(); // so that it really starts there
    this.put(c, 0, 320);
  },
};
{
  const F = Full.el;
  let s = null, // where the finger went down
    skip = false;
  F.addEventListener('pointerdown', e => {
    const c = e.target.closest('.card');
    s =
      c && !e.button && e.isPrimary && !e.target.closest('button')
        ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, c }
        : null;
  });
  F.addEventListener('pointermove', e => {
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x,
      dy = e.clientY - s.y;
    if (!Swipe.on) {
      if (Math.abs(dx) < 9 && Math.abs(dy) < 9) return;
      if (Math.abs(dy) > Math.abs(dx)) return void (s = null); // up or down is not for us
      Swipe.on = true;
      s.c.setPointerCapture(s.id);
    }
    Swipe.put(s.c, dx);
  });
  const end = e => {
    if (!s || e.pointerId !== s.id) return;
    const { c, x, t } = s,
      dx = e.clientX - x,
      w = Math.abs(dx),
      fast = w / Math.max(1, e.timeStamp - t);
    s = null;
    if (!Swipe.on) return;
    Swipe.on = false;
    skip = true; // a swipe is not a click on the picture
    setTimeout(() => (skip = false), 80);
    if (e.type === 'pointerup' && (w > c.offsetWidth * 0.22 || (w > 28 && fast > 0.45))) Swipe.change(dx < 0);
    else Swipe.put(c, 0, 260);
  };
  F.addEventListener('pointerup', end);
  F.addEventListener('pointercancel', end);
  F.addEventListener('click', e => skip && (e.preventDefault(), e.stopPropagation()), true);
  // The same with two fingers on the trackpad of a Mac
  let sum = 0,
    last = 0,
    hold = 0;
  F.addEventListener(
    'wheel',
    e => {
      if (!e.target.closest('.card') || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); // else the browser goes back one page
      const now = e.timeStamp;
      if (now < hold) return void (hold = Math.max(hold, now + 90)); // still the same movement
      sum = now - last > 150 ? e.deltaX : sum + e.deltaX;
      last = now;
      if (Math.abs(sum) < 60) return;
      hold = now + 500;
      Swipe.change(sum > 0);
      sum = 0;
    },
    { passive: false },
  );
}
const a0Far = () => !!$('a0').webkitCurrentPlaybackTargetIsWireless;
if (AIR)
  $('a0').addEventListener('webkitcurrentplaybacktargetiswirelesschanged', () =>
    qa('.full .tr1').forEach(b => b.classList.toggle('on', a0Far())),
  );

// ============================================================ EQUALIZER
const eqActive = () => {
  const e = S.data.eq;
  return !!e.enabled && (e.preamp || e.bass || e.treble || e.bands.some(Boolean)) ? 1 : 0;
};
const dbl = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(v % 1 ? 1 : 0),
  eqGet = k => (isNaN(k) ? S.data.eq[k] : S.data.eq.bands[k]),
  eqHue = v => (150 - v * 5.6).toFixed(0); // more is warm, less is cool
const FNAME = [
  '31 hertz',
  '62 hertz',
  '125 hertz',
  '250 hertz',
  '500 hertz',
  '1 kilohertz',
  '2 kilohertz',
  '4 kilohertz',
  '8 kilohertz',
  '16 kilohertz',
];
const fader = (k, l, name) => {
  const v = eqGet(k);
  return `<div class="fd${k === 'preamp' ? ' pre' : ''}" role="slider" tabindex="0" aria-orientation="vertical" aria-label="${name}" aria-valuemin="-12" aria-valuemax="12" aria-valuenow="${v}" aria-valuetext="${dbl(v)} decibel" data-eq="${k}" style="--f:${(12 - v) / 24};--fc:${eqHue(v)}"><div class="tk"><i class="mk" style="--m:0"></i><i class="mk" style="--m:.5"></i><i class="mk" style="--m:1"></i><i class="gl"></i><i class="th"></i></div><b>${l}</b><output>${dbl(v)}</output></div>`;
};
const ARC = (a, b) => {
  const p = d => {
      const r = ((d - 90) * Math.PI) / 180;
      return (80 + 66 * Math.cos(r)).toFixed(2) + ' ' + (80 + 66 * Math.sin(r)).toFixed(2);
    },
    lo = Math.min(a, b),
    hi = Math.max(a, b);
  return hi - lo < 0.5 ? '' : `M${p(lo)}A66 66 0 ${hi - lo > 180 ? 1 : 0} 1 ${p(hi)}`;
};
const knobIn = v =>
  `<path class="rail" d="${ARC(-135, 135)}"/><path class="arc" d="${ARC(0, v * 11.25)}"/><circle class="dial" cx="80" cy="80" r="53"/><line class="tip1" x1="80" y1="36" x2="80" y2="50" transform="rotate(${v * 11.25} 80 80)"/>`;
const knob = (k, l) => {
  const v = eqGet(k);
  return `<div class="kn"><b>${l}</b><svg viewBox="0 0 160 160" role="slider" tabindex="0" aria-label="${l}" aria-valuemin="-12" aria-valuemax="12" aria-valuenow="${v}" aria-valuetext="${dbl(v)} decibel" data-eq="${k}" style="--fc:${eqHue(v)}">${knobIn(v)}</svg><output>${dbl(v)} dB</output></div>`;
};
const timerRows = () => {
  const left = typeof S.sleep === 'number' ? Math.max(1, Math.round((S.sleep - Date.now()) / 6e4)) : 0;
  return `<div class="opt"><div><strong>Speed</strong></div><div class="pick" style="margin:0">${RATES.map(r => `<button class="chip" data-rate="${r}" aria-pressed="${S.rate === r}">${r}×</button>`).join('')}</div></div>
   <div class="opt"><div><strong>Sleep timer</strong><span>${S.sleep === 'end' ? 'Stops after this song.' : left ? `Stops in ${left} min.` : PHONE ? 'Off' : 'Fades out and stops.'}</span></div><div class="pick" style="margin:0">${[
     ['0', 'Off'],
     ['15', '15 min'],
     ['30', '30 min'],
     ['60', '1 hour'],
     ['end', 'End of song'],
   ]
     .map(
       ([k, l]) =>
         `<button class="chip" data-sleep="${k}" aria-pressed="${k === '0' ? !S.sleep : k === 'end' ? S.sleep === 'end' : false}">${l}</button>`,
     )
     .join('')}</div></div>`;
};
function timerBox() {
  modal(
    `<h2>Sleep timer and speed</h2><div id="tmR">${timerRows()}</div><div class="acts"><button class="btn go" data-close>Done</button></div>`,
  );
}
const repaintTimer = () => {
  for (const id of ['tmR', 'eqT']) {
    const e = $(id);
    if (e) e.innerHTML = timerRows();
  }
  renderBtns();
};
function setRate(r) {
  S.rate = r;
  if (PHONE) {
    Swap.end();
    au.defaultPlaybackRate = au.playbackRate = r;
    placeNow();
  } else decks.forEach(d => (d.playbackRate = r));
  S.data.settings.playbackRate = r;
  save();
  repaintTimer();
}
function setSleep(k) {
  S.sleep = k === '0' ? null : k === 'end' ? 'end' : Date.now() + k * 6e4;
  repaintTimer();
  toast(k === '0' ? 'Sleep timer off' : k === 'end' ? 'Stops after this song' : `Stops in ${k} minutes`);
}
const EqP = {
  raf: 0,
  page() {
    const e = S.data.eq,
      D = S.data.sound,
      long = PHONE && eqActive() && tooLong(S.cur);
    $('view').innerHTML = `<section class="eqp${e.enabled ? '' : ' off'}" id="eqp"><h1>Equalizer</h1>
     <div class="eql"><div class="fds" id="fds">${fader('preamp', 'Preamp', 'Preamp')}${FL.map((l, i) => fader(i, l, FNAME[i])).join('')}</div><div class="crv"><canvas id="crv" role="img" aria-label="How the equalizer changes the sound, from deep to high"></canvas></div></div>
     <div class="eqr"><div class="eqb1"><button class="btn" data-act="eq-on" id="eqOn" aria-pressed="${e.enabled}">${e.enabled ? 'On' : 'Off'}</button><button class="btn pre1" data-act="eq-pre" id="eqPre" aria-label="Preset">${esc(e.preset)}</button><button class="btn out" data-act="eq-save">Save</button><button class="btn out" data-act="eq-reset">Reset</button></div><div class="kns">${knob('bass', 'Bass')}${knob('treble', 'Treble')}</div></div>
     <div class="more1">${PHONE ? '' : `${sw('sEven', D.even, 'Even volume', 'Loud and quiet songs play at the same level.')}${sw('sFade', D.fade, 'Smooth changes', 'One song fades into the next over 4 seconds.')}`}<div id="eqT">${timerRows()}</div>${PHONE ? `<div class="opt"><span id="eqS">${long ? 'This song is too long for the equalizer, so it plays without it.' : EQHINT}</span></div>` : ''}</div></section>`;
    if (!PHONE) {
      $('sEven').onchange = x => {
        D.even = x.target.checked;
        if (S.cur) ramp(di, evenGain(S.cur), 0.4);
        save();
      };
      $('sFade').onchange = x => {
        D.fade = x.target.checked;
        save();
      };
    }
    this.wake();
  },
  paint() {
    // after a change: only what moved is drawn again, so a finger never loses its fader
    const e = S.data.eq;
    $('eqp')?.classList.toggle('off', !e.enabled);
    const o = $('eqOn');
    if (o) {
      o.textContent = e.enabled ? 'On' : 'Off';
      o.setAttribute('aria-pressed', e.enabled);
      $('eqPre').textContent = e.preset;
    }
    for (const f of qa('[data-eq]')) {
      const v = eqGet(f.dataset.eq);
      f.style.setProperty('--fc', eqHue(v));
      f.setAttribute('aria-valuenow', v);
      f.setAttribute('aria-valuetext', dbl(v) + ' decibel');
      if (f.classList.contains('fd')) {
        f.style.setProperty('--f', (12 - v) / 24);
        f.querySelector('output').textContent = dbl(v);
      } else {
        f.innerHTML = knobIn(v);
        f.parentNode.querySelector('output').textContent = dbl(v) + ' dB';
      }
    }
    this.wake();
  },
  set(k, v) {
    const e = S.data.eq;
    v = clamp(Math.round(v * 2) / 2, -12, 12);
    if (v === eqGet(k)) return;
    if (!e.enabled) e.enabled = true;
    isNaN(k) ? (e[k] = v) : (e.bands[k] = v);
    if (k !== 'bass' && k !== 'treble') e.preset = 'Custom';
    this.changed();
  },
  use(p) {
    const e = S.data.eq;
    e.preset = p.name;
    e.preamp = p.preamp || 0;
    e.bands = [...p.bands];
    e.enabled = true;
    this.changed();
  },
  changed() {
    applyEq();
    if (PHONE) eqSoon();
    save();
    this.paint();
    renderBtns();
  },
  curve(f) {
    // the real answer of the filters at one frequency, in decibel
    const e = S.data.eq;
    if (!e.enabled) return 0;
    const w = (2 * Math.PI * f) / 44100,
      c = Math.cos(w),
      c2 = Math.cos(2 * w),
      s = Math.sin(w),
      s2 = Math.sin(2 * w);
    let g = e.preamp;
    const add = (b0, b1, b2, a0, a1, a2) => {
      const n = (b0 + b1 * c + b2 * c2) ** 2 + (b1 * s + b2 * s2) ** 2,
        d = (a0 + a1 * c + a2 * c2) ** 2 + (a1 * s + a2 * s2) ** 2;
      g += 10 * Math.log10(n / d);
    };
    FQ.forEach((q, i) => {
      const v = e.bands[i];
      if (!v) return;
      const A = 10 ** (v / 40),
        W = (2 * Math.PI * q) / 44100,
        C = Math.cos(W),
        L = Math.sin(W) / (2 * (q < 100 ? 1 : 1.4));
      add(1 + L * A, -2 * C, 1 - L * A, 1 + L / A, -2 * C, 1 - L / A);
    });
    for (const [k, q, hi] of [
      ['bass', 200, 0],
      ['treble', 4500, 1],
    ]) {
      const v = e[k];
      if (!v) continue;
      const A = 10 ** (v / 40),
        W = (2 * Math.PI * q) / 44100,
        C = Math.cos(W),
        L = (Math.sin(W) / 2) * Math.SQRT2,
        r = 2 * Math.sqrt(A) * L,
        m = hi ? -1 : 1;
      add(
        A * (A + 1 - m * (A - 1) * C + r),
        m * 2 * A * (A - 1 - m * (A + 1) * C),
        A * (A + 1 - m * (A - 1) * C - r),
        A + 1 + m * (A - 1) * C + r,
        -m * 2 * (A - 1 + m * (A + 1) * C),
        A + 1 + m * (A - 1) * C - r,
      );
    }
    return g;
  },
  wake() {
    if (!this.raf) this.raf = requestAnimationFrame(() => this.frame());
  },
  frame() {
    this.raf = 0;
    const cv = $('crv');
    if (!cv || document.hidden) return;
    const [x, W, H] = sizeCv(cv),
      b = Viz.read(),
      st = getComputedStyle(cv),
      ink = st.color,
      on = S.data.eq.enabled;
    let live = 0;
    const n = Math.floor(W / 11);
    x.fillStyle = ink;
    for (let i = 0; i < n; i++) {
      const q = (i / (n - 1)) * 15,
        a = Math.floor(q),
        v = b[a] * (1 - (q % 1)) + (b[a + 1] || 0) * (q % 1);
      live = Math.max(live, v);
      const h = Math.max(3, v * H * 0.86);
      x.globalAlpha = 0.16 + 0.3 * v;
      x.beginPath();
      x.roundRect(i * 11 + 2, (H - h) / 2, 7, h, 3.5);
      x.fill();
    }
    x.globalAlpha = on ? 1 : 0.4;
    x.strokeStyle = ink;
    x.lineWidth = 2.4;
    x.lineJoin = 'round';
    x.beginPath();
    for (let i = 0; i <= W; i += 3) {
      const y = H / 2 - (clamp(this.curve(20 * 1000 ** (i / W)), -20, 20) / 20) * (H / 2 - 6);
      i ? x.lineTo(i, y) : x.moveTo(i, y);
    }
    x.stroke();
    x.globalAlpha = 1;
    if (live > 0.004 || !au.paused) this.raf = requestAnimationFrame(() => this.frame());
  },
};
const EQHINT = 'Every song gets your sound before it plays, so it also works on the lock screen. A change is heard after about a second.';
{
  let d = null;
  const spot = e => e.target.closest?.('[data-eq]');
  document.addEventListener('pointerdown', e => {
    const f = spot(e);
    if (!f || e.button) return;
    const t = f.querySelector('.tk'),
      h = t ? t.clientHeight - (f.querySelector('.th').offsetHeight || 66) : 230,
      n = Date.now();
    if (t) f.focus({ preventScroll: true });
    if (EqP.tap && EqP.tap[0] === f.dataset.eq && n - EqP.tap[1] < 330) {
      EqP.tap = null;
      d = null;
      return EqP.set(f.dataset.eq, 0);
    }
    EqP.tap = [f.dataset.eq, n];
    d = { k: f.dataset.eq, id: e.pointerId, y: e.clientY, x: e.clientX, v: eqGet(f.dataset.eq), h, round: !t };
    try {
      f.setPointerCapture(e.pointerId);
    } catch {}
    e.preventDefault();
  });
  document.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    const m = d.y - e.clientY + (d.round ? e.clientX - d.x : 0);
    if (Math.abs(m) > 4) EqP.tap = null;
    EqP.set(d.k, d.v + (m / d.h) * 24);
  });
  for (const n of ['pointerup', 'pointercancel'])
    document.addEventListener(n, e => {
      if (d && e.pointerId === d.id) d = null;
    });
  document.addEventListener(
    'keydown',
    e => {
      const f = e.target.closest?.('[data-eq]');
      if (!f) return;
      const k = f.dataset.eq,
        v = eqGet(k),
        n = {
          ArrowUp: v + 0.5,
          ArrowRight: v + 0.5,
          ArrowDown: v - 0.5,
          ArrowLeft: v - 0.5,
          PageUp: v + 3,
          PageDown: v - 3,
          Home: -12,
          End: 12,
          0: 0,
        }[e.key];
      if (n === undefined) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      EqP.set(k, n);
    },
    true,
  );
}
// What the new buttons do
const ACTL = {
  'read-albums': () => {
    Tags.run(true);
    toast('Reading album names in the background');
    setTimeout(() => S.view.t === 'albums' && render(), 1500);
  },
  grid: setGrid,
  viz: () => vizSet(!Viz.on),
  timer: timerBox,
  air: () => {
    try {
      $('a0').webkitShowPlaybackTargetPicker();
    } catch (e) {
      toast('This iPhone did not open the list of speakers', 'err');
    }
  },
  'menu-now': b => S.cur && songMenu(S.cur, b),
  'info-now': () => S.cur && infoBox(S.cur),
  more: b =>
    menu(b, [
      ['globe', 'Discover', () => go({ t: 'discover' })],
      ['chart', 'Your listening', () => go({ t: 'insights' })],
      null,
      ['file', 'Add downloaded songs', () => ACT.import()],
      ['gear', 'Settings', settingsBox],
    ]),
  'list-menu': b =>
    menu(
      b,
      b.dataset.k
        .split('|')
        .map(k => TOOL[k])
        .map(([i, l, , c], n) => [i, l, () => ACT[b.dataset.k.split('|')[n]](), c]),
    ),
  'eq-on': () => {
    S.data.eq.enabled = !S.data.eq.enabled;
    EqP.changed();
  },
  'eq-reset': () => {
    const e = S.data.eq;
    e.bass = e.treble = 0;
    EqP.use(PRE[0]);
  },
  'eq-pre': b => {
    const e = S.data.eq,
      own = e.customPresets || [];
    menu(b, [
      ...own.map(p => [p.name === e.preset ? 'ok' : 'user', p.name, () => EqP.use(p)]),
      ...(own.length ? [null] : []),
      ...PRE.map(p => [p.name === e.preset ? 'ok' : 'eq', p.name, () => EqP.use(p)]),
      ...(own.some(p => p.name === e.preset)
        ? [
            null,
            [
              'trash',
              'Delete this preset',
              () => {
                e.customPresets = own.filter(p => p.name !== e.preset);
                e.preset = 'Custom';
                EqP.changed();
              },
              'bad',
            ],
          ]
        : []),
    ]);
  },
  'eq-save': () =>
    ask('Save your sound', '', 'Name of the preset', 'Save', n => {
      const e = S.data.eq;
      e.customPresets = e.customPresets.filter(p => p.name !== n);
      e.customPresets.push({ name: n, preamp: e.preamp, bands: [...e.bands] });
      e.preset = n;
      save();
      EqP.paint();
      toast(`Saved ${n}`);
    }),
};
// Buttons of a list that are not needed every day: words on the Mac, one menu on the iPhone
const TOOL = {
  'mix-again': ['rep', 'New selection'],
  'mix-save': ['plus', 'Save as playlist'],
  'ren-pl': ['edit', 'Rename playlist'],
  'del-pl': ['trash', 'Delete playlist', , 'bad'],
  'clear-recent': ['x', 'Clear this list'],
};
const tools = l =>
  !l?.length
    ? ''
    : SLIM
      ? `<button class="btn sq" data-act="list-menu" data-k="${l.join('|')}" aria-label="More">${ic('dots')}</button>`
      : l.map(k => `<button class="btn" data-act="${k}">${TOOL[k][1]}</button>`).join('');
