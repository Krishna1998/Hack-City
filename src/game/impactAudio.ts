/**
 * Procedural Web Audio synthesizer for Hack City SFX:
 * - Nitro boost jet surge
 * - Police sirens when wantedLevel > 0
 * - Cash earned coin chime
 * - Mission complete synth fanfare (standard & grand Vault Finale)
 * - Finale unlock alert chord
 * - Car collision thuds, tire chirps, horns & lockup jail gate slam
 * Zero external audio files — 100% browser-native Web Audio API.
 */

const SFX_MUTE_STORAGE_KEY = 'hackcity_sfx_muted_v1';

let sharedCtx: AudioContext | null = null;
let sfxMuted = loadInitialMuteState();
const muteListeners = new Set<(muted: boolean) => void>();

function loadInitialMuteState(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SFX_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isSfxMuted(): boolean {
  return sfxMuted;
}

export function setSfxMuted(muted: boolean): void {
  sfxMuted = Boolean(muted);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SFX_MUTE_STORAGE_KEY, sfxMuted ? '1' : '0');
    } catch {
      // Ignore storage failures
    }
  }
  for (const listener of muteListeners) {
    listener(sfxMuted);
  }
}

export function toggleSfxMuted(): boolean {
  setSfxMuted(!sfxMuted);
  return sfxMuted;
}

export function subscribeSfxMute(
  listener: (muted: boolean) => void
): () => void {
  muteListeners.add(listener);
  return () => {
    muteListeners.delete(listener);
  };
}

function getAudioContext(): AudioContext | null {
  if (sfxMuted) return null;
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function playCarHitSound(intensity = 0.8, includeHorn = false): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const power = Math.max(0.35, Math.min(1.2, intensity));

  // 1. Low-end bumper thud (fast downward pitch sweep)
  const thudOsc = ctx.createOscillator();
  const thudGain = ctx.createGain();
  thudOsc.type = 'triangle';
  thudOsc.frequency.setValueAtTime(145 * power, now);
  thudOsc.frequency.exponentialRampToValueAtTime(36, now + 0.19);

  thudGain.gain.setValueAtTime(0.001, now);
  thudGain.gain.linearRampToValueAtTime(0.38 * power, now + 0.01);
  thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

  thudOsc.connect(thudGain);
  thudGain.connect(ctx.destination);
  thudOsc.start(now);
  thudOsc.stop(now + 0.25);

  // 2. Crisp tire brake chirp / metallic scrape burst
  const chirpOsc = ctx.createOscillator();
  const chirpGain = ctx.createGain();
  chirpOsc.type = 'sawtooth';
  chirpOsc.frequency.setValueAtTime(520, now + 0.02);
  chirpOsc.frequency.exponentialRampToValueAtTime(290, now + 0.16);

  chirpGain.gain.setValueAtTime(0.001, now + 0.02);
  chirpGain.gain.linearRampToValueAtTime(0.09 * power, now + 0.04);
  chirpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

  chirpOsc.connect(chirpGain);
  chirpGain.connect(ctx.destination);
  chirpOsc.start(now + 0.02);
  chirpOsc.stop(now + 0.18);

  // 3. Optional dual-tone car horn (e.g. when oncoming traffic hits player)
  if (includeHorn) {
    for (const freq of [392, 493.88]) {
      const hornOsc = ctx.createOscillator();
      const hornGain = ctx.createGain();
      hornOsc.type = 'sawtooth';
      hornOsc.frequency.setValueAtTime(freq, now + 0.03);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, now + 0.03);

      hornGain.gain.setValueAtTime(0.001, now + 0.03);
      hornGain.gain.linearRampToValueAtTime(0.075, now + 0.06);
      hornGain.gain.setValueAtTime(0.065, now + 0.24);
      hornGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      hornOsc.connect(filter);
      filter.connect(hornGain);
      hornGain.connect(ctx.destination);
      hornOsc.start(now + 0.03);
      hornOsc.stop(now + 0.4);
    }
  }
}

/**
 * Futuristic Nitro Boost jet burst:
 * Filtered noise whoosh + rising twin-turbo harmonic turbine whine.
 */
export function playNitroBoostSound(isUpgraded = false): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const dur = 0.48;

  // 1. Filtered white-noise afterburner whoosh
  const bufferSize = Math.floor(ctx.sampleRate * dur);
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = Math.random() * 2 - 1;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'bandpass';
  noiseFilter.frequency.setValueAtTime(420, now);
  noiseFilter.frequency.exponentialRampToValueAtTime(isUpgraded ? 2400 : 1750, now + 0.22);
  noiseFilter.frequency.exponentialRampToValueAtTime(680, now + dur);
  noiseFilter.Q.setValueAtTime(2.4, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.001, now);
  noiseGain.gain.linearRampToValueAtTime(isUpgraded ? 0.14 : 0.1, now + 0.05);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + dur + 0.02);

  // 2. Rising turbo spool harmonic sweep
  const turbine = ctx.createOscillator();
  const turbineGain = ctx.createGain();
  const turbineFilter = ctx.createBiquadFilter();
  turbine.type = 'sawtooth';
  turbine.frequency.setValueAtTime(160, now);
  turbine.frequency.exponentialRampToValueAtTime(isUpgraded ? 620 : 460, now + 0.26);
  turbine.frequency.exponentialRampToValueAtTime(280, now + dur);

  turbineFilter.type = 'lowpass';
  turbineFilter.frequency.setValueAtTime(1250, now);

  turbineGain.gain.setValueAtTime(0.001, now);
  turbineGain.gain.linearRampToValueAtTime(0.065, now + 0.04);
  turbineGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  turbine.connect(turbineFilter);
  turbineFilter.connect(turbineGain);
  turbineGain.connect(ctx.destination);
  turbine.start(now);
  turbine.stop(now + dur + 0.02);
}

