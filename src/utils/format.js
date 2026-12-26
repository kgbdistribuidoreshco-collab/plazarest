/** Utilidades de formato monetario exacto en céntimos, fechas y seguridad HTML */
export const Utils = {
  toCents(soles) {
    const n = Number(soles);
    if (!Number.isFinite(n)) return 0;
    return Math.round(n * 100);
  },

  formatSoles(cents) {
    const val = (Math.round(Number(cents) || 0) / 100).toFixed(2);
    return `S/ ${val}`;
  },

  formatQty(qty, unit) {
    const n = Number(qty) || 0;
    if (unit === 'g' && Math.abs(n) >= 1000) {
      const kg = (n / 1000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
      return `${kg} kg`;
    }
    if (unit === 'ml' && Math.abs(n) >= 1000) {
      const lt = (n / 1000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
      return `${lt} L`;
    }
    return `${Number(n.toFixed(2))} ${unit}`;
  },

  escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  uid(prefix = 'id') {
    return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
  },

  dateISO(dayOffset = 0) {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  timeShort(ts) {
    const d = new Date(ts || Date.now());
    return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
  },

  copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    document.body.removeChild(ta);
  }
};
