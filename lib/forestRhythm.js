import { seededRandom } from './fireflyPuzzle.js';

export const RHYTHM_KEYS = ['A', 'S', 'D', 'F'];
export const APPROACH_MS = 2400;
export const rhythmWindows = [210, 190, 180];
export function createRhythmChart(seed, stage) {
  const random = seededRandom(seed + stage * 491);
  const beat = 60000 / [78, 96, 108][stage];
  let at = 3600, previous = -1;
  const notes = Array.from({ length: [16, 22, 26][stage] }, (_, id) => {
    let lane = Math.floor(random() * 4);
    if (lane === previous) lane = (lane + 1) % 4;
    previous = lane;
    const duration = stage === 2 && id % 4 === 2 ? beat * 2 : 0;
    const note = { id, lane, at, duration };
    at += duration + beat * (stage === 0 ? 2 : id % 3 === 1 ? 1 : 2);
    return note;
  });
  return { notes, beat, window: rhythmWindows[stage], end: at };
}

// All judgement uses elapsed milliseconds. RAF only presents this clock;
// input timestamps and long/short frames are judged by the same rules.
export class ForestRhythm {
  constructor(chart) {
    this.chart = chart;
    this.states = chart.notes.map(() => 'pending');
    this.pressed = new Set();
    this.hits = 0; this.misses = 0; this.finished = false; this.failed = false;
  }
  miss(note, events) {
    if (note) this.states[note.id] = 'miss';
    this.misses++;
    events.push({ type: 'miss', note });
    if (this.misses >= 3) { this.failed = true; events.push({ type: 'failed' }); }
  }
  hit(note, events) {
    this.states[note.id] = 'hit'; this.hits++;
    events.push({ type: 'hit', note });
  }
  tick(time) {
    const events = [];
    if (this.failed || this.finished) return events;
    for (const note of this.chart.notes) {
      const status = this.states[note.id];
      if (status === 'pending' && time > note.at + this.chart.window) this.miss(note, events);
      else if (status === 'holding' && time >= note.at + note.duration) {
        if (this.pressed.has(note.lane)) this.hit(note, events);
        else this.miss(note, events);
      }
      if (this.failed) return events;
    }
    if (this.states.every(s => s === 'hit' || s === 'miss')) {
      this.finished = true; events.push({ type: 'complete' });
    }
    return events;
  }
  down(lane, time) {
    const events = this.tick(time);
    if (this.failed || this.finished || this.pressed.has(lane)) return events;
    this.pressed.add(lane);
    // The visual count-in never spends an opportunity.
    if (time < this.chart.notes[0].at - APPROACH_MS) return events;
    const note = this.chart.notes.find(n => n.lane === lane && this.states[n.id] === 'pending' && Math.abs(time - n.at) <= this.chart.window);
    if (!note) this.miss(null, events);
    else if (note.duration) { this.states[note.id] = 'holding'; events.push({ type: 'hold', note }); }
    else this.hit(note, events);
    return events;
  }
  up(lane, time) {
    const events = this.tick(time);
    this.pressed.delete(lane);
    if (this.failed || this.finished) return events;
    const note = this.chart.notes.find(n => n.lane === lane && this.states[n.id] === 'holding');
    if (note) {
      if (time >= note.at + note.duration - this.chart.window) this.hit(note, events);
      else this.miss(note, events);
    }
    return events;
  }
  suspend(time) {
    // Interrupted holds are replayed, without losing a candle or prior hits.
    let resume = time;
    for (const note of this.chart.notes) if (this.states[note.id] === 'holding') {
      this.states[note.id] = 'pending'; resume = Math.min(resume, note.at - 1100);
    }
    this.pressed.clear();
    return resume;
  }
}
