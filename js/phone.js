'use strict';
// ============================================================ PHONE
// On the iPhone the songs live in Google Drive and, once saved, on the phone itself.
// To the rest of Aura Player this looks like a normal folder, so every list, mood and menu works the same way.
const sleepMs = ms => new Promise(r => setTimeout(r, ms)),
  upOf = p => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : ''),
  baseOf = p => p.slice(p.lastIndexOf('/') + 1),
  extOf = n => (n.match(/\.([^./]+)$/) || ['', ''])[1].toLowerCase(),
  none = () => new DOMException('Not found', 'NotFoundError');
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)),
  HOMEAPP = !!navigator.standalone || matchMedia('(display-mode: standalone)').matches,
  HERE = location.origin + location.pathname.replace(/index\.html$/, '');
const MIME = {
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    mp4: 'audio/mp4',
    aac: 'audio/aac',
    flac: 'audio/flac',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    opus: 'audio/ogg',
    webm: 'audio/webm',
  },
  mimeOf = n => MIME[extOf(n)] || 'application/octet-stream';
const GB = n => (n >= 1e9 ? (n / 1e9).toFixed(n < 1e10 ? 1 : 0) + ' GB' : n >= 1e6 ? Math.round(n / 1e6) + ' MB' : n > 0 ? '1 MB' : '0 MB');
const REP = [],
  rep = m => {
    REP.push(new Date().toTimeString().slice(0, 8) + ' ' + String(m).slice(0, 260));
    if (REP.length > 300) REP.splice(0, 60);
    if (PHONE)
      try {
        localStorage.setItem('aura-log', JSON.stringify(REP.slice(-60)));
      } catch {}
  }; // what happened, for "Copy report". Never holds keys. It is kept, so it also tells what was before iOS closed the app.
// A mark that Aura Player is open. When it is still there at the next start, iOS closed the app without a word.
let alive = () => {};
function aliveOn() {
  const K = 'aura-open',
    put = v => {
      try {
        localStorage.setItem(K, JSON.stringify(v));
      } catch {}
    };
  let o = null;
  try {
    REP.push(...JSON.parse(localStorage.getItem('aura-log') || '[]'));
    o = JSON.parse(localStorage.getItem(K) || 'null');
  } catch {}
  const sec = o ? Math.round((Date.now() - o.t) / 1000) : 0;
  rep(
    'start' +
      (o && !o.off ? `, iOS closed the app ${sec} s ago${o.on ? ' while a song played' : ''}${o.w ? ', busy with ' + o.w : ''}` : ''),
  );
  if (o && !o.off && o.on && sec < 90) setTimeout(() => toast('iPhone closed Aura Player for a moment. Tap Play to go on.'), 1500);
  alive = off => put({ t: Date.now(), on: !!waitK || !au.paused, w: Heavy.now, off: off === true || document.hidden });
  addEventListener('pagehide', () => alive(true));
  document.addEventListener('visibilitychange', () => alive());
  alive();
}

// ---------------- The list of songs: path -> i: Drive id, n: size, m: changed, h: checksum, k: name on the phone, s: saved here, u: waits to go to Drive
let LIB = { v: 1, root: '', name: 'Music', at: 0, dirs: {}, files: {} },
  OPS = [],
  PREF = { keep: '', paused: false },
  treeC = null,
  libT = 0;
const libNow = () => {
    clearTimeout(libT);
    libT = 0;
    return Promise.all([dbSet('lib', LIB), dbSet('ops', OPS)]).catch(e => rep('list not saved: ' + e));
  },
  libSave = () => {
    treeC = null;
    if (!libT) libT = setTimeout(libNow, 900);
  };
const tree = () => {
  if (treeC) return treeC;
  const t = new Map(),
    at = p => {
      let o = t.get(p);
      if (!o) {
        t.set(p, (o = { d: new Set(), f: [] }));
        if (p) at(upOf(p)).d.add(baseOf(p));
      }
      return o;
    };
  at('');
  for (const p in LIB.dirs) at(p);
  for (const p in LIB.files) at(upOf(p)).f.push(baseOf(p));
  return (treeC = t);
};
const pathOf = r => {
  for (const p in LIB.files) if (LIB.files[p] === r) return p;
  return null;
};
const isHere = id => !!LIB.files[id]?.s,
  canPlay = id => {
    const r = LIB.files[id];
    return !!r && (!!r.s || (navigator.onLine && !!r.i && Dr.ready));
  };
class PFile {
  constructor(p) {
    this.path = p;
    this.name = baseOf(p);
    this.kind = 'file';
  }
  get here() {
    return isHere(this.path);
  }
  async getFile() {
    const r = LIB.files[this.path];
    if (!r) throw none();
    if (!r.s) await Dl.one(this.path);
    const f = await (await songDir()).getFileHandle(r.k).then(h => h.getFile());
    return f.slice(0, f.size, mimeOf(this.name));
  }
  async createWritable() {
    const p = this.path;
    let b = null;
    return {
      write: async x => {
        b = x;
      },
      abort: async () => {},
      close: async () => {
        const k = 'n-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.' + (extOf(p) || 'mp3'),
          body = b instanceof Blob ? b : new Blob([b]),
          m = await Disk.ask({ op: 'put', k, blob: body });
        if (m.size !== body.size) throw new Error('the copy was not complete');
        LIB.files[p] = { i: '', n: m.size, m: Date.now(), h: '', k, s: 1, u: 1 };
        OPS.push({ o: 'up', k });
        libSave();
      },
    };
  }
  async move(a, b) {
    const to = typeof a === 'string' ? upOf(this.path) : a.path,
      n = b || a,
      q = to ? to + '/' + n : n,
      r = LIB.files[this.path];
    if (!r) throw none();
    if (q === this.path) return;
    delete LIB.files[this.path];
    LIB.files[q] = r;
    if (r.i) OPS.push({ o: 'mv', i: r.i, p: q });
    this.path = q;
    this.name = n;
    libSave();
  }
}
class PDir {
  constructor(p) {
    this.path = p;
    this.name = p ? baseOf(p) : LIB.name;
    this.kind = 'directory';
  }
  at(n) {
    return this.path ? this.path + '/' + n : n;
  }
  async *values() {
    const o = tree().get(this.path);
    if (!o) return;
    for (const d of o.d) yield new PDir(this.at(d));
    for (const f of o.f) yield new PFile(this.at(f));
  }
  async getDirectoryHandle(n, o) {
    const p = this.at(n);
    if (!tree().has(p)) {
      if (!o?.create) throw none();
      LIB.dirs[p] = '';
      libSave();
    }
    return new PDir(p);
  }
  async getFileHandle(n, o) {
    const p = this.at(n);
    if (!LIB.files[p] && !o?.create) throw none();
    return new PFile(p);
  }
  async removeEntry(n) {
    const p = this.at(n),
      r = LIB.files[p];
    if (!r) throw none();
    delete LIB.files[p];
    OPS = OPS.filter(x => x.k !== r.k);
    if (r.i) OPS.push({ o: 'rm', i: r.i });
    if (r.s) Disk.ask({ op: 'rm', k: r.k }).catch(() => {});
    libSave();
  }
}
// Aura Player's own three files (playlists, history, what it heard) are kept inside the app
const boxDir = {
  name: 'this iPhone',
  async getFileHandle(n, o) {
    if (!o?.create && !(await dbGet('f:' + n))) throw none();
    return {
      name: n,
      async getFile() {
        const x = await dbGet('f:' + n);
        if (!x) throw none();
        return { lastModified: x.t, text: async () => x.b };
      },
      async createWritable() {
        let b = '';
        return {
          write: async x => {
            b += x;
          },
          abort: async () => {},
          close: async () => dbSet('f:' + n, { t: Date.now(), b }),
        };
      },
    };
  },
};

// ---------------- The phone's storage. A helper thread writes, so a long mix never fills the memory and a broken download goes on where it stopped.
let songD = null;
const songDir = async () => (songD ||= await (await navigator.storage.getDirectory()).getDirectoryHandle('songs', { create: true }));
const DISK_JS = `let D;const dir=async()=>D||=await(await navigator.storage.getDirectory()).getDirectoryHandle('songs',{create:true}),run=new Map(),parts=new Map();
const soft=async h=>{let n=(await h.getFile()).size;const w=await h.createWritable({keepExistingData:true});return{getSize:()=>n,truncate:async x=>{await w.truncate(x);n=x;},write:async(u,o)=>{await w.write({type:'write',position:o.at,data:u});n=Math.max(n,o.at+u.length);return u.length;},flush(){},close:()=>w.close()};};
let way;const probe=async()=>{const d=await dir(),h=await d.getFileHandle('probe',{create:true});try{const a=await h.createSyncAccessHandle();await a.close();return 1;}catch(e){return e.name==='NotSupportedError'||e.name==='TypeError'?2:1;}finally{d.removeEntry('probe').catch(()=>{});}};
const open=async k=>{const fast=await(way||=probe())===1,h=await(await dir()).getFileHandle(k,{create:true});if(!fast)return soft(h);for(let i=0;;i++)try{return await h.createSyncAccessHandle();}catch(e){if(i>5||!/NoModificationAllowed|InvalidState/.test(e.name))throw e;await new Promise(r=>setTimeout(r,300));}};
const pour=async(st,a,at,say)=>{const r=st.getReader();let t=0;for(;;){const{done,value}=await r.read();if(done)break;let w=0;while(w<value.length){const n=await a.write(w?value.subarray(w):value,{at:at+w});if(!n)throw new DOMException('No space','QuotaExceededError');w+=n;}at+=value.length;const n=Date.now();if(say&&n-t>350){t=n;say({at});}}await a.flush();return at;};
onmessage=async({data:m})=>{const say=o=>postMessage({id:m.id,...o});try{
  if(m.op==='stop'){run.get(m.k)?.abort();return;}
  if(m.op==='add'){let a=parts.get(m.k);if(!a){a=await open(m.k);await a.truncate(0);parts.set(m.k,a);}try{const u=new Uint8Array(m.b);let w=0;while(w<u.length){const n=await a.write(w?u.subarray(w):u,{at:m.at+w});if(!n)throw new DOMException('No space','QuotaExceededError');w+=n;}if(!m.end)return say({ok:1});parts.delete(m.k);await a.flush();const size=await a.getSize();await a.close();return say({ok:1,size});}catch(e){parts.delete(m.k);await a.close();throw e;}}
  if(m.op==='rm'){const a=parts.get(m.k);if(a){parts.delete(m.k);await a.close();}await(await dir()).removeEntry(m.k).catch(()=>{});return say({ok:1});}
  if(m.op==='list'){const o={};for await(const h of(await dir()).values())if(h.kind==='file'&&h.name!=='probe')o[h.name]=(await h.getFile()).size;return say({ok:1,list:o});}
  if(m.op==='put'){const a=await open(m.k);let n;try{await a.truncate(0);n=await pour(m.blob.stream(),a,0);}finally{await a.close();}return say({ok:1,size:n});}
  if(m.op==='get'){const c=new AbortController();run.set(m.k,c);const a=await open(m.k);let out;try{out=await(async()=>{let at=await a.getSize();if(at&&at===m.size)return{ok:1,size:at};if(at>m.size)at=0;if(!at)await a.truncate(0);
    const h={Authorization:'Bearer '+m.tok};if(at)h.Range='bytes='+at+'-';const r=await fetch(m.url,{headers:h,signal:c.signal,cache:'no-store'});
    if(!r.ok){const b=await r.text().catch(()=>'');if(r.status===416)await a.truncate(0);return{http:r.status,m:(b.match(/"reason":\\s*"(\\w+)"/)||[])[1]||''};}
    if(at&&r.status!==206){at=0;await a.truncate(0);}at=await pour(r.body,a,at,say);return m.size&&at!==m.size?{err:'Short',m:at+' of '+m.size}:{ok:1,size:at};})();}finally{await a.close();run.delete(m.k);}return say(out);}
}catch(e){say({err:e.name||'Error',m:String(e.message||e)});}};`;
const Disk = {
  w: null,
  n: 0,
  j: new Map(),
  boot() {
    this.w = new Worker(URL.createObjectURL(new Blob([DISK_JS], { type: 'text/javascript' })));
    this.w.onmessage = ({ data: m }) => {
      const j = this.j.get(m.id);
      if (!j) return;
      if ('at' in m) return j.on?.(m.at);
      this.j.delete(m.id);
      if (m.ok) j.y(m);
      else j.n(Object.assign(new Error(m.m || m.err || 'http ' + m.http), { name: m.err || 'Error', http: m.http }));
    };
    this.w.onerror = e => {
      rep('storage thread: ' + e.message);
      for (const j of this.j.values()) j.n(new Error('storage stopped'));
      this.j.clear();
      this.w = null;
    };
  },
  ask(o, on, move = []) {
    if (!this.w) this.boot();
    return new Promise((y, n) => {
      const id = ++this.n;
      this.j.set(id, { y, n, on });
      this.w.postMessage({ id, ...o }, move);
    });
  },
};

