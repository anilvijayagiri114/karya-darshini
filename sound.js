const storageKey = "anil-touch-sounds-v2";
const profiles = {
  tap: { frequency: 660, level: 1, duration: 0.034 },
  scroll: { frequency: 470, level: 0.82, duration: 0.06 },
  navigation: { frequency: 720, level: 0.9, duration: 0.038 },
  control: { frequency: 590, level: 0.82, duration: 0.034 },
  toggle: { frequency: 540, level: 0.86, duration: 0.04 },
  card: { frequency: 630, level: 0.9, duration: 0.038 },
  game: { frequency: 610, level: 0.84, duration: 0.035 },
  success: { frequency: 790, level: 0.82, duration: 0.05 },
  miss: { frequency: 420, level: 0.78, duration: 0.044 },
  sequence: { frequency: 360, level: 0.76, duration: 0.07 },
};

let enabled = localStorage.getItem(storageKey) !== "off";
let context;
let masterGain;
let noiseBuffer;
let resumePromise;
let resumeContext;
let resumeAttempt = 0;
let pendingSounds = [];

function reportAudioFailure(error) {
  console.warn("Portfolio interface audio could not start.", error);
  window.dispatchEvent(new CustomEvent("portfolio:sound-error"));
}

function getContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (context && context.state !== "closed") return context;

  try {
    const audioContext = new AudioContextClass();
    const gain = audioContext.createGain();
    gain.gain.value = 0.95;
    gain.connect(audioContext.destination);

    const buffer = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * 0.02), audioContext.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) {
      samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length);
    }
    context = audioContext;
    masterGain = gain;
    noiseBuffer = buffer;
    audioContext.addEventListener("statechange", () => {
      if (audioContext.state === "running") flushPendingSounds(audioContext);
    });
    return audioContext;
  } catch (error) {
    reportAudioFailure(error);
    return null;
  }
}

function flushPendingSounds(audioContext) {
  if (context !== audioContext || audioContext.state !== "running" || !enabled || pendingSounds.length === 0) return;
  const sounds = pendingSounds;
  pendingSounds = [];
  sounds.forEach(({ profile, detail }) => {
    try {
      scheduleSound(audioContext, profile, detail);
    } catch (error) {
      reportAudioFailure(error);
    }
  });
}

function resumeAudio(audioContext, force = false) {
  if (audioContext.state === "running") {
    flushPendingSounds(audioContext);
    return;
  }
  if (!force && resumePromise && resumeContext === audioContext) return;

  const attempt = ++resumeAttempt;
  resumeContext = audioContext;
  try {
    resumePromise = audioContext.resume()
      .then(() => {
        if (resumeAttempt !== attempt) return;
        resumePromise = undefined;
        resumeContext = undefined;
        flushPendingSounds(audioContext);
      })
      .catch((error) => {
        if (resumeAttempt !== attempt) return;
        resumePromise = undefined;
        resumeContext = undefined;
        reportAudioFailure(error);
      });
  } catch (error) {
    if (resumeAttempt !== attempt) return;
    resumePromise = undefined;
    resumeContext = undefined;
    reportAudioFailure(error);
  }
}

function schedulePickup(audioContext, start, frequency, level) {
  const impact = audioContext.createBufferSource();
  const impactFilter = audioContext.createBiquadFilter();
  const impactGain = audioContext.createGain();
  impact.buffer = noiseBuffer;
  impactFilter.type = "highpass";
  impactFilter.frequency.value = 1400;
  impactFilter.Q.value = 0.8;
  impactGain.gain.setValueAtTime(0.0001, start);
  impactGain.gain.exponentialRampToValueAtTime(0.055 * level, start + 0.0015);
  impactGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.016);
  impact.connect(impactFilter);
  impactFilter.connect(impactGain);
  impactGain.connect(masterGain);
  impact.start(start);
  impact.stop(start + 0.018);

  [1, 4 / 3, 5 / 3].forEach((ratio, index) => {
    const noteStart = start + index * 0.028;
    const note = audioContext.createOscillator();
    const filter = audioContext.createBiquadFilter();
    const noteGain = audioContext.createGain();
    note.type = "sine";
    note.frequency.setValueAtTime(frequency * ratio, noteStart);
    filter.type = "lowpass";
    filter.frequency.value = 2400;
    filter.Q.value = 0.7;
    noteGain.gain.setValueAtTime(0.0001, noteStart);
    noteGain.gain.exponentialRampToValueAtTime(0.16 * level, noteStart + 0.003);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.038);
    note.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(masterGain);
    note.start(noteStart);
    note.stop(noteStart + 0.04);
  });
}

