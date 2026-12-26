const policy = document.querySelector('#policy');
const copies = document.querySelectorAll('[data-policy]');

policy.addEventListener('input', () => {
  for (const copy of copies) {
    // A component that renders '' is left out of the prompt
    copy.hidden = policy.value === '';
    copy.textContent = policy.value;
    copy.classList.remove('changed');
    void copy.offsetWidth; // Restarts the animation
    copy.classList.add('changed');
  }
});

const copyButton = document.querySelector('#copy');

copyButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('npm install promptype zod');
    copyButton.textContent = 'Copied';
  } catch {
    copyButton.textContent = 'Failed';
  }
  setTimeout(() => {
    copyButton.textContent = 'Copy';
  }, 2000);
});
