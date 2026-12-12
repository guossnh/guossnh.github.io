"use strict";

const feedback = (() => {
  const soundButton = document.getElementById("sound");
  const vibrationButton = document.getElementById("vibration");
  const canVibrate = typeof navigator.vibrate === "function";
  const Audio = window.AudioContext || window.webkitAudioContext;
  let context, output, noise;
  let sound = !!Audio,
    vibration = canVibrate;
  let nextTrack = 0,
    nextBlast = 0,
    nextBuzz = 0;
  try {
    sound = sound && localStorage.getItem("tank-sound") !== "off";
    vibration = vibration && localStorage.getItem("tank-vibration") !== "off";
  } catch {}

  function display(button, label, enabled) {
    button.textContent = label + (enabled ? " 开" : " 关");
    button.setAttribute("aria-pressed", String(enabled));
  }
  function remember(key, enabled) {
    try {
      localStorage.setItem(key, enabled ? "on" : "off");
    } catch {}
  }
  soundButton.hidden = !Audio;
  vibrationButton.hidden = !canVibrate;
  display(soundButton, "声音", sound);
  display(vibrationButton, "震动", vibration);

  // Initialize inside a user gesture so mobile browsers can start playback.
  function unlock() {
    if (!sound) return;
    try {
      if (!context) {
        context = new Audio();
        output = context.createGain();
        output.connect(context.destination);
        noise = context.createBuffer(
          1,
          Math.ceil(context.sampleRate * 0.4),
          context.sampleRate,
        );
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++)
          samples[i] = Math.random() * 2 - 1;
      }
      if (context.state !== "running") context.resume().catch(() => {});
    } catch {
      sound = false;
      soundButton.hidden = true;
    }
  }

  function buzz(pattern, lockout) {
    if (!vibration || document.hidden || performance.now() < nextBuzz) return;
    nextBuzz = performance.now() + lockout;
    try {
      navigator.vibrate(pattern);
    } catch {}
  }
  function stop() {
    if (vibration) {
      try {
        navigator.vibrate(0);
      } catch {}
    }
    nextBuzz = 0;
    silence();
  }
  function silence() {
    if (output) {
      output.disconnect();
      output = context.createGain();
      output.connect(context.destination);
    }
  }

  function voice(type, start, end, duration, volume, delay = 0) {
    const time = context.currentTime + delay;
    const gain = context.createGain();
    const source =
      type === "noise"
        ? context.createBufferSource()
        : context.createOscillator();
    if (type === "noise") {
      source.buffer = noise;
      const filter = context.createBiquadFilter();
      filter.frequency.setValueAtTime(start, time);
      filter.frequency.exponentialRampToValueAtTime(end, time + duration);
      source.connect(filter).connect(gain);
    } else {
      source.type = type;
      source.frequency.setValueAtTime(start, time);
      source.frequency.exponentialRampToValueAtTime(end, time + duration);
      source.connect(gain);
    }
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    gain.connect(output);
    source.start(time);
    source.stop(time + duration);
  }
  const tunes = {
    start: [330, 494, 659],
    pickup: [659, 988, 1318],
    clear: [523, 659, 784, 1047],
    won: [523, 659, 784, 1047, 784, 1047, 1568],
    lost: [392, 330, 247, 165],
  };
  function play(event) {
    if (event === "fire") buzz(12, 90);
    if (event === "pickup") buzz([15, 35, 15], 100);
    if (event === "damage" || event === "lost") {
      nextBuzz = 0;
      buzz([55, 35, 85], 220);
    }
    if (!sound || !context || document.hidden) return;
    if (tunes[event]) {
      const beat = event === "lost" ? 0.16 : 0.085;
      tunes[event].forEach((note, i) =>
        voice("square", note, note, beat * 1.9, 0.085, i * beat),
      );
      return;
    }
    switch (event) {
      case "move":
        if (context.currentTime < nextTrack) return;
        nextTrack = context.currentTime + 0.12;
        voice("triangle", 160, 85, 0.14, 0.085);
        voice("noise", 1050, 450, 0.055, 0.065);
        break;
      case "fire":
        voice("square", 610, 105, 0.13, 0.105);
        voice("noise", 5000, 650, 0.11, 0.22);
        break;
      case "brick":
        voice("noise", 3300, 480, 0.095, 0.25);
        break;
      case "metal":
        voice("triangle", 1500, 860, 0.15, 0.16);
        voice("square", 940, 720, 0.07, 0.046);
        break;
      case "explosion":
      case "damage":
        if (event === "explosion" && context.currentTime < nextBlast) return;
        nextBlast = context.currentTime + 0.055;
        voice("noise", 3800, 180, 0.38, 0.48);
        voice("sawtooth", 230, 48, 0.32, 0.17);
        break;
    }
  }
  soundButton.onclick = () => {
    sound = !sound;
    if (sound) {
      unlock();
      play("start");
    } else silence();
    display(soundButton, "声音", sound);
    remember("tank-sound", sound);
  };
  vibrationButton.onclick = () => {
    vibration = !vibration;
    nextBuzz = 0;
    if (vibration) buzz(35, 50);
    else {
      try {
        navigator.vibrate(0);
      } catch {}
    }
    display(vibrationButton, "震动", vibration);
    remember("tank-vibration", vibration);
  };
  return { unlock, play, stop };
})();
