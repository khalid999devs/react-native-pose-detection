import type { PoseCameraProps } from '../types/props';
import { isAngleJointName, isJointName } from '../types/joints';

// Native reads an unknown name as the default, so a typo does nothing and says nothing. Warned about
// and never thrown: apps that ship with one work today.

const NAMES = {
  profile: ['auto', 'efficient', 'balanced', 'quality', 'unrestricted'],
  facing: ['auto', 'front', 'back'],
  delegate: ['auto', 'gpu', 'cpu'],
  resolution: ['auto', '480p', '720p', '1080p'],
  analysisResolution: ['auto', '360p', '480p', '720p'],
  thermalPolicy: ['adaptive', 'critical-only', 'off'],
} as const;

type NamedProps = Pick<PoseCameraProps, keyof typeof NAMES | 'overlay'>;

function quote(value: unknown): string {
  return typeof value === 'string' ? `'${value}'` : String(value);
}

function unknownJoints(overlay: unknown): string[] {
  if (typeof overlay !== 'object' || overlay === null) return [];
  const { only, angles } = overlay as Record<string, unknown>;
  const warnings: string[] = [];
  if (Array.isArray(only)) {
    only.forEach((joint: unknown, index) => {
      if (isJointName(joint)) return;
      warnings.push(`overlay.only[${index}] is ${quote(joint)}, not a joint, so it is not drawn.`);
    });
  }
  if (Array.isArray(angles)) {
    angles.forEach((arc: unknown, index) => {
      const joint = (arc as Record<string, unknown> | null)?.['joint'];
      if (isAngleJointName(joint)) return;
      warnings.push(
        `overlay.angles[${index}].joint is ${quote(joint)}, which has no angle, so no arc is drawn.`,
      );
    });
  }
  return warnings;
}

/** One line for each prop whose value native would quietly replace with the default. */
export function unknownNames(props: NamedProps): string[] {
  const warnings: string[] = [];
  for (const [prop, allowed] of Object.entries(NAMES)) {
    const value: unknown = props[prop as keyof typeof NAMES];
    if (value === undefined || value === null) continue;
    if ((allowed as readonly unknown[]).includes(value)) continue;
    warnings.push(
      `${prop} is ${quote(value)}, so the default is used. It can be: ${allowed.join(', ')}.`,
    );
  }
  return [...warnings, ...unknownJoints(props.overlay)];
}
