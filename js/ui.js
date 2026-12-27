'use strict';
// ============================================================ VIEWS
let qT = 0;
const LISTS = ['fav', 'recent', 'folder', 'playlist', 'mix', 'never', 'artist', 'album', 'genre'];
const vt = (fn, ...els) => {
  if (!document.startViewTransition || calm.matches || document.hidden) return fn();
  const n = els.filter(Boolean);
  n.forEach(([e, k]) => (e.style.viewTransitionName = k));
  const t = document.startViewTransition(fn);
  t.finished.finally(() => qa('[style*=view-transition-name]').forEach(e => (e.style.viewTransitionName = '')));
  t.ready?.catch(() => {});
};
function go(v, from, back) {
  const same = S.view.t === v.t && S.view.v === v.v;
  if (PHONE && !back && !same) {
    history.replaceState({ v: S.view, y: $('view').scrollTop }, '');
    history.pushState({ v }, '');
  }
  if (!Full.el.classList.contains('hidden')) Full.shut();
  if (SLIM && !$('queue').classList.contains('hidden')) ACT.queue();
  clearTimeout(qT);
  S.q = '';
  $('q').value = '';
  $('qx').classList.add('hidden');
  const fn = () => {
    S.view = v;
    S.logN = 0;
    S.sel.clear();
    render();
    $('view').scrollTop = 0;
    if (back?.y) {
      const V = $('view');
      while (rowsLeft && V.scrollHeight < back.y + V.clientHeight) rowsLeft();
      V.scrollTop = back.y;
    }
    if (from) {
      const c = $('view').querySelector('.lh .cov');
      if (c) c.style.viewTransitionName = 'cov';
      from.style.viewTransitionName = '';
    }
  };
  same || (SLIM && !from) ? fn() : vt(fn, from && [from, 'cov']);
}
const srcName = () => (S.view.t === 'mix' ? 'mix:' + S.view.v : S.view.t + (S.view.v ? ':' + S.view.v : ''));
const never = () => {
  const h = Brain.heardIds();
  return S.tracks.filter(t => !h.has(t.id)).map(t => t.id);
};
function ids_() {
  const v = S.view,
    h = i => S.map.has(i);
  let a = [];
  if (S.q && !LISTS.includes(v.t)) a = S.tracks.map(t => t.id);
  else if (v.t === 'all') a = S.tracks.map(t => t.id);
  else if (v.t === 'fav') a = S.data.favorites.filter(h);
  else if (v.t === 'recent') a = S.data.recent.filter(h);
  else if (v.t === 'folder')
    a = S.tracks.filter(t => (v.v === '/' ? t.folder === '/' : t.folder === v.v || t.folder.startsWith(v.v + '/'))).map(t => t.id);
  else if (v.t === 'playlist') a = (S.data.playlists.find(p => p.id === v.v)?.trackIds || []).filter(h);
  else if (v.t === 'mix') a = mix(v.v).ids;
  else if (v.t === 'never') a = never();
  else if (GKIND[v.t + 's']) a = [...(Lib.one(v.t, v.v)?.ids || [])].filter(h);
  if (S.q) {
    const q = S.q.toLowerCase().split(/\s+/);
    a = a.filter(i => {
      const t = S.map.get(i),
        s = `${t.title} ${t.artist} ${t.folder} ${t.name} ${Brain.genre(t)}`.toLowerCase();
      return q.every(w => s.includes(w));
    });
  }
  if ((['all', 'folder', 'never', 'artist', 'album', 'genre'].includes(v.t) || S.q) && S.sort !== 'folder') {
    const c = new Intl.Collator(undefined, { numeric: true }),
      pc = new Map();
    for (const e of Brain.events) if (e.o === 'complete') pc.set(e.id, (pc.get(e.id) || 0) + 1);
    const g = i => S.map.get(i);
    a = [...a].sort(
      S.sort === 'title'
        ? (x, y) => c.compare(g(x).title, g(y).title)
        : S.sort === 'artist'
          ? (x, y) => !g(x).artist - !g(y).artist || c.compare(g(x).artist, g(y).artist)
          : (x, y) => (pc.get(y) || 0) - (pc.get(x) || 0),
    );
  }
  return a;
}
function renderSide() {
  if (SLIM) return tabsP();
  delete $('main').dataset.v;
  const v = S.view,
    h = Brain.heardIds(),
    nv = S.tracks.reduce((n, t) => n + !h.has(t.id), 0),
    n = (t, i, l, c) => {
      const on = v.t === t || (GKIND[t] && t === v.t + 's') || (t === 'folders' && v.t === 'folder') || (t === 'home' && v.t === 'mix');
      return `<button class="nav${on ? ' on' : ''}" data-go="${t}" title="${l}"${on ? ' aria-current="page"' : ''}>${ic(i)}<span>${l}</span>${c === undefined ? '' : `<b>${num(c)}</b>`}</button>`;
    };
  $('side').innerHTML =
    `<div class="brand">${ic('aura')}<span>Aura Player</span></div>` +
    n('home', 'home', 'For you') +
    n('discover', 'globe', 'Discover') +
    n('insights', 'chart', 'Your listening') +
    n('eq', 'eq', 'Equalizer') +
    `<h3>Library</h3>` +
    n('all', 'note', 'All songs', S.tracks.length) +
    n('folders', 'folder', 'Folders', new Set([...S.folders.keys()].filter(k => k !== '/').map(k => k.split('/')[0])).size) +
    n('artists', 'user', 'Artists', Lib.get('artists').length) +
    n('albums', 'disc', 'Albums', Lib.get('albums').length || undefined) +
    n('genres', 'tag', 'Genres', Lib.get('genres').length) +
    n('fav', 'heart', 'Favorites', S.data.favorites.filter(i => S.map.has(i)).length) +
    n('recent', 'clock', 'Recently played') +
    n('never', 'ear', 'Never played', nv) +
    n('dup', 'copy', 'Duplicates') +
    n('trash', 'trash', 'Trash', S.data.trash.length || undefined) +
    `<h3>Playlists<button class="ib sm" data-act="new-pl" aria-label="New playlist" title="New playlist">${ic('plus')}</button></h3>` +
    S.data.playlists
      .map(
        p =>
          `<button class="nav plx${v.t === 'playlist' && v.v === p.id ? ' on' : ''}" data-go="playlist" data-v="${esc(p.id)}">${ic('list')}<span>${esc(p.name)}</span></button>`,
      )
      .join('') +
    (S.data.playlists.length ? '' : '<div class="ts plx" style="padding:2px 12px">None yet</div>');
}
const hash = s => {
  let h = 0;
  for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
};
const hueOf = t => {
  const m = Brain.topMood(t, 0.2),
    h = hash(t.title);
  return m ? MOODS[m].h + (h % 45) - 22 : h % 360;
};
const tint = t => {
  const h = hash(t.title + t.artist);
  return `--k:${hueOf(t)};--gx:${10 + (h % 75)}%;--gy:${5 + ((h >> 4) % 60)}%`;
};
const initial = s => {
  const c = [...String(s).trim()][0] || '';
  return /[\p{L}\p{N}]/u.test(c) ? c.toUpperCase() : '♪';
};
const artHtml = (t, c = '') =>
  t.art
    ? `<span class="art ${c}" style="background:url(${t.art})"></span>`
    : `<span class="art ${c}" style="${tint(t)}" data-aid="${esc(t.id)}">${esc(initial(t.title))}</span>`;
let artQ = [],
  artN = 0;
const artObs = new IntersectionObserver(
  es => {
    for (const e of es)
      if (e.isIntersecting) {
        artObs.unobserve(e.target);
        artQ.push(e.target);
      }
    artPump();
  },
  { rootMargin: '300px' },
);
function artPump() {
  while (artN < 4 && artQ.length) {
    const el = artQ.shift(),
      t = S.map.get(el.dataset.aid);
    if (!t || !el.isConnected) continue;
    artN++;
    (!PHONE && el.dataset.c && !t.tagged
      ? dbGet('t:' + t.id)
          .catch(() => 0)
          .then(c => (c ? readTags(t) : ''))
      : readTags(t)
    )
      .then(u => {
        if (!el.isConnected) return;
        if (u) {
          el.textContent = '';
          el.style.background = `url(${u})`;
        } else if (el.dataset.more) {
          const m = el.dataset.more.split('\n');
          el.dataset.aid = m.shift();
          el.dataset.more = m.join('\n');
          el.dataset.c = 1;
          artQ.push(el);
        }
      })
      .finally(() => {
        artN--;
        artPump();
      });
  }
}
const watchArt = r =>
  qa('[data-aid]', r).forEach(e => {
    const t = S.map.get(e.dataset.aid);
    if (t && (!t.tagged || e.dataset.more)) artObs.observe(e);
  });
let rowsLeft = null;
function rows(ids, o = {}) {
  const mk = (i, k) => {
    const t = S.map.get(i);
    if (!t) return '';
    const g = Brain.genre(t),
      m = Brain.topMood(t),
      why = o.why?.[i] ?? [...new Set([m && MOODS[m].n, g])].filter(Boolean).join(', '),
      on = i === S.cur,
      f = S.data.favorites.includes(i);
    return `<li class="row${on ? ' play' : ''}${PHONE && !isHere(i) ? ' far' : ''}" data-id="${esc(i)}" data-n="${k + 1}"><span class="n">${o.check ? `<input type="checkbox" class="ck" ${S.sel.has(i) ? 'checked' : ''} aria-label="Select ${esc(t.title)}">` : on ? EQZ : k + 1}</span>${artHtml(t)}<div class="nw"><div class="tt">${esc(t.title)}</div><div class="ts">${esc(t.artist || flabel(t.folder))}${PHONE && o.why?.[i] ? `${m ? `<i class="md0" style="--k:${MOODS[m].h}"></i>` : ', '}${esc(o.why[i])}` : ''}</div></div><span class="why" title="${esc(why)}">${m ? `<i style="--k:${MOODS[m].h}"></i>` : ''}${esc(why)}</span><button class="ib fav${f ? ' on' : ''}" data-act="fav" aria-label="Favorite ${esc(t.title)}" aria-pressed="${f}">${ic('heart')}</button><span class="d">${t.dur ? fmt(t.dur) : ''}</span><button class="ib" data-act="menu" aria-label="More for ${esc(t.title)}">${ic('dots')}</button></li>`;
  };
  const el = document.createElement('ul');
  if (!o.check && !o.why && gridOn('songs')) el.className = 'grid';
  let at = 0;
  const more = () => {
    el.insertAdjacentHTML(
      'beforeend',
      ids
        .slice(at, at + 100)
        .map((i, k) => mk(i, at + k))
        .join(''),
    );
    at += 100;
    watchArt(el);
    if (at >= ids.length) rowsLeft = null;
  };
  rowsLeft = more;
  more();
  return el;
}
const EQZ = '<span class="eqz"><i></i><i></i><i></i></span>';
$('view').addEventListener(
  'scroll',
  () => {
    const v = $('view');
    $('main').classList.toggle('stuck', v.scrollTop > 14);
    if (rowsLeft && v.scrollTop + v.clientHeight > v.scrollHeight - 1000) rowsLeft();
  },
  { passive: true },
);
const empty = (h, p, b = '') => `<div class="empty"><h2>${h}</h2><p>${p}</p>${b}</div>`;
const sorter = () =>
  `<select class="btn" id="sort" aria-label="Sort by">${[
    ['folder', 'Folder order'],
    ['title', 'Title'],
    ['artist', 'Artist'],
    ['plays', 'Most played'],
  ]
    .map(([k, l]) => `<option value="${k}" ${S.sort === k ? 'selected' : ''}>${l}</option>`)
    .join('')}</select>`;
