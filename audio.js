// TypeFlow Procedural Mechanical Keyboard Sound Synthesizer
// Zero external audio files, zero latency, guaranteed browser playback

class SoundManager {
  constructor() {
    this.ctx = null;
    this.soundType = localStorage.getItem("typeflow_sound") || "thock";
    this.volume = parseFloat(localStorage.getItem("typeflow_volume") || "0.75");
    this.muted = localStorage.getItem("typeflow_muted") === "false" ? false : false; // Default unmuted
  }

  init() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
    } catch (e) {
      console.warn("AudioContext init error:", e);
    }
  }

  setSoundType(type) {
    this.soundType = type;
    localStorage.setItem("typeflow_sound", type);
    if (type === "off") {
      this.muted = true;
    } else {
      this.muted = false;
    }
    localStorage.setItem("typeflow_muted", this.muted.toString());
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem("typeflow_muted", this.muted.toString());
    return this.muted;
  }

  cycleSound() {
    const types = ["thock", "clicky", "typewriter", "bubble", "arcade", "off"];
    const currentIdx = types.indexOf(this.soundType);
    const nextType = types[(currentIdx + 1) % types.length];
    this.setSoundType(nextType);
    if (nextType !== "off") {
      this.playKey("A", false, false);
    }
    return nextType;
  }

  playKey(key = "", isBackspace = false, isSpace = false) {
    if (this.muted || this.soundType === "off") return;
    this.init();
    if (!this.ctx) return;

    // Pitch micro-variation so every keystroke feels organic
    const jitter = 0.94 + Math.random() * 0.12;
    const t = this.ctx.currentTime;

    switch (this.soundType) {
      case "thock":
        this._playThock(t, jitter, isBackspace, isSpace);
        break;
      case "clicky":
        this._playClicky(t, jitter, isBackspace, isSpace);
        break;
      case "typewriter":
        this._playTypewriter(t, jitter, isBackspace, isSpace);
        break;
      case "bubble":
        this._playBubble(t, jitter, isBackspace, isSpace);
        break;
      case "arcade":
        this._playArcade(t, jitter, isBackspace, isSpace);
        break;
      default:
        this._playThock(t, jitter, isBackspace, isSpace);
        break;
    }
  }

  // Deep satisfying mechanical "Thock" (Creamy Linear Switch)
  _playThock(t, jitter, isBackspace, isSpace) {
    const baseFreq = isSpace ? 130 : isBackspace ? 150 : 180;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = "sine";
    osc.frequency.setValueAtTime((baseFreq * 2.2) * jitter, t);
    osc.frequency.exponentialRampToValueAtTime((baseFreq * 0.45) * jitter, t + 0.045);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(450 * jitter, t);
    filter.Q.setValueAtTime(2.0, t);

    const vol = (isSpace ? this.volume * 1.2 : this.volume) * 0.85;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.linearRampToValueAtTime(0.001, t + 0.055);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.06);

    // Bottom out thud
    this._playNoise(t, 0.025, 300, vol * 0.5);
  }

  // Sharp tactile mechanical click (Cherry MX Blue)
  _playClicky(t, jitter, isBackspace, isSpace) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    const baseFreq = isSpace ? 900 : isBackspace ? 1100 : 1400;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(baseFreq * 2.4 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.7 * jitter, t + 0.02);

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2400 * jitter, t);
    filter.Q.setValueAtTime(3.5, t);

    const vol = this.volume * 0.75;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.linearRampToValueAtTime(0.001, t + 0.035);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.04);

    // Sharp mechanical snap
    this._playNoise(t, 0.015, 3500, vol * 0.65);
  }

  // Heavy vintage typewriter clack + metallic strike
  _playTypewriter(t, jitter, isBackspace, isSpace) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    const baseFreq = isSpace ? 320 : isBackspace ? 420 : 540;
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(baseFreq * 1.8 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.3 * jitter, t + 0.04);

    filter.type = "highpass";
    filter.frequency.setValueAtTime(500, t);

    const vol = this.volume * 0.8;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.linearRampToValueAtTime(0.001, t + 0.05);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.055);

    // Metal strike noise
    this._playNoise(t, 0.02, 2200, vol * 0.6);
  }

  // Juicy pop / bubble water drop sound (Pitch sweep upwards)
  _playBubble(t, jitter, isBackspace, isSpace) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const startFreq = (isSpace ? 320 : isBackspace ? 380 : 440) * jitter;
    const endFreq = startFreq * 2.5;

    osc.type = "sine";
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.035);

    const vol = this.volume * 0.85;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.linearRampToValueAtTime(0.001, t + 0.05);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.055);
  }

  // Crisp retro 8-bit arcade blip
  _playArcade(t, jitter, isBackspace, isSpace) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const freq = (isSpace ? 330 : isBackspace ? 440 : 587.33) * jitter;
    osc.type = "square";
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.setValueAtTime(freq * 1.5, t + 0.02);

    const vol = this.volume * 0.45;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.linearRampToValueAtTime(0.001, t + 0.045);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.05);
  }

  _playNoise(t, duration, filterFreq, vol) {
    try {
      const bufferSize = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(filterFreq, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.linearRampToValueAtTime(0.001, t + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      noise.start(t);
      noise.stop(t + duration);
    } catch (e) {
      // Ignored
    }
  }

  playError() {
    if (this.muted || this.soundType === "off") return;
    this.init();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.08);

    gain.gain.setValueAtTime(this.volume * 0.45, t);
    gain.gain.linearRampToValueAtTime(0.001, t + 0.09);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.1);
  }

  playComplete() {
    if (this.muted || this.soundType === "off") return;
    this.init();
    if (!this.ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const t = this.ctx.currentTime + idx * 0.07;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(this.volume * 0.4, t);
      gain.gain.linearRampToValueAtTime(0.001, t + 0.22);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(t);
      osc.stop(t + 0.25);
    });
  }
}

export const sounds = new SoundManager();
