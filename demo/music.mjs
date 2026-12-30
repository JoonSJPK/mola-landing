// The music, the fingerings and the scoring. The player's page, the stream and the server all use this one file, so they always agree.
// Notes are written pitch for a B-flat trumpet, as MIDI numbers. A set of valves is a number: valve 1 = 1, valve 2 = 2, valve 3 = 4.
const V = { 55: "13", 56: "23", 57: "12", 58: "1", 59: "2", 60: "", 61: "123", 62: "13", 63: "23", 64: "12", 65: "1", 66: "2", 67: "", 68: "23", 69: "12", 70: "1", 71: "2", 72: "", 73: "12", 74: "1", 75: "2", 76: "", 77: "1", 78: "2", 79: "", 80: "23", 81: "12", 82: "1" };
export const OPEN = [60, 67, 72, 76, 79, 84], DROP = [0, 2, 1, 3, 3, 5, 4, 6];      // open notes, and how many semitones each set of valves lowers them
const mask = v => [...v].reduce((m, c) => m | 1 << (c - 1), 0), FING = Object.fromEntries(Object.entries(V).map(([n, v]) => [n, mask(v)]));
export const words = m => m ? [1, 2, 3].filter(i => m & 1 << (i - 1)).join("-") : "open";
export const partial = n => OPEN.indexOf(n + DROP[FING[n]]);                  // which open note it belongs to: this is what tilt does on mola5
export const LEAD = 3000, PAUSE = 250;                                          // count-in, and how long you must hold the right valves after a wrong note, so drumming on the keys gets you nowhere
const random = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };

