// Size budgets from the proposal (F6): GLB models ≤ 2 MB, whole build ≤ 5 MB.

export const DEFAULT_LIMITS = { glbBytes: 2_000_000, totalBytes: 5_000_000 };

export const toMB = (bytes) => `${(bytes / 1_000_000).toFixed(1)} MB`;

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
  if (totalBytes > limits.totalBytes) {
    errors.push(`Total ${toMB(totalBytes)} exceeds ${toMB(limits.totalBytes)}`);
  }
  return { ok: errors.length === 0, errors };
}
