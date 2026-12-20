/**
 * Synthesizes a loud two-tone emergency siren using the WebAudio API
 * and triggers device vibration patterns during the 20s confirm countdown.
 */
class EmergencyAlarmController {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private toneInterval: number | null = null;
  private vibrateInterval: number | null = null;
  private running = false;
  private muted = false;

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.muted = false;
    this.startAudio();
    this.startVibration();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.gain && this.ctx) {
      this.gain.gain.setTargetAtTime(muted ? 0 : 0.35, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private startAudio(): void {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(this.muted ? 0 : 0.35, ctx.currentTime);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      let high = true;
      this.toneInterval = window.setInterval(() => {
        if (!this.ctx || !this.osc) return;
        high = !high;
        const freq = high ? 960 : 620;
        this.osc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.02);
      }, 360);

      this.ctx = ctx;
      this.osc = osc;
      this.gain = gain;
    } catch {
      // Browser autoplay policy may block audio if not initiated by a gesture
    }
  }

  private startVibration(): void {
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
    const pulse = () => {
      try {
        navigator.vibrate([450, 180, 450, 180, 700]);
      } catch {
        // Ignore unsupported vibrate errors
      }
    };
    pulse();
    this.vibrateInterval = window.setInterval(pulse, 2200);
  }

  public stop(): void {
    this.running = false;
    if (this.toneInterval !== null) {
      window.clearInterval(this.toneInterval);
      this.toneInterval = null;
    }
    if (this.vibrateInterval !== null) {
      window.clearInterval(this.vibrateInterval);
      this.vibrateInterval = null;
    }
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(0);
      } catch {
        // Ignore
      }
    }
    if (this.osc) {
      try {
        this.osc.stop();
        this.osc.disconnect();
      } catch {
        // Already stopped
      }
      this.osc = null;
    }
    if (this.gain) {
      try {
        this.gain.disconnect();
      } catch {
        // Ignore
      }
      this.gain = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const emergencyAlarm = new EmergencyAlarmController();
