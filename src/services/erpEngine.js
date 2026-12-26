import { Utils } from '../utils/format.js';
import { buildRestaurantSeed } from '../data/seedData.js';

export class RestaurantERP {
  constructor(initialPayload = null) {
    if (initialPayload && initialPayload.restaurants) {
      this.hydrate(initialPayload);
    } else {
      this.restaurants = {};
      this.publicOrderSeq = 100;
      const plaza = buildRestaurantSeed({
        id: 'rest_plaza',
        name: 'Restaurante Plaza',
        location: 'Tomayquichua, Huánuco',
        phone: '962 410 882',
        tableCount: 5,
        seedHuanucoDefaults: true
      });
      this.restaurants[plaza.id] = plaza;
    }
    this.processedRequests = new Map();
  }

  exportState() {
    return {
      restaurants: this.restaurants,
      publicOrderSeq: this.publicOrderSeq
    };
  }

  hydrate(payload) {
    if (!payload || !payload.restaurants) return;
    this.restaurants = payload.restaurants;
    this.publicOrderSeq = payload.publicOrderSeq || 100;
  }

  _guard(actor, restaurantId, allowedRoles) {
    const rest = this.restaurants[restaurantId];
    if (!rest) throw new Error('404 Restaurante no encontrado.');
    if (!actor || !allowedRoles.includes(actor.role)) {
      throw new Error('403 Permiso denegado para esta operación.');
    }
    if (actor.restaurantId && actor.restaurantId !== restaurantId) {
      throw new Error('403 Aislamiento: no puedes operar en otro restaurante.');
    }
    return rest;
  }

  _audit(rest, actor, action, detail) {
    rest.auditLog.unshift({
      id: Utils.uid('aud'),
      ts: Date.now(),
      user: actor?.userId || 'sistema',
      role: actor?.role || 'SYSTEM',
      action,
      detail
    });
    if (rest.auditLog.length > 150) rest.auditLog.length = 150;
  }

  /* ---------------------- MULTI-RESTAURANTE ---------------------- */
  createRestaurant(actor, cfg) {
    if (actor.role !== 'OWNER') throw new Error('Solo el propietario puede crear otro local.');
    const rest = buildRestaurantSeed(cfg);
    this.restaurants[rest.id] = rest;
    return rest;
  }

  updateProfile(actor, restaurantId, data) {
    const rest = this._guard(actor, restaurantId, ['OWNER']);
    rest.profile.name = (data.name || rest.profile.name).trim();
    rest.profile.location = (data.location || rest.profile.location).trim();
    rest.profile.phone = (data.phone ?? rest.profile.phone).trim();
    rest.profile.publicBaseUrl = (data.publicBaseUrl ?? rest.profile.publicBaseUrl).trim();
    this._audit(rest, actor, 'UPDATE_PROFILE', `Ficha actualizada: ${rest.profile.name} (${rest.profile.location})`);
    return rest.profile;
  }

  /* ---------------------- ALMACÉN, PRESAS Y RECETAS ---------------------- */
  getAvailableQty(item) {
    return Math.max(0, Number((item.physicalQty - item.reservedQty).toFixed(4)));
  }

  getActiveRecipe(dish) {
    return dish.recipes.find(r => r.version === dish.activeRecipeVersion) || dish.recipes[0];
  }

  getDishAvailability(restaurantId, dishId) {
    const rest = this.restaurants[restaurantId];
    const dish = rest?.dishes.find(d => d.id === dishId);
    if (!dish) return { possiblePortions: 0, costCents: 0 };
    const recipe = this.getActiveRecipe(dish);
    if (!recipe || recipe.ingredients.length === 0) return { possiblePortions: 99, costCents: 0 };

    let minPortions = Infinity;
    let costCents = 0;
    for (const ing of recipe.ingredients) {
      const inv = rest.inventory.find(i => i.id === ing.itemId);
      if (!inv || ing.qty <= 0) return { possiblePortions: 0, costCents: 0 };
      const avail = this.getAvailableQty(inv);
      const possible = Math.floor(avail / ing.qty);
      if (possible < minPortions) minPortions = possible;
      costCents += Math.round(ing.qty * inv.unitCostCents);
    }
    return { possiblePortions: minPortions === Infinity ? 0 : minPortions, costCents };
  }

