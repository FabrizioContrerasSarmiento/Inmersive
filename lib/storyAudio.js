// A single, gesture-activated synthesizer shared by the entire journey.
export function createStoryAudio() {
  let context;
  let enabled = false;
  let disposed = false;
  const active = new Set();
  async function enable(value) {
    enabled = value;
    if (!value) {
      for (const node of active) {
        if (node.stop) { try { node.stop(); } catch { /* Ended source. */ } }
        node.disconnect();
      }
      active.clear();
      return true;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext || disposed) { enabled = false; return false; }
    try { context ??= new AudioContext(); await context.resume(); return !disposed; }
    catch { enabled = false; return false; }
  }
  async function play(kind = "page") {
    if (!enabled || disposed || !await enable(true) || !enabled || disposed) return;
    const now = context.currentTime;
    const notes = { page: [260], seal: [196, 392], success: [392, 523.25, 659.25], error: [174, 164], magic: [293.66, 440, 587.33] }[kind] || [392];
    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = now + index * 0.075;
      oscillator.type = kind === "seal" ? "triangle" : "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.022, start + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
      oscillator.connect(gain).connect(context.destination);
      active.add(oscillator); active.add(gain);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); active.delete(oscillator); active.delete(gain); };
      oscillator.start(start); oscillator.stop(start + 0.5);
    });
    if (kind === "page") {
      const buffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.2), context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const source = context.createBufferSource(); const gain = context.createGain();
      source.buffer = buffer; gain.gain.value = 0.018;
      source.connect(gain).connect(context.destination); active.add(source); active.add(gain);
      source.onended = () => { source.disconnect(); gain.disconnect(); active.delete(source); active.delete(gain); };
      source.start();
    }
  }
  return { enable, play, dispose() { disposed = true; void enable(false); if (context && context.state !== "closed") void context.close().catch(() => {}); } };
}
