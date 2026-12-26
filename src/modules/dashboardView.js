import { Utils } from '../utils/format.js';
import { ArtSVG } from './svgArt.js';

export function getDashboardRange(ui) {
  const today = Utils.dateISO(0);
  if (ui.dashPreset === 'TODAY') return { start: today, end: today, groupBy: 'day', label: 'Hoy (1 día)' };
  if (ui.dashPreset === 'TWO_DAYS') return { start: Utils.dateISO(-1), end: today, groupBy: 'day', label: 'Últimos 2 días' };
  if (ui.dashPreset === 'SEVEN_DAYS') return { start: Utils.dateISO(-6), end: today, groupBy: 'day', label: 'Últimos 7 días' };
  if (ui.dashPreset === 'MONTH') return { start: `${today.slice(0, 7)}-01`, end: today, groupBy: 'day', label: `Este Mes (${today.slice(0, 7)})` };
  if (ui.dashPreset === 'YEAR') return { start: `${today.slice(0, 4)}-01-01`, end: today, groupBy: 'month', label: `Este Año (${today.slice(0, 4)})` };
  const s = ui.dashStartDate || today;
  const e = ui.dashEndDate || today;
  const diff = Math.abs((new Date(`${e}T12:00:00`) - new Date(`${s}T12:00:00`)) / 86400000);
  return { start: s <= e ? s : e, end: s <= e ? e : s, groupBy: diff > 45 ? 'month' : 'day', label: `${s} al ${e}` };
}

function fmtBucket(key, groupBy) {
  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const m = Number(key.slice(5, 7)) - 1;
  return groupBy === 'month' ? `${months[m] || key} ${key.slice(2, 4)}` : `${key.slice(8, 10)} ${months[m] || ''}`;
}

