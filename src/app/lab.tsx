import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { LAB_ENABLED, labLog, runLabCommand } from '@/services/lab';
import { useSettingsStore } from '@/store';

/**
 * The sync lab's deep links (tunehub://lab?do=…): runs one command, then
 * steps back. Without the lab (a normal release build) it only goes home.
 */
export default function LabRoute() {
  if (!LAB_ENABLED) return <Redirect href="/" />;
  return <LabCommand />;
}

function LabCommand() {
  const params = useLocalSearchParams<Record<string, string>>();
  const setDeviceName = useSettingsStore((s) => s.setDeviceName);
  const setSyncOffsetMs = useSettingsStore((s) => s.setSyncOffsetMs);

  useEffect(() => {
    const { do: command = '', ...rest } = params;
    if (command === 'name') {
      setDeviceName(rest.v || null);
      labLog(`name ${rest.v ?? '-'}`);
    } else if (command === 'offset') {
      setSyncOffsetMs(Number(rest.ms) || 0);
    } else {
      void runLabCommand(command, rest).catch((error: unknown) =>
        labLog(`error ${command} ${String(error)}`),
      );
    }
    if (router.canGoBack()) router.back();
    else router.replace('/');
    // Once, for the link that opened this route
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
