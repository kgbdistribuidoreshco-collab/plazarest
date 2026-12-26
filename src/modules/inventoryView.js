import { Utils } from '../utils/format.js';
import { ArtSVG } from './svgArt.js';

export function renderInventoryView(ctx) {
  const { erp, rest, ui } = ctx;
  const carnes = rest.inventory.filter(i => i.category === 'CARNE');
  const presas = rest.inventory.filter(i => i.category === 'PRESA');
  const filteredInv = ui.invFilter === 'ALL'
    ? rest.inventory
    : rest.inventory.filter(i => i.category === ui.invFilter);

  return `
    <div class="space-y-6 animate-in">
      <!-- Paso 1 y Paso 2 -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Registrar Compra -->
        <section class="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-3">
          <div class="flex items-center justify-between">
            <div>
              <span class="text-[10px] font-extrabold uppercase text-amber-700">Paso 1</span>
              <h2 class="text-base font-extrabold text-stone-900">Registrar Compra al Stock</h2>
            </div>
            <button id="btn-open-new-inv" class="px-3 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-extrabold">+ Nuevo Ingrediente</button>
          </div>
          <form id="form-purchase" class="space-y-3 text-xs">
            <div>
              <label class="block font-bold text-stone-700 mb-1">Ingrediente (carnes, aves, lechuga, coliflor, avena...)</label>
              <select name="itemId" class="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white font-semibold">
                ${rest.inventory.map(i => `<option value="${i.id}">${Utils.escapeHTML(i.name)} (Stock: ${Utils.formatQty(erp.getAvailableQty(i), i.unit)})</option>`).join('')}
              </select>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-stone-700 mb-1">Cantidad comprada</label>
                <input name="qty" type="number" step="0.01" min="0.01" value="5" required class="w-full px-3 py-2 rounded-xl border border-stone-300 font-bold"/>
              </div>
              <div>
                <label class="block font-bold text-stone-700 mb-1">Pagado en total (S/)</label>
                <input name="totalSoles" type="number" step="0.10" min="0" value="110.00" required class="w-full px-3 py-2 rounded-xl border border-stone-300 font-bold"/>
              </div>
            </div>
            <button type="submit" class="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold">Guardar Compra</button>
          </form>
        </section>

        <!-- Sacar Presas a Criterio del Dueño -->
        <section class="bg-white rounded-2xl border border-amber-300 bg-amber-50/20 shadow-sm p-5 space-y-3">
          <div>
            <span class="text-[10px] font-extrabold uppercase text-amber-800">Paso 2 · Control del Dueño</span>
            <h2 class="text-base font-extrabold text-stone-900">Sacar Presas del Día (Según Tamaño)</h2>
            <p class="text-[11px] text-stone-600">Tú decides cuántas presas reales salen hoy de cada cuy, pato o pollo según su tamaño.</p>
          </div>
          <form id="form-portion-presas" class="space-y-3 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-stone-700 mb-1">Animal / Carne entera</label>
                <select name="sourceItemId" class="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white font-semibold">
                  ${(carnes.length ? carnes : rest.inventory).map(i => `<option value="${i.id}">${Utils.escapeHTML(i.name)} (${Utils.formatQty(erp.getAvailableQty(i), i.unit)})</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block font-bold text-stone-700 mb-1">Presas que se suman</label>
                <select name="targetItemId" class="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white font-semibold">
                  ${(presas.length ? presas : rest.inventory).map(i => `<option value="${i.id}">${Utils.escapeHTML(i.name)} (${Utils.formatQty(erp.getAvailableQty(i), i.unit)})</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-stone-700 mb-1">¿Cuántos vas a trozar?</label>
                <input id="inp-src-qty" name="sourceQty" type="number" step="1" min="1" value="5" required class="w-full px-3 py-2 rounded-xl border border-stone-300 font-bold"/>
              </div>
              <div>
                <label class="block font-bold text-stone-700 mb-1">¿Cuántas presas salieron?</label>
                <input id="inp-dst-presas" name="targetPresas" type="number" step="1" min="1" value="10" required class="w-full px-3 py-2 rounded-xl border border-stone-300 font-extrabold text-amber-900"/>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[11px] font-bold text-stone-500">Atajo por unidad:</span>
              <button type="button" data-mult-presa="2" class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-extrabold text-amber-900 hover:bg-amber-100">×2 presas</button>
              <button type="button" data-mult-presa="3" class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-extrabold text-amber-900 hover:bg-amber-100">×3 presas</button>
              <button type="button" data-mult-presa="4" class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-extrabold text-amber-900 hover:bg-amber-100">×4 presas</button>
            </div>
            <button type="submit" class="w-full py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-extrabold">Convertir a Presas Listas</button>
          </form>
        </section>
      </div>

      <!-- Inventario Filtrado -->
      <section class="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-extrabold text-stone-900">Despensa y Stock en Vivo</h3>
          <div class="flex flex-wrap gap-1.5 text-xs">
            ${[
              { id: 'ALL', label: 'Todos' },
              { id: 'CARNE', label: 'Carnes y Aves' },
              { id: 'PRESA', label: 'Presas Listas' },
              { id: 'VERDURA', label: 'Verduras y Abarrotes' }
            ].map(f => `
              <button data-inv-filter="${f.id}" class="px-3 py-1 rounded-full font-bold border ${
                ui.invFilter === f.id ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'
              }">${f.label}</button>
            `).join('')}
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead><tr class="border-b text-[10px] uppercase text-stone-500">
              <th class="py-2">Ingrediente</th><th class="py-2 text-right">Físico</th><th class="py-2 text-right">Reservado</th><th class="py-2 text-right">Disponible</th><th class="py-2 text-right">Costo Unit.</th>
            </tr></thead>
            <tbody class="divide-y divide-stone-100">
              ${filteredInv.map(i => {
                const avail = erp.getAvailableQty(i);
                return `
                  <tr>
                    <td class="py-2 font-bold text-stone-900">${Utils.escapeHTML(i.name)}</td>
                    <td class="py-2 text-right">${Utils.formatQty(i.physicalQty, i.unit)}</td>
                    <td class="py-2 text-right text-amber-700 font-semibold">${Utils.formatQty(i.reservedQty, i.unit)}</td>
                    <td class="py-2 text-right font-extrabold ${avail > 0 ? 'text-emerald-700' : 'text-rose-600'}">${Utils.formatQty(avail, i.unit)}</td>
                    <td class="py-2 text-right text-stone-500">${Utils.formatSoles(i.unitCostCents)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Recetas de Cada Plato -->
      <section class="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-extrabold text-stone-900">Recetas (Qué Descuenta Cada Plato)</h3>
          <button id="btn-open-new-dish" class="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-extrabold">+ Nuevo Plato</button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${rest.dishes.map(d => {
            const rec = erp.getActiveRecipe(d);
            const av = erp.getDishAvailability(rest.id, d.id);
            return `
              <div class="p-3.5 rounded-xl border border-stone-200 bg-stone-50/70 space-y-2 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    ${ArtSVG.dish(d.artType, 'w-10 h-10')}
                    <div>
                      <p class="font-extrabold text-stone-900">${Utils.escapeHTML(d.name)}</p>
                      <p class="text-[11px] text-stone-500">Alcanza: <strong>${av.possiblePortions}</strong> · Costo: <strong>${Utils.formatSoles(av.costCents)}</strong></p>
                    </div>
                  </div>
                  <button data-edit-recipe="${d.id}" class="px-2.5 py-1.5 rounded-lg bg-white border border-stone-300 font-bold hover:border-amber-500">Editar Receta</button>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  ${(rec?.ingredients || []).map(ing => {
                    const inv = rest.inventory.find(x => x.id === ing.itemId);
                    return `<span class="px-2 py-0.5 rounded-full bg-white border border-stone-200 text-[10px] font-semibold">${Utils.escapeHTML(inv ? inv.name : ing.itemId)}: ${Utils.formatQty(ing.qty, inv?.unit || '')}</span>`;
                  }).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    </div>
  `;
}
