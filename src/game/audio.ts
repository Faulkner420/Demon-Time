import type { MusicTrackId } from './types';

export interface MusicTrackMeta {
  id: MusicTrackId;
  name: string;
  mood: string;
  bpm: number;
  accent: string;
}

export const MUSIC_TRACKS: MusicTrackMeta[] = [
  {
    id: 'vigil_keep',
    name: 'Vigil Keep',
    mood: 'Dungeon Synth · Ancient Hall',
    bpm: 72,
    accent: '#d9a043',
  },
  {
    id: 'emerald_shrine',
    name: 'Emerald Shrine',
    mood: 'Mystical · Canopy Flute & Chimes',
    bpm: 66,
    accent: '#6ee39a',
  },
  {
    id: 'catacomb_echoes',
    name: 'Catacomb Echoes',
    mood: 'Dark Synth · Cavern Organ',
    bpm: 58,
    accent: '#b98cff',
  },
  {
    id: 'astral_sanctum',
    name: 'Astral Sanctum',
    mood: 'Celestial · Starlight Arp',
    bpm: 68,
    accent: '#7fe3ff',
  },
  {
    id: 'crimson_citadel',
    name: 'Crimson Citadel',
    mood: 'War-Keep · Ritual Drums',
    bpm: 88,
    accent: '#f06e54',
  },
  {
    id: 'off',
    name: 'Silence',
    mood: 'Disable background music',
    bpm: 0,
    accent: '#8c948e',
  },
];

const PENTATONIC = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

interface TrackPattern {
  stepMs: number;
  chordBars: number; // steps per chord change
  chords: number[][]; // MIDI notes per chord
  droneMidi: number[]; // bass fifths per chord
  arpPattern: number[]; // index offsets into chord (with octaves)
  arpType: OscillatorType;
  arpCutoff: number;
  arpGain: number;
  arpEvery: number; // step interval
  padType: OscillatorType;
  padCutoff: number;
  padGain: number;
  melody: Array<{ step: number; midi: number; dur: number }>;
  melodyType: OscillatorType;
  melodyGain: number;
  bellNotes: number[];
  bellEvery: number;
  hasDrums?: boolean;
  hasWind?: boolean;
}

