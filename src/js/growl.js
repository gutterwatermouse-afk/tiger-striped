// files/js/growl.js
/* The brand sting when the app opens: once on a first visit, and again after the app
   has been left for an hour or more. It is the short cinematic sound a film uses when
   a company logo lands on screen \u2014 a low hit, a rising sweep and a clean shimmer.
   Browsers do not allow sound before the visitor has touched the page, so when it is
   blocked it waits for that first touch. It is built from oscillators and noise, so
   nothing has to download. */
/* The sting plays when the app opens and then again every ten minutes while it
   stays open, so the room knows the app is live without reaching for it. */
var BRAND_SOUND_EVERY_MS = 6e5;

var growlStore = {
  read: () => {
    try {
      return Number(localStorage.getItem("tsf-last-open") || 0) || 0;
    } catch (err) {
      return 0;
    }
  },
  stamp: () => {
    try {
      localStorage.setItem("tsf-last-open", String(Date.now()));
    } catch (err) {}
  }
};
var growlCtx = null;
var growlPlayed = false;
var growlAudio = () => {
  if (growlCtx) return growlCtx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    growlCtx = new AC();
  } catch (err) {
    growlCtx = null;
  }
  return growlCtx;
};
/* A short film-style company ident: a deep hit, a low engine note, a rising
   electronic sweep and a clean shimmer as the logo settles. The compressor keeps
   every layer under the rim so it sounds expensive rather than loud. */
