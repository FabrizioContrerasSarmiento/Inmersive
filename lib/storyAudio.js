// One gesture-unlocked Web Audio instrument for the whole manuscript. No media files.
export function createStoryAudio() {
  let context;
  let enabled = false;
  let disposed = false;
  let visible = true;
  let suspended = false;
  let scene = "portada";
  let ambient = null;
  let generation = 0;
  const active = new Set();

  function track(source, nodes = []) {
    active.add(source);
    nodes.forEach((node) => active.add(node));
    source.onended = () => {
      source.disconnect();
      nodes.forEach((node) => node.disconnect());
      active.delete(source);
      nodes.forEach((node) => active.delete(node));
    };
  }
  function stopAmbient() {
    if (!ambient) return;
    for (const source of ambient.sources) {
      try { source.stop(); } catch { /* Already stopped. */ }
      source.disconnect();
    }
    ambient.nodes.forEach((node) => node.disconnect());
    ambient = null;
  }
  function stopAll() {
    stopAmbient();
    for (const node of active) {
      if (node.stop) { try { node.stop(); } catch { /* Already stopped. */ } }
      node.disconnect();
    }
    active.clear();
  }
  function noiseBuffer(seconds = 1) {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
  function tone(frequency, options = {}) {
    const { delay = 0, duration = .3, volume = .012, type = "sine", end = frequency } = options;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, end), start + duration);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002, volume), start + Math.min(.045, duration / 3));
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain).connect(context.destination);
    track(oscillator, [gain]);
    oscillator.start(start);
    oscillator.stop(start + duration + .01);
  }
  function brush(options = {}) {
    const { delay = 0, duration = .22, volume = .015, frequency = 900 } = options;
    const start = context.currentTime + delay;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = noiseBuffer(duration + .04);
    filter.type = "lowpass";
    filter.frequency.value = frequency;
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    source.connect(filter).connect(gain).connect(context.destination);
    track(source, [filter, gain]);
    source.start(start);
    source.stop(start + duration + .01);
  }
  function startAmbient() {
    stopAmbient();
    if (!enabled || !visible || suspended || !context || context.state !== "running" || !["pantano", "duloc", "castillo"].includes(scene)) return;
    const settings = {
      pantano: { notes: [74, 110], type: "sine", filter: 280, noise: .008, level: .008, pulse: .17 },
      duloc: { notes: [98, 147], type: "triangle", filter: 460, noise: .003, level: .0045, pulse: .42 },
      castillo: { notes: [62, 93], type: "sine", filter: 720, noise: .006, level: .008, pulse: .12 },
    }[scene];
    const sources = [];
    const nodes = [];
    const bed = context.createGain();
    bed.gain.setValueAtTime(.0001, context.currentTime);
    bed.gain.exponentialRampToValueAtTime(1, context.currentTime + .8);
    bed.connect(context.destination);
    nodes.push(bed);
    settings.notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = settings.type;
      oscillator.frequency.value = frequency;
      gain.gain.value = settings.level / (index + 1);
      oscillator.connect(gain).connect(bed);
      oscillator.start();
      sources.push(oscillator);
      nodes.push(gain);
    });
    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const noiseGain = context.createGain();
    noise.buffer = noiseBuffer(2);
    noise.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = settings.filter;
    noiseGain.gain.value = settings.noise;
    noise.connect(filter).connect(noiseGain).connect(bed);
    noise.start();
    sources.push(noise);
    nodes.push(filter, noiseGain);
    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    lfo.frequency.value = settings.pulse;
    lfoGain.gain.value = settings.level * .2;
    lfo.connect(lfoGain).connect(nodes[2].gain);
    lfo.start();
    sources.push(lfo);
    nodes.push(lfoGain);
    ambient = { sources, nodes };
  }
  async function enable(value) {
    const token = ++generation;
    if (!value || disposed) {
      enabled = false;
      stopAll();
      return !value;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    try {
      context ??= new AudioContext();
      await context.resume();
      if (token !== generation || disposed) return false;
      enabled = true;
      startAmbient();
      return true;
    } catch {
      enabled = false;
      return false;
    }
  }
  function setScene(value) {
    if (scene === value) return;
    scene = value;
    startAmbient();
  }
  function setVisible(value) {
    visible = value;
    if (!visible) stopAll();
    else if (enabled && context) void context.resume().then(startAmbient).catch(() => {});
  }
  function setSuspended(value) {
    suspended = value;
    if (suspended) stopAll();
    else startAmbient();
  }
  function play(kind = "page", detail = 0) {
    if (!enabled || disposed || !visible || suspended || !context || context.state !== "running") return;
    switch (kind) {
      case "forestBeat": tone(detail === 0 ? 147 : 98, { duration: .09, volume: .006, type: "triangle" }); break;
      case "forestNote": tone([293.66, 349.23, 392, 440][detail % 4], { duration: .4, volume: .015 }); tone([587.33, 698.46, 784, 880][detail % 4], { delay: .02, duration: .24, volume: .004 }); break;
      case "water": tone(320, { duration: .32, end: 105, volume: .012 }); brush({ duration: .38, frequency: 460, volume: .008 }); break;
      case "mechanism": tone(185, { duration: .42, end: 230, type: "triangle", volume: .012 }); brush({ duration: .15, frequency: 780, volume: .008 }); break;
      case "door": tone(95, { duration: .62, end: 72, type: "triangle", volume: .013 }); brush({ duration: .45, frequency: 260, volume: .009 }); break;
      case "paper": case "page": brush({ duration: .22, volume: .017, frequency: 1200 }); break;
      case "cover": tone(112, { duration: .27, end: 67, volume: .02, type: "triangle" }); break;
      case "seal": tone(196, { duration: .25, end: 330, volume: .013, type: "triangle" }); break;
      case "bookOpen":
        tone(112, { duration: .34, end: 76, volume: .019, type: "triangle" });
        brush({ delay: .15, duration: .42, volume: .018, frequency: 1400 });
        tone(392, { delay: .38, duration: .48, end: 523, volume: .01 });
        break;
      case "onionLayer":
        brush({ duration: .24, frequency: 570 + detail * 90, volume: .013 });
        tone(196 * 2 ** (detail / 14), { delay: .09, duration: .4, end: 245 * 2 ** (detail / 14), volume: .011 });
        break;
      case "symbolCorrect":
        tone([220, 277, 330][Math.min(detail, 2)] || 220, { duration: .29, end: 1.26 * ([220, 277, 330][Math.min(detail, 2)] || 220), type: "triangle", volume: .016 });
        break;
      case "symbolWrong": case "error":
        tone(208, { duration: .22, end: 128, type: "triangle", volume: .018 });
        brush({ duration: .13, frequency: 330, volume: .012 });
        break;
      case "mirrorStep":
        tone(170 * 2 ** ((detail + 5) / 24), { duration: .35, end: 190 * 2 ** ((detail + 5) / 24), volume: .012 });
        break;
      case "mirrorResolve":
        [293.66, 392, 587.33].forEach((note, index) => tone(note, { delay: index * .11, duration: .85, volume: .015 }));
        brush({ delay: .18, duration: .65, frequency: 1700, volume: .013 });
        break;
      case "travelPantano": brush({ duration: .46, frequency: 350, volume: .017 }); tone(147, { duration: .45, end: 98, volume: .012 }); break;
      case "travelDuloc": tone(196, { duration: .24, type: "triangle", volume: .014 }); tone(294, { delay: .12, duration: .28, type: "triangle", volume: .01 }); break;
      case "travelCastillo": tone(110, { duration: .54, end: 73, volume: .017 }); brush({ delay: .12, duration: .3, frequency: 900, volume: .008 }); break;
      case "travelBook": brush({ duration: .4, frequency: 1100, volume: .018 }); tone(260, { delay: .17, duration: .35, volume: .009 }); break;
      case "reward": case "success":
        [392, 523.25, 659.25].forEach((note, index) => tone(note, { delay: index * .08, duration: .52, volume: .012 }));
        break;
      case "magic":
        [293.66, 440, 587.33].forEach((note, index) => tone(note, { delay: index * .09, duration: .45, volume: .009 }));
        break;
      default: tone(392, { volume: .009 });
    }
  }
  function dispose() {
    disposed = true;
    void enable(false);
    if (context && context.state !== "closed") void context.close().catch(() => {});
  }
  return { enable, play, setScene, setVisible, setSuspended, dispose };
}
