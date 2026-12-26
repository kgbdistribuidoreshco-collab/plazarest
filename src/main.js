import './styles/main.css';
import { Utils } from './utils/format.js';
import { ADMIN_PIN, isFirebaseConfigured } from './config/firebase.js';
import { StorageService } from './services/storageService.js';
import { RestaurantERP } from './services/erpEngine.js';
import { showToast } from './ui/toast.js';
import { openModal, closeModal, initModalBackdrop } from './ui/modal.js';
import { ArtSVG } from './modules/svgArt.js';
import { renderPublicMenu } from './modules/publicMenu.js';
import { renderDashboardView, getDashboardRange } from './modules/dashboardView.js';
import { renderInventoryView } from './modules/inventoryView.js';
import { renderMenuEditorView } from './modules/menuEditorView.js';
import { renderTablesQrView } from './modules/tablesQrView.js';
import { renderKitchenView } from './modules/kitchenView.js';
import { renderCashierView } from './modules/cashierView.js';

const storage = new StorageService();
const erp = new RestaurantERP();

const UI = {
  appMode: 'PUBLIC', // PUBLIC (Carta Digital al abrir) | ADMIN (ERP con candadito)
  activeRestId: 'rest_plaza',
  activeRole: 'OWNER',
  activeTab: 'dashboard',
  selectedTableId: 'rest_plaza_t1',
  qrLockedTableId: null,
  publicCategory: 'Todas',
  cart: {},
  staffCart: {},
  invFilter: 'ALL',
  printBW: false,
  dashPreset: 'TODAY',
  dashStartDate: Utils.dateISO(0),
  dashEndDate: Utils.dateISO(0)
};

function getRest() {
  return erp.restaurants[UI.activeRestId] || Object.values(erp.restaurants)[0];
}

function getActor() {
  const rest = getRest();
  return {
    userId: UI.appMode === 'PUBLIC' ? 'comensal_qr' : `staff_${UI.activeRole.toLowerCase()}`,
    role: UI.appMode === 'PUBLIC' ? 'VISITOR' : UI.activeRole,
    restaurantId: rest.id
  };
}

function persistAndRender() {
  storage.saveState(erp.exportState());
  render();
}

/* ---------------- MODALES REUTILIZABLES ---------------- */
function openPinModal() {
  openModal(`
    <div class="space-y-4 text-xs">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-stone-900">Acceso Administración (ERP)</h3>
        <button id="m-close" class="text-stone-400 hover:text-stone-900 font-bold">✕</button>
      </div>
      <p class="text-stone-500">Ingresa el PIN para administrar compras, presas, precios, QR, cocina y ganancias.</p>
      <form id="m-pin-form" class="space-y-3">
        <input name="pin" type="password" inputmode="numeric" autofocus placeholder="PIN (por defecto: ${ADMIN_PIN})" class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-center text-base font-extrabold tracking-widest"/>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-stone-900 text-white font-extrabold">Desbloquear ERP</button>
      </form>
    </div>
  `);
  document.getElementById('m-close').onclick = closeModal;
  document.getElementById('m-pin-form').onsubmit = (e) => {
    e.preventDefault();
    const pin = new FormData(e.target).get('pin');
    if (String(pin).trim() !== ADMIN_PIN) {
      showToast('PIN incorrecto.', 'error');
      return;
    }
    UI.appMode = 'ADMIN';
    UI.activeRole = 'OWNER';
    closeModal();
    showToast('Modo Administración desbloqueado.', 'success');
    render();
  };
}

function openNewExpenseModal() {
  const rest = getRest();
  openModal(`
    <div class="space-y-3 text-xs">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-stone-900">Registrar Otro Gasto</h3>
        <button id="m-close" class="font-bold text-stone-400">✕</button>
      </div>
      <form id="m-exp-form" class="space-y-3">
        <input name="concept" required placeholder="Ej. Balón de gas, Luz, Leña, Ayudante..." class="w-full px-3 py-2 rounded-xl border border-stone-300"/>
        <div class="grid grid-cols-2 gap-3">
          <input name="amountSoles" type="number" step="0.10" min="0.10" value="45.00" required class="w-full px-3 py-2 rounded-xl border border-stone-300 font-bold"/>
          <input name="dateISO" type="date" value="${Utils.dateISO(0)}" required class="w-full px-3 py-2 rounded-xl border border-stone-300"/>
        </div>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-rose-600 text-white font-extrabold">Guardar Gasto</button>
      </form>
    </div>
  `);
  document.getElementById('m-close').onclick = closeModal;
  document.getElementById('m-exp-form').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      erp.recordExpense(getActor(), rest.id, {
        concept: fd.get('concept'),
        amountCents: Utils.toCents(fd.get('amountSoles')),
        dateISO: fd.get('dateISO')
      });
      closeModal();
      showToast('Gasto registrado en el Dashboard.', 'success');
      persistAndRender();
    } catch (err) { showToast(err.message, 'error'); }
  };
}

