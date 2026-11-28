import * as Linking from 'expo-linking';
import { API_BASE_URL } from '../config/env';
import { apiFetch } from './api';
import { getCurrentAppVersion, isOutdated } from './appVersion';

export const DEFAULT_APK_URL =
  'https://github.com/shivamj-0303/worketa-mobile-app/releases/latest/download/worketa.apk';
const GITHUB_RELEASE_URL = 'https://api.github.com/repos/shivamj-0303/worketa-mobile-app/releases/latest';
const APP_VERSION_URL = `${API_BASE_URL.replace(/\/api\/v1\/?$/, '')}/api/app-version`;

export interface RequiredUpdate {
  currentVersion: string;
  requiredVersion: string;
  apkUrl: string;
}

interface AppVersionInfo {
  minVersion?: string;
  latestVersion?: string;
  apkUrl?: string;
  forceUpdate?: boolean;
}

function parseUpdateInfo(value: unknown): AppVersionInfo | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Record<string, unknown>;
  const data = source.data && typeof source.data === 'object'
    ? source.data as Record<string, unknown>
    : source;
  return {
    minVersion: typeof data.minVersion === 'string' ? data.minVersion : undefined,
    latestVersion: typeof data.latestVersion === 'string' ? data.latestVersion : undefined,
    apkUrl: typeof data.apkUrl === 'string' ? data.apkUrl : undefined,
    forceUpdate: typeof data.forceUpdate === 'boolean' ? data.forceUpdate : undefined,
  };
}

function makeRequiredUpdate(requiredVersion: string, apkUrl?: string): RequiredUpdate {
  return {
    currentVersion: getCurrentAppVersion(),
    requiredVersion,
    apkUrl: apkUrl?.startsWith('https://') ? apkUrl : DEFAULT_APK_URL,
  };
}

async function checkBackendVersion(): Promise<RequiredUpdate | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await apiFetch(APP_VERSION_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (response.status === 426) {
      const info = parseUpdateInfo(await response.clone().json().catch(() => null));
      const requiredVersion = info?.minVersion ?? info?.latestVersion ?? 'the latest version';
      return makeRequiredUpdate(requiredVersion, info?.apkUrl ?? response.headers.get('X-App-Update-Url') ?? undefined);
    }
    if (!response.ok) throw new Error('Backend version check failed.');

    const info = parseUpdateInfo(await response.json());
    if (!info?.minVersion || info.forceUpdate !== true) return null;
    return isOutdated(getCurrentAppVersion(), info.minVersion)
      ? makeRequiredUpdate(info.minVersion, info.apkUrl)
      : null;
  } finally {
    clearTimeout(timeout);
  }
}

async function checkLatestGithubRelease(): Promise<RequiredUpdate | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(GITHUB_RELEASE_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!response.ok) throw new Error('GitHub release check failed.');

    const release = await response.json() as { tag_name?: unknown };
    if (typeof release.tag_name !== 'string' || !isOutdated(getCurrentAppVersion(), release.tag_name)) {
      return null;
    }
    return makeRequiredUpdate(release.tag_name);
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkForRequiredUpdate(): Promise<RequiredUpdate | null> {
  try {
    return await checkBackendVersion();
  } catch {
    return checkLatestGithubRelease();
  }
}

export async function openUpdateDownload(url: string): Promise<void> {
  await Linking.openURL(url);
}
