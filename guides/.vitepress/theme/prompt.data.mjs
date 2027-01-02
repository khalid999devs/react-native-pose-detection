// What the home page copies for a coding agent: the task, then the skill the package carries, so it is written once.
import { readFileSync } from 'node:fs';

const TASK = `Set up react-native-pose-detection in this project. It adds real-time human pose detection to an Expo or React Native app, on iOS and Android.

1. Read package.json and the app config. Find out if this is an Expo app or bare React Native, and if its versions are new enough. If they are not, tell me before you change anything.
2. Install and configure the package as described below.
3. Add one screen with <PoseCamera> that asks for the camera permission first. Follow the style this project already has.
4. Build it on a real phone, or give me the exact command to run. Fix what fails.
5. Ask me what I want to detect or count, then write it as a trigger.

What you need to know is below. Paths such as build/index.d.ts are inside node_modules/react-native-pose-detection.
`;

export default {
  watch: ['../../../packages/core/skills/react-native-pose-detection/SKILL.md'],
  load([file]) {
    const [, , ...skill] = readFileSync(file, 'utf8').split(/^---$/m);
    return `${TASK}\n---\n\n${skill.join('---').trim()}\n`;
  },
};
