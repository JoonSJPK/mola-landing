// One breath through a real horn, made as soft and round as a flugelhorn. Each note is a recording of a real player holding that note, with the player's own vibrato, colour and wavering left alone. What this adds is the join:
// one wave runs underneath and never stops, and every recording is laid on it so its waves fall exactly on that one. In a slur the old recording hands over to the new one while both are in step,
// so you hear one trumpet change notes and never two at once. How real slurs behave: Dannenberg, Pellerin and Derenyi, "A Study of Trumpet Envelopes", 1998.
const STEP = 16, HOP = 32, smooth = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
class Breath extends AudioWorkletProcessor {
  constructor({ processorOptions: { notes, start = .04, fill = 1, glide = .018, warm = 1.8, open = 2.6, air = .05, wait = .3, deep = .13, tell = false } }) {
    super(); Object.assign(this, { notes, start, fill, glide, warm, open, air, wait, deep, tell, count: 0, join: fill, spin: 0, speed: 5, todo: [], voices: [], phase: 0, pitch: 60, from: 60, to: 60, tg: -9, size: 0, loud: 0, want: 0, gate: 0, hold: 0, slow: .1, off: true, amp: 0, low: 0, low2: 0, wave: 0 });
    this.port.onmessage = ({ data }) => { this.todo.push(data); this.todo.sort((a, b) => a.t - b.t); };
  }
  theta(z, p) { const k = Math.max(0, Math.min(z.theta.length - 2, p / HOP | 0)); return z.theta[k] + (z.theta[k + 1] - z.theta[k]) * (p / HOP - k); }
  rate(z, p) { const k = Math.max(0, Math.min(z.theta.length - 2, p / HOP | 0)); return Math.max(.9 * z.hz, Math.min(1.1 * z.hz, (z.theta[k + 1] - z.theta[k]) / HOP * sampleRate)) / sampleRate; }
  head(z, near) {      // a place close to "near" where this recording's wave is in step with ours
    const lap = Math.round(this.phase - z.shift - this.theta(z, near)); let p = near; for (let i = 0; i < 4; i++) p += (this.phase - z.shift - lap - this.theta(z, p)) / this.rate(z, p); return { p, lap, k: 1, old: null };
  }
  event(m) {
    if (m.stop) { this.hold = 0; this.slow = m.stop; this.off = true; return; }
    const i = this.notes.reduce((a, z, k) => Math.abs(z.note - m.n) < Math.abs(this.notes[a].note - m.n) ? k : a, 0), z = this.notes[i], fresh = !this.voices.length || this.amp < .03; this.want = this.base = m.loud; this.long = !!m.long; this.toward = m.toward ?? m.loud; this.beat = m.beat || 1; this.hold = m.t + m.hold; this.off = false; this.tg = m.t; this.join = m.tongue ? .16 : this.fill;      // under a slur the old note carries into the new one; where a slur begins the air stops for a moment and the note is spoken afresh
     this.speed = 4.9 + Math.random() * .4;
    if (fresh) { this.phase = this.theta(z, 0) + z.shift; this.voices = [{ z, w: 1, g: 0, h: this.head(z, 0) }]; this.pitch = this.from = this.to = m.n; this.size = 0; this.gate = 0; this.loud = m.loud; }
    else { this.from = this.pitch; this.to = m.n; this.size = Math.abs(m.n - this.pitch); for (const v of this.voices) v.was = v.w; this.voices.push({ z, w: 0, g: 0, h: this.head(z, (m.tongue ? 0 : this.start) * sampleRate) }); }
  }
  read({ data }, p) { const i = p | 0, f = p - i; if (i < 1) return data[0] * f; const a = data[i - 1], b = data[i], c = data[i + 1], d = data[i + 2]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }
  process(_, [[out]]) {
    for (let s = 0; s < out.length; s += STEP) {
      const t = currentTime + s / sampleRate, dt = STEP / sampleRate; while (this.todo.length && this.todo[0].t <= t + dt) this.event(this.todo.shift()); if (!this.voices.length) continue;
      const ease = (v, to, tc) => v + (to - v) * (1 - Math.exp(-dt / tc)), age = t - this.tg, late = t - this.hold;
      this.pitch = this.from + (this.to - this.from) * smooth(age / (this.glide + .0008 * this.size)); this.want = this.base + (this.toward - this.base) * Math.max(0, Math.min(1, age / this.beat)); this.loud = ease(this.loud, this.want, .06);      // a hairpin keeps growing or fading while a note is held
     
      this.gate = this.off ? ease(this.gate, 0, this.slow) : late < 0 ? ease(this.gate, 1, .02) : late < 3.5 ? ease(this.gate, .5, 1.6) : ease(this.gate, 0, .45); const amp = this.gate * this.loud * (1 + .5 * this.wave), top = this.voices.length - 1;
      // Every note keeps its own real beginning, which is what makes it sound like a trumpet. The note before it goes on underneath, in step, until the new one has fully spoken.
      const now = this.voices[top], risen = now.z.rise[Math.min(now.z.rise.length - 1, Math.max(0, now.h.p / HOP | 0))]; let sway = 0, all = 0; this.voices.forEach((v, i) => { v.w = i === top ? ease(v.w, 1, .003) : Math.min(v.w, ease(v.w, v.was * Math.max(0, 1 - risen) * this.join, .004)); all += v.w; }); this.voices.forEach(v => { sway += v.w / all * Math.max(.955, Math.min(1.045, this.rate(v.z, v.h.p) * sampleRate / v.z.hz)); });      // the player's own small wavering
      // Only half and whole notes sing: vibrato opens after the note has settled, and stops when the next one begins.
      const sing = this.long ? smooth((age - this.wait) / .7) : 0, held = sing * this.deep, turn = Math.sin(2 * Math.PI * (this.spin += dt * (this.speed + .35 * smooth((age - this.wait) / 2)))), step = 440 * 2 ** ((this.pitch + held * turn - 69) / 12) * (1 + (sway - 1) * (.6 - .45 * sing)) / sampleRate;
      for (const v of this.voices) {
        const z = v.z, end = z.data.length; if (!v.h.old && v.h.p > end - .16 * sampleRate) v.h = Object.assign(this.head(z, (.35 + Math.random() * .5 * Math.max(0, end / sampleRate - 1.3)) * sampleRate), { k: 0, old: v.h });
        const n = v.h, g0 = v.g, g1 = v.w * amp, run = h => (step + (this.phase - z.shift - h.lap - this.theta(z, h.p)) / 160) / this.rate(z, h.p), a = run(n), b = n.old && run(n.old); v.g = g1;
        for (let i = 0; i < STEP; i++) { let x = this.read(z, n.p); n.p += a; if (n.old) { x = x * n.k + this.read(z, n.old.p) * (1 - n.k); n.old.p += b; n.k += 1 / (.1 * sampleRate); if (n.k >= 1) { n.k = 1; n.old = null; } } out[s + i] += x * (g0 + (g1 - g0) * i / STEP); }
      }
      // A flugelhorn's wide, cone-shaped tube keeps the edge out of the sound: the higher harmonics fade early at every pitch, and only strong playing lets a little brass through.
      const cut = 350 + step * sampleRate * (this.warm + this.open * this.loud ** 2) * (1 + this.wave), c = 1 - Math.exp(-2 * Math.PI * cut / sampleRate); for (let i = s; i < s + STEP; i++) { this.low += (out[i] - this.low) * c; this.low2 += (this.low - this.low2) * c; out[i] = this.low2 + (out[i] - this.low2) * this.air; }
      this.wave = held * turn; this.sing = sing; this.turn = turn; this.phase += step * STEP; this.amp = amp; if (this.voices.length > 1) this.voices = this.voices.filter((v, i) => i === this.voices.length - 1 || v.w > .0004); if (this.gate < .0004 && (this.off || late > 1)) { this.voices = []; this.amp = 0; }
    }
    if (this.tell && this.count++ % 4 === 0) this.port.postMessage({ loud: this.voices.length ? this.loud * this.gate : 0, gate: this.voices.length ? this.gate : 0, sing: this.sing || 0, turn: this.turn || 0 });      // what is sounding right now, so the picture can show exactly that
    return true;
  }
}
registerProcessor("breath", Breath);
