import { Utils } from '../utils/format.js';
import { ArtSVG } from './svgArt.js';

export function renderTablesQrView(ctx) {
  const { erp, rest, ui } = ctx;
  const selTable = rest.tables.find(t => t.id === ui.selectedTableId) || rest.tables[0];
  const pub = erp.getMenuView(rest.id, false);

  return `
    <div class="space-y-6 animate-in">
      <!-- Plano de Mesas + Botones QR -->
      <section class="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-extrabold text-stone-900">Salón y Generador de QR por Mesa</h2>
            <p class="text-xs text-stone-500">Cada mesa tiene su QR único y exacto para evitar pedidos cruzados.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button id="btn-add-table" class="px-3.5 py-2 rounded-xl bg-stone-900 text-white text-xs font-extrabold">+ Agregar Mesa</button>
            <button id="btn-print-all-qrs" class="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-extrabold">Imprimir Hoja de todos los QR</button>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          ${rest.tables.map(t => {
            const v = t.activeVisitId ? rest.visits.find(x => x.id === t.activeVisitId && x.status === 'OPEN') : null;
            const status = !v ? 'FREE' : (v.yapeNotified ? 'PENDING_YAPE' : 'OCCUPIED');
            const selected = t.id === selTable.id;
            return `
              <button data-select-table="${t.id}" class="p-3 rounded-2xl border-2 text-center transition ${
                selected ? 'border-amber-600 bg-amber-50/40 shadow-sm' : 'border-stone-200 bg-white hover:border-stone-300'
              }">
                ${ArtSVG.tableIcon(status, t.number)}
                <p class="font-extrabold text-xs text-stone-900 mt-1">${Utils.escapeHTML(t.label)}</p>
                <p class="text-[10px] font-bold ${status === 'FREE' ? 'text-emerald-700' : status === 'PENDING_YAPE' ? 'text-purple-700' : 'text-amber-800'}">
                  ${status === 'FREE' ? 'Libre' : status === 'PENDING_YAPE' ? 'Aviso Yape' : 'Ocupada'}
                </p>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      <!-- Detalle de Mesa Seleccionada: QR + Pedido Verbal -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <!-- Tarjeta QR de la Mesa -->
        <section class="lg:col-span-5 bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-4 text-center">
          <h3 class="text-sm font-extrabold text-stone-900">Código QR Exclusivo · ${Utils.escapeHTML(selTable.label)}</h3>
          <div class="flex justify-center">
            ${ArtSVG.qr(erp.getTableQRUrl(rest.id, selTable), 176)}
          </div>
          <p class="text-[10px] text-stone-500 break-all bg-stone-50 p-2 rounded-xl border border-stone-200">${Utils.escapeHTML(erp.getTableQRUrl(rest.id, selTable))}</p>
          <div class="grid grid-cols-2 gap-2 text-xs">
            <button data-copy-qr="${selTable.id}" class="py-2 rounded-xl bg-stone-100 hover:bg-stone-200 font-bold text-stone-800">Copiar Link</button>
            <button data-dl-qr="${selTable.id}" class="py-2 rounded-xl bg-stone-900 hover:bg-stone-800 font-bold text-white">Bajar SVG</button>
            <button data-test-qr="${selTable.id}" class="col-span-2 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 font-extrabold text-stone-950">
              Probar QR de ${Utils.escapeHTML(selTable.label)} como Comensal
            </button>
            ${!selTable.activeVisitId && rest.tables.length > 1 ? `
              <button data-remove-table="${selTable.id}" class="col-span-2 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 font-bold">Eliminar ${Utils.escapeHTML(selTable.label)}</button>
            ` : ''}
          </div>
        </section>

        <!-- Toma de Pedido Verbal (Mozo / Propietario) -->
        <section class="lg:col-span-7 bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-3">
          <h3 class="text-sm font-extrabold text-stone-900">Tomar Pedido de Palabra para ${Utils.escapeHTML(selTable.label)}</h3>
          <p class="text-[11px] text-stone-500">Para clientes con carta física o sin celular. Entra a la misma cola de cocina y descuenta los mismos insumos.</p>
          <div class="space-y-2 max-h-72 overflow-y-auto pr-1">
            ${pub.items.map(it => {
              const q = ui.staffCart[it.dishId] || 0;
              return `
                <div class="p-2.5 rounded-xl border border-stone-200 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p class="font-bold text-stone-900">${Utils.escapeHTML(it.name)}</p>
                    <p class="text-[11px] text-stone-500">${Utils.formatSoles(it.priceCents)} · ${it.soldOut ? '<span class="text-rose-600 font-bold">Agotado</span>' : `Disp: ${it.possiblePortions}`}</p>
                  </div>
                  ${!it.soldOut ? `
                    <div class="flex items-center gap-1.5">
                      <button data-scart-dec="${it.dishId}" class="w-7 h-7 rounded-lg bg-stone-100 font-extrabold">−</button>
                      <span class="w-5 text-center font-extrabold">${q}</span>
                      <button data-scart-inc="${it.dishId}" class="w-7 h-7 rounded-lg bg-amber-600 text-white font-extrabold">+</button>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
          <button id="btn-submit-staff-order" class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">
            Confirmar Pedido Verbal en ${Utils.escapeHTML(selTable.label)}
          </button>
        </section>
      </div>
    </div>
  `;
}
