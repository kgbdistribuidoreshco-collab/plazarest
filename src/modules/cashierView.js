import { Utils } from '../utils/format.js';

export function renderCashierView(ctx) {
  const { erp, rest } = ctx;
  const openVisits = rest.visits.filter(v => v.status === 'OPEN');

  return `
    <div class="space-y-6 animate-in">
      <section class="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-4">
        <h2 class="text-base font-extrabold text-stone-900">Caja — Cuentas Abiertas por Cobrar</h2>
        ${openVisits.length === 0 ? `
          <p class="text-xs text-stone-400 text-center py-8 border border-dashed border-stone-200 rounded-2xl">No hay cuentas pendientes por cobrar.</p>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${openVisits.map(v => {
              const bill = erp.getVisitBill(rest.id, v.id);
              return `
                <div class="rounded-2xl border ${v.yapeNotified ? 'border-purple-300 bg-purple-50/20' : 'border-stone-200 bg-stone-50/50'} p-4 space-y-3 text-xs">
                  <div class="flex items-center justify-between">
                    <div>
                      <h3 class="font-extrabold text-sm text-stone-900">${Utils.escapeHTML(v.tableLabel)}</h3>
                      <p class="text-[11px] text-stone-500">${bill.activeLines.length} plato(s) en cuenta</p>
                    </div>
                    <div class="text-right">
                      <div class="text-lg font-extrabold text-stone-900">${Utils.formatSoles(bill.balanceCents)}</div>
                      ${v.yapeNotified ? '<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">Aviso Yape pendiente</span>' : ''}
                    </div>
                  </div>

                  <!-- Canje de Pase -->
                  ${!v.appliedPassCode ? `
                    <div class="flex gap-2">
                      <input data-pass-input="${v.id}" placeholder="Código pase (ej. PLZ-XXXX)" class="flex-1 px-2.5 py-1.5 rounded-xl border border-stone-300 bg-white uppercase"/>
                      <button data-apply-pass="${v.id}" class="px-3 py-1.5 rounded-xl bg-stone-800 text-white font-bold">Canjear</button>
                    </div>
                  ` : `<p class="text-emerald-700 font-bold">Pase ${v.appliedPassCode} aplicado (-${Utils.formatSoles(v.discountCents)})</p>`}

                  <!-- Cobro Efectivo o Yape -->
                  <div class="pt-2 border-t border-stone-200 space-y-2">
                    <div class="flex items-center gap-2">
                      <input type="number" step="0.50" data-cash-recv="${v.id}" value="${(bill.balanceCents / 100).toFixed(2)}" class="w-28 px-2.5 py-1.5 rounded-xl border border-stone-300 bg-white font-extrabold"/>
                      <button data-pay-cash="${v.id}" class="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold">Cobrar Efectivo</button>
                      <button data-pay-yape="${v.id}" class="py-2 px-3 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-extrabold">Confirmar Yape</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </section>

      <!-- Pases de Fidelización Emitidos -->
      <section class="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-3">
        <h3 class="text-sm font-extrabold text-stone-900">Pases de Fidelización Emitidos</h3>
        ${rest.passes.length === 0 ? `
          <p class="text-xs text-stone-400">Al cobrar una cuenta se emitirá automáticamente un pase de descuento para la próxima visita.</p>
        ` : `
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            ${rest.passes.slice().reverse().map(p => `
              <div class="p-3 rounded-xl border border-amber-200 bg-amber-50/40 flex items-center justify-between gap-2">
                <div>
                  <p class="font-extrabold text-stone-900">${p.code} <span class="text-amber-800">(-${Utils.formatSoles(p.discountCents)})</span></p>
                  <p class="text-[10px] text-stone-500">Mín: ${Utils.formatSoles(p.minSpendCents)} · Vence: ${p.expiresDateISO}</p>
                </div>
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${p.redeemedAt ? 'bg-stone-200 text-stone-600' : 'bg-emerald-100 text-emerald-800'}">${p.redeemedAt ? 'Canjeado' : 'Vigente'}</span>
              </div>
            `).join('')}
          </div>
        `}
      </section>
    </div>
  `;
}
