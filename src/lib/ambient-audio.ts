/**
 * Procedural ambient soundscape: Himalayan wind, a distant river and an occasional
 * singing-bowl chime. Everything is synthesised with the Web Audio API (no audio files).
 *
 * Browsers only allow audio after a user gesture, so the caller must create the
 * AudioContext inside a click/keypress handler and pass it in. The engine is muted by
 * default, fades in over a few seconds and suspends the context when stopped so it
 * costs no CPU while silent.
 */

type NoiseColour = "white" | "pink" | "brown";

const MASTER_LEVEL = 0.5;

export class AmbientSoundscape {
  readonly ctx: AudioContext;
  private readonly master: GainNode;
  private readonly reverb: ConvolverNode;
  private readonly sources: AudioScheduledSourceNode[] = [];
  private started = false;
  private running = false;
  private chimeTimer: ReturnType<typeof setTimeout> | null = null;
  private suspendTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    this.master.connect(limiter).connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(3.2);
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.reverb.connect(wet).connect(this.master);

    this.buildWind();
    this.buildRiver();
  }

  get isRunning(): boolean {
    return this.running;
  }

  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;
    if (this.suspendTimer) clearTimeout(this.suspendTimer);
    await this.ctx.resume();
    if (!this.started) {
      this.started = true;
      const t = this.ctx.currentTime;
      for (const s of this.sources) s.start(t);
    }
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(MASTER_LEVEL, now + 3);
    this.scheduleChime(4500);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.chimeTimer) clearTimeout(this.chimeTimer);
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0, now + 0.8);
    this.suspendTimer = setTimeout(() => {
      if (!this.running) void this.ctx.suspend();
    }, 950);
  }

  /** Pause output while the tab is hidden without changing the user's preference. */
  async setPageVisible(visible: boolean): Promise<void> {
    if (!this.running) return;
    if (visible) await this.ctx.resume();
    else await this.ctx.suspend();
  }

  dispose(): void {
    this.running = false;
    if (this.chimeTimer) clearTimeout(this.chimeTimer);
    if (this.suspendTimer) clearTimeout(this.suspendTimer);
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        /* never started */
      }
    }
    void this.ctx.close();
  }

  /* -------------------------------------------------------------- */

  private noise(colour: NoiseColour, seconds = 8): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(seconds * rate);
    const fade = Math.floor(0.4 * rate);
    const raw = new Float32Array(length + fade);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let last = 0;
    for (let i = 0; i < raw.length; i++) {
      const white = Math.random() * 2 - 1;
      if (colour === "white") raw[i] = white * 0.5;
      else if (colour === "pink") {
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        raw[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11;
      } else {
        last = (last + 0.02 * white) / 1.02;
        raw[i] = last * 3.2;
      }
    }
    // Crossfade the overrun into the head so the loop point is seamless (no click).
    const buffer = this.ctx.createBuffer(1, length, rate);
    const out = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      if (i < fade) {
        const k = i / fade;
        out[i] = raw[i] * k + raw[length + i] * (1 - k);
      } else out[i] = raw[i];
    }
    return buffer;
  }

  private impulse(seconds: number): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(seconds * rate);
    const buffer = this.ctx.createBuffer(2, length, rate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    }
    return buffer;
  }

  private loop(buffer: AudioBuffer): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    this.sources.push(s);
    return s;
  }

  private lfo(frequency: number, depth: number, target: AudioParam): void {
    const osc = this.ctx.createOscillator();
    osc.frequency.value = frequency;
    const gain = this.ctx.createGain();
    gain.gain.value = depth;
    osc.connect(gain).connect(target);
    this.sources.push(osc);
  }

  /** Two bands of filtered noise whose pitch and level breathe slowly, like wind in deodars. */
  private buildWind(): void {
    const body = this.ctx.createBiquadFilter();
    body.type = "bandpass";
    body.frequency.value = 360;
    body.Q.value = 0.6;
    const bodyGain = this.ctx.createGain();
    bodyGain.gain.value = 0.42;
    this.loop(this.noise("brown")).connect(body).connect(bodyGain).connect(this.master);
    this.lfo(0.067, 190, body.frequency);
    this.lfo(0.113, 0.2, bodyGain.gain);

    const whistle = this.ctx.createBiquadFilter();
    whistle.type = "bandpass";
    whistle.frequency.value = 880;
    whistle.Q.value = 1.4;
    const whistleGain = this.ctx.createGain();
    whistleGain.gain.value = 0.05;
    this.loop(this.noise("pink")).connect(whistle).connect(whistleGain).connect(this.master);
    this.lfo(0.041, 320, whistle.frequency);
    this.lfo(0.09, 0.035, whistleGain.gain);
  }

  /** A low river body plus a faint high shimmer of moving water. */
  private buildRiver(): void {
    const rumble = this.ctx.createBiquadFilter();
    rumble.type = "lowpass";
    rumble.frequency.value = 220;
    const rumbleGain = this.ctx.createGain();
    rumbleGain.gain.value = 0.2;
    this.loop(this.noise("brown", 9)).connect(rumble).connect(rumbleGain).connect(this.master);

    const shimmer = this.ctx.createBiquadFilter();
    shimmer.type = "bandpass";
    shimmer.frequency.value = 3400;
    shimmer.Q.value = 0.8;
    const shimmerGain = this.ctx.createGain();
    shimmerGain.gain.value = 0.028;
    this.loop(this.noise("white", 7)).connect(shimmer).connect(shimmerGain).connect(this.master);
    this.lfo(0.23, 0.012, shimmerGain.gain);
    this.lfo(0.17, 600, shimmer.frequency);
  }

  /** A singing bowl: inharmonic partials, each a slightly detuned pair so it beats softly. */
  private chime(): void {
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.05;
    const bases = [196, 220, 246.94, 261.63];
    const base = bases[Math.floor(Math.random() * bases.length)];
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 0.8 - 0.4;
    const out = ctx.createGain();
    out.gain.value = 0.55;
    out.connect(pan);
    pan.connect(this.master);
    pan.connect(this.reverb);

    const partials: [ratio: number, amp: number, decay: number][] = [
      [1, 1, 9],
      [2.756, 0.42, 6.5],
      [5.404, 0.2, 3.8],
      [8.933, 0.08, 2.4],
    ];
    for (const [ratio, amp, decay] of partials) {
      for (const detune of [-0.35, 0.35]) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = base * ratio + detune;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(amp * 0.045, t + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        osc.connect(env).connect(out);
        osc.start(t);
        osc.stop(t + decay + 0.1);
      }
    }
  }

  private scheduleChime(delayMs: number): void {
    if (this.chimeTimer) clearTimeout(this.chimeTimer);
    this.chimeTimer = setTimeout(() => {
      if (!this.running) return;
      if (this.ctx.state === "running") this.chime();
      this.scheduleChime(26000 + Math.random() * 22000);
    }, delayMs);
  }
}