// ---- The harmony. b = bass, t = chord notes, c = colour notes the tune may rest on, no = notes that would clash. 0 is C, 11 is B.
const CHORDS = {
  C: { b: 0, t: [0, 4, 7], c: [2] }, Cadd9: { b: 0, t: [0, 2, 4, 7], c: [] }, "C/E": { b: 4, t: [0, 4, 7], c: [2] }, "C/G": { b: 7, t: [0, 4, 7], c: [2] }, C7: { b: 0, t: [0, 4, 7, 10], c: [2], no: [11] }, "G/B": { b: 11, t: [2, 7, 11], c: [], no: [5] },
  Am7: { b: 9, t: [0, 4, 7, 9], c: [11] }, "Am7/G": { b: 7, t: [0, 4, 7, 9], c: [11] }, "Em7/G": { b: 7, t: [2, 4, 7, 11], c: [], no: [0, 5] }, Em7: { b: 4, t: [2, 4, 7, 11], c: [], no: [0, 5] }, Fmaj7: { b: 5, t: [0, 4, 5, 9], c: [7] }, Dm7: { b: 2, t: [0, 2, 5, 9], c: [4] },
  Gsus: { b: 7, t: [0, 2, 5, 7], c: [], no: [11, 4] }, G7: { b: 7, t: [2, 5, 7, 11], c: [], no: [0] }, "G/F": { b: 5, t: [2, 7, 11], c: [5], no: [0] }, Fm6: { b: 5, t: [0, 2, 5, 8], c: [7], no: [4, 9, 11] }, E7: { b: 4, t: [2, 4, 8, 11], c: [], no: [7, 5, 0] }, "D7/F#": { b: 6, t: [0, 2, 6, 9], c: [4], no: [5, 7] }, "A7/C#": { b: 1, t: [1, 4, 7, 9], c: [], no: [0, 2] },
  "B7/D#": { b: 3, t: [3, 6, 9, 11], c: [], no: [2, 4, 5, 7] }, "G#dim": { b: 8, t: [2, 5, 8, 11], c: [], no: [7, 9] }, "F#dim": { b: 6, t: [0, 3, 6, 9], c: [], no: [5, 7, 4] }, "Db/F": { b: 5, t: [1, 5, 8], c: [], no: [0, 2, 4, 7, 9] }, Abmaj7: { b: 8, t: [0, 3, 7, 8], c: [10], no: [4, 9, 11] }, Bb: { b: 10, t: [2, 5, 10], c: [0], no: [9, 11, 4] },
};      // everything is written as if in C, then moved to the tune's own key
// How each note is spelled. A borrowed note is a sharp when its chord pulls up through it, and a flat when it sinks.
const DIA = [0, 2, 4, 5, 7, 9, 11], SHARP = { 1: 0, 3: 1, 6: 3, 8: 4, 10: 5 }, FLAT = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 }, FLATS = new Set(["C7", "Fm6", "Db/F", "Abmaj7", "Bb"]);
const KEYS = { 7: 4, 2: 1, 9: 5, 4: 2, 11: 6, 5: 3, 10: 6, 3: 2, 8: 5, 1: 1 };      // every key with one to five sharps or flats, and the letter it is named after
export const shift = key => key > 5 ? key - 12 : key;
function spell(n, key, chord, up) {
  const rel = (n - key + 120) % 12, deg = DIA.includes(rel) ? DIA.indexOf(rel) : (chord.t.includes(rel) ? !FLATS.has(chord.name) : up) ? SHARP[rel] : FLAT[rel];
  let letter = (deg + KEYS[key]) % 7, sign = (n - DIA[letter] + 126) % 12 - 6; if (Math.abs(sign) > 1 || sign && DIA.includes(n % 12)) { letter = DIA.includes(n % 12) ? DIA.indexOf(n % 12) : up ? SHARP[n % 12] : FLAT[n % 12]; sign = (n - DIA[letter] + 126) % 12 - 6; }      // no double sharps, E sharps or C flats
  return { sign, step: letter + 7 * ((n - sign - DIA[letter]) / 12 - 1) - 30 };
}
for (const [k, c] of Object.entries(CHORDS)) c.name = k;
export const signature = key => Array.from({ length: 7 }, (_, d) => { const letter = (d + KEYS[key]) % 7, n = key + DIA[d]; return [letter, (n - DIA[letter] + 126) % 12 - 6]; }).filter(x => x[1]).reduce((m, [l, x]) => ({ ...m, [l]: x }), {});      // which letters are always sharp or flat in this key
// ---- The pieces. Original. A plain name is a quarter note, :2 a half note, :4 a whole note. Written here as if in C and played in any key. Each is 16 bars and built the way sad film and anime music is:
// one small idea, said again and again while the chords underneath it change, so the same notes keep meaning something else; notes that lean on the beat and sigh down a step; chords that promise home and turn
// to A minor instead (F, G, E minor, A minor); a single climb to a high point about two thirds in; and near the end F major darkening to F minor, the note A sinking to A flat and then G, before the last C.
// [chords, melody, dynamics by bar with < and > for growing and fading]. Each bar is one slur.
const PIECES = [
  ["Fmaj7 G/F Em7 Am7 Fmaj7 G7 E7 Am7 Fmaj7 G7 Em7 Am7 Fmaj7 Fm6 C/G>G7 Cadd9>C",
   "C4 E4 A4 G4 | D4 G4 B4:2 | C5 B4:2 G4 | A4:2 E4:2 | C4 E4 A4 G4 | D4 G4 B4 D5 | E5:2 D5 G#4 | A4:4 | C5 A4 E5:2 | D5:2 B4 G4 | E4 B4 E5:2 | C5 B4 A4:2 | C4 E4 A4 G4 | C4 D4 Ab4:2 | G4:2 D4 B3 | C4:4", "1 p 5 mp < 7 mf 9 mf < 11 f > 13 p 15 pp"],
  ["Am7 Fmaj7 C/G G/B Am7 Fmaj7 Dm7 Gsus>G7 Fmaj7 G7 E7 Am7 Dm7 Fm6 C/G>G7 Cadd9>C",
   "E4 D4 C4 G4 | E4 D4 C4 A4 | E4 D4 C4 B4 | A4 G4 D4:2 | E4 D4 C4 G4 | E4 D4 C4 C5 | B4 A4:2 F4 | G4:4 | A4 G4 A4 C5 | B4 A4 B4 D5 | E5:2 D5 B4 | C5 B4 A4:2 | F4 E4 D4 A4 | Ab4 G4 F4:2 | E4:2 D4 B3 | C4:4", "1 p 5 mp > 8 p < 9 mp < 11 f > 13 mp > 15 pp"],
  ["Cadd9>C G/B Am7 Em7/G Fmaj7 C/E Dm7 Gsus>G7 Am7 Em7/G Dm7 E7 Am7>Am7/G Fmaj7>Fm6 C/G>G7 Cadd9>C",
   "G4:2 D4 E4 | G4:2 B3 D4 | G4 C4 B3 C4 | E4:4 | A4:2 D4 E4 | G4:2 D4 E4 | F4:2 C4 D4 | C4 D4 B3:2 | C5 A4 G4 A4 | B4 G4 E4 G4 | A4 F4 D4 F4 | G#4 B4 D5:2 | C5 B4 A4:2 | G4 C5 Ab4:2 | G4:2 D4 B3 | C4:4", "1 p 5 mp > 8 p 9 mp < 12 f > 14 mp > 16 pp"],
  ["Fmaj7 Fm6 C/G A7/C# Dm7 G7 Em7 Am7>C7 Fmaj7 Fm6 C/G A7/C# Dm7 Fm6 C/G>G7 Cadd9>C",
   "A4:2 C4 E4 | Ab4:2 C4 D4 | G4:2 C4 D4 | E4 C#4 E4:2 | A4 G4 D4 F4 | G4 F4 D4:2 | E4 G4 B4:2 | C5 A4 Bb4 G4 | A4:2 C4 E4 | Ab4:2 C4 D4 | G4 C5 E5:2 | C#5 A4 G4:2 | F4 A4 C5:2 | D5 C5 Ab4 F4 | E4:2 D4 F4 | E4:2 C4:2", "1 p 5 mp 7 mp < 9 mf 10 mp < 11 f > 13 mf > 15 p 16 pp"],
  ["Am7 Em7/G Fmaj7 C/E Dm7 Am7 Fmaj7 E7 Am7 Em7/G Fmaj7 C/E Dm7 Fm6 C/G>G7 Cadd9>C",
   "A3 E4 D4 C4 | G3 D4 C4 B3 | A3 C4 F4 A4 | G4:2 E4:2 | D4 A4 G4 F4 | E4 C5 B4 A4 | C5:2 A4 F4 | B4:2 A4 G#4 | A4 E5 D5 C5 | G4 D5 C5 B4 | A4 C5 E5:2 | G4:4 | F4 C5 B4 A4 | Ab4:2 F4 D4 | E4:2 D4 G4 | C4:4", "1 pp 3 p < 6 mp 8 mp < 9 f 11 f > 13 mp > 15 p 16 pp"],
  ["C Em7/G Fmaj7 Fm6 C/E A7/C# Dm7 Gsus>G7 Fmaj7 G7 Em7 Am7 Dm7 Fm6 C/G>G7 Cadd9>C",
   "E4 B4 A4 G4 | E4 B4 G4:2 | E4 C5 B4 A4 | D4 C5 Ab4:2 | E4 B4 A4 G4 | E4 C#5 B4 A4 | F4 D5 C5 A4 | C5:2 B4:2 | A4 E5 D5 C5 | B4 D5 C5 B4 | G4 D5 B4:2 | A4:4 | D4 A4 G4 F4 | D4 Ab4 G4:2 | E4:2 D4 B3 | C4:4", "1 p 2 pp 3 mp 4 p 5 mp < 7 mf 9 f > 12 mp 13 p 14 pp 15 p 16 pp"],
  ["C/E Fmaj7 Em7 Am7 Dm7 G7 C/E C7 Fmaj7 Fm6 C/G Am7 Dm7 Fm6>G7 Am7>Fm6 Cadd9>C",
   "E4 G4 D4 C4 | A3 C4 E4:2 | B3 D4 G4 E4 | C4:4 | F4 A4 E4 D4 | B3 D4 F4:2 | D4 C4 G4:2 | C4 E4 Bb4:2 | A4 C5 A4 G4 | Ab4 C5 Ab4 G4 | E4 C5 E5:2 | C5:2 G4 E4 | D4 F4 A4 C5 | Ab4 F4 D4 B3 | C4 E4 Ab4:2 | G4:2 C4:2", "1 pp 5 p < 8 mp 9 mf 10 p < 11 f > 13 mf > 15 p 16 pp"],
  ["Fmaj7 E7 Am7 C7 Fmaj7 E7 Am7 D7/F# Fmaj7 G7 Em7 Am7 Dm7 Fm6 C/G>G7 Cadd9>C",
   "C5:2 E4 G4 | B4:2 D4 E4 | C4 E4 A4 B4 | C5 Bb4 G4:2 | C5:2 E4 G4 | B4:2 E4 G#4 | A4 E4 C4:2 | F#4 A4 D5:2 | E5 C5 A4 G4 | D5 B4 G4 F4 | E4 G4 B4:2 | C5:4 | F4 A4 C5 E5 | D5 C5 Ab4:2 | G4 E4 D4:2 | C4:4", "1 mp > 3 p 5 mp > 7 p < 9 f > 11 mp < 13 mf > 15 p 16 pp"],
];
const read = t => { const [, l, a, o] = t.match(/([A-G])([#b]?)(\d)/); return DIA["CDEFGAB".indexOf(l)] + (a === "#") - (a === "b") + 12 * o + 12; };
const LEVEL = { pp: .4, p: .48, mp: .6, mf: .76, f: 1 };
for (const x of PIECES) {
  x[0] = x[0].split(" ").map(b => b.includes(">") ? b.split(">") : [b, b]); let beat = 0; x[1] = x[1].split(/[ |]+/).map(w => { const [name, l = "1"] = w.split(":"), q = { n: read(name), len: +l, beat }; beat += q.len; return q; }); const marks = [...x[2].matchAll(/(\d+) ([pmf]+)( [<>])?/g)].map(m => ({ at: (m[1] - 1) * 4, name: m[2], hair: m[3]?.trim() }));
  x[2] = Array.from({ length: 64 }, (_, i) => { const k = marks.findLastIndex(m => m.at <= i), m = marks[k], n = marks[k + 1], a = LEVEL[m.name]; return { level: m.hair && n ? a + (LEVEL[n.name] - a) * (i - m.at) / (n.at - m.at) : a, mark: m.at === i ? m.name : null, hair: m.hair ? { sign: m.hair, from: m.at, to: n.at - 1 } : null }; });      // by beat
}
export class Song {
  constructor(seed) { this.r = random(seed); this.notes = []; this.bars = []; this.bag = []; }
  at(i) { while (this.notes.length <= i + 1) this.tune(); return this.notes[i]; }
  bar(k) { while (this.bars.length <= k) this.tune(); return this.bars[k]; }      // the numbers of the notes in one bar, counted from the very first
  tune() {
    if (!this.bag.length) { const all = PIECES.map((_, i) => i).filter(i => i !== this.piece); while (all.length) this.bag.push(...all.splice(Math.floor(this.r() * all.length), 1)); } this.piece = this.bag.pop();      // every piece once before any comes back
    // The key: low enough to be warm, and one where few notes in a row share a fingering.
    const [chords, score, dynamics] = PIECES[this.piece], line = score.map(q => q.n), end = this.notes.at(-1)?.n, keys = Object.keys(KEYS).map(Number).filter(k => k !== this.key).flatMap(key => [shift(key), shift(key) + 12, shift(key) - 12].map(up => {
      const n = line.map(x => x + up), low = Math.min(...n), high = Math.max(...n); if (low < 55 || high > 80) return null; let same = !FING[n[0]] && end === undefined ? 9 : 0; n.forEach((x, i) => { const b = i ? n[i - 1] : end; if (b !== undefined && FING[b] === FING[x]) same += FING[x] ? 1 : 3; }); return { key, n, same };
    })).filter(Boolean), least = Math.min(...keys.map(k => k.same)), good = keys.filter(k => k.same <= least + 3), { key, n, same } = good[Math.floor(this.r() * good.length)]; this.key = key; this.same = same;
    const first = this.notes.length, base = this.bars.length; for (let b = 0; b < 16; b++) this.bars.push(score.flatMap((q, i) => q.beat >> 2 === b ? [first + i] : []));
    n.forEach((x, i) => { const { len, beat: at } = score[i], bar = at >> 2, beat = at % 4, chord = CHORDS[chords[bar][beat >> 1]], tone = chord.t.concat(chord.c).includes((x - key + 120) % 12), d = dynamics[at], prev = i ? n[i - 1] : end, mine = this.bars[base + bar];
      const beats = Array.from({ length: len }, (_, k) => ({ n: x, key, bar, beat: beat + k, chord: chords[bar][beat + k >> 1], then: chords[bar][1], arc: dynamics[at + k].level }));      // what the orchestra does under each beat of it
      this.notes.push({ n: x, v: FING[x], len, key, ...spell(x, key, chord, (n[i + 1] ?? 0) > x), chord: chord.name, beats, beat, bar, gbar: base + bar, tone, lean: beat % 2 === 0 && !tone, arc: d.level, loud: d.level, toward: d.hair && dynamics[at + len] ? dynamics[at + len].level : d.level, mark: d.mark, hair: d.hair, spot: i, slur: { from: mine[0] - first, to: mine.at(-1) - first }, again: prev !== undefined && FING[prev] === FING[x] }); });
  }
}
// ---- The orchestra. Every part is its own line: it keeps notes the chords share, moves the shortest way to the rest, and does not run in bare fifths or octaves with the bass.
const near = (pcs, lo, hi) => { const out = []; for (let p = lo; p <= hi; p++) if (pcs.includes(p % 12)) out.push(p); return out; }, least = (list, cost) => list.reduce((a, p) => cost(p) < cost(a) ? p : a, list[0]);
export class Band {
  constructor() { Object.assign(this, { bass: 48, pads: [55, 60, 67, 72], second: 62, high: 79, owed: 0, chord: "", tune: 0, moved: false }); }
  voices(pcs, bass, reach = 7) {      // violas and second violins, spread wide so the sound is warm and not muddy
    let best = this.pads, low = Infinity; const old = this.pads, from = old.map((p, i) => near(pcs, Math.max(52, p - reach), Math.min(78, p + reach)));
    for (const a of from[0]) if (a - bass > 3) for (const b of from[1]) if (b - a > 1) for (const c of from[2]) if (c - b > 1) for (const d of from[3]) if (d - c > 1) {
      const now = [a, b, c, d]; if (pcs.some(q => !now.some(p => p % 12 === q))) continue; let cost = Math.abs(a - 56) * .2 + Math.abs(d - 73) * .2 + (b - a < 3 ? 3 : 0) + (c - b < 3 ? 3 : 0) + (d - c < 3 ? 3 : 0) + (a - bass < 6 ? 2 : 0);
      now.forEach((p, i) => { const m = p - old[i]; cost += Math.abs(m) + (Math.abs(m) > 4 ? 2 : 0); if (m && bass !== this.bass && [0, 7].includes((p - bass) % 12) && (p - bass) % 12 === (old[i] - this.bass + 120) % 12 && m * (bass - this.bass) > 0) cost += 4; if (p % 12 === bass % 12 && pcs.length > 3) cost += .5; });
      if (cost < low) { low = cost; best = now; }
    }
    return low === Infinity && reach < 14 ? this.voices(pcs, bass, 14) : best;
  }
  next(x) {
    const key = x.key, move = q => (q + key) % 12, C = CHORDS[x.chord], c = { b: move(C.b), t: C.t.map(move), no: C.no?.map(move) }, out = { bass: null, pads: null, high: null, held: false }, change = x.chord !== this.chord || x.key !== this.key || x.beat === 0 && x.bar === 0; this.chord = x.chord; this.key = key;
    if (change) { const b = least(near([c.b], 40, 51), p => Math.abs(p - this.bass) + Math.abs(p - 47) * .15); this.pads = this.voices(c.t, b); this.bass = b; out.bass = b; out.pads = this.pads; }
    // First violins: their own tune, one or two notes a bar. When a chord changes under them they hold on, and if the held note now aches against it, it falls a step to where it belongs.
    if (x.beat % 2 === 0) {
      const aim = 73 + 13 * x.arc, up = Math.sign(x.n - this.tune), go = list => least(list, p => { const m = p - this.high; return Math.abs(m) * .9 + (m ? 0 : this.moved ? 0 : 2.2) + Math.abs(p - aim) * .55 + (m && Math.sign(m) === up ? .8 : 0) + (p % 12 === x.n % 12 ? 1.2 : 0) + (p % 12 === c.b ? .6 : 0) - (x.then === "Fm6" && x.chord === "Fmaj7" && p % 12 === move(9) ? 14 : 0) - (x.chord === "Fm6" && p % 12 === move(8) && this.high % 12 === move(9) ? 14 : 0); });
      const was = this.high; if (this.owed) { this.high = c.t.includes(this.owed % 12) ? this.owed : go(near(c.t, 72, 90)); this.owed = 0; }
      else if (change && !c.t.includes(this.high % 12) && !c.no?.includes(this.high % 12)) { const fall = [1, 2].map(d => this.high - d).find(p => c.t.includes(p % 12)); if (fall && x.beat === 0) { this.owed = fall; out.held = true; } else this.high = go(near(c.t, 72, 90)); }
      else this.high = go(near(c.t, 72, 90)); this.moved = this.high !== was; this.tune = x.n; out.high = this.high;
    }
    // The French horn sings thirds and sixths under the tune, and holds still while the tune leans and resolves.
    const under = near(c.t, x.n - 9, x.n - 3); if (under.length && (x.beat % 2 === 0 || Math.abs(x.n - this.second) < 3 || x.n < this.second)) { this.second = least(under, p => { const gap = x.n - p; return Math.abs(p - this.second) * .35 + ({ 3: 0, 4: 0, 8: 0, 9: 0, 5: 1.2, 7: 1.6, 6: 2.2 }[gap] ?? 3) + (p !== this.second && gap === this.gap && gap === 7 ? 4 : 0); }); this.gap = x.n - this.second; }
    out.second = this.second; out.arp = [[0, 1], [2, 3], [2, 1], [3, 2]][x.beat].map(i => this.pads[i]); return out;
  }
}
export const PARTS = [1, 6, 11, 16, 21], FULL = 27, part = (steady, k) => Math.max(0, Math.min(1, (steady - PARTS[k]) / 6));      // when cellos, French horn, strings, first violins and the full orchestra come in, each swelling over six notes

// One person's turn. Hold the right valves and the next note comes at once. Passing through a valve on the way is fine; a valve that has no business there is a wrong note.
// It also listens to how even the rhythm is, at any speed. Even notes build up "steady", which brings in the harmony; a stumble or a pause takes some away.
export class Run {
  constructor(song, limit = 0) { Object.assign(this, { song, limit: limit || Infinity, i: 0, held: 0, prev: 0, lock: 0, wrong: 0, on: false, last: 0, steady: 0, gaps: [], beat: 400 }); }
  hit(t) {
    if (this.i) {
      const long = this.song.at(this.i - 1).len, gap = (t - this.last) / long, off = this.gaps.length ? Math.abs(Math.log(gap / this.beat)) : 0;
      this.steady = Math.max(0, Math.min(FULL, this.steady + (gap > 2000 ? -9 : off < .32 ? 1 : off < .55 ? 0 : off < .9 ? -3 : -6)));
      this.gaps = [...this.gaps, gap].slice(-5); this.beat = [...this.gaps].sort((a, b) => a - b)[this.gaps.length >> 1];
    }
    this.i++; this.prev = this.held; this.last = t; return "note";
  }
  tick(t) {
    if (t < 0) return; if (!this.on) { this.on = true; this.prev = this.held; if (this.held === this.song.at(0).v) return this.hit(0); }
    if (this.lock && t >= this.lock) { const at = this.lock; this.lock = 0; if (at < this.limit && this.held === this.song.at(this.i).v) return this.hit(at); this.prev = this.held; }
  }
  push(t, v) {
    const early = this.tick(Math.min(t, this.limit)); if (t >= this.limit) return early; this.held = v; if (t < 0) return early; if (this.lock) { this.lock = t + PAUSE; return early; } const want = this.song.at(this.i).v;
    if (this.i && want === this.prev && v !== want && !(want && v & ~want)) return early;      // same fingering twice: let go and press again, or tap any key when it is open
    if (v === want) return this.hit(t); if ((v ^ this.prev) & ~(want ^ this.prev)) { this.wrong++; this.lock = t + PAUSE; this.prev = v; return "wrong"; } return early;
  }
  score(help) { return help ? Math.floor(this.i / 2) : this.i; }
}
