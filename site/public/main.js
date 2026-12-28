const composer = document.querySelector('.composer');
const wires = composer.querySelector('.wires');
const bricks = [...composer.querySelectorAll('[data-part]')];
const slots = composer.querySelector('.slots');
const recipe = composer.querySelector('.recipe');
const paper = composer.querySelector('.paper');
const lines = composer.querySelector('.lines');
const plan = composer.querySelector('[data-plan]');
const error = composer.querySelector('[data-error]');
const wide = matchMedia('(min-width: 60.01rem)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';

const slotOf = (key) => slots.querySelector(`[data-slot="${key}"]`);
const lineOf = (key) => lines.querySelector(`[data-line="${key}"]`);
const usedSlots = () => [...slots.children].filter((slot) => !slot.hidden);

// The lines from each part to its place in the composition, and from there to the prompt
const paths = new Map();
let intro = true;

// From the right edge of one card to the left edge of the next one
function wire(from, to, key, leg) {
  const box = composer.getBoundingClientRect();
  const [x1, x2] = [from.x - box.left, to.x - box.left];
  const [y1, y2] = [from.y - box.top, to.y - box.top];
  const middle = (x1 + x2) / 2;
  const id = `${key}-${leg}`;
  let path = paths.get(id);
  if (!path) {
    path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('class', `p-${key} leg-${leg}${intro ? ' draw' : ''}`);
    path.setAttribute('pathLength', '1');
    paths.set(id, path);
    wires.append(path);
  }
  path.setAttribute('d', `M${x1} ${y1}C${middle} ${y1} ${middle} ${y2} ${x2} ${y2}`);
  return id;
}

function drawWires() {
  const drawn = new Set();
  const middle = (element) => {
    const { top, height } = element.getBoundingClientRect();
    return top + height / 2;
  };
  const card = recipe.getBoundingClientRect();
  for (const slot of wide.matches ? usedSlots() : []) {
    const key = slot.dataset.slot;
    const brick = composer.querySelector(`[data-part="${key}"]`);
    const y = middle(slot);
    const start = { x: brick.getBoundingClientRect().right, y: middle(brick) };
    drawn.add(wire(start, { x: card.left, y }, key, 1));
    if (!error.hidden) continue;
    const end = { x: paper.getBoundingClientRect().left, y: middle(lineOf(key)) };
    drawn.add(wire({ x: card.right, y }, end, key, 2));
  }
  for (const [id, path] of paths) {
    if (drawn.has(id)) continue;
    path.remove();
    paths.delete(id);
  }
}

function compose() {
  const used = usedSlots();
  for (const brick of bricks) {
    const box = brick.querySelector('input');
    // Keep one part, so there is always a prompt to show
    box.disabled = used.length === 1 && box.checked;
  }
  for (const slot of slots.children) {
    const line = lineOf(slot.dataset.slot);
    line.hidden = slot.hidden;
    lines.append(line);
  }
  composer.querySelector('[data-input]').hidden = slotOf('customer').hidden;
  lineOf('customer').textContent = `Customer plan: ${plan.value}.`;
  plan.className = `v-${plan.value}`;
  error.hidden = plan.value !== 'gold' || slotOf('customer').hidden;
  lines.hidden = !error.hidden;
  drawWires();
}

const rows = () =>
  [...slots.children, ...lines.children].filter((row) => row.getClientRects().length);

// Keeps the lines joined to the rows while they slide
function follow() {
  drawWires();
  if (rows().some((row) => row.getAnimations().length)) requestAnimationFrame(follow);
}

// Applies a change, and slides each row from where it was to its new place
function slide(change, starts = []) {
  const before = new Map(rows().map((row) => [row, row.getBoundingClientRect()]));
  for (const [row, box] of starts) before.set(row, box);
  change();
  compose();
  if (calm.matches) return;
  const now = rows();
  for (const row of now) for (const animation of row.getAnimations()) animation.cancel();
  const after = now.map((row) => row.getBoundingClientRect());
  now.forEach((row, index) => {
    const from = before.get(row);
    const [x, y] = from ? [from.left - after[index].left, from.top - after[index].top] : [0, 0];
    if (from && !x && !y) return;
    const start = from ? { transform: `translate(${x}px, ${y}px)` } : { opacity: 0 };
    row.animate([start, {}], { duration: 200, easing: EASE_OUT });
  });
  follow();
}

for (const brick of bricks) {
  const box = brick.querySelector('input');
  // Browsers can restore the checkboxes of an earlier visit
  slotOf(brick.dataset.part).hidden = !box.checked;
  box.addEventListener('change', () => {
    const slot = slotOf(brick.dataset.part);
    slide(() => {
      slot.hidden = !box.checked;
      if (box.checked) slots.append(slot);
    });
  });
}

// Drag a part to a new position, or move it with the arrow keys
let drag = null;

slots.addEventListener('keydown', (event) => {
  const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const slot = event.target.closest('li');
  const used = usedSlots();
  const other = used[used.indexOf(slot) + step];
  if (!other) return;
  if (step < 0) other.before(slot);
  else other.after(slot);
  compose();
  event.target.focus();
});

slots.addEventListener('pointerdown', (event) => {
  const slot = event.target.closest('.slot');
  if (!slot || event.button !== 0 || drag?.ghost) return;
  // On a touch screen, only the grip drags: the rest scrolls the page
  if (event.pointerType === 'touch' && !event.target.closest('button')) return;
  const { pointerId, clientX: x, clientY: y } = event;
  drag = { slot, pointerId, x, y, before: [...slots.children] };
});

function lift(event) {
  const { slot } = drag;
  const box = slot.getBoundingClientRect();
  drag.ghost = slot.cloneNode(true);
  drag.ghost.classList.add('ghost');
  drag.ghost.inert = true;
  drag.ghost.style.width = `${box.width}px`;
  drag.offset = [drag.x - box.left, drag.y - box.top];
  recipe.append(drag.ghost);
  slot.classList.add('held');
  slots.setPointerCapture(event.pointerId);
}

// On the window, because a fast pointer leaves the list before the drag starts
addEventListener('pointermove', (event) => {
  if (event.pointerId !== drag?.pointerId) return;
  // The button was released outside the window
  if (event.buttons === 0) return release(event);
  const [x, y] = [event.clientX, event.clientY];
  if (!drag.ghost) {
    if (Math.hypot(x - drag.x, y - drag.y) < 5) return;
    lift(event);
  }
  drag.ghost.style.left = `${x - drag.offset[0]}px`;
  drag.ghost.style.top = `${y - drag.offset[1]}px`;
  const { slot } = drag;
  const used = usedSlots();
  const others = used.filter((other) => other !== slot);
  // Where the rows rest, not where they are while they slide
  const top = slots.offsetParent.getBoundingClientRect().top;
  const next = others.find((other) => y < top + other.offsetTop + other.offsetHeight / 2);
  const index = next ? others.indexOf(next) : others.length;
  if (index === used.indexOf(slot)) return;
  slide(() => {
    if (next) next.before(slot);
    else slots.append(slot);
  });
});

function release(event) {
  if (event.pointerId !== drag?.pointerId) return;
  const { ghost, slot, before } = drag;
  drag = null;
  if (!ghost) return;
  const dropped = ghost.getBoundingClientRect();
  slide(() => {
    ghost.remove();
    slot.classList.remove('held');
    if (event.type === 'pointercancel') slots.append(...before);
  }, [[slot, dropped]]);
}

addEventListener('pointerup', release);
addEventListener('pointercancel', release);

plan.addEventListener('change', compose);
new ResizeObserver(drawWires).observe(composer);
document.fonts.ready.then(drawWires);
compose();
intro = false;

// Block 02: one component, edited once, in the prompt of two agents
const policy = document.querySelector('#policy');

function sharePolicy() {
  const { value } = policy;
  policy.style.width = `${Math.max(value.length, 1) + 1}ch`;
  for (const quote of document.querySelectorAll('[data-quote]')) {
    quote.textContent = ["'", '"', '`'].find((mark) => !value.includes(mark)) ?? '`';
  }
  for (const copy of document.querySelectorAll('[data-policy]')) {
    // A component that renders '' is left out of the prompt
    copy.hidden = value === '';
    copy.textContent = value;
  }
}

// When the typing stops, both prompts show that they changed
let typing;

function flash() {
  for (const copy of document.querySelectorAll('mark[data-policy]')) {
    copy.animate([{ backgroundColor: '#fff3d6' }, {}], { duration: 600, easing: 'ease' });
  }
}

policy.addEventListener('input', () => {
  sharePolicy();
  clearTimeout(typing);
  typing = setTimeout(flash, 300);
});
sharePolicy();

// The lines grow from the component to each prompt, the first time they are in view
if (!calm.matches) {
  const seen = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.classList.remove('waiting');
        seen.unobserve(target);
      }
    },
    { threshold: 0.6 },
  );
  for (const use of document.querySelectorAll('.use')) {
    use.classList.add('waiting');
    seen.observe(use);
  }
}