function renderChartSVG(series, groupBy) {
  if (!series.length) return '<p class="text-xs text-stone-400 text-center py-8">Sin movimientos en este rango.</p>';
  let vis = series;
  if (groupBy === 'day' && series.length > 14) {
    const active = series.filter(b => b.revenueCents > 0 || b.expensesCents > 0);
    vis = active.length >= 2 ? active.slice(-14) : series.slice(-14);
  }
  const maxVal = Math.max(1000, ...vis.map(b => Math.max(b.revenueCents, b.expensesCents, Math.max(0, b.netProfitCents))));
  const W = 660, H = 210, padL = 54, padR = 14, padT = 16, padB = 34;
  const cw = W - padL - padR, ch = H - padT - padB;
  const step = cw / vis.length;
  const bw = Math.min(18, Math.max(6, (step * 0.7) / 3));

  const grid = [0, 0.25, 0.5, 0.75, 1].map(p => {
    const y = padT + ch * (1 - p);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#e7e5e4" stroke-dasharray="3 3"/>
      <text x="${padL - 8}" y="${y + 3}" text-anchor="end" font-size="10" fill="#78716c">S/ ${Math.round((maxVal * p) / 100)}</text>`;
  }).join('');

  const bars = vis.map((b, i) => {
    const cx = padL + i * step + step / 2;
    const hR = (b.revenueCents / maxVal) * ch;
    const hE = (b.expensesCents / maxVal) * ch;
    const hN = (Math.max(0, b.netProfitCents) / maxVal) * ch;
    return `<g>
      <rect x="${cx - bw * 1.5 - 2}" y="${padT + ch - hR}" width="${bw}" height="${Math.max(1, hR)}" rx="3" fill="#059669"><title>Vendido: ${Utils.formatSoles(b.revenueCents)}</title></rect>
      <rect x="${cx - bw * 0.5}" y="${padT + ch - hE}" width="${bw}" height="${Math.max(1, hE)}" rx="3" fill="#e11d48"><title>Gastado: ${Utils.formatSoles(b.expensesCents)}</title></rect>
      <rect x="${cx + bw * 0.5 + 2}" y="${padT + ch - hN}" width="${bw}" height="${Math.max(1, hN)}" rx="3" fill="#d97706"><title>Ganancia: ${Utils.formatSoles(b.netProfitCents)}</title></rect>
      <text x="${cx}" y="${H - 12}" text-anchor="middle" font-size="10" font-weight="600" fill="#57534e">${fmtBucket(b.key, groupBy)}</text>
    </g>`;
  }).join('');

  return `
    <div class="w-full overflow-x-auto">
      <svg viewBox="0 0 ${W} ${H}" class="w-full min-w-[440px] h-auto">${grid}<line x1="${padL}" y1="${padT + ch}" x2="${W - padR}" y2="${padT + ch}" stroke="#a8a29e"/>${bars}</svg>
    </div>
    <div class="flex flex-wrap justify-center gap-4 text-[11px] font-bold text-stone-600 mt-1">
      <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded bg-emerald-600 inline-block"></span>Vendido</span>
      <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded bg-rose-600 inline-block"></span>Gastado</span>
      <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded bg-amber-600 inline-block"></span>Ganancia Neta</span>
    </div>`;
}

export function renderDashboardView(ctx) {
  const { erp, rest, ui } = ctx;
  const range = getDashboardRange(ui);
  const fin = erp.getFinancialDashboard(rest.id, { startDateISO: range.start, endDateISO: range.end, groupBy: range.groupBy });
  const pot = erp.getPotentialEarnings(rest.id);
  const presets = [
    { id: 'TODAY', label: 'Hoy (1 día)' },
    { id: 'TWO_DAYS', label: '2 Días' },
    { id: 'SEVEN_DAYS', label: '7 Días' },
    { id: 'MONTH', label: 'Este Mes' },
    { id: 'YEAR', label: 'Este Año' }
  ];

  return `
    <div class="space-y-6 animate-in">
      <section class="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 sm:p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="text-[10px] font-extrabold uppercase tracking-widest text-amber-700">Dashboard Financiero</span>
            <h2 class="text-lg font-extrabold text-stone-900">Ventas, Gastos y Ganancias</h2>
          </div>
          <div class="flex flex-wrap gap-2">
            <button id="btn-open-new-expense" class="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-rose-600 text-white hover:bg-rose-700">+ Registrar Otro Gasto</button>
            ${fin.hasDemoData
              ? '<button id="btn-clear-demo-finance" class="px-3 py-2 rounded-xl text-xs font-bold bg-stone-100 text-stone-700 border border-stone-300">Limpiar Ejemplo</button>'
              : '<button id="btn-seed-demo-finance" class="px-3 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-900 border border-amber-300">Ver Ejemplo (Día / Mes / Año)</button>'
            }
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100">
          <div class="flex flex-wrap gap-1.5">
            ${presets.map(p => `
              <button data-dash-preset="${p.id}" class="px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                ui.dashPreset === p.id ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'
              }">${p.label}</button>
            `).join('')}
          </div>
          <div class="flex items-center gap-2 text-xs">
            <input type="date" id="dash-start-date" value="${range.start}" class="px-2.5 py-1.5 rounded-xl border border-stone-300 font-semibold"/>
            <span>a</span>
            <input type="date" id="dash-end-date" value="${range.end}" class="px-2.5 py-1.5 rounded-xl border border-stone-300 font-semibold"/>
          </div>
        </div>
      </section>

      <!-- 4 KPIs -->
      <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white rounded-2xl border border-emerald-200 p-4 space-y-1">
          <span class="text-[11px] font-extrabold uppercase text-emerald-700">Vendido al Cliente</span>
          <div class="text-2xl font-extrabold text-stone-900">${Utils.formatSoles(fin.totalRevenueCents)}</div>
          <p class="text-[11px] text-stone-500">Efec: ${Utils.formatSoles(fin.cashRevenueCents)} · Yape: ${Utils.formatSoles(fin.yapeRevenueCents)}</p>
          ${fin.openTablesPendingCents > 0 ? `<p class="text-[11px] font-bold text-amber-800">+ ${Utils.formatSoles(fin.openTablesPendingCents)} en ${fin.openTablesCount} mesa(s)</p>` : ''}
        </div>
        <div class="bg-white rounded-2xl border border-rose-200 p-4 space-y-1">
          <span class="text-[11px] font-extrabold uppercase text-rose-700">Gastado en Periodo</span>
          <div class="text-2xl font-extrabold text-rose-700">${Utils.formatSoles(fin.totalExpensesCents)}</div>
          <p class="text-[11px] text-stone-500">Compras: ${Utils.formatSoles(fin.purchasesExpensesCents)} · Otros: ${Utils.formatSoles(fin.otherExpensesCents)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-amber-300 bg-amber-50/30 p-4 space-y-1">
          <span class="text-[11px] font-extrabold uppercase text-amber-800">Ganancia Neta</span>
          <div class="text-2xl font-extrabold ${fin.netProfitCents >= 0 ? 'text-amber-900' : 'text-rose-700'}">${Utils.formatSoles(fin.netProfitCents)}</div>
          <p class="text-[11px] text-stone-600">Solo platos (Venta−Receta): <strong>${Utils.formatSoles(fin.grossProfitCents)}</strong></p>
        </div>
        <div class="bg-gradient-to-br from-stone-900 to-amber-950 text-white rounded-2xl p-4 space-y-1">
          <span class="text-[11px] font-extrabold uppercase text-amber-300">Se Puede Ganar (Stock Hoy)</span>
          <div class="text-2xl font-extrabold text-emerald-300">${Utils.formatSoles(pot.totalPotentialProfitCents)}</div>
          <p class="text-[11px] text-stone-300">Venta posible: ${Utils.formatSoles(pot.totalPotentialRevenueCents)} (${pot.totalPortions} platos)</p>
        </div>
      </section>

      <!-- Gráfico + Proyección -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section class="lg:col-span-7 bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-3">
          <h3 class="text-sm font-extrabold text-stone-900">Evolución (${Utils.escapeHTML(range.label)})</h3>
          ${renderChartSVG(fin.series, range.groupBy)}
        </section>
        <section class="lg:col-span-5 bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-3">
          <h3 class="text-sm font-extrabold text-stone-900">Desglose por ${range.groupBy === 'month' ? 'Mes' : 'Día'}</h3>
          <div class="max-h-64 overflow-y-auto">
            <table class="w-full text-xs">
              <thead><tr class="border-b text-[10px] text-stone-500 uppercase"><th class="py-1.5 text-left">Fecha</th><th class="py-1.5 text-right">Vendido</th><th class="py-1.5 text-right">Gastado</th><th class="py-1.5 text-right">Ganancia</th></tr></thead>
              <tbody class="divide-y divide-stone-100">
                ${[...fin.series].reverse().filter(b => b.revenueCents > 0 || b.expensesCents > 0 || fin.series.length <= 7).map(b => `
                  <tr>
                    <td class="py-1.5 font-bold">${fmtBucket(b.key, range.groupBy)}</td>
                    <td class="py-1.5 text-right text-emerald-700 font-semibold">${Utils.formatSoles(b.revenueCents)}</td>
                    <td class="py-1.5 text-right text-rose-700 font-semibold">${Utils.formatSoles(b.expensesCents)}</td>
                    <td class="py-1.5 text-right font-extrabold ${b.netProfitCents >= 0 ? 'text-amber-800' : 'text-rose-700'}">${Utils.formatSoles(b.netProfitCents)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <!-- Proyección con Stock Actual -->
      <section class="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-3">
        <h3 class="text-sm font-extrabold text-stone-900">Lo que Puedes Ganar con tu Stock Disponible Hoy</h3>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead><tr class="border-b text-[10px] text-stone-500 uppercase">
              <th class="py-2">Plato</th><th class="py-2 text-right">Alcanza</th><th class="py-2 text-right">Precio</th><th class="py-2 text-right">Costo</th><th class="py-2 text-right">Ganas x Plato</th><th class="py-2 text-right">Ganancia Total</th>
            </tr></thead>
            <tbody class="divide-y divide-stone-100">
              ${pot.dishes.map(d => `
                <tr>
                  <td class="py-2 font-bold flex items-center gap-2">${ArtSVG.dish(d.artType, 'w-7 h-7')}<span>${Utils.escapeHTML(d.name)}</span></td>
                  <td class="py-2 text-right font-extrabold">${d.possiblePortions}</td>
                  <td class="py-2 text-right">${Utils.formatSoles(d.priceCents)}</td>
                  <td class="py-2 text-right text-stone-500">${Utils.formatSoles(d.costCents)}</td>
                  <td class="py-2 text-right font-bold text-emerald-700">${Utils.formatSoles(d.unitProfitCents)}</td>
                  <td class="py-2 text-right font-extrabold text-amber-800">${Utils.formatSoles(d.potentialProfitCents)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}
