import { SoundProfileId, SurfaceType, TrafficVehicleClass, WeaponId, WeatherType } from '../types';

interface EngineVoicePreset {
  cylinders: number;
  idleHz: number;
  maxHz: number;
  subRatio: number;
  bankRatio: number;
  bankGain: number;
  harmonicRatio: number;
  harmonicGain: number;
  intakeNoiseGain: number;
  filterIdleHz: number;
  filterMaxHz: number;
  bodyResonanceHz: number;
  bodyResonanceGain: number;
  saturateDrive: number;
  lopeRateHz: number;
  lopeDepth: number;
  harmonicWeights: number[];
  hasTurbo: boolean;
  turboToneHz: number;
  hasSupercharger: boolean;
  crackleChance: number;
  shiftBarkGain: number;
}

const VOICE_PRESETS: Record<SoundProfileId, EngineVoicePreset> = {
  inline6_turbo: {
    cylinders: 6,
    idleHz: 44,
    maxHz: 262,
    subRatio: 0.5,
    bankRatio: 1.5,
    bankGain: 0.36,
    harmonicRatio: 2.0,
    harmonicGain: 0.22,
    intakeNoiseGain: 0.24,
    filterIdleHz: 250,
    filterMaxHz: 1680,
    bodyResonanceHz: 205,
    bodyResonanceGain: 6.0,
    saturateDrive: 1.75,
    lopeRateHz: 5.5,
    lopeDepth: 0.035,
    harmonicWeights: [1.0, 0.58, 0.44, 0.24, 0.16, 0.13, 0.07, 0.045, 0.028, 0.016, 0.01, 0.006],
    hasTurbo: true,
    turboToneHz: 2250,
    hasSupercharger: false,
    crackleChance: 0.42,
    shiftBarkGain: 0.08,
  },
  v8_biturbo: {
    cylinders: 8,
    idleHz: 35,
    maxHz: 230,
    subRatio: 0.5,
    bankRatio: 1.008,
    bankGain: 0.48,
    harmonicRatio: 2.0,
    harmonicGain: 0.18,
    intakeNoiseGain: 0.26,
    filterIdleHz: 205,
    filterMaxHz: 1460,
    bodyResonanceHz: 142,
    bodyResonanceGain: 7.0,
    saturateDrive: 2.05,
    lopeRateHz: 6.8,
    lopeDepth: 0.055,
    harmonicWeights: [1.0, 0.74, 0.38, 0.34, 0.18, 0.13, 0.08, 0.05, 0.028, 0.016, 0.009, 0.005],
    hasTurbo: true,
    turboToneHz: 1950,
    hasSupercharger: false,
    crackleChance: 0.48,
    shiftBarkGain: 0.1,
  },
  v10_na: {
    cylinders: 10,
    idleHz: 53,
    maxHz: 348,
    subRatio: 0.5,
    bankRatio: 1.25,
    bankGain: 0.4,
    harmonicRatio: 2.5,
    harmonicGain: 0.28,
    intakeNoiseGain: 0.3,
    filterIdleHz: 300,
    filterMaxHz: 2320,
    bodyResonanceHz: 255,
    bodyResonanceGain: 5.5,
    saturateDrive: 1.85,
    lopeRateHz: 6.2,
    lopeDepth: 0.025,
    harmonicWeights: [1.0, 0.5, 0.36, 0.28, 0.26, 0.13, 0.085, 0.05, 0.032, 0.02, 0.012, 0.007],
    hasTurbo: false,
    turboToneHz: 0,
    hasSupercharger: false,
    crackleChance: 0.36,
    shiftBarkGain: 0.11,
  },
  v12_exotic: {
    cylinders: 12,
    idleHz: 56,
    maxHz: 378,
    subRatio: 0.5,
    bankRatio: 1.5,
    bankGain: 0.34,
    harmonicRatio: 3.0,
    harmonicGain: 0.26,
    intakeNoiseGain: 0.28,
    filterIdleHz: 330,
    filterMaxHz: 2520,
    bodyResonanceHz: 270,
    bodyResonanceGain: 5.0,
    saturateDrive: 1.7,
    lopeRateHz: 5.0,
    lopeDepth: 0.02,
    harmonicWeights: [1.0, 0.44, 0.34, 0.22, 0.17, 0.21, 0.085, 0.05, 0.03, 0.018, 0.01, 0.006],
    hasTurbo: false,
    turboToneHz: 0,
    hasSupercharger: false,
    crackleChance: 0.3,
    shiftBarkGain: 0.1,
  },
  v8_flatplane: {
    cylinders: 8,
    idleHz: 49,
    maxHz: 325,
    subRatio: 0.5,
    bankRatio: 2.0,
    bankGain: 0.3,
    harmonicRatio: 2.0,
    harmonicGain: 0.26,
    intakeNoiseGain: 0.26,
    filterIdleHz: 280,
    filterMaxHz: 2120,
    bodyResonanceHz: 230,
    bodyResonanceGain: 5.5,
    saturateDrive: 1.85,
    lopeRateHz: 6.5,
    lopeDepth: 0.03,
    harmonicWeights: [1.0, 0.62, 0.4, 0.3, 0.18, 0.12, 0.075, 0.045, 0.025, 0.014, 0.008, 0.005],
    hasTurbo: true,
    turboToneHz: 2450,
    hasSupercharger: false,
    crackleChance: 0.3,
    shiftBarkGain: 0.09,
  },
  flat6_gt3: {
    cylinders: 6,
    idleHz: 48,
    maxHz: 335,
    subRatio: 0.5,
    bankRatio: 1.5,
    bankGain: 0.38,
    harmonicRatio: 2.0,
    harmonicGain: 0.29,
    intakeNoiseGain: 0.32,
    filterIdleHz: 270,
    filterMaxHz: 2240,
    bodyResonanceHz: 240,
    bodyResonanceGain: 6.2,
    saturateDrive: 1.9,
    lopeRateHz: 5.8,
    lopeDepth: 0.032,
    harmonicWeights: [1.0, 0.54, 0.46, 0.24, 0.18, 0.16, 0.08, 0.05, 0.028, 0.016, 0.009, 0.005],
    hasTurbo: false,
    turboToneHz: 0,
    hasSupercharger: false,
    crackleChance: 0.28,
    shiftBarkGain: 0.095,
  },
  v6_tt: {
    cylinders: 6,
    idleHz: 42,
    maxHz: 252,
    subRatio: 0.5,
    bankRatio: 1.5,
    bankGain: 0.4,
    harmonicRatio: 2.0,
    harmonicGain: 0.22,
    intakeNoiseGain: 0.26,
    filterIdleHz: 230,
    filterMaxHz: 1580,
    bodyResonanceHz: 190,
    bodyResonanceGain: 6.0,
    saturateDrive: 1.85,
    lopeRateHz: 5.4,
    lopeDepth: 0.038,
    harmonicWeights: [1.0, 0.6, 0.42, 0.26, 0.16, 0.12, 0.065, 0.042, 0.022, 0.013, 0.007, 0.004],
    hasTurbo: true,
    turboToneHz: 2350,
    hasSupercharger: false,
    crackleChance: 0.44,
    shiftBarkGain: 0.085,
  },
  w16_quad: {
    cylinders: 16,
    idleHz: 40,
    maxHz: 282,
    subRatio: 0.5,
    bankRatio: 1.006,
    bankGain: 0.44,
    harmonicRatio: 2.0,
    harmonicGain: 0.24,
    intakeNoiseGain: 0.3,
    filterIdleHz: 220,
    filterMaxHz: 1880,
    bodyResonanceHz: 170,
    bodyResonanceGain: 6.8,
    saturateDrive: 1.95,
    lopeRateHz: 4.4,
    lopeDepth: 0.022,
    harmonicWeights: [1.0, 0.66, 0.4, 0.32, 0.2, 0.15, 0.09, 0.055, 0.032, 0.018, 0.01, 0.006],
    hasTurbo: true,
    turboToneHz: 2700,
    hasSupercharger: false,
    crackleChance: 0.22,
    shiftBarkGain: 0.09,
  },
  v8_supercharged: {
    cylinders: 8,
    idleHz: 33,
    maxHz: 212,
    subRatio: 0.5,
    bankRatio: 1.011,
    bankGain: 0.5,
    harmonicRatio: 1.5,
    harmonicGain: 0.19,
    intakeNoiseGain: 0.28,
    filterIdleHz: 188,
    filterMaxHz: 1340,
    bodyResonanceHz: 130,
    bodyResonanceGain: 7.4,
    saturateDrive: 2.15,
    lopeRateHz: 7.4,
    lopeDepth: 0.068,
    harmonicWeights: [1.0, 0.8, 0.42, 0.36, 0.2, 0.13, 0.075, 0.048, 0.024, 0.014, 0.008, 0.004],
    hasTurbo: false,
    turboToneHz: 0,
    hasSupercharger: true,
    crackleChance: 0.34,
    shiftBarkGain: 0.095,
  },
  offroad_v8: {
    cylinders: 8,
    idleHz: 31,
    maxHz: 194,
    subRatio: 0.5,
    bankRatio: 1.013,
    bankGain: 0.48,
    harmonicRatio: 1.5,
    harmonicGain: 0.16,
    intakeNoiseGain: 0.25,
    filterIdleHz: 175,
    filterMaxHz: 1180,
    bodyResonanceHz: 124,
    bodyResonanceGain: 7.2,
    saturateDrive: 2.0,
    lopeRateHz: 7.1,
    lopeDepth: 0.062,
    harmonicWeights: [1.0, 0.76, 0.4, 0.34, 0.18, 0.12, 0.065, 0.04, 0.02, 0.012, 0.006, 0.003],
    hasTurbo: false,
    turboToneHz: 0,
    hasSupercharger: false,
    crackleChance: 0.26,
    shiftBarkGain: 0.075,
  },
  moto_inline4: {
    cylinders: 4,
    idleHz: 62,
    maxHz: 465,
    subRatio: 0.5,
    bankRatio: 2.0,
    bankGain: 0.34,
    harmonicRatio: 3.0,
    harmonicGain: 0.28,
    intakeNoiseGain: 0.26,
    filterIdleHz: 360,
    filterMaxHz: 3100,
    bodyResonanceHz: 310,
    bodyResonanceGain: 5.5,
    saturateDrive: 1.75,
    lopeRateHz: 8.5,
    lopeDepth: 0.025,
    harmonicWeights: [1.0, 0.52, 0.34, 0.22, 0.16, 0.11, 0.07, 0.04, 0.02, 0.012, 0.006, 0.003],
    hasTurbo: false,
    turboToneHz: 0,
    hasSupercharger: false,
    crackleChance: 0.4,
    shiftBarkGain: 0.085,
  },
  moto_twin: {
    cylinders: 2,
    idleHz: 46,
    maxHz: 340,
    subRatio: 0.5,
    bankRatio: 1.5,
    bankGain: 0.42,
    harmonicRatio: 2.0,
    harmonicGain: 0.24,
    intakeNoiseGain: 0.24,
    filterIdleHz: 250,
    filterMaxHz: 2150,
    bodyResonanceHz: 215,
    bodyResonanceGain: 6.4,
    saturateDrive: 1.95,
    lopeRateHz: 9.2,
    lopeDepth: 0.052,
    harmonicWeights: [1.0, 0.68, 0.42, 0.28, 0.17, 0.11, 0.06, 0.035, 0.02, 0.01, 0.005, 0.003],
    hasTurbo: false,
    turboToneHz: 0,
    hasSupercharger: false,
    crackleChance: 0.46,
    shiftBarkGain: 0.09,
  },
  moto_single: {
    cylinders: 1,
    idleHz: 38,
    maxHz: 255,
    subRatio: 0.5,
    bankRatio: 2.0,
    bankGain: 0.38,
    harmonicRatio: 1.5,
    harmonicGain: 0.2,
    intakeNoiseGain: 0.22,
    filterIdleHz: 195,
    filterMaxHz: 1550,
    bodyResonanceHz: 165,
    bodyResonanceGain: 6.8,
    saturateDrive: 2.05,
    lopeRateHz: 11.5,
    lopeDepth: 0.078,
    harmonicWeights: [1.0, 0.74, 0.48, 0.3, 0.18, 0.1, 0.055, 0.03, 0.015, 0.008, 0.004, 0.002],
    hasTurbo: false,
    turboToneHz: 0,
    hasSupercharger: false,
    crackleChance: 0.38,
    shiftBarkGain: 0.08,
  },
};

