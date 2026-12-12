/** Sinal de voz extraído diretamente do WAV. Não equivale a fonemas/visemas. */
export function mouthOpenAt(seconds, timeline) {
  if (!timeline || !Array.isArray(timeline.active)) return false;
  if (!Number.isFinite(seconds) || seconds < 0) return false;
  const interval = Number(timeline.interval_ms);
  if (!Number.isFinite(interval) || interval < 20 || interval > 100) return false;
  const index = Math.floor(seconds * 1000 / interval);
  return index >= 0 && index < timeline.active.length && timeline.active[index] === 1;
}
