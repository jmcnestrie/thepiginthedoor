// The tide, the sky, and the picture. Everything is worked out from the minute it is asked about.
const R = Math.PI / 180, sin = d => Math.sin(d * R), cos = d => Math.cos(d * R), mod = (a, n) => ((a % n) + n) % n;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const LAT = 55.0717, LON = -1.4494, COVER = 3.84;           // metres: the sea level at which the causeway goes under
const days = ms => ms / 86400000 - 10957.5;                 // days since J2000

// ---------- tide ----------
const DOOD = { M2:[2,-2,2,0,0,0,'M2'],S2:[2,0,0,0,0,0,'1'],N2:[2,-3,2,1,0,0,'M2'],K2:[2,0,2,0,0,0,'K2'],NU2:[2,-3,4,-1,0,0,'M2'],MU2:[2,-4,4,0,0,0,'M2'],L2:[2,-1,2,-1,0,180,'M2'],'2N2':[2,-4,2,2,0,0,'M2'],T2:[2,0,-1,0,1,0,'1'],K1:[1,0,1,0,0,90,'K1'],O1:[1,-2,1,0,0,-90,'O1'],P1:[1,0,-1,0,0,-90,'1'],Q1:[1,-3,1,1,0,-90,'O1'],M4:[4,-4,4,0,0,0,'M4'],MS4:[4,-2,2,0,0,0,'M2'],MN4:[4,-5,4,1,0,0,'M4'],M6:[6,-6,6,0,0,0,'M6'],'2MS6':[6,-4,4,0,0,0,'M4'],MSF:[0,2,-2,0,0,0,'1'],MM:[0,1,0,-1,0,0,'1'],SA:[0,0,1,0,0,0,'1'],SSA:[0,0,2,0,0,0,'1'] };
function tide(ms) {
  const t = days(ms), T = t / 36525, ut = mod(t + .5, 1) * 360;
  const s = 218.3164477 + 481267.88123421 * T, h = 280.46646 + 36000.76983 * T, p = 83.3532465 + 4069.0137287 * T, N = 125.04452 - 1934.136261 * T, ps = 282.93735 + 1.71946 * T;
  const c = cos(N), n = sin(N), nod = { 1:[1,0], M2:[1-.037*c,-2.1*n], M4:[(1-.037*c)**2,-4.2*n], M6:[(1-.037*c)**3,-6.3*n], K2:[1.024+.286*c,-17.7*n], K1:[1.006+.115*c,-8.9*n], O1:[1.009+.187*c,10.8*n] };
  let z = Z0;
  for (const k in TC) { const d = DOOD[k], [f, u] = nod[d[6]]; z += f * TC[k][0] * cos(d[0]*ut + d[1]*s + d[2]*h + d[3]*p + d[4]*ps + d[5] + u - TC[k][1]); }
  return z;
}
// Times the causeway is shut, as [close, open] in ms. The council's own table where we have it, our sums after that.
function closures(from, to) {
  const out = [], M = 60000, cEnd = COUNCIL[COUNCIL.length - 1 - COUNCIL.length % 2] * M, cStart = COUNCIL[0] * M;
  for (let i = 0; i + 1 < COUNCIL.length; i += 2) if (COUNCIL[i+1]*M >= from && COUNCIL[i]*M <= to) out.push([COUNCIL[i]*M, COUNCIL[i+1]*M]);
  for (let t = Math.floor(from / M) * M - 5 * 3600e3, st = 6 * M; t < to + 5 * 3600e3; t += st) {
    if (tide(t) > tide(t - st) && tide(t) >= tide(t + st)) {                      // a high water
      if (t > cStart - 3600e3 && t < cEnd + 3600e3) continue;
      let a = t - 25 * M, b = t + 25 * M;                                        // even a poor tide wets it for a bit
      while (tide(a) > COVER && t - a < 5 * 3600e3) a -= 3 * M;
      while (tide(b) > COVER && b - t < 5 * 3600e3) b += 3 * M;
      if (b >= from && a <= to) out.push([a, b]);
    }
  }
  return out.sort((x, y) => x[0] - y[0]);
}