function openNewInventoryModal() {
  const rest = getRest();
  openModal(`
    <div class="space-y-3 text-xs">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-stone-900">Nuevo Ingrediente al Almacén</h3>
        <button id="m-close" class="font-bold text-stone-400">✕</button>
      </div>
      <form id="m-inv-form" class="space-y-3">
        <input name="name" required placeholder="Ej. Pato entero, Presa de pato, Lechuga, Avena..." class="w-full px-3 py-2 rounded-xl border border-stone-300"/>
        <div class="grid grid-cols-2 gap-3">
          <select name="category" class="px-3 py-2 rounded-xl border border-stone-300 bg-white">
            <option value="VERDURA">Verduras y Abarrotes</option>
            <option value="CARNE">Carnes y Aves (enteras)</option>
            <option value="PRESA">Presas Listas</option>
          </select>
          <select name="unit" class="px-3 py-2 rounded-xl border border-stone-300 bg-white">
            <option value="unid">unid</option>
            <option value="presa">presa</option>
            <option value="porc">porc</option>
            <option value="g">gramos (g)</option>
            <option value="ml">mililitros (ml)</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <input name="initialQty" type="number" step="0.01" min="0" value="0" placeholder="Stock inicial" class="px-3 py-2 rounded-xl border border-stone-300"/>
          <input name="unitCostSoles" type="number" step="0.01" min="0" value="1.00" placeholder="Costo unit. (S/)" class="px-3 py-2 rounded-xl border border-stone-300"/>
        </div>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-stone-900 text-white font-extrabold">Crear Ingrediente</button>
      </form>
    </div>
  `);
  document.getElementById('m-close').onclick = closeModal;
  document.getElementById('m-inv-form').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      erp.addInventoryItem(getActor(), rest.id, {
        name: fd.get('name'),
        category: fd.get('category'),
        unit: fd.get('unit'),
        initialQty: Number(fd.get('initialQty')),
        unitCostCents: Utils.toCents(fd.get('unitCostSoles'))
      });
      closeModal();
      showToast('Ingrediente agregado al almacén.', 'success');
      persistAndRender();
    } catch (err) { showToast(err.message, 'error'); }
  };
}

function openNewDishModal() {
  const rest = getRest();
  openModal(`
    <div class="space-y-3 text-xs">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-stone-900">Crear Nuevo Plato</h3>
        <button id="m-close" class="font-bold text-stone-400">✕</button>
      </div>
      <form id="m-dish-form" class="space-y-3">
        <input name="name" required placeholder="Ej. Arroz con Pato" class="w-full px-3 py-2 rounded-xl border border-stone-300"/>
        <div class="grid grid-cols-2 gap-3">
          <input name="category" value="Platos Típicos" class="px-3 py-2 rounded-xl border border-stone-300"/>
          <input name="priceSoles" type="number" step="0.50" min="1" value="30.00" required class="px-3 py-2 rounded-xl border border-stone-300 font-bold"/>
        </div>
        <textarea name="description" rows="2" placeholder="Descripción breve para la carta..." class="w-full px-3 py-2 rounded-xl border border-stone-300"></textarea>
        <div class="grid grid-cols-3 gap-2">
          <select name="mainIng" class="col-span-2 px-3 py-2 rounded-xl border border-stone-300 bg-white">
            ${rest.inventory.map(i => `<option value="${i.id}">${Utils.escapeHTML(i.name)} (${i.unit})</option>`).join('')}
          </select>
          <input name="mainQty" type="number" step="0.1" min="0.1" value="1" class="px-3 py-2 rounded-xl border border-stone-300 font-bold"/>
        </div>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-amber-600 text-white font-extrabold">Guardar Plato</button>
      </form>
    </div>
  `);
  document.getElementById('m-close').onclick = closeModal;
  document.getElementById('m-dish-form').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      erp.createDish(getActor(), rest.id, {
        name: fd.get('name'),
        category: fd.get('category'),
        description: fd.get('description'),
        priceCents: Utils.toCents(fd.get('priceSoles')),
        ingredients: [{ itemId: fd.get('mainIng'), qty: Number(fd.get('mainQty')) }]
      });
      closeModal();
      showToast('Plato agregado a tu catálogo y carta.', 'success');
      persistAndRender();
    } catch (err) { showToast(err.message, 'error'); }
  };
}

