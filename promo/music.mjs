// Synthesizes the promo's background music (original, generated here: no samples, no licences)
// and writes promo/music.wav: 42 s, 44.1 kHz stereo, 120 BPM in A minor (Am F C G).
// Bars start at 0.6 s so the drop lands on 12.6 s, where the product shots begin.
//   0.0–4.6   intro: pad and a soft pluck
//   4.6–12.6  build: bass, hats, then kick, with a riser into the drop
//   12.6–26.6 main groove
//   26.6–28.6 short break with a riser (into the numbers scene)
//   28.6–38.6 main groove
//   38.6–42   outro: last chord rings out under the call to action
// Usage: node music.mjs [out.wav] [plan.json]
// A plan moves the sections to fit another video (times in seconds; bars are 2 s from "start"):
//   {"dur":72,"start":1,"introEnd":7,"drop":23,"kickFrom":15,"breaks":[[55,57]],"outro":65}
// Without one it uses the promo's timing above.
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const out = process.argv[2] || fileURLToPath(new URL("./music.wav", import.meta.url));
const PLAN = { dur: 42, start: 0.6, introEnd: 4.6, drop: 12.6, kickFrom: 8.6, breaks: [[26.6, 28.6]], outro: 38.6,
  ...(process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], "utf8")) : {}) };
const SR = 44100, DUR = PLAN.dur, N = SR * DUR;
const BEAT = 0.5, BAR = 2, START = PLAN.start;
const { introEnd: INTRO, drop: DROP, kickFrom: KICK, breaks: BREAKS, outro: OUTRO } = PLAN;
const inBreak = (t) => BREAKS.some(([a, b]) => t >= a && t < b);

const L = new Float32Array(N), R = new Float32Array(N);
const pad = [new Float32Array(N), new Float32Array(N)];
const bass = new Float32Array(N);
const noiseSeed = { s: 12345 };
const noise = () => { noiseSeed.s = (noiseSeed.s * 1664525 + 1013904223) >>> 0; return noiseSeed.s / 2147483648 - 1; };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const saw = (ph) => 2 * (ph - Math.floor(ph + 0.5));
const tri = (ph) => 1 - 4 * Math.abs(ph - Math.floor(ph + 0.5));

const CHORDS = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]]; // Am F C G
const ROOTS = [45, 41, 48, 43];
const barAt = (t) => Math.floor((t - START) / BAR);
const chordAt = (t) => CHORDS[((barAt(t) % 4) + 4) % 4];

const inMain = (t) => t >= DROP && t < OUTRO && !inBreak(t);
const inBuild = (t) => t >= INTRO && t < DROP;

// ---- pad: detuned saws, chord per bar, filtered below ----
{
  const phases = new Map();
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const chord = t < OUTRO ? chordAt(Math.max(t, START)) : CHORDS[0];
    for (const [ch, cents] of [[0, -8], [1, 8]]) {
      let v = 0;
      for (const m of chord) {
        for (const oct of [0, 12]) {
          const key = `${ch}-${m}-${oct}`;
          const f = hz(m + oct) * Math.pow(2, cents / 1200);
          const ph = ((phases.get(key) ?? (m * 0.137 + oct * 0.31 + ch * 0.5) % 1) + f / SR) % 1; // fixed start phases: same file every run
          phases.set(key, ph);
          v += saw(ph) * (oct ? 0.35 : 1);
        }
      }
      pad[ch][i] = v * (t < INTRO ? 0.09 : 0.06);
    }
  }
  // time-varying low-pass: darker in the intro and break, open in the groove
  const cutoff = (t) => {
    if (t < INTRO) return 900 + 500 * (t / INTRO);
    if (t < DROP) return 800 + 1000 * ((t - INTRO) / (DROP - INTRO));
    for (const [a, b] of BREAKS) if (t >= a && t < b) return 700 + 1300 * ((t - a) / (b - a));
    if (t >= OUTRO) return 1800 - 1100 * Math.min(1, (t - OUTRO) / (DUR - OUTRO));
    return 2200;
  };
  for (const buf of pad) {
    let y1 = 0, y2 = 0;
    for (let i = 0; i < N; i++) {
      const a = 1 - Math.exp((-2 * Math.PI * cutoff(i / SR)) / SR);
      y1 += a * (buf[i] - y1); y2 += a * (y1 - y2); // two poles
      buf[i] = y2;
    }
  }
}

