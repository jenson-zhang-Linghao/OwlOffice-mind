export function frameSpan(frame, childIds) {
  const targets = new Set(Array.isArray(frame?.targets) ? frame.targets : []);
  const start = childIds.findIndex(id => targets.has(id));
  return start < 0 ? null : [start, childIds.findLastIndex(id => targets.has(id))];
}
