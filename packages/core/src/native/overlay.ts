import { processColor } from 'react-native';

import type { OverlayConfig } from '../types/camera';

/** What native reads itself. The names are Android's, whose `gray` and `green` are not CSS's. */
const NATIVE_COLOR =
  /^(#[0-9a-f]{6}|#[0-9a-f]{8}|black|(dark|light)?gr[ae]y|white|red|green|blue|yellow|cyan|magenta|aqua|fuchsia|lime|maroon|navy|olive|purple|silver|teal)$/;

function toNativeColor(color: string): string {
  const text = color.trim().toLowerCase();
  if (NATIVE_COLOR.test(text)) return color;
  const packed = processColor(text);
  // `>>> 0`: a signed number on Android.
  return typeof packed === 'number' ? `#${(packed >>> 0).toString(16).padStart(8, '0')}` : color;
}

function withNativeColor<Config extends { color?: string }>(config: Config): Config {
  if (typeof config.color !== 'string') return config;
  return { ...config, color: toNativeColor(config.color) };
}

/** Turns any React Native color into the one form both platforms read. */
export function toNativeOverlay(
  overlay: boolean | OverlayConfig | undefined,
): boolean | OverlayConfig | undefined {
  if (typeof overlay !== 'object' || overlay === null) return overlay;
  const { angles } = overlay;
  return {
    ...withNativeColor(overlay),
    ...(Array.isArray(angles) ? { angles: angles.map(withNativeColor) } : {}),
  };
}
