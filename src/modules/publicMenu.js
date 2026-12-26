import { Utils } from '../utils/format.js';
import { ArtSVG } from './svgArt.js';

export function renderPublicMenu(ctx) {
  const { erp, rest, ui } = ctx;
  const pub = erp.getMenuView(rest.id, false);
  const categories = ['Todas', ...new Set(pub.items.map(i => i.category))];
  const filtered = ui.publicCategory === 'Todas'
    ? pub.items
    : pub.items.filter(i => i.category === ui.publicCategory);

  const table = rest.tables.find(t => t.id === ui.selectedTableId) || rest.tables[0];
  const visit = table?.activeVisitId ? rest.visits.find(v => v.id === table.activeVisitId && v.status === 'OPEN') : null;
  const bill = visit ? erp.getVisitBill(rest.id, visit.id) : null;

  const cartEntries = Object.entries(ui.cart).filter(([, q]) => q > 0);
  const cartQty = cartEntries.reduce((s, [, q]) => s + q, 0);
  const cartTotalCents = cartEntries.reduce((s, [dishId, q]) => {
    const it = pub.items.find(x => x.dishId === dishId);
    return s + (it ? it.priceCents * q : 0);
  }, 0);

  return `
    <div class="max-w-3xl mx-auto space-y-6 pb-28 animate-in">
      <!-- Portada Editorial -->
      <section class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-stone-900 via-amber-950 to-stone-900 text-white p-6 sm:p-8 shadow-xl">
        <div class="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="space-y-1.5">
            <span class="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30">
              Carta Digital en Vivo · Rev. ${pub.revision}
            </span>
            <h1 class="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-white">${Utils.escapeHTML(rest.profile.name)}</h1>
            <p class="text-xs sm:text-sm text-amber-100/80">${Utils.escapeHTML(rest.profile.location)}${rest.profile.phone ? ` · Tel. ${Utils.escapeHTML(rest.profile.phone)}` : ''}</p>
          </div>
          <div class="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-3 text-xs min-w-[190px]">
            <div class="flex items-center justify-between mb-1">
              <span class="text-[10px] uppercase tracking-wider text-amber-200 font-bold">Tu Mesa</span>
              ${ui.qrLockedTableId ? '<span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/30 text-emerald-200">✓ QR Exacto</span>' : ''}
            </div>
            ${ui.qrLockedTableId ? `
              <div class="text-base font-extrabold text-white">${Utils.escapeHTML(table.label)}</div>
              <p class="text-[10px] text-amber-100/75">Vinculada al escanear el QR</p>
            ` : `
              <select id="public-table-select" class="w-full mt-0.5 px-2.5 py-1.5 rounded-xl bg-stone-900/80 border border-white/20 text-white font-bold text-xs">
                ${rest.tables.map(t => `<option value="${t.id}" ${t.id === table.id ? 'selected' : ''}>${Utils.escapeHTML(t.label)}</option>`).join('')}
              </select>
            `}
          </div>
        </div>
      </section>

      <!-- Filtros por Categoría -->
      <div class="flex items-center gap-2 overflow-x-auto pb-1">
        ${categories.map(cat => `
          <button data-pub-cat="${Utils.escapeHTML(cat)}" class="px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition border ${
            ui.publicCategory === cat
              ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
              : 'bg-white text-stone-700 border-stone-200 hover:border-amber-400'
          }">${Utils.escapeHTML(cat)}</button>
        `).join('')}
      </div>

      <!-- Listado de Platos -->
      <section class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${filtered.map(item => {
          const qty = ui.cart[item.dishId] || 0;
          return `
            <article class="bg-white rounded-2xl border ${item.soldOut ? 'border-stone-200 opacity-70' : 'border-stone-200/90 hover:border-amber-400'} shadow-sm p-4 flex flex-col justify-between gap-3 transition">
              <div class="flex items-start gap-3">
                ${ArtSVG.dish(item.artType, 'w-16 h-16 shrink-0')}
                <div class="min-w-0 flex-1">
                  <div class="flex items-start justify-between gap-2">
                    <h3 class="font-extrabold text-sm text-stone-900 leading-snug">${Utils.escapeHTML(item.name)}</h3>
                    <span class="font-extrabold text-sm text-amber-800 whitespace-nowrap">${Utils.formatSoles(item.priceCents)}</span>
                  </div>
                  <p class="text-[11px] text-stone-500 mt-1 line-clamp-2">${Utils.escapeHTML(item.description)}</p>
                </div>
              </div>
              <div class="flex items-center justify-between pt-2 border-t border-stone-100">
                ${item.soldOut
                  ? '<span class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-rose-100 text-rose-700">Agotado hoy</span>'
                  : `<span class="text-[11px] font-bold text-emerald-700">Disponible (${item.possiblePortions})</span>`
                }
                ${!item.soldOut ? `
                  <div class="flex items-center gap-1.5">
                    ${qty > 0 ? `
                      <button data-cart-dec="${item.dishId}" class="w-8 h-8 rounded-xl bg-stone-100 hover:bg-stone-200 font-extrabold text-stone-800">−</button>
                      <span class="w-6 text-center text-xs font-extrabold">${qty}</span>
                    ` : ''}
                    <button data-cart-inc="${item.dishId}" class="px-3 h-8 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold transition">
                      ${qty > 0 ? '+' : 'Agregar'}
                    </button>
                  </div>
                ` : ''}
              </div>
            </article>
          `;
        }).join('')}
      </section>

      <!-- Estado de tu Pedido Actual en la Mesa -->
      ${bill ? `
        <section class="bg-white rounded-2xl border border-amber-300 shadow-sm p-4 sm:p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">Tu Cuenta en Vivo · ${Utils.escapeHTML(table.label)}</span>
              <h3 class="text-sm font-extrabold text-stone-900">Seguimiento de tus platos</h3>
            </div>
            <div class="text-right">
              <div class="text-lg font-extrabold text-stone-900">${Utils.formatSoles(bill.balanceCents)}</div>
              ${visit.yapeNotified ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">Aviso Yape enviado</span>' : ''}
            </div>
          </div>
          <div class="space-y-1.5">
            ${bill.activeLines.map(l => {
              const badge = {
                PENDING: 'bg-amber-100 text-amber-900',
                IN_PREP: 'bg-sky-100 text-sky-900',
                READY: 'bg-emerald-100 text-emerald-900',
                DELIVERED: 'bg-stone-100 text-stone-600'
              }[l.status] || 'bg-stone-100 text-stone-700';
              const label = { PENDING: 'En espera', IN_PREP: 'Cocinando', READY: '¡Listo!', DELIVERED: 'Entregado' }[l.status] || l.status;
              return `
                <div class="flex items-center justify-between text-xs py-1.5 border-b border-stone-100 last:border-0">
                  <span class="font-semibold text-stone-800">${Utils.escapeHTML(l.dishName)}</span>
                  <div class="flex items-center gap-2">
                    <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${badge}">${label}</span>
                    <span class="font-bold text-stone-700">${Utils.formatSoles(l.unitPriceCents)}</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
          ${!visit.yapeNotified ? `
            <button id="btn-public-yape" data-visit-id="${visit.id}" class="w-full py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-extrabold transition">
              Avisar pago con Yape a Caja
            </button>
          ` : ''}
        </section>
      ` : ''}

      <!-- Barra Flotante del Carrito -->
      ${cartQty > 0 ? `
        <div class="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-2rem)] max-w-2xl bg-stone-900 text-white rounded-2xl shadow-2xl border border-stone-700 p-3.5 flex items-center justify-between gap-3">
          <div>
            <p class="text-[11px] text-amber-300 font-bold">${Utils.escapeHTML(table.label)} · ${cartQty} plato(s)</p>
            <p class="text-base font-extrabold">${Utils.formatSoles(cartTotalCents)}</p>
          </div>
          <div class="flex items-center gap-2">
            <button id="btn-clear-cart" class="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-bold text-stone-300">Vaciar</button>
            <button id="btn-send-public-order" class="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-extrabold shadow-md">
              Enviar Pedido a Cocina
            </button>
          </div>
        </div>
      ` : ''}

      <!-- Pie de página discreto con el candadito escondido -->
      <footer class="pt-6 border-t border-stone-200/80 flex items-center justify-between text-[11px] text-stone-400">
        <span>${Utils.escapeHTML(rest.profile.name)} · ${Utils.escapeHTML(rest.profile.location)}</span>
        <button id="btn-secret-lock" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 transition" title="Acceso Administración (ERP)">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
          <span class="sr-only">Admin ERP</span>
        </button>
      </footer>
    </div>
  `;
}