  addInventoryItem(actor, restaurantId, { name, unit, category, initialQty, unitCostCents }) {
    const rest = this._guard(actor, restaurantId, ['OWNER']);
    if (!name || !name.trim()) throw new Error('Ingresa el nombre del ingrediente.');
    const item = {
      id: Utils.uid('inv'),
      name: name.trim(),
      unit: unit || 'unid',
      category: category || 'VERDURA',
      physicalQty: Math.max(0, Number(initialQty) || 0),
      reservedQty: 0,
      unitCostCents: Math.max(0, Number(unitCostCents) || 0)
    };
    rest.inventory.push(item);
    this._audit(rest, actor, 'NEW_INVENTORY', `Nuevo ingrediente: ${item.name} (${Utils.formatQty(item.physicalQty, item.unit)})`);
    return item;
  }

  recordPurchase(actor, restaurantId, { itemId, qty, totalCostCents, supplier = 'Mercado local' }) {
    const rest = this._guard(actor, restaurantId, ['OWNER']);
    const item = rest.inventory.find(i => i.id === itemId);
    if (!item) throw new Error('Insumo no encontrado.');
    const addQty = Number(qty);
    const costCents = Math.round(Number(totalCostCents));
    if (!Number.isFinite(addQty) || addQty <= 0) throw new Error('Cantidad de compra inválida.');
    if (!Number.isFinite(costCents) || costCents < 0) throw new Error('Costo inválido.');

    const prevVal = item.physicalQty * item.unitCostCents;
    const newPhysical = Number((item.physicalQty + addQty).toFixed(4));
    item.unitCostCents = newPhysical > 0 ? Math.round((prevVal + costCents) / newPhysical) : item.unitCostCents;
    item.physicalQty = newPhysical;

    rest.expenses.push({
      id: Utils.uid('exp'),
      dateISO: Utils.dateISO(0),
      timestamp: Date.now(),
      type: 'COMPRA',
      concept: `${item.name} (${Utils.formatQty(addQty, item.unit)})`,
      supplier: supplier.trim(),
      amountCents: costCents,
      isDemo: false
    });

    this._audit(rest, actor, 'PURCHASE', `Compra: ${Utils.formatQty(addQty, item.unit)} de ${item.name} por ${Utils.formatSoles(costCents)}`);
    return item;
  }

  /** Sacar presas a criterio del dueño (sin fórmulas rígidas ni mermas confusas) */
  portionAnimalToPresas(actor, restaurantId, { sourceItemId, targetItemId, sourceQty, targetPresas }) {
    const rest = this._guard(actor, restaurantId, ['OWNER']);
    const src = rest.inventory.find(i => i.id === sourceItemId);
    const dst = rest.inventory.find(i => i.id === targetItemId);
    if (!src || !dst) throw new Error('Selecciona el animal origen y las presas destino.');
    if (src.id === dst.id) throw new Error('El origen y las presas destino deben ser diferentes.');

    const sQty = Number(sourceQty);
    const tQty = Number(targetPresas);
    if (!Number.isFinite(sQty) || sQty <= 0) throw new Error('Indica cuántas unidades vas a trozar.');
    if (!Number.isFinite(tQty) || tQty <= 0) throw new Error('Indica cuántas presas reales salieron.');
    if (this.getAvailableQty(src) < sQty) {
      throw new Error(`Stock insuficiente de ${src.name}. Disponible: ${Utils.formatQty(this.getAvailableQty(src), src.unit)}`);
    }

    const transferredCost = sQty * src.unitCostCents;
    src.physicalQty = Number((src.physicalQty - sQty).toFixed(4));

    const prevDstVal = dst.physicalQty * dst.unitCostCents;
    const newDstQty = Number((dst.physicalQty + tQty).toFixed(4));
    dst.unitCostCents = newDstQty > 0 ? Math.round((prevDstVal + transferredCost) / newDstQty) : dst.unitCostCents;
    dst.physicalQty = newDstQty;

    this._audit(rest, actor, 'PORTION_PRESAS', `Trozado: ${sQty} ${src.unit} de ${src.name} → ${tQty} ${dst.unit} de ${dst.name}`);
    return { src, dst };
  }