var startBrandSound = () => {
  const ac = growlAudio();
  if (!ac || ac.state !== "running") return false;
  const t0 = ac.currentTime + 0.03;
  const end = t0 + 4.9;
  const master = ac.createGain();
  master.gain.setValueAtTime(1e-4, t0);
  master.gain.exponentialRampToValueAtTime(0.23, t0 + 0.07);
  master.gain.setValueAtTime(0.23, t0 + 3.9);
  master.gain.exponentialRampToValueAtTime(1e-4, end);
  const compressor = ac.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-18, t0);
  compressor.knee.setValueAtTime(18, t0);
  compressor.ratio.setValueAtTime(6, t0);
  compressor.attack.setValueAtTime(3e-3, t0);
  compressor.release.setValueAtTime(0.25, t0);
  const bus = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
  if (bus.pan) {
    bus.pan.setValueAtTime(-0.12, t0);
    bus.pan.linearRampToValueAtTime(0.12, end);
  }
  bus.connect(master);
  master.connect(compressor);
  compressor.connect(ac.destination);
  const at = (node2) => node2.connect(bus);

  /* The hit: a low sine that drops under the logo and a filtered noise thump. */
  const hit = ac.createOscillator();
  hit.type = "sine";
  hit.frequency.setValueAtTime(74, t0);
  hit.frequency.exponentialRampToValueAtTime(38, t0 + 2.6);
  const hitGain = ac.createGain();
  hitGain.gain.setValueAtTime(1e-4, t0);
  hitGain.gain.exponentialRampToValueAtTime(0.5, t0 + 0.08);
  hitGain.gain.setValueAtTime(0.34, t0 + 0.5);
  hitGain.gain.exponentialRampToValueAtTime(1e-4, t0 + 4.3);
  hit.connect(hitGain);
  at(hitGain);

  /* The engine note: two detuned saws through a low filter, holding the room. */
  const droneFilter = ac.createBiquadFilter();
  droneFilter.type = "lowpass";
  droneFilter.frequency.setValueAtTime(320, t0);
  droneFilter.frequency.linearRampToValueAtTime(680, t0 + 3.4);
  droneFilter.Q.value = 1.4;
  const droneGain = ac.createGain();
  droneGain.gain.setValueAtTime(1e-4, t0);
  droneGain.gain.exponentialRampToValueAtTime(0.05, t0 + 0.24);
  droneGain.gain.setValueAtTime(0.055, t0 + 3.2);
  droneGain.gain.exponentialRampToValueAtTime(1e-4, end);
  droneFilter.connect(droneGain);
  at(droneGain);
  const drone = ac.createOscillator();
  drone.type = "sawtooth";
  drone.frequency.setValueAtTime(55, t0);
  drone.detune.setValueAtTime(-6, t0);
  const droneFifth = ac.createOscillator();
  droneFifth.type = "sawtooth";
  droneFifth.frequency.setValueAtTime(82.41, t0);
  droneFifth.detune.setValueAtTime(7, t0);
  drone.connect(droneFilter);
  droneFifth.connect(droneFilter);

  /* The riser: a narrow electronic sweep that pulls the eye to the logo. */
  const riser = ac.createOscillator();
  riser.type = "sawtooth";
  riser.frequency.setValueAtTime(160, t0 + 0.12);
  riser.frequency.exponentialRampToValueAtTime(720, t0 + 3.3);
  const riserFilter = ac.createBiquadFilter();
  riserFilter.type = "bandpass";
  riserFilter.frequency.setValueAtTime(520, t0);
  riserFilter.frequency.exponentialRampToValueAtTime(2400, t0 + 3.4);
  riserFilter.Q.value = 4;
  const riserGain = ac.createGain();
  riserGain.gain.setValueAtTime(1e-4, t0 + 0.12);
  riserGain.gain.exponentialRampToValueAtTime(0.028, t0 + 2.9);
  riserGain.gain.exponentialRampToValueAtTime(1e-4, t0 + 3.6);
  riser.connect(riserFilter);
  riserFilter.connect(riserGain);
  at(riserGain);

  /* The shimmer: a clean major lift as the mark lands, with a tiny sparkle. */
  const shimmerGain = ac.createGain();
  shimmerGain.gain.setValueAtTime(1e-4, t0 + 1.6);
  shimmerGain.gain.exponentialRampToValueAtTime(0.036, t0 + 2.6);
  shimmerGain.gain.exponentialRampToValueAtTime(1e-4, end);
  at(shimmerGain);
  [880, 1108.73, 1318.51].forEach((hz, i) => {
    const tone = ac.createOscillator();
    tone.type = "sine";
    tone.frequency.setValueAtTime(hz, t0);
    tone.detune.setValueAtTime(i === 0 ? -3 : i === 1 ? 3 : -4, t0);
    tone.connect(shimmerGain);
    tone.start(t0 + 1.6);
    tone.stop(end);
  });
  const sparkle = ac.createOscillator();
  sparkle.type = "triangle";
  sparkle.frequency.setValueAtTime(2637.02, t0);
  const sparkleGain = ac.createGain();
  sparkleGain.gain.setValueAtTime(1e-4, t0 + 2.4);
  sparkleGain.gain.exponentialRampToValueAtTime(0.018, t0 + 2.45);
  sparkleGain.gain.exponentialRampToValueAtTime(1e-4, t0 + 3.3);
  sparkle.connect(sparkleGain);
  at(sparkleGain);
  sparkle.start(t0 + 2.4);
  sparkle.stop(t0 + 3.3);

  /* A breath of noise at the hit and a sweep of air through the riser. */
  const frames = Math.ceil(ac.sampleRate * (end - t0 + 0.2));
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * 0.5;
  const noise = ac.createBufferSource();
  noise.buffer = buffer;
  const air = ac.createBiquadFilter();
  air.type = "bandpass";
  air.frequency.setValueAtTime(340, t0);
  air.frequency.exponentialRampToValueAtTime(2800, t0 + 1.6);
  air.Q.value = 1.1;
  const airGain = ac.createGain();
  airGain.gain.setValueAtTime(0.06, t0);
  airGain.gain.exponentialRampToValueAtTime(0.022, t0 + 1.4);
  airGain.gain.exponentialRampToValueAtTime(1e-4, t0 + 3.4);
  noise.connect(air);
  air.connect(airGain);
  at(airGain);

  [hit, drone, droneFifth].forEach((osc) => {
    osc.start(t0);
    osc.stop(end);
  });
  riser.start(t0 + 0.12);
  riser.stop(t0 + 3.6);
  noise.start(t0);
  noise.stop(t0 + 3.4);
  return true;
};
var growlMuted = () => {
  try {
    return localStorage.getItem("tsf-growl-muted") === "1";
  } catch (err) {
    return false;
  }
};
var growlNow = (then) => {
  if (growlMuted()) return;
  const ac = growlAudio();
  if (!ac) return;
  if (ac.state === "running") {
    if (!growlPlayed) growlPlayed = startBrandSound();
    if (then) then();
    return;
  }
  ac.resume().then(() => {
    if (!growlPlayed) growlPlayed = startBrandSound();
    if (then) then();
  }).catch(() => {});
};
var brandSoundOnLoad = () => {
  growlStore.stamp();
  window.addEventListener("pagehide", growlStore.stamp);
  setInterval(growlStore.stamp, 6e4);
  /* The sting plays as the app opens and then every ten minutes while it stays
     open. A hidden tab caught up by the timer plays when it comes back, not in
     the background where the sound would be wasted. */
  const ring = () => {
    if (document.visibilityState === "hidden") return;
    growlPlayed = false;
    growlNow();
  };
  const unlock = () => {
    window.removeEventListener("pointerdown", unlock, true);
    window.removeEventListener("keydown", unlock, true);
    window.removeEventListener("touchstart", unlock, true);
    growlPlayed = false;
    growlNow();
  };
  /* A blocked brand sound waits for the first touch, tap or key rather than never playing. */
  window.addEventListener("pointerdown", unlock, true);
  window.addEventListener("keydown", unlock, true);
  window.addEventListener("touchstart", unlock, true);
  growlPlayed = false;
  growlNow();
  setInterval(ring, BRAND_SOUND_EVERY_MS);
};
