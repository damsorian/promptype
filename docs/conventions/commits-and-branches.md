# Commits & Branches Convention

Minimalist style based on [Conventional Commits](https://www.conventionalcommits.org/).
Every commit must be **self-contained**: it builds, passes tests, and makes sense without depending on future commits.

## Format

### Standard (single-line)

```
<type>: <description>
<type>(<scope>): <description>
```

The scope is optional. Use it only when it adds context, for example `chore(deps)` or `chore(release)`.

### Branches

```
<type>/<name>
```

**Examples:**

```bash
feat: add retry strategy for failed requests
fix: resolve placeholder rendering for empty strings
refactor: standardize file naming and reorganize utils folder
docs: update installation instructions

# branches
feat/retry-strategy
fix/placeholder-rendering
refactor/file-naming
docs/installation
```

### Breaking Changes (multi-line)

```
<type>!: <description>

BREAKING CHANGE:
- Detail 1
- Detail 2
```

Breaking changes require the `!` suffix and a `BREAKING CHANGE` footer explaining what changed, why, and migration steps. On `main`, the `!` in the squashed title marks the breaking change; the migration guide for users lives in the changeset.

**Example:**

```bash
feat!: rename example option

BREAKING CHANGE:
- `fooOption` option renamed to `barOption`
- `FooStyle` type renamed to `BarStyle`
- Migration: rename the option in every call that passes it
```

## Rules

- **Lowercase**: Type and description in lowercase
- **No period**: Don't end with `.`
- **Imperative**: "add" not "added" or "adds"
- **Concise**: Keep under 72 characters
- **Single-line**: Branch commits are multi-line only for breaking changes. On squash merge, the pull request description becomes the commit body
- **Self-contained**: Each commit builds and passes tests on its own — no `wip` or `fix typo`, use `git commit --amend` instead
- **Details in PR**: Keep commit scannable, context in PR

## Pull Requests

- **Squash merge only**: Each pull request lands on `main` as one commit, so `main` has one commit per pull request.
- **Title = commit**: The pull request title becomes that commit's message, so it follows this convention (including `!` for breaking changes). The pull request description becomes the commit body.
- **Changeset**: Add one when a published package changes (`npm run changeset`). See [release-process.md](release-process.md).
- **Template**: Fill in `.github/pull_request_template.md`.
- **Release pull requests**: Use a `release/<version>` branch and a `chore(release): ...` title. See [release-process.md](release-process.md).

## Types

Same types for commits and branches:

| Type       | Description                                          | Branch Example              |
| ---------- | ---------------------------------------------------- | --------------------------- |
| `feat`     | New feature or functionality                         | `feat/retry-strategy`       |
| `fix`      | Bug fix                                              | `fix/placeholder-rendering` |
| `refactor` | Code refactoring (no feat or fix)                    | `refactor/monorepo`         |
| `docs`     | Documentation changes                                | `docs/api-examples`         |
| `test`     | Add or update tests                                  | `test/composition-coverage` |
| `style`    | Formatting, whitespace (no logic change)             | `style/indentation`         |
| `chore`    | Maintenance (groups `ci`, `build`, `perf`, `revert`) | `chore/update-deps`         |
