// The five illuminated holds gain exactly three seconds in total. The lead-in
// and fade-out retain their original durations, so neither uses the extra time.
export function runePreviewTiming(count) {
  const lead = 500;
  const hold = 850 + 3000 / count;
  const fade = 350;
  return {
    lights: Array.from({ length: count }, (_, index) => lead + index * hold),
    fadeAt: lead + count * hold,
    finish: lead + count * hold + fade,
  };
}
