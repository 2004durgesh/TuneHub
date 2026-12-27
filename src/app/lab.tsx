import { Redirect } from 'expo-router';

import { DeepLinkAction } from '@/components/DeepLinkAction';
import { LAB_ENABLED, labLog, runLabCommand } from '@/services/lab';
import { useSettingsStore } from '@/store';

// Settings commands write the store here; the rest drive the app through the lab service
function runFromLink({ do: command = '', ...params }: Record<string, string>) {
  const settings = useSettingsStore.getState();
  if (command === 'name') {
    settings.setDeviceName(params.v || null);
    labLog(`name ${params.v ?? '-'}`);
  } else if (command === 'offset') {
    settings.setSyncOffsetMs(Number(params.ms) || 0);
  } else {
    void runLabCommand(command, params).catch((error: unknown) =>
      labLog(`error ${command} ${String(error)}`),
    );
  }
}

/**
 * The sync lab's deep links (tunehub://lab?do=…): runs one command, then steps back. Without the lab
 * (a normal release build) it only goes home.
 */
export default function LabRoute() {
  if (!LAB_ENABLED) return <Redirect href="/" />;
  return <DeepLinkAction onOpen={runFromLink} />;
}