// ---------------- Google Drive
const GAPI = 'https://www.googleapis.com',
  GFOLD = 'application/vnd.google-apps.folder',
  b64u = u => b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const Dr = {
  c: null,
  tok: '',
  exp: 0,
  ref: null,
  get ready() {
    return !!this.c?.rt;
  },
  async ask(body) {
    let r;
    try {
      r = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: this.c.id, client_secret: this.c.secret, ...body }),
      });
    } catch {
      throw Object.assign(new Error('No internet'), { off: 1 });
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok)
      throw Object.assign(new Error(j.error_description || j.error || 'Google answered ' + r.status), {
        why: j.error || '',
        http: r.status,
      });
    this.tok = j.access_token;
    this.exp = Date.now() + (j.expires_in || 3600) * 1000;
    return j;
  },
  async token(fresh) {
    if (!fresh && this.tok && Date.now() < this.exp - 90e3) return this.tok;
    if (!this.ready) throw Object.assign(new Error('Sign in to Google'), { auth: 1 });
    return (this.ref ||= this.ask({ grant_type: 'refresh_token', refresh_token: this.c.rt })
      .then(
        () => this.tok,
        async e => {
          if (/invalid_grant|unauthorized_client|invalid_client/.test(e.why)) {
            rep('sign in again: ' + e.why);
            this.c.rt = '';
            await dbSet('google', this.c);
            throw Object.assign(new Error('Sign in to Google again'), { auth: 1 });
          }
          throw e;
        },
      )
      .finally(() => (this.ref = null)));
  },
  async begin() {
    const v = b64u(crypto.getRandomValues(new Uint8Array(48))),
      s = b64u(crypto.getRandomValues(new Uint8Array(12))),
      ch = b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))));
    localStorage.setItem('aura-go', JSON.stringify({ v, s }));
    rep('to Google');
    location.href =
      'https://accounts.google.com/o/oauth2/v2/auth?' +
      new URLSearchParams({
        client_id: this.c.id,
        redirect_uri: HERE,
        response_type: 'code',
        scope: 'https://www.googleapis.com/auth/drive',
        access_type: 'offline',
        prompt: 'consent',
        code_challenge: ch,
        code_challenge_method: 'S256',
        state: s,
      });
  },
  async finish(code) {
    const g = JSON.parse(localStorage.getItem('aura-go') || 'null');
    if (!g || !this.c) throw new Error('Start the sign-in again');
    const j = await this.ask({ grant_type: 'authorization_code', code, code_verifier: g.v, redirect_uri: HERE });
    if (!j.refresh_token) throw new Error('Google did not give lasting access. Try again.');
    if (j.scope && !/auth\/drive(\s|$)/.test(j.scope)) throw new Error('Allow Aura Player to see your Drive files, then it works.');
    this.c.rt = j.refresh_token;
    localStorage.removeItem('aura-go');
    await dbSet('google', this.c);
    rep('signed in');
  },
  async call(path, o = {}, n = 0) {
    // one question to Drive, asked again when Google is busy
    let r;
    const t = await this.token();
    try {
      r = await fetch(path.startsWith('http') ? path : GAPI + path, {
        cache: 'no-store',
        ...o,
        headers: { ...o.headers, Authorization: 'Bearer ' + t },
      });
    } catch {
      throw Object.assign(new Error('No internet'), { off: 1 });
    }
    if (r.ok || r.status === 308) return r;
    if (r.status === 401 && n < 1) {
      await this.token(true);
      return this.call(path, o, n + 1);
    }
    const b = await r.json().catch(() => ({})),
      why = /has not been used in project|it is disabled/.test(b.error?.message || '')
        ? 'accessNotConfigured'
        : b.error?.errors?.[0]?.reason || '';
    if ((r.status === 429 || r.status >= 500 || (r.status === 403 && /rate/i.test(why))) && n < 5) {
      await sleepMs(600 * 2 ** n + Math.random() * 300);
      return this.call(path, o, n + 1);
    }
    throw Object.assign(new Error(b.error?.message || 'Google Drive answered ' + r.status), { http: r.status, why });
  },
  json(p, o) {
    return this.call(p, o).then(r => r.json());
  },
  send(p, b, method = 'POST') {
    return this.json(p, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  },
  async find(q, f, on) {
    const out = [];
    let pt = '';
    do {
      const j = await this.json(
        '/drive/v3/files?' +
          new URLSearchParams({
            q: q + ' and trashed=false',
            pageSize: '1000',
            fields: `nextPageToken,files(${f})`,
            spaces: 'drive',
            ...(pt ? { pageToken: pt } : {}),
          }),
      );
      out.push(...(j.files || []));
      on?.(j.files?.length || 0);
      pt = j.nextPageToken || '';
    } while (pt);
    return out;
  },
  tops() {
    return this.find(`mimeType='${GFOLD}' and 'root' in parents`, 'id,name');
  },
  async list(on) {
    // the whole music folder, level by level, many folders in one question
    const dirs = {},
      files = [],
      names = new Set();
    let lvl = [['', LIB.root]],
      n = 0;
    const one = (p, name) => {
      let q = (p ? p + '/' : '') + name;
      for (let i = 2; names.has(q.toLowerCase()); i++) q = (p ? p + '/' : '') + name.replace(/(\.[^.]*)?$/, ` (${i})$1`);
      names.add(q.toLowerCase());
      return q;
    };
    while (lvl.length) {
      const by = new Map(lvl.map(([p, i]) => [i, p])),
        next = [],
        cut = [];
      for (let i = 0; i < lvl.length; i += 30) cut.push(lvl.slice(i, i + 30));
      const got = [];
      let k = 0;
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          while (k < cut.length) {
            const c = cut[k++];
            got.push(
              ...(await this.find(
                '(' + c.map(([, i]) => `'${i}' in parents`).join(' or ') + ')',
                'id,name,mimeType,size,modifiedTime,md5Checksum,parents',
              )),
            );
          }
        }),
      );
      for (const f of got.sort((a, b) => (a.id < b.id ? -1 : 1))) {
        const par = (f.parents || []).find(i => by.has(i));
        if (par === undefined) continue;
        const p = by.get(par),
          nm = f.name.normalize('NFC').replace(/\//g, '_').trim();
        if (!nm || nm.startsWith('.')) continue;
        if (f.mimeType === GFOLD) {
          if (!p && nm === SHARE) {
            LIB.share = { ...LIB.share, dir: f.id };
            continue;
          }
          const q = one(p, nm);
          dirs[q] = f.id;
          next.push([q, f.id]);
        } else if (EXT.includes(extOf(nm))) {
          files.push([one(p, nm), f]);
          n++;
        }
      }
      on?.(n);
      lvl = next;
    }
    return { dirs, files };
  },
  live: new Map(),
  async alive(id) {
    // a folder that lies in the bin of Drive must not get new songs
    if (Date.now() - (this.live.get(id) || 0) < 3e5) return true;
    try {
      if ((await this.json(`/drive/v3/files/${id}?fields=trashed`)).trashed) return false;
    } catch (e) {
      if (e.http === 404) return false;
      throw e;
    }
    this.live.set(id, Date.now());
    return true;
  },
  async folder(p) {
    // the folder in Drive for a path, made when it is not there yet
    if (!p) return LIB.root;
    if (LIB.dirs[p] && (await this.alive(LIB.dirs[p]))) return LIB.dirs[p];
    const par = await this.folder(upOf(p)),
      nm = baseOf(p),
      h = await this.find(`mimeType='${GFOLD}' and '${par}' in parents and name='${nm.replace(/[\\']/g, '\\$&')}'`, 'id');
    const id = h[0]?.id || (await this.send('/drive/v3/files?fields=id', { name: nm, mimeType: GFOLD, parents: [par] })).id;
    LIB.dirs[p] = id;
    this.live.set(id, Date.now());
    libSave();
    return id;
  },
  async upload(op, r, p, on) {
    const f = await (await songDir()).getFileHandle(r.k).then(h => h.getFile()),
      F = 'id,md5Checksum,modifiedTime,size,trashed',
      par = await this.folder(upOf(p));
    if (!op.id) {
      op.id = (await this.json('/drive/v3/files/generateIds?count=1&space=drive')).ids[0];
      await libNow();
    } // the name is fixed first, so trying again can never make a second copy
    let s;
    try {
      s = await this.call('/upload/drive/v3/files?uploadType=resumable&fields=' + F, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Upload-Content-Type': mimeOf(p), 'X-Upload-Content-Length': String(f.size) },
        body: JSON.stringify({ id: op.id, name: baseOf(p), parents: [par] }),
      });
    } catch (e) {
      if (e.http === 409) return this.json(`/drive/v3/files/${op.id}?fields=${F}`);
      throw e;
    }
    const uid = s.headers.get('X-GUploader-UploadID'),
      to = s.headers.get('Location') || (uid && `${GAPI}/upload/drive/v3/files?uploadType=resumable&fields=${F}&upload_id=${uid}`);
    if (!to) throw new Error('Google Drive did not accept the song');
    const x = await new Promise((y, n) => {
      const q = new XMLHttpRequest();
      q.open('PUT', to);
      q.setRequestHeader('Content-Type', mimeOf(p));
      q.upload.onprogress = e => on?.(e.loaded / f.size);
      q.onload = () => {
        if (q.status < 300) return y(JSON.parse(q.responseText || '{}'));
        let w = '';
        try {
          w = JSON.parse(q.responseText).error.errors[0].reason;
        } catch {}
        n(Object.assign(new Error('Google Drive answered ' + q.status), { http: q.status, why: w }));
      };
      q.onerror = () => n(Object.assign(new Error('No internet'), { off: 1 }));
      q.send(f);
    });
    return x.id ? x : this.json(`/drive/v3/files/${op.id}?fields=${F}`);
  },
};

// ---------------- Changes made on the phone wait here until there is internet, then go to Drive in order
const Up = { now: null, at: 0 };
let opsRun = null;
const sentP = (...n) => {
  PREF.sent = [...new Set([...(PREF.sent || []), ...n])].slice(-600);
  dbSet('pref', PREF).catch(() => {});
};
function runOps() {
  return (opsRun ||= (async () => {
    const later = new Set();
    for (let op; (op = OPS.find(o => !later.has(o)));) {
      try {
        if (op.o === 'up') {
          const p = Object.keys(LIB.files).find(q => LIB.files[q].k === op.k),
            r = p && LIB.files[p];
          if (r && !r.i) {
            Up.now = p;
            Up.at = 0;
            paintPhone();
            const x = await Dr.upload(op, r, p, v => {
              Up.at = v;
              paintPhone();
            });
            r.i = x.id;
            r.h = x.md5Checksum || '';
            r.m = Date.parse(x.modifiedTime) || r.m;
            delete r.u;
            const q = pathOf(r);
            rep('uploaded ' + baseOf(p));
            if (x.trashed) {
              Dr.live.clear();
              if (q) OPS.push({ o: 'mv', i: r.i, p: q });
            } else if (op.f && q && (!x.size || +x.size === r.n)) sentP(op.f);
            if (q && q !== p) OPS.push({ o: 'mv', i: r.i, p: q });
            else if (!q) OPS.push({ o: 'rm', i: x.id });
          }
        } else if (op.o === 'mv') {
          const par = await Dr.folder(upOf(op.p)),
            f = await Dr.json(`/drive/v3/files/${op.i}?fields=name,parents`),
            old = (f.parents || []).filter(i => i !== par),
            q = new URLSearchParams({ fields: 'id' });
          if (!f.parents?.includes(par)) {
            q.set('addParents', par);
            if (old.length) q.set('removeParents', old.join(','));
          }
          await Dr.send(`/drive/v3/files/${op.i}?${q}`, { name: baseOf(op.p) }, 'PATCH');
        } else if (op.o === 'rm') await Dr.send(`/drive/v3/files/${op.i}?fields=id`, { trashed: true }, 'PATCH');
      } catch (e) {
        if (e.http === 404 && op.o !== 'up') rep('gone already: ' + op.i);
        else if (e.off || e.auth || e.http === 401) throw e;
        else if (op.o === 'up' && e.name === 'NotFoundError') {
          const p = Object.keys(LIB.files).find(q => LIB.files[q].k === op.k);
          rep('lost before it was sent: ' + p);
          if (p) {
            delete LIB.files[p];
            libSave();
            await rescan(true);
          }
        } else if (op.o === 'up' && e.http === 404 && !op.re) {
          op.re = 1;
          Dr.live.clear();
          continue;
        } // its folder was removed in Drive a moment ago: look again, or make it again
        else if (op.o === 'up') {
          op.no = /storageQuota/i.test(e.why || '') ? 'Your Google Drive is full' : 'Not sent, tries again later';
          rep(`not sent: ${e.message}`);
          later.add(op);
          libSave();
          continue;
        } else if ((op.try = (op.try || 0) + 1) < 4) throw e;
        else rep(`gave up on ${op.o}: ${e.message}`);
      } finally {
        Up.now = null;
      }
      const k = OPS.indexOf(op);
      if (k >= 0) OPS.splice(k, 1);
      libSave();
      paintPhone();
    }
  })().finally(() => {
    opsRun = null;
    paintPhone();
  }));
}

