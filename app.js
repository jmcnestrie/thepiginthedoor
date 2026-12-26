{
const $ = id => document.getElementById(id), H = 3600e3, SLOTS = ['M1','M2','M3','M4','M5','S1','S2','S3','S4','E1','E2','E3'];
const scene = Object.fromEntries(STORY.map(s => [s.id, s])), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const T0 = Number(new URLSearchParams(location.search).get('t')) || 0, boot = Date.now(), now = () => T0 ? T0 + Date.now() - boot : Date.now();   // ?t= is for testing
const all = () => location.hash == '#all';                                       // every scene unlocked, saves nothing

// ---------- times, always in UK time ----------
const fmt = (t, o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', ...o }).format(t);
const hm = t => { const [h, m] = fmt(t, { hour: '2-digit', minute: '2-digit', hour12: false }).split(':').map(Number); return clockWords(h, m); };
const clockWords = (h, m) => `${h % 12 || 12}.${String(m).padStart(2, '0')}${h % 24 < 12 ? 'am' : 'pm'}`;
const dayKey = t => fmt(t, { year: 'numeric', month: '2-digit', day: '2-digit' });
const at = t => { const n = now(); return hm(t) + (dayKey(t) == dayKey(n) ? '' : dayKey(t) == dayKey(n + 24 * H) ? ' tomorrow' : ' on ' + fmt(t, { weekday: 'long' })); };
const soon = t => at(Math.ceil(t / 300e3) * 300e3);                               // scenes: to the next five minutes
// The page never gives a clock time for crossing, only a rough wait, rounded the careful way. It is not a tide table.
function wait(ms, up) {
  const m = ms / 60e3, n = Math[up ? 'ceil' : 'floor'](m / 30) / 2; if (n < .5) return 'a few minutes'; if (n == .5) return 'half an hour'; if (n == 1) return 'an hour'; if (n == 1.5) return 'an hour and a half';
  const w = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][Math.floor(n)] || Math.floor(n); return n % 1 ? `${w} and a half hours` : `${w} hours`;
}
const storyTime = s => clockWords(...s.time.split(':').map(Number));
const sideName = c => c == 'I' ? 'the island' : 'the shore';

// ---------- the tide as a timetable: 8 parts open, 4 parts shut ----------
let table = [], shutAt = [], madeAt = 0;
function makeTable() {
  const n = now(); if (table.length && n - madeAt < 2 * H && n >= madeAt) return; madeAt = n; table = [];
  shutAt = closures(n - 40 * H, n + 24 * 16 * H);
  for (let i = 0; i + 1 < shutAt.length; i++) {
    const [a, b] = shutAt[i], c = shutAt[i + 1][0];
    for (let k = 0; k < 4; k++) table.push({ s: 'S' + (k + 1), from: lerp(a, b, k / 4), to: lerp(a, b, (k + 1) / 4) });
    for (let k = 0; k < 8; k++) table.push({ s: k < 3 ? 'E' + (k + 1) : 'M' + (k - 2), from: lerp(b, c, k / 8), to: lerp(b, c, (k + 1) / 8) });
  }
}
const slotNow = () => { const n = now(); return table.find(x => n >= x.from && n < x.to); };
const nextClose = () => shutAt.find(x => x[0] > now()), closed = () => { const n = now(); return shutAt.find(x => n >= x[0] && n < x[1]); };

// ---------- what you've read and where you're standing (kept on this device only) ----------
let me = { side: 'L', at: 0, kept: {} };
try { const s = JSON.parse(localStorage.getItem('thepiginthedoor')); if (s && s.kept) me = { side: s.side == 'I' ? 'I' : 'L', at: s.at || 0, kept: s.kept }; } catch {}
// Nobody can keep a scene from a side they weren't on: anything kept since the last crossing must be from this side.
for (const k in me.kept) if (!scene[k] || (me.kept[k] > me.at && k[2] != me.side)) delete me.kept[k];
function save() { if (all()) return; try { localStorage.setItem('thepiginthedoor', JSON.stringify(me)); } catch {} }

// ---------- drawing ----------
const picNow = new Picture($('now')), picThen = new Picture($('then')); let walk = null, walkPos = me.side == 'I' ? 1 : 0, seen = { now: true, then: false }, last = 0;
const eye = new IntersectionObserver(es => es.forEach(e => { seen[e.target.id] = e.isIntersecting; }), { rootMargin: '60px' }); eye.observe($('now')); eye.observe($('then'));
let start = performance.now();
function frame(t) {
  requestAnimationFrame(frame); const clock = calm ? 3 : (t - start) / 1000;
  if (walk) { walkPos = clamp((t - walk.t) / (calm ? 1 : 7000)); if (walk.to == 'L') walkPos = 1 - walkPos; if (walkPos == (walk.to == 'I' ? 1 : 0)) arrive(); }
  if (t - last < (walk ? 30 : calm ? 1000 : 75)) return; last = t;
  if (seen.now) picNow.draw({ ms: now(), now: 1, walk: walkPos, walking: !!walk, lamp: finished() ? 'kitchen' : null }, clock);
  if (seen.then && shown) picThen.draw({ ms: storyMs(scene[shown].time), ...SET[shown.slice(0, 2)] }, clock);
}
const count = () => all() ? 24 : STORY.filter(s => me.kept[s.id]).length, finished = () => !all() && count() == 24;

// ---------- the page ----------
let shown = null, follow = true, live = null;                                    // follow: show whatever belongs to now
const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt != null) e.textContent = txt; if (cls) e.className = cls; return e; };
function paras(node, text) {
  node.replaceChildren(...text.split('\n\n').map(p => { const e = el('p'); p.split(/(\*\*.+?\*\*|\*.+?\*)/s).forEach(x => { if (!x) return; if (x.startsWith('**')) e.append(el('strong', x.slice(2, -2))); else if (x[0] == '*' && x.length > 2) e.append(el('em', x.slice(1, -1))); else e.append(x); }); return e; }));
}
function show(id, jump) {
  shown = id; const s = scene[id]; $('title').textContent = s.title;
  $('when').textContent = `Tuesday 3 December 1895, ${storyTime(s)}. On ${sideName(id[2])}.`;
  paras($('text'), s.text); render(); if (jump) $('read').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
}
function nextFor(id) {                                                           // when a scene next comes round
  const c = id.slice(0, 2), x = table.find(q => q.s == c && q.to > now()); return x;
}
function render() {
  makeTable(); const slot = slotNow(), shut = closed(), nc = nextClose(), isle = me.side == 'I'; if (!slot) return;
  live = slot.s + me.side; document.documentElement.classList.toggle('shut', !!shut); document.documentElement.classList.toggle('night', sunAt(now())[0] < -3);
  if (follow && shown != live && !walk) { follow = true; shown = live; return show(live); }
  if (!all() && !me.kept[live] && shown == live) { me.kept[live] = now(); save(); }
  $('clock').textContent = hm(now());
  $('headline').textContent = walk ? 'Mind the weed.' : shut ? (isle ? "You're cut off." : "You're stuck on the shore.") : isle ? "You're on the island." : "You're on the shore.";
  const open = wait(nc[0] - now()), back = shut && wait(shut[1] - now(), true), long = wait(nc[1] - nc[0]);
  $('detail').textContent = walk ? "It's about a hundred and seventy metres." : shut ? (isle ? `The sea has come in over the story, and it'll be about ${back} before it lets you back. Until then you're in with the pig.` : `The sea has come in over the story, and it'll be about ${back} before anyone can cross. You're with everybody else who can't see what's going on.`)
    : isle ? `In the story, the way back goes under in about ${open}. Stay past that and you're here for a good ${long}.` : `In the story, there's a way over to the island. It goes under in about ${open}, and then nobody's going anywhere for a good ${long}.`;
  const b = $('cross'); b.disabled = !!shut || !!walk; b.textContent = walk ? 'Walking' : shut ? 'Nobody can cross' : isle ? 'Walk back, in the story' : 'Walk over, in the story'; $('feet').hidden = !!shut;
  $('intro').hidden = count() > 3; $('moved').hidden = !!walk || shown == live || follow || !!(me.kept[live] || all());
  after(slot, shut, isle); day(slot);
}
function after(slot, shut, isle) {
  const box = $('after'), out = [], other = slot.s + (isle ? 'L' : 'I'), nx = table[table.indexOf(slot) + 1];
  if (all()) { const i = STORY.findIndex(s => s.id == shown), n = STORY[i + 1]; if (n) { const b = el('button', `Next: ${n.title}`, 'go'); b.onclick = () => show(n.id, true); out.push(b); } }
  else if (finished()) out.push(el('p', "That's all twenty-four. Have a look at the stone house up at the top, in the right hand window, next time it's dark."));
  else {
    if (shown == live) out.push(el('p', shut ? (isle ? `Over on the shore they're having the same hour without you. You can't see it from here.` : `Something's happening on the island in this same hour, and you can't get to it.`) : me.kept[other] ? 'You have both sides of this hour now.' : `That's this hour from ${sideName(me.side)}. The other half of it is over the water.`));
    if (!shut && !walk && !me.kept[other] && shown == live) { const b = el('button', isle ? 'Walk back, in the story' : 'Walk over, in the story', 'go'); b.onclick = cross; out.push(b); }
    out.push(el('p', `The next scene on this side starts at about ${soon(nx.from)}${me.kept[nx.s + me.side] ? ", and you've had that one" : ''}.`));
    if (shown != live) { const b = el('button', 'Back to now', 'go'); b.onclick = () => { follow = true; show(live, true); }; out.push(b); }
  }
  const key = out.map(e => e.tagName + e.textContent).join('|'); if (box.dataset.k == key) return; box.dataset.k = key;
  out.forEach(e => { if (e.tagName == 'P') e.style.marginTop = '16px'; }); box.replaceChildren(...out);
}
const mid = SLOTS.map(c => storyMs(scene[c + 'L'].time) + 32 * 60e3), lvl = mid.map(tide), yOf = z => 62 - (z - 1) * 6;
function day(slot) {
  const n = count(); $('count').textContent = n == 24 ? 'All twenty-four scenes. The island is above the line and the shore is below it.' : `You have ${n} of 24 scenes. The island is above the line and the shore is below it.`;
  const chart = $('chart');
  if (!chart.children.length) {
    const xy = lvl.map((z, i) => [(i + .5) / 12 * 100, yOf(z)]); let p = '';                        // the real tide of 3 December 1895
    for (let q = -.5; q <= 11.5; q += .1) { const i = clamp(Math.floor(q), 0, 10), t = lerp(mid[i], mid[i + 1], q - i); p += (p ? 'L' : 'M') + ((q + .5) / 12 * 100).toFixed(2) + ',' + yOf(tide(t)).toFixed(2); }
    chart.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${p}" fill="none" stroke="var(--land)" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`;
    for (const side of 'IL') SLOTS.forEach((c, i) => { const b = el('button'); b.className = side; b.dataset.id = c + side; b.style.gridColumn = i + 1; b.append(el('i')); b.firstChild.style.transform = `translateY(${side == 'I' ? (xy[i][1] - 50) * 1.1 : (xy[i][1] - 50) * 1.1}px)`; b.onclick = () => pick(c + side); chart.append(b); });
  }
  for (const b of chart.querySelectorAll('button')) { const id = b.dataset.id, got = all() || me.kept[id]; b.className = id[2] + (got ? ' got' : '') + (id.slice(0, 2) == slot.s ? ' live' : ''); b.setAttribute('aria-current', id == shown); b.setAttribute('aria-label', got ? `${scene[id].title}, ${storyTime(scene[id])}, ${sideName(id[2])}` : `Unread scene on ${sideName(id[2])}, ${storyTime(scene[id])}`); }
  const got = STORY.filter(s => all() || me.kept[s.id]), key = got.map(s => s.id) + shown; if ($('list').dataset.k == key) return; $('list').dataset.k = key;
  $('list').replaceChildren(...got.map(s => { const li = el('li'), b = el('button'); b.append(el('span', storyTime(s)), el('span', s.title), el('span', s.id[2] == 'I' ? 'Island' : 'Shore')); b.onclick = () => pick(s.id); li.append(b); return li; }));
}
function pick(id) {
  if (all() || me.kept[id]) { $('note').textContent = ''; follow = id == live; return show(id, true); }
  const x = nextFor(id), c = id.slice(0, 2), isle = id[2] == 'I', here = x.from <= now();
  let t = here ? `That one's happening now, on ${sideName(id[2])}.` : `That one next comes round at about ${soon(x.from)}, and stays for about an hour.`;
  if (c[0] == 'S') { const sh = shutAt.find(q => x.from >= q[0] - 1 && x.to <= q[1] + 1); if (sh && now() < sh[0]) t += isle ? ' Be on the island before then, because nobody can cross once it starts.' : ' Be on the shore before then, because nobody can cross once it starts.'; else if (sh && me.side != id[2]) { const z = table.find(q => q.s == c && q.from > sh[1]); if (z) t = `You're on the wrong side of the water for that. It comes round again at about ${soon(z.from)}.`; } }
  else if (me.side != id[2]) t += here ? ' Walk over and you can have it.' : ` Be on ${sideName(id[2])}.`;
  $('note').textContent = t;
}
function cross() { if (walk || closed()) return render(); walk = { t: performance.now(), to: me.side == 'I' ? 'L' : 'I' }; scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); render(); }
function arrive() { me.side = walk.to; me.at = now(); walk = null; follow = true; save(); render(); }
$('cross').onclick = cross; $('moved').onclick = () => { follow = true; show(live, true); };
// If you're part way down a scene when the tide moves on, it stays put and you get a button instead.
addEventListener('scroll', () => { const y = $('read').getBoundingClientRect(); if (shown == live) follow = y.top > innerHeight * .4 || y.bottom < 0; }, { passive: true });
addEventListener('hashchange', () => { shown = null; follow = true; render(); });
addEventListener('visibilitychange', () => { if (!document.hidden) { madeAt = 0; render(); } });
render(); setInterval(render, 5000); requestAnimationFrame(frame);
}
