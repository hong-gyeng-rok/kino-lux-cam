type AudioContextCtor = typeof AudioContext;

function audioCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  return window.AudioContext ?? (window as Window & { webkitAudioContext?: AudioContextCtor }).webkitAudioContext ?? null;
}

let context: AudioContext | null = null;

export function playShutter() {
  const Ctor = audioCtor();
  if (!Ctor) return;
  try {
    if (!context) context = new Ctor();
    if (context.state === "suspended") void context.resume();
    const now = context.currentTime;
    click(context, now, 2400, 0.055, 0.55);
    click(context, now + 0.048, 1400, 0.07, 0.42);
    thump(context, now);
  } catch {
    // The shutter still captures if audio is blocked.
  }
}

function click(ctx: AudioContext, when: number, freq: number, duration: number, level: number) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    const envelope = Math.exp(-index / (ctx.sampleRate * 0.012));
    data[index] = (Math.random() * 2 - 1) * envelope;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(freq, when);
  filter.Q.value = 0.7;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, when);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(when);
}

function thump(ctx: AudioContext, when: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(180, when);
  osc.frequency.exponentialRampToValueAtTime(50, when + 0.08);
  gain.gain.setValueAtTime(0.28, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + 0.09);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(when);
  osc.stop(when + 0.1);
}