// ---------------- Taking in what Drive has now
function takeList({ dirs, files }) {
  const byId = new Map();
  for (const p in LIB.files) {
    const r = LIB.files[p];
    if (r.i) byId.set(r.i, [p, r]);
  }
  const busy = new Set(OPS.map(o => o.i).filter(Boolean)),
    old = byId.size,
    out = {};
  let ch = 0;
  for (const p in LIB.files) {
    const r = LIB.files[p];
    if (!r.i || busy.has(r.i)) out[p] = r;
  } // not in Drive yet, or changed here a moment ago
  for (const [p, f] of files) {
    if (busy.has(f.id)) continue;
    const h = byId.get(f.id),
      n = +f.size || 0,
      m = Date.parse(f.modifiedTime) || 0;
    let r = h?.[1];
    if (!r) {
      r = { i: f.id, n, m, h: f.md5Checksum || '', k: f.id + '.' + extOf(p), s: 0 };
      ch++;
    } else {
      if ((r.h && f.md5Checksum && r.h !== f.md5Checksum) || r.n !== n) {
        if (r.s) Disk.ask({ op: 'rm', k: r.k }).catch(() => {});
        r.s = 0;
        r.k = f.id + '.' + extOf(p);
        ch++;
      }
      r.n = n;
      r.m = m;
      r.h = f.md5Checksum || r.h;
      delete r.bad;
      if (h[0] !== p) {
        switchId(h[0], p);
        ch++;
      }
      byId.delete(f.id);
    }
    out[p] = r;
  }
  const gone = [...byId].filter(([i]) => !busy.has(i));
  if (gone.length > 20 && gone.length > old / 2 && !Ph.trust) {
    for (const [, [p, r]] of gone) out[p] = r;
    Ph.odd = gone.length;
    rep(`Drive shows ${gone.length} fewer songs, kept them`);
  } else {
    Ph.odd = 0;
    Ph.trust = false;
    for (const [, [, r]] of gone) {
      ch++;
      if (r.s) Disk.ask({ op: 'rm', k: r.k }).catch(() => {});
    }
  }
  for (const p in LIB.dirs) if (!LIB.dirs[p] && !(p in dirs)) dirs[p] = '';
  LIB.dirs = dirs;
  LIB.files = out;
  libSave();
  return ch;
}
const Ph = { busy: '', err: '', odd: 0, trust: false, found: 0 };
let syncing = null;
function syncDrive(why) {
  if (!Dr.ready || !LIB.root) return Promise.resolve();
  if (!navigator.onLine) {
    paintPhone();
    return Promise.resolve();
  }
  return (syncing ||= (async () => {
    Ph.busy = 'Checking Google Drive';
    Ph.err = '';
    paintPhone();
    rep('sync ' + why);
    try {
      await runOps();
      const ch = takeList(
        await Dr.list(n => {
          Ph.found = n;
          Ph.busy = `Checking Google Drive, ${num(n)} songs`;
          paintPhone();
        }),
      );
      LIB.at = Date.now();
      await libNow();
      if (ch) {
        S.scanAt = Date.now();
        await rescan(true);
        rep(ch + ' changes');
      }
      await shareDrive(true);
      Ph.busy = '';
    } catch (e) {
      Ph.busy = '';
      Ph.err = e.off ? '' : e.message;
      rep('sync stopped: ' + e.message);
      if (why === 'you') toast(e.off ? 'No internet right now' : e.message, 'err');
    } finally {
      syncing = null;
      paintPhone();
    }
    if (why === 'you' && !Ph.err) toast('Everything is up to date');
    Dl.fill();
  })());
}

// ---------------- Saving songs on the phone
const wants = p => {
  if (p.startsWith(TRASH + '/')) return false;
  const k = PREF.keep;
  return k === 'all' || (Array.isArray(k) && k.some(f => (f === '/' ? !p.includes('/') : p.startsWith(f + '/'))));
};
const Dl = {
  act: new Map(),
  run: false,
  gen: 0,
  seen: [],
  lock: null,
  one(p) {
    const r = LIB.files[p];
    if (!r) return Promise.reject(none());
    if (r.s) return Promise.resolve();
    if (!r.i) return Promise.reject(new Error('This song is not on the phone any more'));
    let j = this.act.get(r.k);
    if (j) return j.pr;
    j = { r, at: 0 };
    this.act.set(r.k, j);
    j.pr = this.get(j).finally(() => {
      this.act.delete(r.k);
      paintPhone();
    });
    return j.pr;
  },
  async first(p) {
    // the song you want to hear now gets the whole line, the others go on after it
    const r = LIB.files[p],
      more = this.run;
    if (more) {
      this.run = false;
      this.gen++;
    }
    for (const j of this.act.values()) if (j.r !== r) Disk.w?.postMessage({ op: 'stop', k: j.r.k });
    try {
      await this.one(p);
    } finally {
      if (more) setTimeout(() => this.fill(), 1500);
    }
  },
  async get(j) {
    const r = j.r;
    for (let i = 0; ; i++)
      try {
        const m = await Disk.ask(
          { op: 'get', k: r.k, url: `${GAPI}/drive/v3/files/${r.i}?alt=media`, tok: await Dr.token(j.old), size: r.n },
          at => {
            this.speed(at - j.at);
            j.at = at;
            paintPhone();
          },
        );
        this.speed(Math.max(0, m.size - j.at));
        r.s = 1;
        delete r.bad;
        libSave();
        const p = pathOf(r),
          t = p && S.map.get(p);
        if (t) readTags(t).then(() => paintRow(p));
        return;
      } catch (e) {
        j.old = e.http === 401;
        if (e.name === 'AbortError' || e.name === 'QuotaExceededError' || e.off || e.auth || e.http === 404 || i > 4 || !navigator.onLine)
          throw e;
        await sleepMs(j.old ? 0 : 500 * 2 ** i + Math.random() * 300);
      }
  },
  speed(n) {
    const t = Date.now();
    this.seen.push([t, n]);
    while (this.seen.length && t - this.seen[0][0] > 20000) this.seen.shift();
  },
  rate() {
    const s = this.seen;
    if (s.length < 4) return 0;
    return s.reduce((a, x) => a + x[1], 0) / Math.max(1, (Date.now() - s[0][0]) / 1000);
  },
  left() {
    const pl = new Map();
    for (const e of S.hist.events) if (e.o !== 'skip') pl.set(e.id, (pl.get(e.id) || 0) + 1);
    const fv = new Set(S.data.favorites),
      w = p => (fv.has(p) ? 50 : 0) + Math.min(40, pl.get(p) || 0);
    return Object.keys(LIB.files)
      .filter(p => {
        const r = LIB.files[p];
        return !r.s && r.i && !(r.bad > 1) && wants(p);
      })
      .sort((a, b) => w(b) - w(a));
  },
  async fill() {
    // saves everything that was asked for, three at a time, the songs you play most first
    if (this.run || PREF.paused || !PREF.keep || !Dr.ready || !navigator.onLine) return;
    const L = this.left();
    if (!L.length) return;
    const g = ++this.gen;
    this.run = true;
    this.seen = [];
    Ph.full = false;
    rep(`saving ${L.length} songs`);
    this.awake();
    paintPhone();
    await Promise.all(
      [0, 1, 2].map(async () => {
        while (this.run && this.gen === g && L.length) {
          const p = L.shift(),
            r = LIB.files[p];
          if (!r || r.s) continue;
          try {
            await this.one(p);
          } catch (e) {
            if (e.name === 'QuotaExceededError') {
              this.run = false;
              PREF.paused = true;
              Ph.full = true;
              dbSet('pref', PREF);
              rep('iPhone is full');
            } else if (this.gen !== g) return;
            else if (e.off || e.auth || !navigator.onLine) {
              this.run = false;
              if (e.auth) Ph.err = e.message;
            } else if (e.name !== 'AbortError') {
              r.bad = (r.bad || 0) + 1;
              rep(`not saved: ${baseOf(p)}: ${e.message}`);
            }
          }
        }
      }),
    );
    if (this.gen !== g) return;
    this.run = false;
    this.lock?.release?.().catch(() => {});
    this.lock = null;
    await libNow();
    paintPhone();
    if (S.view.t !== 'phone' && !this.left().length) toast('All songs are saved on this iPhone');
  },
  stop() {
    this.run = false;
    this.gen++;
    this.lock?.release?.().catch(() => {});
    this.lock = null;
    for (const j of this.act.values()) if (!urls.has(pathOf(j.r))) Disk.w?.postMessage({ op: 'stop', k: j.r.k });
  },
  async awake() {
    if (this.lock || document.hidden || !navigator.wakeLock) return;
    try {
      this.lock = await navigator.wakeLock.request('screen');
      this.lock.addEventListener('release', () => (this.lock = null));
    } catch {}
  },
  async check() {
    // the list and the storage must agree, also after iOS closed the app in the middle of something
    const { list } = await Disk.ask({ op: 'list' });
    const own = new Set();
    let n = 0;
    for (const p in LIB.files) {
      const r = LIB.files[p];
      own.add(r.k);
      if (r.s && list[r.k] !== r.n) {
        if (r.u && list[r.k]) r.n = list[r.k];
        else {
          r.s = 0;
          n++;
        }
      }
    }
    for (const k in list) if (!own.has(k) && !this.act.has(k) && !Cook.mine.has(k)) await Disk.ask({ op: 'rm', k });
    if (n) {
      rep(n + ' songs have to be saved again');
      libSave();
    }
    return n;
  },
};
async function forget(ids) {
  for (const p of ids) {
    const r = LIB.files[p];
    if (!r?.s || !r.i || p === S.cur) continue;
    dropUrl(p);
    r.s = 0;
    await Disk.ask({ op: 'rm', k: r.k }).catch(() => {});
  }
  await libNow();
  render();
}

// ---------------- Playing. iOS keeps exactly one thing alive on a locked screen: a plain audio element that never ends.
// So every song is set to loop, and Aura Player changes to the next one just before the end, or right after the jump back to the start.
const urls = new Map();
let lastT = 0,
  mineT = 0,
  waitK = 0;
const wavS = {};
const quietUrl = (sec = 1) =>
  (wavS[sec] ||= URL.createObjectURL(
    new Blob(
      [
        (() => {
          const n = 8000 * sec,
            b = new ArrayBuffer(44 + n * 2),
            v = new DataView(b),
            w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
          w(0, 'RIFF');
          v.setUint32(4, 36 + n * 2, true);
          w(8, 'WAVEfmt ');
          v.setUint32(16, 16, true);
          v.setUint16(20, 1, true);
          v.setUint16(22, 1, true);
          v.setUint32(24, 8000, true);
          v.setUint32(28, 16000, true);
          v.setUint16(32, 2, true);
          v.setUint16(34, 16, true);
          w(36, 'data');
          v.setUint32(40, n * 2, true);
          return b;
        })(),
      ],
      { type: 'audio/wav' },
    ),
  ));
