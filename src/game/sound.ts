class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playTone(freq: number, duration = 0.08, gainPeak = 0.05, type: OscillatorType = 'sine') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch {
      // Ignore audio failures in restricted environments
    }
  }

  public playClick() {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(540 * jitter, 0.06, 0.04, 'triangle');
  }

  public playBuy() {
    this.playTone(523.25, 0.08, 0.05, 'sine');
    setTimeout(() => this.playTone(659.25, 0.09, 0.045, 'sine'), 45);
  }

  public playUpgrade() {
    this.playTone(587.33, 0.08, 0.05, 'triangle');
    setTimeout(() => this.playTone(880, 0.12, 0.05, 'triangle'), 55);
  }

  public playPrestige() {
    this.playTone(523.25, 0.12, 0.06, 'sine');
    setTimeout(() => this.playTone(659.25, 0.12, 0.06, 'sine'), 80);
    setTimeout(() => this.playTone(783.99, 0.18, 0.06, 'sine'), 160);
    setTimeout(() => this.playTone(1046.5, 0.25, 0.06, 'sine'), 240);
  }
}

export const soundEngine = new SoundEngine();
