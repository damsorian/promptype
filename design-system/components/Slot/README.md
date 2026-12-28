# Slot

A row that people drag, or move with the arrow keys, to change the order of the parts.

- Classes: `slot` on the item, `held` on the row that is being moved, and `ghost` on its copy under the pointer.
- Set `--part` to the color of the part.
- The consumer moves the rows: pointer events for the drag, and the up and down arrows on the button.
- `ghost` is the only place that uses `shadow-lift`.
