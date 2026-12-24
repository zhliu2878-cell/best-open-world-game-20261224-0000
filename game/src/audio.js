// Lantern Vale sound: every noise is synthesised with WebAudio, no audio files.
// A soft chord pad follows the time of day; effects are short shaped tones.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.padTimer = 0;
    this.chordStep = 0;
    this.rainGain = null;
  }

  // Browsers only allow audio after a gesture, so this runs on first input.
  unlock() {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startRain();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol = 0.15, freq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  startRain() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.03 * white) / 1.03; data[i] = last * 3; }
    const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 1400;
    this.rainGain = this.ctx.createGain(); this.rainGain.gain.value = 0;
    src.connect(filter).connect(this.rainGain).connect(this.master);
    src.start();
  }

  setRain(amount) {
    if (this.rainGain) this.rainGain.gain.setTargetAtTime(amount * 0.16, this.ctx.currentTime, 0.4);
  }

  // Called each frame; lays a slow pad chord every few seconds.
  update(dt, nightAmount) {
    if (!this.ctx || this.muted) return;
    this.padTimer -= dt;
    if (this.padTimer > 0) return;
    this.padTimer = 4.2;
    const dayChords = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];
    const nightChords = [[220, 261.6, 329.6], [164.8, 196, 246.9], [146.8, 220, 293.7], [196, 233.1, 293.7]];
    const chords = nightAmount > 0.5 ? nightChords : dayChords;
    const chord = chords[this.chordStep % chords.length];
    this.chordStep++;
    for (const f of chord) this.tone(f, 4.6, 'triangle', 0.045);
    this.tone(chord[0] / 2, 4.6, 'sine', 0.05);
    if (Math.random() < 0.4) this.tone(chord[2] * 2, 1.4, 'sine', 0.03, null, 1.6); // a far bell
  }

  step() { this.noise(0.07, 0.05, 500 + Math.random() * 300); }
  swing() { this.noise(0.16, 0.12, 1800); }
  hit() { this.tone(180, 0.12, 'square', 0.1, 70); this.noise(0.1, 0.1, 700); }
  hurt() { this.tone(320, 0.2, 'sawtooth', 0.1, 140); }
  pickup() { this.tone(880, 0.14, 'sine', 0.14); this.tone(1318, 0.22, 'sine', 0.12, null, 0.08); }
  coin() { this.tone(1568, 0.1, 'square', 0.06); this.tone(2093, 0.18, 'square', 0.05, null, 0.06); }
  chest() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.12, null, i * 0.09)); }
  quest() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.42, 'triangle', 0.13, null, i * 0.12)); }
  levelUp() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.12, null, i * 0.09)); }
  talk() { this.tone(660, 0.09, 'sine', 0.07, 780); }
  cartBell() { this.tone(1175, 0.5, 'sine', 0.1); this.tone(1760, 0.4, 'sine', 0.05, null, 0.02); }
  splash() { this.noise(0.3, 0.1, 600); }
  victory() {
    [392, 523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
      this.tone(f, 0.7, 'triangle', 0.14, null, i * 0.16));
  }
}