// ---- bass: filtered saw, quarter notes in the build, eighths in the groove ----
function note(buf, t0, dur, f, amp, wave, attack = 0.005, release = 0.06) {
  const i0 = Math.floor(t0 * SR), n = Math.floor((dur + release) * SR);
  let ph = 0;
  for (let j = 0; j < n && i0 + j < N; j++) {
    const t = j / SR;
    const env = Math.min(1, t / attack) * (t < dur ? 1 : Math.max(0, 1 - (t - dur) / release));
    ph = (ph + f / SR) % 1;
    buf[i0 + j] += wave(ph) * env * amp;
  }
}
for (let t = INTRO; t < OUTRO - 1e-9; t += BEAT / 2) {
  if (inBreak(t)) continue;
  const eighth = Math.round((t - START) / (BEAT / 2));
  if (inBuild(t) && eighth % 2) continue;
  const root = ROOTS[((barAt(t + 1e-6) % 4) + 4) % 4];
  const m = root - 12 + (inMain(t) && eighth % 4 === 3 ? 12 : 0);
  note(bass, t, inBuild(t) ? 0.42 : 0.2, hz(m), inBuild(t) ? 0.22 : 0.26, (ph) => 0.6 * saw(ph) + 0.6 * Math.sin(2 * Math.PI * ph));
}
// final low note under the outro chord
note(bass, OUTRO, 2.6, hz(33), 0.25, (ph) => Math.sin(2 * Math.PI * ph), 0.01, 0.8);
{ let y = 0; const a = 1 - Math.exp((-2 * Math.PI * 600) / SR); for (let i = 0; i < N; i++) { y += a * (bass[i] - y); bass[i] = y; } }

// ---- drums ----
const kicks = [];
function kick(t0, amp = 0.9) {
  kicks.push(t0);
  const i0 = Math.floor(t0 * SR), n = Math.floor(0.45 * SR);
  for (let j = 0; j < n && i0 + j < N; j++) {
    const t = j / SR;
    const ph = 2 * Math.PI * (45 * t + (110 / 25) * (1 - Math.exp(-25 * t)));
    const v = Math.sin(ph) * Math.exp(-t * 7) * amp + noise() * Math.exp(-t * 200) * 0.15;
    L[i0 + j] += v; R[i0 + j] += v;
  }
}
function hiss(t0, dur, amp, decay, hp, pan = 0) {
  // noise burst through a one-pole high-pass
  const i0 = Math.floor(t0 * SR), n = Math.floor(dur * SR);
  const a = 1 - Math.exp((-2 * Math.PI * hp) / SR);
  let lp = 0;
  for (let j = 0; j < n && i0 + j < N; j++) {
    const x = noise(); lp += a * (x - lp);
    const v = (x - lp) * Math.exp(-(j / SR) * decay) * amp;
    L[i0 + j] += v * (1 - pan); R[i0 + j] += v * (1 + pan);
  }
}
for (let t = START; t < OUTRO - 1e-9; t += BEAT) {
  const beat = Math.round((t - START) / BEAT) % 4;
  if (inMain(t)) {
    kick(t);
    if (beat === 1 || beat === 3) { hiss(t, 0.25, 0.32, 16, 1200); hiss(t + 0.012, 0.2, 0.2, 20, 1500); }
    hiss(t + BEAT / 2, 0.08, 0.11, 55, 7000, 0.2);
    hiss(t + BEAT / 4, 0.04, 0.035, 90, 9000, -0.3);
    hiss(t + (3 * BEAT) / 4, 0.04, 0.035, 90, 9000, -0.3);
  } else if (inBuild(t)) {
    if (t >= KICK && beat % 2 === 0) kick(t, 0.75);
    hiss(t + BEAT / 2, 0.07, t >= KICK ? 0.13 : 0.08, 60, 7000, 0.2);
  }
}
kick(OUTRO, 1);
// crashes on the drops
for (const t of [DROP, ...BREAKS.map((b) => b[1]), OUTRO]) hiss(t, 2.2, 0.14, 2.4, 5000);
// risers into the drops: filtered noise getting louder and brighter
for (const [a, b] of [[DROP - 2, DROP], ...BREAKS]) {
  const i0 = Math.floor(a * SR), n = Math.floor((b - a) * SR);
  let lp = 0;
  for (let j = 0; j < n; j++) {
    const k = j / n, f = 300 + 6000 * k * k;
    const al = 1 - Math.exp((-2 * Math.PI * f) / SR);
    lp += al * (noise() - lp);
    const v = lp * 0.25 * k * k;
    L[i0 + j] += v; R[i0 + j] += v;
  }
}

