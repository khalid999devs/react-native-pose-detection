# Quality gates

Every check that runs, what it protects, and how to run it locally.

```bash
npm run check       # everything that runs without native toolchains
npm run check:all   # adds Swift/Kotlin lint and unit tests, audit, licenses
```

## Code

| Gate | Command | Protects against |
| --- | --- | --- |
| ESLint | `npm run lint` | `any` in the public API, untyped imports, stray `console.log` |
| Prettier | `npm run format:check` | formatting churn in diffs |
| TypeScript | `npm run typecheck` | strict mode, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` |
| Tests | `npm test` | the wire format, the accessors, config validation, the joint tables, the CLI's Expo check, and the reference drifting from the types |
| Knip | `npm run deadcode` | unused exports, unused dependencies, orphaned files |

`--max-warnings=0`, warnings are errors. A warning nobody fixes is noise that hides real ones.

`npm test` compiles `packages/core/tests/` and runs it on Node's built-in runner. No
test framework is installed. See [testing](./testing.md) for what the suite covers and, more
importantly, what it does not.

## Docs

Documentation is a first-class artifact here, so it gets the same treatment as code.

| Gate | Command | Protects against |
| --- | --- | --- |
| markdownlint | `npm run lint:md` | inconsistent structure, broken tables |
| README copy | `npm run check:readme` | the npm page drifting from the GitHub README |
| cspell | `npm run spell` | typos in user-facing docs |
| lychee | `npm run lint:links` | dead links, internal and external |

Project vocabulary lives in `.cspell-project.txt`. Add terms there rather than adding inline
ignores.

## Native

| Gate | Command | Protects against |
| --- | --- | --- |
| SwiftLint | `npm run lint:swift` | `force_unwrapping`, `force_try`, `force_cast` (all **errors**) |
| SwiftFormat | via lint-staged | formatting drift |
| ktlint | `npm run lint:kotlin` | Kotlin style |

Force-unwrapping is an error rather than a warning because the frame path is where crashes
live, and an unexpected nil there takes the app down mid-session.

## Package

| Gate | Command | Protects against |
| --- | --- | --- |
| publint | `npm run check:package` | malformed `exports`, wrong `main`/`types`, ESM/CJS mismatch |
| Are The Types Wrong | `npm run check:package` | type resolution failures across node10, node16, bundler |
| Tarball guard (CI) | n/a | **model files leaking into the tarball**; a missing build artifact; tarball over 2 MB |
| Packed CLI smoke test (CI) | n/a | a `bin` that only works from a checkout |

The tarball guard is the important one. [ADR 0002](./adr/0002-models-fetched-not-bundled.md) is
the whole reason this package is small; a stray `files[]` entry would silently undo it. CI fails
the build rather than letting it ship.

It also asserts the opposite direction, that `build/`, `plugin/build/`, `cli/index.js`,
`app.plugin.js` and `expo-module.config.json` are all present. The `package` job deliberately does
not run `npm run build` first: every step packs the way `npm publish` does, through the package's
own `prepack`, so a publish path that forgets to build the config plugin fails in CI instead of
shipping a plugin-less tarball.

`exports` in `packages/core/package.json` is a gate too, not just metadata. It closes deep imports
like `react-native-pose-detection/build/wire`, which would otherwise make every internal file
public API by accident.

## Security

| Gate | Command | Protects against |
| --- | --- | --- |
| Zero runtime deps | `npm run audit:deps` | a dependency, or its license, reaching a consumer's app at all |
| npm audit (dev) | `npm run audit:dev` | build-chain vulnerabilities at critical, on `main` |
| CodeQL | `.github/workflows/codeql.yml` | static analysis on JavaScript and TypeScript, when they change and weekly |
| Dependabot | `.github/dependabot.yml` | security advisories, and GitHub Actions whose tag moved or was yanked |

`audit:deps` asserts that `react-native-pose-detection` declares no `dependencies`, which is the
whole of what a consumer installs. It does not run `npm audit --omit=dev`: since the example apps
exist, that walks Expo's build tooling, and reporting prebuild-time advisories under a
consumer-facing gate describes risk nobody carries. Dev-chain advisories are gated separately,
at `critical` and only on `main`: a new advisory is nothing a contributor's pull request caused or can
fix, so it must not block one. The tree has been at zero since December 2026, and the aim is to keep it
there.

**When an advisory appears:** run `npm update` first, then look at what pulls the package in. A tool
that brings in hundreds of packages to do one small job is better removed than patched. `overrides`
in the root `package.json` is the last resort, for a tool whose own range lags behind the fix; scope
it to that tool, check that the tool still runs, and drop it once the range catches up.

The moment a runtime dependency is added, `audit:deps` fails. Check its license as well as its
advisories: MIT, Apache-2.0, BSD, ISC, 0BSD, Unlicense and CC0 are fine. Pose estimation is full of
AGPL-3.0 models and toolkits, Ultralytics YOLO-pose among them, and a single AGPL dependency would
make this package unusable in the closed-source apps it is built for.

### Dependabot policy

| Setting | Why |
| --- | --- |
| npm: `open-pull-requests-limit: 0` | Routine version PRs are off. The toolchain is brought current by hand before a release |
| npm: security fixes in one group | One PR for every open advisory. One for each package started a full CI run each, and none was ever merged |
| GitHub Actions: quarterly, all in one PR | Actions are pinned to commit SHAs, so an update PR is the only way a moved tag or a yanked action ever reaches a reviewer |
| `typescript` majors ignored | `typescript-eslint` peers on `typescript <6.1.0`, so a 7.x bump breaks linting |
| `expo`, `react`, `react-native` ignored | Peer-satisfying devDependencies that must match a combination tested on device |
| MediaPipe ignored | Pinned: see [ADR 0007](./adr/0007-pin-mediapipe-0-10-35.md) |

**Security advisories are unaffected by the zero limit.** They come from the security alerts
system rather than from this schedule, so an advisory affecting the repository still raises an alert
and is added to the security PR.
Raising the npm limit is the one-line change that turns routine updates back on once someone is
around to triage them.

## Commits

| Gate | Protects against |
| --- | --- |
| commitlint | non-conventional messages, unknown scopes |
| husky `commit-msg` | catching it before push |
| CI `commits` job | catching it on the PR |

Format, type list, and scope list: [contributing → Commits](./contributing.md#commits).
Conventional commits keep the history the CHANGELOG is written from readable, and the type
decides whether a release is major, minor, or patch.

## Pre-commit

`lint-staged` runs on staged files only, ESLint, Prettier, markdownlint, cspell, SwiftFormat,
SwiftLint, ktlint. Fast enough not to be bypassed, which is the only property that matters
in a pre-commit hook. The native linters go through `scripts/optional-lint.sh`, so a contributor
who installed none of the Homebrew tools is not blocked from committing. CI runs ktlint and
SwiftLint on every PR, and blocks there. The hook also skips `npm test`, to stay under a couple of
seconds; CI runs the tests on the push.

## Device tests

Not part of `npm run check`, and not part of CI either: they need hardware. The device sweep
drives the example app on a phone or an emulator with nobody tapping, and runs before a release.
What CI does run, on every pull request and on every push that changes more than documentation,
is the build matrix, platform × install method, in the four cells below. See
[testing](./testing.md).

## Running links locally

`lint:links` needs the `lychee` binary:

```bash
brew install lychee   # macOS
```

It is not part of `npm run check` for that reason, but `docs.yml` runs it on every push. Run it
before pushing documentation changes. A hand-rolled grep will miss malformed links like
`](.reference/file.md)`, which resolve to nothing but look plausible.

## What CI actually runs

One job per line. `.github/workflows/ci.yml` skips a push that only changes documentation, which
cannot break a build, so `docs` runs in `docs.yml` on every push instead. A pull request runs
everything, because a required check that never reports blocks the merge. CodeQL and the docs
site have workflows of their own.

| Job | Runner | Steps |
| --- | --- | --- |
| `code` | ubuntu, Node 22.22.1 **and** 24 | `lint`, `format:check`, `typecheck`, `test`, `deadcode` |
| `docs` | ubuntu, `docs.yml`, every push | `lint:md`, `check:readme`, `spell`, `test` for the reference-parity tests that read `guides/`, and lychee for links |
| `kotlin` | ubuntu | ktlint over `packages/core/android` |
| `swift` | macOS | `swiftlint lint --strict`, and the engine suite with `swift test` |
| `package` | ubuntu, Node 22.22.1 **and** 24 | `check:package`, the tarball guard, and a smoke test of the packed CLI |
| `security` | ubuntu | `audit:deps`, `audit:dev` |
| `android-expo` | ubuntu | Prebuilds `example/expo`, asserts the plugin wrote the model and the camera permission, builds the APK, asserts four ABIs and one model |
| `android-bare` | ubuntu | Installs the model into `example/bare` with the CLI, runs `doctor`, asserts the CLI left the Xcode project unchanged, runs the JUnit suite, builds the APK, asserts four ABIs, one model, and that the module was autolinked |
| `ios-expo` | macOS | Prebuilds `example/expo`, `pod install`, simulator build, asserts the plugin registered the model in the target and that exactly one reached the app bundle |
| `ios-bare` | macOS | Installs the model into `example/bare` with the CLI, asserts the CLI left the Xcode project and `Podfile.lock` unchanged, builds **Release** so dead-stripping runs, and asserts the module survived it |
| `commits` | ubuntu, pull requests only | commitlint from the base commit to HEAD |
| CodeQL | ubuntu | JavaScript and TypeScript, on a push to `main` or a PR that changes them, and weekly |
| Docs site | ubuntu, on a push that touches `guides/` | VitePress builds `guides/` into the site, failing on a dead link, and deploys it to GitHub Pages |

Three details worth knowing before editing the file. Every action is pinned to a commit SHA
rather than a tag, because a tag is a pointer its owner can move onto different code after review.
The macOS runners are billed at ten times the Linux rate, so `swift` runs the lint and the engine
suite on one of them rather than two, and only `ios-bare` builds Release. And every `xcodebuild`
step declares `shell: bash`, because the runner's default shell does not set `pipefail` and the
pipe into `xcbeautify` would otherwise swallow a failing build's exit code.

The Node versions in `code` and `package` are the floor from `engines` and the version `.nvmrc`
pins, which makes the floor a tested promise rather than a guess.

## Adding a gate

A new check must be **fast, deterministic, and actionable**. A gate that fails intermittently,
or whose failure message doesn't say what to do, will be disabled within a month, and then
so will the ones next to it.
