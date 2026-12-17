import type { Avatar3DAnimationState } from '../types/campuspilot';
import type { SpatialProductKind } from '../data/spatialDirectory';

export type SoundscapeTextureKind =
  | 'typing'
  | 'ui-clicks'
  | 'studio-shimmer'
  | 'paper-breeze'
  | 'pulse-beacon'
  | 'hush';

export interface SoundscapeProfile {
  id: string;
  label: string;
  baseFreqHz: number;
  harmonicFreqHz: number;
  filterCutoffHz: number;
  textureType: SoundscapeTextureKind;
  textureIntervalMs: number;
  ambientGain: number;
  textureGain: number;
}

export interface SoundscapeContextInput {
  focusKind: 'all' | 'module' | 'department' | 'employee';
  departmentId?: string;
  product?: SpatialProductKind;
  moduleId?: string;
  userAnimState?: Avatar3DAnimationState;
}

export function resolveSoundscapeProfile(
  input: SoundscapeContextInput
): SoundscapeProfile {
  if (input.focusKind === 'employee' && input.userAnimState === 'sleeping') {
    return {
      id: 'sleep-hush',
      label: 'Away · Quiet Night Hush',
      baseFreqHz: 98,
      harmonicFreqHz: 147,
      filterCutoffHz: 240,
      textureType: 'hush',
      textureIntervalMs: 2800,
      ambientGain: 0.014,
      textureGain: 0.0,
    };
  }

  if (input.focusKind === 'employee' && input.product) {
    switch (input.product) {
      case 'Bitbucket':
        return {
          id: 'bitbucket-typing',
          label: 'Bitbucket · Light Keystrokes',
          baseFreqHz: 130.81, // C3
          harmonicFreqHz: 196.0, // G3
          filterCutoffHz: 460,
          textureType: 'typing',
          textureIntervalMs: 260,
          ambientGain: 0.022,
          textureGain: 0.032,
        };
      case 'Jira':
        return {
          id: 'jira-triage',
          label: 'Jira · Sprint Keystrokes & Taps',
          baseFreqHz: 146.83, // D3
          harmonicFreqHz: 220.0, // A3
          filterCutoffHz: 520,
          textureType: 'typing',
          textureIntervalMs: 320,
          ambientGain: 0.022,
          textureGain: 0.028,
        };
      case 'Slack':
        return {
          id: 'slack-clicks',
          label: 'Slack · Soft UI Pings',
          baseFreqHz: 164.81, // E3
          harmonicFreqHz: 246.94, // B3
          filterCutoffHz: 600,
          textureType: 'ui-clicks',
          textureIntervalMs: 920,
          ambientGain: 0.02,
          textureGain: 0.03,
        };
      case 'JSM':
        return {
          id: 'jsm-clicks',
          label: 'JSM · Queue Dispatch Taps',
          baseFreqHz: 155.56, // Eb3
          harmonicFreqHz: 233.08, // Bb3
          filterCutoffHz: 560,
          textureType: 'ui-clicks',
          textureIntervalMs: 840,
          ambientGain: 0.021,
          textureGain: 0.028,
        };
      case 'Loom':
        return {
          id: 'loom-studio',
          label: 'Loom · Warm Studio Shimmer',
          baseFreqHz: 174.61, // F3
          harmonicFreqHz: 261.63, // C4
          filterCutoffHz: 680,
          textureType: 'studio-shimmer',
          textureIntervalMs: 1450,
          ambientGain: 0.024,
          textureGain: 0.026,
        };
      case 'Confluence':
        return {
          id: 'confluence-paper',
          label: 'Confluence · Soft Page & Breeze',
          baseFreqHz: 138.59, // C#3
          harmonicFreqHz: 207.65, // G#3
          filterCutoffHz: 420,
          textureType: 'paper-breeze',
          textureIntervalMs: 1200,
          ambientGain: 0.021,
          textureGain: 0.024,
        };
    }
  }

  if (input.focusKind === 'department' && input.departmentId) {
    switch (input.departmentId) {
      case 'dept-eng':
        return {
          id: 'dept-eng-room',
          label: 'Engineering · Keyboard Floor',
          baseFreqHz: 130.81,
          harmonicFreqHz: 196.0,
          filterCutoffHz: 460,
          textureType: 'typing',
          textureIntervalMs: 310,
          ambientGain: 0.022,
          textureGain: 0.028,
        };
      case 'dept-devops':
        return {
          id: 'dept-devops-room',
          label: 'DevOps & SRE · Telemetry Hum',
          baseFreqHz: 116.54, // Bb2
          harmonicFreqHz: 174.61, // F3
          filterCutoffHz: 440,
          textureType: 'pulse-beacon',
          textureIntervalMs: 980,
          ambientGain: 0.024,
          textureGain: 0.025,
        };
      case 'dept-support':
        return {
          id: 'dept-support-room',
          label: 'Support · Soft Queue Chimes',
          baseFreqHz: 164.81,
          harmonicFreqHz: 246.94,
          filterCutoffHz: 580,
          textureType: 'ui-clicks',
          textureIntervalMs: 880,
          ambientGain: 0.021,
          textureGain: 0.027,
        };
      case 'dept-marketing':
        return {
          id: 'dept-marketing-room',
          label: 'Marketing · Studio Atmosphere',
          baseFreqHz: 174.61,
          harmonicFreqHz: 261.63,
          filterCutoffHz: 650,
          textureType: 'studio-shimmer',
          textureIntervalMs: 1350,
          ambientGain: 0.023,
          textureGain: 0.025,
        };
      case 'dept-ops':
        return {
          id: 'dept-ops-room',
          label: 'HR & Finance · Calm Paper Room',
          baseFreqHz: 146.83,
          harmonicFreqHz: 220.0,
          filterCutoffHz: 400,
          textureType: 'paper-breeze',
          textureIntervalMs: 1250,
          ambientGain: 0.02,
          textureGain: 0.022,
        };
    }
  }

  if (input.focusKind === 'module' && input.moduleId) {
    if (input.moduleId === 'video-briefings') {
      return {
        id: 'mod-video',
        label: 'Video Briefings · Studio Pad',
        baseFreqHz: 174.61,
        harmonicFreqHz: 261.63,
        filterCutoffHz: 640,
        textureType: 'studio-shimmer',
        textureIntervalMs: 1400,
        ambientGain: 0.022,
        textureGain: 0.024,
      };
    }
    if (input.moduleId === 'knowledge-flow' || input.moduleId === 'decision-memory') {
      return {
        id: 'mod-knowledge',
        label: 'Knowledge · Archival Resonance',
        baseFreqHz: 138.59,
        harmonicFreqHz: 207.65,
        filterCutoffHz: 430,
        textureType: 'paper-breeze',
        textureIntervalMs: 1300,
        ambientGain: 0.02,
        textureGain: 0.022,
      };
    }
    return {
      id: `mod-${input.moduleId}`,
      label: 'Module Orbit · Soft Telemetry',
      baseFreqHz: 146.83,
      harmonicFreqHz: 220.0,
      filterCutoffHz: 520,
      textureType: 'pulse-beacon',
      textureIntervalMs: 1050,
      ambientGain: 0.022,
      textureGain: 0.024,
    };
  }

  return {
    id: 'plaza-ambient',
    label: 'Org Plaza · Spatial Core Hum',
    baseFreqHz: 123.47, // B2
    harmonicFreqHz: 185.0, // F#3
    filterCutoffHz: 480,
    textureType: 'pulse-beacon',
    textureIntervalMs: 1280,
    ambientGain: 0.02,
    textureGain: 0.02,
  };
}

