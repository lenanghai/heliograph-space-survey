// Procedural Web Audio API synthesizer for HELIOGRAPH: Deep Sector Survey.
// Zero external audio files — synthesizes thruster hum, sonar scanner pings,
// signal echoes, discovery chord chimes, gas-giant scoop resonance, and UI ticks.

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let thrusterOsc = null;
  let thrusterGain = null;
  let scoopOsc = null;
  let scoopGain = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.28;
      masterGain.connect(ctx.destination);

      // Continuous low ion thruster hum (modulated smoothly by throttle state)
      thrusterOsc = ctx.createOscillator();
      thrusterOsc.type = 'sawtooth';
      thrusterOsc.frequency.value = 64;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 210;
      thrusterGain = ctx.createGain();
      thrusterGain.gain.value = 0.0001;
      thrusterOsc.connect(filter);
      filter.connect(thrusterGain);
      thrusterGain.connect(masterGain);
      thrusterOsc.start();

      // Continuous harmonic gas-giant scoop hum
      scoopOsc = ctx.createOscillator();
      scoopOsc.type = 'triangle';
      scoopOsc.frequency.value = 148;
      scoopGain = ctx.createGain();
      scoopGain.gain.value = 0.0001;
      scoopOsc.connect(scoopGain);
      scoopGain.connect(masterGain);
      scoopOsc.start();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function updateContinuous(thrusting, scooping) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    thrusterGain.gain.setTargetAtTime(thrusting ? 0.14 : 0.0001, now, 0.06);
    thrusterOsc.frequency.setTargetAtTime(thrusting ? 88 : 58, now, 0.08);
    scoopGain.gain.setTargetAtTime(scooping ? 0.11 : 0.0001, now, 0.08);
    scoopOsc.frequency.setTargetAtTime(scooping ? 186 : 140, now, 0.12);
  }

  function playScannerPing() {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.52);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.56);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.58);
  }

  function playSignalEcho(isCloaked) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const freqs = isCloaked ? [880, 1320] : [680];
    freqs.forEach((f, idx) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.linearRampToValueAtTime(0.16, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.09 + 0.25);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.28);
    });
  }

  function playDiscoveryChime() {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const chord = [440, 554.37, 659.25, 880, 1108.73];
    chord.forEach((freq, i) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.72);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }

  function playUpgradeSound() {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    [392, 587.33, 783.99].forEach((freq, i) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.28, ctx.currentTime, 0.03);
    }
    return muted;
  }

  return {
    unlock: ensureContext,
    updateContinuous,
    playScannerPing,
    playSignalEcho,
    playDiscoveryChime,
    playUpgradeSound,
    toggleMute,
    isMuted: () => muted,
  };
}
