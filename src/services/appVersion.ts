import Constants from 'expo-constants';

export function getCurrentAppVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

export function isOutdated(currentVersion: string, minVersion: string): boolean {
  const parseVersion = (version: string): number[] | null => {
    const match = version.trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/);
    return match ? match.slice(1, 4).map(Number) : null;
  };

  const current = parseVersion(currentVersion);
  const minimum = parseVersion(minVersion);
  if (!current || !minimum) return false;

  for (let index = 0; index < 3; index += 1) {
    if (current[index] !== minimum[index]) return current[index] < minimum[index];
  }
  return false;
}