  recordExpense(actor, restaurantId, { concept, amountCents, dateISO = Utils.dateISO(0), supplier = '', type = 'OTRO_GASTO' }) {
    const rest = this._guard(actor, restaurantId, ['OWNER', 'WAITER']);
    const amt = Math.round(Number(amountCents));
    if (!concept || !concept.trim()) throw new Error('Indica en qué se gastó.');
    if (!Number.isFinite(amt) || amt <= 0) throw new Error('Ingresa un monto mayor a cero.');
    const entry = {
      id: Utils.uid('exp'),
      dateISO,
      timestamp: Date.now(),
      type,
      concept: concept.trim(),
      supplier: supplier.trim(),
      amountCents: amt,
      isDemo: false
    };
    rest.expenses.push(entry);
    this._audit(rest, actor, 'EXPENSE', `Gasto: ${entry.concept} por ${Utils.formatSoles(amt)}`);
    return entry;
  }

  /* ---------------------- PLATOS, RECETAS Y CARTA ---------------------- */
  createDish(actor, restaurantId, { name, category, description, artType, priceCents, ingredients }) {
    const rest = this._guard(actor, restaurantId, ['OWNER']);
    if (!name || !name.trim()) throw new Error('Nombre del plato requerido.');
    const dish = {
      id: Utils.uid('dish'),
      name: name.trim(),
      category: category || 'Platos Típicos',
      description: (description || '').trim(),
      artType: artType || 'generic',
      defaultPriceCents: Math.max(100, Math.round(Number(priceCents) || 2000)),
      activeRecipeVersion: 1,
      recipes: [{
        version: 1,
        ingredients: (ingredients || []).filter(i => i.itemId && Number(i.qty) > 0)
      }]
    };
    rest.dishes.push(dish);
    const pub = rest.menus.find(m => m.id === rest.publishedMenuId);
    if (pub) {
      pub.items.push({ dishId: dish.id, priceCents: dish.defaultPriceCents, visible: true });
    }
    this._audit(rest, actor, 'NEW_DISH', `Nuevo plato creado: ${dish.name} (${Utils.formatSoles(dish.defaultPriceCents)})`);
    return dish;
  }

  updateDishRecipe(actor, restaurantId, dishId, ingredients) {
    const rest = this._guard(actor, restaurantId, ['OWNER']);
    const dish = rest.dishes.find(d => d.id === dishId);
    if (!dish) throw new Error('Plato no encontrado.');
    const clean = ingredients
      .filter(i => i.itemId && Number(i.qty) > 0)
      .map(i => ({ itemId: i.itemId, qty: Number(i.qty) }));
    const nextVersion = (dish.activeRecipeVersion || 1) + 1;
    dish.recipes.push({ version: nextVersion, ingredients: clean });
    dish.activeRecipeVersion = nextVersion;
    this._audit(rest, actor, 'UPDATE_RECIPE', `Receta v${nextVersion} guardada para ${dish.name}`);
    return dish;
  }

  updateMenuEntry(actor, restaurantId, dishId, { priceCents, visible }) {
    const rest = this._guard(actor, restaurantId, ['OWNER']);
    const menu = rest.menus.find(m => m.id === rest.publishedMenuId);
    if (!menu) throw new Error('Carta no encontrada.');
    const entry = menu.items.find(i => i.dishId === dishId);
    if (!entry) throw new Error('Plato no está en la carta.');
    if (priceCents !== undefined) entry.priceCents = Math.max(100, Math.round(Number(priceCents)));
    if (visible !== undefined) entry.visible = Boolean(visible);
    return entry;
  }

  publishMenu(actor, restaurantId) {
    const rest = this._guard(actor, restaurantId, ['OWNER']);
    rest.publishedRevision += 1;
    rest.tables.forEach(t => { t.publishedRevision = rest.publishedRevision; });
    this._audit(rest, actor, 'PUBLISH_MENU', `Carta publicada (Rev. ${rest.publishedRevision}) para ${rest.tables.length} mesas.`);
    return rest.publishedRevision;
  }

  getMenuView(restaurantId, includeHidden = false) {
    const rest = this.restaurants[restaurantId];
    const menu = rest.menus.find(m => m.id === rest.publishedMenuId) || rest.menus[0];
    const items = (menu?.items || [])
      .filter(it => includeHidden || it.visible)
      .map(it => {
        const dish = rest.dishes.find(d => d.id === it.dishId);
        if (!dish) return null;
        const avail = this.getDishAvailability(restaurantId, dish.id);
        return {
          dishId: dish.id,
          name: dish.name,
          category: dish.category,
          description: dish.description,
          artType: dish.artType,
          priceCents: it.priceCents,
          visible: it.visible,
          possiblePortions: avail.possiblePortions,
          costCents: avail.costCents,
          soldOut: avail.possiblePortions <= 0
        };
      })
      .filter(Boolean);
    return { menu, revision: rest.publishedRevision, items };
  }