function createCombustionWave(ctx: AudioContext, weights: number[]): PeriodicWave {
  const real = new Float32Array(weights.length + 1);
  const imag = new Float32Array(weights.length + 1);
  for (let i = 0; i < weights.length; i++) {
    imag[i + 1] = weights[i];
    real[i + 1] = weights[i] * 0.16;
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
}

function createExhaustSaturationCurve(drive: number): Float32Array<ArrayBuffer> {
  const samples = 2048;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    // Asymmetric soft tube-style tanh gives odd + warm even exhaust harmonics without hard clipping
    curve[i] = Math.tanh(x * drive + 0.09 * x * x);
  }
  return curve;
}

function crossfadeStereoLoop(buf: AudioBuffer, fadeSamples: number) {
  const len = buf.length;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      const wStart = Math.sin(t * Math.PI * 0.5);
      const wEnd = Math.cos(t * Math.PI * 0.5);
      const tailSample = data[len - fadeSamples + i];
      data[i] = data[i] * wStart + tailSample * wEnd;
    }
  }
}

function createPinkNoiseStereoBuffer(ctx: AudioContext, seconds = 6): AudioBuffer {
  const fade = Math.floor(ctx.sampleRate * 0.12);
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.1;
      b6 = white * 0.115926;
    }
  }
  crossfadeStereoLoop(buf, fade);
  return buf;
}

function createBrownNoiseStereoBuffer(ctx: AudioContext, seconds = 6): AudioBuffer {
  const fade = Math.floor(ctx.sampleRate * 0.14);
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.025 * white) / 1.025;
      out[i] = last * 2.8;
    }
  }
  crossfadeStereoLoop(buf, fade);
  return buf;
}

function createRainStereoBuffer(ctx: AudioContext, seconds = 5): AudioBuffer {
  const sr = ctx.sampleRate;
  const fade = Math.floor(sr * 0.12);
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      lp = lp * 0.72 + w * 0.28;
      out[i] = lp * 0.24;
    }
    // Add organic micro water droplets on roof/windshield
    const drops = Math.floor(seconds * 58);
    for (let d = 0; d < drops; d++) {
      const pos = Math.floor(Math.random() * (len - Math.floor(sr * 0.06)));
      const dropFreq = 900 + Math.random() * 2400;
      const decay = 70 + Math.random() * 95;
      const amp = 0.05 + Math.random() * 0.11;
      const dLen = Math.min(Math.floor(sr * 0.045), len - pos);
      for (let k = 0; k < dLen; k++) {
        const t = k / sr;
        out[pos + k] += Math.sin(2 * Math.PI * dropFreq * t) * Math.exp(-t * decay) * amp;
      }
    }
  }
  crossfadeStereoLoop(buf, fade);
  return buf;
}

function createGravelStereoBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const sr = ctx.sampleRate;
  const fade = Math.floor(sr * 0.1);
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      lp = lp * 0.88 + w * 0.12;
      out[i] = lp * 0.26;
    }
    // Pebble & gravel micro-impacts
    const pebbles = Math.floor(seconds * 64);
    for (let p = 0; p < pebbles; p++) {
      const pos = Math.floor(Math.random() * (len - Math.floor(sr * 0.03)));
      const freq = 240 + Math.random() * 760;
      const decay = 110 + Math.random() * 140;
      const amp = 0.07 + Math.random() * 0.14;
      const pLen = Math.min(Math.floor(sr * 0.025), len - pos);
      for (let k = 0; k < pLen; k++) {
        const t = k / sr;
        const grain = Math.sin(2 * Math.PI * freq * t) * 0.65 + (Math.random() * 2 - 1) * 0.35;
        out[pos + k] += grain * Math.exp(-t * decay) * amp;
      }
    }
  }
  crossfadeStereoLoop(buf, fade);
  return buf;
}

