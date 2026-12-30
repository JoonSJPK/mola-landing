// Draws one row of quarter notes, with the tune's key signature after the clef as in any real music. A note the signature changes also carries its sharp or flat in pale ink, as a reminder.
// Only a note from outside the key gets a full, dark sign. Slurs show which notes to join in one breath, and the letters and hairpins below show how loud. Notes already played fade, the one to play now is gold, a wrong one flashes red.
import { words, PARTS, part, signature } from "./music.mjs";
const SIGN = {      // drawn, not typed, so they look the same on every phone
  1: "M-1.7 -7.6V8.4M1.7 -8.4V7.6M-3.6 -1.6L3.6 -4M-3.6 4L3.6 1.6", 0: "M-1.8 -9V4L1.8 2.7M1.8 9V-4L-1.8 -2.7", [-1]: "M-2.2 -11V4.2C.6 2.6 3 .6 2.9 -1.6C2.8 -3.6 .2 -3.6 -2.2 -1.1",
};
const Y = s => 62 - 4 * s, SHARPS = [8, 5, 9, 6, 3, 7, 4], FLATS = [4, 7, 3, 6, 2, 5, 1];      // where the signature's sharps and flats sit, in their usual order
const oval = (cx, cy, rx, ry, turn) => "M" + Array.from({ length: 30 }, (_, i) => { const a = i * Math.PI / 15, c = Math.cos(turn), s = Math.sin(turn), x = rx * Math.cos(a), y = ry * Math.sin(a); return `${(cx + x * c - y * s).toFixed(1)} ${(cy + x * s + y * c).toFixed(1)}`; }).join("L") + "Z";
const head = (len, x, y) => len === 1 ? `<path class="ink" d="${oval(x, y, 5.4, 3.9, -.31)}"/>` : len === 2 ? `<path class="ink" d="${oval(x, y, 5.6, 4, -.31)}${oval(x, y, 4.7, 1.9, -.55)}"/>` : `<path class="ink" d="${oval(x, y, 7.6, 4.1, 0)}${oval(x, y, 3.9, 2.7, .95)}"/>`;      // quarter, half, whole
export function drawRow(song, first, bars, { help = false, bar = 150, tempo = 0 } = {}) {      // first: number of the first bar, counted from the very beginning
  const list = Array.from({ length: bars }, (_, b) => song.bar(first + b).map(i => ({ i, b, x: song.at(i) }))).flat(), key = list[0].x.key, sig = signature(key), count = Object.keys(sig).length, sharp = Object.values(sig)[0] > 0, HEAD = 64 + count * 8, W = HEAD + bar * bars, H = 126, X = (b, beat) => HEAD + bar * (b + (beat + .5) / 4); let marks = {}, last = -1, out = [0, 2, 4, 6, 8].map(s => `<path d="M0 ${Y(s)}H${W}"/>`).join("") + `<text x="2" y="62" class="clef">𝄞</text>` + (sharp ? SHARPS : FLATS).slice(0, count).map((s, i) => `<path class="sign" transform="translate(${42 + i * 8} ${Y(s)})" d="${SIGN[sharp ? 1 : -1]}"/>`).join("");
  if (tempo) out += [46, 62].map(y => `<text class="time" x="${51 + count * 8}" y="${y}">4</text>`).join("") + `<path class="ink" d="${oval(37, 4, 4, 2.9, -.31)}"/><path class="stem" d="M40.6 4V-14"/><text class="tempo" x="45.5" y="7">= ${tempo}</text>`;      // the top row says how to count and how fast
  for (let b = 1; b <= bars; b++) out += `<path class="stem" d="M${HEAD + bar * b - .6} ${Y(8)}V${Y(0)}"/>`;
  for (const { i, b, x } of list) {
    const s = x.step, y = Y(s), c = X(b, x.beat), down = s >= 4, sx = down ? c - 4.9 : c + 4.9, wide = x.len === 4 ? 11 : 9; let g = ""; if (b !== last) { marks = {}; last = b; }
    const usual = sig[(s + 30) % 7] ?? 0, now = marks[s] ?? usual; if (x.sign !== now || x.sign) g += `<path class="sign${x.sign === now ? " pale" : ""}" transform="translate(${c - (x.len === 4 ? 14.5 : 12.5)} ${y})" d="${SIGN[x.sign]}"/>`; marks[s] = x.sign;
    for (let l = -2; l >= s; l -= 2) g += `<path d="M${c - wide} ${Y(l)}h${2 * wide}"/>`; for (let l = 10; l <= s; l += 2) g += `<path d="M${c - wide} ${Y(l)}h${2 * wide}"/>`;
    g += head(x.len, c, y) + (x.len < 4 ? `<path class="stem" d="M${sx} ${y}V${y + (down ? 27 : -27)}"/>` : ""); if (help) g += `<text class="help" x="${c}" y="122">${words(x.v)}</text>`; if (x.again) g += `<text class="help hint" x="${c}" y="${Math.max(y, 62) + (down ? 36 : 14)}">press again</text>`;
    out += `<g data-i="${i}">${g}</g>`;
  }
  // slurs and dynamics
  const all = list.map(({ b, x }) => { const y = Y(x.step), down = x.step >= 4; return { x, cx: X(b, x.beat), y, down, top: down || x.len === 4 ? y - 8 : y - 31, low: down && x.len < 4 ? y + 31 : y + 8 }; }), n1 = v => +v.toFixed(1);
  all.forEach(({ x, cx }, a) => { if (x.spot !== x.slur.from || x.slur.to === x.slur.from) return;
    const set = all.slice(a, a + x.slur.to - x.slur.from + 1), over = set.some(q => q.down), dir = over ? -1 : 1, edge = q => over ? q.top : q.low, x0 = cx, x1 = set.at(-1).cx, y0 = edge(set[0]), y1 = edge(set.at(-1)); let h = 8; const line = (u, h) => (1 - u) * y0 + u * y1 + dir * h * 4 * u * (1 - u) * .75;
    while (h < 40 && set.some((q, i) => i && i < set.length - 1 && (line((q.cx - x0) / (x1 - x0), h) - edge(q)) * dir < 1)) h += 1;
    const p = d => [x0 + (x1 - x0) * .28, y0 + (y1 - y0) * .28 + dir * (h + d), x0 + (x1 - x0) * .72, y0 + (y1 - y0) * .72 + dir * (h + d)].map(n1), [e, f, g, i] = p(0), [j, k, l, m] = p(2.4); out += `<path class="slur" d="M${n1(x0)} ${n1(y0)}C${e} ${f} ${g} ${i} ${n1(x1)} ${n1(y1)}C${l} ${m} ${j} ${k} ${n1(x0)} ${n1(y0)}Z"/>`; });
  const start = list[0].x.bar * 4, end = start + bars * 4, place = q => HEAD + bar * (q - start) / 4, seen = new Set(); let after = 0;
  for (const { x, cx } of all) {
    if (x.mark) out += `<text class="dyn" x="${n1(cx - 6)}" y="104">${x.mark}</text>`; if (!x.hair || seen.has(x.hair.from)) continue; seen.add(x.hair.from);
    const { sign, from, to } = x.hair, a = Math.max(from, start), b = Math.min(to + 1, end), open = q => 5 * (sign === "<" ? (q - from) / (to + 1 - from) : 1 - (q - from) / (to + 1 - from)), l = place(a) + (x.mark ? 15 + 10.5 * x.mark.length : 6), r = place(b) - 6, u0 = open(a), u1 = open(b); out += `<path class="hair" d="M${n1(l)} ${n1(100 - u0)}L${n1(r)} ${n1(100 - u1)}M${n1(l)} ${n1(100 + u0)}L${n1(r)} ${n1(100 + u1)}"/>`;
  }
  return `<svg viewBox="0 -15 ${W} ${H + 15}" aria-hidden="true">${out}</svg>`;
}
export const mark = (el, run) => { for (const g of el.querySelectorAll("g")) { const k = +g.dataset.i; g.classList.toggle("done", k < run.i); g.classList.toggle("on", k === run.i); g.classList.toggle("bad", k === run.i && run.lock > 0); } };
// five short bars that fill as the band joins in
export const band = (el, steady) => { if (!el.children.length) { for (const _ of PARTS) el.append(document.createElement("i")); el.append(document.createElement("span")); } [...el.querySelectorAll("i")].forEach((b, k) => b.style.setProperty("--f", part(steady, k))); const text = steady >= PARTS.at(-1) + 6 ? "Full band" : "Play evenly to add harmony"; if (el.lastChild.textContent !== text) el.lastChild.textContent = text; };
export const INK = `svg path{stroke:currentColor;stroke-width:.8;fill:none}svg .stem{stroke-width:1.3}svg .pale{opacity:.38}svg .sign{stroke-width:1.25;stroke-linecap:round;stroke-linejoin:round}svg ellipse,svg text{fill:currentColor}svg .clef{font:46px "Noto Music","Apple Symbols",serif}svg .help{font:500 9.5px "Familjen Grotesk",sans-serif;text-anchor:middle}svg .ink{fill:currentColor;stroke:none;fill-rule:evenodd}svg .slur{fill:currentColor;stroke-width:.5}svg .hair{stroke-width:1;stroke-linecap:round}svg .dyn{font:italic 700 15px "Times New Roman",Times,serif}svg .time{font:700 24px "Times New Roman",Times,serif;text-anchor:middle}svg .tempo{font:13px "Times New Roman",Times,serif}svg .hint{opacity:0}svg g.on .hint{opacity:1}svg g.done{opacity:.2}svg g.on{color:var(--now)}svg g.bad{color:#c22d1c}`;