// ---- pluck arpeggio: eighths in the groove, quarters in the intro ----
const pluckL = new Float32Array(N), pluckR = new Float32Array(N);
function pluck(t0, m, amp, pan) {
  const i0 = Math.floor(t0 * SR), n = Math.floor(0.6 * SR), f = hz(m);
  for (let j = 0; j < n && i0 + j < N; j++) {
    const t = j / SR, ph = (f * t) % 1;
    const v = (tri(ph) * 0.7 + Math.sin(4 * Math.PI * f * t) * 0.3 * Math.exp(-t * 20)) * Math.exp(-t * 7) * Math.min(1, t / 0.003) * amp;
    pluckL[i0 + j] += v * (1 - pan); pluckR[i0 + j] += v * (1 + pan);
  }
}
const ARP = [0, 1, 2, 1, 2, 0, 1, 2];
for (let t = START; t < OUTRO - 1e-9; t += BEAT / 2) {
  const step = Math.round((t - START) / (BEAT / 2));
  const chord = chordAt(t + 1e-6);
  if (t < INTRO) { if (step % 2 === 0) pluck(t, chord[ARP[(step / 2) % 8]] + 12, 0.16, 0.3 * Math.sin(step)); continue; }
  if (inBuild(t) && step % 2) continue;
  if (inBreak(t)) continue;
  pluck(t, chord[ARP[step % 8]] + 12, inMain(t) ? 0.11 : 0.08, 0.35 * Math.sin(step * 1.3));
}
// a bell on the final chord
for (const [m, d] of [[69, 0], [72, 0.08], [76, 0.16], [81, 0.24]]) pluck(OUTRO + d, m, 0.12, (m - 74) / 20);

// ---- mix: duck pad and bass under the kick, add a short stereo echo on the pluck ----
const duck = new Float32Array(N).fill(1);
for (const k of kicks) {
  const i0 = Math.floor(k * SR), n = Math.floor(0.4 * SR);
  for (let j = 0; j < n && i0 + j < N; j++) duck[i0 + j] = Math.min(duck[i0 + j], 1 - 0.65 * Math.exp(-(j / SR) * 9));
}
const echo = Math.floor(BEAT * 0.75 * SR);
for (let i = 0; i < N; i++) {
  const eL = i >= echo ? pluckR[i - echo] * 0.35 : 0, eR = i >= echo ? pluckL[i - echo] * 0.35 : 0;
  L[i] += (pad[0][i] + bass[i]) * duck[i] + pluckL[i] + eL;
  R[i] += (pad[1][i] + bass[i]) * duck[i] + pluckR[i] + eR;
}

// fade in, fade out, soft clip, normalise
let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const g = Math.min(1, t / 0.4) * Math.min(1, (DUR - t) / 2.5);
  L[i] = Math.tanh(L[i] * g * 1.2); R[i] = Math.tanh(R[i] * g * 1.2);
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const norm = 0.89 / peak;

// 16-bit WAV
const data = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * norm)) * 32767), i * 4);
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * norm)) * 32767), i * 4 + 2);
}
const h = Buffer.alloc(44);
h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24);
h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(data.length, 40);
fs.writeFileSync(out, Buffer.concat([h, data]));
console.log("wrote", out, (data.length / 1e6).toFixed(1), "MB, peak", peak.toFixed(2));