  /* ---------------------- MESAS Y QR ---------------------- */
  addTable(actor, restaurantId) {
    const rest = this._guard(actor, restaurantId, ['OWNER']);
    const maxNum = rest.tables.reduce((m, t) => Math.max(m, t.number), 0);
    const n = maxNum + 1;
    const t = {
      id: `${rest.id}_t${n}`,
      number: n,
      label: `Mesa ${n}`,
      qrCode: `QR-${rest.id.toUpperCase()}-M${n}`,
      activeVisitId: null,
      publishedRevision: rest.publishedRevision
    };
    rest.tables.push(t);
    this._audit(rest, actor, 'ADD_TABLE', `Mesa agregada: ${t.label}`);
    return t;
  }

  removeTable(actor, restaurantId, tableId) {
    const rest = this._guard(actor, restaurantId, ['OWNER']);
    const t = rest.tables.find(x => x.id === tableId);
    if (!t) throw new Error('Mesa no encontrada.');
    if (t.activeVisitId) throw new Error('No puedes eliminar una mesa con cuenta abierta.');
    if (rest.tables.length <= 1) throw new Error('Debe quedar al menos una mesa.');
    rest.tables = rest.tables.filter(x => x.id !== tableId);
    this._audit(rest, actor, 'REMOVE_TABLE', `Mesa eliminada: ${t.label}`);
  }

  getTableQRUrl(restaurantId, table) {
    const rest = this.restaurants[restaurantId];
    const base = rest.profile.publicBaseUrl
      ? rest.profile.publicBaseUrl.replace(/\/+$/, '')
      : (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : 'https://tu-restaurante.vercel.app');
    return `${base}?rest=${encodeURIComponent(rest.id)}&qr=${encodeURIComponent(table.qrCode)}`;
  }

  /* ---------------------- VISITAS, PEDIDOS Y COCINA ---------------------- */
  openOrGetVisit(restaurantId, tableId) {
    const rest = this.restaurants[restaurantId];
    const table = rest.tables.find(t => t.id === tableId);
    if (!table) throw new Error('Mesa inválida.');
    if (table.activeVisitId) {
      const existing = rest.visits.find(v => v.id === table.activeVisitId && v.status === 'OPEN');
      if (existing) return existing;
    }
    const visit = {
      id: Utils.uid('vis'),
      tableId: table.id,
      tableLabel: table.label,
      status: 'OPEN',
      openedAt: Date.now(),
      yapeNotified: false,
      yapeRef: '',
      appliedPassCode: null,
      discountCents: 0
    };
    rest.visits.push(visit);
    table.activeVisitId = visit.id;
    return visit;
  }

