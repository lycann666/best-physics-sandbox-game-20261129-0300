// audio.js — all sound is synthesized with WebAudio: no audio files, no
// network. A low thump for the release, a noise crash for a castle hit, a
// rising chime for a fallen keep, and a soft click for the toolbar. The
// context is created lazily on the first user gesture, so the page stays
// silent until the player touches it.
export function createSiegeAudio() {
  let ctx = null;
  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function noiseBuffer(duration) {
    const ac = ensureContext();
    if (!ac) return null;
    const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * duration), ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    return buf;
  }

  function playNoise(duration, filterFreq, gainValue) {
    const ac = ensureContext();
    if (!ac) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(duration);
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
  }

  function playTone(freq, duration, type, gainValue, slideTo) {
    const ac = ensureContext();
    if (!ac) return;
    const osc = ac.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + duration);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  }

  return {
    unlock() { ensureContext(); },
    playClick() { playTone(660, 0.06, 'triangle', 0.12); },
    playReleaseThump() {
      playTone(120, 0.25, 'sine', 0.5, 45);
      playNoise(0.15, 500, 0.2);
    },
    // A harder hit crashes louder and lower: strength is the impact speed.
    playCrash(strength) {
      playNoise(0.5, 900, Math.min(0.6, 0.15 + strength * 0.08));
      playTone(90, 0.35, 'sine', 0.35, 40);
    },
    playStoneThud() {
      playTone(140, 0.12, 'sine', 0.25, 60);
      playNoise(0.08, 700, 0.12);
    },
    playWinFanfare() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => {
        setTimeout(() => playTone(freq, 0.35, 'triangle', 0.25), i * 130);
      });
    },
    playLoseDrone() { playTone(220, 0.8, 'sawtooth', 0.12, 110); },
  };
}
