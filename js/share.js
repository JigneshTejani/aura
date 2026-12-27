'use strict';
// ============================================================ MAC AND IPHONE
// Songs and player data are in one Google Drive folder. Each device writes only its own files in "_Aura Sync" inside that folder, and takes in
// the files of the other device. Google Drive carries them.
// Two parts, both compressed: what changes often (lists, history), and what rarely changes (what Aura Player heard).
const SHARE = '_Aura Sync',
  ME = PHONE ? 'iphone' : 'mac',
  YOU = PHONE ? 'mac' : 'iphone',
  SMEM = 'mac-state.json',
  SFILE = n => [n + '.gz', n + '-sounds.gz'];
const pack = async s =>
    new Blob([await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()], {
      type: 'application/gzip',
    }),
  unpack = async b => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
let shareM = null,
  shareD = null,
  shareB = false;
const shareL = {};
// What was sent and what came in. The Mac keeps these notes next to its working copy, because they belong together.
async function shareMem() {
  if (PHONE) return (shareM ||= { seen: 0, them: 0, sig: '', pub: [], ns: [], ...(await dbGet('share').catch(() => null)) });
  let o = null;
  try {
    o = JSON.parse(await (await (await S.dir.getFileHandle(SMEM)).getFile()).text());
  } catch {}
  return (shareM = { seen: 0, them: 0, sig: '', pub: [], ns: [], ...o });
}
const shareKeep = m => {
  const { next, ...o } = m;
  return PHONE ? dbSet('share', o) : writeFile(S.dir, SMEM, JSON.stringify(o));
};
const shareSig = () => {
    const { settings, eq, sound, last, ...d } = S.data,
      e = S.hist.events,
      z = e.at(-1);
    return [hash(JSON.stringify(d)), last ? last.t : 0, e.length, S.hist.clearedAt || 0, z ? z.t + ':' + z.s : 0].join('|');
  },
  evKey = e => e.t + ':' + e.s;
