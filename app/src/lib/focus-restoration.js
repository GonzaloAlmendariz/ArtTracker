export function resolveConnectedFocusTarget(...candidates) {
  return candidates.find((candidate) => (
    candidate?.isConnected && typeof candidate.focus === 'function'
  )) ?? null;
}
