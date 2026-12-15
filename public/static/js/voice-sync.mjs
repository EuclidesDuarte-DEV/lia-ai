/** LIA V1.4.1: chunking antecipado e texto acompassa o audio real.
 * Nao mede fonemas; o movimento da boca continua ligado ao WAV via speech_activity.
 */
export function nextSpeechBoundary(full, offset, force = false) {
  const pending = full.slice(offset);
  if (!pending.trim()) return force ? full.length : null;
  const first = offset === 0;
  const minLength = first ? 14 : 25;
  const maxLen = first ? 48 : 112;
  const punct = /(?:[,:;.!?…]+["'”’)]*)(?=\s|$)/g;
  let m;
  while ((m = punct.exec(pending)) !== null) {
    const end = m.index + m[0].length;
    if (end >= minLength && end <= maxLen) return offset + end;
  }
  // Primeira fala curta para evitar esperar por um ponto final.
  if (pending.length >= maxLen) {
    const split = pending.slice(0, maxLen + 1).lastIndexOf(' ');
    if (split >= (first ? 24 : 55)) return offset + split;
    if (pending.length >= maxLen + 18) return offset + maxLen;
  }
  return force ? full.length : null;
}

export function spokenTextIndex(full, span, progress) {
  if (!span || !Number.isFinite(span.start) || !Number.isFinite(span.end)) return 0;
  const start = Math.max(0, Math.min(full.length, span.start));
  const end = Math.max(start, Math.min(full.length, span.end));
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  if (p >= 1) return end;
  const pos = start + Math.max(1, Math.floor((end - start) * p));
  const firstEnd = full.indexOf(' ', start);
  const minimum = firstEnd >= start && firstEnd < end ? firstEnd + 1 : Math.min(end, start + 5);
  if (p < 0.03) return minimum;
  const boundary = full.lastIndexOf(' ', Math.max(start, pos));
  if (boundary >= start && boundary + 1 <= end) return Math.max(minimum, boundary + 1);
  return Math.max(minimum, Math.min(end, pos));
}
