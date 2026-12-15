# Release Process

Release workflow for Promptype monorepo packages. Versions and changelogs come from [Changesets](https://github.com/changesets/changesets); publishing is manual.

---

## Versioning Strategy

**Major Version Lock:** Both packages share the same major version, independent minor/patch.

```
✅ core: 1.2.5  ↔  cli: 1.0.3   (Compatible)
❌ core: 2.0.0  ↔  cli: 1.x.x   (Breaking)
```

**When core changes:**

- PATCH/MINOR → The CLI `peerDependencies` range is left as is while the new core version is inside it; Changesets only updates the CLI's pinned `devDependencies` entry. The CLI version only changes if it has its own changeset
- MAJOR → Bump `promptype-cli` to major in the same changeset, so both packages keep the same major

`.changeset/config.json` sets `onlyUpdatePeerDependentsWhenOutOfRange`. Without it, every core minor would force a CLI major. The option lives under Changesets' experimental options: check it still exists when upgrading `@changesets/cli`.

---

## Changesets in Pull Requests

Every pull request that changes a published package (`promptype` or `promptype-cli`) adds a changeset:

```bash
npm run changeset
```

The command asks which packages changed, the bump type (patch, minor, major) and a summary. It writes a Markdown file in `.changeset/`:

```markdown
---
'promptype': minor
---

Add retry strategy for chains.
```

- The summary goes to the package's `CHANGELOG.md`. Write it for users: what changed, and how to migrate for a major.
- One changeset can cover several packages.
- Pull requests that only touch docs, tests, examples or tooling don't need one.

---

## Release Workflow

1. Create release PR from main (`npm run version-packages`)
2. Merge to main
3. Publish npm and create tags (`npm run release`)
4. Push tags, create GitHub releases

---

## Step-by-Step

### 1. Prepare Release Branch

```bash
git checkout main && git pull
git checkout -b release/<version>  # for example release/promptype-1.1.0
```

### 2. Update Versions and CHANGELOGs

```bash
npm run version-packages
```

This consumes every changeset in `.changeset/`:

- Bumps the version of each package
- Updates internal dependency ranges (for example the CLI's `promptype` dependency)
- Writes a new section in `packages/{package}/CHANGELOG.md`
- Deletes the consumed changesets and updates `package-lock.json`

Review the diff before committing.

### 3. Commit and Push

```bash
git add .changeset package-lock.json packages/*/package.json packages/*/CHANGELOG.md
git commit -m "chore(release): promptype@1.1.0"
git push origin release/<version>
```

### 4. Create PR

```bash
gh pr create --title "chore(release): promptype@1.1.0" \
  --body "Release summary and changes"
```

### 5. Merge PR

Merge via GitHub UI after CI passes.

### 6. Publish to npm and Tag

```bash
git checkout main && git pull

# Login (if needed)
npm login

# Publish every package whose version is not on npm yet, and create its tag
npm run release -- --otp=XXXXXX
```

`npm run release` runs `validate:ci` (build, lint, tests and CLI cases) first, then `changeset publish`. It runs it explicitly because `.npmrc` sets `ignore-scripts=true`, which also skips each package's `prepublishOnly` script. `changeset publish` publishes in dependency order (core first, then CLI) and creates one git tag per published package, in `<package>@<version>` format (for example `promptype@1.1.0`).

**Retroactive tags** (if needed):

```bash
git tag promptype@1.0.0 <commit-hash>
```

### 7. Push Tags

```bash
git push origin --tags
```

### 8. Create GitHub Releases

**Option A: GitHub CLI**

Create release files in `temp/`:

```bash
# temp/release-promptype-1.1.0.md
TITLE:
Promptype Core v1.1.0

DESCRIPTION:
MINOR release adding [feature description].

📝 **[Changelog: promptype@1.1.0](https://github.com/mindtone-ai/promptype/blob/main/packages/core/CHANGELOG.md)**

## Installation
[...]

## What's New
[...]

## Links
- 📦 [npm package](https://www.npmjs.com/package/promptype)
- 📖 [Documentation](https://github.com/mindtone-ai/promptype)
```

Then create releases manually via GitHub UI at:
`https://github.com/mindtone-ai/promptype/releases/new`

**Option B: Automated (future)**

GitHub Action that triggers on tag push.

**Release naming:**

- Title: `Promptype Core v1.1.0` (readable)
- Tag: `promptype@1.1.0` (technical)
- Changelog link: `Changelog: promptype@1.1.0`

### 9. Verify

- ✅ npm: [promptype](https://www.npmjs.com/package/promptype)
- ✅ npm: [promptype-cli](https://www.npmjs.com/package/promptype-cli)
- ✅ GitHub: Tags visible (`git tag --list`)
- ✅ GitHub: Releases published

---

## Release Types

### Patch (1.0.0 → 1.0.1)

Bug fixes, docs, internal refactoring.

### Minor (1.0.0 → 1.1.0)

New features, backward compatible.

### Major (1.0.0 → 2.0.0)

Breaking changes. **Must sync both packages.**

---

## Troubleshooting

**npm auth expired:**

```bash
npm login
```

**Validation fails:**

```bash
npm run validate:ci  # See errors
```

**Wrong version published:**

```bash
npm deprecate promptype@1.1.0 "Use 1.1.1 instead"
# Then publish fix
```

**Rollback before publish:**

```bash
git checkout main
git branch -D release/<version>
```

---

## Quick Reference

```bash
# Add a changeset (in every PR that changes a package)
npm run changeset

# See pending version bumps
npx changeset status

# Bump versions and write CHANGELOGs from changesets
npm run version-packages

# Publish and create tags (from root)
npm run release -- --otp=XXXXXX

# Push tags
git push origin --tags

# Check versions
npm view promptype version
git tag --list
```

---

## Monorepo Notes

- **Tags:** Use `<package>@<version>` format (created by `changeset publish`)
- **GitHub Releases:** All packages in one chronological list
- **Publishing order:** Core first, then CLI (dependency order)
- **Release PRs:** Better tracking and debugging vs direct commits
