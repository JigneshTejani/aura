'use strict';
// ============================================================ COLOUR AND LIGHT
// One idea drives the look: the room takes the colour of the mood. --h is that hue.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const lab = (L, C, h) => [L, C * Math.cos((h * Math.PI) / 180), C * Math.sin((h * Math.PI) / 180)];
const dark = () => document.documentElement.dataset.theme !== 'light';
let hueNow = 285,
  hueSet = 285;
function setHue(h, quick) {
  const cur = hueSet;
  let d = ((((h - cur) % 360) + 540) % 360) - 180;
  hueSet = cur + d;
  document.documentElement.classList.toggle('drag', !!quick);
  document.documentElement.style.setProperty('--h', hueSet.toFixed(1));
  hueNow = ((hueSet % 360) + 360) % 360;
}
const hourHue = h => (h < 5 ? 282 : h < 9 ? 55 : h < 12 ? 95 : h < 17 ? 70 : h < 20 ? 25 : h < 22 ? 345 : 290);
function hueAt(x, y) {
  let a = 0,
    b = 0;
  for (const k of MK) {
    const m = MOODS[k],
      w = Math.exp(-((x - m.x) ** 2 + ((y - m.y) * 0.8) ** 2) / 0.022);
    a += w * Math.cos((m.h * Math.PI) / 180);
    b += w * Math.sin((m.h * Math.PI) / 180);
  }
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
}

const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
const FS = `#version 300 es
precision highp float;uniform vec2 R;uniform float t,lv,gain,fold;uniform int n;uniform vec4 B[12];uniform vec3 K[12];uniform vec4 M;out vec4 o;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
vec3 rgb(vec3 c){float l=c.x+.3963377774*c.y+.2158037573*c.z,m=c.x-.1055613458*c.y-.0638541728*c.z,s=c.x-.0894841775*c.y-1.291485548*c.z;l=l*l*l;m=m*m*m;s=s*s*s;
 vec3 r=clamp(vec3(4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s),0.,1.);return mix(12.92*r,1.055*pow(r,vec3(1./2.4))-.055,step(.0031308,r));}
void main(){vec2 u=gl_FragCoord.xy/R;float as=R.x/R.y;vec2 p=vec2(u.x*as,u.y);
 vec2 q=vec2(fb(p*1.3+t*.05),fb(p*1.3+vec2(5.2,1.3)-t*.04));vec2 w=p+(q-.45)*(.46+lv*.22);
 vec3 c=vec3(0);float s=1e-4;for(int i=0;i<n;i++){vec2 d=w-vec2(B[i].x*as,B[i].y);float g=B[i].w*exp(-dot(d,d)/(B[i].z*B[i].z*(1.+lv*.5)));c+=K[i]*g;s+=g;}
 c/=s;float f=fb(w*2.1+q*2.4+t*.03)-.44;c.x+=f*fold*(1.+lv);c.yz*=1.+f*.5;float a=1.-exp(-s*gain);
 float k=smoothstep(0.,M.x,u.x)*smoothstep(0.,M.y,1.-u.x)*smoothstep(0.,M.z,1.-u.y)*smoothstep(0.,M.w,u.y);a*=k;
 float g=(h(gl_FragCoord.xy+fract(t)*61.)-.5)*.014;vec3 z=rgb(c)+g;a=clamp(a+g*.5,0.,1.);o=vec4(z*a,a);}`;
