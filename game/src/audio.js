// WebAudio engine hum, wind rush and outcome stings. No audio files.
export function createAudioRig() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;
  function ensureStarted() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    const noise = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buf; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass"; band.frequency.value = 900;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(band).connect(windGain).connect(ctx.destination);
    noise.start();
  }
  return {
    unlock: ensureStarted,
    toggleMute() { muted = !muted; return muted; },
    updateEngine(throttle, speedKt, airborne) {
      if (!ctx || muted) { if (engineGain) engineGain.gain.value = 0; return; }
      engineOsc.frequency.value = 52 + throttle * 88;
      engineGain.gain.value = airborne ? 0.028 + throttle * 0.05 : 0.012;
      windGain.gain.value = Math.min(0.05, speedKt / 4200);
    },
    playSting(kind) {
      if (!ctx || muted) return;
      const notes = kind === "good" ? [523, 659, 784] : kind === "bad" ? [220, 174, 131]
        : kind === "drop" ? [392, 587, 880] : [440, 554];
      notes.forEach((freq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "triangle"; o.frequency.value = freq;
        g.gain.setValueAtTime(0.09, ctx.currentTime + i * 0.13);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.13 + 0.32);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + i * 0.13);
        o.stop(ctx.currentTime + i * 0.13 + 0.36);
      });
    },
  };
}