// While you are paused, iOS freezes the page after about half a minute, and Play on the lock screen does nothing. A second, silent sound keeps Aura Player awake for a while.
// The lock screen shows Play or Pause for ONE sound. iOS prefers the bigger element, then the one that was touched last. So the song player is
// an invisible big box (phone.css), the song is touched once more after every touch of the silent one, and the silent one is muted when it is
// not needed and long enough not to start again. Otherwise the lock screen says "paused" while a song is running, or the other way round.
const keeper = $('a1');
let keepT = 0,
  keepOk = 0;

// When the equalizer changes, the song that plays gets a new file. This second player takes over while the first one loads it.
const spare = PHONE ? new Audio() : null;
const Swap = {
  a: null, // the second player, while it is the one you hear
  job: null, // the change that runs now
  can: false,
  lead: 0.12, // a player needs a moment to start. This is learned.
  until(el, ev, ok) {
    return new Promise((y, n) => {
      const end = e => {
          clearTimeout(t);
          el.removeEventListener(ev, f);
          e ? n(e) : y();
        },
        f = () => ok() && end(),
        t = setTimeout(() => end(new Error(ev + ' came too late')), 3000);
      el.addEventListener(ev, f);
      f();
    });
  },
  // "el" loads the file and runs, not to be heard, until it is at the same place in the song as "by"
  async meet(el, by, j) {
    const go = () => {
      if (this.job !== j) throw new Error('stopped');
    };
    el.muted = true;
    el.loop = true;
    el.src = j.u;
    el.defaultPlaybackRate = el.playbackRate = S.rate;
    el.preservesPitch = true;
    await this.until(el, 'loadedmetadata', () => el.readyState > 0);
    for (let i = 0; i < 5; i++) {
      go();
      el.currentTime = by.currentTime + this.lead * S.rate;
      if (el.paused) await el.play();
      await this.until(el, 'seeked', () => !el.seeking);
      await this.until(el, 'timeupdate', () => el.readyState > 2);
      await sleepMs(i ? 180 : 260);
      go();
      const off = (el.currentTime - by.currentTime) / S.rate;
      if (Math.abs(off) < 0.02) return;
      this.lead = clamp(this.lead - off, -0.1, 0.9);
    }
  },
  async to(u, id) {
    const k = tok,
      j = { u, id };
    for (;;) {
      if (S.cur !== id || tok !== k || urls.get(id) !== u) return;
      if (au.paused || document.hidden || !this.can || a0Far()) return this.plain(u, au.currentTime, !au.paused);
      const left = (au.duration - au.currentTime) / S.rate;
      if (!this.job && au.readyState > 2 && !au.seeking && (left > 8 || S.repeat === 'one')) break;
      await sleepMs(120); // in the last seconds of a song nothing changes any more, the next one has the new sound
    }
    this.job = j;
    try {
      await this.meet(spare, au, j);
      spare.muted = false;
      au.muted = true;
      this.a = spare;
      await this.meet(au, spare, j);
      au.muted = false;
      this.quiet();
      mine();
      placeNow();
    } catch (e) {
      if (this.job !== j) return; // something else came first and has already put things right
      rep('new sound: ' + e.message);
      this.end();
    }
  },
  quiet() {
    this.a = this.job = null;
    spare.muted = true;
    spare.pause();
    spare.removeAttribute('src');
    spare.load();
    lastT = au.currentTime;
  },
  // pause, seek or the lock screen in the middle of a change: one player only, right now
  end(p) {
    const j = this.job;
    if (!j) return;
    const h = heard(),
      at = h.currentTime,
      run = !h.paused;
    this.quiet();
    au.muted = false;
    this.plain(j.u, p ?? at, run, p !== undefined);
  },
  drop() {
    if (!this.job) return;
    this.quiet();
    au.muted = false;
  }, // another song starts
  // The simple way: the same player goes on with the new file. The music counts on while it loads, so nothing is heard twice.
  plain(u, p, run, exact) {
    const k = tok,
      t0 = performance.now(),
      l = L && { s: L.s, x: L.x },
      back = () => {
        if (k !== tok || !L || !l) return;
        L.s = l.s;
        L.x = l.x;
        L.last = null;
      };
    lastT = p;
    mineT = Date.now();
    au.addEventListener(
      'loadedmetadata',
      () => {
        if (k !== tok) return;
        seekTo(Math.min(p + (run && !exact && !au.paused ? ((performance.now() - t0) / 1000 + 0.1) * S.rate : 0), au.duration - 0.5));
        back();
        au.addEventListener('seeked', back, { once: true });
      },
      { once: true },
    );
    au.loop = true;
    au.src = u;
    au.defaultPlaybackRate = au.playbackRate = S.rate;
    if (run) au.play().catch(e => rep('new sound, play: ' + e.name));
  },
};
const mine = () => {
  if (au.paused) au.pause();
  else au.play().catch(() => {});
};
const holdOff = () => {
  clearTimeout(keepT);
  keepT = 0;
  if (!keeper.muted || !keeper.paused) {
    keeper.pause();
    keeper.muted = true;
    mine();
  }
};
function prime() {
  if (keepOk) return;
  keepOk = 1;
  keeper.loop = true;
  keeper.src = quietUrl(300);
  spare.src = quietUrl();
  spare.play().then(
    () => {
      if (Swap.job) return;
      spare.pause();
      Swap.can = spare.muted = true;
      mine();
    },
    () => {},
  );
  keeper.play().then(
    () => {
      if (!keepT) holdOff();
    },
    e => {
      if (e.name === 'NotAllowedError') keepOk = 0;
    },
  );
}
const holdOn = () => {
  if (!keepOk || !S.cur || S.cue) return;
  keeper.muted = false;
  keeper.play().catch(e => rep('hold: ' + e.name));
  mine();
  clearTimeout(keepT);
  keepT = setTimeout(holdOff, 9e5);
};
// The equalizer. iOS stops live sound effects as soon as the screen is locked, so Aura Player puts your sound into each song before it plays:
// decode, run it through the same filters as on the Mac, 30 seconds at a time, and keep the result as a file until the song is over.
const eqSig = () => {
    const e = S.data.eq;
    return eqActive() ? [e.preamp, ...e.bands, e.bass, e.treble].join() : '';
  },
  sigs = new Map(),
  longS = new Set(),
  tooLong = id => longS.has(id);
const Cook = {
  q: [],
  busy: null,
  buf: null,
  mine: new Set(),
  song(id, f, sig, now) {
    return new Promise((y, n) => {
      const j = { id, f, sig, y, n };
      now ? this.q.unshift(j) : this.q.push(j);
      this.go();
    });
  },
  async go() {
    if (this.busy) return;
    const j = (this.busy = this.q.shift());
    if (!j) return;
    try {
      j.y(await Heavy.run('equalizer', () => this.make(j), true));
    } catch (e) {
      j.n(e);
    } finally {
      this.busy = null;
      this.go();
    }
  },
  async make({ id, f, sig }) {
    if (sig !== eqSig()) throw new Error('old setting');
    const e = JSON.parse(JSON.stringify(S.data.eq)),
      t0 = performance.now();
    let pcm = this.buf?.id === id ? this.buf.pcm : null;
    if (!pcm) {
      this.buf = null;
      const q = await sniff(f, id),
        d = q.d || S.map.get(id)?.dur || f.size / 16e3;
      if (d > 780 || f.size > 12e7) {
        longS.add(id);
        return f;
      }
      pcm = await new OfflineAudioContext(2, 1, q.hz === 48000 ? 48000 : 44100).decodeAudioData(await f.arrayBuffer());
      if (S.view.t === 'eq' && id === S.cur) this.buf = { id, pcm };
    }
    const sr = pcm.sampleRate,
      N = pcm.length,
      ch = Math.min(2, pcm.numberOfChannels),
      STEP = 30 * sr,
      k = 'eq-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '.wav',
      out = [],
      h = new DataView(new ArrayBuffer(44)),
      w = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0))),
      B = N * ch * 2;
    w(0, 'RIFF');
    h.setUint32(4, 36 + B, true);
    w(8, 'WAVEfmt ');
    h.setUint32(16, 16, true);
    h.setUint16(20, 1, true);
    h.setUint16(22, ch, true);
    h.setUint32(24, sr, true);
    h.setUint32(28, sr * ch * 2, true);
    h.setUint16(32, ch * 2, true);
    h.setUint16(34, 16, true);
    w(36, 'data');
    h.setUint32(40, B, true);
    // every part goes into the file right away, so a song is never twice in the memory
    let file = true;
    const add = async (b, at, end) => {
      if (file)
        try {
          const c = at > 44 ? b : b.slice(0);
          return await Disk.ask({ op: 'add', k, b: c, at, end }, null, [c]);
        } catch (x) {
          rep('equalizer file: ' + x.message);
          if (at > 44) throw x;
          file = false;
          if (at) out.push(h.buffer);
        }
      out.push(b);
    };
    this.mine.add(k);
    try {
      await add(h.buffer, 0);
      for (let a = 0; a < N; a += STEP) {
        const pre = Math.min(a, sr),
          n = Math.min(STEP, N - a),
          c = new OfflineAudioContext(ch, pre + n, sr),
          b = c.createBufferSource();
        b.buffer = pcm;
        let p = c.createGain();
        p.gain.value = 10 ** (e.preamp / 20);
        b.connect(p); // one second more in front, so the filters are already swinging where the parts meet
        const band = (t, f, q, v) => {
          if (!v) return;
          const x = c.createBiquadFilter();
          x.type = t;
          x.frequency.value = f;
          if (q) x.Q.value = q;
          x.gain.value = v;
          p.connect(x);
          p = x;
        };
        FQ.forEach((f, i) => band('peaking', f, f < 100 ? 1 : 1.4, e.bands[i]));
        band('lowshelf', 200, 0, e.bass);
        band('highshelf', 4500, 0, e.treble);
        const l = c.createDynamicsCompressor();
        l.threshold.value = -1.5;
        l.knee.value = 0;
        l.ratio.value = 20;
        l.attack.value = 0.002;
        l.release.value = 0.12;
        p.connect(l);
        l.connect(c.destination);
        b.start(0, (a - pre) / sr);
        const r = await c.startRendering();
        const o = new Int16Array(n * ch);
        for (let k = 0; k < ch; k++) {
          const x = r.getChannelData(k);
          for (let i = 0, j = k, q = pre; i < n; i++, j += ch, q++) {
            const v = x[q];
            o[j] = v >= 1 ? 32767 : v <= -1 ? -32768 : v * 32767;
          }
        }
        await add(o.buffer, 44 + a * ch * 2, a + STEP >= N);
        if (sig !== eqSig()) throw new Error('old setting');
      }
    } catch (x) {
      Disk.ask({ op: 'rm', k }).catch(() => {});
      this.mine.delete(k);
      throw x;
    }
    rep(`equalizer: ${Math.round(N / sr)} s in ${Math.round(performance.now() - t0)} ms`);
    if (!file) {
      this.mine.delete(k);
      return new Blob(out, { type: 'audio/wav' });
    }
    const g = await (await songDir()).getFileHandle(k).then(x => x.getFile());
    if (g.size !== B + 44) throw new Error('not complete');
    const z = g.slice(0, g.size, 'audio/wav');
    z.k = k;
    return z;
  },
};
const files = new Map();
function dropUrl(id) {
  const u = urls.get(id);
  if (u) URL.revokeObjectURL(u);
  urls.delete(id);
  sigs.delete(id);
  const k = files.get(id);
  if (k) {
    files.delete(id);
    Cook.mine.delete(k);
    Disk.ask({ op: 'rm', k }).catch(() => {});
  }
}
function moveUrl(id, to) {
  for (const m of [urls, sigs, files])
    if (m.has(id)) {
      m.set(to, m.get(id));
      m.delete(id);
    }
  if (longS.delete(id)) longS.add(to);
}
const makeU = new Map();
function urlFor(id, now) {
  const h = urls.get(id);
  if (h) return Promise.resolve(h);
  const sig = eqSig(),
    w = makeU.get(id);
  if (w && w.sig === sig) {
    if (now) {
      const i = Cook.q.findIndex(j => j.id === id);
      if (i > 0) Cook.q.unshift(...Cook.q.splice(i, 1));
    }
    return w.p;
  }
  const p = (async () => {
    const t = S.map.get(id);
    if (!t) throw none();
    if (now && !t.h.here) await Dl.first(id);
    const f = await t.h.getFile();
    let o = f;
    if (sig && !longS.has(id))
      try {
        o = await Cook.song(id, f, sig, now);
      } catch (e) {
        if (eqSig() !== sig) return urlFor(id, now);
        rep('equalizer: ' + e.message);
      }
    if (eqSig() !== sig) {
      if (o.k) Disk.ask({ op: 'rm', k: o.k }).catch(() => {});
      return urlFor(id, now);
    }
    const b = urls.get(id);
    if (b) return b;
    const u = URL.createObjectURL(o);
    urls.set(id, u);
    sigs.set(id, o === f ? '' : sig);
    if (o.k) files.set(id, o.k);
    return u;
  })().finally(() => {
    if (makeU.get(id)?.p === p) makeU.delete(id);
  });
  makeU.set(id, { sig, p });
  return p;
}
let eqT = 0,
  eqN = 0;
