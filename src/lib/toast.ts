export type ToastType = 'success' | 'error' | 'info';

export function showToast(msg: string, type: ToastType = 'success') {
  if (typeof document === 'undefined') return;
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const t = document.createElement('div');
  t.className = 'toast toast-' + type;
  t.textContent = (type === 'success' ? '✓ ' : type === 'error' ? '✗ ' : 'ℹ ') + msg;
  container.appendChild(t);
  setTimeout(() => t.remove(), type === "error" ? 8000 : 3000);
}
