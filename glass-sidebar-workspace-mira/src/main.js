// Mira — soft glass sidebar for a workspace app
import './style.css';
(() => {
const PHOTO = {"bgP": "img/bgP.jpg", "p1": "img/p1.jpg", "p2": "img/p2.jpg", "p4": "img/p4.jpg", "p5": "img/p5.jpg", "p6": "img/p6.jpg"};
const qs = new URLSearchParams(location.search), TQ = qs.get('t');
const DUR = 10, CW = 316, H = 880, WMIN = 64, WMAX = 264;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const seg = (t, a, b) => cl((t - a) / (b - a));
const lerp = (a, b, p) => a + (b - a) * p;
const eo = p => 1 - Math.pow(1 - p, 3);
const eio = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
const ev = v => Math.round(v / 2) * 2;
const bump = (t, a, d = .5) => { const p = seg(t, a, a + d); return Math.sin(p * Math.PI); };
const pulse = (t, a, b, d = .4) => eio(seg(t, a, a + d)) * (1 - eio(seg(t, b, b + d)));
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const A = (par, cls, html, css) => { const e = el('div', 'ab ' + (cls || ''), html); if (css) e.style.cssText += css; par.appendChild(e); return e; };
const sT = (e, v) => { if (e.__t !== v) { e.style.transform = v; e.__t = v; } };
const sO = (e, v) => { v = (+v).toFixed(3); if (e.__o !== v) { e.style.opacity = v; e.__o = v; } };
const px = (e, o) => { for (const k in o) { const v = typeof o[k] === 'number' ? o[k].toFixed(2) + 'px' : o[k]; if (e.style[k] !== v) e.style[k] = v; } };
function rollInto(e, a, b, p) {
  const key = a + '|' + b;
  if (e.__k !== key) {
    e.__k = key; e.innerHTML = ''; e.__ch = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const x = a[i] || '', y = b[i] || '', w = el('span', 'ch', `<span>${x === ' ' ? '&nbsp;' : x}</span><span>${y === ' ' ? '&nbsp;' : y}</span>`);
      w.children[1].style.position = 'relative'; w.children[1].style.display = 'inline-block';
      if (x === y) w.children[0].style.display = 'none'; else Object.assign(w.children[0].style, { position: 'absolute', left: 0, right: 0, display: 'inline-block' });
      e.appendChild(w); e.__ch.push([w, x !== y]);
    }
  }
  e.__ch.forEach(([w, d], i) => { if (!d) return; const q = eo(cl(p * 1.4 - i * .07)); w.children[0].style.transform = `translateY(${-q * 100}%)`; w.children[0].style.opacity = 1 - q; w.children[1].style.transform = `translateY(${(1 - q) * 100}%)`; w.children[1].style.opacity = q; });
}
function track(steps, t, span = .45) { let v = steps[0][1], from = v, t0 = -9; for (const [tt, val] of steps) if (t >= tt) { from = v; v = val; t0 = tt; } return { v, from, p: seg(t, t0, t0 + span) }; }
const sw = (steps, t, span = .45) => { const k = track(steps, t, span); return lerp(+k.from, +k.v, eio(k.p)); };
const I = {"inbox": "<polyline points=\"22 12 16 12 14 15 10 15 8 12 2 12\" /> <path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11\" />", "route": "<path d=\"M9 5h8.5a1 1 0 0 1 0 7h-11a1 1 0 0 0 0 7H15\" /> <circle cx=\"18\" cy=\"19\" r=\"3\" /> <circle cx=\"6\" cy=\"5\" r=\"3\" />", "bolt": "<path d=\"M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z\" />", "book": "<path d=\"M12 5v16\" /> <path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\" />", "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /> <path d=\"M16 3.128a4 4 0 0 1 0 7.744\" /> <path d=\"M22 21v-2a4 4 0 0 0-3-3.87\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" />", "check": "<path d=\"M20 6 9 17l-5-5\" />", "checkC": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"m16 9-5.5 5.5L8 12\" />", "headset": "<path d=\"M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3\" />", "gear": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\" /> <circle cx=\"12\" cy=\"12\" r=\"3\" />", "search": "<path d=\"m21 21-4.34-4.34\" /> <circle cx=\"11\" cy=\"11\" r=\"8\" />", "chev": "<path d=\"m6 9 6 6 6-6\" />", "chevL": "<path d=\"m15 18-6-6 6-6\" />", "chevR": "<path d=\"m9 18 6-6-6-6\" />", "dots": "<circle cx=\"12\" cy=\"12\" r=\"1\" /> <circle cx=\"19\" cy=\"12\" r=\"1\" /> <circle cx=\"5\" cy=\"12\" r=\"1\" />", "vdots": "<circle cx=\"12\" cy=\"12\" r=\"1\" /> <circle cx=\"12\" cy=\"5\" r=\"1\" /> <circle cx=\"12\" cy=\"19\" r=\"1\" />", "panel": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" /> <path d=\"M9 4.75v14.5\" />", "globe": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\" /> <path d=\"M2 12h20\" />", "folder": "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\" />", "upload": "<path d=\"M12 13v8\" /> <path d=\"M5 16.75A7 7 0 1 1 15.71 9h1.79a4.5 4.5 0 0 1 1.5 8.742\" /> <path d=\"m9 16 3-3 3 3\" />", "link": "<path d=\"m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13\" /> <path d=\"m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11\" /> <path d=\"m9 15 6-6\" />", "bell": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\" /> <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\" />", "keys": "<path d=\"M10 8h.01\" /> <path d=\"M12 12h.01\" /> <path d=\"M14 8h.01\" /> <path d=\"M16 12h.01\" /> <path d=\"M18 8h.01\" /> <path d=\"M6 8h.01\" /> <path d=\"M7 16h10\" /> <path d=\"M8 12h.01\" /> <rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\" />", "logout": "<path d=\"m16 17 5-5-5-5\" /> <path d=\"M21 12H9\" /> <path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\" />", "updown": "<path d=\"m7 15 5 5 5-5\" /> <path d=\"m7 9 5-5 5 5\" />", "pulse": "<path d=\"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2\" />", "flag": "<path d=\"M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528\" />", "trophy": "<path d=\"M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2\" /> <path d=\"M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2\" /> <path d=\"M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3\" /> <path d=\"M4 22h16\" /> <path d=\"M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z\" /> <path d=\"M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3\" />", "shield": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\" />", "archive": "<path d=\"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z\" />", "grid": "<rect width=\"7\" height=\"9\" x=\"3\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"5\" x=\"14\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"9\" x=\"14\" y=\"12\" rx=\"1\" /> <rect width=\"7\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\" />", "box": "<path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\" /> <path d=\"M12 22V12\" /> <polyline points=\"3.29 7 12 12 20.71 7\" /> <path d=\"m7.5 4.27 9 5.15\" />", "truck": "<path d=\"M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2\" /> <path d=\"M15 18H9\" /> <path d=\"M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14\" /> <circle cx=\"17\" cy=\"18\" r=\"2\" /> <circle cx=\"7\" cy=\"18\" r=\"2\" />", "user": "<circle cx=\"12\" cy=\"8\" r=\"5\" /> <path d=\"M20 21a8 8 0 0 0-16 0\" />", "map": "<path d=\"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z\" /> <path d=\"M15 5.764v15\" /> <path d=\"M9 3.236v15\" />", "chart": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\" /> <path d=\"M18 17V9\" /> <path d=\"M13 17V5\" /> <path d=\"M8 17v-3\" />", "brief": "<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\" /> <rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\" />", "tag": "<path d=\"M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z\" /> <circle cx=\"7.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" />", "invoice": "<path d=\"M12 17V7\" /> <path d=\"M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8\" /> <path d=\"M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z\" />", "sign": "<path d=\"M13 21h8\" /> <path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\" />", "bulb": "<path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5\" /> <path d=\"M9 18h6\" /> <path d=\"M10 22h4\" />", "sliders": "<path d=\"M10 5H3\" /> <path d=\"M12 19H3\" /> <path d=\"M14 3v4\" /> <path d=\"M16 17v4\" /> <path d=\"M21 12h-9\" /> <path d=\"M21 19h-5\" /> <path d=\"M21 5h-7\" /> <path d=\"M8 10v4\" /> <path d=\"M8 12H3\" />", "cal": "<path d=\"M8 2v3\" /> <path d=\"M16 2v3\" /> <rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" /> <path d=\"M3 9h18\" />", "mail": "<path d=\"m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7\" /> <rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\" />", "bag": "<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\" /> <path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\" />", "plus": "<path d=\"M5 12h14\" /> <path d=\"M12 5v14\" />", "edit": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\" /> <path d=\"m15 5 4 4\" />", "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\" /> <path d=\"M12 2v2\" /> <path d=\"M12 20v2\" /> <path d=\"m4.93 4.93 1.41 1.41\" /> <path d=\"m17.66 17.66 1.41 1.41\" /> <path d=\"M2 12h2\" /> <path d=\"M20 12h2\" /> <path d=\"m6.34 17.66-1.41 1.41\" /> <path d=\"m19.07 4.93-1.41 1.41\" />", "doc": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\" /> <path d=\"M14 2v5a1 1 0 0 0 1 1h5\" /> <path d=\"M10 9H8\" /> <path d=\"M16 13H8\" /> <path d=\"M16 17H8\" />", "pie": "<path d=\"M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z\" /> <path d=\"M21.21 15.89A10 10 0 1 1 8 2.83\" />", "sort": "<path d=\"m21 16-4 4-4-4\" /> <path d=\"M17 20V4\" /> <path d=\"m3 8 4-4 4 4\" /> <path d=\"M7 4v16\" />", "stack": "<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\" /> <path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\" /> <path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\" />"};
const KBD = l => `<span style="display:inline-flex;align-items:center;justify-content:center;gap:2px;height:100%"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d=\"M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3\" /></svg><span style="font:500 11px/11px Geist">${l}</span></span>`;
const svg = (p, cls = 'ico', extra = '') => `<svg class="${cls}" viewBox="0 0 24 24" ${extra}>${p.startsWith('M') ? `<path d="${p}"/>` : p}</svg>`;
const EXP0 = .9, EXP1 = 1.7, COL0 = 7.7, COL1 = 8.5;
const expandRaw = t => t < COL0 ? eio(seg(t, EXP0, EXP1)) : 1 - eio(seg(t, COL0, COL1));
let MOB = false;
// on phones the sidebar is a drawer: its content always shows the open menu, the drawer slides instead
const expandAt = t => MOB ? 1 : expandRaw(t);

function mkState(activeSteps, openSteps) {
  return t => {
    const a = track(activeSteps, t, .45), open = {};
    for (const id in openSteps) { const o = track(openSteps[id], t, .5); open[id] = o.v === o.from ? +o.v : (o.v ? eio(o.p) : 1 - eio(o.p)); }
    return { a: { from: a.from, to: a.v, p: eio(a.p) }, open, act: id => a.v === id };
  };
}
// shared frame
function base(o) {
  const card = el('div', 'card'); card.style.background = o.cardBg || '#111';
  if (o.img) { const f = A(card, 'fill'); f.style.backgroundImage = `url(ph/${o.img}.jpg)`; if (o.imgFilter) f.style.filter = o.imgFilter; card.__img = f; }
  const sb = el('div', 'sb'); sb.style.borderRadius = o.radius + 'px'; if (o.font) sb.style.fontFamily = o.font; sb.style.color = o.fg;
  const bg = A(sb, 'sbbg'); bg.style.cssText += o.sbBg;
  card.appendChild(sb);
  return { card, sb, bg };
}
// list of rows / labels / subs laid out top to bottom
function mkList(S, items, o) {
  S.items = []; S.map = {};
  items.forEach(r => {
    r.kind = r.kind || 'row'; let e;
    if (r.kind === 'label') e = A(S.sb, 'lbl', `<div class="t">${r.text}</div>` + (r.right || ''), o.labelCss || '');
    else if (r.kind === 'sub') e = A(S.sb, 'sub', (o.tree ? `<i class="tr" style="position:absolute;left:31px;top:0;bottom:0;width:1px;background:${o.tree}"></i>` : '') + r.html);
    else if (r.kind === 'gap') e = A(S.sb, '');
    else e = A(S.sb, 'row', (r.icon ? svg(r.icon, 'ico ri') : '') + `<div class="lb">${r.text}</div>` + (r.badge ? '<div class="bd"></div><i class="bdot"></i>' : '') + (r.kids ? svg(I.chev, 'ico chev') : '') + (r.right || ''));
    if (r.kind === 'label') { const t = e.querySelector('.t'); t.style.cssText = o.labelText; }
    if (r.kind === 'row') {
      const rh = o.rh; e.querySelector('.lb').style.cssText += `line-height:${rh}px;` + (o.rowText || '');
      const ic = e.querySelector('.ri'); if (ic) ic.style.top = (rh - 20) / 2 + 'px';
      const bd = e.querySelector('.bd'); if (bd) { bd.style.top = (rh - 20) / 2 + 'px'; bd.style.right = (r.kids ? 40 : 16) + 'px'; if (r.bdCss) bd.style.cssText += r.bdCss; else bd.style.cssText += o.bdCss || ''; e.querySelector('.bdot').style.top = (rh / 2 - 13) + 'px'; e.querySelector('.bdot').style.background = r.dotC || o.dotC || '#fff'; }
      const ch = e.querySelector('.chev'); if (ch) ch.style.top = (rh - 16) / 2 + 'px';
    }
    const R = { r, e, lb: e.querySelector('.lb'), bd: e.querySelector('.bd'), dot: e.querySelector('.bdot'), chev: e.querySelector('.chev'), t: e.querySelector('.t') };
    S.items.push(R); if (r.id) S.map[r.id] = R; if (r.init) r.init(R);
  });
  S.lo = o;
}
function layList(S, t, e, W, lab, y) {
  const o = S.lo, st = S.st, lx = (1 - lab) * -8;
  S.items.forEach(R => {
    const r = R.r; let h;
    if (r.kind === 'label') h = lerp(r.hc ?? o.lhc ?? 12, r.he ?? o.lhe ?? 30, e);
    else if (r.kind === 'sub') h = (r.sh || o.sh || 36) * e * (st.open[r.parent] || 0) * (r.vis ? r.vis(t) : 1);
    else if (r.kind === 'gap') h = lerp(r.hc ?? r.h, r.h, e);
    else h = o.rh * (r.vis ? r.vis(t) : 1);
    px(R.e, { top: y, width: W, height: Math.max(0, h) }); R.y = y; R.h = h; y += h;
    if (r.kind === 'label') { sO(R.t, lab); sT(R.t, `translateX(${lx}px)`); [...R.e.children].slice(1).forEach(c => sO(c, lab)); }
    else if (r.kind === 'sub') sO(R.e, cl(h / (r.sh || o.sh || 36)) * lab);
    else if (r.kind === 'row') {
      sO(R.lb, lab); sT(R.lb, `translateX(${lx}px)`);
      if (r.vis) sO(R.e, cl(r.vis(t)));
      if (R.bd) {
        const b = track(r.badge, t); rollInto(R.bd, b.from, b.v, b.p);
        const has = b.v !== '' ? (b.from === '' ? eo(b.p) : 1) : (b.from !== '' ? 1 - b.p : 0);
        sO(R.bd, lab * has); sT(R.bd, `scale(${(.6 + .4 * has + .18 * bump(t, r.bumpAt ?? -9, .5)).toFixed(3)})`); sO(R.dot, (1 - lab) * has);
      }
      if (R.chev) { sO(R.chev, lab * .7); sT(R.chev, `rotate(${(-90 + 90 * (st.open[r.id] || 0)).toFixed(1)}deg)`); }
      [...R.e.querySelectorAll('.rt')].forEach(c => sO(c, lab));
      const on = st.act(r.id); R.e.style.color = on ? o.fgA : o.fgI; const ri = R.e.querySelector('.ri'); if (ri && !r.icoKeep) ri.style.color = solid(on ? o.fgA : o.fgI, S.bgc);
    }
    if (r.draw) r.draw(R, t, e, W, lab);
  });
  return y;
}
// moving highlight between rows
function placePill(S, pill, o, W) {
  const a = S.st.a, RA = S.map[a.from], RB = S.map[a.to];
  const box = R => { const sub = R.r.kind === 'sub'; const h = sub ? o.psh : o.ph; return { y: R.y + ((sub ? (R.r.sh || S.lo.sh) : S.lo.rh) - h) / 2, h, l: sub ? o.subL : o.inset }; };
  const A1 = box(RA), B = box(RB), p = a.p;
  const l = lerp(A1.l, B.l, p);
  px(pill, { top: lerp(A1.y, B.y, p), height: lerp(A1.h, B.h, p), left: l, width: W - l - o.inset });
  return { y: lerp(A1.y, B.y, p), h: lerp(A1.h, B.h, p) };
}
const lights = (sb, sz, gap, cols) => { const d = []; for (let i = 0; i < 3; i++) d.push(A(sb, '', '', `width:${sz}px;height:${sz}px;border-radius:50%;background:${cols[i]}`)); return d; };
const placeLights = (d, y, x0, sz, gap) => d.forEach((x, i) => px(x, { top: y, left: x0 + i * (sz + gap) }));
const fadeX = (x, lab) => { sO(x, lab); sT(x, `translateX(${(1 - lab) * -8}px)`); };
const LIM = ['#ff5f57', '#febc2e', '#28c840'];
const pc = c => { if (c[0] === '#') { const h = c.length === 4 ? c.slice(1).split('').map(x => x + x).join('') : c.slice(1, 7); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1]; } const m = c.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] ?? 1]; };
const solid = (c, bg) => { if (!c || c === 'inherit') return c; const [r, g, b, a] = pc(c), [R2, G, B] = pc(bg); return a >= 1 ? c : `rgb(${Math.round(r * a + R2 * (1 - a))},${Math.round(g * a + G * (1 - a))},${Math.round(b * a + B * (1 - a))})`; };