function eqSoon() {
  clearTimeout(eqT);
  eqT = setTimeout(eqNow, 230);
}
async function eqNow() {
  // the equalizer was changed: the song that plays goes on at the same second with the new sound
  for (const k of [...urls.keys()]) if (k !== S.cur) dropUrl(k);
  const id = S.cur,
    n = ++eqN,
    sig = eqSig();
  if (!id || S.cue || waitK || !urls.has(id)) return;
  if (longS.has(id) || (sigs.get(id) || '') === sig) return ahead();
  const old = [urls, sigs, files].map(m => [m, m.get(id)]);
  for (const [m] of old) m.delete(id);
  const back = () => {
    for (const [m, v] of old) if (v !== undefined && !m.has(id)) m.set(id, v);
  };
  document.body.classList.add('cook');
  let u;
  try {
    u = await urlFor(id, true);
  } catch (e) {
    back();
    rep('equalizer: ' + e.message);
  } finally {
    document.body.classList.remove('cook');
  }
  if (!u) return;
  const gone = () => {
    const v = old[0][1],
      k = old[2][1];
    if (v && (au.src === v || spare.src === v)) return setTimeout(gone, 1500); // still in use
    if (v) URL.revokeObjectURL(v);
    if (k) {
      Cook.mine.delete(k);
      Disk.ask({ op: 'rm', k }).catch(() => {});
    }
  };
  if (S.cur !== id || (n !== eqN && u !== urls.get(id))) return gone();
  await Swap.to(u, id);
  setTimeout(gone, 1500);
  if (S.cur !== id) return;
  if (longS.has(id) && sig) {
    toast('This song is too long for the equalizer. It plays without it.');
    const e = $('eqS');
    if (e) e.textContent = 'This song is too long for the equalizer, so it plays without it.';
  }
  setTimeout(() => S.cur === id && ahead(), 900);
}
function ahead() {
  // the next two songs are made ready while this one plays
  const want = [S.cur, S.queue[S.qi - 1]];
  let i = S.qi;
  for (let k = 0; k < 2; k++) {
    i = nextP(i);
    if (i < 0) break;
    const id = S.queue[i];
    want.push(id);
    if (!urls.has(id)) urlFor(id).catch(e => rep('not ready: ' + e.message));
  }
  for (const k of [...urls.keys()]) if (!want.includes(k)) dropUrl(k);
  if (Cook.buf && (Cook.buf.id !== S.cur || S.view.t !== 'eq')) Cook.buf = null;
}
function nextP(i) {
  for (let k = i + 1; k < S.queue.length; k++) if (S.map.has(S.queue[k]) && canPlay(S.queue[k])) return k;
  return -1;
}
function loadP(id, why, at = 0) {
  Swap.drop();
  if (why === 'user') prime();
  S.cue = null;
  endListen(why);
  const t = S.map.get(id);
  if (!t) return;
  const k = ++tok;
  S.cur = id;
  S.wave = null;
  waitK = 0;
  document.body.classList.add('has');
  renderNow();
  markRow();
  const u = urls.get(id);
  if (u) return beginP(t, u, k, at);
  // The song still has to come from Drive. Silence keeps the sound line open, also on the lock screen.
  waitK = k;
  bookmark(true);
  save(); // should iOS close the app now, this song is the one that is ready to play afterwards
  document.body.classList.add('busy');
  waitSay();
  au.loop = true;
  au.src = quietUrl();
  au.play().catch(() => {});
  arm();
  session(t);
  urlFor(id, true).then(
    u => {
      if (k !== tok) return;
      beginP(t, u, k, at);
      renderNow();
    },
    e => {
      if (k !== tok) return;
      waitK = 0;
      renderNow();
      document.body.classList.remove('busy');
      rep(`cannot play ${t.name}: ${e.message}`);
      if (!navigator.onLine || e.off) {
        const n = nextP(S.qi);
        if (why !== 'user' && n >= 0) {
          S.qi = n;
          return loadP(S.queue[n], 'ended');
        }
        au.pause();
        return toast(`${t.title} is not saved on this iPhone, and there is no internet`, 'err');
      }
      if (e.auth) {
        au.pause();
        return toast('Sign in to Google again to play songs that are not saved', 'err', ['Open', () => go({ t: 'phone' })]);
      }
      toast(`Could not play ${t.title}`, 'err');
      if (++fails < 4 && S.queue.length > 1) setTimeout(() => k === tok && next('auto'), 900);
      else au.pause();
    },
  );
}
// While a song is still on its way from Drive, the player says so
function waitSay() {
  if (!waitK) return;
  const r = LIB.files[S.cur],
    j = r && Dl.act.get(r.k),
    s = r?.s ? 'Getting it ready' : `Getting it from Drive${j?.at && r.n ? `, ${Math.min(99, Math.round((100 * j.at) / r.n))}%` : ''}`;
  for (const e of [$('npA'), document.querySelector('#full .who span')]) if (e && e.textContent !== s) e.textContent = s;
  clearTimeout(waitT);
  waitT = setTimeout(waitSay, 250);
}
let waitT = 0;
function beginP(t, u, k, at) {
  const id = t.id;
  waitK = 0;
  lastT = 0;
  mineT = at ? Date.now() : 0;
  au.loop = true;
  au.src = u;
  au.defaultPlaybackRate = au.playbackRate = S.rate;
  au.preservesPitch = true;
  if (at)
    au.addEventListener(
      'loadedmetadata',
      () => {
        if (k === tok) seekTo(at);
      },
      { once: true },
    );
  startListen(t);
  const p = au.play();
  arm();
  session(t);
  p.then(
    () => {
      if (k === tok) {
        fails = 0;
        document.body.classList.remove('busy');
      }
    },
    e => {
      if (k !== tok || e.name === 'AbortError') return;
      document.body.classList.remove('busy');
      L = null;
      const na = e.name === 'NotAllowedError';
      rep(`play: ${e.name} ${document.hidden ? 'locked' : ''}`);
      toast(na ? 'Press play to start' : `Could not play ${t.title}`, na ? '' : 'err');
      if (!na && ++fails < 4 && S.queue.length > 1) setTimeout(() => k === tok && next('auto'), 900);
    },
  );
  S.data.recent = [id, ...S.data.recent.filter(i => i !== id)].slice(0, 50);
  bookmark();
  save();
  Map2.cur = id;
  if (S.src === 'mix:lift') {
    const q = t.pos || Brain.place(t);
    S.data.ai.x = q.x;
    S.data.ai.y = q.y;
    setHue(hueAt(q.x, q.y));
    Map2.go(q.x, q.y);
  }
  Map2.wake();
  if (S.view.t === 'recent') render();
  onSong(t);
  readTags(t).then(() => {
    if (S.cur === id) {
      renderNow();
      session(t);
    }
  });
  setTimeout(() => k === tok && ahead(), 700);
  setTimeout(async () => {
    if (S.cur !== id) return;
    const w = document.hidden ? await dbGet('w:' + id).catch(() => null) : await Ear.hear(t).catch(() => null);
    if (S.cur !== id) return;
    if (w) {
      S.wave = w;
      paintWave();
    }
    if (S.ear[id]?.v) Map2.move(id);
  }, 1200);
}
let overT = 0;
function onTimeP() {
  if (waitK || Swap.job) {
    if (!waitK && !document.hidden) paintSeek();
    return;
  }
  tickListen();
  if (!document.hidden) paintSeek();
  const d = au.duration,
    c = au.currentTime;
  if (!d || !isFinite(d) || au.paused) return;
  if (mineT && Date.now() - mineT > 1500) mineT = 0;
  if (!mineT && lastT > c + 1 && lastT > d - 4) return songOver();
  lastT = c;
  // The song runs in a loop, so that iOS never sees silence. The next one must start before the loop does, otherwise you hear the beginning again.
  // The clock comes only two to four times a second, so a timer catches the end in between.
  clearTimeout(overT);
  if (S.repeat === 'one' || mineT || c <= 1) return;
  const left = (d - c) / au.playbackRate,
    k = tok;
  if (left < (document.hidden ? 0.6 : 0.3)) return songOver();
  if (left < 1.4)
    overT = setTimeout(
      () => {
        if (k === tok && S.repeat !== 'one' && !au.paused && !mineT && !Swap.job && (au.duration - au.currentTime) / au.playbackRate < 0.7)
          songOver();
      },
      (left - 0.22) * 1000,
    );
}
function songOver() {
  // the end of a song
  if (S.sleep === 'end') {
    S.sleep = null;
    au.pause();
    endListen('ended');
    renderBtns();
    seekTo(0);
    return;
  }
  lastT = 0;
  if (S.repeat === 'one') {
    endListen('ended');
    const t = S.map.get(S.cur);
    if (t) {
      startListen(t);
      L.last = 0;
    }
    return;
  }
  next('auto');
}
function placeNow() {
  try {
    if (au.duration && isFinite(au.duration) && !waitK && !Swap.job)
      navigator.mediaSession.setPositionState({
        duration: au.duration,
        playbackRate: au.playbackRate || 1,
        position: Math.min(au.currentTime, au.duration),
      });
  } catch {}
}
// Safari forgets these buttons when no song is loaded yet, so they are set again with every song
const KEYP = {
  play: () => {
    if (au.paused) toggle();
  },
  pause: () => {
    Swap.end();
    if (document.hidden) holdOn();
    au.pause();
  },
  nexttrack: () => next('user'),
  previoustrack: () => prev(),
  seekto: d => {
    if (d.seekTime != null) seekTo(d.seekTime);
  },
};
function arm() {
  const m = navigator.mediaSession;
  if (m)
    for (const k in KEYP)
      try {
        m.setActionHandler(k, KEYP[k]);
      } catch {}
}
let lvP = 0;
function levelP() {
  const w = S.wave,
    p = heard(),
    on = !p.paused && !waitK && p.duration;
  let b = 0;
  if (on) {
    const c = p.currentTime,
      x = w ? w[Math.min(w.length - 1, Math.floor((c / p.duration) * w.length))] / 255 : 0.5;
    b = x * (0.28 + 0.24 * Math.abs(Math.sin(c * 6.1)) + 0.14 * Math.abs(Math.sin(c * 2.7)));
  }
  lvP += (b - lvP) * (b > lvP ? 0.3 : 0.09);
  if (lvP < 0.002) lvP = 0;
  return lvP;
}
// A picture for the lock screen when the song has none of its own
const covP = new Map();
function coverP(t) {
  let u = covP.get(t.id);
  if (u) return u;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d'),
    h = hueOf(t),
    r = hash(t.title + t.artist),
    g = (a, b, q, col) => {
      const z = x.createRadialGradient(a, b, 0, a, b, q);
      z.addColorStop(0, col);
      z.addColorStop(1, 'transparent');
      x.fillStyle = z;
      x.fillRect(0, 0, 512, 512);
    };
  x.fillStyle = `oklch(.62 .17 ${h})`;
  x.fillRect(0, 0, 512, 512);
  g(512 * (0.1 + (r % 75) / 100), 512 * (0.05 + ((r >> 4) % 60) / 100), 380, `oklch(.86 .13 ${h + 34})`);
  g(430, 480, 420, `oklch(.42 .17 ${h - 45})`);
  x.fillStyle = '#fff';
  x.font = '750 250px Anek,-apple-system,sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(initial(t.title), 256, 278);
  u = c.toDataURL('image/jpeg', 0.9);
  covP.set(t.id, u);
  if (covP.size > 12) covP.delete(covP.keys().next().value);
  return u;
}

