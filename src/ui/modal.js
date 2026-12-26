export function openModal(html) {
  const backdrop = document.getElementById('modal-backdrop');
  const card = document.getElementById('modal-card');
  if (!backdrop || !card) return;
  card.innerHTML = html;
  backdrop.classList.remove('hidden');
  backdrop.classList.add('flex');
}

export function closeModal() {
  const backdrop = document.getElementById('modal-backdrop');
  if (!backdrop) return;
  backdrop.classList.add('hidden');
  backdrop.classList.remove('flex');
}

export function initModalBackdrop() {
  const backdrop = document.getElementById('modal-backdrop');
  if (!backdrop) return;
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });
}