/* =================================================================== */
/* 6 · Mira — personal planner, cool glass on pink petals               */
/* =================================================================== */
function C6() {
  const GR = '#38e07b';
  const S = base({ img: 'bgP', cardBg: '#e9c4c4', radius: 30, fg: '#fff', sbBg: 'background:linear-gradient(180deg,rgba(74,76,92,.86),rgba(60,62,76,.9));backdrop-filter:blur(28px) saturate(1.3);-webkit-backdrop-filter:blur(28px) saturate(1.3);box-shadow:0 40px 80px -30px rgba(90,40,50,.55),inset 0 0 0 1px rgba(255,255,255,.14),inset 0 1px 0 rgba(255,255,255,.18)' }); S.bgc = '#444659';
  const sb = S.sb;
  const L = lights(sb, 8, 6, LIM);
  const hd = A(sb, '', svg(I.chevL, 'ico', 'style="width:14px;height:14px"'), 'top:48px;width:16px;height:36px;border-radius:8px 0 0 8px;background:rgba(255,255,255,.12);display:grid;place-items:center;color:rgba(255,255,255,.8)');
  const ua = A(sb, 'av', '', 'left:10px;top:40px;width:44px;height:44px;background-image:url(ph/p5.jpg);box-shadow:0 0 0 2px rgba(255,255,255,.55)');
  const hl = A(sb, '', '<div class="gr" style="font-size:12px;line-height:16px;color:rgba(255,255,255,.6)">Good evening</div><div style="font-size:18px;line-height:22px;font-weight:600;letter-spacing:-.2px">Mira Volkova</div>', 'left:64px;top:43px');
  const dv = A(sb, '', '', 'left:12px;top:104px;height:1px;background:rgba(255,255,255,.12)');
  const cnt = (txt, n, id) => `<span class="tx" style="position:absolute;right:100%;top:0;padding-right:4px">${txt}:</span><b class="${id}" style="font-weight:600;color:#fff;display:inline-flex">${n}</b>`;
  const mkLbl = (html, right) => { const e = A(sb, '', html, 'font-size:12px;line-height:16px;color:rgba(255,255,255,.6)'); const r = right ? A(sb, '', svg(I.edit, 'ico', 'style="width:14px;height:14px"'), 'color:rgba(255,255,255,.55)') : null; return { e, r }; };
  const L1 = mkLbl(cnt('Menu', '6', 'c1')), L2 = mkLbl(cnt('Apps', '3', 'c2'), 1), L3 = mkLbl(cnt('Settings', '6', 'c3'), 1);
  const mark = A(sb, '', '', `left:0;width:4px;height:20px;border-radius:0 4px 4px 0;background:${GR};box-shadow:0 0 12px ${GR}`);
  const stack = ['p1', 'p2', 'p4', 'p6'].map((p, i) => `<i class="sa" style="position:absolute;top:0;right:${44 + i * 12}px;width:20px;height:20px;border-radius:50%;background:url(ph/${p}.jpg) center/cover;box-shadow:0 0 0 2px #4a4c5c"></i>`).join('');
  mkList(S, [
    { id: 'ov', icon: I.grid, text: 'Overview', right: `<div class="rt" style="top:10px;color:rgba(255,255,255,.6)">${svg(I.sliders)}</div>` },
    { id: 'pj', icon: I.folder, text: 'Projects' },
    { id: 'cal', icon: I.cal, text: 'Calendar', right: '<div class="rt pl" style="top:9px;width:22px;height:22px;border-radius:11px;background:rgba(255,255,255,.14);display:grid;place-items:center">' + svg(I.plus, 'ico', 'style="width:14px;height:14px;stroke-width:2.4"') + '</div>',
      draw(R, t) { const p = eio(seg(t, 2.5, 3.0)) * (1 - eio(seg(t, 4.6, 5.0))); const pl = R.e.querySelector('.pl'); sT(pl, `rotate(${p * 90}deg)`); pl.style.background = p > .5 ? GR : 'rgba(255,255,255,.14)'; pl.style.color = p > .5 ? '#123' : '#fff'; } },
    { id: 'ib', icon: I.mail, text: 'Inbox', badge: [[0, '4'], [3.8, '5'], [9.4, '4']], bumpAt: 3.8, bdCss: 'background:#ff453a;color:#fff;font-weight:600', dotC: '#ff453a', right: `<div class="rt" style="top:10px;right:0;width:120px;height:20px">${stack}</div>`,
      draw(R, t) { const p = eo(seg(t, 3.8, 4.3)) * (1 - eo(seg(t, 9.3, 9.8))); const s = R.e.querySelectorAll('.sa'); sO(s[3], p); sT(s[3], `scale(${.4 + .6 * p})`); } },
    { id: 'ac', icon: I.bell, text: 'Activity' },
    { id: 'bi', icon: I.bag, text: 'Billing' },
  ], { rh: 40, fgA: '#fff', fgI: 'rgba(255,255,255,.66)', rowText: 'font-size:14px;font-weight:500' });
  const dv2 = A(sb, '', '', 'left:12px;height:1px;background:rgba(255,255,255,.12)');
  const panel = A(sb, '', '', 'left:12px;border-radius:18px;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)');
  const tile = (bg, g) => `<i style="position:absolute;left:0;top:0;width:24px;height:24px;border-radius:7px;background:${bg};display:grid;place-items:center">${g}</i>`;
  const apps = [
    ['Boards', tile('linear-gradient(140deg,#4f8bff,#2a5bea)', '<svg width="14" height="14" viewBox="0 0 14 14"><rect x="2" y="2" width="4" height="10" rx="1.2" fill="#fff"/><rect x="8" y="2" width="4" height="6" rx="1.2" fill="#fff"/></svg>')],
    ['Huddle', tile('#fff', '<svg width="16" height="16" viewBox="0 0 16 16"><circle cx="5" cy="5" r="2.4" fill="#ff5b5b"/><circle cx="11" cy="5" r="2.4" fill="#ffc531"/><circle cx="5" cy="11" r="2.4" fill="#36c98e"/><circle cx="11" cy="11" r="2.4" fill="#4b8bff"/></svg>')],
    ['Notes hub', tile('linear-gradient(140deg,#8b7bff,#5a48e6)', '<svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="4" fill="none" stroke="#fff" stroke-width="2"/></svg>')],
    ['Canvas', tile('linear-gradient(140deg,#ffb04a,#ff6a2b)', '<svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 11L7 3l4 8z" fill="#fff"/></svg>')],
    ['Add new app', tile('rgba(255,255,255,.14)', svg(I.plus, 'ico', 'style="width:14px;height:14px;stroke-width:2.4"'))],
  ].map(([n, g], i) => { const e = A(sb, '', g + `<div class="an" style="position:absolute;left:36px;top:0;font-size:14px;line-height:24px;font-weight:500;color:${i === 4 ? 'rgba(255,255,255,.7)' : '#fff'}">${n}</div>`, 'left:20px;height:24px;width:200px'); return e; });
  const tray = A(sb, '', '', 'left:12px;border-radius:14px;background:rgba(0,0,0,.16);box-shadow:inset 0 0 0 1px rgba(255,255,255,.05)');
  const tsel = A(sb, '', '', 'width:32px;height:32px;border-radius:9px;background:rgba(255,255,255,.18);box-shadow:inset 0 1px 0 rgba(255,255,255,.15)');
  const tb = [I.doc, I.sort, I.user, I.pie, I.sun, I.bulb].map((p, i) => A(sb, '', svg(p, 'ico', 'style="width:18px;height:18px"') + (i === 2 ? '<i style="position:absolute;right:-3px;top:-3px;min-width:16px;height:16px;border-radius:8px;background:#ff453a;font:600 10px/16px Mono;text-align:center;color:#fff">6</i>' : ''), 'width:32px;height:32px;display:grid;place-items:center;color:rgba(255,255,255,.85)'));
  const cta = A(sb, '', '', 'left:12px;border-radius:22px;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.07)');
  const plus = A(sb, '', svg(I.plus, 'ico', 'style="width:22px;height:22px;stroke-width:2.6"'), 'width:48px;height:48px;border-radius:24px;background:radial-gradient(circle at 50% 35%,#6aa6ff,#2a6cff 60%,#1f55e0);display:grid;place-items:center;color:#fff;box-shadow:0 0 0 6px rgba(42,108,255,.16),0 0 30px rgba(42,108,255,.7),inset 0 1px 0 rgba(255,255,255,.5)');
  const ct = A(sb, '', '<div style="font-size:15px;line-height:20px;font-weight:600">Create new project</div><div style="font-size:12px;line-height:16px;color:rgba(255,255,255,.55);margin-top:2px">or use <span style="color:#ffb45a">invite link</span></div>', 'text-align:center;width:200px');
  S.stf = mkState([[0, 'pj'], [2.4, 'cal'], [4.6, 'ib'], [6.8, 'pj']], {});
  S.draw = t => {
    const e = expandAt(t), W = ev(lerp(WMIN, WMAX, e)), lab = eo(seg(e, .5, 1)); S.st = S.stf(t);
    px(sb, { width: W, left: (CW - W) / 2 });
    placeLights(L, 20, lerp(14, 16, e), 8, 6);
    px(hd, { left: W - 16 }); sO(hd, lab); fadeX(hl, lab); px(dv, { width: W - 24 });
    const placeL = (Lb, y) => { const tx = Lb.e.querySelector('.tx'), tw = tx.offsetWidth || 40, nw = Lb.e.offsetWidth || 8; px(Lb.e, { top: y, left: lerp((W - nw) / 2, 20 + tw, e) }); sO(tx, lab); if (Lb.r) { px(Lb.r, { top: y + 1, left: W - 34 }); sO(Lb.r, lab); } };
    placeL(L1, 120);
    const y = layList(S, t, e, W, lab, 146);
    const a = S.st.a, yA = S.map[a.from].y, yB = S.map[a.to].y; px(mark, { top: lerp(yA, yB, a.p) + 10 });
    px(dv2, { top: y + 10, width: W - 24 });
    // apps panel with Canvas sliding in
    const cv = eio(seg(t, 4.4, 4.9)) * (1 - eio(seg(t, 9.1, 9.6)));
    const k2 = track([[0, '3'], [4.4, '4'], [9.1, '3']], t, .5); rollInto(L2.e.querySelector('.c2'), k2.from, k2.v, k2.p);
    placeL(L2, y + 22);
    const py = y + 50, ph = 12 + 36 * (4 + cv), pl = lerp(8, 12, e); px(panel, { top: py, left: pl, width: W - 2 * pl, height: ph });
    let ay = py + 12; apps.forEach((ap, i) => { const v = i === 3 ? cv : 1; px(ap, { top: ay, left: lerp(20, 20, e) }); sO(ap, v); sT(ap, `scale(${.8 + .2 * v})`); sO(ap.querySelector('.an'), lab); ay += 36 * v; });
    // tray: row ↔ column
    placeL(L3, py + ph + 14);
    const ty = py + ph + 42, tl = lerp(8, 12, e), tw = W - 2 * tl, thh = lerp(8 + 3 * 32 + 2 * 4 + 8, 48, e);
    px(tray, { top: ty, left: tl, width: tw, height: thh });
    const gap = (W - 24 - 16 - 32) / 5, selI = sw([[0, 0], [5.4, 3], [9.2, 0]], t, .6);
    const pos = i => ({ x: lerp(16, 20 + i * gap, e), y: lerp(ty + 8 + i * 36, ty + 8, e) });
    tb.forEach((b, i) => { const p = pos(i); px(b, { left: p.x, top: p.y }); sO(b, i < 3 ? 1 : eo(seg(e, .55, 1))); });
    const s0 = pos(Math.floor(selI)), s1 = pos(Math.min(5, Math.floor(selI) + 1)), f = selI - Math.floor(selI);
    px(tsel, { left: lerp(s0.x, s1.x, f), top: lerp(s0.y, s1.y, f) }); sO(tsel, lerp(selI < .5 ? 1 : 0, 1, e));
    // CTA → glowing plus
    const cy = H - 12 - 116; px(cta, { top: cy, width: W - 24, height: 116 }); sO(cta, lab);
    const pr = bump(t, 6.3, .4); px(plus, { left: W / 2 - 24, top: lerp(H - 16 - 48, cy + 14, e) }); sT(plus, `scale(${1 - .08 * pr})`);
    plus.style.boxShadow = `0 0 0 ${6 + 10 * pr}px rgba(42,108,255,${.16 - .1 * pr}),0 0 ${30 + 20 * pr}px rgba(42,108,255,.7),inset 0 1px 0 rgba(255,255,255,.5)`;
    px(ct, { top: cy + 70, left: W / 2 - 100 }); sO(ct, lab);
  };
  return S;
}

