// Web Audio API synthesized sound effects + natural auctioneer SOLD voice matching PlayAuctionGame

interface SoldVoiceAnnouncement {
  playerName: string;
  teamCity: string;
  priceLakhs: number;
}

class AuctionAudioController {
  private ctx: AudioContext | null = null;
  public soundEnabled: boolean = true;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private speak(text: string) {
    if (!this.soundEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.06;
      utterance.pitch = 1.02;
      utterance.volume = 0.95;
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => /en-IN/i.test(v.lang)) ||
        voices.find((v) => /en-GB/i.test(v.lang)) ||
        voices.find((v) => /en/i.test(v.lang));
      if (preferred) utterance.voice = preferred;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors on restricted mobile browsers
    }
  }

  // Wooden Gavel Strike
  playGavel() {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
    gain.gain.setValueAtTime(0.75, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.22);

    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'sawtooth';
    click.frequency.setValueAtTime(480, t);
    click.frequency.exponentialRampToValueAtTime(95, t + 0.05);
    clickGain.gain.setValueAtTime(0.45, t);
    clickGain.gain.exponentialRampToValueAtTime(0.01, t + 0.06);
    click.connect(clickGain);
    clickGain.connect(ctx.destination);
    click.start(t);
    click.stop(t + 0.06);
  }

  // Crisp Bid Placed Pop
  playPaddleRaise() {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.09);
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  // Reference Countdown Digital Beep (last 5 seconds)
  playTick(isUrgent: boolean = false) {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isUrgent ? 987.77 : 740, t);
    gain.gain.setValueAtTime(isUrgent ? 0.22 : 0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  // Stadium Brass Fanfare + Gavel + Auctioneer SOLD Voice (Exact Reference Feel)
  playSoldFanfare(announcement?: SoldVoiceAnnouncement) {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (ctx) {
      const t = ctx.currentTime;
      // Warm stadium brass filter
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, t);
      filter.connect(ctx.destination);

      // Triumphant brass fanfare melody (G4 -> C5 -> E5 -> G5 chord!)
      const phrase = [
        { freq: 392.0, start: 0.0, dur: 0.13, vol: 0.22 },
        { freq: 523.25, start: 0.11, dur: 0.13, vol: 0.25 },
        { freq: 659.25, start: 0.22, dur: 0.15, vol: 0.28 },
        { freq: 783.99, start: 0.35, dur: 0.55, vol: 0.30 },
        { freq: 523.25, start: 0.35, dur: 0.55, vol: 0.18 }, // Harmony C5
        { freq: 659.25, start: 0.35, dur: 0.55, vol: 0.18 }, // Harmony E5
      ];

      phrase.forEach((n) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n.freq, t + n.start);
        gain.gain.setValueAtTime(0.001, t + n.start);
        gain.gain.linearRampToValueAtTime(n.vol, t + n.start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, t + n.start + n.dur);
        osc.connect(gain);
        gain.connect(filter);
        osc.start(t + n.start);
        osc.stop(t + n.start + n.dur + 0.02);
      });

      setTimeout(() => {
        this.playGavel();
      }, 320);
    }

    if (announcement) {
      const priceSpoken =
        announcement.priceLakhs >= 100
          ? `${Number((announcement.priceLakhs / 100).toFixed(2))} crore`
          : `${announcement.priceLakhs} lakh`;
      setTimeout(() => {
        this.speak(`Sold! ${announcement.playerName} to ${announcement.teamCity} for ${priceSpoken}`);
      }, 280);
    }
  }

  // Unsold Buzzer
  playUnsoldBuzzer(playerName?: string) {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (ctx) {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.linearRampToValueAtTime(145, t + 0.28);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    }
    if (playerName) {
      this.speak(`${playerName}, unsold`);
    }
  }
}

export const auctionAudio = new AuctionAudioController();