// ---------- sun, moon, stars ----------
const lst = d => mod(280.46061837 + 360.98564736629 * d + LON, 360);
function altaz(ra, dec, d) {
  const H = lst(d) - ra, alt = Math.asin(sin(LAT)*sin(dec) + cos(LAT)*cos(dec)*cos(H)) / R;
  return [alt, mod(Math.atan2(-cos(dec)*sin(H), sin(dec)*cos(LAT) - cos(dec)*sin(LAT)*cos(H)) / R, 360)];
}
const ecl = (l, b, d) => { const e = 23.439 - 3.6e-7 * d; return [mod(Math.atan2(sin(l)*cos(e) - Math.tan(b*R)*sin(e), cos(l)) / R, 360), Math.asin(sin(b)*cos(e) + cos(b)*sin(e)*sin(l)) / R]; };
function sunAt(ms) { const d = days(ms), g = 357.529 + .98560028 * d, l = 280.459 + .98564736 * d + 1.915 * sin(g) + .02 * sin(2 * g); return [...altaz(...ecl(l, 0, d), d), l]; }
function moonAt(ms) {
  const d = days(ms), L = 218.316 + 13.176396 * d, M = 134.963 + 13.064993 * d, F = 93.272 + 13.22935 * d, D = 297.85 + 12.190749 * d, S = 357.529 + .98560028 * d;
  const l = L + 6.289*sin(M) + 1.274*sin(2*D-M) + .658*sin(2*D) + .214*sin(2*M) - .186*sin(S) - .114*sin(2*F);
  const b = 5.128*sin(F) + .281*sin(M+F) + .278*sin(M-F) + .173*sin(2*D-F);
  let [alt, az] = altaz(...ecl(l, b, d), d); alt -= .95 * cos(alt);              // parallax matters for the moon
  const phase = mod(l - sunAt(ms)[2], 360);
  return { alt, az, phase, lit: (1 - cos(phase)) / 2 };
}

// ---------- colour ----------
const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)), rgb = (c, a = 1) => `rgba(${c.map(Math.round)},${a})`;
const mix = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
//            sun alt: [sky top, sky low, sea far, sea near, rock, grass, white, slate]
const PAL = [[-16, '#0b1a2c','#1b3347','#14303f','#0d2430','#0c1a20','#12241f','#5f7480','#1c2a35'],
             [-8,  '#14304a','#4a6076','#2c4a5c','#17394a','#14242b','#1b332b','#8396a2','#26343f'],
             [-3,  '#2f5a7a','#e79a6c','#6d7f8a','#2b5363','#28343a','#33493a','#c3bfc0','#3b4853'],
             [1.5, '#5b93ae','#f8c98a','#a3aea2','#3d7381','#4a463f','#5d6f45','#fff0dc','#566069'],
             [9,   '#6fb0c8','#dcebe0','#7fb3b4','#2f7a86','#5c5547','#6f8a48','#fffdf4','#5d6a74'],
             [30,  '#4fa3c9','#d5edea','#69b3b8','#1f7c8c','#655d4c','#6f9a45','#ffffff','#5d6a74']].map(r => [r[0], ...r.slice(1).map(hex)]);
function palette(sun, moon) {
  let i = 0; while (i < PAL.length - 2 && sun > PAL[i + 1][0]) i++;
  const a = PAL[i], b = PAL[i + 1], t = clamp((sun - a[0]) / (b[0] - a[0]));
  const c = a.slice(1).map((x, k) => mix(x, b[k + 1], t));
  const m = clamp((-sun - 4) / 8) * clamp((moon.alt + 1) / 14) * moon.lit * .3;    // a good moon lifts the lot
  return c.map((x, k) => mix(x, [150, 180, 200], m * (k == 6 ? 1.6 : k < 2 ? .5 : .75)));
}
const seed = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function noise(x, y) { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, s = t => t*t*(3-2*t), n = (a, b) => seed(a + b * 57.3); return lerp(lerp(n(X,Y), n(X+1,Y), s(f)), lerp(n(X,Y+1), n(X+1,Y+1), s(f)), s(g)); }