  placeOrder(actor, restaurantId, { tableId, items, origin = 'QR', note = '', clientRequestId = '' }) {
    const rest = this._guard(actor, restaurantId, ['OWNER', 'WAITER', 'VISITOR']);
    if (clientRequestId && this.processedRequests.has(clientRequestId)) {
      return this.processedRequests.get(clientRequestId);
    }
    if (!items || items.length === 0) throw new Error('Agrega al menos un plato al pedido.');

    const pub = this.getMenuView(restaurantId, false);
    const neededMap = new Map();
    const expandedLines = [];

    for (const req of items) {
      const qty = Math.max(0, Math.floor(Number(req.qty) || 0));
      if (qty <= 0) continue;
      const menuEntry = pub.items.find(x => x.dishId === req.dishId);
      const dish = rest.dishes.find(d => d.id === req.dishId);
      if (!menuEntry || !dish) throw new Error('Uno de los platos ya no está disponible en la carta.');
      const recipe = this.getActiveRecipe(dish);
      let unitCost = 0;
      for (const ing of (recipe?.ingredients || [])) {
        const inv = rest.inventory.find(i => i.id === ing.itemId);
        if (inv) unitCost += Math.round(ing.qty * inv.unitCostCents);
        neededMap.set(ing.itemId, Number(((neededMap.get(ing.itemId) || 0) + ing.qty * qty).toFixed(4)));
      }
      for (let k = 0; k < qty; k++) {
        expandedLines.push({
          lineId: Utils.uid('ln'),
          dishId: dish.id,
          dishName: dish.name,
          unitPriceCents: menuEntry.priceCents,
          unitCostCents: unitCost,
          ingredients: (recipe?.ingredients || []).map(i => ({ itemId: i.itemId, qty: i.qty })),
          status: 'PENDING'
        });
      }
    }

    if (expandedLines.length === 0) throw new Error('Pedido vacío.');

    // Verificación atómica de disponibilidad antes de reservar stock
    for (const [itemId, reqQty] of neededMap.entries()) {
      const inv = rest.inventory.find(i => i.id === itemId);
      if (!inv || this.getAvailableQty(inv) < reqQty) {
        throw new Error(`Stock agotado de "${inv ? inv.name : itemId}". Otro pedido acaba de usar la última porción.`);
      }
    }

    // Reservar stock
    for (const [itemId, reqQty] of neededMap.entries()) {
      const inv = rest.inventory.find(i => i.id === itemId);
      inv.reservedQty = Number((inv.reservedQty + reqQty).toFixed(4));
    }

    const visit = this.openOrGetVisit(restaurantId, tableId);
    this.publicOrderSeq += 1;
    const order = {
      id: Utils.uid('ord'),
      publicCode: `P-${this.publicOrderSeq}`,
      visitId: visit.id,
      tableId: visit.tableId,
      tableLabel: visit.tableLabel,
      origin,
      note: String(note || '').trim(),
      createdAt: Date.now(),
      lines: expandedLines
    };
    rest.orders.push(order);
    this._audit(rest, actor, 'NEW_ORDER', `Pedido ${order.publicCode} en ${visit.tableLabel} (${origin}) con ${expandedLines.length} plato(s).`);
    if (clientRequestId) this.processedRequests.set(clientRequestId, order);
    return order;
  }

  updateOrderLineStatus(actor, restaurantId, orderId, lineId, newStatus) {
    const rest = this._guard(actor, restaurantId, ['OWNER', 'KITCHEN', 'WAITER']);
    const order = rest.orders.find(o => o.id === orderId);
    if (!order) throw new Error('Pedido no encontrado.');
    const line = order.lines.find(l => l.lineId === lineId);
    if (!line) throw new Error('Plato no encontrado.');
    const prev = line.status;
    if (prev === newStatus) return line;

    // Al pasar a IN_PREP (o directo a READY/DELIVERED desde PENDING) se descuenta físico y se libera reserva
    if (prev === 'PENDING' && ['IN_PREP', 'READY', 'DELIVERED'].includes(newStatus)) {
      for (const ing of line.ingredients) {
        const inv = rest.inventory.find(i => i.id === ing.itemId);
        if (inv) {
          inv.reservedQty = Math.max(0, Number((inv.reservedQty - ing.qty).toFixed(4)));
          inv.physicalQty = Math.max(0, Number((inv.physicalQty - ing.qty).toFixed(4)));
        }
      }
    }
    // Al cancelar antes de cocinar, se devuelve la reserva al disponible
    if (prev === 'PENDING' && newStatus === 'CANCELLED') {
      for (const ing of line.ingredients) {
        const inv = rest.inventory.find(i => i.id === ing.itemId);
        if (inv) {
          inv.reservedQty = Math.max(0, Number((inv.reservedQty - ing.qty).toFixed(4)));
        }
      }
    }

    line.status = newStatus;
    this._audit(rest, actor, 'KITCHEN_STATUS', `${order.publicCode} · ${line.dishName}: ${prev} → ${newStatus}`);
    return line;
  }

  /* ---------------------- CAJA, YAPE Y FIDELIZACIÓN ---------------------- */
  notifyYape(actor, restaurantId, visitId, ref = '') {
    const rest = this._guard(actor, restaurantId, ['OWNER', 'WAITER', 'VISITOR']);
    const visit = rest.visits.find(v => v.id === visitId && v.status === 'OPEN');
    if (!visit) throw new Error('No hay cuenta abierta.');
    visit.yapeNotified = true;
    visit.yapeRef = ref.trim() || 'Aviso de cliente';
    this._audit(rest, actor, 'YAPE_NOTICE', `Aviso de Yape en ${visit.tableLabel} (pendiente confirmación en caja).`);
    return visit;
  }