// ---------------- Listening data goes to the Mac and comes back through one small folder inside the music folder
let shareT = 0,
  shareAt = 0,
  shareRun = null;
const shareDrive = now => (shareRun ||= share1(now).finally(() => (shareRun = null)));
async function share1(now) {
  if (!Dr.ready || !navigator.onLine || !LIB.root) return;
  clearTimeout(shareT);
  shareT = 0;
  try {
    const s = (LIB.share ||= {});
    if (!s.dir) {
      const h = await Dr.find(`mimeType='${GFOLD}' and '${LIB.root}' in parents and name='${SHARE}'`, 'id');
      s.dir = h[0]?.id || (await Dr.send('/drive/v3/files?fields=id', { name: SHARE, mimeType: GFOLD, parents: [LIB.root] })).id;
      libSave();
    }
    const l = await Dr.find(`'${s.dir}' in parents`, 'id,name,md5Checksum,modifiedTime'),
      sum = (s.sums ||= {}),
      get = async y => unpack(await (await Dr.call(`/drive/v3/files/${y.id}?alt=media`)).arrayBuffer());
    if (!(await shareMem()).pub.length)
      for (const y of l.filter(f => SFILE(ME).includes(f.name))) await shareBack(JSON.parse(await get(y)), true); // this app is new here, but there is data of an older one
    for (const n of SFILE(YOU)) {
      const y = l.find(f => f.name === n);
      if (!y || y.md5Checksum === sum[n]) continue;
      if (await shareTake(await get(y))) rep('took in ' + n);
      sum[n] = y.md5Checksum;
      if (!n.includes('sounds')) s.got = Date.parse(y.modifiedTime) || Date.now();
      libSave();
    }
    const put = async (n, b) => {
      const f = l.find(f => f.name === n);
      if (f)
        return Dr.call(`/upload/drive/v3/files/${f.id}?uploadType=media`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/gzip' },
          body: b,
        });
      const z = 'aura' + Date.now();
      return Dr.call('/upload/drive/v3/files?uploadType=multipart&fields=id', {
        method: 'POST',
        headers: { 'Content-Type': 'multipart/related; boundary=' + z },
        body: new Blob([
          `--${z}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: n, parents: [s.dir] })}\r\n--${z}\r\nContent-Type: application/gzip\r\n\r\n`,
          b,
          `\r\n--${z}--`,
        ]),
      });
    };
    const [f, g] = SFILE(ME),
      b = await shareBody();
    if (b) {
      await put(f, b);
      await shareDone();
    }
    const e = await shareSounds();
    if (e) {
      await put(g, e.b);
      await e.done();
    }
    shareAt = Date.now();
  } catch (e) {
    if (e.http === 404) LIB.share = {};
    rep('data not shared: ' + e.message);
    if (now && e.auth) throw e;
  }
}
const shareSoon = () => {
  if (!shareT && Dr.ready) shareT = setTimeout(() => shareDrive(), Math.max(4000, shareAt + 12e4 - Date.now()));
};

// ============================================================ PHONE SCREENS
// The tabs, the library chips and the search page are also used on a computer while the window is narrow
const TABS = [
  ['home', 'home', 'For you'],
  ['all', 'note', 'Songs'],
  ['eq', 'eq', 'Equalizer'],
  ['find', 'search', 'Search'],
  PHONE ? ['phone', 'phone', 'iPhone'] : ['more', 'dots', 'More'],
];
const LIBV = [
  'all',
  'folders',
  'folder',
  'artists',
  'artist',
  'albums',
  'album',
  'genres',
  'genre',
  'fav',
  'recent',
  'never',
  'lists',
  'playlist',
  'dup',
  'trash',
];
const tabOf = v =>
  LIBV.includes(v.t)
    ? 'all'
    : v.t === 'mix' || (PHONE && v.t === 'insights')
      ? 'home'
      : ['insights', 'discover'].includes(v.t)
        ? 'more'
        : v.t;
function tabsP() {
  const on = tabOf(S.view);
  $('side').innerHTML = TABS.map(
    ([t, i, l]) =>
      `<button class="tab${on === t ? ' on' : ''}" data-${t === 'more' ? 'act' : 'go'}="${t}"${on === t ? ' aria-current="page"' : ''}>${ic(i)}<span>${l}</span>${t === 'phone' ? '<i class="pip" hidden></i>' : ''}</button>`,
  ).join('');
  $('main').dataset.v = S.view.t;
  pipP();
}
const upsP = () => {
  const by = new Map();
  for (const p in LIB.files) by.set(LIB.files[p].k, p);
  return OPS.filter(o => o.o === 'up' && by.has(o.k)).map(o => [by.get(o.k), o]);
};
function pipP(a = sumP()) {
  // only the number changes, never the button itself, so a tap is never lost
  const e = document.querySelector('.tab .pip');
  if (!e) return;
  const n = upsP().length + (PREF.keep && !PREF.paused ? a.w - a.ws : 0),
    bad = !!Ph.err || !!Ph.full,
    s = !n ? '' : n > 9999 ? Math.floor(n / 1000) + 'k' : n > 999 ? Math.floor(n / 100) / 10 + 'k' : String(n);
  e.hidden = !n && !bad;
  e.className = 'pip' + (n ? ' n' : '') + (bad ? ' bad' : '');
  if (e.textContent !== s) e.textContent = s;
  e.parentNode.setAttribute('aria-label', n ? `iPhone, ${pl(n, 'song')} left to sync` : 'iPhone');
}
const chipsP = () => {
  const t = S.view.t,
    c = (k, l, n) =>
      `<button class="chip" data-go="${k}" aria-pressed="${t === k || (k === 'folders' && t === 'folder') || (k === 'lists' && t === 'playlist') || (GKIND[k] && k === t + 's')}">${l}${n ? ` <b>${num(n)}</b>` : ''}</button>`;
  return `<nav class="lib" aria-label="Library">${c('all', 'All songs')}${c('folders', 'Folders')}${c('artists', 'Artists')}${c('albums', 'Albums')}${c('genres', 'Genres')}${c('fav', 'Favorites')}${c('recent', 'Recently played')}${c('never', 'Never played')}${c('lists', 'Playlists')}${c('dup', 'Duplicates')}${c('trash', 'Trash', S.data.trash.length)}</nav>`;
};
function paintChips() {
  const V = $('view');
  if (LIBV.includes(S.view.t) && !V.querySelector('.lib')) {
    V.insertAdjacentHTML('afterbegin', chipsP());
    const n = V.querySelector('.lib'),
      b = n.querySelector('[aria-pressed=true]');
    if (b) n.scrollLeft = b.offsetLeft - n.offsetWidth / 2 + b.offsetWidth / 2;
  }
}
function listsP() {
  const P = S.data.playlists,
    V = $('view');
  V.innerHTML =
    headP(
      'Playlists',
      P.length ? pl(P.length, 'playlist') : '',
      P.flatMap(p => p.trackIds.slice(0, 6)).filter(i => S.map.has(i)),
      {
        acts: `<button class="btn go" data-act="new-pl">${ic('plus')}New</button><span class="sp"></span>${P.length ? gridBtn('cards') : ''}`,
      },
    ) +
    (P.length
      ? cards(
          P.map(p => {
            const l = p.trackIds.filter(i => S.map.has(i));
            return { go: 'playlist', v: p.id, n: p.name, s: pl(l.length, 'song'), i: 'list', ids: l };
          }),
        )
      : empty('No playlists yet', 'Press New, or save any mood list as a playlist.'));
  watchArt(V);
}
function findP() {
  const V = $('view');
  if (S.q) {
    const a = ids_();
    V.innerHTML = `<p class="sub cnt">${pl(a.length, 'song')}</p>`;
    if (a.length) V.append(rows(a));
    else V.insertAdjacentHTML('beforeend', empty('No songs match', 'Check the spelling, or search by singer, folder or genre.'));
    return;
  }
  const top = (k, n) => [...Lib.get(k)].sort((a, b) => b.ids.length - a.ids.length).slice(0, n),
    g = top('genres', 12),
    r = top('artists', 16),
    a = top('albums', 10).filter(x => x.ids.length > 1),
    box = (h, l, k) =>
      l.length
        ? `<div class="sect"><h2>${h}</h2><button class="btn sm lk" data-go="${k}s">See all</button></div><div class="pick big">${l.map(x => `<button class="chip" data-go="${k}" data-v="${esc(x.v)}">${esc(x.n)}</button>`).join('')}</div>`
        : '';
  V.innerHTML = box('Genres', g, 'genre') + box('Artists', r, 'artist') + box('Albums', a, 'album');
}
function paintRow(p) {
  const t = S.map.get(p);
  for (const e of qa(`.row[data-id="${CSS.escape(p)}"]`)) {
    e.classList.toggle('far', !isHere(p));
    const a = e.querySelector('.art');
    if (t?.art && a.textContent) {
      a.textContent = '';
      a.style.background = `url(${t.art})`;
    }
  }
}
const sumP = () => {
  let n = 0,
    s = 0,
    b = 0,
    sb = 0,
    w = 0,
    wb = 0,
    ws = 0,
    wsb = 0;
  for (const p in LIB.files) {
    if (p.startsWith(TRASH + '/')) continue;
    const r = LIB.files[p];
    n++;
    b += r.n;
    if (r.s) {
      s++;
      sb += r.n;
    }
    if (wants(p)) {
      w++;
      wb += r.n;
      if (r.s) {
        ws++;
        wsb += r.n;
      }
    }
  }
  for (const j of Dl.act.values()) {
    sb += j.at;
    wsb += j.at;
  }
  return { n, s, b, sb, w, wb, ws, wsb };
};
function saveP() {
  const a = sumP(),
    k = PREF.keep,
    all = k === 'all',
    some = Array.isArray(k),
    left = a.w - a.ws,
    run = Dl.run,
    rt = Dl.rate(),
    eta = run && rt > 2e4 ? (a.wb - a.wsb) / rt : 0;
  const here = `${num(a.ws)} of ${num(a.w)} are on this iPhone`,
    head =
      k && left
        ? `${pl(left, 'song')} left to download`
        : some && !a.w
          ? 'Choose folders below'
          : k
            ? `All ${pl(a.w, 'song')}${some ? ' you chose' : ''} are on this iPhone`
            : `${num(a.s)} of ${pl(a.n, 'song')} are on this iPhone`;
  const say = Ph.full
    ? `${here}. The iPhone is full now. Make some space, then press Continue.`
    : !k
      ? `Songs you play are saved by themselves. Save more to play them without internet.`
      : !a.w
        ? 'Aura Player keeps them on this iPhone.'
        : !left
          ? 'They play without internet.'
          : run
            ? `${here}, ${GB(a.wsb)} of ${GB(a.wb)}${eta ? `. About ${eta < 90 ? 'a minute' : dur(eta)} left` : ''}. Keep Aura Player open, or play music while it downloads.`
            : PREF.paused
              ? `${here}. Paused, ${GB(a.wb - a.wsb)} left.`
              : !navigator.onLine
                ? `${here}. It goes on when you are online.`
                : Ph.busy
                  ? `${here}. Checking Google Drive first.`
                  : `${here}.`;
  return `<div><h2>${head}</h2><p>${say}</p></div>${k && left ? `<div class="bar"><i style="width:${a.wb ? (100 * a.wsb) / a.wb : 0}%"></i></div>` : ''}
   ${k && left ? `<button class="btn${run ? '' : ' go'}" data-act="${run ? 'ph-pause' : 'ph-go'}">${run ? 'Pause' : 'Continue'}</button>` : ''}
   <div class="pick" role="group" aria-label="What to save"><button class="chip" data-keep="all" aria-pressed="${all}">All songs, ${GB(a.b)}</button><button class="chip" data-keep="some" aria-pressed="${some}">Some folders</button><button class="chip" data-keep="" aria-pressed="${!k}">Only what I play</button></div>`;
}
function foldersP() {
  const k = PREF.keep;
  if (!Array.isArray(k)) return '';
  const o = new Map();
  for (const p in LIB.files) {
    if (p.startsWith(TRASH + '/')) continue;
    const f = p.includes('/') ? p.slice(0, p.indexOf('/')) : '/',
      x = o.get(f) || [0, 0];
    x[0]++;
    x[1] += LIB.files[p].n;
    o.set(f, x);
  }
  return [...o]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(
      ([f, [n, b]], i) =>
        `<div class="opt"><label for="kf${i}"><strong>${esc(f === '/' ? 'Songs outside folders' : f)}</strong><span>${pl(n, 'song')}, ${GB(b)}</span></label><input type="checkbox" class="sw" id="kf${i}" data-kf="${esc(f)}" ${k.includes(f) ? 'checked' : ''}></div>`,
    )
    .join('');
}
function addP() {
  const w = upsP(),
    n = w.length,
    d = opsRun ? [] : PREF.sent || [],
    more = (l, k) => (l.length > k ? `<li><span>and ${num(l.length - k)} more</span></li>` : '');
  w.sort((a, b) => (b[0] === Up.now) - (a[0] === Up.now));
  return `<div><h2>${n ? `${pl(n, 'song')} left to send to Drive` : 'Add songs'}</h2><p>${n ? `${n === 1 ? 'It goes' : 'They go'} to “${INBOX}” in your Google Drive. Keep Aura Player open until this is done.` : `Pick songs or a whole folder from this iPhone. They go to “${INBOX}” in your Google Drive, so your Mac gets them by itself. Choose the same folder again any time, Aura Player takes only the new songs.`}</p></div>
   ${
     n
       ? `<ul class="wait">${w
           .slice(0, 5)
           .map(
             ([p, o]) =>
               `<li><span class="tt">${esc(S.map.get(p)?.title || baseOf(p))}</span><em>${Up.now === p ? `Sending ${Math.round(Up.at * 100)}%` : !navigator.onLine ? 'Waits for internet' : esc(o.no || 'Waiting')}</em></li>`,
           )
           .join('')}${more(w, 5)}</ul>`
       : ''
   }
   <div class="pair"><button class="btn go" data-act="import">${ic('plus')}Songs</button><button class="btn" data-act="import-dir">${ic('folder')}Folder</button></div>
   ${
     d.length
       ? `<div class="sent"><h3>${d.length === 1 ? 'This song is' : `These ${num(d.length)} songs are`} in your Drive now</h3><p>You can delete ${d.length === 1 ? 'it' : 'them'} from the Files app.</p><ul class="wait">${d
           .slice(-5)
           .reverse()
           .map(x => `<li><span class="tt">${esc(x)}</span></li>`)
           .join('')}${more(d, 5)}</ul><button class="btn sm" data-act="ph-sent">OK, hide this</button></div>`
       : ''
   }`;
}
function driveP() {
  const s = LIB.share?.got;
  return `<div><strong>Google Drive</strong><span>${!Dr.ready ? 'Sign in again to get new songs. Saved songs keep playing.' : Ph.err ? esc(Ph.err) : Ph.busy ? esc(Ph.busy) : !navigator.onLine ? 'No internet right now. Saved songs still play.' : LIB.at ? `${esc(LIB.name)}, checked ${when(LIB.at)}.` : 'Not checked yet.'}${s && Dr.ready ? ` Listening data from your Mac: ${when(s)}.` : ''}</span></div>${Dr.ready ? `<button class="btn sm" data-act="ph-sync" ${Ph.busy ? 'disabled' : ''}>Sync now</button>` : '<button class="btn sm go" data-act="ph-in">Sign in</button>'}${Ph.odd ? `<p class="odd">Drive shows ${pl(Ph.odd, 'song')} less than before. Aura Player kept them here. <button class="btn sm" data-act="ph-trust">Remove them here too</button></p>` : ''}`;
}
function phoneView() {
  $('view').innerHTML =
    `${headP('On this iPhone')}<section class="learn" id="phS"></section><div id="phF"></div><section class="learn" id="phA"></section><div class="opts"><div class="opt" id="phD"></div>
   <div class="opt"><div><strong>Look</strong></div><div class="pick" style="margin:0"><button class="chip" data-th="dark" aria-pressed="${dark()}">Dark</button><button class="chip" data-th="light" aria-pressed="${!dark()}">Light</button></div></div>
   <div class="opt"><div><strong>Your listening</strong><span>${pl(S.hist.events.length, 'listen')} since ${day(S.hist.startedAt)}.</span></div><button class="btn sm" data-go="insights">Open</button><button class="btn sm" data-act="clear-hist">Erase</button></div>
   <div class="opt"><div><strong>Saved songs</strong><span>Removes them from this iPhone only. They stay in Google Drive.</span></div><button class="btn sm" data-act="ph-wipe">Remove</button></div>
   <div class="opt"><div><strong>Something wrong?</strong><span>Copies a short report you can send to Claude. No passwords are in it.</span></div><button class="btn sm" data-act="ph-report">Copy report</button></div></div>`;
  paintPhone(true);
  $('phF').innerHTML = foldersP();
}
let paintT = 0;
function paintPhone(now) {
  if (now !== true) {
    if (!paintT)
      paintT = setTimeout(
        () => {
          paintT = 0;
          paintPhone(true);
        },
        S.view.t === 'phone' ? 260 : 900,
      );
    return;
  }
  if (document.hidden) return;
  pipP();
  if (S.view.t !== 'phone' || !$('phS')) return;
  for (const [id, f] of [
    ['phS', saveP],
    ['phA', addP],
    ['phD', driveP],
  ]) {
    const e = $(id),
      h = f();
    if (e.was !== h) {
      e.was = h;
      e.innerHTML = h;
    }
  }
}
function keepP(k) {
  PREF.keep = k === 'some' ? (Array.isArray(PREF.keep) ? PREF.keep : []) : k;
  PREF.paused = false;
  Ph.full = false;
  dbSet('pref', PREF);
  Dl.stop();
  const y = $('view').scrollTop;
  phoneView();
  $('view').scrollTop = y;
  setTimeout(() => Dl.fill(), 300);
}
function askKeep(k) {
  const a = sumP(),
    n = a.b - a.sb;
  if (k === 'all' && PREF.keep !== 'all' && n > 3e8)
    return sure(
      'Save all songs?',
      `This needs ${GB(n)} of space on the iPhone, and the same amount of internet. Use Wi-Fi, not mobile data.`,
      'Save all songs',
      () => keepP(k),
    );
  keepP(k);
}
async function reportP() {
  const e = await navigator.storage?.estimate?.().catch(() => null),
    a = sumP(),
    t = [
      `Aura Player iPhone ${(await caches.keys().catch(() => [])).join()} ${new Date().toISOString()}`,
      navigator.userAgent,
      `home app ${HOMEAPP}, online ${navigator.onLine}, signed in ${Dr.ready}, songs ${a.n}, saved ${a.s} (${GB(a.sb)}), keep ${JSON.stringify(PREF)}, waiting ${OPS.length}`,
      e ? `storage ${GB(e.usage)} of ${GB(e.quota)}` : '',
      ...REP,
    ].join('\n');
  try {
    await navigator.clipboard.writeText(t);
    toast('Report copied');
  } catch {
    modal(
      `<h2>Report</h2><textarea class="in" rows="12" readonly>${esc(t)}</textarea><div class="acts"><button class="btn go" data-close>Done</button></div>`,
    );
  }
}

