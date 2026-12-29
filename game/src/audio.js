// Every sound is made here from oscillators and noise; there are no sound files.

const sound = { context: null, muted: false, rumble: null, brush: null };

function wakeSound() {
  if (sound.context) {
    if (sound.context.state === 'suspended') sound.context.resume();
    return;
  }
  const Context = window.AudioContext;
  if (!Context) return;
  sound.context = new Context();
  sound.rumble = startNoiseLoop(170, 0.7);
  sound.brush = startNoiseLoop(2600, 0.9);
}

function startNoiseLoop(frequency, quality) {
  const context = sound.context;
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = quality;
  const gain = context.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(context.destination);
  source.start();
  return { gain, filter };
}

// The stone's rumble follows its speed and sings higher inside a groove.
function updateSlideSound(speed, riding, sweeping) {
  if (!sound.context) return;
  const now = sound.context.currentTime;
  const loud = sound.muted ? 0 : Math.min(0.22, speed * 0.008);
  sound.rumble.gain.gain.setTargetAtTime(loud, now, 0.05);
  sound.rumble.filter.frequency.setTargetAtTime(riding ? 330 : 170, now, 0.08);
  const scrub = sweeping && !sound.muted ? 0.05 + 0.04 * Math.sin(now * 38) : 0;
  sound.brush.gain.gain.setTargetAtTime(scrub, now, 0.015);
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
  oscillator.connect(gain).connect(sound.context.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds);
}

function playStoneHit(force) {
  const loudness = Math.min(0.35, 0.05 + force * 0.014);
  playTone(410, 0.12, loudness, 'triangle');
  playTone(1130, 0.06, loudness * 0.6, 'sine');
  playTone(95, 0.16, loudness, 'sine');
}

function playEndChime(points) {
  for (let i = 0; i <= Math.min(points, 5); i++) playTone([392, 494, 587, 784, 988, 1175][i], 0.5, 0.12, 'triangle', i * 0.12);
}

function toggleMute() {
  sound.muted = !sound.muted;
}