// ---------- the picture ----------
class Picture {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.w = 0; this.shore = document.createElement('canvas'); }
  size() {
    const w = this.cv.clientWidth, h = this.cv.clientHeight, r = Math.min(devicePixelRatio || 1, 2);
    if (!w || (w == this.w && h == this.h)) return; this.w = w; this.h = h; this.r = r; this.cv.width = w * r; this.cv.height = h * r; this.ground = null;
  }
  // where things are. v runs from 0 at the island to 1 at the bank
  spine(v) { const { w, h } = this; return this.ix + h * (-.083 + Math.sin(v * 3.4) * .06 * (1 - v * .3)) - (v ** 1.7) * Math.min(w * .22, h * .3); }
  row(v) { return this.h * lerp(.615, .925, v ** 1.35); }
  az(a) { return this.w * (a - 35) / 150; }
  alt(a) { return this.h * (.56 - .53 * sin(Math.max(a, -4))); }
  terrain() {                                              // the lie of the rocks, in metres, one sample per pixel
    const { w, h } = this, y0 = Math.floor(h * .585), H = Math.ceil(h - y0), g = new Float32Array(w * H);
    for (let j = 0; j < H; j++) {
      const v = clamp(((y0 + j) / h - .615) / .31, -.1, 1.3), u = v <= 0 ? v : v ** (1 / 1.35), s = lerp(.3, 1.35, clamp(u, 0, 1.2)), sx = this.spine(clamp(u));
      for (let i = 0; i < w; i++) {
        const dx = (i - sx) / (h * s), n = noise(dx * 7 + 40, u * 9) * 1.1 + noise(dx * 21 + 9, u * 30) * .55 + noise(dx * 60, u * 80) * .2 - .95;
        let z = 3.95 - Math.abs(dx) * 5.4 + n * clamp(Math.abs(dx) * 14, 0, 1);
        const isl = Math.abs(i - this.ix) / (h * .34); z = Math.max(z, 5.3 - isl * 2.1 - Math.max(0, u) * 16 + n * .8 + Math.min(0, u) * 30);
        z = Math.max(z, 7.4 - (1.13 - u) * 22 + n * 1.4 - dx * .4);                       // the bank you are standing on
        g[j * w + i] = z;
      }
    }
    this.ground = { g, y0, H }; this.level = null;
  }
  shoreline(level, P) {
    const key = level.toFixed(2) + P[4].map(Math.round); if (this.level == key) return; this.level = key;
    const { g, H } = this.ground, w = this.w, s = this.shore; s.width = w; s.height = H;
    const x = s.getContext('2d'), im = x.createImageData(w, H), d = im.data;
    const tone = [mix(P[4], P[3], .35), P[4], mix(P[4], P[5], .3), mix(P[4], P[6], .2), P[5]], foam = mix(P[2], P[6], .55);
    for (let k = 0; k < g.length; k++) {
      const e = g[k] - level; if (e < -.05) continue;
      const c = e < .05 ? foam : g[k] > 5.7 ? tone[4] : e < .35 ? tone[0] : g[k] < 2.3 ? tone[1] : g[k] < 3.3 ? tone[2] : tone[3];
      d[k*4] = c[0]; d[k*4+1] = c[1]; d[k*4+2] = c[2]; d[k*4+3] = 255;
    }
    x.putImageData(im, 0, 0);
  }
  poly(pts, col) { const c = this.c; c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.fill(); }
  // o: ms (when), now (bool: is the tower there?), side, walk 0..1, scene flags
  draw(o, clock = 0) {
    this.size(); if (!this.w) return; const { c, w, h, r } = this; this.ix = w * (w > h * 1.3 ? .6 : .64);
    if (!this.ground) this.terrain();
    const sun = sunAt(o.ms), moon = moonAt(o.ms), P = palette(sun[0], moon), level = o.level ?? tide(o.ms), hz = h * .56, dark = clamp((-sun[0] - 1) / 7);
    this.P = P; c.setTransform(r, 0, 0, r, 0, 0);
    // sky: flat bands, like a railway poster
    const morning = sun[1] < 180, bands = 9, low = morning || sun[0] > 4 || sun[0] < -8 ? P[1] : mix(P[1], P[0], .38);
    for (let i = 0; i < bands; i++) { const t = i / (bands - 1); c.fillStyle = rgb(mix(P[0], low, t ** 1.7)); c.fillRect(0, hz * i / bands, w, hz / bands + 1); }
    if (dark > .15) { const d = days(o.ms); for (const [ra, dec, m] of STARS) { const [al, a] = altaz(ra, dec, d); if (al < 1.5 || a < 35 || a > 185) continue; const z = clamp((3.9 - m) / 4, .15, 1); c.fillStyle = `rgba(240,246,255,${dark * (.35 + z * .65) * (1 - moon.lit * clamp(moon.alt / 20) * .35)})`; c.beginPath(); c.arc(this.az(a), this.alt(al), .5 + z * 1.15, 0, 7); c.fill(); } }
    const cl = Math.floor(o.ms / 86400000); c.save(); c.beginPath(); c.rect(0, 0, w, hz); c.clip();
    for (let i = 0; i < 4; i++) {                             // long thin cloud, different every day, under no obligation to be right
      const y = hz * (.3 + .6 * seed(cl + i * 7)), x = mod(seed(cl * 3 + i) * w * 1.6 + clock * (1.2 + i * .4), w * 1.7) - w * .4, L = w * (.25 + .4 * seed(i + cl)), k = h * .007;
      c.fillStyle = rgb(mix(P[1], P[6], .4), lerp(.55, .2, dark)); c.beginPath(); c.roundRect(x, y, L, k * 1.6, k); c.roundRect(x + L * .22, y - k * 1.5, L * .5, k * 1.7, k); c.fill();
    }
    const disc = (az, al, rad, col) => { if (al < -2.5 || az < 30 || az > 190) return 0; c.fillStyle = col; c.beginPath(); c.arc(this.az(az), this.alt(al), rad, 0, 7); c.fill(); return 1; };
    if (sun[0] > -1.5) disc(sun[1], sun[0], h * .036, rgb(mix([255,176,92], [255,250,226], clamp(sun[0] / 12))));
    if (moon.alt > -2 && moon.az > 30 && moon.az < 190 && moon.lit > .02) {
      const x = this.az(moon.az), y = this.alt(moon.alt), q = h * .033, day = clamp((sun[0] + 3) / 8), col = mix(mix([245,150,80], [250,244,222], clamp(moon.alt / 13)), P[0], day * .45), wax = moon.phase < 180 ? 1 : -1;
      c.save(); c.translate(x, y); c.rotate(wax * lerp(.2, .65, clamp((180 - moon.az) / 140)) * -1); c.fillStyle = rgb(col); c.beginPath(); c.arc(0, 0, q, -Math.PI/2, Math.PI/2, wax < 0);
      const k = 2 * moon.lit - 1; c.ellipse(0, 0, Math.abs(k) * q, q, 0, Math.PI/2, -Math.PI/2, (k > 0) == (wax < 0)); c.fill();
      if (moon.lit > .6) { c.fillStyle = rgb(mix(col, P[0], .16)); for (const [a, b, s] of [[-.3,-.25,.24],[.15,-.4,.16],[.2,.1,.2],[-.25,.3,.14]]) { c.beginPath(); c.arc(a*q, b*q, s*q, 0, 7); c.fill(); } }
      c.restore();
    }
    c.restore();
    // sea
    for (let i = 0; i < 7; i++) { const a = hz + (h - hz) * (i / 7) ** 1.5; c.fillStyle = rgb(mix(P[2], P[3], i / 6)); c.fillRect(0, a, w, h - a); }
    const glow = [[moon, moon.lit * clamp((moon.alt + 1.5) / 4) * (sun[0] < -2 ? 1 : 0), moon.alt < 9 ? [250,176,110] : [240,240,222]], [{ az: sun[1], alt: sun[0] }, sun[0] > -1 ? 1 : 0, [255,226,160]]];
    for (let i = 0; i < 150; i++) {
      const v = seed(i) ** 1.5, y = hz + 2 + v * (h - hz), L = (4 + v * 46) * (.5 + seed(i + 9)), x = mod(seed(i * 3) * w + Math.sin(clock * .25 + i) * (3 + v * 14) + clock * v * 3, w + 60) - 30, k = Math.max(.7, v * 2.6);
      c.fillStyle = rgb(mix(P[2], i % 3 ? P[6] : P[3], .32), .16 + .3 * Math.abs(Math.sin(clock * .5 + i * 2))); c.fillRect(x, y, L, k);
    }
    for (const [b, a, col] of glow) if (a > .03 && b.az > 30 && b.az < 190) for (let i = 0; i < 64; i++) {
      const v = (i / 64) ** 1.4, y = hz + 1 + v * (h - hz) * .95, sp = h * (.012 + v * .1), x = this.az(b.az) + (seed(i + Math.floor(clock * 1.6 + seed(i) * 9) * 13) - .5) * sp * 2, L = 3 + v * 26 * seed(i * 5 + 1);
      c.fillStyle = rgb(col, a * (.85 - v * .55)); c.fillRect(x - L / 2, y, L, .9 + v * 2);
    }
    // rocks, track, island
    this.shoreline(level, P); c.imageSmoothingEnabled = true;
    const under = clamp((level - COVER) / .5), track = rgb(mix(P[4], P[6], o.now ? .5 : .3), 1);
    if (under < 1) {
      c.drawImage(this.shore, 0, this.ground.y0); c.globalAlpha = 1 - under; const L = [], Rr = [];
      for (let i = 0; i <= 40; i++) { const v = i / 40, x = this.spine(v), y = this.row(v), q = h * lerp(.0045, .024, v); L.push([x - q, y]); Rr.unshift([x + q, y]); }
      this.poly([...L, ...Rr], track);
      if (!o.now) for (const q of [-.5, .5]) { c.strokeStyle = rgb(P[4]); c.lineWidth = 1; c.beginPath(); for (let i = 0; i <= 40; i++) { const v = i / 40; c.lineTo(this.spine(v) + q * h * lerp(.0045, .024, v), this.row(v)); } c.stroke(); }
      c.globalAlpha = 1;
    } else c.drawImage(this.shore, 0, this.ground.y0);
    this.island(o, P, dark, clock);
    this.foreground(o, P, dark, clock);
    if (o.walk != null) this.walker(o, P, dark, clock);
  }
  light(x, y, q, col, a = 1) { const c = this.c, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, rgb(col, a)); g.addColorStop(.18, rgb(col, a * .45)); g.addColorStop(1, rgb(col, 0)); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
  island(o, P, dark, clock) {
    const { c, h } = this, u = h * .01, X = this.ix, Y = h * .618, at = (x, y) => [X + x * u, Y + y * u], W = rgb(P[6]), sh = rgb(mix(P[6], P[7], .32)), sl = rgb(P[7]), sl2 = rgb(mix(P[7], P[4], .4)), st = rgb(mix(P[4], P[6], .34)), st2 = rgb(mix(P[4], P[6], .17)), hole = rgb(mix(P[7], [10,16,22], .6));
    const B = (x, y, a, b, col) => { c.fillStyle = col; c.fillRect(X + x*u, Y + y*u, a*u, b*u); };
    this.poly([[-27,1],[-24,-1.2],[-17,-2.6],[-9,-4],[2,-4.6],[13,-4.2],[20,-3],[25,-1.4],[29,1],[20,2.2],[0,2.6],[-18,2]].map(p => at(...p)), rgb(P[5]));
    this.poly([[-27,1],[-18,0.2],[0,1],[20,.4],[29,1],[20,2.4],[0,3],[-18,2.4]].map(p => at(...p)), rgb(mix(P[4], P[5], .25)));
    if (o.now) {
      this.poly([[-2.6,-4],[-1.75,-32],[1.75,-32],[2.6,-4]].map(p => at(...p)), W);
      this.poly([[.5,-4],[.35,-32],[1.75,-32],[2.6,-4]].map(p => at(...p)), sh);
      B(-2.5,-33,5,1,W); B(-2.7,-33.3,5.4,.45,sl); B(-1.45,-36,2.9,2.8,rgb(mix(P[1], P[6], .5))); for (const q of [-1.45,-.5,.45,1.25]) B(q,-36,.2,2.8,sl);
      this.poly([[-1.8,-36],[0,-38.3],[1.8,-36]].map(p => at(...p)), W); B(-.12,-39.6,.24,1.6,sl);
      for (const y of [-27,-20,-13]) B(-.7,y,.8,1.3,hole);
      B(3,-8.2,13,5,W); B(10,-8.2,6,5,sh); this.poly([[2.4,-8],[4.4,-11],[14.6,-11],[16.6,-8]].map(p => at(...p)), sl); for (const x of [5,9,13]) B(x,-13,1,2.4,W); for (const x of [4.4,7,10.6,13.4]) B(x,-6.9,1,1.6,hole);
      B(-7,-5.8,24,2.3,W); B(4,-5.8,13,2.3,sh);
    }
    // the stone house. In 1895 it is the only thing there
    const x = -17, k = o.now ? .82 : 1.12, b = (a, y, p, q, col) => B(x + a*k, -2.6 + y*k, p*k, q*k, col);
    if (!o.now) { b(-6,-2.2,4.5,2.4,st2); }
    b(0,-4.6,11.5,5.2,o.now ? W : st); b(8.4,-4.6,3.1,5.2,o.now ? sh : st2);
    this.poly([[-.5,-4.5],[1,-7.6],[10.4,-7.6],[12,-4.5]].map(([p, q]) => at(x + p*k, -2.6 + q*k)), rgb(mix(P[7], [14,20,28], .25 + dark * .3))); b(1,-9.2,1.2,2,sl2); b(9,-9.2,1.2,2,sl2);
    b(4.6,-3.2,1.7,3.6,hole);
    const win = { bar: 2.1, kitchen: 7.1 }; for (const q in win) b(win[q],-3.1,1.3,1.4,hole);
    if (!o.now && !o.nodoor) { b(5.1,-6.2,.8,1.3,rgb(mix(P[6], [200,60,40], .5))); }
    if (o.smoke) for (let i = 0; i < 9; i++) { const t = (i + mod(clock * .35, 1)) / 9; c.fillStyle = rgb(mix(P[6], P[1], .4), .5 * (1 - t)); c.beginPath(); c.arc(X + (x + 9.6*k + t * 9 + Math.sin(i + clock * .4) * .5) * u, Y - (13.5 + t * 9) * u, (.5 + t * 1.5) * u, 0, 7); c.fill(); }
    if (o.pig) { c.fillStyle = rgb(mix(P[6], [226,150,140], .6)); c.beginPath(); c.ellipse(X + (x + 5.45*k)*u, Y + (-2.6 - .9*k)*u, 1*k*u, 1.25*k*u, 0, 0, 7); c.fill(); B(x + 4.75*k, -2.6 - 2.5*k, .5*k, .7*k, c.fillStyle); B(x + 5.7*k, -2.6 - 2.5*k, .5*k, .7*k, c.fillStyle); B(x + 5.1*k, -2.6 - 1*k, .75*k, .5*k, rgb(mix(P[4], [226,150,140], .5))); }
    let lamp = o.lamp; if (lamp == 'wrong') { const t = clock % 26; lamp = t < 8 ? 'bar' : t < 11 ? null : 'kitchen'; }
    if (lamp) { const lx = X + (x + (win[lamp] + .65)*k)*u, ly = Y + (-2.6 - 2.4*k)*u, bad = lamp == 'bar', col = bad ? [255,170,70] : [255,238,190]; b(win[lamp],-3.1,1.3,1.4,rgb(col)); this.light(lx, ly, u * (bad ? 9 + Math.sin(clock * 9) * 1.5 : 11), col, bad ? .75 : .95);
      for (let i = 0; i < 12; i++) { c.fillStyle = rgb(col, .5 * (1 - i / 12)); const l = (.5 + seed(i + Math.floor(clock * 2)) * 2) * u; c.fillRect(lx - l / 2, Y + (3.4 + i * 1.35) * u, l, 1.3); } }
  }
  person(x, y, s, col) { const c = this.c; c.fillStyle = col; c.beginPath(); c.arc(x, y - s * .86, s * .13, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - s * .17, y); c.lineTo(x - s * .15, y - s * .68); c.lineTo(x + s * .15, y - s * .68); c.lineTo(x + s * .17, y); c.fill(); }
  foreground(o, P, dark, clock) {
    if (o.now) return; const { c, w, h } = this, ink = rgb(mix(P[4], [8,14,18], .55)), u = h * .01, fx = w * .13, fy = h * .955;
    if (o.crowd) for (let i = 0; i < o.crowd; i++) { const x = w * (.02 + .96 * seed(i * 3.1 + 2)), y = h * (.925 + .06 * seed(i + 5)), s = h * (.05 + .02 * seed(i * 7)); if (o.furniture && Math.abs(x - fx) < u * 15) continue; this.person(x, y, s, rgb(mix(P[4], [[8,14,18],[60,40,36],[30,50,62],[70,66,54]][i % 4], .6))); if (o.lanterns && i % 3 == 0) this.light(x + s * .3, y - s * .4, u * 5, [255,200,110], .8); }
    if (o.furniture) {
      if (o.fire) { this.light(fx + 9*u, fy - 3*u, u * (o.fire * 12 + Math.sin(clock * 7) * 1.4), [255,170,70], .85); for (let i = 0; i < 7; i++) { const q = Math.sin(clock * 6 + i * 2), H = (2 + o.fire * 3.2) * u * (.6 + .4 * seed(i + Math.floor(clock * 7))); this.poly([[fx + (7.2 + i * .55)*u, fy], [fx + (7.5 + i * .55 + q * .3)*u, fy - H], [fx + (8.1 + i * .55)*u, fy]], i % 2 ? '#ffd257' : '#ff8c32'); } }
      c.fillStyle = ink; const f = (a, b, p, q) => c.fillRect(fx + a*u, fy + b*u, p*u, q*u);
      f(-12,-5,1,5); f(-12,-2,8,.7); f(-4.7,-2,.7,2); f(-12,-5,8,1.6);                       // settle
      f(-2,-3.2,8,.7); f(-1.4,-3,.6,3); f(4.8,-3,.6,3);                                      // table
      f(-.6,-4.3,.6,1.1); f(1.2,-4.3,.6,1.1); f(3.2,-4.3,.6,1.1);                            // pots
      f(-16.5,-3.4,2.8,3.4); f(-16.9,-4.2,3.6,.9);                                          // barrel, clock
      if (o.chair) { f(13,-5.4,.6,5.4); f(13,-2.6,3,.6); f(15.5,-2.6,.6,2.6); f(13,-4,2.6,.4); }
      if (o.sitters) { this.person(fx - 7*u, fy - .4*u, 7.6*u, ink); this.person(fx + (o.chair ? 14.6 : -9.6)*u, fy - .4*u, 7.6*u, ink); }
    }
  }
  walker(o, P, dark, clock) {
    const { h } = this, u = h * .01; let v = 1 - o.walk, x, y, s;
    if (v <= 0) { x = this.ix - 5.4*u; y = h * .618 - 1*u; s = h * .02; } else { const up = clamp((v - .84) / .16); x = this.spine(v) - up * h * .012; y = this.row(v) + up * up * (3 - 2 * up) * h * .042 - Math.abs(Math.sin(clock * 8)) * (o.walking ? h * .003 : 0);      // up on the grass, clear of the highest tide
      s = h * lerp(.021, .078, v); }
    if (dark > .3) this.light(x + s * .3, y - s * .42, s * 1.8, [255,214,130], .9);
    this.person(x, y, s, '#c8321f'); this.c.fillStyle = dark > .3 ? '#ffe9b0' : '#3b2a20'; this.c.fillRect(x + s * .22, y - s * .5, s * .13, s * .2);
  }
}
// What was there at each point in the day
const SET = {
  M1: { smoke: 1 }, M2: { smoke: 1, crowd: 26 }, M3: { smoke: 1, crowd: 34, furniture: 1 }, M4: { smoke: 1, crowd: 46, furniture: 1, chair: 1, sitters: 1 }, M5: { smoke: 1, crowd: 60, furniture: 1, chair: 1, pig: 1 },
  S1: { crowd: 40, furniture: 1, chair: 1, sitters: 1, fire: .5, pig: 1 }, S2: { crowd: 5, furniture: 1, chair: 1, sitters: 1, fire: .55, pig: 1 }, S3: { furniture: 1, sitters: 1, fire: 1.7, pig: 1, lamp: 'wrong' }, S4: { crowd: 12, lanterns: 1, furniture: 1, sitters: 1, fire: .6, pig: 1, lamp: 'kitchen' },
  E1: { crowd: 30, lanterns: 1, furniture: 1, fire: .6, lamp: 'kitchen', nodoor: 1 }, E2: { lamp: 'kitchen', nodoor: 1 }, E3: { lamp: 'kitchen', nodoor: 1 } };
const storyMs = t => { const [a, b] = t.split(':').map(Number); return Date.UTC(1895, 11, 3, a, b); };
