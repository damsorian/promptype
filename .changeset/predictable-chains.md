---
'promptype': major
---

Make chains predictable.

- `chain.next()` builds the next prompt before it advances. Before, invalid data moved the chain anyway, so a retry skipped a step.
- A chain and its `steps` are frozen, and `getHistory()` returns copies. Before, changing them changed the chain.
- Chains reject unknown options and ids that are not valid composition ids. Chain patterns reject unknown options in the pattern and its steps, and are frozen.
- `steps` is typed as `readonly`.
- Documented that a chain holds the state of one run: create one per request or conversation.

**Migration:** use letters, numbers, hyphens and underscores in chain ids, starting with a letter. Don't change `steps` after creating the chain.
