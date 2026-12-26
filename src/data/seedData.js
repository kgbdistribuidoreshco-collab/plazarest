import { Utils } from '../utils/format.js';

/** Crea la estructura base de un restaurante aislado (multi-tenant) */
export function buildRestaurantSeed(cfg) {
  const id = cfg.id || Utils.uid('rest');
  const tableCount = Math.max(1, Math.min(40, Number(cfg.tableCount) || 5));

  const tables = Array.from({ length: tableCount }, (_, idx) => {
    const n = idx + 1;
    return {
      id: `${id}_t${n}`,
      number: n,
      label: `Mesa ${n}`,
      qrCode: `QR-${id.toUpperCase()}-M${n}`,
      activeVisitId: null,
      publishedRevision: 1
    };
  });

  const rest = {
    id,
    profile: {
      name: (cfg.name || 'Nuevo Restaurante').trim(),
      location: (cfg.location || 'Huánuco, Perú').trim(),
      phone: (cfg.phone || '').trim(),
      publicBaseUrl: (cfg.publicBaseUrl || '').trim()
    },
    tables,
    inventory: [],
    dishes: [],
    menus: [],
    publishedMenuId: null,
    publishedRevision: 1,
    visits: [],
    orders: [],
    campaigns: [],
    passes: [],
    expenses: [],
    salesLedger: [],
    auditLog: []
  };

  if (cfg.seedHuanucoDefaults) {
    rest.inventory = [
      { id: 'inv_cuy_entero', name: 'Cuy entero (para trozar)', unit: 'unid', category: 'CARNE', physicalQty: 10, reservedQty: 0, unitCostCents: 2200 },
      { id: 'inv_cuy_presa', name: 'Presa de cuy lista', unit: 'presa', category: 'PRESA', physicalQty: 12, reservedQty: 0, unitCostCents: 1100 },
      { id: 'inv_gallina_presa', name: 'Presa de gallina de chacra', unit: 'presa', category: 'PRESA', physicalQty: 14, reservedQty: 0, unitCostCents: 650 },
      { id: 'inv_cerdo_presa', name: 'Porción de cerdo / chicharrón', unit: 'porc', category: 'PRESA', physicalQty: 18, reservedQty: 0, unitCostCents: 750 },
      { id: 'inv_pachamanca_porc', name: 'Porción de carnes pachamanca', unit: 'porc', category: 'PRESA', physicalQty: 15, reservedQty: 0, unitCostCents: 1100 },
      { id: 'inv_papa', name: 'Papa amarilla', unit: 'g', category: 'VERDURA', physicalQty: 10000, reservedQty: 0, unitCostCents: 0.4 },
      { id: 'inv_lechuga', name: 'Lechuga fresca', unit: 'porc', category: 'VERDURA', physicalQty: 40, reservedQty: 0, unitCostCents: 60 },
      { id: 'inv_coliflor', name: 'Coliflor fresca', unit: 'g', category: 'VERDURA', physicalQty: 3000, reservedQty: 0, unitCostCents: 0.5 },
      { id: 'inv_avena', name: 'Avena / quinua para sopa', unit: 'g', category: 'VERDURA', physicalQty: 2500, reservedQty: 0, unitCostCents: 0.8 }
    ];

    rest.dishes = [
      {
        id: 'dish_cuy',
        name: 'Picante de Cuy Huanuqueño',
        category: 'Platos Típicos',
        description: 'Presa dorada de cuy con salsa tradicional de ají colorado, papa amarilla y ensalada fresca.',
        artType: 'cuy',
        defaultPriceCents: 3800,
        activeRecipeVersion: 1,
        recipes: [{
          version: 1,
          ingredients: [
            { itemId: 'inv_cuy_presa', qty: 1 },
            { itemId: 'inv_papa', qty: 200 },
            { itemId: 'inv_lechuga', qty: 1 }
          ]
        }]
      },
      {
        id: 'dish_pachamanca',
        name: 'Pachamanca Tradicional a la Olla',
        category: 'Platos Típicos',
        description: 'Carnes maceradas en chincho y huacatay acompañadas de papa amarilla, camote y choclo.',
        artType: 'pachamanca',
        defaultPriceCents: 3200,
        activeRecipeVersion: 1,
        recipes: [{
          version: 1,
          ingredients: [
            { itemId: 'inv_pachamanca_porc', qty: 1 },
            { itemId: 'inv_papa', qty: 250 }
          ]
        }]
      },
      {
        id: 'dish_caldo',
        name: 'Caldo de Gallina de Chacra',
        category: 'Sopas y Caldos',
        description: 'Caldo reconfortante con presa de gallina criolla, fideos, papa amarilla y cebollita china.',
        artType: 'caldo',
        defaultPriceCents: 2200,
        activeRecipeVersion: 1,
        recipes: [{
          version: 1,
          ingredients: [
            { itemId: 'inv_gallina_presa', qty: 1 },
            { itemId: 'inv_papa', qty: 150 }
          ]
        }]
      },
      {
        id: 'dish_carne',
        name: 'Chicharrón de Cerdo con Mote',
        category: 'Frituras y Carnes',
        description: 'Trozos crocantes de cerdo acompañados de papa dorada, mote serrano y salsa criolla.',
        artType: 'carne',
        defaultPriceCents: 2800,
        activeRecipeVersion: 1,
        recipes: [{
          version: 1,
          ingredients: [
            { itemId: 'inv_cerdo_presa', qty: 1 },
            { itemId: 'inv_papa', qty: 180 },
            { itemId: 'inv_lechuga', qty: 1 }
          ]
        }]
      }
    ];

    const menuId = 'menu_hoy_plaza';
    rest.menus = [{
      id: menuId,
      name: 'Carta de Hoy',
      dateISO: Utils.dateISO(0),
      status: 'PUBLISHED',
      revision: 1,
      items: rest.dishes.map(d => ({
        dishId: d.id,
        priceCents: d.defaultPriceCents,
        visible: true
      }))
    }];
    rest.publishedMenuId = menuId;

    rest.campaigns = [{
      id: 'camp_vuelve5',
      name: 'Vuelve Pronto S/ 5',
      discountCents: 500,
      minSpendCents: 4000,
      validDays: 14,
      active: true
    }];
  }

  return rest;
}