// 4 progressive 4-bar synthwave/electronic driving chord progressions (16 bars total, non-repetitive)
const CHORD_SECTIONS: Array<{
  bassRoot: number;
  bassAlt: number;
  padNotes: number[];
  arpNotes: number[];
}> = [
  {
    bassRoot: 55.0, // A1
    bassAlt: 65.41, // C2
    padNotes: [220.0, 261.63, 329.63, 440.0], // Am
    arpNotes: [440, 523.25, 659.25, 783.99, 659.25, 523.25, 440, 392],
  },
  {
    bassRoot: 43.65, // F1
    bassAlt: 55.0, // A1
    padNotes: [174.61, 220.0, 261.63, 349.23], // Fmaj7
    arpNotes: [349.23, 440, 523.25, 659.25, 523.25, 440, 392, 349.23],
  },
  {
    bassRoot: 65.41, // C2
    bassAlt: 73.42, // D2
    padNotes: [196.0, 261.63, 329.63, 392.0], // C/G
    arpNotes: [392, 523.25, 659.25, 783.99, 659.25, 523.25, 493.88, 392],
  },
  {
    bassRoot: 49.0, // G1
    bassAlt: 61.74, // B1
    padNotes: [196.0, 246.94, 293.66, 392.0], // G
    arpNotes: [392, 493.88, 587.33, 783.99, 587.33, 493.88, 440, 392],
  },
];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // 4 independent volume buses
  private engineBusGain: GainNode | null = null;
  private envBusGain: GainNode | null = null;
  private musicBusGain: GainNode | null = null;
  private sfxBusGain: GainNode | null = null;

  // Reusable original stereo textures
  private pinkBuffer: AudioBuffer | null = null;
  private brownBuffer: AudioBuffer | null = null;
  private rainBuffer: AudioBuffer | null = null;
  private gravelBuffer: AudioBuffer | null = null;

  // Multi-layer engine voice
  private engineOscMain: OscillatorNode | null = null;
  private engineOscBank: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineOscHarmonic: OscillatorNode | null = null;
  private engineBankGain: GainNode | null = null;
  private engineSubGain: GainNode | null = null;
  private engineHarmonicGain: GainNode | null = null;
  private engineIdleLfo: OscillatorNode | null = null;
  private engineLfoPitchGain: GainNode | null = null;
  private engineLfoFilterGain: GainNode | null = null;
  private exhaustShaper: WaveShaperNode | null = null;
  private intakeNoiseGain: GainNode | null = null;
  private intakeFilter: BiquadFilterNode | null = null;
  private engineBodyFilter: BiquadFilterNode | null = null;
  private engineLowpass: BiquadFilterNode | null = null;
  private engineMasterLevel: GainNode | null = null;

  // Forced induction (Turbo spool + Supercharger twin-harmonic whine)
  private turboNoiseFilter: BiquadFilterNode | null = null;
  private turboNoiseGain: GainNode | null = null;
  private forcedIndOsc: OscillatorNode | null = null;
  private forcedIndOsc2: OscillatorNode | null = null;
  private forcedIndGain: GainNode | null = null;
  private nitroWhooshFilter: BiquadFilterNode | null = null;
  private nitroWhooshGain: GainNode | null = null;

  // Dual-band Tire Screech & Scrubbing
  private tireFilterA: BiquadFilterNode | null = null;
  private tireFilterB: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;
  private tireScrubGain: GainNode | null = null;

  // Braking Friction & ABS Pulse
  private brakeFilter: BiquadFilterNode | null = null;
  private brakeGain: GainNode | null = null;

  // Road Surface / Gravel / Wind / Rain / Wet Spray / Environmental Floor
  private roadHumFilter: BiquadFilterNode | null = null;
  private roadHumGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windBuffetGain: GainNode | null = null;
  private gravelFilter: BiquadFilterNode | null = null;
  private gravelGain: GainNode | null = null;
  private rainPatterGain: GainNode | null = null;
  private rainHissGain: GainNode | null = null;
  private wetSprayFilter: BiquadFilterNode | null = null;
  private wetSprayGain: GainNode | null = null;
  private cityAmbientGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenFilter: BiquadFilterNode | null = null;
  private sirenClock = 0;
  private lastTrafficHornAt = 0;

  private initialized = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private nextMusicNoteTime = 0;
  private garageRevTimer: number | null = null;

  private masterVolume = 0.85;
  private engineVolume = 0.85;
  private environmentVolume = 0.7;
  private musicVolume = 0.55;
  private sfxVolume = 0.8;
  private sfxEnabled = true;
  private musicEnabled = true;
  private drivingActive = false;

  private profileId: SoundProfileId = 'inline6_turbo';
  private engineTuneLevel = 0;
  private transTuneLevel = 0;

  private prevThrottle = 0;
  private boostPressure = 0;
  private crackleCooldown = 0;
  private bovCooldown = 0;
  private collisionCooldownMs = 0;
  private startFlareUntil = 0;
  private absPhase = 0;
  private bridgeJointClock = 0;
  private currentSpeedKmh = 0;

  public unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Sub-rumble guard + transparent broadcast dynamics limiter prevent distortion
      const subGuard = ctx.createBiquadFilter();
      subGuard.type = 'highpass';
      subGuard.frequency.value = 26;
      subGuard.Q.value = 0.7;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 20;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;

      subGuard.connect(comp);
      comp.connect(ctx.destination);

      const master = ctx.createGain();
      master.gain.value = this.masterVolume;
      master.connect(subGuard);
      this.masterGain = master;

      const engBus = ctx.createGain();
      engBus.gain.value = this.sfxEnabled ? this.engineVolume : 0;
      engBus.connect(master);
      this.engineBusGain = engBus;

      const envBus = ctx.createGain();
      envBus.gain.value = this.sfxEnabled ? this.environmentVolume : 0;
      envBus.connect(master);
      this.envBusGain = envBus;

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = this.sfxEnabled ? this.sfxVolume : 0;
      sfxBus.connect(master);
      this.sfxBusGain = sfxBus;

      const musicBus = ctx.createGain();
      musicBus.gain.value = this.musicEnabled ? this.musicVolume * 0.28 : 0;
      musicBus.connect(master);
      this.musicBusGain = musicBus;

      // Police Interceptor Siren Synth (wail / yelp attenuated by chase distance)
      const sirenOsc = ctx.createOscillator();
      sirenOsc.type = 'sawtooth';
      sirenOsc.frequency.value = 680;
      const sirenFilter = ctx.createBiquadFilter();
      sirenFilter.type = 'bandpass';
      sirenFilter.frequency.value = 1150;
      sirenFilter.Q.value = 1.4;
      const sirenGain = ctx.createGain();
      sirenGain.gain.value = 0;
      sirenOsc.connect(sirenFilter);
      sirenFilter.connect(sirenGain);
      sirenGain.connect(sfxBus);
      sirenOsc.start();
      this.sirenOsc = sirenOsc;
      this.sirenFilter = sirenFilter;
      this.sirenGain = sirenGain;

      // Generate original long stereo crossfaded buffers (zero seams, zero repetition)
      this.pinkBuffer = createPinkNoiseStereoBuffer(ctx, 6);
      this.brownBuffer = createBrownNoiseStereoBuffer(ctx, 6);
      this.rainBuffer = createRainStereoBuffer(ctx, 5);
      this.gravelBuffer = createGravelStereoBuffer(ctx, 4);

      // --- Multi-Layer Combustion & Exhaust Chain ---
      const shaper = ctx.createWaveShaper();
      shaper.curve = createExhaustSaturationCurve(1.85);
      shaper.oversample = '2x';
      this.exhaustShaper = shaper;

      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'peaking';
      bodyFilter.frequency.value = 185;
      bodyFilter.Q.value = 1.25;
      bodyFilter.gain.value = 5.5;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 300;
      lowpass.Q.value = 1.05;

      const engineLevel = ctx.createGain();
      engineLevel.gain.value = 0;

      const oscMain = ctx.createOscillator();
      const oscBank = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      const oscHarmonic = ctx.createOscillator();
      oscSub.type = 'sine';
      oscHarmonic.type = 'triangle';

      const bankGain = ctx.createGain();
      bankGain.gain.value = 0.36;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.44;
      const harmonicGain = ctx.createGain();
      harmonicGain.gain.value = 0.08;

      oscMain.connect(shaper);
      oscBank.connect(bankGain);
      bankGain.connect(shaper);
      oscHarmonic.connect(harmonicGain);
      harmonicGain.connect(shaper);
      shaper.connect(bodyFilter);
      oscSub.connect(subGain);
      subGain.connect(lowpass);

      // Subtle cam-lope idle LFO for organic engine breathing
      const lfoOsc = ctx.createOscillator();
      lfoOsc.type = 'sine';
      lfoOsc.frequency.value = 6.0;
      const lfoPitchGain = ctx.createGain();
      lfoPitchGain.gain.value = 0;
      const lfoFilterGain = ctx.createGain();
      lfoFilterGain.gain.value = 0;
      lfoOsc.connect(lfoPitchGain);
      lfoPitchGain.connect(oscMain.frequency);
      lfoOsc.connect(lfoFilterGain);
      lfoFilterGain.connect(lowpass.frequency);
      lfoOsc.start();
      this.engineIdleLfo = lfoOsc;
      this.engineLfoPitchGain = lfoPitchGain;
      this.engineLfoFilterGain = lfoFilterGain;

      // Airbox intake & induction flow
      const intakeNoise = ctx.createBufferSource();
      intakeNoise.buffer = this.pinkBuffer;
      intakeNoise.loop = true;
      const intakeFilter = ctx.createBiquadFilter();
      intakeFilter.type = 'bandpass';
      intakeFilter.frequency.value = 260;
      intakeFilter.Q.value = 1.5;
      const intakeGain = ctx.createGain();
      intakeGain.gain.value = 0.2;
      intakeNoise.connect(intakeFilter);
      intakeFilter.connect(intakeGain);
      intakeGain.connect(lowpass);

      bodyFilter.connect(lowpass);
      lowpass.connect(engineLevel);
      engineLevel.connect(engBus);

      oscMain.start();
      oscBank.start();
      oscSub.start();
      oscHarmonic.start();
      intakeNoise.start();

      this.engineOscMain = oscMain;
      this.engineOscBank = oscBank;
      this.engineOscSub = oscSub;
      this.engineOscHarmonic = oscHarmonic;
      this.engineBankGain = bankGain;
      this.engineSubGain = subGain;
      this.engineHarmonicGain = harmonicGain;
      this.intakeNoiseGain = intakeGain;
      this.intakeFilter = intakeFilter;
      this.engineBodyFilter = bodyFilter;
      this.engineLowpass = lowpass;
      this.engineMasterLevel = engineLevel;

      // --- Forced Induction (Turbo Air Spool + Whistle / Supercharger Twin-Mesh) ---
      const turboAir = ctx.createBufferSource();
      turboAir.buffer = this.pinkBuffer;
      turboAir.loop = true;
      const turboAirFilter = ctx.createBiquadFilter();
      turboAirFilter.type = 'bandpass';
      turboAirFilter.frequency.value = 2800;
      turboAirFilter.Q.value = 3.2;
      const turboAirGain = ctx.createGain();
      turboAirGain.gain.value = 0;
      turboAir.connect(turboAirFilter);
      turboAirFilter.connect(turboAirGain);
      turboAirGain.connect(engBus);
      turboAir.start();
      this.turboNoiseFilter = turboAirFilter;
      this.turboNoiseGain = turboAirGain;

      const fiOsc = ctx.createOscillator();
      fiOsc.type = 'sine';
      fiOsc.frequency.value = 1400;
      const fiOsc2 = ctx.createOscillator();
      fiOsc2.type = 'triangle';
      fiOsc2.frequency.value = 2100;
      const fiOsc2Gain = ctx.createGain();
      fiOsc2Gain.gain.value = 0.35;
      const fiGain = ctx.createGain();
      fiGain.gain.value = 0;
      fiOsc.connect(fiGain);
      fiOsc2.connect(fiOsc2Gain);
      fiOsc2Gain.connect(fiGain);
      fiGain.connect(engBus);
      fiOsc.start();
      fiOsc2.start();
      this.forcedIndOsc = fiOsc;
      this.forcedIndOsc2 = fiOsc2;
      this.forcedIndGain = fiGain;

      // Nitro Afterburner Air-Jet
      const nitroSrc = ctx.createBufferSource();
      nitroSrc.buffer = this.pinkBuffer;
      nitroSrc.loop = true;
      const nitroFilter = ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 640;
      nitroFilter.Q.value = 0.9;
      const nitroGain = ctx.createGain();
      nitroGain.gain.value = 0;
      nitroSrc.connect(nitroFilter);
      nitroFilter.connect(nitroGain);
      nitroGain.connect(engBus);
      nitroSrc.start();
      this.nitroWhooshFilter = nitroFilter;
      this.nitroWhooshGain = nitroGain;

      // --- Multi-Band Tire Squeal + Rubber Scrub ---
      const tireNoise = ctx.createBufferSource();
      tireNoise.buffer = this.pinkBuffer;
      tireNoise.loop = true;
      const tireFilterA = ctx.createBiquadFilter();
      tireFilterA.type = 'bandpass';
      tireFilterA.frequency.value = 960;
      tireFilterA.Q.value = 5.4;
      const tireFilterB = ctx.createBiquadFilter();
      tireFilterB.type = 'bandpass';
      tireFilterB.frequency.value = 1480;
      tireFilterB.Q.value = 6.5;
      const tireGain = ctx.createGain();
      tireGain.gain.value = 0;

      const tireScrubFilter = ctx.createBiquadFilter();
      tireScrubFilter.type = 'bandpass';
      tireScrubFilter.frequency.value = 340;
      tireScrubFilter.Q.value = 1.6;
      const tireScrubGain = ctx.createGain();
      tireScrubGain.gain.value = 0;

      tireNoise.connect(tireFilterA);
      tireNoise.connect(tireFilterB);
      tireFilterA.connect(tireGain);
      tireFilterB.connect(tireGain);
      tireGain.connect(sfxBus);

      tireNoise.connect(tireScrubFilter);
      tireScrubFilter.connect(tireScrubGain);
      tireScrubGain.connect(sfxBus);
      tireNoise.start();

      this.tireFilterA = tireFilterA;
      this.tireFilterB = tireFilterB;
      this.tireGain = tireGain;
      this.tireScrubGain = tireScrubGain;

      // --- Brake Rotor Friction ---
      const brakeNoise = ctx.createBufferSource();
      brakeNoise.buffer = this.pinkBuffer;
      brakeNoise.loop = true;
      const brakeFilter = ctx.createBiquadFilter();
      brakeFilter.type = 'bandpass';
      brakeFilter.frequency.value = 1850;
      brakeFilter.Q.value = 3.2;
      const brakeGain = ctx.createGain();
      brakeGain.gain.value = 0;
      brakeNoise.connect(brakeFilter);
      brakeFilter.connect(brakeGain);
      brakeGain.connect(sfxBus);
      brakeNoise.start();
      this.brakeFilter = brakeFilter;
      this.brakeGain = brakeGain;

      // --- Asphalt Rolling Hum & Bridge Deck Resonance ---
      const roadSrc = ctx.createBufferSource();
      roadSrc.buffer = this.brownBuffer;
      roadSrc.loop = true;
      const roadFilter = ctx.createBiquadFilter();
      roadFilter.type = 'lowpass';
      roadFilter.frequency.value = 160;
      const roadGain = ctx.createGain();
      roadGain.gain.value = 0;
      roadSrc.connect(roadFilter);
      roadFilter.connect(roadGain);
      roadGain.connect(envBus);
      roadSrc.start();
      this.roadHumFilter = roadFilter;
      this.roadHumGain = roadGain;

      // --- Dual-Layer Aerodynamic Wind ---
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = this.pinkBuffer;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 460;
      windFilter.Q.value = 0.7;
      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(envBus);
      windSrc.start();
      this.windFilter = windFilter;
      this.windGain = windGain;

      const buffetSrc = ctx.createBufferSource();
      buffetSrc.buffer = this.brownBuffer;
      buffetSrc.loop = true;
      const buffetFilter = ctx.createBiquadFilter();
      buffetFilter.type = 'lowpass';
      buffetFilter.frequency.value = 135;
      const buffetGain = ctx.createGain();
      buffetGain.gain.value = 0;
      buffetSrc.connect(buffetFilter);
      buffetFilter.connect(buffetGain);
      buffetGain.connect(envBus);
      buffetSrc.start();
      this.windBuffetGain = buffetGain;

      // --- Off-Road Gravel & Pebble Chatter ---
      const gravelSrc = ctx.createBufferSource();
      gravelSrc.buffer = this.gravelBuffer;
      gravelSrc.loop = true;
      const gravelFilter = ctx.createBiquadFilter();
      gravelFilter.type = 'bandpass';
      gravelFilter.frequency.value = 420;
      gravelFilter.Q.value = 0.85;
      const gravelGain = ctx.createGain();
      gravelGain.gain.value = 0;
      gravelSrc.connect(gravelFilter);
      gravelFilter.connect(gravelGain);
      gravelGain.connect(envBus);
      gravelSrc.start();
      this.gravelFilter = gravelFilter;
      this.gravelGain = gravelGain;

      // --- Dual-Layer Rain & Wet Road Tire Spray ---
      const rainPatterSrc = ctx.createBufferSource();
      rainPatterSrc.buffer = this.rainBuffer;
      rainPatterSrc.loop = true;
      const rainPatterFilter = ctx.createBiquadFilter();
      rainPatterFilter.type = 'bandpass';
      rainPatterFilter.frequency.value = 1850;
      rainPatterFilter.Q.value = 0.6;
      const rainPatterGain = ctx.createGain();
      rainPatterGain.gain.value = 0;
      rainPatterSrc.connect(rainPatterFilter);
      rainPatterFilter.connect(rainPatterGain);
      rainPatterGain.connect(envBus);
      rainPatterSrc.start();
      this.rainPatterGain = rainPatterGain;

      const rainHissSrc = ctx.createBufferSource();
      rainHissSrc.buffer = this.pinkBuffer;
      rainHissSrc.loop = true;
      const rainHissFilter = ctx.createBiquadFilter();
      rainHissFilter.type = 'highpass';
      rainHissFilter.frequency.value = 1200;
      const rainHissGain = ctx.createGain();
      rainHissGain.gain.value = 0;
      rainHissSrc.connect(rainHissFilter);
      rainHissFilter.connect(rainHissGain);
      rainHissGain.connect(envBus);
      rainHissSrc.start();
      this.rainHissGain = rainHissGain;

      const wetSpraySrc = ctx.createBufferSource();
      wetSpraySrc.buffer = this.pinkBuffer;
      wetSpraySrc.loop = true;
      const wetSprayFilter = ctx.createBiquadFilter();
      wetSprayFilter.type = 'bandpass';
      wetSprayFilter.frequency.value = 2400;
      wetSprayFilter.Q.value = 0.8;
      const wetSprayGain = ctx.createGain();
      wetSprayGain.gain.value = 0;
      wetSpraySrc.connect(wetSprayFilter);
      wetSprayFilter.connect(wetSprayGain);
      wetSprayGain.connect(envBus);
      wetSpraySrc.start();
      this.wetSprayFilter = wetSprayFilter;
      this.wetSprayGain = wetSprayGain;

      // --- Quiet Outdoor Air Floor ---
      const ambSrc = ctx.createBufferSource();
      ambSrc.buffer = this.brownBuffer;
      ambSrc.loop = true;
      const ambFilter = ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 210;
      const ambGain = ctx.createGain();
      ambGain.gain.value = 0;
      ambSrc.connect(ambFilter);
      ambFilter.connect(ambGain);
      ambGain.connect(envBus);
      ambSrc.start();
      this.cityAmbientGain = ambGain;

      this.initialized = true;
      this.setSoundProfile(this.profileId);
      this.startMusicSequencer();
    } catch {
      // Web Audio blocked or unsupported
    }
  }

  public setCarTuning(engineLevel: number, transmissionLevel: number, _nitroInstalled: boolean) {
    this.engineTuneLevel = Math.max(0, Math.min(3, engineLevel));
    this.transTuneLevel = Math.max(0, Math.min(3, transmissionLevel));
    if (this.ctx) {
      this.applyActiveVoiceTuning();
    }
  }

  public setSoundProfile(profile: SoundProfileId) {
    this.profileId = profile;
    if (!this.ctx) return;
    this.applyActiveVoiceTuning();
  }

  private applyActiveVoiceTuning() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const preset = VOICE_PRESETS[this.profileId] || VOICE_PRESETS.inline6_turbo;
    const wave = createCombustionWave(this.ctx, preset.harmonicWeights);
    if (this.engineOscMain) this.engineOscMain.setPeriodicWave(wave);
    if (this.engineOscBank) this.engineOscBank.setPeriodicWave(wave);
    if (this.engineBankGain) {
      this.engineBankGain.gain.setTargetAtTime(preset.bankGain, now, 0.04);
    }
    if (this.intakeNoiseGain) {
      const intakeBoost = 1 + this.engineTuneLevel * 0.1;
      this.intakeNoiseGain.gain.setTargetAtTime(preset.intakeNoiseGain * intakeBoost, now, 0.04);
    }
    if (this.engineBodyFilter) {
      this.engineBodyFilter.frequency.setTargetAtTime(
        preset.bodyResonanceHz * (1 + this.engineTuneLevel * 0.04),
        now,
        0.04
      );
      this.engineBodyFilter.gain.setTargetAtTime(
        preset.bodyResonanceGain + this.engineTuneLevel * 0.45,
        now,
        0.04
      );
    }
    if (this.exhaustShaper) {
      this.exhaustShaper.curve = createExhaustSaturationCurve(
        preset.saturateDrive + this.engineTuneLevel * 0.12
      );
    }
    if (this.engineIdleLfo) {
      this.engineIdleLfo.frequency.setTargetAtTime(preset.lopeRateHz, now, 0.05);
    }
  }

  private clearGarageRevTimer() {
    if (this.garageRevTimer !== null) {
      clearTimeout(this.garageRevTimer);
      this.garageRevTimer = null;
    }
  }

  public playEngineStart() {
    this.unlock();
    if (!this.ctx || !this.engineBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const preset = VOICE_PRESETS[this.profileId] || VOICE_PRESETS.inline6_turbo;

    // 1. Starter solenoid relay click
    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(1150, now);
    clickOsc.frequency.exponentialRampToValueAtTime(320, now + 0.018);
    clickGain.gain.setValueAtTime(0.05, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
    clickOsc.connect(clickGain);
    clickGain.connect(this.engineBusGain);
    clickOsc.start(now);
    clickOsc.stop(now + 0.028);

    // 2. Starter motor gear whine + 3 rhythmic compression cranks
    for (let i = 0; i < 3; i++) {
      const t = now + 0.03 + i * 0.115;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(132 + i * 7, t);
      osc.frequency.linearRampToValueAtTime(178 + i * 9, t + 0.068);
      filter.type = 'bandpass';
      filter.frequency.value = 390;
      filter.Q.value = 1.8;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.048, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.engineBusGain);
      osc.start(t);
      osc.stop(t + 0.105);
    }

    // 3. Synchronized multi-oscillator ignition catch & flare down to idle
    this.startFlareUntil = performance.now() + 920;
    const catchAt = now + 0.35;
    const flareHz = preset.idleHz * 2.25;
    if (
      this.engineOscMain &&
      this.engineOscBank &&
      this.engineOscSub &&
      this.engineOscHarmonic &&
      this.engineLowpass &&
      this.engineMasterLevel &&
      this.engineHarmonicGain
    ) {
      this.scheduleEngineFrequencyRamp(preset.idleHz * 0.82, catchAt, preset);
      this.scheduleEngineFrequencyRamp(flareHz, catchAt + 0.14, preset, true);
      this.scheduleEngineFrequencyRamp(preset.idleHz, catchAt + 0.62, preset, true);

      this.engineLowpass.frequency.setValueAtTime(preset.filterIdleHz * 0.9, catchAt);
      this.engineLowpass.frequency.exponentialRampToValueAtTime(
        Math.max(180, preset.filterIdleHz * 2.55),
        catchAt + 0.14
      );
      this.engineLowpass.frequency.exponentialRampToValueAtTime(
        Math.max(120, preset.filterIdleHz),
        catchAt + 0.64
      );

      this.engineHarmonicGain.gain.setValueAtTime(preset.harmonicGain * 0.65, catchAt + 0.12);
      this.engineHarmonicGain.gain.setTargetAtTime(preset.harmonicGain * 0.25, catchAt + 0.32, 0.15);

      this.engineMasterLevel.gain.cancelScheduledValues(catchAt);
      this.engineMasterLevel.gain.setValueAtTime(0.02, catchAt);
      this.engineMasterLevel.gain.linearRampToValueAtTime(0.24, catchAt + 0.13);
      this.engineMasterLevel.gain.setTargetAtTime(0.11, catchAt + 0.24, 0.16);
    }
  }

  private scheduleEngineFrequencyRamp(
    mainHz: number,
    atTime: number,
    preset: EngineVoicePreset,
    exponential = false
  ) {
    if (!this.engineOscMain || !this.engineOscBank || !this.engineOscSub || !this.engineOscHarmonic) return;
    const safeMain = Math.max(18, mainHz);
    const bankHz = safeMain * preset.bankRatio;
    const subHz = Math.max(15, safeMain * preset.subRatio);
    const harmHz = safeMain * preset.harmonicRatio;
    if (exponential) {
      this.engineOscMain.frequency.exponentialRampToValueAtTime(safeMain, atTime);
      this.engineOscBank.frequency.exponentialRampToValueAtTime(bankHz, atTime);
      this.engineOscSub.frequency.exponentialRampToValueAtTime(subHz, atTime);
      this.engineOscHarmonic.frequency.exponentialRampToValueAtTime(harmHz, atTime);
    } else {
      this.engineOscMain.frequency.setValueAtTime(safeMain, atTime);
      this.engineOscBank.frequency.setValueAtTime(bankHz, atTime);
      this.engineOscSub.frequency.setValueAtTime(subHz, atTime);
      this.engineOscHarmonic.frequency.setValueAtTime(harmHz, atTime);
    }
  }

  public previewGarageRev() {
    this.unlock();
    this.clearGarageRevTimer();
    if (!this.ctx || !this.engineBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const preset = VOICE_PRESETS[this.profileId] || VOICE_PRESETS.inline6_turbo;
    const now = this.ctx.currentTime;

    // 1. Short starter blip + immediate rev sweep in showroom
    this.startFlareUntil = performance.now() + 2650;
    const peakHz = preset.idleHz + (preset.maxHz - preset.idleHz) * 0.88;
    const midHz = preset.idleHz + (preset.maxHz - preset.idleHz) * 0.45;

    if (
      this.engineOscMain &&
      this.engineOscBank &&
      this.engineOscSub &&
      this.engineOscHarmonic &&
      this.engineLowpass &&
      this.engineMasterLevel &&
      this.engineHarmonicGain
    ) {
      this.scheduleEngineFrequencyRamp(preset.idleHz, now, preset);
      this.scheduleEngineFrequencyRamp(midHz, now + 0.25, preset, true);
      this.scheduleEngineFrequencyRamp(peakHz, now + 0.72, preset, true);
      this.scheduleEngineFrequencyRamp(peakHz * 0.96, now + 0.92, preset, true);
      this.scheduleEngineFrequencyRamp(preset.idleHz * 1.15, now + 1.85, preset, true);

      this.engineLowpass.frequency.setValueAtTime(preset.filterIdleHz, now);
      this.engineLowpass.frequency.exponentialRampToValueAtTime(preset.filterMaxHz * 0.92, now + 0.72);
      this.engineLowpass.frequency.exponentialRampToValueAtTime(preset.filterIdleHz, now + 1.85);

      this.engineHarmonicGain.gain.setValueAtTime(preset.harmonicGain * 0.3, now);
      this.engineHarmonicGain.gain.linearRampToValueAtTime(preset.harmonicGain, now + 0.72);
      this.engineHarmonicGain.gain.setTargetAtTime(preset.harmonicGain * 0.2, now + 0.95, 0.22);

      this.engineMasterLevel.gain.cancelScheduledValues(now);
      this.engineMasterLevel.gain.setValueAtTime(0.08, now);
      this.engineMasterLevel.gain.linearRampToValueAtTime(0.25, now + 0.35);
      this.engineMasterLevel.gain.setTargetAtTime(0.11, now + 1.0, 0.2);

      if (preset.hasTurbo && this.turboNoiseGain && this.turboNoiseFilter) {
        this.turboNoiseFilter.frequency.setValueAtTime(preset.turboToneHz * 0.7, now);
        this.turboNoiseFilter.frequency.exponentialRampToValueAtTime(preset.turboToneHz * 1.45, now + 0.72);
        this.turboNoiseGain.gain.setValueAtTime(0.001, now);
        this.turboNoiseGain.gain.linearRampToValueAtTime(0.04, now + 0.68);
        this.turboNoiseGain.gain.setTargetAtTime(0, now + 0.85, 0.08);
      } else if (preset.hasSupercharger && this.forcedIndOsc && this.forcedIndOsc2 && this.forcedIndGain) {
        this.forcedIndOsc.frequency.setValueAtTime(640, now);
        this.forcedIndOsc.frequency.exponentialRampToValueAtTime(2480, now + 0.72);
        this.forcedIndOsc2.frequency.setValueAtTime(960, now);
        this.forcedIndOsc2.frequency.exponentialRampToValueAtTime(3720, now + 0.72);
        this.forcedIndGain.gain.setValueAtTime(0.002, now);
        this.forcedIndGain.gain.linearRampToValueAtTime(0.022, now + 0.7);
        this.forcedIndGain.gain.setTargetAtTime(0, now + 0.95, 0.16);
      }
    }

    // Overrun crackle & BOV flutter on lift-off at 0.94s
    this.garageRevTimer = window.setTimeout(() => {
      if (!this.drivingActive && this.ctx?.state === 'running') {
        if (preset.hasTurbo) {
          this.playBlowOffValve(0.82);
        }
        this.playExhaustCrackle(0.85);
      }
      this.garageRevTimer = window.setTimeout(() => {
        if (!this.drivingActive && this.ctx && this.engineMasterLevel) {
          this.engineMasterLevel.gain.setTargetAtTime(0, this.ctx.currentTime, 0.22);
        }
        this.garageRevTimer = null;
      }, 1550);
    }, 940);
  }

  private startMusicSequencer() {
    if (this.musicTimer !== null || !this.ctx) return;
    const stepDuration = 0.125; // 120 BPM 16th-note pulse
    this.nextMusicNoteTime = this.ctx.currentTime + 0.05;

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicBusGain || this.ctx.state !== 'running') {
        return;
      }
      if (!this.musicEnabled || this.musicVolume <= 0.001) {
        this.nextMusicNoteTime = this.ctx.currentTime + 0.05;
        return;
      }

      if (this.nextMusicNoteTime < this.ctx.currentTime - 0.35) {
        this.nextMusicNoteTime = this.ctx.currentTime + 0.04;
      }

      const scheduleAhead = this.ctx.currentTime + 0.14;
      while (this.nextMusicNoteTime < scheduleAhead) {
        const when = this.nextMusicNoteTime;
        const stepInBar = this.musicStep % 16;
        const barIdx = Math.floor(this.musicStep / 16);
        const sectionIdx = Math.floor(barIdx / 4) % CHORD_SECTIONS.length;
        const barInSection = barIdx % 4;
        const section = CHORD_SECTIONS[sectionIdx];

        // 1. Lush warm stereo lowpassed pad chord on bar downbeats
        if (stepInBar === 0 && barInSection % 2 === 0) {
          const padDur = 3.85;
          for (let n = 0; n < section.padNotes.length; n++) {
            const osc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();
            const g = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(section.padNotes[n], when);
            osc.detune.setValueAtTime((n % 2 === 0 ? -6 : 6) + (barInSection === 2 ? 3 : 0), when);
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(this.drivingActive ? 880 : 640, when);
            filter.frequency.linearRampToValueAtTime(420, when + padDur);
            g.gain.setValueAtTime(0.0008, when);
            g.gain.linearRampToValueAtTime(0.026, when + 0.45);
            g.gain.setValueAtTime(0.022, when + padDur - 0.65);
            g.gain.exponentialRampToValueAtTime(0.0005, when + padDur);
            osc.connect(filter);
            filter.connect(g);
            g.connect(this.musicBusGain);
            osc.start(when);
            osc.stop(when + padDur + 0.05);
          }
        }

        // 2. Warm rolling bass groove (varies phrasing across bars 0..3)
        if (stepInBar % 2 === 0) {
          const useAlt = barInSection === 3 && stepInBar >= 10;
          const octaveKick = stepInBar === 6 || stepInBar === 14;
          const baseFreq = useAlt ? section.bassAlt : section.bassRoot;
          const freq = octaveKick ? baseFreq * 2 : baseFreq;

          const osc = this.ctx.createOscillator();
          const filter = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, when);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(this.drivingActive ? 360 : 250, when);
          filter.frequency.exponentialRampToValueAtTime(105, when + 0.18);
          const vel = stepInBar === 0 || stepInBar === 8 ? 0.19 : 0.13;
          g.gain.setValueAtTime(vel, when);
          g.gain.exponentialRampToValueAtTime(0.001, when + 0.2);
          osc.connect(filter);
          filter.connect(g);
          g.connect(this.musicBusGain);
          osc.start(when);
          osc.stop(when + 0.21);
        }

        // 3. Soft driving kick & humanized hat pulse only while driving
        if (this.drivingActive) {
          if (stepInBar % 4 === 0) {
            const kick = this.ctx.createOscillator();
            const kg = this.ctx.createGain();
            kick.type = 'sine';
            kick.frequency.setValueAtTime(108, when);
            kick.frequency.exponentialRampToValueAtTime(42, when + 0.11);
            kg.gain.setValueAtTime(0.18, when);
            kg.gain.exponentialRampToValueAtTime(0.001, when + 0.14);
            kick.connect(kg);
            kg.connect(this.musicBusGain);
            kick.start(when);
            kick.stop(when + 0.16);
          }

          // Subtle crisp off-beat hi-hat using pinkBuffer slice
          if (this.pinkBuffer && (stepInBar % 4 === 2 || (this.currentSpeedKmh > 130 && stepInBar % 2 === 1))) {
            const hat = this.ctx.createBufferSource();
            hat.buffer = this.pinkBuffer;
            const hf = this.ctx.createBiquadFilter();
            hf.type = 'highpass';
            hf.frequency.value = 6500;
            const hg = this.ctx.createGain();
            const hatAmp = stepInBar % 4 === 2 ? 0.045 : 0.02;
            hg.gain.setValueAtTime(hatAmp, when);
            hg.gain.exponentialRampToValueAtTime(0.0005, when + 0.045);
            hat.connect(hf);
            hf.connect(hg);
            hg.connect(this.musicBusGain);
            hat.start(when, Math.random() * 4.5, 0.055);
          }

          // Melodic evolving motif on select steps (avoid mechanical 16th-note spam)
          const playMelodic =
            stepInBar === 1 ||
            stepInBar === 4 ||
            stepInBar === 7 ||
            stepInBar === 10 ||
            (barInSection % 2 === 1 && stepInBar === 13);
          if (playMelodic) {
            const noteIdx = (stepInBar + barInSection * 3) % section.arpNotes.length;
            const melOsc = this.ctx.createOscillator();
            const melFilter = this.ctx.createBiquadFilter();
            const mg = this.ctx.createGain();
            melOsc.type = 'triangle';
            melOsc.frequency.setValueAtTime(section.arpNotes[noteIdx], when);
            melFilter.type = 'lowpass';
            melFilter.frequency.setValueAtTime(1600, when);
            melFilter.frequency.exponentialRampToValueAtTime(520, when + 0.24);
            mg.gain.setValueAtTime(0.048, when);
            mg.gain.exponentialRampToValueAtTime(0.0008, when + 0.26);
            melOsc.connect(melFilter);
            melFilter.connect(mg);
            mg.connect(this.musicBusGain);
            melOsc.start(when);
            melOsc.stop(when + 0.28);
          }
        }

        this.nextMusicNoteTime += stepDuration;
        this.musicStep++;
      }
    }, 25);
  }

  public setSettings(
    masterVolume: number,
    engineVolume: number,
    environmentVolume: number,
    musicVolume: number,
    sfxVolume: number,
    sfxEnabled: boolean,
    musicEnabled: boolean
  ) {
    this.masterVolume = masterVolume;
    this.engineVolume = engineVolume;
    this.environmentVolume = environmentVolume;
    this.musicVolume = musicVolume;
    this.sfxVolume = sfxVolume;
    this.sfxEnabled = sfxEnabled;
    this.musicEnabled = musicEnabled;

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(masterVolume, now, 0.04);
    if (this.engineBusGain) this.engineBusGain.gain.setTargetAtTime(sfxEnabled ? engineVolume : 0, now, 0.04);
    if (this.envBusGain) this.envBusGain.gain.setTargetAtTime(sfxEnabled ? environmentVolume : 0, now, 0.04);
    if (this.sfxBusGain) this.sfxBusGain.gain.setTargetAtTime(sfxEnabled ? sfxVolume : 0, now, 0.04);
    if (this.musicBusGain) this.musicBusGain.gain.setTargetAtTime(musicEnabled ? musicVolume * 0.28 : 0, now, 0.05);
  }

  public setDrivingActive(active: boolean) {
    const wasActive = this.drivingActive;
    this.drivingActive = active;
    if (active) {
      this.clearGarageRevTimer();
      if (!wasActive) {
        this.playEngineStart();
      }
    } else if (this.ctx) {
      const now = this.ctx.currentTime;
      this.boostPressure = 0;
      if (this.engineMasterLevel) this.engineMasterLevel.gain.setTargetAtTime(0, now, 0.07);
      if (this.turboNoiseGain) this.turboNoiseGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.forcedIndGain) this.forcedIndGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.nitroWhooshGain) this.nitroWhooshGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.tireGain) this.tireGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.tireScrubGain) this.tireScrubGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.brakeGain) this.brakeGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.roadHumGain) this.roadHumGain.gain.setTargetAtTime(0, now, 0.07);
      if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.07);
      if (this.windBuffetGain) this.windBuffetGain.gain.setTargetAtTime(0, now, 0.07);
      if (this.gravelGain) this.gravelGain.gain.setTargetAtTime(0, now, 0.07);
      if (this.rainPatterGain) this.rainPatterGain.gain.setTargetAtTime(0, now, 0.12);
      if (this.rainHissGain) this.rainHissGain.gain.setTargetAtTime(0, now, 0.12);
      if (this.wetSprayGain) this.wetSprayGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.cityAmbientGain) this.cityAmbientGain.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  private playBlowOffValve(boostAmt: number) {
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || !this.pinkBuffer || this.bovCooldown > 0) return;
    this.bovCooldown = 14;
    const now = this.ctx.currentTime;
    const strength = Math.min(1, Math.max(0.25, boostAmt));

    // Compressed air release + 3-pulse compressor surge flutter
    const pulses = 3;
    for (let i = 0; i < pulses; i++) {
      const t = now + i * 0.048;
      const src = this.ctx.createBufferSource();
      src.buffer = this.pinkBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((3100 - i * 480) * (0.9 + strength * 0.2), t);
      filter.frequency.exponentialRampToValueAtTime(1150, t + 0.045);
      filter.Q.value = 3.6;

      const g = this.ctx.createGain();
      const amp = (0.085 * strength) / (i + 1);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxBusGain);
      src.start(t, Math.random() * 4.5, 0.065);
    }
  }

  private playExhaustCrackle(intensity = 0.7) {
    if (!this.ctx || !this.engineBusGain || !this.sfxEnabled || !this.pinkBuffer) return;
    const now = this.ctx.currentTime;
    const pops = Math.random() < 0.45 ? 3 : 2;
    for (let i = 0; i < pops; i++) {
      const t = now + i * (0.042 + Math.random() * 0.05);
      const gainScale = (1 - i * 0.24) * Math.min(1.1, Math.max(0.4, intensity));

      // Pop transient (low muffled combustion bang)
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115 + Math.random() * 65, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.055);
      filter.type = 'lowpass';
      filter.frequency.value = 460 + Math.random() * 220;
      g.gain.setValueAtTime(0.065 * gainScale, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.engineBusGain);
      osc.start(t);
      osc.stop(t + 0.07);

      // Brief pressurized tailpipe snap burst
      const burst = this.ctx.createBufferSource();
      burst.buffer = this.pinkBuffer;
      const bf = this.ctx.createBiquadFilter();
      bf.type = 'bandpass';
      bf.frequency.value = 540 + Math.random() * 340;
      bf.Q.value = 1.4;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.05 * gainScale, t);
      bg.gain.exponentialRampToValueAtTime(0.0006, t + 0.045);
      burst.connect(bf);
      bf.connect(bg);
      bg.connect(this.engineBusGain);
      burst.start(t, Math.random() * 4.5, 0.055);
    }
  }

  public updateTelemetry(params: {
    rpmRatio: number;
    throttle: number;
    brake: number;
    handbrake?: boolean;
    steer?: number;
    grounded?: boolean;
    gear?: string;
    speedKmh: number;
    driftSlip: number;
    surface: SurfaceType;
    weather: WeatherType;
    isBoosting: boolean;
  }) {
    this.currentSpeedKmh = params.speedKmh;
    if (!this.ctx || !this.drivingActive || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const preset = VOICE_PRESETS[this.profileId] || VOICE_PRESETS.inline6_turbo;
    const inIgnitionFlare = performance.now() < this.startFlareUntil;
    const grounded = params.grounded !== false;
    const steerAmt = Math.abs(params.steer || 0);

    const clampedRpm = Math.max(0, Math.min(1.02, params.rpmRatio));
    const rpmCurve = Math.pow(clampedRpm, 0.92);
    const speedFactor = Math.min(1, params.speedKmh / 280);
    const boostPitch = params.isBoosting ? 20 : 0;
    const mainFreq = preset.idleHz + rpmCurve * (preset.maxHz - preset.idleHz) + boostPitch;

    // Engine load, braking & rev-limiter fuel-cut stutter
    const isEngineBraking = params.throttle < 0.08 && params.speedKmh > 20;
    const onLimiter = clampedRpm > 0.965 && params.throttle > 0.45 && grounded;
    const limiterPulse = onLimiter && Math.sin(performance.now() * 0.085) > 0.15 ? 0.52 : 1.0;

    const loadLevel =
      (params.throttle > 0.05
        ? 0.125 + params.throttle * 0.145
        : isEngineBraking
          ? 0.12
          : 0.088) * limiterPulse;

    const cutoffHz =
      preset.filterIdleHz +
      rpmCurve * (preset.filterMaxHz - preset.filterIdleHz) * (0.4 + params.throttle * 0.6) +
      this.engineTuneLevel * 75 +
      (params.isBoosting ? 320 : 0);

    // Cam-lope idle flutter smoothly fades out as RPM rises above 18%
    const idleLopeMask = Math.max(0, 1 - clampedRpm / 0.18);
    if (this.engineLfoPitchGain && this.engineLfoFilterGain) {
      this.engineLfoPitchGain.gain.setTargetAtTime(mainFreq * preset.lopeDepth * idleLopeMask, now, 0.06);
      this.engineLfoFilterGain.gain.setTargetAtTime(cutoffHz * preset.lopeDepth * 1.6 * idleLopeMask, now, 0.06);
    }

    if (
      !inIgnitionFlare &&
      this.engineOscMain &&
      this.engineOscBank &&
      this.engineOscSub &&
      this.engineOscHarmonic &&
      this.engineLowpass &&
      this.intakeFilter &&
      this.engineMasterLevel &&
      this.engineSubGain &&
      this.engineHarmonicGain
    ) {
      this.engineOscMain.frequency.setTargetAtTime(mainFreq, now, 0.036);
      this.engineOscBank.frequency.setTargetAtTime(mainFreq * preset.bankRatio, now, 0.036);
      this.engineOscSub.frequency.setTargetAtTime(Math.max(16, mainFreq * preset.subRatio), now, 0.036);
      this.engineOscHarmonic.frequency.setTargetAtTime(mainFreq * preset.harmonicRatio, now, 0.038);

      this.engineLowpass.frequency.setTargetAtTime(
        Math.max(110, isEngineBraking ? cutoffHz * 0.66 : cutoffHz),
        now,
        0.048
      );
      this.intakeFilter.frequency.setTargetAtTime(
        Math.max(120, mainFreq * (2.25 + params.throttle * 0.85)),
        now,
        0.045
      );
      this.engineSubGain.gain.setTargetAtTime(0.36 + params.throttle * 0.16, now, 0.05);
      // Mechanical valvetrain / straight-cut overtone rises naturally at high RPM & speed
      const highRpmHarmonic =
        preset.harmonicGain * (0.18 + Math.pow(rpmCurve, 1.45) * 0.82) * (0.55 + params.throttle * 0.45 + speedFactor * 0.2);
      this.engineHarmonicGain.gain.setTargetAtTime(highRpmHarmonic, now, 0.05);
      this.engineMasterLevel.gain.setTargetAtTime(loadLevel, now, 0.045);
    }

    // --- Forced Induction Boost Model ---
    if (this.bovCooldown > 0) this.bovCooldown--;
    const targetBoost = preset.hasTurbo
      ? Math.max(0, Math.min(1, params.throttle * (0.25 + rpmCurve * 0.82) + (params.isBoosting ? 0.25 : 0)))
      : 0;
    const boostRate = targetBoost > this.boostPressure ? 0.09 : 0.14;
    this.boostPressure += (targetBoost - this.boostPressure) * boostRate;

    // BOV flutter on rapid throttle lift-off under boost
    if (
      preset.hasTurbo &&
      this.prevThrottle > 0.42 &&
      params.throttle < 0.14 &&
      this.boostPressure > 0.34 &&
      this.bovCooldown === 0
    ) {
      this.playBlowOffValve(this.boostPressure);
      this.boostPressure *= 0.32;
    }

    if (this.forcedIndOsc && this.forcedIndOsc2 && this.forcedIndGain && this.turboNoiseFilter && this.turboNoiseGain) {
      if (preset.hasSupercharger) {
        const scFreq = 580 + rpmCurve * 2150;
        const scVol = params.throttle > 0.15 ? (0.005 + 0.02 * rpmCurve * params.throttle) : 0.0025;
        this.forcedIndOsc.frequency.setTargetAtTime(scFreq, now, 0.045);
        this.forcedIndOsc2.frequency.setTargetAtTime(scFreq * 1.5, now, 0.045);
        this.forcedIndGain.gain.setTargetAtTime(scVol, now, 0.05);
        this.turboNoiseGain.gain.setTargetAtTime(0, now, 0.05);
      } else if (preset.hasTurbo) {
        const spool = this.boostPressure * (0.55 + rpmCurve * 0.45);
        const turboFreq = preset.turboToneHz * (0.65 + rpmCurve * 0.85) + (params.isBoosting ? 550 : 0);
        this.turboNoiseFilter.frequency.setTargetAtTime(turboFreq, now, 0.055);
        this.turboNoiseGain.gain.setTargetAtTime(spool * 0.042, now, 0.06);

        this.forcedIndOsc.frequency.setTargetAtTime(turboFreq * 0.95, now, 0.06);
        this.forcedIndOsc2.frequency.setTargetAtTime(turboFreq * 1.42, now, 0.06);
        this.forcedIndGain.gain.setTargetAtTime(spool > 0.22 ? spool * 0.0095 : 0, now, 0.06);
      } else {
        this.forcedIndGain.gain.setTargetAtTime(0, now, 0.05);
        this.turboNoiseGain.gain.setTargetAtTime(0, now, 0.05);
      }
    }

    // --- Nitro Afterburner Jet ---
    if (this.nitroWhooshGain && this.nitroWhooshFilter) {
      const nitroVol = params.isBoosting ? 0.095 : 0;
      this.nitroWhooshFilter.frequency.setTargetAtTime(580 + speedFactor * 420, now, 0.06);
      this.nitroWhooshGain.gain.setTargetAtTime(nitroVol, now, 0.06);
    }

    // --- Deceleration / Overrun Exhaust Crackles ---
    if (this.crackleCooldown > 0) this.crackleCooldown--;
    const crackleChance = preset.crackleChance + this.engineTuneLevel * 0.06;
    if (
      this.prevThrottle > 0.44 &&
      params.throttle < 0.09 &&
      params.rpmRatio > 0.44 &&
      this.crackleCooldown === 0 &&
      Math.random() < crackleChance
    ) {
      this.playExhaustCrackle(0.65 + params.rpmRatio * 0.35);
      this.crackleCooldown = 14;
    }
    this.prevThrottle = params.throttle;

    const isWet = params.weather === 'rain' || params.weather === 'heavy_rain';
    const isPaved =
      params.surface === 'asphalt' || params.surface === 'circuit' || params.surface === 'bridge';

    // --- Dynamic Multi-Band Tire Screech & Drifting ---
    if (this.tireGain && this.tireScrubGain && this.tireFilterA && this.tireFilterB) {
      if (grounded && isPaved) {
        const slipIntensity = Math.max(0, Math.min(1, (params.driftSlip - 0.14) * 1.45));
        const handbrakeBoost = params.handbrake && params.speedKmh > 22 ? 0.32 : 0;
        const absLockMod =
          params.brake > 0.65 && params.speedKmh > 48
            ? 0.25 + 0.18 * Math.sin((this.absPhase += 0.95))
            : 0;
        const speedNorm = Math.min(1, params.speedKmh / 95);
        const wetDamp = isWet ? 0.34 : 1.0;

        const squealLevel = Math.min(0.145, (slipIntensity * 0.13 + handbrakeBoost * 0.11 + absLockMod * 0.09) * speedNorm * wetDamp);
        const scrubLevel = Math.min(0.12, (slipIntensity + handbrakeBoost * 0.6) * 0.11 * speedNorm);

        const circuitShift = params.surface === 'circuit' ? 1.12 : 1.0;
        const pitchGlide = 0.9 + Math.min(0.35, params.driftSlip * 0.35) + speedFactor * 0.15;
        this.tireFilterA.frequency.setTargetAtTime(920 * pitchGlide * circuitShift, now, 0.05);
        this.tireFilterB.frequency.setTargetAtTime(1440 * pitchGlide * circuitShift, now, 0.05);
        this.tireGain.gain.setTargetAtTime(squealLevel, now, 0.045);
        this.tireScrubGain.gain.setTargetAtTime(scrubLevel, now, 0.05);
      } else {
        this.tireGain.gain.setTargetAtTime(0, now, 0.05);
        this.tireScrubGain.gain.setTargetAtTime(0, now, 0.05);
      }
    }

    // --- Braking System Rotor / Pad Friction ---
    if (this.brakeGain && this.brakeFilter) {
      const brakingForward = grounded && params.brake > 0.08 && params.speedKmh > 8;
      const brakeStrength = brakingForward ? Math.min(1, params.brake) * Math.min(1, params.speedKmh / 140) : 0;
      const brakeVol = brakeStrength * 0.068;
      this.brakeFilter.frequency.setTargetAtTime(1550 + speedFactor * 950, now, 0.05);
      this.brakeGain.gain.setTargetAtTime(brakeVol, now, 0.045);
    }

    // --- Road Surface Tire Hum & Bridge Deck Joints ---
    if (this.roadHumGain && this.roadHumFilter) {
      if (grounded && isPaved && params.speedKmh > 6) {
        let bridgePulse = 1.0;
        if (params.surface === 'bridge') {
          this.bridgeJointClock += Math.max(0.05, params.speedKmh * 0.0085);
          if (Math.sin(this.bridgeJointClock) > 0.92) bridgePulse = 1.55;
        }
        const humAmp = Math.min(0.085, (params.speedKmh / 240) * 0.075) * bridgePulse;
        this.roadHumFilter.frequency.setTargetAtTime(
          params.surface === 'bridge' ? 195 : 130 + speedFactor * 95,
          now,
          0.07
        );
        this.roadHumGain.gain.setTargetAtTime(humAmp, now, 0.07);
      } else {
        this.roadHumGain.gain.setTargetAtTime(0, now, 0.07);
      }
    }

    // --- Dirt / Sand / Grass Gravel Chatter ---
    if (this.gravelGain && this.gravelFilter) {
      const offroad =
        grounded && (params.surface === 'dirt' || params.surface === 'sand' || params.surface === 'grass');
      const gravelAmt = offroad
        ? Math.min(0.18, (params.speedKmh / 105) * 0.14 + params.driftSlip * 0.06)
        : 0;
      this.gravelFilter.frequency.setTargetAtTime(340 + speedFactor * 360, now, 0.06);
      this.gravelGain.gain.setTargetAtTime(gravelAmt, now, 0.06);
    }

    // --- Dual-Layer Aerodynamic Wind ---
    if (this.windGain && this.windBuffetGain && this.windFilter) {
      const windSpeed = Math.max(0, (params.speedKmh - 32) / 280);
      const windCurve = Math.pow(Math.min(1.15, windSpeed), 1.45);
      const windAmt = windCurve * 0.125;
      const buffetAmt = windCurve * (0.065 + steerAmt * 0.025);
      this.windFilter.frequency.setTargetAtTime(340 + windCurve * 620 + steerAmt * 90, now, 0.08);
      this.windGain.gain.setTargetAtTime(windAmt, now, 0.08);
      this.windBuffetGain.gain.setTargetAtTime(buffetAmt, now, 0.08);
    }

    // --- Rain & Wet Tire Water Spray ---
    if (this.rainPatterGain && this.rainHissGain && this.wetSprayGain && this.wetSprayFilter) {
      const patterAmt = params.weather === 'heavy_rain' ? 0.13 : params.weather === 'rain' ? 0.07 : 0;
      const hissAmt = params.weather === 'heavy_rain' ? 0.065 : params.weather === 'rain' ? 0.032 : 0;
      const sprayAmt =
        isWet && grounded && isPaved && params.speedKmh > 18
          ? Math.min(0.11, (params.speedKmh / 180) * (params.weather === 'heavy_rain' ? 0.11 : 0.065))
          : 0;
      this.rainPatterGain.gain.setTargetAtTime(patterAmt, now, 0.22);
      this.rainHissGain.gain.setTargetAtTime(hissAmt, now, 0.22);
      this.wetSprayFilter.frequency.setTargetAtTime(1750 + speedFactor * 1450, now, 0.09);
      this.wetSprayGain.gain.setTargetAtTime(sprayAmt, now, 0.08);
    }

    // --- Subtle Open-World Air Floor ---
    if (this.cityAmbientGain) {
      this.cityAmbientGain.gain.setTargetAtTime(0.014, now, 0.25);
    }
  }

  public playGearShift(direction: 'up' | 'down' = 'up', _gear = 2) {
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const preset = VOICE_PRESETS[this.profileId] || VOICE_PRESETS.inline6_turbo;
    const fastShift = this.transTuneLevel >= 2;

    if (direction === 'up') {
      // Momentary DCT / sequential torque cut
      if (this.engineMasterLevel) {
        this.engineMasterLevel.gain.setTargetAtTime(0.038, now, fastShift ? 0.01 : 0.016);
      }

      // Mechanical transmission clunk / synchro engagement
      const thump = this.ctx.createOscillator();
      const thumpFilter = this.ctx.createBiquadFilter();
      const tg = this.ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(165, now);
      thump.frequency.exponentialRampToValueAtTime(52, now + 0.075);
      thumpFilter.type = 'lowpass';
      thumpFilter.frequency.value = 340;
      tg.gain.setValueAtTime(0.085, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      thump.connect(thumpFilter);
      thumpFilter.connect(tg);
      tg.connect(this.sfxBusGain);
      thump.start(now);
      thump.stop(now + 0.095);

      // Sharp ignition-cut exhaust upshift bark
      if (this.engineBusGain) {
        const bark = this.ctx.createOscillator();
        const bf = this.ctx.createBiquadFilter();
        const bg = this.ctx.createGain();
        bark.type = 'sawtooth';
        bark.frequency.setValueAtTime(preset.bodyResonanceHz * 0.72, now + 0.01);
        bark.frequency.exponentialRampToValueAtTime(55, now + 0.07);
        bf.type = 'lowpass';
        bf.frequency.value = 480;
        bg.gain.setValueAtTime(preset.shiftBarkGain, now + 0.01);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        bark.connect(bf);
        bf.connect(bg);
        bg.connect(this.engineBusGain);
        bark.start(now + 0.01);
        bark.stop(now + 0.085);
      }

      if (preset.hasTurbo && this.boostPressure > 0.25) {
        this.playBlowOffValve(Math.max(0.45, this.boostPressure));
      }
    } else {
      // Crisp downshift rev-match blip + mechanical engagement + overrun burble
      if (this.engineOscMain && this.engineLowpass) {
        const curr = Math.max(30, this.engineOscMain.frequency.value);
        this.engineOscMain.frequency.setTargetAtTime(curr * 1.28, now, 0.025);
        this.engineLowpass.frequency.setTargetAtTime(
          Math.min(preset.filterMaxHz, this.engineLowpass.frequency.value * 1.35),
          now,
          0.025
        );
      }

      const click = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      click.type = 'sine';
      click.frequency.setValueAtTime(220, now);
      click.frequency.exponentialRampToValueAtTime(88, now + 0.055);
      cg.gain.setValueAtTime(0.055, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      click.connect(cg);
      cg.connect(this.sfxBusGain);
      click.start(now);
      click.stop(now + 0.07);

      if (Math.random() < preset.crackleChance + 0.2) {
        this.playExhaustCrackle(0.55);
      }
    }
  }

  public playCollision(intensity: number) {
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.collisionCooldownMs < 85) return;
    this.collisionCooldownMs = nowMs;

    const now = this.ctx.currentTime;
    const clamped = Math.min(1, Math.max(0.14, intensity));

    // 1. Heavy structural chassis thud
    const thud = this.ctx.createOscillator();
    const thudFilter = this.ctx.createBiquadFilter();
    const thudGain = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(105 * clamped + 36, now);
    thud.frequency.exponentialRampToValueAtTime(22, now + 0.22);
    thudFilter.type = 'lowpass';
    thudFilter.frequency.value = 320;
    thudGain.gain.setValueAtTime(0.28 * clamped, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    thud.connect(thudFilter);
    thudFilter.connect(thudGain);
    thudGain.connect(this.sfxBusGain);
    thud.start(now);
    thud.stop(now + 0.25);

    // 2. Crumple & debris crunch burst
    if (this.pinkBuffer) {
      const crunch = this.ctx.createBufferSource();
      crunch.buffer = this.pinkBuffer;
      const cf = this.ctx.createBiquadFilter();
      cf.type = 'bandpass';
      cf.frequency.setValueAtTime(980 + clamped * 680, now);
      cf.frequency.exponentialRampToValueAtTime(340, now + 0.19);
      cf.Q.value = 1.2;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.22 * clamped, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      crunch.connect(cf);
      cf.connect(cg);
      cg.connect(this.sfxBusGain);
      crunch.start(now, Math.random() * 4.2, 0.22);
    }

    // 3. High metallic body scrape ring on medium/hard impacts
    if (clamped > 0.3) {
      const ping = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(640 + Math.random() * 220, now);
      ping.frequency.exponentialRampToValueAtTime(280, now + 0.14);
      pg.gain.setValueAtTime(0.06 * clamped, now);
      pg.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);
      ping.connect(pg);
      pg.connect(this.sfxBusGain);
      ping.start(now);
      ping.stop(now + 0.16);
    }
  }

  public playUiClick(pitch = 520) {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.18, now + 0.038);
    filter.type = 'lowpass';
    filter.frequency.value = 2200;
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxBusGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playCountdownBeep(isGo: boolean) {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dur = isGo ? 0.36 : 0.17;
    const freqs = isGo ? [587.33, 880] : [440];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      filter.type = 'lowpass';
      filter.frequency.value = isGo ? 2600 : 1400;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(isGo ? 0.07 : 0.08, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxBusGain);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  public playFootstep(sprinting: boolean) {
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    if (!this.gravelBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.gravelBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = sprinting ? 720 : 540;
    filter.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(sprinting ? 0.08 : 0.048, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxBusGain);
    src.start(now, Math.random() * 2.5, 0.09);
  }

  public playJump() {
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.09);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.sfxBusGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playVehicleDoor(entering: boolean) {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(entering ? 130 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(entering ? 52 : 64, now + 0.085);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.sfxBusGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playHorn() {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [392, 493.88].forEach((freq) => {
      if (!this.ctx || !this.sfxBusGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.value = 1850;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.02);
      g.gain.setValueAtTime(0.065, now + 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxBusGain);
      osc.start(now);
      osc.stop(now + 0.32);
    });
  }

  public playTrafficHorn(
    vehicleClass: TrafficVehicleClass,
    distanceM: number,
    pattern: 'tap' | 'double' | 'blast' = 'tap'
  ) {
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    if (distanceM > 92) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTrafficHornAt < 0.42) return;
    this.lastTrafficHornAt = now;

    const distAtten = Math.max(0.12, Math.min(1, 1 - distanceM / 92));
    const freqs =
      vehicleClass === 'truck'
        ? [164.81, 207.65]
        : vehicleClass === 'bus'
        ? [220, 277.18]
        : vehicleClass === 'motorcycle'
        ? [587.33]
        : [370, 466.16];
    const cutoffHz = Math.max(680, (vehicleClass === 'truck' ? 1150 : 1800) - distanceM * 9.5);
    const peakGain =
      (vehicleClass === 'truck' ? 0.055 : vehicleClass === 'motorcycle' ? 0.032 : 0.045) * distAtten;

    const triggerPulse = (startOffset: number, dur: number) => {
      const t0 = now + startOffset;
      for (let i = 0; i < freqs.length; i++) {
        if (!this.ctx || !this.sfxBusGain) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = vehicleClass === 'motorcycle' ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(freqs[i], t0);
        filter.type = 'lowpass';
        filter.frequency.value = cutoffHz;
        g.gain.setValueAtTime(0.0008, t0);
        g.gain.linearRampToValueAtTime(peakGain, t0 + 0.015);
        g.gain.setValueAtTime(peakGain, t0 + Math.max(0.02, dur - 0.04));
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.sfxBusGain);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      }
    };

    if (pattern === 'double') {
      triggerPulse(0, 0.11);
      triggerPulse(0.17, 0.13);
    } else if (pattern === 'blast') {
      triggerPulse(0, vehicleClass === 'truck' ? 0.42 : 0.3);
    } else {
      triggerPulse(0, vehicleClass === 'motorcycle' ? 0.1 : 0.17);
    }
  }

  public updatePoliceSiren(
    active: boolean,
    nearestDistM: number,
    dt = 0.016,
    wantedLevel = 1,
    evading = false
  ) {
    if (!this.ctx || !this.sirenOsc || !this.sirenGain || !this.sirenFilter) return;
    const now = this.ctx.currentTime;
    if (!active || !this.sfxEnabled || wantedLevel <= 0 || nearestDistM > 235) {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    this.sirenClock += dt;
    // Alternate between long wail and rapid yelp when high wanted level / close proximity
    const useYelp = wantedLevel >= 3 && nearestDistM < 85 && Math.sin(this.sirenClock * 0.85) > 0;
    const rate = useYelp ? 11.4 : 4.8 + Math.min(2.2, wantedLevel * 0.35);
    const sweep = 0.5 + 0.5 * Math.sin(this.sirenClock * rate);
    const freq = (useYelp ? 690 : 610) + sweep * (useYelp ? 540 : 620);
    const baseGain = evading ? 0.045 : 0.095;
    const proxGain = Math.max(0.008, Math.min(baseGain, baseGain * (1 - nearestDistM / 195)));
    this.sirenOsc.frequency.setTargetAtTime(freq, now, 0.025);
    this.sirenFilter.frequency.setTargetAtTime(evading ? freq * 0.95 : freq * 1.45, now, 0.03);
    this.sirenGain.gain.setTargetAtTime(proxGain, now, 0.06);
  }

  public playPoliceDispatchAlert(wantedLevel: number) {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Brief radio squelch tone + dispatch chime
    const count = wantedLevel >= 3 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.095;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 920 + wantedLevel * 95 + (i % 2 === 1 ? 260 : 0);
      osc.frequency.setValueAtTime(baseFreq, t);
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      filter.Q.value = 2.0;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxBusGain);
      osc.start(t);
      osc.stop(t + 0.09);
    }
  }

  public playWantedClearedChime() {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxBusGain) return;
      const t = now + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
      osc.connect(g);
      g.connect(this.sfxBusGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playShopDoorChime(opening: boolean) {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = opening ? [784, 1046.5] : [659.25, 523.25];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxBusGain) return;
      const t = now + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.24);
      osc.connect(g);
      g.connect(this.sfxBusGain);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public playPurchaseChime() {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [880, 1174.66, 1567.98].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxBusGain) return;
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxBusGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playActionError() {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.linearRampToValueAtTime(135, now + 0.14);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxBusGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playGunshot(weaponId: WeaponId) {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Sub-bass chest punch oscillator
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = weaponId === 'sniper_rifle' ? 'sawtooth' : weaponId === 'assault_rifle' ? 'square' : 'triangle';

    const startFreq =
      weaponId === 'pistol'
        ? 250
        : weaponId === 'shotgun'
        ? 140
        : weaponId === 'assault_rifle'
        ? 215
        : 125;
    const endFreq = weaponId === 'sniper_rifle' ? 28 : weaponId === 'shotgun' ? 36 : 50;
    const bodyDur =
      weaponId === 'sniper_rifle' ? 0.38 : weaponId === 'shotgun' ? 0.28 : weaponId === 'assault_rifle' ? 0.11 : 0.14;

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + bodyDur);
    oscGain.gain.setValueAtTime(weaponId === 'sniper_rifle' ? 0.3 : weaponId === 'shotgun' ? 0.28 : 0.2, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + bodyDur);
    osc.connect(oscGain);
    oscGain.connect(this.sfxBusGain);
    osc.start(now);
    osc.stop(now + bodyDur + 0.02);

    // 2. Filtered ballistic crack & outdoor canyon tail
    if (this.gravelBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.gravelBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(
        weaponId === 'pistol'
          ? 1950
          : weaponId === 'shotgun'
          ? 1050
          : weaponId === 'assault_rifle'
          ? 2400
          : 1750,
        now
      );
      filter.frequency.exponentialRampToValueAtTime(380, now + bodyDur);
      filter.Q.value = weaponId === 'shotgun' ? 0.5 : 0.85;
      const ng = this.ctx.createGain();
      const noiseDur = weaponId === 'sniper_rifle' ? 0.44 : weaponId === 'shotgun' ? 0.34 : 0.15;
      ng.gain.setValueAtTime(weaponId === 'shotgun' ? 0.38 : weaponId === 'sniper_rifle' ? 0.34 : 0.26, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + noiseDur);
      noise.connect(filter);
      filter.connect(ng);
      ng.connect(this.sfxBusGain);
      noise.start(now, Math.random() * 1.8, noiseDur);
    }

    // 3. Mechanical slide/bolt snap layer for pistol & AR
    if (weaponId === 'pistol' || weaponId === 'assault_rifle') {
      const snap = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      snap.type = 'triangle';
      snap.frequency.setValueAtTime(weaponId === 'assault_rifle' ? 1450 : 1220, now + 0.014);
      snap.frequency.exponentialRampToValueAtTime(420, now + 0.042);
      sg.gain.setValueAtTime(0.048, now + 0.014);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      snap.connect(sg);
      sg.connect(this.sfxBusGain);
      snap.start(now + 0.014);
      snap.stop(now + 0.05);
    }
  }

  public playWeaponActionSound(
    kind:
      | 'mag_out'
      | 'mag_in'
      | 'slide_rack'
      | 'shotgun_shell'
      | 'shotgun_pump'
      | 'sniper_bolt'
      | 'holster'
      | 'draw'
  ) {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const triggerClick = (
      offsetSec: number,
      fStart: number,
      fEnd: number,
      dur: number,
      gainVal: number,
      type: OscillatorType = 'triangle'
    ) => {
      if (!this.ctx || !this.sfxBusGain) return;
      const t = now + offsetSec;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(fStart, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), t + dur);
      g.gain.setValueAtTime(gainVal, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(this.sfxBusGain);
      osc.start(t);
      osc.stop(t + dur + 0.01);
    };

    switch (kind) {
      case 'mag_out':
        triggerClick(0, 560, 210, 0.055, 0.075, 'square');
        triggerClick(0.045, 320, 140, 0.06, 0.05, 'triangle');
        break;
      case 'mag_in':
        triggerClick(0, 260, 110, 0.055, 0.085, 'triangle');
        triggerClick(0.05, 760, 440, 0.045, 0.075, 'square');
        break;
      case 'slide_rack':
        triggerClick(0, 620, 380, 0.045, 0.07, 'square');
        triggerClick(0.075, 980, 520, 0.05, 0.085, 'square');
        break;
      case 'shotgun_shell':
        triggerClick(0, 480, 260, 0.04, 0.065, 'triangle');
        triggerClick(0.03, 860, 540, 0.03, 0.05, 'square');
        break;
      case 'shotgun_pump':
        triggerClick(0, 360, 180, 0.06, 0.09, 'square');
        triggerClick(0.095, 540, 240, 0.065, 0.095, 'square');
        break;
      case 'sniper_bolt':
        triggerClick(0, 740, 460, 0.05, 0.08, 'square');
        triggerClick(0.09, 520, 280, 0.06, 0.085, 'triangle');
        triggerClick(0.18, 860, 420, 0.055, 0.09, 'square');
        break;
      case 'holster':
        triggerClick(0, 320, 160, 0.05, 0.05, 'triangle');
        break;
      case 'draw':
        triggerClick(0, 290, 540, 0.055, 0.065, 'triangle');
        triggerClick(0.05, 720, 480, 0.04, 0.05, 'square');
        break;
    }
  }

  public playReload(weaponId: WeaponId) {
    if (weaponId === 'shotgun') {
      this.playWeaponActionSound('shotgun_shell');
    } else {
      this.playWeaponActionSound('mag_out');
    }
  }

  public playWeaponSwitch() {
    this.playWeaponActionSound('draw');
  }

  public playWeaponPickup() {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxBusGain) return;
      const t = now + idx * 0.05;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.07, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.sfxBusGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public playDryFire() {
    this.unlock();
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.025);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(this.sfxBusGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playHitmarker(isHeadshot: boolean, isKill: boolean) {
    if (!this.ctx || !this.sfxBusGain || !this.sfxEnabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isKill ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isHeadshot ? 1480 : 1020, now);
    osc.frequency.exponentialRampToValueAtTime(isKill ? 1860 : 760, now + 0.06);
    g.gain.setValueAtTime(isKill ? 0.095 : 0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g);
    g.connect(this.sfxBusGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public dispose() {
    this.clearGarageRevTimer();
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