async function shareBody() {
  const m = await shareMem(),
    sig = shareSig();
  if (sig === m.sig) return null;
  const n = Date.now(),
    has = new Set(PHONE ? m.ev : []);
  m.next = { n, sig, data: JSON.stringify(S.data) };
  if (!PHONE) {
    m.ns = [...m.ns, n].slice(-600);
    await shareKeep(m);
  }
  return pack(
    JSON.stringify({
      v: 1,
      n,
      seen: m.seen,
      ...(PHONE ? { log: REP.slice(-60) } : {}),
      data: S.data,
      hist: { ...S.hist, events: S.hist.events.filter(e => !has.has(evKey(e))) },
    }),
  );
} // the phone sends only the listens the Mac does not have yet
async function shareDone() {
  const m = shareM;
  if (!m?.next) return;
  m.sig = m.next.sig;
  m.pub.push([m.next.n, m.next.data]);
  m.next = null;
  const k = m.pub.findLastIndex(x => x[0] <= m.them);
  if (k > 0) m.pub.splice(0, k);
  while (m.pub.length > 30) m.pub.splice(1, 1);
  await shareKeep(m);
} // what the other side may still build on is kept
async function shareSounds() {
  const m = await shareMem(),
    has = new Set(PHONE ? m.ek : []),
    a = JSON.parse(packEar()).songs,
    k = Object.keys(a).filter(i => !has.has(i));
  if (!k.length || k.length === m.es) return null;
  const b = await pack(JSON.stringify({ v: 1, ear: Object.fromEntries(k.map(i => [i, a[i]])) }));
  return {
    b,
    done: () => {
      m.es = k.length;
      return shareKeep(m);
    },
  };
}
async function shareTake(txt) {
  const o = JSON.parse(txt.normalize('NFC')),
    m = await shareMem(),
    nf = new Map(S.tracks.filter(t => t.id !== t.id.normalize('NFC')).map(t => [t.id.normalize('NFC'), t.id])),
    f = i => nf.get(i) || i,
    arr = a => (a || []).map(f),
    obj = x => Object.fromEntries(Object.entries(x || {}).map(([k, v]) => [f(k), v]));
  if (o?.v !== 1) return false;
  if (o.ear) {
    m.ek = Object.keys(o.ear).map(f);
    const n = unpackEar(obj(o.ear));
    await shareKeep(m);
    if (n) {
      saveEar();
      refresh({ ear: 1 });
    }
    return n > 0;
  }
  if (!(o.n > m.seen) || !plain(o.data)) return false;
  const d = o.data,
    D = nf.size
      ? {
          ...d,
          favorites: arr(d.favorites),
          recent: arr(d.recent),
          playlists: (d.playlists || []).map(p => ({ ...p, trackIds: arr(p.trackIds) })),
          trackInfo: obj(d.trackInfo),
          metadata: obj(d.metadata),
          last: d.last && { ...d.last, id: f(d.last.id), q: arr(d.last.q) },
        }
      : d;
  const own1 = PHONE || !o.seen || m.ns.includes(o.seen);
  if (!own1) m.sig = ''; // the iPhone last read a file that another browser wrote: then nothing is removed here, and this page writes its own again
  const b = own1 && m.pub.filter(x => x[0] <= (o.seen || 0)).at(-1),
    A = S.data,
    own = { settings: A.settings, eq: A.eq, sound: A.sound, files: Math.max(A.files || 0, d.files || 0) };
  Object.assign(S.data, merge3(b ? JSON.parse(b[1]) : {}, A, D), own);
  if (S.data.last && S.data.last.w !== WIN.trim()) S.data.last = { ...S.data.last, on: false };
  Brain.favs = new Set(S.data.favorites);
  Brain.info = S.data.trackInfo;
  Brain._v.clear();
  Brain.touch();
  const ev = o.hist?.events || [];
  mergeHist({ ...o.hist, events: nf.size ? ev.map(e => ({ ...e, id: f(e.id) })) : ev });
  m.ev = ev.map(evKey);
  m.seen = o.n;
  m.them = o.seen || 0;
  await shareKeep(m);
  save();
  saveHist();
  refresh({ data: 1, hist: 1 });
  if (PHONE && S.view.t === 'phone') phoneView();
  return true;
}
// The file of this very device, but written by another window or another browser: what is new in it is taken in, and nothing is removed because of it.
// With "again", Aura Player was deleted and added again on the iPhone: then it also gets its own look and equalizer back.
async function shareBack(o, again) {
  if (o?.ear) {
    if (unpackEar(o.ear)) {
      saveEar();
      refresh({ ear: 1 });
    }
    return;
  }
  if (!plain(o?.data)) return;
  if (mergeHist(o.hist)) {
    saveHist();
    refresh({ hist: 1 });
  }
  const m = await shareMem();
  if (m.ns.includes(o.n)) return; // listens are always taken in, so not one is lost after a crash
  const A = S.data,
    B = again ? { ...A, ...o.data } : A;
  Object.assign(S.data, merge3({}, A, o.data), { settings: B.settings, eq: B.eq, sound: B.sound });
  if (again) settings();
  Brain.favs = new Set(S.data.favorites);
  Brain.info = S.data.trackInfo;
  Brain._v.clear();
  Brain.touch();
  m.sig = '';
  await shareKeep(m);
  save();
  refresh({ data: 1 });
}
// The Mac keeps a working copy of the player data in the browser, so Google Drive is not busy every second.
// A new browser starts from the copy in the folder. Gives null when the folder has no player data.
async function ownDir(h, make) {
  const box = await (await navigator.storage.getDirectory()).getDirectoryHandle('Aura data', { create: true });
  if (await exists(box, DATA)) return box;
  let D = null;
  try {
    D = await h.getDirectoryHandle(SHARE);
  } catch (e) {
    if (e.name !== 'NotFoundError') throw e;
  }
  const get = async (n, z = true) => {
    let f;
    if (!D) return null;
    try {
      f = await (await D.getFileHandle(n)).getFile();
    } catch (e) {
      if (e.name === 'NotFoundError') return null;
      throw e;
    }
    return JSON.parse(z ? await unpack(f) : await f.text());
  };
  const [f, g] = SFILE(ME),
    o = await get(f),
    s = await get(g),
    st = await get(SMEM, false).catch(() => null);
  if (!o) return make || (D && (await exists(D, SFILE(YOU)[0]))) ? box : null;
  if (o.v !== 1 || !plain(o.data)) throw new Error(f);
  const pub = st?.pub?.at?.(-1)?.[0] === o.n ? st.pub : [[o.n, JSON.stringify(o.data)]];
  if (s?.ear) await writeFile(box, SOUND, JSON.stringify({ version: 1, songs: s.ear }));
  if (o.hist) await writeFile(box, HIST, JSON.stringify(o.hist));
  await writeFile(box, SMEM, JSON.stringify({ seen: o.seen || 0, them: st?.them || 0, sig: '', pub, ns: pub.map(x => x[0]) }));
  await writeFile(box, DATA, JSON.stringify(o.data));
  return box; // this one last: it says that everything has arrived
}
async function shareMac(now) {
  // the Mac side. The iPhone side is in phone.js.
  if (PHONE || shareB || !S.root || !S.dir || (document.hidden && au.paused && now !== 1)) return;
  shareB = true;
  try {
    shareD = await S.root.getDirectoryHandle(SHARE, { create: true });
    let got = 0;
    for (const n of SFILE(ME)) {
      const y = await shareD
        .getFileHandle(n)
        .then(h => h.getFile())
        .catch(() => null);
      if (y && y.lastModified !== shareL[n]) {
        await shareBack(JSON.parse(await unpack(y)));
        shareL[n] = y.lastModified;
      }
    }
    for (const n of SFILE(YOU)) {
      const y = await shareD
        .getFileHandle(n)
        .then(h => h.getFile())
        .catch(() => null);
      if (y && y.lastModified !== shareL[n]) {
        if (await shareTake(await unpack(y))) got++;
        shareL[n] = y.lastModified;
      }
    }
    if (got) toast('Took in what you did on the iPhone');
    const [f, g] = SFILE(ME),
      b = await shareBody();
    if (b) {
      await writeFile(shareD, f, b);
      await shareDone();
    }
    const s = await shareSounds();
    if (s) {
      await writeFile(shareD, g, s.b);
      await s.done();
    }
  } catch (e) {
    console.warn('Share', e);
  } finally {
    shareB = false;
  }
}
if (!PHONE) {
  setInterval(shareMac, 20000);
  document.addEventListener('visibilitychange', () => shareMac(document.hidden ? 1 : 0));
}
const bothOn = () => (PHONE ? LIB.share?.got : shareM?.seen); // when the newest data of the other device came in
