import { DEFAULT_CACHE_DIR, ensureModel } from './download';
import type { ModelEntry } from './manifest';
import { DEFAULT_MODEL, resolveModel } from './manifest';

export type PoseDetectionPluginOptions = {
  /** Exactly one variant is installed. Default `'full'`. */
  model?: string;
  /** `NSCameraUsageDescription`. */
  cameraPermissionText?: string;
  cacheDir?: string;
  /** Never touch the network. For CI where the model is restored from a cache or vendored. */
  skipDownload?: boolean;
};

export type ResolvedOptions = {
  model: ModelEntry;
  cameraPermissionText: string;
  /** Whether the app author asked for that text, or it is our fallback. Decides who wins. */
  cameraPermissionTextExplicit: boolean;
  cacheDir: string;
  skipDownload: boolean;
};

const DEFAULT_PERMISSION_TEXT = 'This app uses the camera to analyse your movement.';

const KNOWN = new Set(['model', 'cameraPermissionText', 'cacheDir', 'skipDownload']);
// Expo reads the config several times in one run.
const warned = new Set<string>();

/** What would be ignored without a word, such as `modle`, which installs the default model. */
export function optionWarnings(options: PoseDetectionPluginOptions | undefined): string[] {
  if (typeof options !== 'object' || options === null) return [];
  const warnings = Object.keys(options)
    .filter((key) => !KNOWN.has(key))
    .map((key) => `unknown plugin option "${key}", ignored. Known: ${[...KNOWN].join(', ')}.`);
  const { cameraPermissionText, skipDownload } = options as Record<string, unknown>;
  if (skipDownload !== undefined && typeof skipDownload !== 'boolean') {
    warnings.push('"skipDownload" must be true or false without quotes, ignored.');
  }
  if (typeof cameraPermissionText === 'string' && cameraPermissionText.trim() === '') {
    warnings.push('"cameraPermissionText" is empty. iOS needs a reason to show, so add one.');
  }
  return warnings;
}

function warnOnce(options: PoseDetectionPluginOptions | undefined): void {
  for (const warning of optionWarnings(options)) {
    if (warned.has(warning)) continue;
    warned.add(warning);
    console.warn(`react-native-pose-detection: ${warning}`);
  }
}

export function resolveOptions(options: PoseDetectionPluginOptions | undefined): ResolvedOptions {
  warnOnce(options);
  const model = resolveModel(options?.model ?? DEFAULT_MODEL);

  return {
    model,
    cameraPermissionText: options?.cameraPermissionText ?? DEFAULT_PERMISSION_TEXT,
    cameraPermissionTextExplicit: typeof options?.cameraPermissionText === 'string',
    cacheDir: options?.cacheDir ?? DEFAULT_CACHE_DIR,
    skipDownload: options?.skipDownload === true,
  };
}

// The Android and iOS mods both need the model, and prebuild runs them in the same process.
// Without this the file would be verified, and on a cold cache downloaded, twice.
let inFlight: { key: string; promise: Promise<string | null> } | null = null;

export function ensureModelOnce(options: ResolvedOptions): Promise<string | null> {
  const key = `${options.model.variant}|${options.cacheDir}|${options.skipDownload}`;

  if (!inFlight || inFlight.key !== key) {
    inFlight = {
      key,
      promise: ensureModel(options.model.variant, {
        cacheDir: options.cacheDir,
        skipDownload: options.skipDownload,
      }),
    };
  }
  return inFlight.promise;
}