class Field {
  // soft light painted on the GPU. If there is no GPU the page still works, just without it.
  constructor(cv, scale = 0.5) {
    this.cv = cv;
    this.scale = scale;
    this.b = [];
    this.mask = [1e-5, 1e-5, 1e-5, 1e-5];
    this.gain = 1.5;
    this.fold = 0.3;
    this.t0 = Math.random() * 200;
    const g = (this.g = cv.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' }));
    if (!g) return;
    const sh = (k, s) => {
        const x = g.createShader(k);
        g.shaderSource(x, s);
        g.compileShader(x);
        return x;
      },
      P = (this.P = g.createProgram());
    g.attachShader(P, sh(g.VERTEX_SHADER, VS));
    g.attachShader(P, sh(g.FRAGMENT_SHADER, FS));
    g.linkProgram(P);
    if (!g.getProgramParameter(P, g.LINK_STATUS)) {
      console.warn(g.getProgramInfoLog(P));
      this.g = null;
      return;
    }
    g.useProgram(P);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const a = g.getAttribLocation(P, 'p');
    g.enableVertexAttribArray(a);
    g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    this.u = {};
    for (const k of ['R', 't', 'lv', 'gain', 'fold', 'n', 'B', 'K', 'M']) this.u[k] = g.getUniformLocation(P, k);
  }
  draw(ts, lv = 0) {
    const g = this.g;
    if (!g || g.isContextLost()) return;
    const c = this.cv,
      w = Math.max(2, Math.round(c.clientWidth * this.scale)),
      h = Math.max(2, Math.round(c.clientHeight * this.scale));
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    g.viewport(0, 0, w, h);
    const n = Math.min(12, this.b.length),
      B = new Float32Array(48),
      K = new Float32Array(36);
    for (let i = 0; i < n; i++) {
      const b = this.b[i];
      B.set([b.x, b.y, b.r, b.w], i * 4);
      K.set(b.c, i * 3);
    }
    g.uniform2f(this.u.R, w, h);
    g.uniform1f(this.u.t, this.t0 + (calm.matches ? 0 : ts / 1000));
    g.uniform1f(this.u.lv, lv);
    g.uniform1f(this.u.gain, this.gain);
    g.uniform1f(this.u.fold, this.fold);
    g.uniform1i(this.u.n, n);
    g.uniform4fv(this.u.B, B);
    g.uniform3fv(this.u.K, K);
    g.uniform4fv(this.u.M, this.mask);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
// yellow turns to mud when it is dark, so warm hues get more light
const lift1 = h => {
  let d = Math.abs((((h % 360) + 360) % 360) - 88);
  d = Math.min(d, 360 - d);
  return Math.exp(-(d * d) / 2600);
};
const tone = (h, l = 0, c = 1) =>
  dark() ? lab(0.62 + 0.17 * lift1(h) + l, (0.175 - 0.02 * lift1(h)) * c, h) : lab(0.86 + 0.05 * lift1(h) + l * 0.4, 0.1 * c, h);

// ============================================================ THE MOOD MAP
const sprite = new Map();
function glow(h, px, sure) {
  const k = [h, px, sure, dark()].join();
  let s = sprite.get(k);
  if (s) return s;
  s = document.createElement('canvas');
  s.width = s.height = px;
  const x = s.getContext('2d'),
    r = px / 2,
    g = x.createRadialGradient(r, r, 0, r, r, r),
    d = dark();
  if (sure) {
    g.addColorStop(0, d ? `oklch(.97 .04 ${h})` : `oklch(.42 .17 ${h})`);
    g.addColorStop(0.13, d ? `oklch(.92 .09 ${h})` : `oklch(.48 .17 ${h})`);
    g.addColorStop(0.21, d ? `oklch(.82 .15 ${h} / .42)` : `oklch(.6 .16 ${h} / .3)`);
    g.addColorStop(1, `oklch(.75 .15 ${h} / 0)`);
  } else {
    g.addColorStop(0, d ? 'oklch(.86 .02 ' + h + ' / .5)' : 'oklch(.45 .04 ' + h + ' / .5)');
    g.addColorStop(0.17, d ? 'oklch(.8 .02 ' + h + ' / .38)' : 'oklch(.45 .04 ' + h + ' / .38)');
    g.addColorStop(0.22, 'oklch(.8 .02 ' + h + ' / 0)');
  }
  x.fillStyle = g;
  x.fillRect(0, 0, px, px);
  if (sprite.size > 200) sprite.clear();
  sprite.set(k, s);
  return s;
}
const Map2 = {
  // named Map2 so it never hides the built-in Map
  root: null,
  dots: [],
  x: 0.5,
  y: 0.5,
  tx: 0.5,
  ty: 0.5,
  near: null,
  raf: 0,
  idle: 0,
  mount(root) {
    this.root = root;
    this.fc = root.querySelector('.field');
    this.dc = root.querySelector('.dots');
    this.orb = root.querySelector('.orb');
    this.labs = [...root.querySelectorAll('.lab')];
    this.f = new Field(this.fc, 0.5);
    this.f.fold = 0.26;
    this.layout();
    this.sync(true);
    const pt = e => {
      const r = this.box();
      return { x: clamp((e.clientX - r.left) / r.width, 0.02, 0.98), y: clamp(1 - (e.clientY - r.top) / r.height, 0.03, 0.97) };
    };
    const ov = root.querySelector('.hit');
    ov.onpointermove = e => {
      if (this.drag) return;
      const p = pt(e),
        n = this.find(p, 16);
      if (n !== this.near) {
        this.near = n;
        ov.style.cursor = n ? 'pointer' : 'crosshair';
        this.wake();
      }
      tip(n ? n.t.title + (n.t.artist ? ', ' + n.t.artist : '') : '', e.clientX, e.clientY);
    };
    ov.onpointerleave = () => {
      this.near = null;
      tip('');
      this.wake();
    };
    ov.onclick = e => {
      const p = pt(e),
        n = this.find(p, 16);
      if (n) return this.onSong(n.t.id);
      this.onSpot(p.x, p.y);
    };
    this.orb.onpointerdown = e => {
      e.preventDefault();
      this.orb.focus({ preventScroll: true });
      this.orb.setPointerCapture(e.pointerId);
      this.drag = { m: false, x: e.clientX, y: e.clientY };
    };
    this.orb.onpointermove = e => {
      const d = this.drag;
      if (!d) return;
      if (!d.m && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
      d.m = true;
      const p = pt(e);
      this.x = this.tx = p.x;
      this.y = this.ty = p.y;
      setHue(hueAt(p.x, p.y), true);
      this.onDrag(p.x, p.y);
      this.wake();
    };
    this.orb.onpointerup = e => {
      const d = this.drag;
      this.drag = null;
      if (!d) return;
      document.documentElement.classList.remove('drag');
      if (d.m) this.onSpot(this.x, this.y, true);
      else this.onOrb();
    };
    this.orb.onpointercancel = () => {
      this.drag = null;
    };
    this.orb.onkeydown = e => {
      const s = 0.04,
        m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key];
      if (m) {
        e.preventDefault();
        e.stopPropagation();
        this.onSpot(clamp(this.tx + m[0], 0.03, 0.97), clamp(this.ty + m[1], 0.04, 0.96), true);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        this.onOrb();
      }
    };
    this.ro?.disconnect();
    this.ro = new ResizeObserver(() => {
      this.layout();
      this.wake();
    });
    this.ro.observe(root);
    this.wake();
  },
  box() {
    return this.root.querySelector('.hit').getBoundingClientRect();
  },
  layout() {
    const r = this.root.getBoundingClientRect(),
      b = this.box();
    if (!r.width) return;
    this.W = r.width;
    this.H = r.height;
    this.m = { l: b.left - r.left, t: b.top - r.top, w: b.width, h: b.height };
    const d = Math.min(2, devicePixelRatio || 1);
    this.d = d;
    this.dc.width = Math.round(r.width * d);
    this.dc.height = Math.round(r.height * d);
    for (const e of this.root.querySelectorAll('.lab')) {
      const m = MOODS[e.dataset.moodSet];
      e.style.left = this.m.l + m.x * this.m.w + 'px';
      e.style.top = this.m.t + (1 - m.y) * this.m.h + 'px';
    }
  },
  px(x, y) {
    return [this.m.l + x * this.m.w, this.m.t + (1 - y) * this.m.h];
  },
  sync(jump) {
    // give every song its place
    const old = new Map(this.dots.map(d => [d.t.id, d])),
      pl = new Map();
    for (const e of Brain.events) if (e.o === 'complete') pl.set(e.id, (pl.get(e.id) || 0) + 1);
    let T = Brain.tracks;
    if (T.length > 4000) {
      const s = Math.ceil(T.length / 4000);
      T = T.filter((_, i) => i % s === 0);
    }
    this.dots = T.map(t => {
      const p = Brain.place(t),
        o = old.get(t.id),
        m = Brain.topMood(t, 0.2);
      t.pos = p;
      return {
        t,
        tx: p.x,
        ty: p.y,
        x: jump || !o ? p.x : o.x,
        y: jump || !o ? p.y : o.y,
        k: p.k,
        h: MOODS[m]?.h ?? 285,
        sure: p.k > 0.32,
        z: 1 + Math.min(0.7, (pl.get(t.id) || 0) * 0.12),
      };
    });
    this.wake();
  },
  move(id) {
    const d = this.dots.find(d => d.t.id === id);
    if (!d) return;
    const p = Brain.place(d.t);
    d.t.pos = p;
    d.tx = p.x;
    d.ty = p.y;
    d.k = p.k;
    d.h = MOODS[Brain.topMood(d.t, 0.2)]?.h ?? 285;
    d.sure = true;
    d.pop = 1;
    this.wake();
  },
  find(p, r) {
    let b = null,
      bs = r * r;
    for (const d of this.dots) {
      const dx = (d.x - p.x) * this.m.w,
        dy = (d.y - p.y) * this.m.h,
        q = dx * dx + dy * dy;
      if (q < bs) {
        bs = q;
        b = d;
      }
    }
    return b;
  },
  go(x, y, jump) {
    this.tx = x;
    this.ty = y;
    if (jump) {
      this.x = x;
      this.y = y;
    }
    this.wake();
  },
  wake() {
    this.idle = performance.now();
    if (!this.raf && this.root?.isConnected) this.raf = requestAnimationFrame(t => this.frame(t));
  },
  frame(ts) {
    this.raf = 0;
    if (!this.root?.isConnected || document.hidden || !$('full').classList.contains('hidden')) return;
    if (!this.m || !this.m.w) {
      this.layout();
      if (!this.m?.w) return;
    }
    const lv = level(),
      live = lv > 0.001,
      ez = calm.matches ? 1 : 0.09;
    this.x += (this.tx - this.x) * ez;
    this.y += (this.ty - this.y) * ez;
    let mv = Math.abs(this.tx - this.x) + Math.abs(this.ty - this.y) > 0.0008;
    if (!this.last || ts - this.last > 30) {
      this.last = ts; // light at 30 frames a second
      const m = this.m,
        W = this.W,
        H = this.H,
        act = this.active;
      this.f.gain = dark() ? 1.15 : 1.25;
      this.f.mask = [PHONE ? 1e-5 : Math.min(0.5, (m.l + m.w * 0.05) / W) || 0.02, 1e-5, 1e-5, 0.34];
      this.f.b = MK.map(k => {
        const q = MOODS[k],
          [x, y] = this.px(q.x, q.y);
        return { x: x / W, y: 1 - y / H, r: 0.26, w: act === k ? 0.95 : 0.5, c: tone(q.h, act === k ? 0.04 : -0.04) };
      });
      const [ox, oy] = this.px(this.x, this.y);
      this.f.b.push({ x: ox / W, y: 1 - oy / H, r: 0.17 + lv * 0.05, w: 0.9, c: tone(hueAt(this.x, this.y), 0.14, 0.95) });
      this.f.draw(ts, lv);
    }
    const x = this.dc.getContext('2d'),
      d = this.d;
    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, this.W, this.H);
    const ring = this.path;
    if (ring && ring.length > 1) {
      x.lineWidth = 1.25;
      x.lineJoin = 'round';
      const P = ring.map(id => this.dots.find(q => q.t.id === id)).filter(Boolean);
      for (let i = 1; i < P.length; i++) {
        const a = this.px(P[i - 1].x, P[i - 1].y),
          b = this.px(P[i].x, P[i].y);
        x.strokeStyle = dark()
          ? `rgba(255,255,255,${0.5 * (1 - i / P.length) + 0.06})`
          : `rgba(30,10,40,${0.45 * (1 - i / P.length) + 0.06})`;
        x.beginPath();
        x.moveTo(...a);
        x.lineTo(...b);
        x.stroke();
      }
    }
    for (const q of this.dots) {
      if (q.x !== q.tx || q.y !== q.ty) {
        q.x += (q.tx - q.x) * ez;
        q.y += (q.ty - q.y) * ez;
        if (Math.abs(q.tx - q.x) + Math.abs(q.ty - q.y) < 0.0006) {
          q.x = q.tx;
          q.y = q.ty;
        } else mv = true;
      }
      const [a, b] = this.px(q.x, q.y),
        dx = (q.x - this.x) * this.m.w,
        dy = (q.y - this.y) * this.m.h,
        near = Math.exp(-(dx * dx + dy * dy) / 5200);
      let s = (q.sure ? 13 : 12) * q.z * (1 + near * (0.55 + lv * 1.6));
      if (q.pop) {
        s *= 1 + q.pop * 1.8;
        q.pop = q.pop > 0.03 ? q.pop * 0.94 : 0;
        mv = true;
      }
      if (q === this.near) s *= 1.7;
      x.globalAlpha = q.sure ? 0.62 + 0.38 * Math.max(near, q === this.near ? 1 : 0) : 0.8;
      x.drawImage(glow(q.h, Math.round(48 * d), q.sure), a - (s / 2) * 1.35, b - (s / 2) * 1.35, s * 1.35, s * 1.35);
    }
    x.globalAlpha = 1;
    const cur = this.cur && this.dots.find(q => q.t.id === this.cur);
    if (cur) {
      const [a, b] = this.px(cur.x, cur.y);
      x.strokeStyle = dark() ? '#fff' : '#23182a';
      x.lineWidth = 2;
      x.beginPath();
      x.arc(a, b, 9 + lv * 7, 0, 7);
      x.stroke();
    }
    const [ox, oy] = this.px(this.x, this.y);
    for (const e of this.labs) {
      const m = MOODS[e.dataset.moodSet],
        [a, b] = this.px(m.x, m.y),
        q = Math.hypot((a - ox) / 1.5, b - oy);
      e.style.setProperty('--dy', (56 * Math.exp(-(q * q) / 2300) * (b >= oy - 6 ? 1 : -1)).toFixed(1) + 'px');
    }
    this.orb.style.transform = `translate(${ox}px,${oy}px) translate(-50%,-50%) scale(${(1 + lv * 0.16).toFixed(3)})`;
    if (live) this.idle = ts;
    if (mv || live || ts - this.idle < (calm.matches ? 200 : 12000)) this.raf = requestAnimationFrame(t => this.frame(t));
  },
};

// ============================================================ LIST COVERS: a close-up of the map where the list lives
function cover(cv, mx) {
  const r0 = cv.getBoundingClientRect(),
    W = (cv.width = cv.dataset.big ? 640 : 420),
    H = (cv.height = Math.round(W * (r0.width ? r0.height / r0.width : 1))),
    S = Math.max(W, H),
    x = cv.getContext('2d'),
    L = mx.ids
      .map(i => Brain.map.get(i))
      .filter(Boolean)
      .map(t => t.pos || Brain.place(t)),
    d = dark();
  let cx = 0.5,
    cy = 0.5;
  if (L.length) {
    cx = L.reduce((s, p) => s + p.x, 0) / L.length;
    cy = L.reduce((s, p) => s + p.y, 0) / L.length;
  }
  const m = MOODS[mx.m];
  if (m) {
    cx = (cx + 2 * m.x) / 3;
    cy = (cy + 2 * m.y) / 3;
  }
  const z = 0.62,
    px = (a, b) => [W / 2 + ((a - cx) / z) * S, H / 2 - ((b - cy) / z) * S],
    h0 = m ? m.h : hueAt(cx, cy),
    r = rng(mx.key),
    tw = (r() - 0.5) * 70,
    yl = lift1(h0),
    low = (d ? 0.33 : 0.44) + 0.15 * yl;
  x.fillStyle = `oklch(${low} .115 ${h0 - 20})`;
  x.fillRect(0, 0, W, H);
  const blob = (a, b, rad, l, c, h, al) => {
    const g = x.createRadialGradient(a, b, 0, a, b, rad),
      k = `${l} ${c} ${h}`;
    g.addColorStop(0, `oklch(${k} / ${al})`);
    g.addColorStop(0.5, `oklch(${k} / ${al * 0.45})`);
    g.addColorStop(1, `oklch(${k} / 0)`);
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
  };
  for (const k of MK) {
    const q = MOODS[k],
      [a, b] = px(q.x, q.y);
    blob(a, b, S * 0.72, 0.64 + 0.14 * lift1(q.h), 0.17, q.h, k === mx.m ? 0.6 : 0.75);
  }
  blob(W * (0.15 + r() * 0.6), H * (0.05 + r() * 0.3), S * (0.5 + r() * 0.25), 0.85, 0.13, h0 + tw, 0.9);
  blob(W * (0.1 + r() * 0.8), H * (0.5 + r() * 0.4), S * (0.45 + r() * 0.3), 0.5 + 0.16 * yl, 0.17, h0 - tw * 0.7, 0.75);
  blob(W * 0.22, H * 1.05, S * 0.62, low - 0.03, 0.11, h0 - 18, 0.85);
  if (L.length > 1) {
    // the list's own songs, drawn as stars; the first seven are joined in playing order
    const P = L.slice(0, 32),
      q = (k, f) => {
        const v = P.map(p => p[k]).sort((a, b) => a - b);
        return v[Math.round((v.length - 1) * f)];
      },
      x0 = q('x', 0.04),
      x1 = q('x', 0.96),
      y0 = q('y', 0.04),
      y1 = q('y', 0.96),
      bw = W * 0.68,
      bh = H * 0.44,
      sx = bw / Math.max(0.04, x1 - x0),
      sy = bh / Math.max(0.04, y1 - y0),
      lim = 2.4,
      kx = Math.min(sx, sy * lim),
      ky = Math.min(sy, sx * lim),
      mx_ = (x0 + x1) / 2,
      my = (y0 + y1) / 2;
    const Q = P.map(p => [clamp(W * 0.5 + (p.x - mx_) * kx, W * 0.07, W * 0.93), clamp(H * 0.34 - (p.y - my) * ky, H * 0.07, H * 0.62)]),
      u = Math.min(W, H);
    x.strokeStyle = 'rgba(255,255,255,.55)';
    x.lineWidth = u / 280;
    x.lineJoin = 'round';
    x.beginPath();
    Q.slice(0, 7).forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
    x.stroke();
    Q.forEach(([a, b], i) => {
      const s = u * (i < 7 ? 0.0165 : 0.0085);
      if (i < 7) {
        const g = x.createRadialGradient(a, b, 0, a, b, s * 4.6);
        g.addColorStop(0, 'rgba(255,255,255,.42)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g;
        x.fillRect(a - s * 5, b - s * 5, s * 10, s * 10);
      }
      x.globalAlpha = i < 7 ? 1 : 0.72;
      x.fillStyle = '#fff';
      x.beginPath();
      x.arc(a, b, s, 0, 7);
      x.fill();
      x.globalAlpha = 1;
    });
  }
  grainOn(x, W, H);
}
let grainT = null;
function grainOn(x, W, H) {
  if (!grainT) {
    grainT = document.createElement('canvas');
    grainT.width = grainT.height = 128;
    const g = grainT.getContext('2d'),
      i = g.createImageData(128, 128);
    for (let k = 0; k < i.data.length; k += 4) {
      const v = Math.random() * 255;
      i.data[k] = i.data[k + 1] = i.data[k + 2] = v;
      i.data[k + 3] = 13;
    }
    g.putImageData(i, 0, 0);
  }
  x.save();
  x.globalCompositeOperation = 'overlay';
  x.fillStyle = x.createPattern(grainT, 'repeat');
  x.fillRect(0, 0, W, H);
  x.restore();
}
