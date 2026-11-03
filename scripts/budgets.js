// Size budgets from the proposal (F5, F6): train GLBs ≤ 3 MB in total, each audio
// file ≤ 300 KB. The total covers the whole build, including the vendor fallback
// copies of A-Frame and MindAR (~3.2 MB) that are only loaded if the CDN fails.

export const DEFAULT_LIMITS = { glbBytes: 3_000_000, audioFileBytes: 300_000, totalBytes: 8_000_000 };

const AUDIO = /\.(mp3|m4a|aac|ogg|wav)$/i;

export const toMB = (bytes) => `${(bytes / 1_000_000).toFixed(1)} MB`;
export const toKB = (bytes) => `${Math.round(bytes / 1000)} KB`;

const sum = (files) => files.reduce((total, file) => total + file.bytes, 0);

export function measure(files) {
  return {
    glbBytes: sum(files.filter((file) => file.name.toLowerCase().endsWith('.glb'))),
    totalBytes: sum(files),
  };
}

export function checkBudgets(files, limits = DEFAULT_LIMITS) {
  const { glbBytes, totalBytes } = measure(files);

  const errors = [];
  if (glbBytes > limits.glbBytes) {
    errors.push(`GLB total ${toMB(glbBytes)} exceeds ${toMB(limits.glbBytes)}`);
  }
  for (const file of files) {
    if (AUDIO.test(file.name) && file.bytes > limits.audioFileBytes) {
      errors.push(`Audio ${file.name} ${toKB(file.bytes)} exceeds ${toKB(limits.audioFileBytes)}`);
    }
  }
  if (totalBytes > limits.totalBytes) {
    errors.push(`Total ${toMB(totalBytes)} exceeds ${toMB(limits.totalBytes)}`);
  }
  return { ok: errors.length === 0, errors };
}
