// All sound is synthesised with WebAudio — no audio files, nothing fetched.
// A tiny plucked melody loops under play; one-shot effects cover jumps, pickups,
// hits, knives, the oven and the win/lose stings. Created lazily on the first
// user gesture, so autoplay rules never block it.

const MELODY = [
  // [midi note, beats] — a cheerful farmyard pluck, C major pentatonic.
  [72, 1], [76, 1], [79, 1], [76, 1], [74, 1], [72, 2],
  [67, 1], [69, 1], [72, 1], [74, 1], [76, 2], [79, 2],
  [81, 1], [79, 1], [76, 1], [74, 1], [72, 1], [74, 2],
  [76, 1], [74, 1], [72, 1], [69, 1], [67, 2], [0, 2],
];
const BEAT_SECONDS = 0.21;

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let melodyIndex = 0;
  let nextNoteTime = 0;
  let musicTimer = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, when = 0, slideTo = 0) {
    if (!context || muted) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  function noise(seconds, volume, lowpass) {
    if (!context || muted) return;
    const start = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  function scheduleMelody() {
    if (!context || muted) return;
    while (nextNoteTime < context.currentTime + 0.4) {
      const [midi, beats] = MELODY[melodyIndex];
      if (midi > 0) {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = 'triangle';
        osc.frequency.value = midiToFreq(midi);
        const start = nextNoteTime;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.9, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + BEAT_SECONDS * beats * 0.95);
        osc.connect(gain);
        gain.connect(musicGain);
        osc.start(start);
        osc.stop(start + BEAT_SECONDS * beats);
      }
      nextNoteTime += BEAT_SECONDS * beats;
      melodyIndex = (melodyIndex + 1) % MELODY.length;
    }
  }

  return {
    /** Call from any user gesture; also starts the music loop. */
    unlock() {
      if (!ensure()) return;
      if (context.state === 'suspended') context.resume().catch(() => {});
      if (musicTimer === null) {
        nextNoteTime = context.currentTime + 0.1;
        musicTimer = window.setInterval(scheduleMelody, 120);
      }
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    gobble() {
      if (!ensure()) return;
      // Three quick descending wobbles: gob-bob-bob.
      tone(520, 0.09, 'sawtooth', 0.25, 0, 300);
      tone(460, 0.09, 'sawtooth', 0.25, 0.1, 280);
      tone(400, 0.12, 'sawtooth', 0.25, 0.2, 240);
    },
    jump() {
      tone(280, 0.16, 'sine', 0.3, 0, 620);
    },
    dash() {
      noise(0.18, 0.25, 2400);
      tone(180, 0.14, 'sine', 0.2, 0, 420);
    },
    pickup() {
      tone(880, 0.09, 'triangle', 0.3);
      tone(1318, 0.14, 'triangle', 0.3, 0.07);
    },
    feather() {
      tone(1046, 0.1, 'triangle', 0.3);
      tone(1318, 0.1, 'triangle', 0.3, 0.08);
      tone(1760, 0.18, 'triangle', 0.3, 0.16);
    },
    hit() {
      tone(160, 0.25, 'square', 0.35, 0, 70);
      noise(0.2, 0.3, 900);
    },
    knife() {
      noise(0.22, 0.18, 5200);
    },
    oven() {
      noise(0.35, 0.22, 1400);
    },
    spotted() {
      tone(220, 0.12, 'square', 0.25, 0, 330);
      tone(330, 0.12, 'square', 0.25, 0.12, 220);
    },
    win() {
      const notes = [72, 76, 79, 84, 79, 84];
      notes.forEach((midi, i) => tone(midiToFreq(midi), 0.22, 'triangle', 0.32, i * 0.13));
    },
    lose() {
      const notes = [64, 60, 57, 52];
      notes.forEach((midi, i) => tone(midiToFreq(midi), 0.3, 'sawtooth', 0.22, i * 0.16));
    },
  };
}