function openEditRecipeModal(dishId) {
  const rest = getRest();
  const dish = rest.dishes.find(d => d.id === dishId);
  if (!dish) return;
  let rows = (erp.getActiveRecipe(dish)?.ingredients || []).map(i => ({ ...i }));
  if (!rows.length && rest.inventory[0]) rows.push({ itemId: rest.inventory[0].id, qty: 1 });

  const renderInner = () => {
    openModal(`
      <div class="space-y-3 text-xs">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-extrabold text-stone-900">Receta: ${Utils.escapeHTML(dish.name)}</h3>
          <button id="m-close" class="font-bold text-stone-400">✕</button>
        </div>
        <div class="space-y-2">
          ${rows.map((r, idx) => `
            <div class="flex items-center gap-2">
              <select data-rec-item="${idx}" class="flex-1 px-2.5 py-1.5 rounded-xl border border-stone-300 bg-white">
                ${rest.inventory.map(i => `<option value="${i.id}" ${i.id === r.itemId ? 'selected' : ''}>${Utils.escapeHTML(i.name)} (${i.unit})</option>`).join('')}
              </select>
              <input data-rec-qty="${idx}" type="number" step="0.1" min="0.1" value="${r.qty}" class="w-20 px-2 py-1.5 rounded-xl border border-stone-300 font-bold text-right"/>
              <button data-rec-del="${idx}" class="px-2 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold">✕</button>
            </div>
          `).join('')}
        </div>
        <div class="flex justify-between pt-2">
          <button id="btn-rec-add" class="px-3 py-1.5 rounded-xl bg-stone-100 font-bold">+ Agregar Ingrediente</button>
          <button id="btn-rec-save" class="px-4 py-2 rounded-xl bg-amber-600 text-white font-extrabold">Guardar Receta</button>
        </div>
      </div>
    `);
    document.getElementById('m-close').onclick = closeModal;
    document.querySelectorAll('[data-rec-item]').forEach(el => {
      el.onchange = () => { rows[Number(el.dataset.recItem)].itemId = el.value; };
    });
    document.querySelectorAll('[data-rec-qty]').forEach(el => {
      el.onchange = () => { rows[Number(el.dataset.recQty)].qty = Number(el.value); };
    });
    document.querySelectorAll('[data-rec-del]').forEach(el => {
      el.onclick = () => { rows.splice(Number(el.dataset.recDel), 1); renderInner(); };
    });
    document.getElementById('btn-rec-add').onclick = () => {
      if (rest.inventory[0]) rows.push({ itemId: rest.inventory[0].id, qty: 1 });
      renderInner();
    };
    document.getElementById('btn-rec-save').onclick = () => {
      try {
        erp.updateDishRecipe(getActor(), rest.id, dish.id, rows);
        closeModal();
        showToast('Receta actualizada.', 'success');
        persistAndRender();
      } catch (err) { showToast(err.message, 'error'); }
    };
  };
  renderInner();
}

function openPrintQRsModal() {
  const rest = getRest();
  openModal(`
    <div class="space-y-4">
      <div class="flex items-center justify-between no-print">
        <h3 class="text-base font-extrabold text-stone-900">Tarjetas QR de Todas las Mesas</h3>
        <div class="flex gap-2">
          <button id="btn-do-print-qr" class="px-4 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-extrabold">Imprimir</button>
          <button id="m-close" class="px-3 py-1.5 rounded-xl bg-stone-100 text-xs font-bold">Cerrar</button>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4">
        ${rest.tables.map(t => `
          <div class="print-avoid-break border-2 border-stone-800 rounded-2xl p-4 text-center space-y-2">
            <p class="font-serif font-bold text-sm text-stone-900">${Utils.escapeHTML(rest.profile.name)}</p>
            <div class="flex justify-center">${ArtSVG.qr(erp.getTableQRUrl(rest.id, t), 132)}</div>
            <div class="inline-block px-3 py-1 rounded-full bg-stone-900 text-white text-xs font-extrabold">${Utils.escapeHTML(t.label)}</div>
            <p class="text-[10px] text-stone-600">Escanea para ver la carta y pedir</p>
          </div>
        `).join('')}
      </div>
    </div>
  `);
  document.getElementById('m-close').onclick = closeModal;
  document.getElementById('btn-do-print-qr').onclick = () => {
    document.body.classList.add('printing-modal');
    window.print();
    setTimeout(() => document.body.classList.remove('printing-modal'), 500);
  };
}

