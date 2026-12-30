// Every sound is made here from oscillators and noise; there are no sound files.

const sound = {
  context: null, master: null, noise: null, muted: false,
  rumble: null, hiss: null, brush: null, // the stone and the brooms
  hall: null, murmur: null, chatter: null, // the building
  lastCheer: -10,
};

const MASTER_LOUDNESS = 0.9;

function wakeSound() {
  if (sound.context) {
    if (sound.context.state === 'suspended') sound.context.resume();
    return;
  }
  const Context = window.AudioContext;
  if (!Context) return;
  const context = new Context();
  sound.context = context;
  sound.master = context.createGain();
  sound.master.gain.value = sound.muted ? 0 : MASTER_LOUDNESS;
  // The limiter keeps a roar on top of a collision from clipping.
  sound.master.connect(context.createDynamicsCompressor()).connect(context.destination);
  sound.noise = makeNoiseBuffer(context);
  sound.rumble = startNoiseLoop(170, 0.7);
  sound.hiss = startNoiseLoop(1500, 0.8);
  sound.brush = startNoiseLoop(2600, 0.9);
  sound.hall = startNoiseLoop(95, 0.6);
  sound.murmur = startNoiseLoop(420, 0.9);
  sound.chatter = startNoiseLoop(980, 1.6);
  document.addEventListener('visibilitychange', () => (document.hidden ? context.suspend() : context.resume()));
}

function makeNoiseBuffer(context) {
  const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

// Noise through a band filter into the mix; the caller shapes the returned gain.
function noiseThrough(frequency, quality) {
  const { context } = sound;
  const source = context.createBufferSource();
  source.buffer = sound.noise;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = quality;
  const gain = context.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(sound.master);
  return { source, filter, gain };
}

function startNoiseLoop(frequency, quality) {
  const loop = noiseThrough(frequency, quality);
  loop.source.start(0, Math.random() * 3);
  return loop;
}

// The stone's rumble and hiss follow its speed, and both sing higher inside a groove.
function updateSlideSound(speed, riding, sweeping) {
  if (!sound.context) return;
  const now = sound.context.currentTime;
  const higher = riding ? 1.7 : 1;
  sound.rumble.gain.gain.setTargetAtTime(Math.min(0.24, speed * 0.009), now, 0.05);
  sound.rumble.filter.frequency.setTargetAtTime((110 + speed * 5) * higher, now, 0.08);
  sound.hiss.gain.gain.setTargetAtTime(Math.min(0.05, speed * 0.0016), now, 0.05);
  sound.hiss.filter.frequency.setTargetAtTime((900 + speed * 45) * higher, now, 0.08);
  sound.brush.gain.gain.setTargetAtTime(sweeping ? 0.05 + 0.04 * Math.sin(now * 38) : 0, now, 0.015);
}

// The hall's low air and the crowd's murmur, which swells and thins like talk does.
function updateArenaSound(open, energy) {
  if (!sound.context) return;
  const now = sound.context.currentTime;
  const drift = 1 + 0.3 * Math.sin(now * 0.7) + 0.2 * Math.sin(now * 1.9 + 1);
  const talk = open ? (0.07 + 0.12 * energy) * drift : 0;
  sound.hall.gain.gain.setTargetAtTime(open ? 0.05 : 0, now, 0.4);
  sound.murmur.gain.gain.setTargetAtTime(talk, now, 0.25);
  sound.murmur.filter.frequency.setTargetAtTime(400 + 240 * energy + 40 * Math.sin(now * 2.3), now, 0.2);
  sound.chatter.gain.gain.setTargetAtTime(talk * (0.35 + 0.25 * Math.sin(now * 5.1) * Math.sin(now * 3.3)), now, 0.1);
}

function playTone(frequency, seconds, loudness, type, delay) {
  if (!sound.context || sound.muted) return;
  const start = sound.context.currentTime + (delay || 0);
  const oscillator = sound.context.createOscillator();
  const gain = sound.context.createGain();
  oscillator.type = type || 'sine';
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(loudness, start);
  gain.gain.exponentialRampToValueAtTime(0.0005, start + seconds);
  oscillator.connect(gain).connect(sound.master);
  oscillator.start(start);
  oscillator.stop(start + seconds);
}

// A burst of noise that rises, holds and dies away.
function playNoise(frequency, quality, loudness, rise, seconds, delay) {
  const start = sound.context.currentTime + (delay || 0);
  const burst = noiseThrough(frequency, quality);
  const level = burst.gain.gain;
  level.setValueAtTime(0.0001, start);
  level.exponentialRampToValueAtTime(loudness, start + rise);
  level.exponentialRampToValueAtTime(0.0004, start + seconds);
  burst.source.start(start, Math.random() * 3);
  burst.source.stop(start + seconds);
  return burst;
}

// Granite on granite: a dry click, the stone's two ringing notes and a thump underneath.
function playStoneHit(force) {
  if (!sound.context || sound.muted) return;
  const loudness = Math.min(0.4, 0.06 + force * 0.016);
  playNoise(3200, 0.8, loudness, 0.001, 0.03);
  playTone(410, 0.13, loudness, 'triangle');
  playTone(1130, 0.07, loudness * 0.6, 'sine');
  playTone(92, 0.18, loudness, 'sine');
}

// One voice in the crowd: a rough note that slides from one pitch to another through an open mouth.
function playVoice(from, to, mouth, loudness, seconds, delay) {
  const { context } = sound;
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  oscillator.type = 'sawtooth';
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds * 0.7);
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = mouth;
  filter.Q.value = 1.8;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(loudness, start + seconds * 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0004, start + seconds);
  oscillator.connect(filter).connect(gain).connect(sound.master);
  oscillator.start(start);
  oscillator.stop(start + seconds);
}

