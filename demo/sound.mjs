// The orchestra: real players, recorded one long note at a time (VSCO 2 Community Edition, public domain, band/LICENSE.txt). You play the trumpet. The others follow your notes, and join as your rhythm stays even.
import { OPEN, DROP, partial, part, shift, Band } from "./music.mjs";
const at = f => new URL("band/" + f, import.meta.url), files = fetch(at("notes.json")).then(r => r.json()).then(async all => { const { breath, ...rest } = all, load = (k, list, make) => Promise.all(list.map(async x => ({ ...make(x), bytes: await fetch(at(k + x[0] + ".mp3")).then(r => r.arrayBuffer()) })));
  return { ...Object.fromEntries(await Promise.all(Object.entries(rest).map(async ([k, l]) => [k, await load(k, l, ([note, ls, le]) => ({ note, ls, le }))]))), ...Object.fromEntries(await Promise.all(Object.entries(breath).map(async ([k, l]) => [k, await load(k, l, ([note, hz, shift, h = 1]) => ({ note, hz, shift, h }))]))) }; });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), nearest = (zones, n) => zones.reduce((a, z) => Math.abs(z.note - n) < Math.abs(a.note - n) ? z : a);

const HOP = 32;
function waves(data, hz, sr, h = 1) {      // where every wave of a recorded note begins, so another note can be laid exactly over it
  const n = data.length, w = Math.round(2 * sr / hz), step = 2 * Math.PI * hz * h / sr, out = new Float64Array(Math.ceil(n / HOP)), box = x => { const y = new Float32Array(n), half = w >> 1; let sum = 0; for (let i = 0; i < Math.min(n, half); i++) sum += x[i]; for (let i = 0; i < n; i++) { if (i + half < n) sum += x[i + half]; if (i - half - 1 >= 0) sum -= x[i - half - 1]; y[i] = sum; } return y; };
  let re = new Float32Array(n), im = new Float32Array(n), c = 1, s = 0; const cs = Math.cos(step), sn = Math.sin(step); for (let i = 0; i < n; i++) { re[i] = data[i] * c; im[i] = -data[i] * s; const q = c * cs - s * sn; s = c * sn + s * cs; c = q; } re = box(box(re)); im = box(box(im));
  let last = 0, turn = 0; for (let k = 0; k < out.length; k++) { const a = Math.atan2(im[k * HOP], re[k * HOP]) / (2 * Math.PI); if (k) turn += Math.round(last - a); last = a; out[k] = hz * k * HOP / sr + (a + turn) / h; }
  const k0 = Math.round(.06 * sr / HOP); for (let k = 0; k < k0; k++) out[k] = out[k0] - (k0 - k) * HOP * hz / sr; return out;      // the attack itself is played as it was recorded
}
function speaks(data, sr) {      // how far a note has opened up, from 0 to 1, over its first quarter second
  const n = Math.min(data.length, Math.round(.25 * sr)), w = Math.round(.012 * sr), full = (() => { let e = 0; const a = Math.round(.25 * sr), b = Math.min(data.length, Math.round(1.2 * sr)); for (let i = a; i < b; i++) e += data[i] ** 2; return Math.sqrt(e / (b - a)); })(), out = new Float32Array(Math.ceil(n / HOP) + 1).fill(1); let top = 0;
  for (let k = 0; k < out.length - 1; k++) { let e = 0; const a = Math.max(0, k * HOP - w), b = Math.min(data.length, k * HOP + w); for (let i = a; i < b; i++) e += data[i] ** 2; out[k] = top = Math.max(top, Math.min(1, Math.sqrt(e / (b - a)) / full)); } return out;
}
class Trumpet {      // also the French horn. The playing happens in breath.mjs; this passes the notes on
  constructor(ctx, out, { pan = 0, ...how } = {}) { this.ctx = ctx; this.how = how; this.out = ctx.createStereoPanner(); this.out.pan.value = pan; this.out.connect(out); }
  load(notes) { this.node = new AudioWorkletNode(this.ctx, "breath", { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { ...this.how, notes: notes.filter(z => !this.how.skip?.includes(z.note)).map(z => { const data = z.buffer.getChannelData(0); return { note: z.note, hz: z.hz, shift: z.shift, data, rise: speaks(data, z.buffer.sampleRate), theta: waves(data, z.hz, z.buffer.sampleRate, z.h) }; }) } }); this.node.connect(this.out); this.node.port.onmessage = e => this.now = e.data; }
  play(n, loud, hold, { t = this.ctx.currentTime, tongue = false, toward, beat, long = false } = {}) { this.node?.port.postMessage({ t, n: n - 2, loud, hold, tongue, toward, beat, long }); }
  stop(slow = .12, t = this.ctx.currentTime) { this.node?.port.postMessage({ t, stop: slow }); }
}
class Strings {      // one desk of a real section. The old note melts into the new one, and a note two chords share is simply held.
  constructor(ctx, out, pan, slide = 0) { this.ctx = ctx; this.slide = slide; const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(out); this.out = p; }
  to(n, slow = .2, t = this.ctx.currentTime) {
    if (!this.zones || n === this.pitch) return; const { ctx, now: old } = this, sound = n - 2, z = nearest(this.zones, sound), rate = 2 ** ((sound - z.note) / 12), s = ctx.createBufferSource(), g = ctx.createGain(), step = old ? clamp(this.pitch - n, -3, 3) * this.slide : 0;
    s.buffer = z.buffer; s.loop = true; s.loopStart = z.ls; s.loopEnd = z.le; s.playbackRate.setValueAtTime(rate * 2 ** (step / 12), t); s.playbackRate.setTargetAtTime(rate, t, .05); g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(1, t, slow); s.connect(g).connect(this.out); s.start(t, .4 + Math.random() * 2);
    if (old) { old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, slow * .9); old.s.stop(t + slow * 7); } this.now = { s, g }; this.pitch = n;
  }
}
export class Horn {
  constructor(ctx, how = {}) {
    this.ctx = ctx; const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, limit = ctx.createDynamicsCompressor(); limit.threshold.value = -9; limit.ratio.value = 4; limit.attack.value = .01; limit.release.value = .3; limit.connect(gain(.8, ctx.destination));
    const sr = ctx.sampleRate, n = sr * 4 | 0, air = ctx.createBuffer(2, n, sr), hall = ctx.createConvolver(), pre = ctx.createDelay(.1), thin = ctx.createBiquadFilter(), wet = gain(.6, limit); pre.delayTime.value = .024; thin.type = "highpass"; thin.frequency.value = 190;
    for (let c = 0; c < 2; c++) { const d = air.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / sr; y += (Math.random() * 2 - 1 - y) * (.1 + .5 * Math.exp(-t * 2)); d[i] = y * Math.exp(-t * 1.9) * Math.min(1, t / .018) * Math.min(1, (n - i) / (sr * .3)); } for (const [ms, a] of [[7, .5], [13, .42], [19, .38], [29, .3], [41, .24], [58, .18]]) d[(ms + c * 2.3) * sr / 1000 | 0] += a; } hall.buffer = air; pre.connect(thin).connect(hall).connect(wet);
    const bus = (dry, send) => { const g = gain(1); g.connect(gain(dry, limit)); g.connect(gain(send, pre)); return g; };
    this.lead = new Trumpet(ctx, bus(2.7, 1.1), { ...how, tell: true }); this.second = new Trumpet(ctx, bus(.62, .5), { pan: -.35, start: .4 }); this.keys = bus(.62, .4);
    this.breath = gain(0, bus(.95, .85)); this.low = gain(0, this.breath); this.inner = gain(0, this.breath); this.top = gain(0, this.breath); this.full = gain(0, this.breath);
    this.cello = new Strings(ctx, this.low, .3); this.pads = [.35, .15, -.15, -.35].map(p => new Strings(ctx, this.inner, p)); this.violin = new Strings(ctx, this.top, -.3, .35); this.above = new Strings(ctx, this.full, -.2, .3); this.under = new Strings(ctx, gain(.8, this.full), .3, .3); this.band = new Band(); this.ringing = new Set();
    this.ready = Promise.all([files, ctx.audioWorklet.addModule(new URL("breath.mjs", import.meta.url))]).then(([all]) => Promise.all(Object.entries(all).map(async ([k, list]) => [k, await Promise.all(list.map(async z => ({ ...z, buffer: await ctx.decodeAudioData(z.bytes.slice(0)) })))]))).then(Object.fromEntries).then(z => { this.lead.load(z.tpt); this.second.load(z.hrn); this.piano = z.pno; this.cello.zones = this.under.zones = z.vc; this.pads.forEach((p, i) => p.zones = i < 3 ? z.va : z.vn); this.violin.zones = this.above.zones = z.vn; });
  }
  fresh() { this.band = new Band(); }      // a new tune starts the parts from the same place, for everyone listening
  key(n, level, t = this.ctx.currentTime) { if (!this.piano) return; const { ctx } = this, z = nearest(this.piano, n - 2), s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = z.buffer; s.playbackRate.value = 2 ** ((n - 2 - z.note) / 12); g.gain.value = level; p.pan.value = clamp((n - 64) / 50, -.4, .4); s.connect(g).connect(p).connect(this.keys); s.start(t); this.ringing.add(g.gain); s.onended = () => this.ringing.delete(g.gain); }
  damp(t, slow = .18) { for (const g of this.ringing) { g.cancelScheduledValues(this.ctx.currentTime); g.setTargetAtTime(0, t, slow); } const g = this.breath.gain; g.setTargetAtTime(0, t, slow); }      // the piano's pedal comes up and the strings let go
  // the tune picks the partial (automatic tilt), the valves decide the note that comes out
  note(x, steady = 0, beat = 400) {
    const t = this.ctx.currentTime, s = Math.min(beat / 1000, 1.2), hold = Math.max(x.len * s, .45) + clamp(.6 * s, .35, .7), level = v => v ** 1.7 * (x.lean ? 1.08 : 1); this.end = t + hold; this.lead.play(x.n, level(x.loud), hold, { tongue: x.again || x.spot === x.slur.from, toward: level(x.toward), beat: Math.min(x.len * s, 4), long: x.len > 1 });      // each note lasts as long as it is written, and a little more so that the next one can join it. If no next one comes, you have stopped, and everybody stops with you.
    this.later?.forEach(clearTimeout); this.beneath(x.beats[0], x, steady, s); this.later = x.beats.slice(1).map((b, k) => setTimeout(() => this.beneath(b, x, steady, s), (k + 1) * s * 1000));      // under a long note the orchestra keeps moving, beat by beat
  }
  beneath(b, x, steady, s) {
    const t = this.ctx.currentTime, [low, horn, strings, violins, full] = [0, 1, 2, 3, 4].map(k => part(steady, k)), p = this.band.next(b), hold = Math.max(.1, this.end - t), peak = clamp((b.arc - .7) / .25, 0, 1), swell = 1.15 * b.arc ** 1.3;
    this.key(p.arp[0], .05 + .26 * b.arc); this.key(p.arp[1], (.02 + .2 * b.arc) * (.4 + .6 * low), t + s / 2);      // a flowing piano: the second note of each pair falls halfway to where you are likely to play next
    if (p.bass !== null) { this.key(p.bass, .3 + .15 * b.arc); if (full) this.key(p.bass + 12, .2 * full * b.arc); }
    if (p.bass !== null) this.cello.to(p.bass, .12); if (p.pads) p.pads.forEach((n, i) => this.pads[i].to(n, .2)); if (p.high !== null) this.violin.to(p.high, p.held ? .1 : .14);
    if (horn) this.second.play(p.second, horn * (.45 + .4 * b.arc), hold);
    this.above.to(x.n + 12, .07); this.under.to(x.n - 12, .08);      // at the peak the whole section takes up your tune, an octave above and an octave below you
    for (const [g, v] of [[this.low, (.2 + .3 * low) * swell], [this.inner, (.05 + .25 * strings) * swell], [this.top, .36 * violins * swell], [this.full, .4 * full * peak]]) g.gain.setTargetAtTime(v, t, .3);
    const g = this.breath.gain; g.cancelScheduledValues(t); g.setTargetAtTime(1, t, .25); this.damp(this.end);
  }
  wrong(x, held) { this.later?.forEach(clearTimeout); this.lead.play(OPEN[partial(x.n)] - DROP[held], .4, .7); this.second.stop(.05); }
  stop() { this.later?.forEach(clearTimeout); this.lead.stop(.1); this.second.stop(.1); const t = this.ctx.currentTime; this.breath.gain.cancelScheduledValues(t); this.damp(t, .12); }
  // When your turn is over the orchestra brings you home: F major, F minor, then C, with the top note held back and falling into place last. It grows with how steadily you played.
  finale(steady = 0) {
    const t = this.ctx.currentTime + .05, big = .55 + .45 * part(steady, 3), k = shift(this.band.key ?? 0), b = this.breath.gain; this.lead.stop(.5);
    for (const [g, v] of [[this.low, .5], [this.inner, .32], [this.top, .4], [this.full, 0]]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v * big, t, .35); g.gain.setTargetAtTime(v * big * 1.25, t + 1.5, .5); g.gain.setTargetAtTime(v * big * .75, t + 3.4, .9); } b.cancelScheduledValues(t); b.setTargetAtTime(1, t, .2); b.setTargetAtTime(0, t + 6.2, 1.1);
    const chords = [[0, 41, [57, 60, 64, 72], 81, 69], [1.55, 41, [56, 60, 65, 74], 80, 68], [3.25, 48, [55, 60, 67, 76], 86, 67]]; for (const [d, bass, pads, high, horn] of chords) { this.cello.to(bass + k, .16, t + d); pads.forEach((n, i) => this.pads[i].to(n + k, .24, t + d)); this.violin.to(high + k, .2, t + d); this.second.play(horn + k, .7 * big, d > 3 ? 3 : 1.7, { t: t + d }); this.key(bass + k, .42, t + d); pads.forEach((n, i) => this.key(n + k, .26, t + d + .16 * (i + 1))); }
    this.violin.to(84 + k, .22, t + 4.5); this.lead.play(76 + k, .55, 2.2, { t: t + 4.5 }); [72, 76, 79, 84, 88, 91].forEach((n, i) => this.key(n + k, .24 - i * .02, t + 4.5 + i * .19));
  }
  tick(high) { this.key(high ? 84 : 79, .3); }
}