function openNewRestaurantModal() {
  openModal(`
    <div class="space-y-3 text-xs">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-stone-900">Crear Otro Restaurante (Aislado)</h3>
        <button id="m-close" class="font-bold text-stone-400">✕</button>
      </div>
      <form id="m-rest-form" class="space-y-3">
        <input name="name" required placeholder="Nombre del nuevo local" class="w-full px-3 py-2 rounded-xl border border-stone-300"/>
        <input name="location" required placeholder="Ciudad / Dirección" class="w-full px-3 py-2 rounded-xl border border-stone-300"/>
        <input name="tableCount" type="number" min="1" max="40" value="7" class="w-full px-3 py-2 rounded-xl border border-stone-300 font-bold"/>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-amber-600 text-white font-extrabold">Crear Local</button>
      </form>
    </div>
  `);
  document.getElementById('m-close').onclick = closeModal;
  document.getElementById('m-rest-form').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const r = erp.createRestaurant(getActor(), {
        name: fd.get('name'),
        location: fd.get('location'),
        tableCount: Number(fd.get('tableCount')),
        seedHuanucoDefaults: true
      });
      UI.activeRestId = r.id;
      UI.selectedTableId = r.tables[0].id;
      closeModal();
      showToast(`Local "${r.profile.name}" creado con datos aislados.`, 'success');
      persistAndRender();
    } catch (err) { showToast(err.message, 'error'); }
  };
}


function openFirebaseStatusModal() {
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID || '(no configurado)';
  const statusColor = storage.status === 'LIVE'
    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
    : storage.status === 'ERROR'
      ? 'bg-rose-100 text-rose-900 border-rose-300'
      : 'bg-amber-100 text-amber-900 border-amber-300';

  openModal(`
    <div class="space-y-4 text-xs">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-stone-900">Estado de Base de Datos (Firebase)</h3>
        <button id="m-close" class="font-bold text-stone-400 hover:text-stone-900">✕</button>
      </div>
      <div class="p-3 rounded-xl border ${statusColor} space-y-1">
        <p class="font-extrabold">Estado: ${storage.status}</p>
        <p>${Utils.escapeHTML(storage.statusDetail)}</p>
      </div>
      <div class="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-1 text-[11px]">
        <p><strong>Firebase configurado (.env):</strong> ${isFirebaseConfigured ? 'Sí ✓' : 'No (trabajando en Modo Local)'}</p>
        <p><strong>Project ID:</strong> ${Utils.escapeHTML(projectId)}</p>
        <p><strong>Locales cargados:</strong> ${Object.keys(erp.restaurants).length}</p>
      </div>
      ${storage.isCloud ? `
        <button id="btn-force-sync" class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold">
          Forzar Sincronización Ahora a Firestore
        </button>
      ` : `
        <p class="text-[11px] text-stone-500">
          Para activar la sincronización en vivo, pega tus claves de Firebase en el archivo <strong>.env</strong> y reinicia <code>npm run dev</code>.
        </p>
      `}
    </div>
  `);
  document.getElementById('m-close').onclick = closeModal;
  const btnForce = document.getElementById('btn-force-sync');
  if (btnForce) {
    btnForce.onclick = async () => {
      await storage.saveState(erp.exportState());
      showToast('Datos sincronizados con Firebase Firestore.', 'success');
      closeModal();
      render();
    };
  }
}