function scheduleSound(audioContext, profile, detail) {
  const now = audioContext.currentTime;
  const frequency = profile.frequency + Math.min(Math.max(detail, 0), 3) * 32;

  if (profile === profiles.tap) {
    schedulePickup(audioContext, now, frequency, profile.level);
    return;
  }

  if (profile === profiles.scroll) {
    const tone = audioContext.createOscillator();
    const toneGain = audioContext.createGain();
    tone.type = "sine";
    tone.frequency.setValueAtTime(frequency, now);
    tone.frequency.exponentialRampToValueAtTime(frequency * 0.82, now + profile.duration);
    toneGain.gain.setValueAtTime(0.0001, now);
    toneGain.gain.exponentialRampToValueAtTime(0.12 * profile.level, now + 0.004);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, now + profile.duration);
    tone.connect(toneGain);
    toneGain.connect(masterGain);
    tone.start(now);
    tone.stop(now + profile.duration + 0.004);
    return;
  }

  const click = audioContext.createBufferSource();
  const clickFilter = audioContext.createBiquadFilter();
  const clickGain = audioContext.createGain();
  click.buffer = noiseBuffer;
  clickFilter.type = "highpass";
  clickFilter.frequency.value = 1700;
  clickFilter.Q.value = 0.7;
  clickGain.gain.setValueAtTime(0.0001, now);
  clickGain.gain.exponentialRampToValueAtTime(0.07 * profile.level, now + 0.0015);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.019);
  click.connect(clickFilter);
  clickFilter.connect(clickGain);
  clickGain.connect(masterGain);
  click.start(now);
  click.stop(now + 0.021);

  const tone = audioContext.createOscillator();
  const toneGain = audioContext.createGain();
  tone.type = "sine";
  tone.frequency.setValueAtTime(frequency, now);
  tone.frequency.exponentialRampToValueAtTime(frequency * 0.78, now + profile.duration);
  toneGain.gain.setValueAtTime(0.0001, now);
  toneGain.gain.exponentialRampToValueAtTime(0.035 * profile.level, now + 0.004);
  toneGain.gain.exponentialRampToValueAtTime(0.0001, now + profile.duration);
  tone.connect(toneGain);
  toneGain.connect(masterGain);
  tone.start(now);
  tone.stop(now + profile.duration + 0.004);

  if (profile === profiles.success) {
    const accent = audioContext.createOscillator();
    const accentGain = audioContext.createGain();
    const accentStart = now + 0.032;
    const accentEnd = accentStart + 0.045;
    accent.type = "sine";
    accent.frequency.setValueAtTime(frequency * 1.25, accentStart);
    accent.frequency.exponentialRampToValueAtTime(frequency * 1.12, accentEnd);
    accentGain.gain.setValueAtTime(0.0001, accentStart);
    accentGain.gain.exponentialRampToValueAtTime(0.009 * profile.level, accentStart + 0.004);
    accentGain.gain.exponentialRampToValueAtTime(0.0001, accentEnd);
    accent.connect(accentGain);
    accentGain.connect(masterGain);
    accent.start(accentStart);
    accent.stop(accentEnd + 0.004);
  }
}

function play(kind = "tap", detail = 0) {
  if (!enabled) return;
  const audioContext = getContext();
  if (!audioContext) return;
  const profile = profiles[kind] || profiles.tap;

  if (audioContext.state !== "running") {
    pendingSounds.push({ profile, detail });
    resumeAudio(audioContext);
    return;
  }

  flushPendingSounds(audioContext);
  try {
    scheduleSound(audioContext, profile, detail);
  } catch (error) {
    reportAudioFailure(error);
  }
}

function unlock() {
  if (!enabled) return;
  const audioContext = getContext();
  if (audioContext) resumeAudio(audioContext, true);
}

export const soundEffects = Object.freeze({
  get enabled() {
    return enabled;
  },
  get supported() {
    return Boolean(window.AudioContext || window.webkitAudioContext);
  },
  setEnabled(value) {
    enabled = Boolean(value) && Boolean(window.AudioContext || window.webkitAudioContext);
    if (!enabled) pendingSounds = [];
    localStorage.setItem(storageKey, enabled ? "on" : "off");
  },
  unlock,
  play,
});
