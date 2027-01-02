import { requireNativeModule, requireNativeView } from 'expo';
import type { ComponentType } from 'react';

import type { NativePoseModule } from './contract';

// Lazily: requiring at import time throws, unhelpfully, in an app not yet rebuilt with the module.
let cachedModule: NativePoseModule | null = null;
let cachedView: ComponentType<Record<string, unknown>> | null = null;

export function getNativeModule(): NativePoseModule {
  if (cachedModule) return cachedModule;
  try {
    cachedModule = requireNativeModule<NativePoseModule>('PoseDetection');
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new Error(
      `${detail}. This build of the app does not contain react-native-pose-detection. Expo Go and ` +
        'web cannot run it. After installing it, build the app again: `npx expo prebuild`, then ' +
        '`npx expo run:ios` or `npx expo run:android`. In a bare app: `pod install`, then a new build.',
    );
  }
  return cachedModule;
}

export function getNativeView(): ComponentType<Record<string, unknown>> {
  cachedView ??= requireNativeView<Record<string, unknown>>('PoseDetection');
  return cachedView;
}

export type {
  NativeCameraPermission,
  NativePoseCameraView,
  NativePoseModule,
  NativeTriggerEvent,
} from './contract';