/* ---------------- RENDER PRINCIPAL Y EVENTOS ---------------- */
function renderHeader() {
  const rest = getRest();
  document.getElementById('header-rest-name').textContent = rest.profile.name;
  document.getElementById('header-rest-location').textContent = rest.profile.location;

  const badge = document.getElementById('sync-badge');
  if (storage.status === 'LIVE') {
    badge.textContent = 'Firebase Live';
    badge.className = 'cursor-pointer text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
  } else if (storage.status === 'ERROR') {
    badge.textContent = 'Error Firebase';
    badge.className = 'cursor-pointer text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-200 border border-rose-400/50';
  } else {
    badge.textContent = storage.isCloud ? 'Conectando...' : 'Modo Local';
    badge.className = 'cursor-pointer text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30';
  }
  badge.title = storage.statusDetail;
  badge.onclick = openFirebaseStatusModal;

  const selRest = document.getElementById('select-restaurant');
  selRest.innerHTML = Object.values(erp.restaurants)
    .map(r => `<option value="${r.id}" class="text-stone-900" ${r.id === rest.id ? 'selected' : ''}>${Utils.escapeHTML(r.profile.name)}</option>`).join('');
  selRest.onchange = () => {
    UI.activeRestId = selRest.value;
    UI.selectedTableId = getRest().tables[0]?.id;
    render();
  };

  const selRole = document.getElementById('select-role');
  selRole.value = UI.activeRole;
  selRole.onchange = () => { UI.activeRole = selRole.value; render(); };

  document.getElementById('btn-exit-admin').onclick = () => { UI.appMode = 'PUBLIC'; render(); };
  document.getElementById('btn-new-restaurant').onclick = openNewRestaurantModal;

  const tabs = [
    { id: 'dashboard', label: '1. Dashboard (Ganancias)' },
    { id: 'erp', label: '2. Almacén y Presas' },
    { id: 'menu', label: '3. Carta e Impresión' },
    { id: 'tables', label: '4. Salón y QR' },
    { id: 'kitchen', label: '5. Cocina' },
    { id: 'cashier', label: '6. Caja y Pases' }
  ];
  const nav = document.getElementById('nav-tabs');
  nav.innerHTML = tabs.map(t => `
    <button data-tab="${t.id}" class="px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
      UI.activeTab === t.id ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:bg-stone-800'
    }">${t.label}</button>
  `).join('');
  nav.querySelectorAll('[data-tab]').forEach(btn => {
    btn.onclick = () => { UI.activeTab = btn.dataset.tab; render(); };
  });
}

