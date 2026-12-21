// audio.js — tiny WebAudio synth: engine hum tracking throttle, stall horn,
// boot crack, ring chime, touchdown thump. No files, no network; starts on
// the first user gesture and stays silent if the browser refuses.

export function newAudio() {
  let ctx = null, engine = null, engineGain = null, engineFilter = null;
  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator();
      engine.type = "sawtooth";
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = "lowpass"; engineFilter.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(engineFilter).connect(engineGain).connect(ctx.destination);
      engine.start();
      return true;
    } catch { return false; }
  }
  function blip(freq, durS, type = "sine", gain = 0.12, slideTo = null) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + durS);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durS);
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + durS);
  }
  return {
    unlock: ensure,
    setEngine(throttle, speedKt, running) {
      if (!ctx || !engine) return;
      engine.frequency.value = 52 + throttle * 74 + speedKt * 0.12;
      if (engineFilter) engineFilter.frequency.value = 320 + speedKt * 3.4; // wind opens up with speed
      engineGain.gain.value = running ? 0.028 + throttle * 0.05 : 0;
    },
    stallHorn() { blip(880, 0.28, "square", 0.05); },
    iceWarning() { blip(1320, 0.16, "sine", 0.09); setTimeout(() => blip(1320, 0.16, "sine", 0.09), 190); },
    bootsCrack() { blip(2400, 0.22, "triangle", 0.14, 700); },
    ringChime() { blip(1046, 0.3, "sine", 0.12); setTimeout(() => blip(1568, 0.34, "sine", 0.1), 110); },
    touchdown() { blip(90, 0.35, "sine", 0.22, 45); },
    crash() { blip(160, 0.7, "sawtooth", 0.18, 38); },
  };
}