const paintCovers = r => qa('canvas[data-cover]', r).forEach(c => cover(c, mix(c.dataset.cover)));
function render() {
  render0();
  if (SLIM && !$('app').classList.contains('hidden')) paintChips();
}
function render0() {
  if ($('app').classList.contains('hidden')) return;
  renderSide();
  rowsLeft = null;
  const v = S.view;
  $('main').classList.toggle('stuck', $('view').scrollTop > 14);
  if (SLIM && PV[v.t]) return PV[v.t]();
  if (S.q && !LISTS.includes(v.t)) {
    const a = ids_();
    return listView('Search', `${pl(a.length, 'song')} for “${esc(S.q)}”`, a, { sort: 1 });
  }
  const f = {
    home,
    discover,
    insights,
    dup: dups,
    trash: trashView,
    folders: () => folders('/'),
    folder: () => folders(v.v),
    never: neverView,
    eq: () => EqP.page(),
    artists: () => groups('artists'),
    albums: () => groups('albums'),
    genres: () => groups('genres'),
    artist: () => groupView('artist'),
    album: () => groupView('album'),
    genre: () => groupView('genre'),
  }[v.t];
  if (f) {
    f();
    if (v.t !== 'home') paintMood();
    return;
  }
  paintMood();
  const a = ids_();
  if (v.t === 'all')
    return listView('All songs', `${pl(a.length, 'song')} from ${pl(S.folders.size, 'folder')}, in one list`, a, { sort: 1 });
  if (v.t === 'fav')
    return listView('Favorites', pl(a.length, 'song'), a, {
      none: ['No favorites yet', 'Press the heart on a song. Aura Player then suggests more like it.'],
    });
  if (v.t === 'recent')
    return listView('Recently played', pl(a.length, 'song'), a, {
      none: ['Nothing played yet', 'Songs you play show up here.'],
      tools: a.length ? ['clear-recent'] : [],
    });
  if (v.t === 'playlist') {
    const p = S.data.playlists.find(p => p.id === v.v);
    if (!p) return go({ t: 'home' });
    return listView(esc(p.name), pl(a.length, 'song'), a, {
      none: ['This playlist is empty', 'Open the menu on any song and choose Add to playlist.'],
      tools: ['ren-pl', 'del-pl'],
    });
  }
  if (v.t === 'mix') {
    const m = mix(v.v);
    if (MOODS[m.m]) setHue(MOODS[m.m].h);
    return listView(esc(m.n), `${esc(m.d)}. ${pl(a.length, 'song')}.`, a, {
      why: m.why,
      cov: v.v,
      none: [
        'No songs fit yet',
        'Let Aura Player listen to your library from the For you page, or open a song’s menu and choose Set mood and genre.',
      ],
      tools: ['mix-again', 'mix-save'],
    });
  }
}
function listView(h, sub, ids, o) {
  const V = $('view'),
    n = ids.length,
    both = !!o.pre,
    play = n
      ? `<button class="btn go" data-act="play-all">${ic('play', 1)}Play</button>${o.why ? '' : `<button class="btn sq" data-act="shuffle-all" aria-label="Shuffle" title="Shuffle">${ic('shuf')}</button>`}`
      : '';
  V.innerHTML =
    headP(h, sub, o.pics || ids, {
      cov: n ? o.cov : '',
      crumb: o.crumb,
      acts:
        n || o.tools?.length || both
          ? `${play}${tools(o.tools)}<span class="sp"></span>${(n || both) && !o.check && !o.why ? gridBtn(both ? (n ? 'cards,songs' : 'cards') : 'songs') : ''}${o.sort && n ? sorter() : ''}`
          : '',
    }) +
    (o.bar ? `<div class="acts">${o.bar}</div>` : '') +
    (o.pre || '');
  if (n) V.append(rows(ids, o));
  else
    V.insertAdjacentHTML(
      'beforeend',
      S.q ? empty('No songs match', 'Check the spelling, or search by folder or genre.') : o.none ? empty(...o.none) : '',
    );
  paintCovers(V);
  watchArt(V);
}
// ---------------- For you
const teach = t => `<span>${t}</span>${MK.map(k => `<button class="btn sm" data-teach="${k}">${MOODS[k].n}</button>`).join('')}`;
function saidLine() {
  const s = S.said,
    no = '<button class="btn sm lk" data-act="said-fix">Not this</button>';
  if (!s) return '';
  if (s.none || s.fix)
    return (
      teach(
        s.fix
          ? `What should Aura Player play when you say “${esc(s.text)}”?`
          : `“${esc(s.text)}” is new to Aura Player. What should it play for that?`,
      ) + (S.srv?.claude ? '<button class="btn sm" data-act="dj-claude">Let Claude choose</button>' : '')
    );
  if (s.key === 'lift')
    return (
      '<span>Playing songs that match how you feel. They slowly get lighter.</span><button class="btn sm" data-mix-play="mood:sad">Keep it soft</button><button class="btn sm" data-mix-play="mood:happy">Cheer me up now</button>' +
      no
    );
  return `<span>Playing ${esc(mix(s.key).n)}.</span><button class="btn sm" data-go="mix" data-v="${esc(s.key)}">See the list</button>${s.key.startsWith('claude') ? '' : no}`;
}
// ---------------- Say it instead of typing it
const SR = PHONE ? null : window.SpeechRecognition || window.webkitSpeechRecognition,
  LANG = [
    ['en-IN', 'English'],
    ['hi-IN', 'हिन्दी'],
    ['gu-IN', 'ગુજરાતી'],
  ];