function bindEvents() {
  const rest = getRest();
  const actor = getActor();

  // --- Eventos Carta Pública ---
  const lockBtn = document.getElementById('btn-secret-lock');
  if (lockBtn) lockBtn.onclick = openPinModal;

  const pubTableSel = document.getElementById('public-table-select');
  if (pubTableSel) pubTableSel.onchange = () => { UI.selectedTableId = pubTableSel.value; render(); };

  document.querySelectorAll('[data-pub-cat]').forEach(b => {
    b.onclick = () => { UI.publicCategory = b.dataset.pubCat; render(); };
  });
  document.querySelectorAll('[data-cart-inc]').forEach(b => {
    b.onclick = () => { UI.cart[b.dataset.cartInc] = (UI.cart[b.dataset.cartInc] || 0) + 1; render(); };
  });
  document.querySelectorAll('[data-cart-dec]').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.cartDec;
      UI.cart[id] = Math.max(0, (UI.cart[id] || 0) - 1);
      render();
    };
  });
  const btnClear = document.getElementById('btn-clear-cart');
  if (btnClear) btnClear.onclick = () => { UI.cart = {}; render(); };

  const btnSendPub = document.getElementById('btn-send-public-order');
  if (btnSendPub) {
    btnSendPub.onclick = () => {
      const items = Object.entries(UI.cart).filter(([, q]) => q > 0).map(([dishId, qty]) => ({ dishId, qty }));
      try {
        const order = erp.placeOrder(actor, rest.id, { tableId: UI.selectedTableId, items, origin: 'QR', clientRequestId: Utils.uid('req') });
        UI.cart = {};
        showToast(`¡Pedido ${order.publicCode} enviado a cocina!`, 'success');
        persistAndRender();
      } catch (err) { showToast(err.message, 'error'); }
    };
  }

  const btnPubYape = document.getElementById('btn-public-yape');
  if (btnPubYape) {
    btnPubYape.onclick = () => {
      try {
        erp.notifyYape(actor, rest.id, btnPubYape.dataset.visitId);
        showToast('Aviso de Yape enviado a Caja.', 'success');
        persistAndRender();
      } catch (err) { showToast(err.message, 'error'); }
    };
  }

  // --- Eventos Dashboard ---
  document.querySelectorAll('[data-dash-preset]').forEach(b => {
    b.onclick = () => {
      UI.dashPreset = b.dataset.dashPreset;
      const r = getDashboardRange(UI);
      UI.dashStartDate = r.start;
      UI.dashEndDate = r.end;
      render();
    };
  });
  const dStart = document.getElementById('dash-start-date');
  const dEnd = document.getElementById('dash-end-date');
  if (dStart && dEnd) {
    const onD = () => { UI.dashPreset = 'CUSTOM'; UI.dashStartDate = dStart.value; UI.dashEndDate = dEnd.value; render(); };
    dStart.onchange = onD; dEnd.onchange = onD;
  }
  const btnExp = document.getElementById('btn-open-new-expense');
  if (btnExp) btnExp.onclick = openNewExpenseModal;
  const btnSeedFin = document.getElementById('btn-seed-demo-finance');
  if (btnSeedFin) btnSeedFin.onclick = () => { erp.seedDemoFinance(actor, rest.id); persistAndRender(); };
  const btnClrFin = document.getElementById('btn-clear-demo-finance');
  if (btnClrFin) btnClrFin.onclick = () => { erp.clearDemoFinance(actor, rest.id); persistAndRender(); };

  // --- Eventos Almacén y Presas ---
  const btnNewInv = document.getElementById('btn-open-new-inv');
  if (btnNewInv) btnNewInv.onclick = openNewInventoryModal;
  const btnNewDish = document.getElementById('btn-open-new-dish') || document.getElementById('btn-open-new-dish-2');
  if (btnNewDish) btnNewDish.onclick = openNewDishModal;
  const btnNewDish2 = document.getElementById('btn-open-new-dish-2');
  if (btnNewDish2) btnNewDish2.onclick = openNewDishModal;

  const formPurchase = document.getElementById('form-purchase');
  if (formPurchase) {
    formPurchase.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        erp.recordPurchase(actor, rest.id, {
          itemId: fd.get('itemId'),
          qty: Number(fd.get('qty')),
          totalCostCents: Utils.toCents(fd.get('totalSoles'))
        });
        showToast('Compra registrada en stock y sumada a gastos.', 'success');
        persistAndRender();
      } catch (err) { showToast(err.message, 'error'); }
    };
  }

  document.querySelectorAll('[data-mult-presa]').forEach(b => {
    b.onclick = () => {
      const src = Number(document.getElementById('inp-src-qty')?.value) || 1;
      const dst = document.getElementById('inp-dst-presas');
      if (dst) dst.value = src * Number(b.dataset.multPresa);
    };
  });

  const formPortion = document.getElementById('form-portion-presas');
  if (formPortion) {
    formPortion.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        erp.portionAnimalToPresas(actor, rest.id, {
          sourceItemId: fd.get('sourceItemId'),
          targetItemId: fd.get('targetItemId'),
          sourceQty: Number(fd.get('sourceQty')),
          targetPresas: Number(fd.get('targetPresas'))
        });
        showToast('Presas del día actualizadas en tu stock.', 'success');
        persistAndRender();
      } catch (err) { showToast(err.message, 'error'); }
    };
  }

  document.querySelectorAll('[data-inv-filter]').forEach(b => {
    b.onclick = () => { UI.invFilter = b.dataset.invFilter; render(); };
  });
  document.querySelectorAll('[data-edit-recipe]').forEach(b => {
    b.onclick = () => openEditRecipeModal(b.dataset.editRecipe);
  });

  // --- Eventos Carta e Impresión ---
  const formProfile = document.getElementById('form-profile');
  if (formProfile) {
    formProfile.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      erp.updateProfile(actor, rest.id, Object.fromEntries(fd.entries()));
      showToast('Ficha del restaurante guardada.', 'success');
      persistAndRender();
    };
  }
  const btnPubMenu = document.getElementById('btn-publish-menu');
  if (btnPubMenu) btnPubMenu.onclick = () => {
    const rev = erp.publishMenu(actor, rest.id);
    showToast(`Carta publicada (Rev. ${rev}) en todas las mesas.`, 'success');
    persistAndRender();
  };
  document.querySelectorAll('[data-price-dish]').forEach(inp => {
    inp.onchange = () => {
      erp.updateMenuEntry(actor, rest.id, inp.dataset.priceDish, { priceCents: Utils.toCents(inp.value) });
      persistAndRender();
    };
  });
  document.querySelectorAll('[data-toggle-vis]').forEach(b => {
    b.onclick = () => {
      const menu = rest.menus.find(m => m.id === rest.publishedMenuId);
      const it = menu?.items.find(x => x.dishId === b.dataset.toggleVis);
      if (it) erp.updateMenuEntry(actor, rest.id, it.dishId, { visible: !it.visible });
      persistAndRender();
    };
  });
  const btnBW = document.getElementById('btn-toggle-bw');
  if (btnBW) btnBW.onclick = () => { UI.printBW = !UI.printBW; render(); };
  const btnPrintMenu = document.getElementById('btn-print-menu');
  if (btnPrintMenu) btnPrintMenu.onclick = () => {
    document.body.classList.add('printing-menu');
    window.print();
    setTimeout(() => document.body.classList.remove('printing-menu'), 500);
  };

  // --- Eventos Salón y QR ---
  document.querySelectorAll('[data-select-table]').forEach(b => {
    b.onclick = () => { UI.selectedTableId = b.dataset.selectTable; render(); };
  });
  const btnAddTable = document.getElementById('btn-add-table');
  if (btnAddTable) btnAddTable.onclick = () => {
    const t = erp.addTable(actor, rest.id);
    UI.selectedTableId = t.id;
    showToast(`${t.label} agregada con su QR único.`, 'success');
    persistAndRender();
  };
  const btnPrintQRs = document.getElementById('btn-print-all-qrs');
  if (btnPrintQRs) btnPrintQRs.onclick = openPrintQRsModal;

  document.querySelectorAll('[data-copy-qr]').forEach(b => {
    b.onclick = () => {
      const t = rest.tables.find(x => x.id === b.dataset.copyQr);
      if (t) { Utils.copyText(erp.getTableQRUrl(rest.id, t)); showToast(`Link de ${t.label} copiado.`, 'success'); }
    };
  });
  document.querySelectorAll('[data-dl-qr]').forEach(b => {
    b.onclick = () => {
      const t = rest.tables.find(x => x.id === b.dataset.dlQr);
      if (!t) return;
      const svg = ArtSVG.qr(erp.getTableQRUrl(rest.id, t), 320);
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `QR-${t.label.replace(/\s+/g, '-')}.svg`;
      a.click();
    };
  });
  document.querySelectorAll('[data-test-qr]').forEach(b => {
    b.onclick = () => {
      UI.selectedTableId = b.dataset.testQr;
      UI.qrLockedTableId = b.dataset.testQr;
      UI.appMode = 'PUBLIC';
      render();
    };
  });
  document.querySelectorAll('[data-remove-table]').forEach(b => {
    b.onclick = () => {
      try {
        erp.removeTable(actor, rest.id, b.dataset.removeTable);
        UI.selectedTableId = rest.tables[0].id;
        persistAndRender();
      } catch (err) { showToast(err.message, 'error'); }
    };
  });
  document.querySelectorAll('[data-scart-inc]').forEach(b => {
    b.onclick = () => { UI.staffCart[b.dataset.scartInc] = (UI.staffCart[b.dataset.scartInc] || 0) + 1; render(); };
  });
  document.querySelectorAll('[data-scart-dec]').forEach(b => {
    b.onclick = () => { UI.staffCart[b.dataset.scartDec] = Math.max(0, (UI.staffCart[b.dataset.scartDec] || 0) - 1); render(); };
  });
  const btnStaffOrder = document.getElementById('btn-submit-staff-order');
  if (btnStaffOrder) {
    btnStaffOrder.onclick = () => {
      const items = Object.entries(UI.staffCart).filter(([, q]) => q > 0).map(([dishId, qty]) => ({ dishId, qty }));
      try {
        const order = erp.placeOrder(actor, rest.id, { tableId: UI.selectedTableId, items, origin: 'VERBAL', clientRequestId: Utils.uid('req') });
        UI.staffCart = {};
        showToast(`Pedido verbal ${order.publicCode} enviado a cocina.`, 'success');
        persistAndRender();
      } catch (err) { showToast(err.message, 'error'); }
    };
  }

  // --- Eventos Cocina ---
  document.querySelectorAll('[data-k-act]').forEach(b => {
    b.onclick = () => {
      try {
        erp.updateOrderLineStatus(actor, rest.id, b.dataset.oid, b.dataset.lid, b.dataset.kAct);
        persistAndRender();
      } catch (err) { showToast(err.message, 'error'); }
    };
  });

  // --- Eventos Caja y Pases ---
  document.querySelectorAll('[data-apply-pass]').forEach(b => {
    b.onclick = () => {
      const vid = b.dataset.applyPass;
      const inp = document.querySelector(`[data-pass-input="${vid}"]`);
      try {
        erp.redeemPass(actor, rest.id, vid, inp?.value || '');
        showToast('Pase aplicado a la cuenta.', 'success');
        persistAndRender();
      } catch (err) { showToast(err.message, 'error'); }
    };
  });
  document.querySelectorAll('[data-pay-cash]').forEach(b => {
    b.onclick = () => {
      const vid = b.dataset.payCash;
      const recv = document.querySelector(`[data-cash-recv="${vid}"]`)?.value;
      try {
        const res = erp.payVisit(actor, rest.id, { visitId: vid, method: 'CASH', receivedCents: Utils.toCents(recv) });
        showToast(`Cobrado ${Utils.formatSoles(res.paidCents)}. Vuelto: ${Utils.formatSoles(res.changeCents)}.${res.issuedPass ? ` Pase: ${res.issuedPass.code}` : ''}`, 'success');
        persistAndRender();
      } catch (err) { showToast(err.message, 'error'); }
    };
  });
  document.querySelectorAll('[data-pay-yape]').forEach(b => {
    b.onclick = () => {
      try {
        const res = erp.payVisit(actor, rest.id, { visitId: b.dataset.payYape, method: 'YAPE' });
        showToast(`Yape confirmado: ${Utils.formatSoles(res.paidCents)}.${res.issuedPass ? ` Pase: ${res.issuedPass.code}` : ''}`, 'success');
        persistAndRender();
      } catch (err) { showToast(err.message, 'error'); }
    };
  });
}

