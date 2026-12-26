import qrcode from 'qrcode-generator';

export const ArtSVG = {
  dish(artType = 'generic', sizeClass = 'w-16 h-16') {
    const map = {
      cuy: `<svg viewBox="0 0 80 80" class="${sizeClass}" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="40" r="36" fill="#FEF3C7"/><circle cx="40" cy="40" r="30" fill="#FFFBEB" stroke="#D97706" stroke-width="2"/>
        <path d="M18 45C15 36 22 25 32 28C37 20 50 22 52 30C61 30 65 40 58 48C55 56 42 58 34 55C24 57 18 51 18 45Z" fill="#65A30D" opacity="0.85"/>
        <ellipse cx="30" cy="47" rx="9" ry="6" fill="#FBBF24" stroke="#B45309" stroke-width="1.5"/>
        <ellipse cx="48" cy="49" rx="8" ry="5.5" fill="#F59E0B" stroke="#B45309" stroke-width="1.5"/>
        <path d="M24 44C30 39 47 38 55 46C50 53 31 53 24 44Z" fill="#DC2626" opacity="0.88"/>
        <ellipse cx="40" cy="36" rx="16" ry="10" fill="#92400E" stroke="#78350F" stroke-width="1.8"/>
        <path d="M30 33C36 30 45 30 50 34" stroke="#FDE68A" stroke-width="2" stroke-linecap="round"/>
      </svg>`,
      pachamanca: `<svg viewBox="0 0 80 80" class="${sizeClass}" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="40" r="36" fill="#ECFCCB"/><circle cx="40" cy="40" r="30" fill="#F7FEE7" stroke="#65A30D" stroke-width="2"/>
        <path d="M16 48C18 32 32 22 54 24C62 34 62 50 48 58C32 62 18 56 16 48Z" fill="#4D7C0F"/>
        <circle cx="22" cy="52" r="5" fill="#57534E"/><circle cx="58" cy="50" r="5.5" fill="#44403C"/>
        <rect x="23" y="34" width="16" height="9" rx="4.5" transform="rotate(-18 23 34)" fill="#FACC15" stroke="#CA8A04" stroke-width="1.5"/>
        <ellipse cx="46" cy="38" rx="13" ry="8.5" fill="#7C2D12" stroke="#431407" stroke-width="1.5"/>
        <ellipse cx="38" cy="51" rx="8" ry="4.5" fill="#EA580C"/>
      </svg>`,
      caldo: `<svg viewBox="0 0 80 80" class="${sizeClass}" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="40" r="36" fill="#FEF9C3"/>
        <path d="M31 18C31 15 33 15 33 12M40 16C40 13 42 13 42 10M49 18C49 15 51 15 51 12" stroke="#D97706" stroke-width="2" stroke-linecap="round"/>
        <path d="M14 36H66C66 53 55 63 40 63C25 63 14 53 14 36Z" fill="#B45309"/>
        <ellipse cx="40" cy="36" rx="26" ry="9" fill="#FDE047" stroke="#92400E" stroke-width="2"/>
        <ellipse cx="34" cy="36" rx="9" ry="5" fill="#D97706"/>
        <ellipse cx="50" cy="36" rx="6" ry="4.5" fill="#FFFFFF"/><circle cx="50" cy="36" r="2.5" fill="#F59E0B"/>
      </svg>`,
      carne: `<svg viewBox="0 0 80 80" class="${sizeClass}" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="40" r="36" fill="#FFEDD5"/><circle cx="40" cy="40" r="30" fill="#FFFFFF" stroke="#EA580C" stroke-width="2"/>
        <path d="M22 38C22 28 34 23 47 26C58 28 62 39 54 47C45 55 22 50 22 38Z" fill="#9A3412" stroke="#7C2D12" stroke-width="1.8"/>
        <path d="M30 31L36 45M40 29L46 44M50 31L54 41" stroke="#431407" stroke-width="2" stroke-linecap="round"/>
        <circle cx="30" cy="53" r="3" fill="#FEF3C7" stroke="#D97706"/><circle cx="38" cy="55" r="3" fill="#FEF3C7" stroke="#D97706"/>
      </svg>`,
      generic: `<svg viewBox="0 0 80 80" class="${sizeClass}" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="40" r="36" fill="#F5F5F4"/><circle cx="40" cy="40" r="29" fill="#FFFFFF" stroke="#B45309" stroke-width="2"/>
        <path d="M23 44C23 33 31 26 40 26C49 26 57 33 57 44H23Z" fill="#D97706"/>
        <rect x="20" y="46" width="40" height="4" rx="2" fill="#78350F"/>
      </svg>`
    };
    return map[artType] || map.generic;
  },

  /** Genera un código QR estándar (ISO/IEC 18004) real y escaneable en SVG */
  qr(urlText, size = 148) {
    const qrGen = qrcode(0, 'M');
    qrGen.addData(String(urlText || 'https://mesaplaza.vercel.app'));
    qrGen.make();
    const count = qrGen.getModuleCount();
    let rects = '';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qrGen.isDark(r, c)) {
          rects += `<rect x="${c}" y="${r}" width="1.02" height="1.02" fill="#111827"/>`;
        }
      }
    }
    return `<svg viewBox="-3 -3 ${count + 6} ${count + 6}" width="${size}" height="${size}" class="bg-white rounded-xl border border-stone-200 p-1 shrink-0" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect x="-3" y="-3" width="${count + 6}" height="${count + 6}" fill="#ffffff"/>${rects}</svg>`;
  },

  tableIcon(status = 'FREE', num = 1) {
    const colors = {
      FREE: { top: '#ecfdf5', stroke: '#10b981', chair: '#a7f3d0', text: '#065f46' },
      OCCUPIED: { top: '#fef3c7', stroke: '#d97706', chair: '#fde68a', text: '#92400e' },
      PENDING_YAPE: { top: '#ede9fe', stroke: '#7c3aed', chair: '#ddd6fe', text: '#5b21b6' }
    }[status] || { top: '#f5f5f4', stroke: '#78716c', chair: '#e7e5e4', text: '#44403c' };

    return `<svg viewBox="0 0 84 68" class="w-16 h-14 mx-auto" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="29" y="3" width="26" height="8" rx="4" fill="${colors.chair}" stroke="${colors.stroke}" stroke-width="1.5"/>
      <rect x="29" y="57" width="26" height="8" rx="4" fill="${colors.chair}" stroke="${colors.stroke}" stroke-width="1.5"/>
      <rect x="5" y="21" width="8" height="26" rx="4" fill="${colors.chair}" stroke="${colors.stroke}" stroke-width="1.5"/>
      <rect x="71" y="21" width="8" height="26" rx="4" fill="${colors.chair}" stroke="${colors.stroke}" stroke-width="1.5"/>
      <rect x="17" y="15" width="50" height="38" rx="10" fill="${colors.top}" stroke="${colors.stroke}" stroke-width="2.2"/>
      <text x="42" y="39" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-weight="800" font-size="16" fill="${colors.text}">M${num}</text>
    </svg>`;
  }
};
