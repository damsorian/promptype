# Promptype Basic Example

The prompts of a support system with three parts: a triage step, a refunds agent and a shipping agent. It shows how to:

- Validate the data that goes into each prompt
- Reuse components between agents
- Make some components mandatory with a pattern
- Write previews of the prompts with the CLI

## Structure

```
basic/
├── src/
│   ├── components/        # Parts shared by the prompts
│   ├── patterns/          # The components an agent must have
│   └── compositions/      # Complete prompts
├── promptype.config.ts    # Registry configuration with fixtures
└── .promptype/
    └── builds/            # Generated preview files
```

## Installation

From the monorepo root:

```bash
npm install
npm run build
```

## Usage

Run these from this directory:

```bash
npm run build                                     # All the previews
npm run build:no-metadata                         # Only the prompt, without the header
npx promptype build refunds-agent                 # One composition
npx promptype build refunds-agent --fixture complete  # One fixture
```

## Components

| Component           | Input                | Used by                         |
| ------------------- | -------------------- | ------------------------------- |
| `customerComponent` | `plan`, `openOrders` | `refundsAgent`, `shippingAgent` |
| `policiesComponent` | None                 | `refundsAgent`, `shippingAgent` |
| `ordersComponent`   | `orders`             | `refundsAgent`                  |
| `ticketComponent`   | `ticket`             | `triage`                        |

## Pattern

`supportAgentPattern` requires `role`, `customer` and `policies`, in that order. Both agents declare it. Remove `policiesComponent` from one of them, and the build fails:

```
[Promptype] Composition "shipping-agent" does not match pattern "support-agent".
> Missing required components: policies
```

## Compositions

| Composition     | Fixture                              | Preview                      |
| --------------- | ------------------------------------ | ---------------------------- |
| `refundsAgent`  | `complete`                           | `refunds-agent_complete.txt` |
| `shippingAgent` | `partial`, on purpose                | `shipping-agent_partial.txt` |
| `triage`        | None, so the CLI writes placeholders | `triage_placeholder.txt`     |

## Try It

1. Edit a line in `src/components/policies.ts`.
2. Run `npm run build`.
3. Run `git diff .promptype/builds`: the line changed in both agents.

To use these prompts in an agent, see [Integrations](../../docs/learn/07_integrations.md).

## Resources

- [Guides](../../docs/learn)
