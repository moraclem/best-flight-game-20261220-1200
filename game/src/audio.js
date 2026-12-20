// audio.js — procedural WebAudio: twin radials, slipstream, rain, spray, chimes.
// No samples, no network; the whole soundscape is oscillators and filtered noise.

export class HarbourAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.rainGain = null;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    this.ctx = ctx;

    // Twin radial throb: two detuned saws through a low-pass, amplitude wobble.
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc = [];
    for (const detune of [-7, 5]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 58;
      osc.detune.value = detune;
      osc.connect(engineFilter);
      osc.start();
      this.engineOsc.push(osc);
    }
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.value = 29;
    sub.connect(engineFilter);
    sub.start();
    this.engineOsc.push(sub);
    engineFilter.connect(this.engineGain).connect(ctx.destination);
    this.engineFilter = engineFilter;

    const noise = this.makeNoiseSource(ctx);
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 720;
    windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(windFilter).connect(this.windGain).connect(ctx.destination);

    const rainNoise = this.makeNoiseSource(ctx);
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 2600;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rainNoise.connect(rainFilter).connect(this.rainGain).connect(ctx.destination);
  }

  makeNoiseSource(ctx) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // pinkish, less hiss
      data[i] = last * 1.6;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.start();
    return source;
  }

  update(plane, stormDepthValue, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const master = this.muted ? 0 : 1;
    const rpm = 46 + plane.throttle * 74;
    for (const osc of this.engineOsc) {
      osc.frequency.setTargetAtTime(osc.type === 'triangle' ? rpm / 2 : rpm, t, 0.08);
    }
    this.engineFilter.frequency.setTargetAtTime(300 + plane.throttle * 620, t, 0.1);
    this.engineGain.gain.setTargetAtTime(master * (flying ? 0.028 + plane.throttle * 0.075 : 0), t, 0.12);
    this.windGain.gain.setTargetAtTime(master * Math.min(0.11, Math.max(0, (plane.speed - 18)) * 0.0018), t, 0.15);
    this.rainGain.gain.setTargetAtTime(master * stormDepthValue * 0.05, t, 0.2);
  }

  chime(kind) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const notes = kind === 'gate' ? [880, 1318] : kind === 'done' ? [659, 880, 1174] : [392];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.11;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  }

  splash() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const source = this.makeNoiseSource(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(240, ctx.currentTime + 0.5);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.stop(ctx.currentTime + 0.6);
  }

  stallHorn() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 392;
    gain.gain.setValueAtTime(0.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
