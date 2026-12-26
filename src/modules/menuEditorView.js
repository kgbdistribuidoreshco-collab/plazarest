import { Utils } from '../utils/format.js';
import { ArtSVG } from './svgArt.js';

export function renderMenuEditorView(ctx) {
  const { erp, rest, ui } = ctx;
  const full = erp.getMenuView(rest.id, true);
  const visible = full.items.filter(i => i.visible);

  return `
    <div class="space-y-6 animate-in">
      <!-- Ficha del Negocio -->
      <section class="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-3 no-print">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-base font-extrabold text-stone-900">Ficha del Restaurante y Publicación</h2>
          <button id="btn-publish-menu" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">
            Publicar Carta a las ${rest.tables.length} Mesas (Rev. ${full.revision})
          </button>
        </div>
        <form id="form-profile" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
          <div>
            <label class="block font-bold text-stone-700 mb-1">Nombre</label>
            <input name="name" value="${Utils.escapeHTML(rest.profile.name)}" class="w-full px-3 py-2 rounded-xl border border-stone-300 font-semibold"/>
          </div>
          <div>
            <label class="block font-bold text-stone-700 mb-1">Ubicación</label>
            <input name="location" value="${Utils.escapeHTML(rest.profile.location)}" class="w-full px-3 py-2 rounded-xl border border-stone-300"/>
          </div>
          <div>
            <label class="block font-bold text-stone-700 mb-1">Teléfono</label>
            <input name="phone" value="${Utils.escapeHTML(rest.profile.phone)}" class="w-full px-3 py-2 rounded-xl border border-stone-300"/>
          </div>
          <div>
            <label class="block font-bold text-stone-700 mb-1">URL Pública Vercel (para QR)</label>
            <input name="publicBaseUrl" value="${Utils.escapeHTML(rest.profile.publicBaseUrl)}" placeholder="https://tu-local.vercel.app" class="w-full px-3 py-2 rounded-xl border border-stone-300"/>
          </div>
          <button type="submit" class="py-2 rounded-xl bg-stone-900 text-white font-extrabold">Guardar Ficha</button>
        </form>
      </section>

      <!-- Editor de Precios y Visibilidad -->
      <section class="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-3 no-print">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-extrabold text-stone-900">Platos en la Carta</h3>
          <button id="btn-open-new-dish-2" class="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-extrabold">+ Nuevo Plato</button>
        </div>
        <div class="space-y-2">
          ${full.items.map(it => `
            <div class="p-3 rounded-xl border border-stone-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div class="flex items-center gap-2.5">
                ${ArtSVG.dish(it.artType, 'w-10 h-10')}
                <div>
                  <p class="font-extrabold text-stone-900">${Utils.escapeHTML(it.name)}</p>
                  <p class="text-[11px] text-stone-500">${it.soldOut ? 'Agotado en almacén' : `Stock para ${it.possiblePortions} plato(s)`}</p>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-stone-500 font-bold">S/</span>
                <input type="number" step="0.50" min="1" data-price-dish="${it.dishId}" value="${(it.priceCents / 100).toFixed(2)}" class="w-24 px-2.5 py-1.5 rounded-xl border border-stone-300 font-extrabold text-right"/>
                <button data-toggle-vis="${it.dishId}" class="px-3 py-1.5 rounded-xl font-bold border ${it.visible ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-stone-100 text-stone-500 border-stone-300'}">
                  ${it.visible ? 'Visible' : 'Oculto'}
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- Vista Previa e Impresión de Carta Física -->
      <section class="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2 no-print">
          <h3 class="text-sm font-extrabold text-stone-900">Carta Física Imprimible</h3>
          <div class="flex flex-wrap gap-2 text-xs">
            <button id="btn-toggle-bw" class="px-3 py-1.5 rounded-xl font-bold border ${ui.printBW ? 'bg-stone-900 text-white' : 'bg-stone-50 text-stone-700 border-stone-300'}">
              ${ui.printBW ? 'Modo B&N Económico ✓' : 'A Color'}
            </button>
            <button id="btn-print-menu" class="px-4 py-1.5 rounded-xl bg-amber-600 text-white font-extrabold">Imprimir Carta</button>
          </div>
        </div>

        <div id="print-menu-area" class="border border-stone-300 rounded-2xl p-6 sm:p-8 bg-[#fffdf9] ${ui.printBW ? 'bw-print-mode' : ''}">
          <div class="text-center border-b-2 border-stone-800 pb-4 mb-5">
            <h2 class="font-serif text-3xl font-bold text-stone-900">${Utils.escapeHTML(rest.profile.name)}</h2>
            <p class="text-xs uppercase tracking-widest text-stone-600 mt-1">${Utils.escapeHTML(rest.profile.location)}${rest.profile.phone ? ` · Tel. ${Utils.escapeHTML(rest.profile.phone)}` : ''}</p>
          </div>
          <div class="space-y-4">
            ${visible.map(it => `
              <div class="print-avoid-break flex items-baseline justify-between gap-4 border-b border-dashed border-stone-300 pb-2.5">
                <div class="min-w-0">
                  <h4 class="font-serif font-bold text-base text-stone-900">${Utils.escapeHTML(it.name)} ${it.soldOut ? '<span class="text-xs font-sans font-extrabold uppercase text-rose-700">[Agotado]</span>' : ''}</h4>
                  <p class="text-xs text-stone-600">${Utils.escapeHTML(it.description)}</p>
                </div>
                <span class="price-nowrap font-extrabold text-base text-stone-900">${Utils.formatSoles(it.priceCents)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </section>
    </div>
  `;
}