  getVisitBill(restaurantId, visitId) {
    const rest = this.restaurants[restaurantId];
    const visit = rest.visits.find(v => v.id === visitId);
    if (!visit) return null;
    const visitOrders = rest.orders.filter(o => o.visitId === visitId);
    const activeLines = visitOrders.flatMap(o => o.lines).filter(l => l.status !== 'CANCELLED');
    const subtotalCents = activeLines.reduce((s, l) => s + l.unitPriceCents, 0);
    const discountCents = Math.min(subtotalCents, visit.discountCents || 0);
    const balanceCents = Math.max(0, subtotalCents - discountCents);
    return { visit, orders: visitOrders, activeLines, subtotalCents, discountCents, balanceCents };
  }

  redeemPass(actor, restaurantId, visitId, code) {
    const rest = this._guard(actor, restaurantId, ['OWNER', 'WAITER']);
    const bill = this.getVisitBill(restaurantId, visitId);
    if (!bill || bill.visit.status !== 'OPEN') throw new Error('Cuenta no disponible.');
    const pass = rest.passes.find(p => p.code.toUpperCase() === String(code || '').trim().toUpperCase());
    if (!pass) throw new Error('Código de pase no encontrado.');
    if (pass.redeemedAt) throw new Error('Este pase ya fue canjeado.');
    const today = Utils.dateISO(0);
    if (pass.issuedDateISO === today) throw new Error('El pase es válido a partir de tu próxima visita (otro día).');
    if (today > pass.expiresDateISO) throw new Error('Este pase ya venció.');
    if (bill.subtotalCents < pass.minSpendCents) {
      throw new Error(`Consumo mínimo para este pase: ${Utils.formatSoles(pass.minSpendCents)}.`);
    }
    pass.redeemedAt = Date.now();
    pass.redeemedVisitId = visitId;
    bill.visit.appliedPassCode = pass.code;
    bill.visit.discountCents = pass.discountCents;
    this._audit(rest, actor, 'REDEEM_PASS', `Pase ${pass.code} aplicado (-${Utils.formatSoles(pass.discountCents)}) en ${bill.visit.tableLabel}.`);
    return pass;
  }

