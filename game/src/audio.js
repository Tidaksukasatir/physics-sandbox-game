// Tumbleworks audio: every sound is synthesized with WebAudio — no audio files.
// A thud for impacts (pitch by speed), a boom for explosions, a chime for the win.
export function createAudio() {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const ac = ensure();
    if (!ac || !enabled) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  function noise(dur, vol, lowFreq) {
    const ac = ensure();
    if (!ac || !enabled) return;
    const t = ac.currentTime;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    toggle() { enabled = !enabled; return enabled; },
    get enabled() { return enabled; },
    thud(speed) {
      const v = Math.min(0.5, speed / 1800);
      tone(90 + speed * 0.05, 0.12, 'sine', v, 45);
      noise(0.08, v * 0.5, 400);
    },
    click() { tone(660, 0.05, 'square', 0.08); },
    boom() {
      noise(0.5, 0.7, 900);
      tone(120, 0.4, 'sine', 0.5, 30);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => tone(f, 0.35, 'triangle', 0.22), i * 110);
      });
    },
  };
}