// Too many roars at once turn to mush, as when the match runs fast.
function crowdMayShout() {
  if (!sound.context || sound.muted || sound.context.state !== 'running') return false;
  const now = sound.context.currentTime;
  if (now - sound.lastCheer < 0.35) return false;
  sound.lastCheer = now;
  return true;
}

// `power` runs from about 0.5 for a tidy shot to 1.3 for a steal, which also gets whistles and a horn.
function playCheer(power) {
  if (!crowdMayShout()) return;
  const wild = power > 1.2;
  const seconds = wild ? 5 : 1.2 + power * 1.8;
  const loud = (wild ? 0.62 : 0.3) * power;
  for (const [frequency, share] of [[620, 1], [1250, 0.75], [2400, 0.3]]) {
    const roar = playNoise(frequency, 1.1, loud * share, wild ? 0.35 : 0.2, seconds);
    roar.filter.frequency.linearRampToValueAtTime(frequency * 1.35, sound.context.currentTime + seconds * 0.35);
  }
  const voices = Math.round(wild ? 18 : 4 + power * 7);
  for (let i = 0; i < voices; i++) {
    const pitch = 190 + Math.random() * 330;
    playVoice(pitch, pitch * (1.2 + Math.random() * 0.4), 800 + Math.random() * 700, 0.035 * power, 0.6 + Math.random() * (wild ? 1.6 : 0.8), Math.random() * seconds * 0.45);
  }
  const claps = Math.round(wild ? 70 : 30 * power);
  for (let i = 0; i < claps; i++) playNoise(1300 + Math.random() * 1400, 1.5, 0.05 + Math.random() * 0.06, 0.002, 0.035, 0.15 + Math.random() * seconds * 0.8);
  if (!wild) return;
  for (let i = 0; i < 3; i++) playVoice(1900 + i * 240, 2700 + i * 160, 2500, 0.05, 0.5, 0.4 + i * 0.7);
  for (const note of [233, 294, 350]) playVoice(note, note, 700, 0.09, 1.3, 0.25);
}

function playGroan(power) {
  if (!crowdMayShout()) return;
  const seconds = 0.9 + power * 0.7;
  playNoise(380, 1.2, 0.2 * power, 0.2, seconds);
  for (let i = 0; i < 12; i++) {
    const pitch = 170 + Math.random() * 170;
    playVoice(pitch, pitch * 0.66, 380 + Math.random() * 160, 0.13 * power, seconds, Math.random() * 0.18);
  }
}

function playEndChime(points) {
  for (let i = 0; i <= Math.min(points, 5); i++) playTone([392, 494, 587, 784, 988, 1175][i], 0.5, 0.12, 'triangle', i * 0.12);
}

function toggleMute() {
  sound.muted = !sound.muted;
  if (sound.context) sound.master.gain.setTargetAtTime(sound.muted ? 0 : MASTER_LOUDNESS, sound.context.currentTime, 0.02);
}
