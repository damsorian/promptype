---
'promptype-cli': patch
---

Update `chalk` to 6.0.1 and `commander` to 15.1.0. `tsx` is no longer installed with the CLI: it moved to `devDependencies`, since the CLI does not use it at runtime.
