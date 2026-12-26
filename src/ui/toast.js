export function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const styles = {
    success: 'bg-emerald-900 text-emerald-50 border-emerald-700',
    error: 'bg-rose-900 text-rose-50 border-rose-700',
    info: 'bg-stone-900 text-stone-100 border-stone-700'
  }[type] || 'bg-stone-900 text-stone-100 border-stone-700';

  const el = document.createElement('div');
  el.className = `pointer-events-auto px-4 py-3 rounded-xl border shadow-xl text-xs font-semibold animate-in ${styles}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}