const TRACK_PATTERNS: Record<Exclude<MusicTrackId, 'off'>, TrackPattern> = {
  // D Dorian ancient fortress dungeon synth
  vigil_keep: {
    stepMs: 416, // ~72 bpm 8th notes
    chordBars: 16,
    chords: [
      [50, 57, 62, 65], // Dm
      [48, 55, 60, 64], // C
      [46, 53, 58, 62], // Bb
      [45, 52, 57, 60], // Am
    ],
    droneMidi: [38, 36, 34, 33],
    arpPattern: [0, 1, 2, 3, 2, 1, 0, 2],
    arpType: 'triangle',
    arpCutoff: 1180,
    arpGain: 0.085,
    arpEvery: 2,
    padType: 'sawtooth',
    padCutoff: 580,
    padGain: 0.055,
    melody: [
      { step: 0, midi: 69, dur: 2.2 },
      { step: 6, midi: 67, dur: 1.4 },
      { step: 8, midi: 65, dur: 2.8 },
      { step: 16, midi: 64, dur: 2.0 },
      { step: 22, midi: 67, dur: 1.6 },
      { step: 24, midi: 69, dur: 2.6 },
      { step: 32, midi: 70, dur: 2.4 },
      { step: 38, midi: 69, dur: 1.4 },
      { step: 40, midi: 65, dur: 2.8 },
      { step: 48, midi: 64, dur: 2.2 },
      { step: 54, midi: 62, dur: 3.4 },
    ],
    melodyType: 'triangle',
    melodyGain: 0.075,
    bellNotes: [74, 77, 81, 79, 76],
    bellEvery: 16,
  },

  // A Dorian mystical rainforest shrine
  emerald_shrine: {
    stepMs: 454, // ~66 bpm
    chordBars: 16,
    chords: [
      [57, 64, 67, 71], // Am7
      [55, 62, 67, 71], // Gmaj7
      [53, 60, 64, 69], // Fmaj7
      [52, 59, 62, 67], // Em7
    ],
    droneMidi: [45, 43, 41, 40],
    arpPattern: [0, 2, 1, 3, 2, 0, 3, 1],
    arpType: 'sine',
    arpCutoff: 2400,
    arpGain: 0.075,
    arpEvery: 2,
    padType: 'triangle',
    padCutoff: 920,
    padGain: 0.07,
    melody: [
      { step: 2, midi: 76, dur: 2.4 },
      { step: 8, midi: 74, dur: 1.8 },
      { step: 12, midi: 72, dur: 2.6 },
      { step: 20, midi: 71, dur: 2.2 },
      { step: 26, midi: 74, dur: 2.8 },
      { step: 34, midi: 76, dur: 2.2 },
      { step: 40, midi: 79, dur: 2.6 },
      { step: 48, midi: 76, dur: 2.0 },
      { step: 54, midi: 72, dur: 3.4 },
    ],
    melodyType: 'sine',
    melodyGain: 0.085,
    bellNotes: [81, 83, 86, 88, 79],
    bellEvery: 12,
    hasWind: true,
  },

  // C Phrygian dark cavernous dungeon synth
  catacomb_echoes: {
    stepMs: 517, // ~58 bpm
    chordBars: 16,
    chords: [
      [48, 55, 60, 63], // Cm
      [49, 56, 61, 65], // Db
      [48, 55, 58, 63], // Cm7
      [43, 50, 55, 59], // G (phrygian tension)
    ],
    droneMidi: [36, 37, 36, 31],
    arpPattern: [0, 3, 1, 2, 0, 2, 3, 1],
    arpType: 'triangle',
    arpCutoff: 840,
    arpGain: 0.075,
    arpEvery: 4,
    padType: 'sawtooth',
    padCutoff: 420,
    padGain: 0.068,
    melody: [
      { step: 0, midi: 63, dur: 3.8 },
      { step: 12, midi: 61, dur: 2.6 },
      { step: 16, midi: 60, dur: 4.0 },
      { step: 28, midi: 58, dur: 2.4 },
      { step: 32, midi: 63, dur: 3.2 },
      { step: 44, midi: 61, dur: 2.6 },
      { step: 48, midi: 59, dur: 4.2 },
    ],
    melodyType: 'sawtooth',
    melodyGain: 0.038,
    bellNotes: [72, 75, 73, 67, 79],
    bellEvery: 16,
    hasWind: true,
  },

  // F Lydian ethereal astral sanctum
  astral_sanctum: {
    stepMs: 441, // ~68 bpm
    chordBars: 16,
    chords: [
      [53, 60, 64, 69], // Fmaj7
      [55, 62, 67, 71], // G
      [57, 64, 67, 72], // Am7
      [52, 59, 64, 67], // Em7
    ],
    droneMidi: [41, 43, 45, 40],
    arpPattern: [0, 1, 3, 2, 1, 3, 2, 0],
    arpType: 'sine',
    arpCutoff: 3200,
    arpGain: 0.068,
    arpEvery: 1,
    padType: 'triangle',
    padCutoff: 1180,
    padGain: 0.062,
    melody: [
      { step: 0, midi: 77, dur: 2.8 },
      { step: 8, midi: 76, dur: 2.4 },
      { step: 16, midi: 79, dur: 3.0 },
      { step: 24, midi: 76, dur: 2.2 },
      { step: 32, midi: 81, dur: 2.8 },
      { step: 40, midi: 79, dur: 2.0 },
      { step: 48, midi: 76, dur: 2.6 },
      { step: 56, midi: 74, dur: 3.2 },
    ],
    melodyType: 'sine',
    melodyGain: 0.072,
    bellNotes: [84, 88, 91, 83, 86],
    bellEvery: 8,
  },

  // E Minor war-keep ritual combat dungeon synth
  crimson_citadel: {
    stepMs: 340, // ~88 bpm 8th notes
    chordBars: 16,
    chords: [
      [52, 59, 64, 67], // Em
      [48, 55, 60, 64], // C
      [50, 57, 62, 66], // D
      [47, 54, 59, 63], // B
    ],
    droneMidi: [40, 36, 38, 35],
    arpPattern: [0, 2, 1, 2, 3, 2, 1, 0],
    arpType: 'sawtooth',
    arpCutoff: 960,
    arpGain: 0.048,
    arpEvery: 2,
    padType: 'sawtooth',
    padCutoff: 540,
    padGain: 0.052,
    melody: [
      { step: 0, midi: 64, dur: 1.8 },
      { step: 4, midi: 67, dur: 1.6 },
      { step: 8, midi: 66, dur: 2.0 },
      { step: 12, midi: 64, dur: 1.8 },
      { step: 16, midi: 67, dur: 2.2 },
      { step: 22, midi: 69, dur: 1.4 },
      { step: 24, midi: 71, dur: 2.4 },
      { step: 32, midi: 74, dur: 1.8 },
      { step: 38, midi: 71, dur: 1.4 },
      { step: 40, midi: 69, dur: 2.0 },
      { step: 48, midi: 66, dur: 2.4 },
      { step: 56, midi: 64, dur: 2.8 },
    ],
    melodyType: 'triangle',
    melodyGain: 0.072,
    bellNotes: [76, 79, 78, 71],
    bellEvery: 16,
    hasDrums: true,
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function createReverbImpulse(ctx: AudioContext, seconds = 2.6, decay = 2.4): AudioBuffer {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      const white = Math.random() * 2 - 1;
      // Gentle darkening across the cavern tail
      lp = lp * 0.72 + white * 0.28;
      data[i] = lp * env;
    }
  }
  return buffer;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicDry: GainNode | null = null;
  private musicReverb: ConvolverNode | null = null;
  private musicReverbSend: GainNode | null = null;
  private windNode: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;

  private muted = false;
  private sfxVolume = 0.8;
  private musicVolume = 0.65;
  private musicTrack: MusicTrackId = 'vigil_keep';

  private musicTimer: number | null = null;
  private musicStep = 0;
  private activePadTrack: MusicTrackId | null = null;

  private xpComboStep = 0;
  private lastXpTime = 0;
  private lastHitTime = 0;
  private lastCastTime = 0;

  setMuted(muted: boolean) {
    this.muted = muted;
    this.applyBusGains();
    if (!muted) {
      this.ensureMusicScheduler();
    }
  }

  setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    this.applyBusGains();
  }

  setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    this.applyBusGains();
  }

  setMusicTrack(track: MusicTrackId) {
    if (this.musicTrack === track) return;
    this.musicTrack = track;
    this.musicStep = 0;
    this.activePadTrack = null;
    this.restartMusicScheduler();
    this.applyBusGains();
  }

  syncAudioSettings(settings: {
    muted: boolean;
    musicTrack: MusicTrackId;
    musicVolume: number;
    sfxVolume: number;
  }) {
    const trackChanged = this.musicTrack !== settings.musicTrack;
    this.muted = settings.muted;
    this.musicVolume = Math.max(0, Math.min(1, settings.musicVolume));
    this.sfxVolume = Math.max(0, Math.min(1, settings.sfxVolume));
    if (trackChanged) {
      this.musicTrack = settings.musicTrack;
      this.musicStep = 0;
      this.activePadTrack = null;
      this.restartMusicScheduler();
    } else {
      this.ensureMusicScheduler();
    }
    this.applyBusGains();
  }

  isMuted(): boolean {
    return this.muted;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.initBuses(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          this.applyBusGains();
          this.ensureMusicScheduler();
        })
        .catch(() => {});
    } else if (this.ctx && this.ctx.state === 'running') {
      this.applyBusGains();
      this.ensureMusicScheduler();
    }
  }

  dispose() {
    this.stopMusicScheduler();
    if (this.windNode) {
      try {
        this.windNode.stop();
      } catch {
        // Ignore already-stopped source
      }
      this.windNode = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.sfxBus = null;
    this.musicBus = null;
    this.musicDry = null;
    this.musicReverb = null;
    this.musicReverbSend = null;
    this.windGain = null;
  }

  private initBuses(ctx: AudioContext) {
    // Dedicated SFX bus
    const sfxBus = ctx.createGain();
    sfxBus.gain.value = this.muted ? 0 : this.sfxVolume;
    sfxBus.connect(ctx.destination);
    this.sfxBus = sfxBus;

    // Dedicated Music master bus with warm analog lowpass rolloff
    const musicBus = ctx.createGain();
    musicBus.gain.value = this.targetMusicGain();
    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowpass';
    warmth.frequency.value = 4600;
    warmth.Q.value = 0.6;
    musicBus.connect(warmth);
    warmth.connect(ctx.destination);
    this.musicBus = musicBus;

    const musicDry = ctx.createGain();
    musicDry.gain.value = 0.78;
    musicDry.connect(musicBus);
    this.musicDry = musicDry;

    // Procedural cavern convolution reverb send
    const reverb = ctx.createConvolver();
    reverb.buffer = createReverbImpulse(ctx, 2.7, 2.35);
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.56;
    const reverbHp = ctx.createBiquadFilter();
    reverbHp.type = 'highpass';
    reverbHp.frequency.value = 180;
    reverbSend.connect(reverb);
    reverb.connect(reverbHp);
    reverbHp.connect(musicBus);
    this.musicReverb = reverb;
    this.musicReverbSend = reverbSend;

    // Soft looping wind-shimmer noise bed for mystical tracks
    const bufLen = ctx.sampleRate * 3;
    const windBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const wd = windBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufLen; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      wd[i] = last * 2.2;
    }
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = windBuf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 520;
    windFilter.Q.value = 1.2;
    const windLfo = ctx.createOscillator();
    const windLfoGain = ctx.createGain();
    windLfo.frequency.value = 0.09;
    windLfoGain.gain.value = 220;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(reverbSend);
    windSrc.start();

    this.windNode = windSrc;
    this.windGain = windGain;
  }

  private targetMusicGain(): number {
    if (this.muted || this.musicTrack === 'off') return 0;
    return this.musicVolume * 0.44;
  }

  private applyBusGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sfxBus) {
      this.sfxBus.gain.cancelScheduledValues(now);
      this.sfxBus.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, now, 0.03);
    }
    if (this.musicBus) {
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(this.targetMusicGain(), now, 0.12);
    }
    if (this.windGain) {
      const wantsWind =
        !this.muted &&
        this.musicTrack !== 'off' &&
        Boolean(TRACK_PATTERNS[this.musicTrack].hasWind);
      this.windGain.gain.cancelScheduledValues(now);
      this.windGain.gain.setTargetAtTime(wantsWind ? 0.055 : 0, now, 0.5);
    }
  }

  private stopMusicScheduler() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private restartMusicScheduler() {
    this.stopMusicScheduler();
    this.ensureMusicScheduler();
  }

  private ensureMusicScheduler() {
    if (this.musicTimer !== null) return;
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.musicTrack === 'off') return;
    const pat = TRACK_PATTERNS[this.musicTrack];
    // Fire the first chord immediately for responsive feel
    this.playMusicStep();
    this.musicTimer = window.setInterval(() => this.playMusicStep(), pat.stepMs);
  }

  private playMusicStep() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted || this.musicTrack === 'off') return;
    if (!this.musicDry || !this.musicReverbSend) return;

    const trackId = this.musicTrack;
    const pat = TRACK_PATTERNS[trackId];
    const totalSteps = pat.chordBars * pat.chords.length;
    const step = this.musicStep % totalSteps;
    const chordIdx = Math.floor(step / pat.chordBars);
    const localStep = step % pat.chordBars;
    const chord = pat.chords[chordIdx];
    const stepSec = pat.stepMs / 1000;
    const now = ctx.currentTime + 0.02;

    // 1. Evolving atmospheric choir/organ pad + deep drone on each chord change
    if (localStep === 0 || this.activePadTrack !== trackId) {
      this.activePadTrack = trackId;
      const chordDur = pat.chordBars * stepSec;
      this.triggerPadChord(chord, pat.droneMidi[chordIdx], pat, now, chordDur);
    }

    // 2. Arpeggiated harp / lute / crystal voice
    if (localStep % pat.arpEvery === 0) {
      const idx = pat.arpPattern[Math.floor(localStep / pat.arpEvery) % pat.arpPattern.length];
      const baseMidi = chord[idx % chord.length];
      const octaveBoost = trackId === 'astral_sanctum' && localStep % 4 === 2 ? 12 : 12;
      this.triggerArpNote(
        baseMidi + octaveBoost,
        pat.arpType,
        pat.arpCutoff,
        pat.arpGain,
        now,
        stepSec * Math.max(1.8, pat.arpEvery * 1.65)
      );
    }

    // 3. Lead dungeon synth / flute melody
    for (const note of pat.melody) {
      if (note.step === step) {
        this.triggerMelodyNote(
          note.midi,
          pat.melodyType,
          pat.melodyGain,
          now,
          note.dur * stepSec
        );
      }
    }

    // 4. Distant cavern bell chime
    if (step % pat.bellEvery === 0) {
      const bellMidi = pat.bellNotes[(step / pat.bellEvery) % pat.bellNotes.length | 0];
      this.triggerBellChime(bellMidi, now, 3.2);
    }

    // 5. Ritual frame-drum / war-tom pulse for Crimson Citadel
    if (pat.hasDrums) {
      if (localStep % 4 === 0) {
        this.triggerWarDrum(now, localStep === 0 ? 0.14 : 0.095, localStep === 0 ? 64 : 76);
      } else if (localStep % 4 === 2) {
        this.triggerShaker(now, 0.022);
      }
      if (localStep === 14) {
        this.triggerWarDrum(now, 0.065, 92);
      }
    }

    this.musicStep = (this.musicStep + 1) % totalSteps;
  }

  private triggerPadChord(
    chord: number[],
    droneMidi: number,
    pat: TrackPattern,
    now: number,
    dur: number
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.musicDry || !this.musicReverbSend) return;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(pat.padCutoff * 0.72, now);
    filter.frequency.linearRampToValueAtTime(pat.padCutoff * 1.25, now + dur * 0.52);
    filter.frequency.linearRampToValueAtTime(pat.padCutoff * 0.68, now + dur);
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(pat.padGain, now + Math.min(1.6, dur * 0.25));
    gain.gain.setValueAtTime(pat.padGain * 0.92, now + dur * 0.78);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur + 1.4);

    filter.connect(gain);
    gain.connect(this.musicDry);
    gain.connect(this.musicReverbSend);

    // Rich detuned chord pad voices
    for (const midi of chord) {
      const freq = midiToFreq(midi);
      for (const detune of [-7, 7]) {
        const osc = ctx.createOscillator();
        osc.type = pat.padType;
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(detune, now);
        osc.connect(filter);
        osc.start(now);
        osc.stop(now + dur + 1.5);
      }
    }

    // Deep sub-bass foundation drone (root + fifth)
    const subFreq = midiToFreq(droneMidi);
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(subFreq, now);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.0005, now);
    subGain.gain.linearRampToValueAtTime(0.11, now + 0.9);
    subGain.gain.exponentialRampToValueAtTime(0.0008, now + dur + 1.2);
    sub.connect(subGain);
    subGain.connect(this.musicDry);
    sub.start(now);
    sub.stop(now + dur + 1.3);
  }

  private triggerArpNote(
    midi: number,
    type: OscillatorType,
    cutoff: number,
    peakGain: number,
    now: number,
    dur: number
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.musicDry || !this.musicReverbSend) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(midiToFreq(midi), now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.35), now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicDry);
    gain.connect(this.musicReverbSend);
    osc.start(now);
    osc.stop(now + dur + 0.06);
  }

  private triggerMelodyNote(
    midi: number,
    type: OscillatorType,
    peakGain: number,
    now: number,
    dur: number
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.musicDry || !this.musicReverbSend) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(midiToFreq(midi), now);

    // Subtle medieval vibrato
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.frequency.value = 4.6;
    vibGain.gain.value = type === 'sine' ? 2.4 : 1.6;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);
    vib.start(now);
    vib.stop(now + dur + 0.25);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur + 0.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicDry);
    gain.connect(this.musicReverbSend);
    osc.start(now);
    osc.stop(now + dur + 0.26);
  }

  private triggerBellChime(midi: number, now: number, dur: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicReverbSend) return;
    const baseFreq = midiToFreq(midi);
    // Harmonic + inharmonic shimmer pair
    for (const [ratio, amp] of [
      [1, 0.042],
      [2.756, 0.014],
    ]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * ratio, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0004, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + dur / ratio);
      osc.connect(gain);
      gain.connect(this.musicReverbSend);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }
  }

  private triggerWarDrum(now: number, peak: number, startFreq: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicDry || !this.musicReverbSend) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.24);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);
    osc.connect(gain);
    gain.connect(this.musicDry);
    gain.connect(this.musicReverbSend);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  private triggerShaker(now: number, peak: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicDry) return;
    const len = Math.floor(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3400;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicDry);
    src.start(now);
  }

  private getSfxTarget(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted || this.sfxVolume <= 0 || !this.ctx || this.ctx.state !== 'running') {
      return null;
    }
    return { ctx: this.ctx, out: this.sfxBus ?? this.ctx.destination };
  }

  playXpPickup() {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;
    if (now - this.lastXpTime > 0.7) {
      this.xpComboStep = 0;
    } else {
      this.xpComboStep = Math.min(PENTATONIC.length - 1, this.xpComboStep + 1);
    }
    this.lastXpTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const freq = PENTATONIC[this.xpComboStep];
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playHit(isCrit = false) {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;
    if (now - this.lastHitTime < 0.045) return;
    this.lastHitTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isCrit ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isCrit ? 340 : 195, now);
    osc.frequency.exponentialRampToValueAtTime(isCrit ? 120 : 78, now + 0.07);

    gain.gain.setValueAtTime(isCrit ? 0.065 : 0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playPlayerHurt() {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.18);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playDash() {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate * 0.16;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(500, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + 0.12);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);
  }

  playCast(kind: 'fire' | 'wind' | 'thunder' | 'magic' = 'magic') {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;
    if (now - this.lastCastTime < 0.08) return;
    this.lastCastTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (kind === 'thunder') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.09);
    } else if (kind === 'fire') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.1);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(kind === 'wind' ? 480 : 420, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'wind' ? 680 : 540, now + 0.08);
    }

    gain.gain.setValueAtTime(0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.1);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playLevelUp() {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(n, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.38);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  playChest() {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(n, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  playBossHorn() {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;
    const freqs = [98, 146.83];
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.96, now + 0.8);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.92);
    });
  }

  playUiClick() {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.045);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.065);
  }
}