/* ------------------------------------------------------------------ */
const cards = [C6()];
// C1 uses S.stf like the others
cards.forEach(S => S.card.querySelectorAll('*').forEach(x => { const b = x.getAttribute('style'); if (b && b.includes('ph/')) x.setAttribute('style', b.replace(/ph\/(\w+)\.jpg/g, (_, n) => PHOTO[n])); }));
document.body.className = 'grid';
cards.forEach(S => document.body.appendChild(S.card));
cards.forEach(S => S.card.querySelectorAll('.ico').forEach(x => { if (x.classList.contains('ri')) return; x.style.color = solid(getComputedStyle(x).color, S.bgc); }));
/* ---- phone app shell + drawer; fit on wider screens ---- */
const S0 = cards[0];
const BRAND = 'Mira Volkova';
const app = el('div'); app.id = 'app';
app.innerHTML = `<div class="abg"></div><div class="abar"><button class="burg" type="button" aria-label="Open menu"><i></i><i></i><i></i></button><div class="aname">${BRAND}</div></div><div class="askel"><b></b><i></i><i class="h2"></i><i></i><i></i></div>`;
document.body.prepend(app);
const scrim = el('div'); scrim.id = 'scrim'; document.body.appendChild(scrim);
const abg = app.querySelector('.abg'); abg.style.background = S0.card.style.background;
if (S0.card.__img) { abg.style.backgroundImage = S0.card.__img.style.backgroundImage; abg.style.filter = S0.card.__img.style.filter; }
app.style.setProperty('--sbc', `color-mix(in srgb, ${S0.bgc} 86%, transparent)`);
app.style.setProperty('--card', `color-mix(in srgb, ${S0.bgc} 50%, transparent)`);
const fitAll = () => {
  MOB = innerWidth < 600;
  document.body.classList.toggle('m', MOB); document.body.classList.toggle('fit', !MOB);
  if (!MOB) { const k = Math.min(1, (innerHeight - 48) / 1024, (innerWidth - 32) / 316); S0.card.style.transform = `translate(-50%,-50%) scale(${k})`; }
};
fitAll(); addEventListener('resize', () => { fitAll(); window.__render(curT); });
const placeDrawer = p => {
  const k = Math.min(1.1, (innerHeight - 24) / 880, innerWidth * .84 / 264), w = 264 * k;
  const x = 12 - 26 * k - (1 - p) * (w + 40);
  S0.card.style.transform = `translate(${x.toFixed(2)}px,${(12 - 72 * k).toFixed(2)}px) scale(${k.toFixed(4)})`;
  scrim.style.opacity = (p * .5).toFixed(3); scrim.style.pointerEvents = p > .5 ? 'auto' : 'none';
};
let curT = 0, auto = true, uP = 0, uTarget = 0, closedAt = 0;
window.__render = t => { curT = ((t % DUR) + DUR) % DUR; cards.forEach(S => S.draw(curT)); if (MOB) placeDrawer(expandRaw(curT)); };
// tap the burger: the menu opens by hand (content shown at 3.4 s, Sprints open); tap outside to close; the demo resumes after
app.querySelector('.burg').addEventListener('click', () => { auto = false; uP = expandRaw(curT); uTarget = 1; });
scrim.addEventListener('click', () => { if (!auto) { uTarget = 0; closedAt = 0; } });
const start = () => {
  if (TQ === 'rec') return;
  if (TQ != null) { window.__render(+TQ); return; }
  let t0 = performance.now(), last = t0;
  const loop = n => {
    const dt = Math.min(.05, (n - last) / 1000); last = n;
    if (auto) window.__render((n - t0) / 1000);
    else {
      uP += (uTarget - uP) * (1 - Math.exp(-dt * 12));
      cards.forEach(S => S.draw(3.4)); if (MOB) placeDrawer(eio(Math.min(1, Math.max(0, uP))));
      if (uTarget === 0 && uP < .004) { if (!closedAt) closedAt = n; if (n - closedAt > 1200) { auto = true; t0 = n; } }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};
document.fonts.ready.then(start);
})();