  payVisit(actor, restaurantId, { visitId, method = 'CASH', receivedCents = 0 }) {
    const rest = this._guard(actor, restaurantId, ['OWNER', 'WAITER']);
    const bill = this.getVisitBill(restaurantId, visitId);
    if (!bill || bill.visit.status !== 'OPEN') throw new Error('La cuenta ya fue cerrada.');
    const due = bill.balanceCents;
    const tendered = method === 'YAPE' ? due : Math.round(Number(receivedCents) || 0);
    if (method === 'CASH' && tendered < due) {
      throw new Error(`Monto recibido insuficiente. Falta ${Utils.formatSoles(due - tendered)}.`);
    }
    const changeCents = method === 'CASH' ? Math.max(0, tendered - due) : 0;

    // Cerrar visita y liberar mesa
    bill.visit.status = 'PAID';
    bill.visit.paidAt = Date.now();
    bill.visit.paymentMethod = method;
    bill.visit.paidCents = due;
    const table = rest.tables.find(t => t.id === bill.visit.tableId);
    if (table && table.activeVisitId === visitId) table.activeVisitId = null;

    // Emitir pase si hay campaña activa
    let issuedPass = null;
    const camp = rest.campaigns.find(c => c.active);
    if (camp && due > 0) {
      issuedPass = {
        id: Utils.uid('pass'),
        code: `PLZ-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        campaignName: camp.name,
        discountCents: camp.discountCents,
        minSpendCents: camp.minSpendCents,
        issuedDateISO: Utils.dateISO(0),
        expiresDateISO: Utils.dateISO(camp.validDays || 14),
        redeemedAt: null
      };
      rest.passes.push(issuedPass);
    }

    // Registrar en libro de ventas para el Dashboard Financiero
    const byDish = new Map();
    let totalRecipeCost = 0;
    for (const l of bill.activeLines) {
      totalRecipeCost += l.unitCostCents || 0;
      const prev = byDish.get(l.dishId) || { dishId: l.dishId, dishName: l.dishName, qty: 0, revenueCents: 0, costCents: 0 };
      prev.qty += 1;
      prev.revenueCents += l.unitPriceCents;
      prev.costCents += l.unitCostCents || 0;
      byDish.set(l.dishId, prev);
    }

    rest.salesLedger.push({
      id: Utils.uid('sale'),
      visitId,
      dateISO: Utils.dateISO(0),
      timestamp: Date.now(),
      tableLabel: bill.visit.tableLabel,
      method,
      subtotalCents: bill.subtotalCents,
      discountCents: bill.discountCents,
      revenueCents: due,
      recipeCostCents: totalRecipeCost,
      items: Array.from(byDish.values()),
      isDemo: false
    });

    this._audit(rest, actor, 'PAY_VISIT', `Cobro en ${bill.visit.tableLabel} (${method}): ${Utils.formatSoles(due)}. Vuelto: ${Utils.formatSoles(changeCents)}.`);
    return { paidCents: due, changeCents, issuedPass };
  }

  /* ---------------------- DASHBOARD FINANCIERO ---------------------- */
  getPotentialEarnings(restaurantId) {
    const pub = this.getMenuView(restaurantId, false);
    let totalRevenue = 0, totalCost = 0, totalPortions = 0;
    const dishes = pub.items.map(it => {
      const p = Math.min(999, Math.max(0, it.possiblePortions));
      const unitProfit = it.priceCents - it.costCents;
      const rev = p * it.priceCents;
      const cost = p * it.costCents;
      totalRevenue += rev;
      totalCost += cost;
      totalPortions += p;
      return {
        ...it,
        unitProfitCents: unitProfit,
        potentialRevenueCents: rev,
        potentialCostCents: cost,
        potentialProfitCents: rev - cost
      };
    });
    return {
      dishes,
      totalPortions,
      totalPotentialRevenueCents: totalRevenue,
      totalPotentialCostCents: totalCost,
      totalPotentialProfitCents: totalRevenue - totalCost
    };
  }

  getFinancialDashboard(restaurantId, { startDateISO, endDateISO, groupBy = 'day' }) {
    const rest = this.restaurants[restaurantId];
    let start = startDateISO || Utils.dateISO(0);
    let end = endDateISO || Utils.dateISO(0);
    if (start > end) [start, end] = [end, start];

    const sales = rest.salesLedger.filter(s => s.dateISO >= start && s.dateISO <= end);
    const expenses = rest.expenses.filter(e => e.dateISO >= start && e.dateISO <= end);

    const buckets = new Map();
    const bKey = iso => (groupBy === 'month' ? iso.slice(0, 7) : iso);
    const ensure = key => {
      if (!buckets.has(key)) buckets.set(key, { key, revenueCents: 0, expensesCents: 0, recipeCostCents: 0 });
      return buckets.get(key);
    };

    if (groupBy === 'month') {
      let y = Number(start.slice(0, 4)), m = Number(start.slice(5, 7));
      const yE = Number(end.slice(0, 4)), mE = Number(end.slice(5, 7));
      let guard = 0;
      while ((y < yE || (y === yE && m <= mE)) && guard < 24) {
        ensure(`${y}-${String(m).padStart(2, '0')}`);
        m += 1; if (m > 12) { m = 1; y += 1; }
        guard += 1;
      }
    } else {
      const cur = new Date(`${start}T12:00:00`);
      const last = new Date(`${end}T12:00:00`);
      let guard = 0;
      while (cur <= last && guard < 35) {
        const iso = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
        ensure(iso);
        cur.setDate(cur.getDate() + 1);
        guard += 1;
      }
    }

    let totalRevenueCents = 0, cashRevenueCents = 0, yapeRevenueCents = 0, totalRecipeCostCents = 0, totalDishesSold = 0;
    const rankMap = new Map();

    for (const s of sales) {
      totalRevenueCents += s.revenueCents;
      if (s.method === 'YAPE') yapeRevenueCents += s.revenueCents;
      else cashRevenueCents += s.revenueCents;
      totalRecipeCostCents += s.recipeCostCents || 0;
      const b = ensure(bKey(s.dateISO));
      b.revenueCents += s.revenueCents;
      b.recipeCostCents += s.recipeCostCents || 0;
      for (const it of (s.items || [])) {
        totalDishesSold += it.qty;
        const p = rankMap.get(it.dishId) || { dishId: it.dishId, dishName: it.dishName, qty: 0, revenueCents: 0, costCents: 0 };
        p.qty += it.qty; p.revenueCents += it.revenueCents; p.costCents += it.costCents;
        rankMap.set(it.dishId, p);
      }
    }

    let totalExpensesCents = 0, purchasesExpensesCents = 0, otherExpensesCents = 0;
    for (const e of expenses) {
      totalExpensesCents += e.amountCents;
      if (e.type === 'COMPRA') purchasesExpensesCents += e.amountCents;
      else otherExpensesCents += e.amountCents;
      ensure(bKey(e.dateISO)).expensesCents += e.amountCents;
    }

    const openVisits = rest.visits.filter(v => v.status === 'OPEN');
    let openTablesPendingCents = 0;
    for (const v of openVisits) {
      const bill = this.getVisitBill(restaurantId, v.id);
      if (bill) openTablesPendingCents += bill.balanceCents;
    }

    const series = Array.from(buckets.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .map(b => ({ ...b, netProfitCents: b.revenueCents - b.expensesCents }));

    const topDishes = Array.from(rankMap.values())
      .map(d => ({ ...d, profitCents: d.revenueCents - d.costCents }))
      .sort((a, b) => b.revenueCents - a.revenueCents);

    return {
      start, end, groupBy,
      salesCount: sales.length,
      totalDishesSold,
      totalRevenueCents, cashRevenueCents, yapeRevenueCents,
      totalExpensesCents, purchasesExpensesCents, otherExpensesCents,
      totalRecipeCostCents,
      grossProfitCents: totalRevenueCents - totalRecipeCostCents,
      netProfitCents: totalRevenueCents - totalExpensesCents,
      openTablesCount: openVisits.length,
      openTablesPendingCents,
      series,
      topDishes,
      expensesList: [...expenses].sort((a, b) => b.dateISO.localeCompare(a.dateISO) || b.timestamp - a.timestamp),
      hasDemoData: rest.salesLedger.some(s => s.isDemo) || rest.expenses.some(e => e.isDemo)
    };
  }

  seedDemoFinance(actor, restaurantId) {
    const rest = this._guard(actor, restaurantId, ['OWNER']);
    this.clearDemoFinance(actor, restaurantId);
    const today = Utils.dateISO(0);
    const year = Number(today.slice(0, 4));
    const month = Number(today.slice(5, 7));

    const addSample = (iso, factor, label, expCents) => {
      const items = [
        { dishId: 'dish_cuy', dishName: 'Picante de Cuy Huanuqueño', qty: Math.max(1, Math.round(4 * factor)), price: 3800, cost: 1180 },
        { dishId: 'dish_pachamanca', dishName: 'Pachamanca Tradicional a la Olla', qty: Math.max(1, Math.round(3 * factor)), price: 3200, cost: 1200 },
        { dishId: 'dish_caldo', dishName: 'Caldo de Gallina de Chacra', qty: Math.max(1, Math.round(3 * factor)), price: 2200, cost: 710 }
      ].map(i => ({ ...i, revenueCents: i.qty * i.price, costCents: i.qty * i.cost }));

      const rev = items.reduce((s, i) => s + i.revenueCents, 0);
      const cost = items.reduce((s, i) => s + i.costCents, 0);
      rest.salesLedger.push({
        id: Utils.uid('sdemo'), visitId: null, dateISO: iso, timestamp: Date.now(),
        tableLabel: 'Historial demo', method: Math.round(factor * 10) % 2 === 0 ? 'CASH' : 'YAPE',
        subtotalCents: rev, discountCents: 0, revenueCents: rev, recipeCostCents: cost, items, isDemo: true
      });
      rest.expenses.push({
        id: Utils.uid('edemo'), dateISO: iso, timestamp: Date.now(), type: 'COMPRA',
        concept: label, supplier: 'Mercado Modelo', amountCents: expCents, isDemo: true
      });
    };

    [1.0, 1.2, 0.9, 1.3, 1.1, 0.85, 1.25].forEach((f, idx) => {
      addSample(Utils.dateISO(-idx), f, 'Compra diaria de cuyes, carnes y verduras', Math.round(16000 * f));
    });
    for (let m = 1; m < month; m++) {
      const f = 5 + (m % 4);
      addSample(`${year}-${String(m).padStart(2, '0')}-15`, f, `Compras del mes ${String(m).padStart(2, '0')}`, Math.round(14500 * f));
    }
  }

  clearDemoFinance(actor, restaurantId) {
    const rest = this._guard(actor, restaurantId, ['OWNER']);
    rest.salesLedger = rest.salesLedger.filter(s => !s.isDemo);
    rest.expenses = rest.expenses.filter(e => !e.isDemo);
  }
}
