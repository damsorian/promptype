# Commits & Branches Convention

Minimalist style based on [Conventional Commits](https://www.conventionalcommits.org/).
Every commit must be **self-contained**: it builds, passes tests, and makes sense without depending on future commits.

## Format

### Standard (single-line)

```
<type>: <description>
```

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

Breaking changes require the `!` suffix and a `BREAKING CHANGE` footer explaining what changed, why, and migration steps.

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
- **Single-line**: Multi-line only for breaking changes
- **Self-contained**: Each commit builds and passes tests on its own — no `wip` or `fix typo`, use `git commit --amend` instead
- **Details in PR**: Keep commit scannable, context in PR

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