function render() {
  const header = document.getElementById('top-header');
  const root = document.getElementById('app-root');
  const rest = getRest();
  const ctx = { erp, rest, ui: UI };

  if (UI.appMode === 'PUBLIC') {
    header.classList.add('hidden');
    root.innerHTML = renderPublicMenu(ctx);
  } else {
    header.classList.remove('hidden');
    renderHeader();
    switch (UI.activeTab) {
      case 'dashboard': root.innerHTML = renderDashboardView(ctx); break;
      case 'erp': root.innerHTML = renderInventoryView(ctx); break;
      case 'menu': root.innerHTML = renderMenuEditorView(ctx); break;
      case 'tables': root.innerHTML = renderTablesQrView(ctx); break;
      case 'kitchen': root.innerHTML = renderKitchenView(ctx); break;
      case 'cashier': root.innerHTML = renderCashierView(ctx); break;
      default: root.innerHTML = renderDashboardView(ctx);
    }
  }
  bindEvents();
}

/* ---------------- ARRANQUE Y DETECCIÓN DE QR POR URL ---------------- */
async function bootstrap() {
  initModalBackdrop();

  storage.onStatusChange = (status, detail) => {
    if (status === 'ERROR') showToast(detail, 'error');
    if (UI.appMode === 'ADMIN') renderHeader();
  };

  const saved = await storage.loadInitialState();
  if (saved) {
    erp.hydrate(saved);
  } else if (storage.isCloud) {
    // Primera conexión con Firestore vacío: sube automáticamente Restaurante Plaza
    await storage.saveState(erp.exportState());
  }

  // Detectar si el cliente entró escaneando un QR (?rest=...&qr=...)
  const params = new URLSearchParams(window.location.search);
  const paramRest = params.get('rest');
  const paramQr = params.get('qr');
  if (paramRest && erp.restaurants[paramRest]) {
    UI.activeRestId = paramRest;
  }
  const rest = getRest();
  if (paramQr) {
    const matched = rest.tables.find(t => t.qrCode === paramQr);
    if (matched) {
      UI.selectedTableId = matched.id;
      UI.qrLockedTableId = matched.id;
      UI.appMode = 'PUBLIC';
    }
  } else {
    UI.selectedTableId = rest.tables[0]?.id;
  }

  storage.subscribe((remotePayload) => {
    erp.hydrate(remotePayload);
    render();
  });

  render();
}

bootstrap();
