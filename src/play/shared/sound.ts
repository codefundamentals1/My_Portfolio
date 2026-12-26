export type SoundKey = string;

export class GameSoundBank {
  private readonly audios = new Map<SoundKey, HTMLAudioElement>();
  private readonly lastPlayed = new Map<SoundKey, number>();
  private muted = false;
  private disposed = false;

  constructor(private readonly sources: Record<SoundKey, { src: string; loop?: boolean; volume?: number }>) {}

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) this.stopAll();
  }

  isMuted() {
    return this.muted;
  }

  private getAudio(key: SoundKey): HTMLAudioElement | null {
    if (this.disposed) return null;
    const existing = this.audios.get(key);
    if (existing) return existing;
    const spec = this.sources[key];
    if (!spec || typeof Audio === "undefined") return null;
    const audio = new Audio(spec.src);
    audio.preload = "none";
    audio.loop = Boolean(spec.loop);
    audio.volume = spec.volume ?? 0.65;
    this.audios.set(key, audio);
    return audio;
  }

  play(key: SoundKey, minGapMs = 90) {
    if (this.muted || this.disposed) return;
    const now = performance.now();
    const prev = this.lastPlayed.get(key) ?? -Infinity;
    if (now - prev < minGapMs) return;
    this.lastPlayed.set(key, now);

    const audio = this.getAudio(key);
    if (!audio) return;
    try {
      if (audio.loop && !audio.paused) return;
      audio.currentTime = 0;
      void audio.play().catch(() => undefined);
    } catch {
      // Ignore autoplay blocks
    }
  }

  stop(key: SoundKey) {
    const audio = this.audios.get(key);
    if (!audio) return;
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // Ignore
    }
  }

  stopAll() {
    for (const audio of this.audios.values()) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // Ignore
      }
    }
  }

  dispose() {
    this.disposed = true;
    this.stopAll();
    for (const audio of this.audios.values()) {
      audio.removeAttribute("src");
      audio.load();
    }
    this.audios.clear();
  }
}