let rec = null;
function voice(lang) {
  const was = rec;
  rec = null;
  was?.abort();
  if (was && !lang) return voiceEnd('', '');
  if (lang) {
    S.data.ai.lang = lang;
    save();
  }
  const r = (rec = new SR()),
    I = $('askI'),
    f = $('ask');
  let txt = '',
    err = '';
  r.lang = S.data.ai.lang || 'en-IN';
  r.interimResults = true;
  S.said = null;
  f.classList.add('hear');
  I.value = '';
  I.placeholder = 'Listening';
  $('said').innerHTML =
    `<span>Say how you feel, in</span>${LANG.map(([k, l]) => `<button class="btn sm" data-lang="${k}" aria-pressed="${k === r.lang}">${l}</button>`).join('')}<small>Your browser sends your voice over the internet to turn it into text.</small>`;
  if (ac) vol.gain.setTargetAtTime(Math.pow(S.vol, 1.6) * 0.08, ac.currentTime, 0.08);
  r.onresult = e => {
    txt = [...e.results]
      .map(x => x[0].transcript)
      .join(' ')
      .trim();
    I.value = txt;
  };
  r.onerror = e => (err = e.error);
  r.onend = () => {
    if (rec !== r) return;
    rec = null;
    voiceEnd(
      txt,
      {
        'not-allowed': 'Allow the microphone for this page, then press it again.',
        'audio-capture': 'No microphone was found.',
        network: 'Speech needs the internet, and some browsers do not offer it. You can type instead.',
        'language-not-supported': 'This browser cannot understand that language yet. You can type instead.',
      }[err],
    );
  };
  try {
    r.start();
  } catch (e) {
    rec = null;
    voiceEnd('', e.message);
  }
}
function voiceEnd(txt, msg) {
  const f = $('ask');
  f?.classList.remove('hear');
  const I = $('askI');
  if (I) {
    I.placeholder = 'I am not happy right now';
    I.value = txt;
  }
  setVol(S.vol, true);
  if (txt) return feel(txt);
  const e = $('said');
  if (e)
    e.innerHTML =
      msg === undefined
        ? '<span>I did not hear anything. Press the microphone and try again.</span>'
        : msg
          ? `<span>${esc(msg)}</span>`
          : '';
}
const spotKey = () => {
  const A = S.data.ai;
  return A.mood && MOODS[A.mood].x === A.x && MOODS[A.mood].y === A.y ? 'mood:' + A.mood : `spot:${A.x.toFixed(3)},${A.y.toFixed(3)}`;
};
function spotLine() {
  const A = S.data.ai;
  if (!moodOn())
    return `<p>${Object.keys(S.ear).length ? 'Every light is one of your songs. Drag your aura to where you feel, or tap a mood.' : 'Drag your aura to where you feel, or tap a mood.'}</p>`;
  const k = spotKey(),
    on = S.cur && !S.cue && S.src === 'mix:' + k;
  return `<p><strong>${esc(k[0] === 'm' ? MOODS[A.mood].n : spotName(A.x, A.y))}</strong><br>${on ? 'Playing now' : pl(nearCount(A.x, A.y), 'song') + ' around here'}</p>${on ? '' : `<button class="btn go sm" data-mix-play="${k}">${ic('play', 1)}Play</button>`}<button class="btn sm" data-go="mix" data-v="${k}">See the list</button><button class="btn sm lk" data-act="mood-off">Clear</button>`;
}
function paintSpot() {
  const e = $('spot');
  if (e) e.innerHTML = spotLine();
  qa('.lab').forEach(b => b.setAttribute('aria-pressed', moodOn() && S.data.ai.mood === b.dataset.moodSet));
}
const cardHtml = k => {
  const x = mix(k);
  return x.ids.length < 3
    ? ''
    : `<div class="mix"><button data-go="mix" data-v="${esc(k)}"><span class="cw"><canvas class="cov" data-cover="${esc(k)}"></canvas><span class="nm">${esc(x.n)}</span></span><small>${esc(x.d)}</small></button><button class="pl" data-mix-play="${esc(k)}" aria-label="Play ${esc(x.n)}">${ic('play', 1)}</button></div>`;
};
let hero = null; // built once and kept, so the map never blinks and only one graphics context is used
function buildHero() {
  hero = document.createElement('section');
  hero.className = 'hero';
  hero.id = 'hero';
  hero.innerHTML = `<div class="name">${ic('aura')}Aura Player</div><canvas class="field" aria-hidden="true"></canvas><canvas class="dots" aria-hidden="true"></canvas><div class="hit"></div>${MK.map(k => `<button class="lab" data-mood-set="${k}" aria-pressed="false">${MOODS[k].n}</button>`).join('')}
    <button class="orb" aria-label="Your aura. Press to play for this mood. Use arrow keys to move it."><svg class="i f"><use href="#i-play"/></svg></button>
    <div class="say"><h1>How are you feeling?</h1><form class="ask" id="ask"><input id="askI" placeholder="I am not happy right now" aria-label="Tell Aura Player how you feel" autocomplete="off" maxlength="200">${SR ? `<button type="button" class="mic" data-act="voice" aria-label="Say it" title="Say it">${ic('mic')}</button>` : ''}<button aria-label="Play for me" title="Play for me">${ic('go')}</button></form><div class="said" id="said"></div></div><div class="spot" id="spot"></div>`;
  Map2.onSong = id => {
    const l = mix('like:' + id).ids;
    S.src = 'mix:like:' + id;
    play(l.length ? l : [id], id, true);
  };
  Map2.onSpot = (x, y) => {
    S.said = null;
    setSpot(x, y);
    $('said').innerHTML = '';
    paintSpot();
    homeLists();
  };
  Map2.onDrag = (x, y) => {
    $('spot').innerHTML = `<p><strong>${esc(spotName(x, y))}</strong><br>${pl(nearCount(x, y), 'song')} around here</p>`;
  };
  Map2.onOrb = () => {
    if (S.cur && !S.cue && (!moodOn() || S.spotAt === S.data.ai.moodAt || /lift|like/.test(S.src))) return toggle();
    S.spotAt = S.data.ai.moodAt;
    playMix(moodOn() ? spotKey() : 'now');
    paintSpot();
  };
}
function home() {
  const V = $('view');
  if (!hero) buildHero();
  const first = !hero.isConnected;
  if (first) {
    V.replaceChildren(hero);
    const e = document.createElement('div');
    e.id = 'lists';
    V.append(e);
  }
  $('said').innerHTML = saidLine();
  if (!Map2.root) Map2.mount(hero);
  else {
    Map2.layout();
    Map2.sync();
  }
  const p = moodOn() ? S.data.ai : restPlace();
  if (first && !S.mapAt) ((Map2.x = Map2.tx = p.x), (Map2.y = Map2.ty = p.y));
  S.mapAt = 1;
  paintOrb();
  paintMood();
  paintSpot();
  homeLists();
}
const paintOrb = () => {
  const u = hero?.querySelector('.orb use'),
    on = S.cur && !S.cue;
  if (u) {
    u.setAttribute('class', on ? 'ppi' : '');
    u.setAttribute('href', on && !au.paused ? '#i-pause' : '#i-play');
  }
};
const footLine = () => {
  const ev = Brain.events.length,
    left = Ear.left().length,
    done = Ear.pool().length - left;
  return `${ev < 30 ? `<strong>Still getting to know you.</strong> ${pl(ev, 'listen')} recorded so far. Suggestions become personal after about 30.` : `<strong>${pl(ev, 'listen')} recorded</strong> since ${day(S.hist.startedAt)}.`}${left || !done ? '' : ` Aura Player has listened to all ${pl(done, 'song')}.`}`;
};
function homeLists() {
  const E = $('lists');
  if (!E) return;
  const now = mix('now'),
    left = Ear.left().length,
    gs = {};
  for (const t of S.tracks) {
    const g = Brain.genre(t);
    if (g) gs[g] = (gs[g] || 0) + 1;
  }
  const M = Brain.model(ctx(mood())),
    gk = Object.keys(gs)
      .filter(g => gs[g] > 4)
      .sort((a, b) => Brain.aff(M.G, b, 3) * 60 + Math.min(gs[b], 80) * 0.3 - (Brain.aff(M.G, a, 3) * 60 + Math.min(gs[a], 80) * 0.3))
      .slice(0, 10);
  const you = ['repeat', 'second', 'forgot', 'fresh'].map(cardHtml).join(''),
    moods = MK.map(k => cardHtml('mood:' + k)).join(''),
    gen = gk.map(g => cardHtml('genre:' + g)).join(''),
    five = now.ids.slice(0, 5);
  E.innerHTML = `${left && S.tracks.length ? `<section class="learn" id="learn"></section>` : ''}
    ${five.length ? `<div class="sect"><h2>Right now</h2><button class="btn sm lk" data-act="mix-again">New selection</button></div><section class="now"><div class="mix"><button data-go="mix" data-v="now" aria-label="Open Right now"><span class="cw"><canvas class="cov" data-cover="now" data-big="1"></canvas><span class="nm" style="font-size:27px">${esc(now.n)}</span></span><small>${esc(now.d)}</small></button><button class="pl" data-mix-play="now" aria-label="Play Right now">${ic('play', 1)}</button></div><div id="five"></div></section>` : ''}
    ${you ? `<div class="sect"><h2>Picked for you</h2></div><div class="mixes four">${you}</div>` : ''}${moods ? `<div class="sect"><h2>Mood lists</h2></div><div class="mixes four">${moods}</div>` : ''}${gen ? `<div class="sect"><h2>By genre</h2></div><div class="mixes line">${gen}</div>` : ''}
    <div class="foot"><p>${footLine()}</p><button class="btn sm" data-go="insights">See your listening</button></div>`;
  if (five.length) {
    const u = rows(five, { why: now.why });
    rowsLeft = null;
    $('five').append(u);
    u.dataset.mix = 'now';
  }
  paintJob();
  requestAnimationFrame(() => paintCovers(E));
}
function paintJob() {
  const e = $('learn');
  if (!e) return;
  const n = Ear.pool().length,
    left = Ear.left().length,
    j = Ear.run,
    done = n - left;
  if (!left && !j) return e.remove();
  if (!e.firstChild)
    e.innerHTML =
      '<div><h2 id="jT"></h2><p id="jP"></p></div><button class="btn go" id="jB" data-act="hear"></button><div class="bar"><i id="jI"></i></div>';
  $('jT').textContent = j
    ? `Listening to your songs, ${num(Math.min(n, done + 1))} of ${num(n)}`
    : done
      ? `${pl(left, 'song')} left to hear`
      : 'Let Aura Player hear your songs';
  let eta = '';
  if (j && j.i > 3) {
    const s = (((Date.now() - j.t0) / j.i) * (j.n - j.i)) / 1000;
    eta = ` About ${s < 90 ? 'a minute' : dur(s)} left.`;
  }
  $('jP').textContent = j
    ? `You can keep using the player.${eta} Watch the lights on the map find their place.`
    : Ear.state === 'missing'
      ? 'The hearing file is missing. Keep the “aura” folder next to this page, then reload.'
      : PHONE
        ? 'A small neural network on this iPhone listens to your saved songs for mood, energy, voice and beat. Nothing is uploaded. Your Mac does this faster, and the result comes here by itself.'
        : `A small neural network on your computer listens to each song for its mood, energy, voice and beat. Nothing is uploaded. ${done ? '' : 'Songs that are only in Google Drive will be downloaded first.'}`;
  $('jB').textContent = j ? 'Pause' : done ? 'Continue' : 'Start listening';
  $('jB').classList.toggle('go', !j);
  $('jI').style.width = (100 * done) / n + '%';
}
function folders(f) {
  const pre = f === '/' ? '' : f + '/',
    sub = new Map();
  for (const t of S.tracks) {
    if (t.folder === '/' || t.folder === f || !t.folder.startsWith(pre)) continue;
    const c = pre + t.folder.slice(pre.length).split('/')[0];
    let o = sub.get(c);
    if (!o) sub.set(c, (o = { n: 0, m: {}, ids: [] }));
    o.n++;
    if (o.ids.length < 5) o.ids.push(t.id);
    const m = Brain.topMood(t);
    if (m) o.m[m] = (o.m[m] || 0) + 1;
  }
  const feel = c =>
    Object.keys(c).length
      ? `<div class="feel" title="${esc(
          Object.entries(c)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([m]) => MOODS[m].n)
            .join(', '),
        )}">${MK.filter(m => c[m])
          .map(m => `<i style="--k:${MOODS[m].h};flex:${c[m]}"></i>`)
          .join('')}</div>`
      : '';
  const col = new Intl.Collator(undefined, { numeric: true }),
    l = [...sub]
      .sort((a, b) => col.compare(a[0], b[0]))
      .map(([k, o]) => ({ go: 'folder', v: k, n: k.split('/').pop(), s: pl(o.n, 'song'), i: 'folder', ids: o.ids, f: feel(o.m) })),
    parts = f === '/' ? [] : f.split('/');
  const crumb = parts.length
    ? `<div class="crumb"><button data-go="folders">${esc(S.rootName)}</button>${parts
        .slice(0, -1)
        .map((p, i) => `<span>/</span><button data-go="folder" data-v="${esc(parts.slice(0, i + 1).join('/'))}">${esc(p)}</button>`)
        .join('')}</div>`
    : '';
  if (f === '/') S.view = { t: 'folder', v: '/' };
  const ids = ids_();
  listView(
    esc(parts.at(-1) || 'Folders'),
    f === '/'
      ? `${pl(sub.size, 'folder')} in ${esc(S.rootName)}${ids.length ? `, and ${pl(ids.length, 'song')} outside any folder` : ''}`
      : `${pl(ids.length, 'song')}${sub.size ? ', including subfolders' : ''}`,
    ids,
    {
      crumb,
      sort: 1,
      pics: l.length ? [...l.map(x => x.ids[0]), ...ids, ...l.flatMap(x => x.ids)] : null,
      pre: l.length && !S.q ? cards(l) : '',
      none: l.length ? null : ['This folder is empty', 'Add songs to it, then press R to look again.'],
    },
  );
  renderSide();
}
function neverView() {
  const a = ids_(),
    n = S.sel.size;
  listView(
    'Never played',
    `${pl(a.length, 'song')} you have not heard here. Aura Player started counting on ${day(S.hist.startedAt)}, so songs you only played before that are listed too.`,
    a,
    {
      check: 1,
      sort: 1,
      none: ['You have heard everything', 'Every song has been played for at least 30 seconds.'],
      bar: a.length
        ? `<button class="btn" data-act="sel-all">${n && n >= a.length ? 'Clear selection' : 'Select all'}</button><button class="btn bad" data-act="sel-trash" id="selT" ${n ? '' : 'disabled'}>${ic('trash')}Move ${n || ''} to Trash</button>`
        : '',
    },
  );
}
function paintSel() {
  const b = $('selT');
  if (!b) return;
  b.disabled = !S.sel.size;
  b.innerHTML = `${ic('trash')}Move ${S.sel.size || ''} to Trash`;
  const a = document.querySelector('[data-act=sel-all]');
  if (a) a.textContent = S.sel.size >= ids_().length ? 'Clear selection' : 'Select all';
}
function dupGroups() {
  const g = new Map();
  for (const t of S.tracks) {
    const k = norm(t.title);
    if (!k) continue;
    const q = k + '|' + norm(t.artist);
    g.has(q) ? g.get(q).push(t) : g.set(q, [t]);
  }
  return [...g.values()].filter(x => x.length > 1).sort((a, b) => b.length - a.length);
}
function dups() {
  const g = dupGroups(),
    V = $('view');
  V.innerHTML =
    headP(
      'Duplicates',
      g.length ? `${pl(g.length, 'song')} saved more than once, with the same title and artist. Play them before you remove any.` : '',
    ) +
    (g.length
      ? `<div class="acts"><button class="btn" data-act="dup-sel">Select all but first</button><button class="btn bad" data-act="sel-trash" id="selT" ${S.sel.size ? '' : 'disabled'}>${ic('trash')}Move ${S.sel.size || ''} to Trash</button></div>`
      : empty('No duplicates found', 'Every song in your library is there once.'));
  for (const x of g.slice(0, 200)) {
    const d = document.createElement('div');
    d.className = 'grp';
    d.append(
      rows(
        x.map(t => t.id),
        { check: 1, why: Object.fromEntries(x.map(t => [t.id, flabel(t.folder) + ' / ' + t.name])) },
      ),
    );
    V.append(d);
  }
  rowsLeft = null;
}
function trashView() {
  const a = [...S.data.trash].reverse();
  $('view').innerHTML =
    headP(
      'Trash',
      `Songs here are hidden from the player but still use space. They sit in the “${TRASH}” folder inside ${esc(S.rootName)}.`,
    ) +
    (a.length
      ? `<div class="acts"><button class="btn" data-act="restore-all">Restore all</button><button class="btn bad" data-act="empty-trash">Delete all for good</button></div><ul>${a.map(x => `<li class="dr" style="grid-template-columns:minmax(0,1fr) auto"><div class="nw"><div class="tt">${esc(x.n)}</div><div class="ts">${esc(x.id.includes('/') ? x.id.slice(0, x.id.lastIndexOf('/')) : S.rootName)}, ${when(x.at)}</div></div><button class="btn sm" data-restore="${esc(x.n)}">Restore</button></li>`).join('')}</ul>`
      : empty('Trash is empty', 'Songs you remove come here first, so you can get them back.'));
}
// ---------------- Another window changed something: show it here, but never under your hands
const busyUI = () => {
  const a = document.activeElement;
  return !!(
    Map2.drag ||
    S.sel.size ||
    rec ||
    !$('ov').classList.contains('hidden') ||
    document.querySelector('.menu') ||
    (a?.matches('input:not([type=range]):not([type=checkbox])') && a.value)
  );
};
function refresh(p) {
  const l = S.data.last,
    D = document.documentElement;
  if (l?.on && l.w !== WIN.trim() && !au.paused && l.t > S.since) {
    giveWay();
    toast('Now playing in the other window');
  }
  if ($('app').classList.contains('hidden')) return;
  const q = (S.stale = { ...S.stale, ...p });
  if (busyUI()) return;
  S.stale = null;
  const V = $('view'),
    y = V.scrollTop,
    v = S.view.t,
    keep = () => {
      while (rowsLeft && V.scrollHeight < y + V.clientHeight + 600) rowsLeft();
      V.scrollTop = y;
    };
  if (q.data && S.data.files > S.scanAt) {
    S.scanAt = Date.now();
    return rescan(true).then(() => {
      refresh({ ...q, all: 1 });
      keep();
    });
  }
  const th = S.data.settings.theme === 'light' ? 'light' : 'dark';
  if (D.dataset.theme !== th) {
    D.dataset.theme = th;
    sprite.clear();
    q.all = 1;
    Map2.wake();
  }
  if (q.ear) {
    Brain.hear();
    Brain.touch();
    S.mixes.clear();
    if (Map2.root) Map2.sync();
  }
  if (q.data) {
    cue();
    applyEq();
    paintMood();
    renderBtns();
    renderNow();
  }
  if (
    q.all ||
    ((q.hist || q.ear) && v === 'insights') ||
    (q.hist && v === 'never') ||
    (q.data && (['recent', 'fav', 'playlist', 'trash'].includes(v) || (v === 'discover' && S.disc.tab === 'wish')))
  ) {
    render();
    keep();
  } else {
    renderSide();
    if (q.data)
      qa('.row .fav', V).forEach(b => {
        const on = S.data.favorites.includes(b.closest('.row').dataset.id);
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
      });
    if (v === 'home') {
      const f = V.querySelector('.foot p');
      if (f) f.innerHTML = footLine();
      paintJob();
      paintSpot();
    }
  }
}
// ---------------- Your listening
// Plain sentences, each one backed by enough listens to be true.
function learned() {
  const E = Brain.events.filter(e => e.o !== 'bounce' && S.map.has(e.id)),
    out = [],
    K = e => {
      const k = slot(new Date(e.t).getHours()).k;
      return k === 'late' ? 'night' : k;
    },
    say = { morning: 'in the morning', afternoon: 'in the afternoon', evening: 'in the evening', night: 'at night' },
    b = s => `<b>${esc(s)}</b>`,
    T = e => S.map.get(e.id);
  if (E.length < 20) return out;
  const by = {};
  for (const k in say) {
    const l = E.filter(e => K(e) === k);
    if (l.length < 8) continue;
    const m = {};
    let w = 0;
    for (const e of l) {
      const v = Math.max(0, Brain.value(e));
      w += v;
      const z = (e.ms === 'you' && e.m) || Brain.topMood(T(e));
      if (z) m[z] = (m[z] || 0) + v;
    }
    const q = Object.entries(m).sort((x, y) => y[1] - x[1])[0];
    if (q && q[1] / w > 0.32) by[k] = q[0];
  }
  const ks = Object.keys(by);
  if (ks.length) {
    const p = ks.map(k => `${b(MOODS[by[k]].n.toLowerCase())} songs ${say[k]}`);
    out.push(`You want ${p.length > 1 ? p.slice(0, -1).join(', ') + ' and ' + p.at(-1) : p[0]}.`);
  }
  const g = {};
  for (const e of E) {
    const q = Brain.genre(T(e));
    if (!q) continue;
    const o = ((g[q] ||= {})[K(e)] ||= { n: 0, f: 0 });
    o.n++;
    o.f += e.o === 'complete';
  }
  let best = null;
  for (const q in g) {
    const l = Object.entries(g[q])
      .filter(([, o]) => o.n >= 5)
      .map(([k, o]) => [k, o.f / o.n])
      .sort((x, y) => y[1] - x[1]);
    if (l.length > 1) {
      const d = l[0][1] - l.at(-1)[1];
      if (d > 0.3 && (!best || d > best.d)) best = { d, q, a: l[0], z: l.at(-1) };
    }
  }
  if (best) out.push(`You finish ${b(best.q)} songs ${say[best.a[0]]}, but skip them more ${say[best.z[0]]}.`);
  for (const k of MK) {
    const f = E.filter(e => e.ms === 'you' && e.m === k),
      c = f.filter(e => e.o === 'complete'),
      z = f.filter(e => e.o === 'skip');
    if (c.length < 6 || z.length < 4) continue;
    const av = l => l.reduce((s, e) => s + (T(e).pos || Brain.place(T(e))).x, 0) / l.length,
      d = av(c) - av(z);
    if (Math.abs(d) > 0.13) {
      out.push(
        `When you feel ${b(MOODS[k].n.toLowerCase())}, you finish ${d < 0 ? 'softer' : 'stronger'} songs and skip the ${d < 0 ? 'loud' : 'soft'} ones.`,
      );
      break;
    }
  }
  const sp = E.filter(e => e.o === 'skip' && e.p)
    .map(e => e.p)
    .sort((x, y) => x - y);
  if (sp.length >= 8) {
    const m = sp[Math.floor(sp.length * 0.7)];
    out.push(
      `When you skip, it is usually ${m <= 50 ? `within ${b(Math.max(10, Math.ceil(m / 10) * 10) + ' seconds')}` : m < 75 ? `within ${b('a minute')}` : `after ${b(Math.round(m / 60) + (m < 90 ? ' minute' : ' minutes'))}`}.`,
    );
  }
  const c = {};
  for (const e of E) if (e.o === 'complete' && Date.now() - e.t < 21 * 864e5) c[e.id] = (c[e.id] || 0) + 1;
  const r = Object.entries(c).sort((x, y) => y[1] - x[1])[0];
  if (r && r[1] >= 4) out.push(`You keep coming back to ${b(S.map.get(r[0]).title)}. Finished ${r[1]} times in three weeks.`);
  return out.slice(0, 5);
}
function insights() {
  const E = Brain.events.filter(e => e.o !== 'bounce'),
    V = $('view');
  if (!E.length) {
    V.innerHTML =
      headP('Your listening') +
      empty('Nothing recorded yet', 'Play a song. Aura Player notes when you play, finish, skip and repeat, and shows it here.');
    return;
  }
  const T = e => S.map.get(e.id),
    nm = e => T(e)?.title || parseFilename(e.id.split('/').pop()).title,
    cnt = (f, w = () => 1, o) => {
      const m = new Map();
      for (const e of E) {
        if (o && e.o !== o) continue;
        const k = f(e);
        if (k) m.set(k, (m.get(k) || 0) + w(e));
      }
      return [...m].sort((a, b) => b[1] - a[1]);
    };
  const tot = E.reduce((s, e) => s + e.s, 0),
    sk = E.filter(e => e.o === 'skip').length,
    heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const e of E) {
    const d = new Date(e.t);
    heat[(d.getDay() + 6) % 7][d.getHours()] += e.s / 60;
  }
  const mx = Math.max(...heat.flat(), 1),
    dn = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    times = n => pl(n, 'time');
  const bars = (l, f) =>
      l.length
        ? l
            .slice(0, 7)
            .map(
              ([k, n]) =>
                `<div class="hb" data-tip="${esc(k)}: ${esc(f(n))}"><span>${esc(k)}</span><i style="width:${(100 * n) / l[0][1]}%"></i><em>${esc(f(n))}</em></div>`,
            )
            .join('')
        : '<p class="ts">Not enough yet</p>',
    sec = (h, b) => `<div><div class="sect" style="margin-bottom:8px"><h2>${h}</h2></div>${b}</div>`,
    K = e => {
      const k = slot(new Date(e.t).getHours()).k;
      return k === 'late' ? 'night' : k;
    };
  const by = [8, 14, 19, 22].map(h => {
    const s = slot(h),
      l = E.filter(e => K(e) === s.k),
      g = {},
      m = {};
    for (const e of l) {
      const v = Brain.value(e),
        t = T(e);
      if (!t || v <= 0) continue;
      const q = Brain.genre(t),
        z = (e.ms === 'you' && e.m) || Brain.topMood(t);
      if (q) g[q] = (g[q] || 0) + v;
      if (z) m[z] = (m[z] || 0) + v;
    }
    const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0];
    return [
      s.n,
      l.length || 'None yet',
      l.length ? top(g) || 'Not clear yet' : '',
      l.length ? MOODS[top(m)]?.n || 'Not clear yet' : '',
      l.length ? Math.round((100 * l.filter(e => e.o === 'skip').length) / l.length) + '%' : '',
    ];
  });
  const lr = learned(),
    ch = second(),
    say = { complete: 'Finished', skip: 'Skipped', partial: 'Part played', bounce: 'Passed' };
  V.innerHTML = `${headP('Your listening', bothOn() ? `Your Mac and your iPhone together. Newest from the ${PHONE ? 'Mac' : 'iPhone'}: ${when(bothOn())}.` : '')}<div class="stats"><div><b>${dur(tot)}</b>listened</div><div><b>${num(E.length)}</b>songs played</div><div><b>${Math.round((100 * sk) / E.length)}%</b>skipped</div><div><b>${num(E.filter(e => e.r).length)}</b>repeated within a day</div></div>
  ${lr.length ? `<div class="sect" style="margin-bottom:10px"><h2>What Aura Player has learned about you</h2></div><ul class="know">${lr.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}<div class="sect"><h2>When you listen</h2></div><div class="heat" role="img" aria-label="Minutes listened by weekday and hour">${heat.map((r, d) => `<span>${dn[d]}</span>${r.map((n, h) => `<i style="--v:${(n / mx).toFixed(2)}" data-tip="${dn[d]} ${h}:00, ${Math.round(n)} min"></i>`).join('')}`).join('')}<span></span>${Array.from({ length: 24 }, (_, h) => `<span>${h % 3 ? '' : h}</span>`).join('')}</div>
  <div class="two">${sec(
    'Most finished songs',
    bars(
      cnt(nm, () => 1, 'complete'),
      times,
    ),
  )}${sec(
    'Genres you play',
    bars(
      cnt(
        e => T(e) && Brain.genre(T(e)),
        e => e.s,
      ),
      dur,
    ),
  )}${sec(
    'Skipped most',
    bars(
      cnt(nm, () => 1, 'skip'),
      times,
    ),
  )}${sec(
    'Artists you play',
    bars(
      cnt(
        e => T(e)?.artist,
        e => e.s,
      ),
      dur,
    ),
  )}</div>
  <div class="sect"><h2>What you like by time of day</h2></div><div style="overflow-x:auto;margin-bottom:38px"><table><tr>${['Time', 'Plays', 'Genre', 'Mood', 'Skipped'].map(h => `<th>${h}</th>`).join('')}</tr>${by.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>
  ${
    ch.length
      ? `<div class="sect"><h2>Skipped, then enjoyed</h2><button class="btn sm" data-go="mix" data-v="second">Open as a list</button></div><div style="margin-bottom:38px">${ch
          .slice(0, 6)
          .map(
            x =>
              `<div class="log" style="grid-template-columns:minmax(0,1fr) auto"><b class="tt">${esc(x.t.title)}</b><span>${esc(x.say)}</span></div>`,
          )
          .join('')}</div>`
      : ''
  }
  <div class="sect"><h2>Every listen</h2></div><div id="log"></div><div class="acts" style="margin-top:16px"><button class="btn" id="logM">Show more</button></div>`;
  let at = 0;
  const more = () => {
    const a = [...Brain.events].reverse().slice(at, at + 40);
    at += 40;
    S.logN = at;
    $('log').insertAdjacentHTML(
      'beforeend',
      a
        .map(
          e =>
            `<div class="log"><span>${when(e.t)}</span><span class="tt">${esc(nm(e))}</span><span>${say[e.o]}${e.r ? ' again' : ''}, ${fmt(e.s)}${e.d ? ' of ' + fmt(e.d) : ''}${e.m && e.ms === 'you' ? ', feeling ' + MOODS[e.m].n.toLowerCase() : ''}</span></div>`,
        )
        .join(''),
    );
    if (at >= Brain.events.length) $('logM').remove();
  };
  const upTo = S.logN || 0;
  more();
  while (at < upTo && $('logM')) more();
  if ($('logM')) $('logM').onclick = more;
}
// ---------------- Discover
const API = 'http://127.0.0.1:8787'; // the small Aura server on this computer. It only runs while you look for new songs.
async function api(path, body) {
  const c = new AbortController(),
    t = setTimeout(() => c.abort(), body ? 170000 : 45000);
  try {
    const r = await fetch(API + path, {
        signal: c.signal,
        cache: 'no-store',
        ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
      }),
      j = await r.json();
    if (!r.ok || j.error) throw new Error(j.error || 'The Aura server had a problem');
    return j;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('That took too long. Try again.');
    throw e;
  } finally {
    clearTimeout(t);
  }
}
async function ping() {
  try {
    const h = await Promise.race([api('/api/health'), new Promise((_, n) => setTimeout(() => n(0), 2500))]);
    S.srv = h.app === 'aura' ? h : false;
  } catch {
    S.srv = false;
  }
  return S.srv;
}
async function discover() {
  const V = $('view'),
    D = S.disc,
    w = S.data.wishlist.length;
  V.innerHTML = `${headP('Discover', 'New songs from the internet that suit what you play.')}<div class="tabs" role="tablist">${[
    ['similar', 'Like this song'],
    ['taste', 'For your taste'],
    ['find', 'Search'],
    ['wish', `Wishlist${w ? ' ' + w : ''}`],
  ]
    .map(([k, l]) => `<button role="tab" data-dtab="${k}" aria-selected="${D.tab === k}">${l}</button>`)
    .join('')}</div><div id="dbody"></div>`;
  if (D.tab === 'wish') return wishlist();
  const B = $('dbody');
  if (!S.srv) {
    B.innerHTML = '<p class="sub">Checking for the Aura server</p>';
    await ping();
    if (S.view.t !== 'discover' || D.tab === 'wish' || !B.isConnected) return;
  }
  if (!S.srv) {
    B.innerHTML = `<div class="steps"><h2>Start the Aura server to search online</h2><p>Everything else works without it.</p><p>Open your Player folder and double-click <strong>start-aura.command</strong>. Or run this in Terminal, from that folder:</p><pre>python3 aura-server.py</pre><p>Leave that window open, then come back here. If Chrome asks for permission, choose Allow.</p><button class="btn go" data-act="srv-check">Check again</button></div>`;
    return;
  }
  if (D.tab === 'similar') return similar();
  if (D.tab === 'taste') return taste();
  B.innerHTML = `<form class="ask" id="dfind" style="margin:0 0 18px;max-width:560px"><input id="dq" placeholder="Song, artist or movie" aria-label="Search online" value="${esc(D.q || '')}"><button aria-label="Search">${ic('search')}</button></form><div id="dres"></div>`;
  if (D.found) results($('dres'), D.found);
}
const ownd = x => S.own.has(norm(clean(x.title.replace(/\s*[\(\[](from|feat|ft|original)[^\)\]]*[\)\]]/gi, ''))));
const tq = t => `title=${encodeURIComponent(t.title)}&artist=${encodeURIComponent(t.artist)}&genre=${encodeURIComponent(Brain.genre(t))}`;
async function similar() {
  const B = $('dbody'),
    t = S.map.get(S.cur);
  if (!B) return;
  if (!t) {
    B.innerHTML = empty(
      'Play a song first',
      'Aura Player then finds songs like it. This list changes when the song changes.',
      '<button class="btn go" data-act="play-now">Play something</button>',
    );
    return;
  }
  const D = S.disc,
    k = S.cur;
  B.innerHTML = `<div class="acts"><h2 style="flex:1" class="tt">Like ${esc(t.title)}</h2>${S.srv.claude ? '<button class="btn" data-act="ask-claude" title="Uses your Claude plan">Ask Claude for ideas</button>' : ''}</div><div id="dres"><p class="sub">Looking online</p></div>`;
  if (D.simId === k && D.sim) return results($('dres'), D.sim);
  try {
    const r = await api('/api/similar?' + tq(t));
    if (S.cur !== k || !$('dres')) return;
    D.sim = r.items;
    D.simId = k;
    const g = tagGenre(r.seed?.genre || '');
    if (g && !Brain.genre(t)) {
      info(k).g = g;
      save();
      Brain.touch();
    }
    results($('dres'), r.items);
  } catch (e) {
    if (S.cur === k) fail(e);
  }
}
function fail(e) {
  const b = $('dres'),
    off = e instanceof TypeError;
  if (off) S.srv = null;
  if (b)
    b.innerHTML = empty(
      'Could not search',
      esc(off ? 'The Aura server stopped. Start it again.' : e.message),
      '<button class="btn" data-act="srv-check">Try again</button>',
    );
}
async function taste() {
  const B = $('dbody'),
    D = S.disc,
    c = ctx(mood()),
    M = Brain.model(c),
    top = S.tracks
      .filter(t => M.plays.has(t.id) || S.data.favorites.includes(t.id))
      .map(t => [Brain.score(t, c, M) + (M.plays.get(t.id) || 0) * 0.3, t])
      .sort((a, b) => b[0] - a[0])
      .slice(0, 4)
      .map(x => x[1]);
  if (!top.length) {
    B.innerHTML = empty('Not enough to go on yet', 'Finish or favorite a few songs. Aura Player will use them to search.');
    return;
  }
  B.innerHTML = `<p class="sub" style="margin-bottom:14px">Based on ${top.map(t => esc(t.title)).join(', ')}</p><div id="dres"><p class="sub">Looking online</p></div>`;
  const key = top.map(t => t.id).join('|');
  if (D.tasteK === key) return results($('dres'), D.tst);
  try {
    const rs = await Promise.allSettled(top.map(t => api('/api/similar?limit=14&' + tq(t)))),
      ok = rs.filter(r => r.status === 'fulfilled');
    if (!ok.length) throw rs[0].reason;
    const out = [],
      seen = new Set();
    for (let i = 0; i < 14; i++)
      for (const r of ok) {
        const x = r.value.items[i],
          k = x && norm(x.title + x.artist);
        if (x && !seen.has(k)) {
          seen.add(k);
          out.push(x);
        }
      }
    D.tst = out;
    D.tasteK = key;
    if (D.tab === 'taste') results($('dres'), out);
  } catch (e) {
    fail(e);
  }
}
function results(el, list, wish) {
  if (!el) return;
  const l = wish ? list : list.filter(x => !ownd(x)),
    hid = list.length - l.length,
    w = x => S.data.wishlist.some(y => norm(y.title + y.artist) === norm(x.title + x.artist));
  S.shown = l;
  let hh = 0;
  el.innerHTML =
    (l.length
      ? l
          .map((x, i) => {
            hh = 0;
            for (const c of x.title) hh = (hh * 31 + c.charCodeAt(0)) | 0;
            return `<div class="dr" data-i="${i}"><div class="art" style="--k:${Math.abs(hh) % 360}${/^https:\/\//.test(x.art || '') ? `;background:url('${esc(x.art)}') center/cover,var(--g)` : ''}">${x.preview ? `<button data-act="preview" aria-label="Preview ${esc(x.title)}">${ic('play', 1)}</button>` : ''}</div><div class="nw"><div class="tt">${esc(x.title)}</div><div class="ts">${esc([x.artist, x.album].filter(Boolean).join(', '))}</div>${wish && ownd(x) ? '<div class="ts" style="color:var(--ok)">Now in your library</div>' : x.why ? `<div class="ts">${esc(x.why)}</div>` : ''}</div><div class="do">${wish ? '<button class="btn sm" data-act="unwish">Remove</button>' : `<button class="btn sm" data-act="wish" ${w(x) ? 'disabled' : ''}>${w(x) ? 'In wishlist' : 'Add to wishlist'}</button>`}<button class="btn sm" data-act="get">Get song</button></div></div>`;
          })
          .join('')
      : wish
        ? ''
        : empty('No new songs found', 'Try another song, or use Search.')) +
    (hid
      ? `<p class="ts" style="padding:12px 8px">${pl(hid, 'song')} hidden because you already have ${hid === 1 ? 'it' : 'them'}.</p>`
      : '');
}
function wishlist() {
  $('dbody').innerHTML =
    (S.data.wishlist.length ? '' : empty('Your wishlist is empty', 'Find a song online and press Add to wishlist.')) +
    `<div id="dres"></div><div class="foot" style="margin-top:22px"><p><strong>Downloaded a song?</strong> Add the file here, or drop it anywhere on this window. It goes into the “${INBOX}” folder and shows up in your songs.</p><button class="btn" data-act="import">Add downloaded songs</button></div>`;
  results($('dres'), S.data.wishlist, true);
}
const brief = t => ({ title: t.title, artist: t.artist });
async function askClaude() {
  const t = S.map.get(S.cur);
  if (!t) return;
  $('dres').innerHTML = '<p class="sub">Claude is thinking. This can take a minute.</p>';
  const M = Brain.model(ctx(mood())),
    top = (m, n) =>
      [...m]
        .sort((a, b) => b[1] - a[1])
        .slice(0, n)
        .map(([i]) => S.map.get(i))
        .filter(Boolean)
        .map(brief);
  try {
    const r = await api('/api/ask', {
      now: { ...brief(t), genre: Brain.genre(t) },
      liked: top(M.plays, 12),
      skipped: top(M.skips, 8),
      mood: mood() ? MOODS[mood()].n : '',
      time: slot(new Date().getHours()).n,
    });
    S.disc.sim = r.items;
    S.disc.simId = S.cur;
    results($('dres'), r.items);
  } catch (e) {
    fail(e);
  }
}
async function djClaude() {
  // free-form wishes the built-in words do not cover: Claude picks from your own songs
  const text = S.said?.text;
  if (!text) return;
  $('said').innerHTML = '<span>Claude is choosing from your songs. This can take a minute.</span>';
  const c = ctx(mood()),
    M = Brain.model(c),
    pool = [...S.tracks]
      .map(t => [Brain.score(t, c, M) + Math.random() * 0.8, t])
      .sort((a, b) => b[0] - a[0])
      .slice(0, 350)
      .map(x => x[1]);
  try {
    const r = await api('/api/pick', {
        wish: text,
        songs: pool.map(t => `${t.title}${t.artist ? ' - ' + t.artist : ''}${Brain.genre(t) ? ' [' + Brain.genre(t) + ']' : ''}`),
      }),
      ids = r.picks.map(i => pool[i]?.id).filter(Boolean);
    if (!ids.length) throw new Error('Claude found nothing that fits.');
    const k = 'claude:' + Date.now();
    S.mixes.set(k + '|' + slot(new Date().getHours()).k, {
      key: k,
      m: Brain.topMood(S.map.get(ids[0])),
      n: text.length > 40 ? text.slice(0, 38) + '…' : text,
      d: 'Chosen by Claude from your songs',
      ids,
      why: Object.fromEntries(ids.map((id, i) => [id, r.why?.[i] || ''])),
    });
    S.said = { text, key: k };
    playMix(k);
    render();
  } catch (e) {
    $('said').innerHTML = `<span>${esc(e instanceof TypeError ? 'The Aura server stopped.' : e.message)}</span>`;
  }
}

// ============================================================ NOW PLAYING
const marksOf = id => {
  const d = S.map.get(id)?.dur;
  return d
    ? Brain.events
        .filter(e => e.id === id && e.o === 'skip' && e.p)
        .slice(-12)
        .map(e => e.p / d)
    : [];
};
function paintSeek() {
  const d = durNow(),
    p = shownPos(),
    c = p * d;
  $('pb').style.setProperty('--pp', (p * 100).toFixed(1) + '%');
  qa('.sk').forEach(e => {
    if (!e.dataset.k) {
      e.value = p * 1000;
      e.setAttribute('aria-valuetext', `${fmt(c)} of ${fmt(d)}`);
    }
  });
  qa('.cur').forEach(e => (e.textContent = fmt(c)));
  qa('.tot').forEach(e => (e.textContent = fmt(d)));
  paintWave();
}
function renderNow() {
  const t = S.map.get(S.cur),
    a = $('npArt'),
    f = !!t && S.data.favorites.includes(t.id);
  $('npT').textContent = t ? t.title : 'Nothing playing';
  $('npA').textContent = t ? t.artist || flabel(t.folder) : 'Press play to start';
  $('npF').style.visibility = t ? '' : 'hidden';
  $('npF').classList.toggle('on', f);
  $('npF').setAttribute('aria-pressed', f);
  a.style.cssText = t?.art ? `background:url(${t.art})` : t ? tint(t) : '--k:var(--h)';
  a.textContent = t && !t.art ? initial(t.title) : '';
  document.title = t ? `${t.title} · Aura Player` : 'Aura Player';
  if (!PHONE) document.body.classList.toggle('has', !!t);
  if (!Full.el.classList.contains('hidden')) t ? Full.fill() : Full.close();
  renderQueue();
  paintSeek();
}
function markRow() {
  qa('.row').forEach(r => {
    const on = r.dataset.id === S.cur;
    if (on === r.classList.contains('play')) return;
    r.classList.toggle('play', on);
    const n = r.querySelector('.n');
    if (n && !n.querySelector('input')) n.innerHTML = on ? EQZ : r.dataset.n;
  });
  paintOrb();
  if (S.view.t === 'home') paintSpot();
}
function renderBtns() {
  for (const [k, on] of [
    ['shuffle', S.shuffle],
    ['repeat', S.repeat !== 'none'],
    ['viz', Viz.on],
    ['timer', !!S.sleep || S.rate !== 1],
    ['sound', eqActive()],
  ])
    for (const b of qa(`[data-act=${k}]`)) {
      if (k === 'viz' && b.tagName !== 'BUTTON') continue;
      b.classList.toggle('on', !!on);
      if (k !== 'timer' && k !== 'sound') b.setAttribute('aria-pressed', !!on);
      if (k === 'repeat') b.classList.toggle('one', S.repeat === 'one');
    }
  const v = S.muted ? 0 : S.vol * 100;
  $('vol').value = v;
  $('vol').style.setProperty('--p', v + '%');
  $('volI').setAttribute('href', v ? '#i-vol' : '#i-mute');
}
function renderQueue() {
  if (PHONE && S.cur && !S.cue) {
    clearTimeout(S.aheadT);
    S.aheadT = setTimeout(ahead, 600);
  }
  const q = $('queue');
  if (q.classList.contains('hidden')) return;
  const from = Math.max(0, S.qi),
    l = S.queue.slice(from, from + 60);
  q.innerHTML = `<header><h2>Up next</h2><button class="ib" data-act="queue" aria-label="Close">${ic('x')}</button></header><ol>${
    l
      .map((i, k) => {
        const t = S.map.get(i);
        return t
          ? `<li data-q="${from + k}" class="${k ? '' : 'here'}">${artHtml(t)}<div class="nw"><div class="tt">${esc(t.title)}</div><div class="ts">${esc(t.artist || flabel(t.folder))}</div></div>${k ? `<button class="ib sm" data-qx="${from + k}" aria-label="Remove ${esc(t.title)}">${ic('x')}</button>` : ''}</li>`
          : '';
      })
      .join('') || '<li class="ts" style="display:block;cursor:default">Nothing in the queue</li>'
  }</ol><footer><label for="autoC">When this ends, keep playing songs I may like</label><input type="checkbox" class="sw" id="autoC" ${S.data.ai.autoplay ? 'checked' : ''}></footer>`;
  watchArt(q);
}
function onSong(t) {
  if (S.view.t === 'discover' && S.disc.tab === 'similar' && S.srv) similar();
  if (/^(mix|auto)/.test(S.src) && !/like/.test(S.src)) Map2.path = S.queue.slice(S.qi, S.qi + (S.src === 'mix:lift' ? 24 : 7));
  else Map2.path = null;
}

// ============================================================ DIALOGS AND MENUS
let backTo = null;
function modal(h, wide) {
  if ($('ov').classList.contains('hidden')) backTo = document.activeElement;
  $('md').onclick = null;
  $('md').className = 'md' + (wide ? ' w' : '');
  $('md').innerHTML = h;
  $('ov').classList.remove('hidden');
  ($('md').querySelector('input.in') || $('md').querySelector('.go') || $('md').querySelector('button'))?.focus();
}
function shut() {
  $('ov').classList.add('hidden');
  $('md').onclick = null;
  $('md').innerHTML = '';
  if (backTo?.isConnected) backTo.focus();
}
function ask(h, val, ph, ok, fn) {
  modal(
    `<h2>${esc(h)}</h2><form id="af"><input type="text" class="in" id="ai" value="${esc(val)}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" maxlength="80"><div class="acts"><button type="button" class="btn" data-close>Cancel</button><button class="btn go">${esc(ok)}</button></div></form>`,
  );
  $('ai').select();
  $('af').onsubmit = e => {
    e.preventDefault();
    const v = $('ai').value.trim();
    if (v) {
      shut();
      fn(v);
    }
  };
}
function sure(h, p, ok, fn) {
  modal(
    `<h2>${esc(h)}</h2><p>${esc(p)}</p><div class="acts"><button class="btn" data-close>Cancel</button><button class="btn bad" id="yes">${esc(ok)}</button></div>`,
  );
  $('yes').onclick = () => {
    shut();
    fn();
  };
  $('md').querySelector('[data-close]').focus();
}
function newPl(ids = [], name = '') {
  ask('New playlist', name, 'Playlist name', 'Create', n => {
    S.data.playlists.push({
      id: 'pl-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: n,
      trackIds: [...ids],
      createdAt: Date.now(),
    });
    save();
    renderSide();
    toast(`Created ${n}`);
  });
}
function addTo(id) {
  modal(
    `<h2>Add to playlist</h2><div style="margin-top:14px;display:grid;gap:7px">${S.data.playlists.map(p => `<button class="btn" style="justify-content:flex-start" data-p="${esc(p.id)}"><span class="tt">${esc(p.name)}</span></button>`).join('')}<button class="btn go" id="npl">New playlist</button></div>`,
  );
  $('npl').onclick = () => {
    shut();
    newPl([id]);
  };
  qa('[data-p]', $('md')).forEach(
    b =>
      (b.onclick = () => {
        const p = S.data.playlists.find(x => x.id === b.dataset.p),
          h = p.trackIds.includes(id);
        if (!h) {
          p.trackIds.push(id);
          save();
        }
        shut();
        toast(h ? `Already in ${p.name}` : `Added to ${p.name}`);
        if (S.view.v === p.id) render();
      }),
  );
}
function tagBox(id) {
  const t = S.map.get(id),
    x = S.data.trackInfo[id] || {},
    ms = new Set(x.um || []),
    cur = Brain.genre(t),
    gu = Brain.topMood(t);
  let g = x.ug || '';
  const paint = () => {
    qa('[data-m]', $('md')).forEach(b => b.setAttribute('aria-pressed', ms.has(b.dataset.m)));
    qa('[data-g]', $('md')).forEach(b => b.setAttribute('aria-pressed', (g || cur) === b.dataset.g));
  };
  modal(
    `<h2>Mood and genre</h2><p>${esc(t.title)}${gu && !ms.size ? `. Aura Player thinks it is ${MOODS[gu].n.toLowerCase()}.` : ''}</p><label>Mood, choose any</label><div class="pick">${MK.map(k => `<button class="chip" data-m="${k}">${MOODS[k].n}</button>`).join('')}</div><label>Genre</label><div class="pick">${GN.map(k => `<button class="chip" data-g="${esc(k)}">${esc(k)}</button>`).join('')}</div><div class="acts"><button class="btn" data-close>Cancel</button><button class="btn go" id="tg">Save</button></div>`,
    true,
  );
  paint();
  $('md').onclick = e => {
    const b = e.target.closest('[data-m],[data-g]');
    if (!b) return;
    if (b.dataset.m) ms.has(b.dataset.m) ? ms.delete(b.dataset.m) : ms.add(b.dataset.m);
    else g = b.dataset.g;
    paint();
  };
  $('tg').onclick = () => {
    const y = info(id);
    if (ms.size) y.um = [...ms];
    else delete y.um;
    if (g) y.ug = g;
    save();
    Brain.touch();
    delete t.pos;
    S.mixes.clear();
    shut();
    render();
    renderNow();
    toast('Saved. Aura Player will use this.');
  };
}
function editBox(id) {
  const t = S.map.get(id);
  modal(
    `<h2>Rename song</h2><form id="ef"><label>Title<input type="text" class="in" id="eT" value="${esc(t.title)}" maxlength="150"></label><label>Artist<input type="text" class="in" id="eA" value="${esc(t.artist)}" maxlength="100"></label><p>This renames the file itself. Playlists and history stay linked.</p><div class="acts"><button type="button" class="btn" data-close>Cancel</button><button class="btn go">Rename</button></div></form>`,
  );
  $('ef').onsubmit = e => {
    e.preventDefault();
    const a = $('eT').value.trim(),
      b = $('eA').value.trim();
    if (a) {
      shut();
      rename(id, a, b);
    }
  };
}
const sw = (id, on, h, p) =>
  `<div class="opt"><label for="${id}" style="margin:0;flex:1"><strong style="color:var(--text)">${h}</strong><span style="font-weight:450">${p}</span></label><input type="checkbox" class="sw" id="${id}" ${on ? 'checked' : ''}></div>`;
function settingsBox() {
  if (PHONE) return go({ t: 'phone' });
  const n = S.tracks.length,
    h = n - Ear.left().length,
    W = Object.entries(S.data.ai.words || {});
  modal(`<h2>Settings</h2><div class="opt"><div><strong>Music folder</strong><span>${esc(S.rootName)}, ${pl(n, 'song')}</span></div><button class="btn sm" data-act="rescan">Look again</button><button class="btn sm" id="cM">Change</button></div>
   <div class="opt"><div><strong>Player data</strong><span>In the same folder, in “${SHARE}”.${shareM?.pub?.length ? ` Last saved: ${when(shareM.pub.at(-1)[0])}.` : ''} Google Drive brings it to your iPhone.</span></div></div>
   ${bothOn() ? `<div class="opt"><div><strong>iPhone</strong><span>History, statistics, favorites and playlists are the same on both. Newest from the iPhone: ${when(bothOn())}.</span></div></div>` : ''}<div class="opt"><div><strong>Look</strong></div><div class="pick" style="margin:0"><button class="chip" data-th="dark" aria-pressed="${dark()}">Dark</button><button class="chip" data-th="light" aria-pressed="${!dark()}">Light</button></div></div>
   <div class="opt"><div><strong>Hearing</strong><span>${Ear.state === 'missing' ? 'The hearing file did not load. Reload the page.' : `Aura Player has listened to ${num(h)} of ${pl(n, 'song')}.`}</span></div>${h < n && Ear.state !== 'missing' ? `<button class="btn sm" data-act="hear">${Ear.run ? 'Pause' : h ? 'Continue' : 'Start'}</button>` : ''}</div>
   <div class="opt"><div><strong>Listening history</strong><span>${pl(S.hist.events.length, 'listen')} since ${day(S.hist.startedAt)}.</span></div><button class="btn sm" data-act="clear-hist">Erase</button></div>${
     W.length
       ? `<div class="opt"><div><strong>Your words</strong><span>${W.slice(-6)
           .map(([k, m]) => `“${esc(k)}” means ${MOODS[m]?.n.toLowerCase()}`)
           .join(
             ', ',
           )}${W.length > 6 ? `, and ${W.length - 6} more` : ''}.</span></div><button class="btn sm" data-act="forget-words">Forget</button></div>`
       : ''
   }
   <div class="opt"><div><strong>Keys</strong><div class="keys">${[
     ['Space', 'play or pause'],
     ['← →', 'change song'],
     ['↑ ↓', 'volume'],
     ['F', 'favorite'],
     ['N', 'now playing'],
     ['Q', 'up next'],
     ['/', 'search'],
     ['E', 'sound'],
     ['T', 'dark or light'],
     ['R', 'look for new songs'],
   ]
     .map(([k, l]) => `<span><kbd>${k}</kbd>${l}</span>`)
     .join('')}</div></div></div><div class="acts"><button class="btn go" data-close>Done</button></div>`);
  $('cM').onclick = () => {
    shut();
    choose();
  };
  qa('[data-th]').forEach(
    b =>
      (b.onclick = () => {
        setTheme(b.dataset.th);
        settingsBox();
      }),
  );
}
function setTheme(t) {
  document.documentElement.dataset.theme = S.data.settings.theme = t;
  save();
  sprite.clear();
  render();
  Map2.wake();
  requestAnimationFrame(paintWave);
}
const unmenu = () => {
  qa('.menu').forEach(m => m.remove());
  qa('[aria-expanded=true]').forEach(b => b.removeAttribute('aria-expanded'));
};
function menu(at, items, head) {
  unmenu();
  const m = document.createElement('div');
  m.className = 'menu';
  if (head) m.insertAdjacentHTML('beforeend', head);
  let two = null;
  for (const i of items) {
    if (!i) {
      m.append(document.createElement('hr'));
      two = null;
      continue;
    }
    const [icn, l, fn, c] = i,
      b = document.createElement(typeof fn === 'string' ? 'a' : 'button');
    b.innerHTML = ic(icn) + esc(l);
    if (c) b.className = c;
    if (typeof fn === 'string') {
      b.href = fn;
      b.target = '_blank';
      b.rel = 'noopener noreferrer';
      b.onclick = () => setTimeout(unmenu);
    } else
      b.onclick = () => {
        unmenu();
        fn();
      };
    if (i[4]) {
      if (!two) {
        two = document.createElement('div');
        two.className = 'two1';
        m.append(two);
      }
      two.append(b);
    } else {
      two = null;
      m.append(b);
    }
  }
  document.body.append(m);
  watchArt(m);
  let r;
  if (at.getBoundingClientRect) {
    at.setAttribute('aria-expanded', true);
    r = at.getBoundingClientRect();
  } else r = { right: at.x + m.offsetWidth, bottom: at.y };
  m.style.left = clamp(r.right - m.offsetWidth, 8, innerWidth - m.offsetWidth - 8) + 'px';
  m.style.top = clamp(r.bottom + 4, 8, Math.max(8, innerHeight - m.offsetHeight - 8)) + 'px';
  m.querySelector('button,a')?.focus({ preventScroll: true });
  m.onkeydown = e => {
    const l = [...m.querySelectorAll('button,a')],
      i = l.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus();
    }
  };
}
function songMenu(id, at) {
  const t = S.map.get(id);
  if (!t) return;
  const f = S.data.favorites.includes(id),
    v = S.view,
    ar = Lib.of(t),
    al = S.data.trackInfo[id]?.al,
    g = Brain.genre(t),
    open = (k, x) => {
      if (!Full.el.classList.contains('hidden')) Full.shut();
      go({ t: k, v: x });
    },
    saved = PHONE && LIB.files[id]?.i;
  menu(
    at,
    [
      ['play', 'Play', () => playRow(id)],
      [
        'next',
        'Play next',
        () => {
          if (!S.cur) return playRow(id);
          S.queue.splice(S.qi + 1, 0, id);
          renderQueue();
          toast('Plays next');
        },
      ],
      ['like', 'More like this', () => like(id)],
      ['plus', 'Add to playlist', () => addTo(id)],
      null,
      ...(ar.length
        ? [
            [
              'user',
              ar.length > 1 ? 'Artists' : 'Artist',
              () =>
                ar.length > 1
                  ? menu(
                      at,
                      ar.map(a => ['user', a.n, () => open('artist', a.v)]),
                    )
                  : open('artist', ar[0].v),
              '',
              1,
            ],
          ]
        : []),
      ...(al ? [['disc', 'Album', () => open('album', norm(al)), '', 1]] : []),
      ['folder', 'Folder', () => (t.folder === '/' ? open('folders') : open('folder', t.folder)), '', 1],
      ...(g ? [['tag', 'Genre', () => open('genre', g), '', 1]] : []),
      null,
      ['info', 'Song info', () => infoBox(id)],
      ['chart', 'Set mood and genre', () => tagBox(id)],
      ['edit', 'Rename song', () => editBox(id)],
      ...(!PHONE && id === S.cur ? [['globe', 'Find similar online', () => ACT['find-online']()]] : []),
      ...(saved
        ? [
            isHere(id)
              ? ['cloud', 'Remove from this iPhone', () => forget([id]).then(() => toast('Removed here. It stays in Google Drive.'))]
              : [
                  'file',
                  'Save on this iPhone',
                  () => {
                    toast('Saving ' + t.title);
                    Dl.one(id).then(
                      () => {
                        paintRow(id);
                        toast(t.title + ' is saved');
                      },
                      e => toast('Could not save it: ' + e.message, 'err'),
                    );
                  },
                ],
          ]
        : []),
      ...(v.t === 'playlist'
        ? [
            [
              'x',
              'Remove from this playlist',
              () => {
                const p = S.data.playlists.find(p => p.id === v.v);
                p.trackIds = p.trackIds.filter(i => i !== id);
                save();
                render();
              },
            ],
          ]
        : []),
      null,
      ['trash', 'Move to Trash', () => trash([id]), 'bad'],
    ],
    `<header>${artHtml(t)}<div class="nw"><div class="tt">${esc(t.title)}</div><div class="ts">${esc(t.artist || flabel(t.folder))}</div><div class="ts">${[t.dur ? fmt(t.dur) : '', (t.name.match(/\.([^.]+)$/) || ['', ''])[1]].filter(Boolean).join(', ')}</div></div><button class="ib fav${f ? ' on' : ''}" data-fav="${esc(id)}" aria-label="Favorite" aria-pressed="${f}">${ic('heart')}</button></header>`,
  );
}
function like(id) {
  const m = mix('like:' + id);
  S.src = 'mix:like:' + id;
  if (S.cur === id) {
    S.queue = [...m.ids];
    S.base = [...S.queue];
    S.qi = 0;
    preId = null;
    renderQueue();
    if (PHONE) ahead();
    if (!Full.el.classList.contains('hidden')) Full.fill();
    toast('Up next: songs like this one');
  } else play(m.ids, id, true);
}
function fav(id) {
  if (!id) return;
  const f = S.data.favorites,
    i = f.indexOf(id);
  i >= 0 ? f.splice(i, 1) : f.unshift(id);
  save();
  Brain.favs = new Set(f);
  Brain.touch();
  qa(`.row[data-id="${CSS.escape(id)}"] .fav`).forEach(b => {
    b.classList.toggle('on', i < 0);
    b.setAttribute('aria-pressed', i < 0);
  });
  renderSide();
  renderNow();
  if (S.view.t === 'fav') render();
}
function playRow(id, ul) {
  const k = ul?.dataset.mix;
  if (k) {
    S.src = 'mix:' + k;
    return play(mix(k).ids, id, true);
  }
  S.src = srcName();
  if (S.view.t === 'dup')
    play(
      dupGroups()
        .flat()
        .map(t => t.id),
      id,
      true,
    );
  else play(ids_(), id, S.view.t === 'mix');
}

// ============================================================ EVENTS
const cur1 = () => S.shown[+ACT.b.closest('.dr').dataset.i];
const ACT = {
  toggle,
  next: () => next('user'),
  prev,
  shuffle: () => setShuffle(!S.shuffle),
  repeat: () => {
    S.repeat = { none: 'all', all: 'one', one: 'none' }[S.repeat];
    S.data.settings.repeat = S.repeat;
    save();
    renderBtns();
    toast({ none: 'Repeat off', all: 'Repeating the list', one: 'Repeating this song' }[S.repeat]);
  },
  mute: () => {
    S.muted = !S.muted;
    setVol(S.vol, true);
  },
  sound: () => {
    wire();
    if (S.view.t === 'eq' && Full.el.classList.contains('hidden')) return SLIM ? null : go(S.eqBack || { t: 'home' });
    S.eqBack = S.view.t === 'eq' ? S.eqBack : S.view;
    go({ t: 'eq' });
  },
  settings: settingsBox,
  queue: () => {
    const h = $('queue').classList.toggle('hidden');
    $('bQ').classList.toggle('on', !h);
    $('queue').style.zIndex = Full.el.classList.contains('hidden') ? '' : SLIM ? 98 : 95;
    renderQueue();
  },
  full: () => (Full.el.classList.contains('hidden') ? Full.open() : Full.close()),
  rescan: () => {
    shut();
    PHONE ? syncDrive('you') : rescan();
  },
  hear: () => {
    shut();
    Ear.all();
  },
  import: async () => {
    if (PHONE) return pickP();
    if (!window.showOpenFilePicker) return;
    try {
      const h = await showOpenFilePicker({
        multiple: true,
        types: [{ description: 'Songs', accept: { 'audio/*': EXT.map(e => '.' + e) } }],
      });
      importFiles(await Promise.all(h.map(x => x.getFile())));
    } catch (e) {
      if (e.name !== 'AbortError') toast(e.message, 'err');
    }
  },
  'new-pl': () => newPl(),
  'fav-now': () => fav(S.cur),
  'add-now': () => S.cur && addTo(S.cur),
  fav: b => fav(b.closest('.row').dataset.id),
  menu: b => songMenu(b.closest('.row').dataset.id, b),
  'play-all': () => {
    S.src = srcName();
    if (S.shuffle && S.view.t !== 'mix') setShuffle(false);
    if (S.view.t === 'mix') playMix(S.view.v);
    else play(ids_(), null, true);
  },
  'shuffle-all': () => {
    S.src = srcName();
    S.shuffle = true;
    S.data.settings.shuffle = true;
    save();
    renderBtns();
    play(ids_());
  },
  'clear-recent': () => {
    S.data.recent = [];
    S.data.recentAt = Date.now();
    save();
    render();
  },
  'ren-pl': () => {
    const p = S.data.playlists.find(p => p.id === S.view.v);
    ask('Rename playlist', p.name, 'Playlist name', 'Rename', n => {
      p.name = n;
      save();
      render();
    });
  },
  'del-pl': () => {
    const p = S.data.playlists.find(p => p.id === S.view.v);
    sure('Delete this playlist?', `“${p.name}” will be removed. The songs stay in your library.`, 'Delete playlist', () => {
      S.data.playlists = S.data.playlists.filter(x => x !== p);
      save();
      go({ t: 'home' });
    });
  },
  'mix-again': () => {
    S.seed++;
    for (const k of [...S.mixes.keys()]) if (!k.startsWith('claude')) S.mixes.delete(k);
    const y = $('view').scrollTop;
    render();
    $('view').scrollTop = y;
  },
  'mix-save': () => newPl(mix(S.view.v).ids, mix(S.view.v).n),
  'mood-off': () => {
    clearMood();
    render();
  },
  'sel-all': () => {
    const a = ids_();
    if (S.sel.size >= a.length) S.sel.clear();
    else a.forEach(i => S.sel.add(i));
    qa('.ck').forEach(c => (c.checked = S.sel.has(c.closest('.row').dataset.id)));
    paintSel();
  },
  'sel-trash': () => {
    const a = [...S.sel].filter(i => S.map.has(i));
    if (a.length)
      sure(`Move ${pl(a.length, 'song')} to Trash?`, 'You can restore them from Trash until you empty it.', 'Move to Trash', () =>
        trash(a),
      );
  },
  'dup-sel': () => {
    S.sel.clear();
    dupGroups().forEach(g => g.slice(1).forEach(t => S.sel.add(t.id)));
    dups();
  },
  'restore-all': () => restore(S.data.trash.map(x => x.n)),
  'empty-trash': () =>
    sure(
      `Delete ${pl(S.data.trash.length, 'song')} for good?`,
      PHONE
        ? 'They go to the bin of Google Drive, where you can still get them back for 30 days.'
        : 'The files will be erased from your music folder. This cannot be undone here.',
      'Delete for good',
      emptyTrash,
    ),
  'clear-hist': () =>
    sure(
      'Erase your listening history?',
      'Aura Player forgets every play and skip, and starts learning again from zero.',
      'Erase history',
      () => {
        S.hist.clearedAt = S.hist.startedAt = Date.now();
        S.hist.events = [];
        Brain.events = S.hist.events;
        Brain.touch();
        S.mixes.clear();
        saveHist();
        render();
      },
    ),
  'srv-check': () => {
    S.srv = null;
    S.disc.simId = S.disc.tasteK = null;
    render();
  },
  'play-now': () => playMix('now'),
  voice: () => voice(),
  'said-fix': () => {
    S.said = { text: S.said.text, fix: true };
    $('said').innerHTML = saidLine();
  },
  'forget-words': () => {
    S.data.ai.words = {};
    save();
    settingsBox();
  },
  'ask-claude': askClaude,
  'dj-claude': djClaude,
  'tag-now': () => S.cur && tagBox(S.cur),
  'more-like': () => like(S.cur),
  'find-online': () => {
    Full.close();
    S.disc.tab = 'similar';
    go({ t: 'discover' });
  },
  wish: b => {
    const x = cur1();
    S.data.wishlist.unshift({
      title: x.title,
      artist: x.artist,
      album: x.album,
      art: x.art,
      preview: x.preview,
      url: x.url,
      at: Date.now(),
    });
    save();
    b.disabled = true;
    b.textContent = 'In wishlist';
    const t = document.querySelector('[data-dtab=wish]');
    if (t) t.textContent = 'Wishlist ' + S.data.wishlist.length;
  },
  unwish: () => {
    const x = cur1();
    S.data.wishlist = S.data.wishlist.filter(y => y !== x);
    save();
    discover();
  },
  get: b => {
    const x = cur1(),
      q = encodeURIComponent(x.title + ' ' + x.artist);
    menu(b, [
      ...(/^https:\/\//.test(x.url || '') ? [['note', /apple/.test(x.url) ? 'Apple Music and iTunes' : 'Deezer', x.url]] : []),
      ['note', 'JioSaavn', 'https://www.jiosaavn.com/search/song/' + q],
      ['note', 'Spotify', 'https://open.spotify.com/search/' + q],
      ['play', 'YouTube Music', 'https://music.youtube.com/search?q=' + q],
      ['play', 'YouTube', 'https://www.youtube.com/results?search_query=' + q],
      ['note', 'Amazon Music', 'https://music.amazon.in/search/' + q],
    ]);
  },
  preview: b => {
    const x = cur1(),
      on = pv.src === x.preview && !pv.paused;
    pvIcons();
    if (on) return pv.pause();
    au.pause();
    pv.volume = Math.min(1, S.vol);
    pv.src = x.preview;
    const go = () => pv.play().then(() => b.querySelector('use').setAttribute('href', '#i-pause'));
    go().catch(async e => {
      if (e.name === 'AbortError') return; // preview links expire, so look the song up once more
      try {
        const r = S.srv && (await api('/api/search?q=' + encodeURIComponent(x.title + ' ' + x.artist))),
          y = r && r.items.find(y => y.preview && norm(y.title) === norm(x.title));
        if (!y) throw 0;
        x.preview = y.preview;
        pv.src = y.preview;
        await go();
      } catch {
        toast('Preview not available', 'err');
      }
    });
  },
};
Object.assign(ACT, ACTL);
const pvIcons = () => qa('.dr .art use').forEach(u => u.setAttribute('href', '#i-play'));
pv.addEventListener('ended', pvIcons);
pv.addEventListener('pause', pvIcons);
function pickMood(k) {
  S.said = null;
  if (moodOn() && S.data.ai.mood === k && S.src === 'mix:mood:' + k) {
    clearMood();
    return render();
  }
  setMood(k);
  S.spotAt = S.data.ai.moodAt;
  playMix('mood:' + k);
  $('said').innerHTML = '';
  paintSpot();
  homeLists();
}
document.addEventListener('click', e => {
  if (e.detail && $('ov').classList.contains('hidden')) {
    const f = document.activeElement;
    if (f?.matches('button,input[type=checkbox]') && !f.closest('.menu')) f.blur();
  } // after a mouse click, Space must still mean play or pause
  if (!e.target.closest('.menu,[data-act=menu],[data-act=get]')) unmenu();
  const q = s => e.target.closest(s);
  let b;
  if (q('[data-close]') || e.target === $('ov')) return shut();
  if ((b = q('[data-act]'))) {
    ACT.b = b;
    return ACT[b.dataset.act]?.(b, e);
  }
  if ((b = q('[data-mix-play]'))) {
    const k = b.dataset.mixPlay;
    if (k !== 'now' && !k.startsWith('mood:') && !k.startsWith('spot:')) S.said = null;
    playMix(k);
    S.spotAt = S.data.ai.moodAt;
    if (S.view.t === 'home') {
      S.said = null;
      $('said').innerHTML = '';
      paintSpot();
      if (k.startsWith('mood:')) homeLists();
    }
    return;
  }
  if ((b = q('[data-go]'))) return go({ t: b.dataset.go, ...(b.dataset.v ? { v: b.dataset.v } : {}) }, b.querySelector('canvas.cov'));
  if ((b = q('[data-mood-set]'))) return pickMood(b.dataset.moodSet);
  if ((b = q('[data-teach]'))) {
    const t = S.said.text;
    S.data.ai.words[phraseKey(t)] = b.dataset.teach;
    save();
    feel(t);
    return toast('Aura Player will remember that');
  }
  if ((b = q('[data-lang]'))) return voice(b.dataset.lang);
  if (PHONE && clickP(q)) return;
  if ((b = q('[data-dtab]'))) {
    S.disc.tab = b.dataset.dtab;
    return discover();
  }
  if ((b = q('[data-restore]'))) return restore([b.dataset.restore]);
  if ((b = q('[data-fav]'))) {
    fav(b.dataset.fav);
    const on = S.data.favorites.includes(b.dataset.fav);
    b.classList.toggle('on', on);
    return b.setAttribute('aria-pressed', on);
  }
  if ((b = q('[data-rate]'))) return setRate(+b.dataset.rate);
  if ((b = q('[data-sleep]'))) return setSleep(b.dataset.sleep);
  if ((b = q('[data-qx]'))) {
    S.queue.splice(+b.dataset.qx, 1);
    return renderQueue();
  }
  if ((b = q('[data-q]'))) return jump(+b.dataset.q);
  if ((b = q('.ck'))) {
    const id = b.closest('.row').dataset.id;
    b.checked ? S.sel.add(id) : S.sel.delete(id);
    return paintSel();
  }
  if ((b = q('.row'))) {
    if (SLIM) $('q').blur(); // the keyboard goes away, so you see the player
    return b.dataset.id === S.cur ? toggle() : playRow(b.dataset.id, b.parentElement);
  }
});
document.addEventListener('contextmenu', e => {
  const r = e.target.closest('.row');
  if (r) {
    e.preventDefault();
    songMenu(r.dataset.id, { x: e.clientX, y: e.clientY });
  }
});
document.addEventListener('submit', e => {
  if (e.target.id === 'ask') {
    e.preventDefault();
    const v = $('askI').value.trim();
    if (v) {
      feel(v);
      $('askI')?.blur();
    }
  } else if (e.target.id === 'dfind') {
    e.preventDefault();
    const v = $('dq').value.trim();
    if (!v) return;
    S.disc.q = v;
    $('dres').innerHTML = '<p class="sub">Looking online</p>';
    api('/api/search?q=' + encodeURIComponent(v))
      .then(r => {
        S.disc.found = r.items;
        results($('dres'), r.items);
      })
      .catch(fail);
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.classList.contains('sk')) {
    t.dataset.k = 1;
    paintSeek();
  } else if (t.id === 'vol') setVol(t.value / 100);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.classList.contains('sk')) {
    delete t.dataset.k;
    if (S.cue) {
      S.cue.p = (t.value / 1000) * S.cue.d;
      paintSeek();
    } else if (au.duration) seekTo((t.value / 1000) * au.duration);
  } else if (t.id === 'sort') {
    S.sort = t.value;
    render();
  } else if (t.id === 'csort') {
    S.csort = t.value;
    render();
  } else if (t.id === 'autoC') {
    S.data.ai.autoplay = t.checked;
    save();
  }
});
document.addEventListener('pointermove', e => {
  const w = e.target.closest?.('.pb .wr'),
    t = e.target.closest?.('[data-tip]');
  for (const x of qa('.wr'))
    if (x !== w && x.hov >= 0) {
      x.hov = -1;
      paintWave();
    }
  if (w && !PHONE && durNow()) {
    const r = w.getBoundingClientRect();
    w.hov = barP(clamp(e.clientX - r.left, 0, r.width), roomOf(w));
    tip(fmt(w.hov * durNow()), e.clientX - 30, r.top);
    paintWave();
  } else if (t) tip(t.dataset.tip, e.clientX, e.clientY);
  else if (!e.target.closest?.('.hit')) tip('');
});
$('q').addEventListener('input', () => {
  clearTimeout(qT);
  qT = setTimeout(() => {
    S.q = $('q').value.trim();
    $('qx').classList.toggle('hidden', !S.q);
    render();
    $('view').scrollTop = 0;
  }, 130);
});
$('qx').onclick = () => {
  $('q').value = S.q = '';
  $('qx').classList.add('hidden');
  render();
  $('q').focus();
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (rec) return voice();
    if (qa('.menu').length) unmenu();
    else if (!$('ov').classList.contains('hidden')) shut();
    else if (!$('queue').classList.contains('hidden')) ACT.queue();
    else if (!Full.el.classList.contains('hidden')) Full.close();
    else e.target.blur?.();
    return;
  }
  if (e.key === 'Tab' && !$('ov').classList.contains('hidden')) {
    const l = [...$('md').querySelectorAll('button,input,select,a')].filter(x => !x.disabled && x.offsetParent),
      a = document.activeElement;
    if (e.shiftKey ? a === l[0] : a === l.at(-1)) {
      e.preventDefault();
      (e.shiftKey ? l.at(-1) : l[0]).focus();
    }
    return;
  }
  if (
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    $('app').classList.contains('hidden') ||
    !$('ov').classList.contains('hidden') ||
    (e.target.matches('input:not([type=checkbox]),select,textarea') && !e.target.classList.contains('sk') && e.target.id !== 'vol')
  )
    return;
  if ((e.key === ' ' || e.key === 'Enter') && e.target.matches('button,a,input[type=checkbox]')) return;
  if (e.target.matches('input[type=range]') && /^Arrow/.test(e.key)) return;
  const k = {
    ' ': toggle,
    ArrowRight: () => next('user'),
    ArrowLeft: prev,
    ArrowUp: () => setVol(S.vol + 0.05),
    ArrowDown: () => setVol(S.vol - 0.05),
    f: () => fav(S.cur),
    s: ACT.shuffle,
    l: ACT.repeat,
    r: () => rescan(),
    t: () => setTheme(dark() ? 'light' : 'dark'),
    m: ACT.mute,
    e: ACT.sound,
    q: ACT.queue,
    n: ACT.full,
    '/': () => {
      if (SLIM && S.view.t !== 'find') go({ t: 'find' });
      $('q').focus();
    },
  }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (k) {
    e.preventDefault();
    k();
  }
});
let dg = 0;
const hasF = e => [...(e.dataTransfer?.types || [])].includes('Files'),
  undrop = () => {
    dg = 0;
    $('drop').classList.add('hidden');
  };
addEventListener('dragenter', e => {
  if (hasF(e) && S.root) {
    dg++;
    $('drop').classList.remove('hidden');
  }
});
addEventListener('dragleave', () => {
  if (--dg <= 0) undrop();
});
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  e.preventDefault();
  undrop();
  if (hasF(e) && S.root) importFiles(e.dataTransfer.files);
});
addEventListener('pagehide', () => {
  tickListen();
  checkpoint();
  if (!au.paused && !S.cue && S.cur) {
    bookmark(false);
    saveT = saveT || 1;
  }
  if (saveT) saveNow();
  if (histT) saveHistNow();
  if (earT) saveEarNow();
});
addEventListener('resize', () => paintWave());
if (navigator.mediaSession && !PHONE)
  for (const [a, f] of [
    ['play', () => au.paused && toggle()],
    ['pause', () => au.pause()],
    ['previoustrack', prev],
    ['nexttrack', () => next('user')],
    [
      'seekto',
      d => {
        if (d.seekTime != null) au.currentTime = d.seekTime;
      },
    ],
  ])
    try {
      navigator.mediaSession.setActionHandler(a, f);
    } catch {}

// ============================================================ START
// The Mac player needs one folder: "Music" in Google Drive. Songs and player data are both in it.
const MUSIC = 'folderHandle'; // under this name the browser remembers the folder
const isOpen = () => !$('app').classList.contains('hidden');
async function choose() {
  const h = await pickDir({ id: 'aura-music', startIn: 'music' });
  if (!h) return;
  if (!isOpen()) return (await findData(h)) && useMusic(h);
  await dbSet(MUSIC, h).catch(() => {});
  stop();
  if (Ear.run) Ear.run.stop = true;
  Ear.run = null;
  await saveNow();
  S.queue = [];
  S.qi = -1;
  S.root = h;
  S.rootName = h.name;
  return rescan();
}
// Finds the player data in the folder, and says so when it is not there or cannot be read. With "make", an empty folder is fine too.
async function findData(h, make) {
  let bad = null;
  loading('Getting your player data', h.name);
  try {
    S.dir = await ownDir(h, make);
  } catch (e) {
    console.warn('Player data', e);
    bad = e;
  } finally {
    loaded();
  }
  if (S.dir) return true;
  modal(
    bad
      ? `<h2>Your player data could not be read</h2><p>Check that Google Drive is open on this computer and that you have internet. Then try again. Nothing was changed.</p><div class="acts"><button class="btn" id="againF">Choose another folder</button><button class="btn go" id="anyF">Try again</button></div>`
      : `<h2>No player data in “${esc(h.name)}”</h2><p>Choose the folder <b>Music</b> in your Google Drive. Your history, statistics and playlists are inside it, in “${SHARE}”.</p><div class="acts"><button class="btn" id="anyF">Start new in “${esc(h.name)}”</button><button class="btn go" id="againF">Choose again</button></div>`,
  );
  $('againF').onclick = () => {
    shut();
    choose();
  };
  $('anyF').onclick = async () => {
    shut();
    if (await findData(h, !bad)) useMusic(h);
  };
  return false;
}
async function useMusic(h) {
  await dbSet(MUSIC, h).catch(() => {});
  return ready(h);
}
async function ready(h) {
  if (!S.dir && !(await findData(h, true))) return;
  S.root = h;
  S.rootName = h.name;
  const c = $('setMusic');
  c.classList.add('done');
  c.disabled = true;
  c.querySelector('span').textContent = h.name;
  c.querySelector('em').textContent = 'Ready';
  await start();
}
function settings() {
  const s = S.data.settings;
  document.documentElement.dataset.theme = s.theme === 'light' ? 'light' : 'dark';
  S.vol = typeof s.volume === 'number' ? clamp(s.volume) : 0.8;
  S.shuffle = !!s.shuffle;
  S.repeat = ['all', 'one'].includes(s.repeat) ? s.repeat : 'none';
  S.rate = RATES.includes(s.playbackRate) ? s.playbackRate : 1;
  setVol(S.vol, true);
  renderBtns();
}
let welF = null; // the lights behind the start page
async function start() {
  loading('Opening your library', S.rootName);
  try {
    await loadData();
    settings();
    await rescan(true);
    cue();
    vt(() => {
      $('wel').classList.add('hidden');
      welF?.g?.getExtension('WEBGL_lose_context')?.loseContext();
      welF = null;
      $('app').classList.remove('hidden');
      render();
      renderNow();
    });
    navigator.storage?.persist?.();
    if (!PHONE) {
      Ear.start().then(() => {
        paintJob();
        Ear.fresh();
      });
      setTimeout(shareMac, 1200);
    }
    setTimeout(() => Tags.run(), PHONE ? 9000 : 5000);
  } catch (e) {
    console.error(e);
    toast('Could not open your library: ' + e.message, 'err');
  } finally {
    loaded();
  }
}
// Aura Player opens without internet, and looks for a new version of itself
function keepOffline() {
  if (!('serviceWorker' in navigator) || !isSecureContext) return;
  navigator.serviceWorker
    .register('sw.js', { updateViaCache: 'none' })
    .then(r => {
      let at = 0;
      const look = () => {
        at = Date.now();
        r?.update().catch(() => {});
      };
      setTimeout(look, 3000);
      setInterval(look, 36e5);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && navigator.onLine && Date.now() - at > 6e5) look();
      });
    })
    .catch(e => console.warn('Offline helper', e));
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data !== 'new') return;
    if (!PHONE && isOpen() && au.paused && performance.now() < 6e4) return location.reload(); // just opened and nothing plays: a computer goes on with the new version by itself
    toast('A new version of Aura Player is ready', '', ['Open it', () => location.reload()]);
  });
}
// The window became narrow or wide: the computer player changes its layout right away
function relayout() {
  SLIM = PHONE || NARROW.matches;
  const bar = document.querySelector('.np');
  if (SLIM) bar.dataset.act = 'full';
  else delete bar.dataset.act;
  if (!SLIM && PV[S.view.t]) S.view = { t: 'all' }; // these pages only belong to the tabs
  if (!isOpen()) return;
  unmenu();
  render();
  renderNow();
}
async function startMac() {
  keepOffline();
  relayout();
  NARROW.addEventListener('change', relayout);
  const c = $('setMusic'),
    h = await dbGet(MUSIC).catch(() => null),
    mode = { mode: 'readwrite' };
  const may = async ask => {
    if (!h?.queryPermission) return false;
    try {
      return (await h.queryPermission(mode)) === 'granted' || (!!ask && (await h.requestPermission(mode)) === 'granted');
    } catch {
      return false;
    }
  };
  let asked = false;
  $('setOther').onclick = () => choose();
  c.onclick = async () => {
    if (!h || asked) return choose();
    asked = true;
    if (await may(true)) return ready(h);
    c.querySelector('em').textContent = 'Choose';
  };
  if (await may()) return ready(h);
  if (h) {
    c.querySelector('em').textContent = 'Open';
    c.querySelector('span').textContent = `Continue with ${h.name}`;
    $('setOther').classList.remove('hidden');
  }
}
function startLights() {
  welF = new Field($('welF'), 0.45);
  welF.gain = 1.7;
  welF.fold = 0.32;
  welF.mask = [1e-5, 1e-5, 1e-5, 0.3];
  welF.b = [
    ['happy', 0.86, 0.9, 0.36],
    ['party', 0.98, 0.55, 0.34],
    ['energy', 0.72, 0.42, 0.26],
    ['love', 0.5, 0.72, 0.36],
    ['chill', 0.06, 0.72, 0.36],
    ['sad', 0.14, 0.25, 0.3],
    ['devotional', 0.3, 1, 0.32],
  ].map(([k, x, y, r]) => ({ x, y, r, w: 0.8, c: tone(MOODS[k].h, -0.05, 0.95) }));
  const loop = ts => {
    if (!welF) return;
    if (!document.hidden) welF.draw(ts, 0);
    setTimeout(() => requestAnimationFrame(loop), calm.matches ? 1e6 : 28);
  };
  requestAnimationFrame(loop);
}
setInterval(() => {
  if (S.data.ai.mood && !moodOn()) {
    clearMood();
    if (S.view.t === 'home') render();
  } else paintMood();
}, 60000);
setHue(hourHue(new Date().getHours()), true);
requestAnimationFrame(() => document.documentElement.classList.remove('drag'));
startLights();
PHONE ? bootP() : startMac();
