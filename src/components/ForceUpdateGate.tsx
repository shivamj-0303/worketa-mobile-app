import React, { ReactNode, useEffect, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { ForceUpdatePayload, setForceUpdateHandler } from '../services/api';
import { getCurrentAppVersion } from '../services/appVersion';
import { checkForRequiredUpdate, DEFAULT_APK_URL, RequiredUpdate } from '../services/appUpdate';
import { ForceUpdateScreen } from './ForceUpdateScreen';

interface ForceUpdateGateProps {
  children: ReactNode;
  loading: ReactNode;
}

function fromResponse(update: ForceUpdatePayload): RequiredUpdate {
  return {
    currentVersion: getCurrentAppVersion(),
    requiredVersion: update.minVersion ?? update.latestVersion ?? 'the latest version',
    apkUrl: update.apkUrl?.startsWith('https://') ? update.apkUrl : DEFAULT_APK_URL,
  };
}

export function ForceUpdateGate({ children, loading }: ForceUpdateGateProps) {
  const [requiredUpdate, setRequiredUpdate] = useState<RequiredUpdate | null>(null);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    let mounted = true;
    let checkId = 0;

    setForceUpdateHandler((update) => {
      if (mounted) setRequiredUpdate(fromResponse(update));
    });

    const runCheck = async () => {
      const currentCheck = ++checkId;
      try {
        const update = await checkForRequiredUpdate();
        if (mounted && currentCheck === checkId) setRequiredUpdate(update);
      } catch {
        // Keep any existing lock if both the backend and release fallback are unavailable.
      } finally {
        if (mounted) setInitialized(true);
      }
    };

    void runCheck();
    const subscription = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') void runCheck();
    });

    return () => {
      mounted = false;
      setForceUpdateHandler(null);
      subscription.remove();
    };
  }, []);

  if (!initialized) return <>{loading}</>;
  if (requiredUpdate) return <ForceUpdateScreen update={requiredUpdate} />;
  return <>{children}</>;
}