export interface SpatialVec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Pure Web Audio HRTF spatial soundscape synthesizer with zero external audio assets.
 * Generates subtle ambient harmonic beds and spatialized micro-textures (light keystrokes,
 * soft UI clicks, studio shimmers, and calm paper breezes) positioned in 3D space.
 */
export class SpatialSoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private panner: PannerNode | null = null;
  private ambientGainNode: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private oscBase: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private textureTimer: number | null = null;
  private currentProfile: SoundscapeProfile = resolveSoundscapeProfile({
    focusKind: 'all',
  });
  private sourcePos: SpatialVec3 = { x: 0, y: 1.8, z: 0 };
  private enabled = false;
  private disposed = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getCurrentProfile(): SoundscapeProfile {
    return this.currentProfile;
  }

  private ensureInitialized(): boolean {
    if (this.disposed || typeof window === 'undefined') return false;
    if (this.ctx) return true;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;

    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 2.5;
    panner.maxDistance = 45;
    panner.rolloffFactor = 1.15;

    const ambientGainNode = ctx.createGain();
    ambientGainNode.gain.value = this.currentProfile.ambientGain;

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = this.currentProfile.filterCutoffHz;
    droneFilter.Q.value = 0.7;

    const oscBase = ctx.createOscillator();
    oscBase.type = 'sine';
    oscBase.frequency.value = this.currentProfile.baseFreqHz;

    const oscHarmonic = ctx.createOscillator();
    oscHarmonic.type = 'triangle';
    oscHarmonic.frequency.value = this.currentProfile.harmonicFreqHz;

    const harmonicSubGain = ctx.createGain();
    harmonicSubGain.gain.value = 0.28;

    oscBase.connect(droneFilter);
    oscHarmonic.connect(harmonicSubGain);
    harmonicSubGain.connect(droneFilter);
    droneFilter.connect(ambientGainNode);
    ambientGainNode.connect(panner);
    panner.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Precompute a 1.5s soft noise buffer for keystroke/paper micro-transients
    const bufferSize = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = white * 0.5 + lastOut * 1.8;
    }

    oscBase.start();
    oscHarmonic.start();

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.panner = panner;
    this.ambientGainNode = ambientGainNode;
    this.droneFilter = droneFilter;
    this.oscBase = oscBase;
    this.oscHarmonic = oscHarmonic;
    this.noiseBuffer = buffer;
    this.applySourcePosition(this.sourcePos);
    return true;
  }

  public async setEnabled(nextEnabled: boolean): Promise<boolean> {
    if (this.disposed) return false;
    this.enabled = nextEnabled;

    if (nextEnabled) {
      if (!this.ensureInitialized() || !this.ctx || !this.masterGain) {
        this.enabled = false;
        return false;
      }
      if (this.ctx.state === 'suspended') {
        try {
          await this.ctx.resume();
        } catch {
          return false;
        }
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.85, now, 0.25);
      this.scheduleTextureLoop();
      return true;
    }

    this.stopTextureLoop();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0, now, 0.12);
    }
    return false;
  }

  public unlockOnGesture(): void {
    if (!this.enabled || this.disposed) return;
    if (!this.ctx) {
      void this.setEnabled(true);
      return;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => {
        if (this.ctx && this.masterGain && this.enabled) {
          this.masterGain.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.2);
          this.scheduleTextureLoop();
        }
      });
    }
  }

  public setProfile(profile: SoundscapeProfile): void {
    const profileChanged = this.currentProfile.id !== profile.id;
    this.currentProfile = profile;
    if (!this.ctx || this.disposed) return;

    const now = this.ctx.currentTime;
    this.oscBase?.frequency.setTargetAtTime(profile.baseFreqHz, now, 0.35);
    this.oscHarmonic?.frequency.setTargetAtTime(profile.harmonicFreqHz, now, 0.35);
    this.droneFilter?.frequency.setTargetAtTime(profile.filterCutoffHz, now, 0.35);
    this.ambientGainNode?.gain.setTargetAtTime(profile.ambientGain, now, 0.35);

    if (profileChanged && this.enabled) {
      this.scheduleTextureLoop();
    }
  }

  public updateSpatialPositions(
    source: SpatialVec3,
    listenerPos: SpatialVec3,
    listenerForward: SpatialVec3,
    listenerUp: SpatialVec3
  ): void {
    this.sourcePos = source;
    if (!this.ctx || !this.panner || this.disposed) return;

    this.applySourcePosition(source);
    const listener = this.ctx.listener;
    const now = this.ctx.currentTime;

    if ('positionX' in listener) {
      listener.positionX.setTargetAtTime(listenerPos.x, now, 0.05);
      listener.positionY.setTargetAtTime(listenerPos.y, now, 0.05);
      listener.positionZ.setTargetAtTime(listenerPos.z, now, 0.05);
      listener.forwardX.setTargetAtTime(listenerForward.x, now, 0.05);
      listener.forwardY.setTargetAtTime(listenerForward.y, now, 0.05);
      listener.forwardZ.setTargetAtTime(listenerForward.z, now, 0.05);
      listener.upX.setTargetAtTime(listenerUp.x, now, 0.05);
      listener.upY.setTargetAtTime(listenerUp.y, now, 0.05);
      listener.upZ.setTargetAtTime(listenerUp.z, now, 0.05);
    }
  }

  private applySourcePosition(pos: SpatialVec3): void {
    if (!this.ctx || !this.panner) return;
    const now = this.ctx.currentTime;
    if ('positionX' in this.panner) {
      this.panner.positionX.setTargetAtTime(pos.x, now, 0.08);
      this.panner.positionY.setTargetAtTime(pos.y, now, 0.08);
      this.panner.positionZ.setTargetAtTime(pos.z, now, 0.08);
    }
  }

  private scheduleTextureLoop(): void {
    this.stopTextureLoop();
    if (!this.enabled || this.disposed) return;

    const queueNext = () => {
      if (!this.enabled || this.disposed) return;
      const baseMs = this.currentProfile.textureIntervalMs;
      const jitter = 0.7 + Math.random() * 0.65;
      this.textureTimer = window.setTimeout(() => {
        if (!this.enabled || this.disposed) return;
        this.triggerCurrentTextureEvent();
        queueNext();
      }, Math.max(140, Math.round(baseMs * jitter)));
    };
    queueNext();
  }

  private stopTextureLoop(): void {
    if (this.textureTimer !== null) {
      clearTimeout(this.textureTimer);
      this.textureTimer = null;
    }
  }

  private triggerCurrentTextureEvent(): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.panner) return;
    const { textureType, textureGain } = this.currentProfile;
    if (textureGain <= 0 || textureType === 'hush') return;

    if (textureType === 'typing') {
      // Subtle 1–3 light keystroke taps in a brief burst
      this.triggerKeystrokeTap(textureGain);
      if (Math.random() > 0.45) {
        window.setTimeout(() => {
          if (this.enabled && !this.disposed) {
            this.triggerKeystrokeTap(textureGain * 0.8);
          }
        }, 78 + Math.random() * 48);
      }
      return;
    }

    if (textureType === 'ui-clicks') {
      this.triggerSoftUiClick(textureGain, 540 + Math.random() * 240);
      return;
    }

    if (textureType === 'studio-shimmer') {
      this.triggerStudioShimmer(textureGain);
      return;
    }

    if (textureType === 'paper-breeze') {
      this.triggerPaperBrush(textureGain);
      return;
    }

    if (textureType === 'pulse-beacon') {
      this.triggerSoftUiClick(textureGain * 0.85, 392 + Math.random() * 140);
    }
  }

  private triggerKeystrokeTap(gainAmount: number): void {
    if (!this.ctx || !this.panner || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1900 + Math.random() * 1100;
    bandpass.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainAmount, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

    src.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(this.panner);

    const offset = Math.random() * 0.9;
    src.start(now, offset, 0.035);
  }

  private triggerSoftUiClick(gainAmount: number, freqHz: number): void {
    if (!this.ctx || !this.panner) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqHz, now);
    osc.frequency.exponentialRampToValueAtTime(freqHz * 1.18, now + 0.045);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainAmount, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    osc.connect(gain);
    gain.connect(this.panner);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  private triggerStudioShimmer(gainAmount: number): void {
    if (!this.ctx || !this.panner) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77];
    const freq = notes[Math.floor(Math.random() * notes.length)];

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainAmount * 0.7, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    osc.connect(gain);
    gain.connect(this.panner);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  private triggerPaperBrush(gainAmount: number): void {
    if (!this.ctx || !this.panner || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(950, now);
    lowpass.frequency.exponentialRampToValueAtTime(420, now + 0.16);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainAmount * 0.65, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    src.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(this.panner);
    src.start(now, Math.random() * 0.7, 0.2);
  }

  public playInteractionClick(pitch: 'soft' | 'focus' | 'jump' | 'sleep' = 'soft'): void {
    if (!this.enabled || this.disposed) return;
    if (!this.ctx) {
      void this.setEnabled(true);
      return;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.ctx.state !== 'running' || !this.panner) return;

    if (pitch === 'jump') {
      this.triggerSoftUiClick(0.038, 523.25);
      window.setTimeout(() => {
        if (this.enabled && !this.disposed) {
          this.triggerSoftUiClick(0.032, 659.25);
        }
      }, 65);
      return;
    }

    if (pitch === 'sleep') {
      this.triggerSoftUiClick(0.025, 293.66);
      return;
    }

    if (pitch === 'focus') {
      this.triggerSoftUiClick(0.034, 620);
      return;
    }

    this.triggerSoftUiClick(0.026, 480);
  }

  public dispose(): void {
    this.disposed = true;
    this.stopTextureLoop();
    try {
      this.oscBase?.stop();
    } catch {
      // Ignore already stopped oscillator
    }
    try {
      this.oscHarmonic?.stop();
    } catch {
      // Ignore already stopped oscillator
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.masterGain = null;
    this.panner = null;
    this.ambientGainNode = null;
    this.droneFilter = null;
    this.oscBase = null;
    this.oscHarmonic = null;
    this.noiseBuffer = null;
  }
}