// ---------------- First run
function welP(step, o = {}) {
  const g = $('wel').querySelector('.g'),
    card = h => {
      g.querySelector('.stepP')?.remove();
      const d = document.createElement('div');
      d.className = 'stepP';
      d.innerHTML = h;
      g.append(d);
      return d;
    };
  if (step === 'home')
    return card(
      `<h2>Put Aura Player on your Home Screen</h2><ol><li>Tap <b>Share</b> (it can be inside the <b>•••</b> button).</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Close Safari and open <b>Aura Player</b> from the Home Screen.</li></ol><p>Only then iPhone keeps your saved songs.</p>`,
    );
  if (step === 'key') {
    const d = card(
        `<h2>Connect Google Drive</h2><p>Paste your Google key here. You need this only once.</p><textarea class="in" id="keyT" rows="4" placeholder="Paste here" aria-label="Google key" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><p class="ok" id="keyS">${o.say || ''}</p><div class="acts"><button class="btn go" id="keyB" disabled>Continue</button><label class="btn">Choose key file<input type="file" class="sr" id="keyF" accept=".json,application/json"></label></div>`,
      ),
      c = { ...Dr.c };
    const read = t => {
      const i = t.match(/\d+-[a-z0-9_]+\.apps\.googleusercontent\.com/i),
        s = t.match(/GOCSPX-[\w-]{20,}/);
      if (i) c.id = i[0];
      if (s) c.secret = s[0];
      $('keyS').textContent =
        c.id && c.secret
          ? 'The key is complete.'
          : c.id
            ? 'Client ID found. Now paste the client secret too.'
            : c.secret
              ? 'Client secret found. Now paste the client ID too.'
              : t.trim()
                ? 'This does not look like a Google key.'
                : '';
      $('keyB').disabled = !(c.id && c.secret);
    };
    $('keyT').oninput = () => read($('keyT').value);
    $('keyF').onchange = async e => {
      const f = e.target.files[0];
      if (f) read(await f.text());
    };
    $('keyB').onclick = async () => {
      Dr.c = { id: c.id, secret: c.secret, rt: '' };
      await dbSet('google', Dr.c);
      welP('sign');
    };
    return;
  }
  if (step === 'sign') {
    card(
      `<h2>Sign in to Google</h2><p>${esc(o.say || 'Choose the Google account that has your Music folder, then allow access to Drive.')}</p><div class="acts"><button class="btn go" id="sgB">Open Google sign-in</button><button class="btn" id="sgK">Change key</button></div><details><summary>It did not come back to Aura Player</summary><p>If Google finished in another window, copy the code shown there and paste it here.</p><input class="in" id="sgC" placeholder="Paste the code" autocapitalize="off" autocorrect="off" spellcheck="false"></details>`,
    );
    $('sgB').onclick = () => Dr.begin();
    $('sgK').onclick = () => welP('key');
    $('sgC').onchange = () => {
      const v = $('sgC').value.trim();
      if (v) doneP(v.match(/[?&]code=([^&]+)/) ? decodeURIComponent(v.match(/[?&]code=([^&]+)/)[1]) : v);
    };
    return;
  }
  if (step === 'api') {
    card(
      `<h2>Switch on Google Drive for your key</h2><p>Google knows your key, but Drive is not switched on for it yet.</p><ol><li>Open <a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener">Google Drive API</a> with the same Google account.</li><li>Press <b>Enable</b>.</li><li>Wait one minute, then try again here.</li></ol><div class="acts"><button class="btn go" id="apB">Try again</button></div>`,
    );
    $('apB').onclick = () => rootP().catch(e => failP(e));
    return;
  }
  if (step === 'pick')
    return card(
      `<h2>Which folder has your songs?</h2><div class="folders">${o.l.map(f => `<button class="fold" data-root="${esc(f.id)}" data-n="${esc(f.name)}">${ic('folder')}<div class="nw"><div class="tt">${esc(f.name)}</div></div></button>`).join('') || '<p>There are no folders in My Drive.</p>'}</div>`,
    );
  if (step === 'wait') return card(`<h2>${esc(o.t)}</h2><p id="welW">${esc(o.say || '')}</p>`);
}
const failP = e => {
  rep('sign-in: ' + e.message);
  welP(e.why === 'accessNotConfigured' ? 'api' : Dr.c?.id ? 'sign' : 'key', {
    say: e.off
      ? 'No internet. Try again.'
      : /invalid_client/.test(e.why)
        ? 'Google does not accept this key. Check it and try again.'
        : /invalid_grant/.test(e.why)
          ? 'This code does not work any more. Open Google sign-in again.'
          : e.message,
  });
};
async function doneP(code) {
  welP('wait', { t: 'Signing in' });
  try {
    await Dr.finish(code);
    await rootP();
  } catch (e) {
    failP(e);
  }
}
async function rootP() {
  welP('wait', { t: 'Looking for your Music folder' });
  const l = (await Dr.tops()).sort((a, b) => a.name.localeCompare(b.name)),
    m = l.filter(f => /^(my )?music$/i.test(f.name.trim()));
  if (m.length === 1) return useRoot(m[0].id, m[0].name);
  welP('pick', { l });
}
async function useRoot(id, name) {
  LIB = { v: 1, root: id, name, at: 0, dirs: {}, files: {} };
  welP('wait', { t: 'Reading your songs', say: 'This takes a few seconds.' });
  try {
    takeList(
      await Dr.list(n => {
        const e = $('welW');
        if (e) e.textContent = `${num(n)} songs found`;
      }),
    );
    LIB.at = Date.now();
    await libNow();
    await openP(true);
  } catch (e) {
    failP(e);
  }
}
async function openP(first) {
  S.root = new PDir('');
  S.rootName = LIB.name;
  S.dir = boxDir;
  await start();
  document.body.classList.toggle('has', !!S.cur);
  history.replaceState({ v: S.view }, '');
  if (first) go({ t: 'phone' });
  setTimeout(
    () =>
      Dl.check()
        .then(() => syncDrive('start'))
        .catch(e => {
          rep('check: ' + e.message);
          syncDrive('start');
        }),
    first ? 200 : 1500,
  );
}
async function bootP() {
  aliveOn();
  listenP();
  keepOffline();
  Object.assign(ACT, ACTP);
  document.querySelector('.np').dataset.act = 'full';
  for (const e of qa('.sets,#setOther,#welHint')) e.remove();
  const q = new URLSearchParams(location.search),
    code = q.get('code'),
    st = q.get('state'),
    bad = q.get('error');
  [LIB, OPS, PREF, Dr.c] = await Promise.all(
    [
      ['lib', LIB],
      ['ops', OPS],
      ['pref', PREF],
      ['google', null],
    ].map(([k, d]) =>
      dbGet(k).then(
        v => v || d,
        () => d,
      ),
    ),
  );
  if (code || bad) {
    history.replaceState(null, '', HERE);
    const g = JSON.parse(localStorage.getItem('aura-go') || 'null');
    if (code && (!g || g.s !== st || !Dr.c)) {
      welP('wait', { t: 'Almost done' });
      $('welW').innerHTML =
        `Copy this code, open <b>Aura Player</b> from the Home Screen and paste it there.<br><input class="in" readonly value="${esc(code)}" onclick="this.select()">`;
      return;
    }
    if (code) return doneP(code);
    return welP('sign', { say: 'Google sign-in was cancelled. Try again when you are ready.' });
  }
  if (LIB.root && Object.keys(LIB.files).length) return openP();
  if (IOS && !HOMEAPP) return welP('home');
  if (!Dr.c?.id) return welP('key');
  if (!Dr.ready) return welP('sign');
  try {
    await rootP();
  } catch (e) {
    failP(e);
  }
}
const online = () => {
  rep(navigator.onLine ? 'online' : 'offline');
  document.documentElement.classList.toggle('offline', !navigator.onLine);
  paintPhone();
  if (navigator.onLine && S.root) syncDrive('online');
};
// ---------------- What the buttons of these screens do
const PV = { phone: phoneView, find: findP, lists: listsP };
const ACTP = {
  'ph-go': () => {
    PREF.paused = false;
    Ph.full = false;
    dbSet('pref', PREF);
    for (const p in LIB.files) delete LIB.files[p].bad;
    Dl.fill();
    paintPhone(true);
    if (!navigator.onLine) toast('This goes on when you are online');
  },
  'ph-pause': () => {
    PREF.paused = true;
    dbSet('pref', PREF);
    Dl.stop();
    paintPhone(true);
  },
  'ph-sync': () => syncDrive('you'),
  'ph-in': () =>
    Dr.c?.id && Dr.c.secret
      ? Dr.begin()
      : toast('The Google key is missing. Remove Aura Player from the Home Screen and add it again.', 'err'),
  'ph-trust': () => {
    Ph.trust = true;
    syncDrive('you');
  },
  'ph-report': reportP,
  'import-dir': () => pickP(true),
  'ph-sent': () => {
    PREF.sent = [];
    dbSet('pref', PREF);
    paintPhone(true);
  },
  'ph-wipe': () =>
    sure('Remove saved songs?', 'They stay in your Google Drive. You can save them again any time.', 'Remove from iPhone', async () => {
      PREF.keep = '';
      dbSet('pref', PREF);
      Dl.stop();
      loading('Removing saved songs');
      await forget(Object.keys(LIB.files));
      loaded();
      render();
      toast('Removed from this iPhone');
    }),
};
function clickP(q) {
  let b;
  if ((b = q('[data-keep]'))) {
    askKeep(b.dataset.keep);
    return true;
  }
  if ((b = q('[data-root]'))) {
    useRoot(b.dataset.root, b.dataset.n);
    return true;
  }
  if (S.view.t === 'phone' && (b = q('[data-th]'))) {
    setTheme(b.dataset.th);
    return true;
  }
  return false;
}
function pickP(dir) {
  const id = dir === true ? 'dirP' : 'fileP';
  let i = $(id);
  if (!i) {
    i = document.createElement('input');
    i.type = 'file';
    i.id = id;
    i.className = 'sr';
    if (dir === true) i.webkitdirectory = true;
    else {
      i.multiple = true;
      i.accept = 'audio/*,' + EXT.map(e => '.' + e).join(',');
    }
    i.onchange = () => {
      bringIn(i.files).finally(() => (i.value = ''));
    };
    document.body.append(i);
  }
  i.click();
}
const SYSDIR = /^(downloads|on my iphone|icloud drive)$/i,
  inP = f => {
    const a = (f.webkitRelativePath || '')
      .normalize('NFC')
      .split('/')
      .slice(0, -1)
      .map(s => s.trim())
      .filter(Boolean);
    if (SYSDIR.test(a[0] || '')) a.shift();
    return a;
  }; // a picked folder keeps its name inside “iPhone Downloaded”
