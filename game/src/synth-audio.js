// Procedural Web Audio API sound synthesizer — zero external audio assets.
// Synthesizes harmonic scan pulses, planetary echo chimes, discovery chords, and hyperjumps.

export function createSynthAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freqStart, freqEnd, duration, type = 'sine', peakGain = 0.08, delay = 0) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + duration * 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    playScanPulse() {
      tone(220, 660, 0.42, 'sine', 0.07, 0);
      tone(330, 880, 0.36, 'triangle', 0.04, 0.05);
    },
    playEchoPing(baseFreq = 540) {
      tone(baseFreq, baseFreq * 1.25, 0.26, 'sine', 0.055, 0);
    },
    playDiscoveryChord() {
      const notes = [392, 493.88, 587.33, 783.99];
      notes.forEach((f, idx) => tone(f, f * 1.005, 0.55, 'triangle', 0.05, idx * 0.065));
    },
    playWarpJump() {
      tone(110, 920, 0.65, 'sawtooth', 0.05, 0);
      tone(220, 1320, 0.55, 'sine', 0.06, 0.08);
    },
  };
}