/** Crisp VCPD police cruiser siren wail pulse whenever wantedLevel > 0 */
export function playPoliceSirenPulse(highTone = true, intensity = 1): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const volScale = Math.max(0.35, Math.min(1.2, intensity));
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  osc.type = 'triangle';
  const startFreq = highTone ? 640 : 890;
  const endFreq = highTone ? 940 : 610;
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.linearRampToValueAtTime(endFreq, now + 0.42);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1450, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.055 * volScale, now + 0.06);
  gain.gain.setValueAtTime(0.046 * volScale, now + 0.34);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.48);
}

/** Bright metallic cash-earned two-note chime (E6 -> B6) */
export function playCashEarnedSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes: Array<[number, number, number]> = [
    [1318.51, 0, 0.14], // E6
    [1975.53, 0.085, 0.28], // B6
  ];

  for (const [freq, offset, dur] of notes) {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + offset);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now + offset);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.22, now + offset);

    gain.gain.setValueAtTime(0.001, now + offset);
    gain.gain.linearRampToValueAtTime(0.11, now + offset + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + offset);
    overtone.start(now + offset);
    osc.stop(now + offset + dur + 0.02);
    overtone.stop(now + offset + dur + 0.02);
  }
}

/** Triumphant synthwave mission completion arpeggio (with grand chord for Finale) */
export function playMissionCompleteSound(isFinale = false): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = isFinale
    ? [
        { freq: 523.25, t: 0, dur: 0.22 }, // C5
        { freq: 659.25, t: 0.09, dur: 0.22 }, // E5
        { freq: 783.99, t: 0.18, dur: 0.24 }, // G5
        { freq: 1046.5, t: 0.28, dur: 0.58 }, // C6
        { freq: 1318.51, t: 0.36, dur: 0.56 }, // E6
      ]
    : [
        { freq: 523.25, t: 0, dur: 0.16 }, // C5
        { freq: 659.25, t: 0.08, dur: 0.16 }, // E5
        { freq: 783.99, t: 0.16, dur: 0.18 }, // G5
        { freq: 1046.5, t: 0.24, dur: 0.38 }, // C6
      ];

  for (const note of notes) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = isFinale ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(note.freq, now + note.t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isFinale ? 2600 : 2200, now + note.t);

    gain.gain.setValueAtTime(0.001, now + note.t);
    gain.gain.linearRampToValueAtTime(isFinale ? 0.095 : 0.11, now + note.t + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, now + note.t + note.dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + note.t);
    osc.stop(now + note.t + note.dur + 0.03);
  }
}

/** Dramatic synth brass unlock cue when the Downtown Vault Finale becomes available */
export function playFinaleUnlockSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  for (const [freq, offset, dur] of [
    [293.66, 0, 0.35], // D4
    [440.0, 0.12, 0.42], // A4
    [587.33, 0.24, 0.55], // D5
  ]) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now + offset);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now + offset);

    gain.gain.setValueAtTime(0.001, now + offset);
    gain.gain.linearRampToValueAtTime(0.08, now + offset + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + offset);
    osc.stop(now + offset + dur + 0.02);
  }
}

/** Heavy metallic jail cell gate slam sound when locked in VCPD Lockup */
export function playLockupSlamSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // Low heavy iron impact thud
  const bass = ctx.createOscillator();
  const bassGain = ctx.createGain();
  bass.type = 'triangle';
  bass.frequency.setValueAtTime(110, now);
  bass.frequency.exponentialRampToValueAtTime(32, now + 0.28);

  bassGain.gain.setValueAtTime(0.001, now);
  bassGain.gain.linearRampToValueAtTime(0.45, now + 0.012);
  bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

  bass.connect(bassGain);
  bassGain.connect(ctx.destination);
  bass.start(now);
  bass.stop(now + 0.36);

  // Metallic jail bar clang ring (inharmonic dual partials)
  for (const [freq, dur, vol] of [
    [438, 0.42, 0.14],
    [682, 0.34, 0.1],
    [1140, 0.22, 0.06],
  ]) {
    const clang = ctx.createOscillator();
    const clangGain = ctx.createGain();
    clang.type = 'square';
    clang.frequency.setValueAtTime(freq, now + 0.01);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, now + 0.01);
    bp.Q.setValueAtTime(6, now + 0.01);

    clangGain.gain.setValueAtTime(0.001, now + 0.01);
    clangGain.gain.linearRampToValueAtTime(vol, now + 0.02);
    clangGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    clang.connect(bp);
    bp.connect(clangGain);
    clangGain.connect(ctx.destination);
    clang.start(now + 0.01);
    clang.stop(now + dur + 0.03);
  }
}
