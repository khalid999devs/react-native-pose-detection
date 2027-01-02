/** A React Native app's project.pbxproj, cut down to what the plugin and `doctor` read. */
type Target = {
  name: string;
  /** Product type after `com.apple.product-type.`, `application` when left out. */
  type?: string;
  /** Without this target's build phase entry for `model`. */
  withoutModel?: boolean;
};

export type ProjectOptions = {
  /** In the order the project lists them. */
  targets?: Target[];
  /** Order of the PBXNativeTarget section, which Xcode sorts by UUID. */
  section?: string[];
  /** A model already in the project, at this path. */
  model?: string;
  /** Where that reference sits: the plugin's own group, or the app's, as when dragged in. */
  modelIn?: 'Resources' | 'App';
  /** An `ios/Resources` folder the app already had. */
  resourcesFolder?: boolean;
  settings?: string;
};

const id = (kind: string, index = 0): string =>
  `${kind}${String(index)}`.padEnd(24, '0').toUpperCase();

const MODEL_REF = id('ABC');

export function xcodeProject(options: ProjectOptions = {}): string {
  const { targets = [{ name: 'App' }], model, modelIn = 'Resources' } = options;
  const file = model?.split('/').at(-1);
  const inModel = (group: string): string =>
    model !== undefined && modelIn === group ? `${MODEL_REF} /* ${file} */,` : '';
  const builds = targets.map((target) => model !== undefined && target.withoutModel !== true);
  const hasResources = options.resourcesFolder === true || inModel('Resources') !== '';
  const order = options.section ?? targets.map(({ name }) => name);

  const nativeTargets = order.map((name) => {
    const index = targets.findIndex((target) => target.name === name);
    return `
		${id('A', index)} /* ${name} */ = {
			isa = PBXNativeTarget;
			buildConfigurationList = ${id('D')} /* Build configuration list */;
			buildPhases = (
				${id('B', index)} /* Resources */,
			);
			name = "${name}";
			productType = "com.apple.product-type.${targets[index]?.type ?? 'application'}";
		};`;
  });

  return `// !$*UTF8*$!
{
	archiveVersion = 1;
	objectVersion = 54;
	objects = {

/* Begin PBXBuildFile section */
${builds
  .map((built, index) =>
    built
      ? `		${id('C', index)} /* ${file} in Resources */ = {isa = PBXBuildFile; fileRef = ${MODEL_REF} /* ${file} */; };`
      : '',
  )
  .join('\n')}
/* End PBXBuildFile section */

/* Begin PBXFileReference section */
		${id('F')} /* AppDelegate.swift */ = {isa = PBXFileReference; path = App/AppDelegate.swift; sourceTree = "<group>"; };
${model === undefined ? '' : `		${MODEL_REF} /* ${file} */ = {isa = PBXFileReference; name = ${file}; path = ${model}; sourceTree = "<group>"; };`}
/* End PBXFileReference section */

/* Begin PBXGroup section */
		${id('E', 0)} = {
			isa = PBXGroup;
			children = (
				${id('E', 1)} /* App */,
				${hasResources ? `${id('E', 2)} /* Resources */,` : ''}
			);
			sourceTree = "<group>";
		};
		${id('E', 1)} /* App */ = {
			isa = PBXGroup;
			children = (
				${id('F')} /* AppDelegate.swift */,
				${inModel('App')}
			);
			name = App;
			sourceTree = "<group>";
		};
${
  hasResources
    ? `		${id('E', 2)} /* Resources */ = {
			isa = PBXGroup;
			children = (
				${inModel('Resources')}
			);
			${options.resourcesFolder === true ? 'path = Resources;' : 'name = Resources;'}
			sourceTree = "<group>";
		};`
    : ''
}
/* End PBXGroup section */

/* Begin PBXNativeTarget section */${nativeTargets.join('')}
/* End PBXNativeTarget section */

/* Begin PBXProject section */
		${id('9')} /* Project object */ = {
			isa = PBXProject;
			buildConfigurationList = ${id('D')} /* Build configuration list */;
			mainGroup = ${id('E', 0)};
			targets = (
${targets.map(({ name }, index) => `				${id('A', index)} /* ${name} */,`).join('\n')}
			);
		};
/* End PBXProject section */

/* Begin PBXResourcesBuildPhase section */
${targets
  .map(
    (_, index) => `		${id('B', index)} /* Resources */ = {
			isa = PBXResourcesBuildPhase;
			files = (
				${builds[index] === true ? `${id('C', index)} /* ${file} in Resources */,` : ''}
			);
		};`,
  )
  .join('\n')}
/* End PBXResourcesBuildPhase section */

/* Begin XCBuildConfiguration section */
		${id('8')} /* Debug */ = {
			isa = XCBuildConfiguration;
			buildSettings = {
				IPHONEOS_DEPLOYMENT_TARGET = 16.4;
				${options.settings ?? ''}
			};
			name = Debug;
		};
/* End XCBuildConfiguration section */

/* Begin XCConfigurationList section */
		${id('D')} /* Build configuration list */ = {
			isa = XCConfigurationList;
			buildConfigurations = (
				${id('8')} /* Debug */,
			);
		};
/* End XCConfigurationList section */
	};
	rootObject = ${id('9')} /* Project object */;
}
`;
}
