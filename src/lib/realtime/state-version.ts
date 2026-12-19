/**
 * Accept a Realtime state row only when its version cannot move the client
 * backwards. A missing next row is allowed so an explicit deletion can clear
 * the current snapshot; malformed next versions fail closed.
 */
export function shouldAcceptStateVersion(
  currentVersion: unknown,
  nextVersion: unknown,
): boolean {
  if (nextVersion === null || nextVersion === undefined) return true;
  const next = Number(nextVersion);
  if (!Number.isFinite(next)) return false;
  if (currentVersion === null || currentVersion === undefined) return true;
  const current = Number(currentVersion);
  return !Number.isFinite(current) || next >= current;
}
