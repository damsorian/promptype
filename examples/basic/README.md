# Promptype Basic Example

This example demonstrates the core features of Promptype:

- Creating reusable components
- Composing components into complete prompts
- Using the Registry pattern with fixtures
- Generating preview files with the CLI

## Structure

```
basic/
├── src/
│   ├── components/        # Reusable prompt components
│   └── compositions/      # Complete prompts
├── promptype.config.ts    # Registry configuration with fixtures
└── .promptype/
    └── builds/            # Generated preview files
```

## Installation

From the monorepo root:

```bash
# Install all dependencies
npm install

# Build packages
npm run build
```

From this example directory:

```bash
# Install example dependencies
npm install
```

## Usage

### Generate all previews

```bash
npm run build
```

This generates preview files in `.promptype/builds/`:

- `medical-diagnosis_complete.txt` - Complete fixture with all required fields
- `code-review_partial.txt` - Partial fixture with placeholders for missing fields
- `simple-prompt_placeholder.txt` - Auto-generated placeholder preview (no fixtures)

### Generate files without metadata

```bash
npm run build:no-metadata
```

### Generate specific composition

```bash
npx promptype build medical-diagnosis
```

### Generate specific fixture

```bash
npx promptype build medical-diagnosis --fixture complete
```

## Components

### `roleComponent`

Defines who the AI assistant is.

### `taskComponent`

Defines what the AI should do.

### `contextComponent`

Provides additional background information.

### `rulesComponent`

Defines constraints or guidelines.

## Compositions

### `medicalDiagnosis`

Medical diagnosis assistance with XML wrappers.

**Fixtures:**

- `complete` - General practitioner scenario with all required fields

### `codeReview`

Code review assistance with Markdown wrappers.

**Fixtures:**

- `partial` - Security review with intentionally missing required fields

### `simplePrompt`

Basic prompt without fixtures (demonstrates placeholder behavior).

## Output Examples

### Complete fixture (medical-diagnosis_complete.txt)

```
---
Composition ID: medical-diagnosis
Fixture: complete (complete - 4/4)
Schema Fields:
  ✓ role (required)
  ✓ context (required)
  ✓ task (required)
  ✓ rules (required)
---
<role>
You are a general practitioner.
</role>
<context>
Context: Patient presenting with fever and headache
</context>
<task>
Task: Provide differential diagnosis
</task>
<rules>
Rules:
- Consider common conditions first
- Ask clarifying questions if needed
- Recommend when to seek emergency care
</rules>
```

### Placeholder (simple-prompt_placeholder.txt)

```
---
Composition ID: simple-prompt
Fixture: placeholder (empty - 0/2)
Schema Fields:
  ✗ role (required) → placeholder
  ✗ task (required) → placeholder
---
You are a {{role}}.
Task: {{task}}
```

## Learning Path

1. **Explore components** - See how reusable building blocks are defined in `src/components/`
2. **Study compositions** - Learn how components are combined in `src/compositions/`
3. **Understand fixtures** - See how example data is provided for preview generation
4. **Run the CLI** - Generate previews and inspect the output files
5. **Modify and experiment** - Try adding new components, compositions, or fixtures

## Resources

- Explore the [Promptype documentation](../../docs/learn) for guides and API usage.
- Read the [patterns guide](../../docs/learn/04_compositions_patterns.md) to learn structural validation.
