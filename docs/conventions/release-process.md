# Release Process

Versions and changelogs come from [Changesets](https://github.com/changesets/changesets). Publishing is manual. This page covers only what is specific to Promptype; for how Changesets works (writing changesets, commands, configuration), see the [Changesets docs](https://github.com/changesets/changesets/tree/main/docs).

---

## Versioning

Both packages share the same major version; minor and patch are independent.

```
✅ core: 1.2.5  ↔  cli: 1.0.3   (compatible)
❌ core: 2.0.0  ↔  cli: 1.x.x   (breaking)
```

- **Core patch or minor:** the CLI's `promptype` peer range is left as is while the new version is inside it. The CLI version only changes if it has its own changeset.
- **Core major:** bump `promptype-cli` to major in the same changeset, so both packages keep the same major.

`.changeset/config.json` enables `onlyUpdatePeerDependentsWhenOutOfRange`; without it, every core minor would force a CLI major. It is an experimental option: check it still exists when upgrading `@changesets/cli`.

---

## Changesets in Pull Requests

Every pull request that changes `promptype` or `promptype-cli` adds a changeset with `npm run changeset`. Write the summary for users: what changed and, for a major, how to migrate. Pull requests that only touch docs, tests, examples or tooling don't need one.

---

## Releasing

Don't merge other pull requests into `main` while a release is in progress: the `main` ruleset requires the release branch to be up to date, and code merged meanwhile would ship without its changelog entry.

**1. Release pull request**

```bash
git checkout main && git pull --ff-only
git checkout -b release/<version>   # for example release/2.0.0
npm run version-packages            # bumps versions, writes CHANGELOGs, refreshes package-lock.json
git add .changeset package-lock.json packages/*/package.json packages/*/CHANGELOG.md
git commit -m "chore(release): promptype@2.0.0, promptype-cli@2.0.0"
git push -u origin release/<version>
gh pr create --title "chore(release): promptype@2.0.0, promptype-cli@2.0.0" --body "Versions and changelogs from changesets."
```

Review the diff, then squash merge after CI passes.

**2. Publish and tag**

```bash
git checkout main && git pull --ff-only
git status                          # must be clean
git diff origin/main                # must be empty
npm run build && npm run pack       # check the files of each package
npm whoami                          # npm login if needed
npm run release                     # prompts for the one-time password when it publishes
git push origin promptype@2.0.0 promptype-cli@2.0.0
```

Push only the new tags, not `--tags`, so stray local tags stay private. Don't pass `--otp` to `npm run release`: `validate:ci` runs first and the code would expire before publishing.

`npm run release` runs `validate:ci` before `changeset publish`. Always publish with it: `npm publish` and `changeset publish` alone skip every check, because `.npmrc` sets `ignore-scripts=true`. `changeset publish` publishes core before the CLI and creates one tag per published package (`promptype@2.0.0`). Releases up to 1.0.0 used `v1.0.0` tags; this format starts with the next release.

**3. GitHub release**

Create one release per tag at `https://github.com/mindtone-ai/promptype/releases/new`, using `.github/release_template.md`.

- Title: `Promptype Core v2.0.0` or `Promptype CLI v2.0.0`
- Tag: `promptype@2.0.0` or `promptype-cli@2.0.0`

**4. Verify**

```bash
npm view promptype version
npm view promptype-cli version
git tag --list
```

---

## Troubleshooting

- **Wrong version published:** `npm deprecate promptype@2.0.0 "Use 2.0.1 instead"`, then release a fix. Published versions cannot be reused.
- **Only one package was published:** fix the cause and run `npm run release` again. `changeset publish` skips the versions that are already on npm. Then check that both tags exist before pushing them.
- **Abort before merging the release pull request:** close it and delete its branch; nothing changed on `main` or npm.
- **Abort after merging, before publishing:** nothing reached npm, but `main` has the new versions. Revert the release commit with a pull request, or publish when ready.
