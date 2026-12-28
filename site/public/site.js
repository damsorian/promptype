const header = document.querySelector('.top');
const onScroll = () => header.classList.toggle('scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

function say(button, text) {
  button.textContent = text;
  button.animate([{ color: 'transparent' }, {}], { duration: 150, easing: 'ease' });
}

for (const button of document.querySelectorAll('[data-copy]')) {
  let reset;
  button.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText('npm install promptype zod');
      say(button, 'Copied');
    } catch {
      say(button, 'Failed');
    }
    reset = setTimeout(() => say(button, 'Copy'), 2000);
  });
}

// The squares of the logo fall into place, and move away from the pointer
const REACH = 48;
const PUSH = 16;
const art = document.querySelector('.art');
const squares = [...art.querySelectorAll('rect')].map((rect) => ({
  rect,
  x: rect.x.baseVal.value + 5.6,
  y: rect.y.baseVal.value + 5.6,
}));

function settle() {
  for (const { rect } of squares) rect.style.transform = '';
}

function scatter() {
  for (const { rect, x, y } of squares) {
    const drift = ((x * 7 + y * 13) % 60) - 30;
    rect.style.transform = `translate(${drift}px, ${-20 - ((x * 5 + y * 3) % 70)}px)`;
    // From left to right, and each letter from its base up
    rect.style.transitionDelay = `${x * 1.2 + (48 - y) * 4}ms`;
  }
}

function dodge(event) {
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
    art.getScreenCTM().inverse(),
  );
  for (const { rect, x, y } of squares) {
    const [dx, dy] = [x - point.x, y - point.y];
    const distance = Math.hypot(dx, dy) || 1;
    const push = Math.max(0, 1 - distance / REACH) * PUSH;
    rect.style.transitionDelay = '';
    rect.style.transform = push
      ? `translate(${(dx / distance) * push}px, ${(dy / distance) * push}px)`
      : '';
  }
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let seen = false;
  scatter();
  new IntersectionObserver(
    ([entry]) => {
      if (entry.intersectionRatio >= 0.5 && !seen) {
        seen = true;
        settle();
      } else if (!entry.isIntersecting && seen) {
        seen = false;
        scatter();
      }
    },
    { threshold: [0, 0.5] },
  ).observe(art);
  art.addEventListener('pointermove', dodge);
  art.addEventListener('pointerleave', settle);
}