async function bringIn(files) {
  if (!S.root) return;
  const l = [...files].filter(
    f => EXT.includes(extOf(f.name)) && !(f.webkitRelativePath || f.name).split('/').some(s => s.startsWith('.')),
  );
  if (!l.length) return toast('No songs in that. Use mp3, m4a, flac, wav, ogg or opus files.', 'err');
  const key = f => f.name.normalize('NFC').toLowerCase() + '|' + f.size,
    have = new Map(),
    nw = [],
    old = [];
  for (const p in LIB.files) if (!p.startsWith(TRASH + '/')) have.set(baseOf(p).toLowerCase() + '|' + LIB.files[p].n, LIB.files[p]);
  for (const f of l) {
    const r = have.get(key(f));
    if (r === undefined) {
      nw.push(f);
      have.set(key(f), null);
    } else old.push([f, r]);
  }
  let n = 0,
    err;
  if (nw.length) {
    loading('Adding songs', `0 of ${num(nw.length)}`);
    for (const f of nw)
      try {
        let d = await S.root.getDirectoryHandle(INBOX, { create: true });
        for (const s of inP(f)) d = await d.getDirectoryHandle(s, { create: true });
        await writeFile(d, await freeName(d, f.name.normalize('NFC')), f);
        OPS.at(-1).f = f.name;
        $('loadS').textContent = `${num(++n)} of ${num(nw.length)}`;
      } catch (e) {
        err = e;
        rep(`not added: ${f.name}: ${e.message}`);
        if (e.name === 'QuotaExceededError') break;
      }
    if (n) {
      filesChanged();
      save();
      await libNow();
    }
    loaded();
    if (n) await rescan(true);
  }
  sentP(...old.filter(([, r]) => r?.i).map(([f]) => f.name)); // picked again although Drive has them: these can go from the Files app too
  const had = old.length ? `${pl(old.length, 'song')} already in your library` : '',
    why = err?.name === 'QuotaExceededError' ? 'This iPhone is full.' : err?.message;
  if (err) toast(`Added ${n} of ${nw.length}. ${why}`, 'err');
  else if (n) toast(`Added ${pl(n, 'song')} to ${INBOX}${had ? `. ${had}` : ''}`, '', ['Show', () => go({ t: 'folder', v: INBOX })]);
  else toast(had);
  paintPhone(true);
  if (n) {
    syncDrive('add');
    Ear.fresh();
  }
}
// ---------------- What the iPhone player listens to. The Mac player never calls this.
function listenP() {
  addEventListener('error', e => rep(`error ${e.message} ${e.lineno}`));
  addEventListener('unhandledrejection', e => rep(`reject ${e.reason?.name || ''} ${e.reason?.message || e.reason}`));
  {
    const p = $('a0');
    p.controls = true;
    p.tabIndex = -1;
    p.inert = true;
    p.setAttribute('aria-hidden', 'true');
  }
  // on the screen, Aura Player looks for news from the Mac about every 40 seconds; in the background every two minutes
  setInterval(() => {
    if (S.root && !syncing && (!document.hidden || !au.paused) && Date.now() - shareAt > (document.hidden ? 115e3 : 28e3)) shareDrive();
  }, 2e4);
  addEventListener('online', online);
  addEventListener('offline', online);
  document.documentElement.classList.toggle('offline', !navigator.onLine);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      Swap.end();
      if (au.paused) holdOn();
      if (libT) libNow();
      if (S.root && Dr.ready && navigator.onLine) shareDrive();
    } else {
      holdOff();
      if (S.cur && !S.cue) paintSeek();
      paintPhone(true);
      if (Dl.run) Dl.awake();
      else Dl.fill();
      if (S.root && (OPS.length || Date.now() - LIB.at > 6e5)) syncDrive('back');
      else if (S.root && Date.now() - shareAt > 1e4) shareDrive();
    }
  });
  document.addEventListener('change', e => {
    const f = e.target.dataset?.kf;
    if (f === undefined) return;
    const k = new Set(Array.isArray(PREF.keep) ? PREF.keep : []);
    e.target.checked ? k.add(f) : k.delete(f);
    PREF.keep = [...k];
    PREF.paused = false;
    dbSet('pref', PREF);
    Dl.stop();
    paintPhone(true);
    setTimeout(() => Dl.fill(), 500);
  });
  document.addEventListener(
    'click',
    e => {
      if (qa('.menu').length && !e.target.closest('.menu')) {
        e.stopPropagation();
        e.preventDefault();
        unmenu();
      }
    },
    true,
  );
  // Pull the full player down to close it
  const F = $('full');
  let y0 = null,
    dy = 0;
  F.addEventListener(
    'touchstart',
    e => {
      y0 = F.scrollTop <= 0 && e.touches.length === 1 && !e.target.closest('input,.wr') ? e.touches[0].clientY : null;
      dy = 0;
    },
    { passive: true },
  );
  F.addEventListener(
    'touchmove',
    e => {
      if (y0 === null) return;
      if (Swipe.on) {
        dy = 0; // sideways: the next song, not closing
        F.style.transform = '';
        return;
      }
      dy = e.touches[0].clientY - y0;
      if (dy > 6) {
        F.style.transition = 'none';
        F.style.transform = `translateY(${dy}px)`;
      }
    },
    { passive: true },
  );
  const up = () => {
    if (y0 === null) return;
    y0 = null;
    F.style.transition = '';
    F.style.transform = '';
    if (dy > 130) Full.shut();
  };
  F.addEventListener('touchend', up);
  F.addEventListener('touchcancel', up);
  // Swipe from the left edge goes back, and first closes what lies on top
  addEventListener('popstate', e => {
    if (!S.root) return;
    if (!Full.el.classList.contains('hidden') || !$('ov').classList.contains('hidden') || !$('queue').classList.contains('hidden')) {
      history.pushState({ v: S.view }, '');
      if (!$('ov').classList.contains('hidden')) shut();
      else if (!$('queue').classList.contains('hidden')) ACT.queue();
      else Full.close();
      return;
    }
    go(e.state?.v || { t: 'home' }, null, { y: e.state?.y || 0 });
  });
}
