import { Utils } from '../utils/format.js';

export function renderKitchenView(ctx) {
  const { rest } = ctx;
  const activeOrders = rest.orders.filter(o => o.lines.some(l => ['PENDING', 'IN_PREP', 'READY'].includes(l.status)));

  return `
    <div class="space-y-6 animate-in">
      <section class="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-base font-extrabold text-stone-900">Cola de Cocina (Entregas Parciales)</h2>
            <p class="text-xs text-stone-500">Al iniciar preparación se descuenta el stock físico; al cancelar antes de iniciar se libera la reserva.</p>
          </div>
          <span class="text-xs font-extrabold px-3 py-1 rounded-full bg-amber-100 text-amber-900">${activeOrders.length} pedido(s) activos</span>
        </div>

        ${activeOrders.length === 0 ? `
          <p class="text-xs text-stone-400 text-center py-10 border border-dashed border-stone-200 rounded-2xl">No hay platos pendientes en cocina.</p>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            ${activeOrders.map(o => `
              <div class="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 space-y-3">
                <div class="flex items-center justify-between border-b border-stone-200 pb-2">
                  <div>
                    <span class="font-extrabold text-sm text-stone-900">${o.publicCode}</span>
                    <span class="ml-1.5 text-xs font-bold text-amber-800">${Utils.escapeHTML(o.tableLabel)}</span>
                  </div>
                  <span class="text-[10px] font-bold text-stone-500">${Utils.timeShort(o.createdAt)} · ${o.origin}</span>
                </div>
                <div class="space-y-2">
                  ${o.lines.filter(l => l.status !== 'DELIVERED' && l.status !== 'CANCELLED').map(l => `
                    <div class="bg-white p-2.5 rounded-xl border border-stone-200 space-y-2 text-xs">
                      <div class="flex items-center justify-between">
                        <span class="font-extrabold text-stone-900">${Utils.escapeHTML(l.dishName)}</span>
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100">${l.status}</span>
                      </div>
                      <div class="flex flex-wrap gap-1.5">
                        ${l.status === 'PENDING' ? `
                          <button data-k-act="IN_PREP" data-oid="${o.id}" data-lid="${l.lineId}" class="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-bold">Cocinar</button>
                          <button data-k-act="CANCELLED" data-oid="${o.id}" data-lid="${l.lineId}" class="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 font-bold">Cancelar</button>
                        ` : ''}
                        ${l.status === 'IN_PREP' ? `
                          <button data-k-act="READY" data-oid="${o.id}" data-lid="${l.lineId}" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">Marcar Listo</button>
                        ` : ''}
                        ${l.status === 'READY' ? `
                          <button data-k-act="DELIVERED" data-oid="${o.id}" data-lid="${l.lineId}" class="px-2.5 py-1 rounded-lg bg-stone-900 text-white font-bold">Entregado</button>
                        ` : ''}
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </section>
    </div>
  `;
}
