# Release process

## Versioning

Semantic versioning. The public surface is whatever `src/index.ts` exports, nothing else, and the
`exports` map in `packages/core/package.json` is what makes that enforceable: deep imports into
`build/` are blocked, so an internal file cannot become someone's dependency by accident.

| Change | Bump |
| --- | --- |
| New prop, event, or method | minor |
| Removing or renaming public API | major |
| MediaPipe version bump changing ABI or platform support | major |
| Default behavior change users can observe | major |
| Bug fix, internal refactor, docs | patch |

Before 1.0, what would be a major is a minor, and what would be a minor or a patch is a patch. `^0.1.0` does not match `0.2.0`, so a 0.x minor is already the bump that tells an app
to read the changelog before taking it.

Dropping an ABI (`armeabi-v7a`, `x86`, `x86_64`) is a **major**. It silently breaks devices and
emulators that previously worked, which is the failure the current pin exists to avoid. The ABI
policy lives in [ADR 0007](./adr/0007-pin-mediapipe-0-10-35.md).

## Release history in git

Every published version is recorded as an annotated tag on the exact commit that was published.

```bash
git tag -a v0.1.0 -m "v0.1.0"
git push origin v0.1.0
```

The tag is the version footprint. `git tag --sort=-v:refname` lists every version ever shipped,
`git show v0.1.0` gives the tree that went to npm, and `git log v0.1.0..v0.2.0` is the honest
diff between two published versions. GitHub attaches the release notes to the tag, so it is also
the link from a published version back to a commit.

We do not create a branch per version. A branch is a moving pointer meant for work in progress,
so it can be reset, force pushed, or deleted, and it carries no promise about what was
published. A tag is a fixed pointer to one commit, which is exactly the record a release needs.
Forty releases means forty tags, which is fine, or forty branches, which turns the branch picker
into a landfill and gives every one of them a protection rule to think about.

Every tool in the release path already keys off tags: `npm version` writes one, GitHub releases
attach to one, and semantic-release creates one. A branch named `package/1.0.9` is invisible to
all of it.

Tags matching `v*` are protected: they cannot be deleted or moved once pushed, so the release
history is append-only. The maintainer can bypass this to correct a tag pushed by mistake, the
same exception that applies on `main`.

### Maintenance branches

There is one case where a version-named branch earns its keep: a fix has to ship for an older
major while `main` has already moved past it. Create it then, from the tag, not before.

```bash
git switch -c 1.x v1.4.2
git cherry-pick <fix-commit>
```

Name it `N.x` or `N.N.x`. Tag the patch on that branch and publish it under its own dist-tag
rather than `latest`. React Native (`0.74-stable`) and Reanimated (`4.3-stable`) both work this
way, and `N.x` is the shape release tooling recognizes by default.

A maintenance branch created ahead of time is just a stale copy of `main`, so leave it until
someone actually needs the backport.

## Before a release

- [ ] CI green on all four cells: iOS and Android, each through Expo prebuild and bare
- [ ] The device sweep passes on a phone of each platform: `scripts/device-diagnostics.sh android`
      and `scripts/device-diagnostics.sh ios`, then the soak by name. See [testing](./testing.md)
- [ ] `guides/reference/` matches the exported types exactly
- [ ] App-size table in `guides/performance.md` re-measured if native deps changed
- [ ] The version's section of `packages/core/CHANGELOG.md` written for humans, not generated from
      commit subjects
- [ ] After the version bump, `pod install` in `example/bare/ios`: the podspec reads its version
      from `package.json`, and CI fails a `Podfile.lock` that moves under it
- [ ] Verified in a clean Expo app **and** a clean bare app, not just `example/`
- [ ] Breaking changes posted to Discussions before the release, not after

## Publishing

```bash
npm publish -w react-native-pose-detection --tag next
```

Never publish straight to `latest`. The install path is the thing most likely to break, and
it can't be tested from inside this repo. While a version is only on `next`, its GitHub release
is marked a pre-release, so npm and GitHub agree on what is current.

## Promoting to `latest`

Once the version from `next` has been installed into a clean Expo app and a clean bare app, and
has passed the `person` scenario on a phone of each platform:

```bash
npm dist-tag add react-native-pose-detection@X.Y.Z latest
gh release edit vX.Y.Z --prerelease=false --latest
```

- [ ] npm's `latest` and GitHub's latest release name the same version
- [ ] `SECURITY.md`'s supported versions still include what `latest` now installs

## Verifying the tarball

```bash
CI=1 npm pack --dry-run -w react-native-pose-detection
```

That runs the package's `prepack`, which cleans and rebuilds both the module and the config
plugin. It exists because `plugin/build` is generated, and a publish from a tree where it was
never built ships a package whose config plugin is missing at prebuild time.

Confirm:

- **No `.task` files.** Models are fetched, never bundled, [ADR 0002](./adr/0002-models-fetched-not-bundled.md)
- `build/index.js`, `plugin/build/index.js`, `plugin/build/cli.js`, `cli/index.js`,
  `app.plugin.js` and `expo-module.config.json` are all present
- `android/proguard-rules.pro` is present, or release builds in consumer apps lose their keep rules
- No `node_modules`, no `Pods`, no stray build output
- About 250 KB packed and under 1 MB unpacked, not several MB

CI asserts all of this on every PR, in both directions: nothing leaks in, nothing required drops
out. A tarball that grows by megabytes means something leaked into `files`.

## After a release

- [ ] Tag the published commit, `git tag -a vX.Y.Z -m "vX.Y.Z" && git push origin vX.Y.Z`
- [ ] Cut the GitHub release from that tag, a pre-release while the version is on `next`; the
      body is the version's section of `packages/core/CHANGELOG.md`
- [ ] Update the requirements in `guides/installation.md` and the supported versions table in
      `README.md` if minimums moved
