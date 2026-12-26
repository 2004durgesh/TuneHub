import { requireOptionalNativeModule } from 'expo';
import { useEffect } from 'react';

// Optional on purpose: an OTA can reach a binary built before this module, which then just has no animation.
const launchAnimation = requireOptionalNativeModule<{ finish: () => Promise<void> }>(
  'LaunchAnimationModule',
);

// From the app's first render, how long the animation may wait for it to be ready.
const MAX_WAIT_MS = 2750;

/** Lets the native launch animation leave, once it has played, when the app is `ready`. */
export const useFinishLaunchAnimation = (ready: boolean) => {
  useEffect(() => {
    if (ready) void launchAnimation?.finish();
  }, [ready]);
  useEffect(() => {
    const timer = setTimeout(() => void launchAnimation?.finish(), MAX_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);
};
