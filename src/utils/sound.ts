export type SoundEffect =
  | 'move'
  | 'capture'
  | 'check'
  | 'castle'
  | 'promote'
  | 'game_win'
  | 'game_loss'
  | 'game_draw'
  | 'illegal';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') {
      return null;
    }

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!Ctx) {
      return null;
    }

    if (!audioCtx) {
      audioCtx = new Ctx();
    }

    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {
        // Ignore autoplay policy rejections until next user gesture.
      });
    }

    return audioCtx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }

  const length = Math.floor(ctx.sampleRate * 0.08);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function playWoodTap(
  ctx: AudioContext,
  startTime: number,
  options: {
    noiseFreq: number;
    noiseQ: number;
    noiseGain: number;
    noiseDuration: number;
    toneStartFreq: number;
    toneEndFreq: number;
    toneGain: number;
    toneDuration: number;
  }
): void {
  // Filtered noise burst for the crisp wooden contact transient.
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(options.noiseFreq, startTime);
  filter.Q.setValueAtTime(options.noiseQ, startTime);

  const noiseAmp = ctx.createGain();
  noiseAmp.gain.setValueAtTime(0.0001, startTime);
  noiseAmp.gain.linearRampToValueAtTime(options.noiseGain, startTime + 0.003);
  noiseAmp.gain.exponentialRampToValueAtTime(
    0.0001,
    startTime + options.noiseDuration
  );

  noise.connect(filter);
  filter.connect(noiseAmp);
  noiseAmp.connect(ctx.destination);

  noise.start(startTime);
  noise.stop(startTime + options.noiseDuration + 0.01);

  // Subtle low-mid wooden resonance.
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(options.toneStartFreq, startTime);
  osc.frequency.exponentialRampToValueAtTime(
    options.toneEndFreq,
    startTime + options.toneDuration
  );

  const oscAmp = ctx.createGain();
  oscAmp.gain.setValueAtTime(0.0001, startTime);
  oscAmp.gain.linearRampToValueAtTime(options.toneGain, startTime + 0.004);
  oscAmp.gain.exponentialRampToValueAtTime(
    0.0001,
    startTime + options.toneDuration
  );

  osc.connect(oscAmp);
  oscAmp.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + options.toneDuration + 0.01);
}

function playTone(
  ctx: AudioContext,
  startTime: number,
  freq: number,
  duration: number,
  peakGain: number,
  type: OscillatorType = 'sine',
  endFreq?: number
): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.015);
}

export function playSound(effect: SoundEffect, enabled = true): void {
  if (!enabled) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    switch (effect) {
      case 'move':
        playWoodTap(ctx, now, {
          noiseFreq: 980,
          noiseQ: 2.2,
          noiseGain: 0.24,
          noiseDuration: 0.028,
          toneStartFreq: 235,
          toneEndFreq: 112,
          toneGain: 0.22,
          toneDuration: 0.055,
        });
        break;

      case 'capture':
        playWoodTap(ctx, now, {
          noiseFreq: 1420,
          noiseQ: 1.6,
          noiseGain: 0.36,
          noiseDuration: 0.042,
          toneStartFreq: 310,
          toneEndFreq: 92,
          toneGain: 0.3,
          toneDuration: 0.075,
        });
        break;

      case 'castle':
        playWoodTap(ctx, now, {
          noiseFreq: 920,
          noiseQ: 2.0,
          noiseGain: 0.22,
          noiseDuration: 0.026,
          toneStartFreq: 225,
          toneEndFreq: 110,
          toneGain: 0.2,
          toneDuration: 0.05,
        });
        playWoodTap(ctx, now + 0.095, {
          noiseFreq: 1120,
          noiseQ: 2.1,
          noiseGain: 0.26,
          noiseDuration: 0.032,
          toneStartFreq: 255,
          toneEndFreq: 120,
          toneGain: 0.24,
          toneDuration: 0.06,
        });
        break;

      case 'check':
        playWoodTap(ctx, now, {
          noiseFreq: 1050,
          noiseQ: 2.0,
          noiseGain: 0.22,
          noiseDuration: 0.026,
          toneStartFreq: 240,
          toneEndFreq: 115,
          toneGain: 0.2,
          toneDuration: 0.05,
        });
        playTone(ctx, now + 0.015, 783.99, 0.14, 0.13, 'triangle');
        playTone(ctx, now + 0.085, 1046.5, 0.22, 0.14, 'sine');
        break;

      case 'promote':
        playTone(ctx, now, 523.25, 0.14, 0.12, 'triangle');
        playTone(ctx, now + 0.06, 659.25, 0.16, 0.13, 'triangle');
        playTone(ctx, now + 0.12, 783.99, 0.2, 0.14, 'sine');
        playTone(ctx, now + 0.18, 1046.5, 0.3, 0.15, 'sine');
        break;

      case 'game_win':
        playTone(ctx, now, 523.25, 0.24, 0.13, 'triangle');
        playTone(ctx, now + 0.08, 659.25, 0.26, 0.14, 'triangle');
        playTone(ctx, now + 0.16, 783.99, 0.3, 0.15, 'sine');
        playTone(ctx, now + 0.26, 1046.5, 0.48, 0.16, 'sine');
        break;

      case 'game_loss':
        playTone(ctx, now, 392.0, 0.22, 0.13, 'triangle');
        playTone(ctx, now + 0.13, 311.13, 0.26, 0.13, 'triangle');
        playTone(ctx, now + 0.27, 261.63, 0.42, 0.14, 'sine');
        break;

      case 'game_draw':
        playTone(ctx, now, 587.33, 0.2, 0.12, 'sine');
        playTone(ctx, now + 0.14, 440.0, 0.32, 0.12, 'sine');
        break;

      case 'illegal':
        playTone(ctx, now, 165, 0.085, 0.13, 'sawtooth', 120);
        playTone(ctx, now + 0.095, 140, 0.09, 0.11, 'sawtooth', 105);
        break;
    }
  } catch {
    // Never break gameplay on audio synthesis errors.
  }
}

export function triggerHaptic(
  kind: 'light' | 'medium' | 'heavy',
  enabled = true
): void {
  if (!enabled) return;

  try {
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.vibrate !== 'function'
    ) {
      return;
    }

    if (kind === 'light') {
      navigator.vibrate(10);
    } else if (kind === 'medium') {
      navigator.vibrate(22);
    } else {
      navigator.vibrate([28, 22, 42]);
    }
  } catch {
    // Ignore unsupported vibration errors.
  }
}
