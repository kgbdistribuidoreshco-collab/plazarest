import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  writeBatch
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase.js';

const LOCAL_KEY = 'mesaplaza_os_state_v1';
const RESTAURANTS_COL = 'restaurants';
const SYSTEM_COL = 'system';
const META_DOC = 'meta';

/**
 * Capa de persistencia compartida para MesaPlaza OS:
 * - Con Firebase (.env configurado): guarda cada local en Firestore
 *   ("restaurants/{restaurantId}") y sincroniza en vivo entre celulares,
 *   cocina y caja.
 * - Sin Firebase todavía: funciona en Modo Local con localStorage + BroadcastChannel.
 */
export class StorageService {
  constructor() {
    this.channel = typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel('mesaplaza_sync')
      : null;
    this.isCloud = Boolean(isFirebaseConfigured && db);
    this.clientId = `cli_${Math.random().toString(36).slice(2, 10)}`;
    this.status = this.isCloud ? 'CONNECTING' : 'LOCAL';
    this.statusDetail = this.isCloud
      ? 'Conectando con Firebase Firestore...'
      : 'Guardando en este navegador (falta configurar .env)';
    this.onStatusChange = null;
    this._lastWriteTs = 0;
    this._lastOrderSeq = 100;
    this._unsubRestaurants = null;
    this._unsubMeta = null;
  }

  _setStatus(status, detail) {
    this.status = status;
    this.statusDetail = detail;
    if (typeof this.onStatusChange === 'function') {
      this.onStatusChange(status, detail);
    }
  }

  /** Carga el estado inicial desde Firestore o desde localStorage */
  async loadInitialState() {
    if (this.isCloud) {
      try {
        const restSnap = await getDocs(collection(db, RESTAURANTS_COL));
        let publicOrderSeq = 100;
        try {
          const metaSnap = await getDoc(doc(db, SYSTEM_COL, META_DOC));
          if (metaSnap.exists() && metaSnap.data()?.publicOrderSeq) {
            publicOrderSeq = metaSnap.data().publicOrderSeq;
          }
        } catch (_) {}

        this._lastOrderSeq = publicOrderSeq;

        if (!restSnap.empty) {
          const restaurants = {};
          restSnap.forEach((d) => {
            const row = d.data();
            if (row && row.payload) {
              restaurants[d.id] = row.payload;
            }
          });
          this._setStatus('LIVE', `Firebase Live · ${Object.keys(restaurants).length} local(es) sincronizados`);
          return { restaurants, publicOrderSeq };
        }

        // Firestore está conectado pero aún vacío (primer arranque)
        this._setStatus('LIVE', 'Firebase conectado · Inicializando base de datos...');
        return null;
      } catch (err) {
        const msg = err?.code === 'permission-denied'
          ? 'Permiso denegado en Firestore. Revisa las reglas en Firebase Console.'
          : (err?.message || 'Error conectando a Firestore');
        console.warn('Error leyendo Firestore, usando respaldo local:', err);
        this._setStatus('ERROR', msg);
      }
    }

    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return null;
  }

  /** Guarda cada restaurante en su documento de Firestore + respaldo local */
  async saveState(stateObj) {
    const clean = JSON.parse(JSON.stringify(stateObj));
    const writeTs = Date.now();
    this._lastWriteTs = writeTs;
    if (clean.publicOrderSeq) this._lastOrderSeq = clean.publicOrderSeq;

    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(clean));
      if (this.channel) this.channel.postMessage({ type: 'SYNC', payload: clean });
    } catch (_) {}

    if (this.isCloud) {
      try {
        const batch = writeBatch(db);
        const entries = Object.entries(clean.restaurants || {});
        for (const [restId, restData] of entries) {
          batch.set(doc(db, RESTAURANTS_COL, restId), {
            name: restData.profile?.name || restId,
            location: restData.profile?.location || '',
            updatedAt: writeTs,
            lastWriter: this.clientId,
            payload: restData
          });
        }
        batch.set(doc(db, SYSTEM_COL, META_DOC), {
          publicOrderSeq: clean.publicOrderSeq || this._lastOrderSeq || 100,
          updatedAt: writeTs,
          lastWriter: this.clientId
        });
        await batch.commit();
        this._setStatus('LIVE', `Sincronizado con Firebase (${new Date().toLocaleTimeString('es-PE')})`);
      } catch (err) {
        const msg = err?.code === 'permission-denied'
          ? 'Firestore bloqueó la escritura (permission-denied). Pega firestore.rules en Firebase Console.'
          : (err?.message || 'No se pudo guardar en Firestore');
        console.error('Error guardando en Firestore:', err);
        this._setStatus('ERROR', msg);
      }
    }
  }

  /** Escucha cambios remotos en tiempo real (otros celulares, cocina, caja) */
  subscribe(onRemoteUpdate) {
    if (this.channel) {
      this.channel.onmessage = (ev) => {
        if (ev.data?.type === 'SYNC' && ev.data.payload) {
          onRemoteUpdate(ev.data.payload);
        }
      };
    }

    if (this.isCloud) {
      this._unsubMeta = onSnapshot(
        doc(db, SYSTEM_COL, META_DOC),
        (snap) => {
          if (snap.exists() && snap.data()?.publicOrderSeq) {
            this._lastOrderSeq = snap.data().publicOrderSeq;
          }
        },
        () => {}
      );

      this._unsubRestaurants = onSnapshot(
        collection(db, RESTAURANTS_COL),
        (snap) => {
          if (snap.empty || snap.metadata.hasPendingWrites) return;
          const restaurants = {};
          let allFromSelf = true;

          snap.forEach((d) => {
            const row = d.data();
            if (row && row.payload) {
              restaurants[d.id] = row.payload;
              if (row.lastWriter !== this.clientId || row.updatedAt !== this._lastWriteTs) {
                allFromSelf = false;
              }
            }
          });

          if (Object.keys(restaurants).length === 0 || allFromSelf) return;
          this._setStatus('LIVE', `Actualizado en vivo (${new Date().toLocaleTimeString('es-PE')})`);
          onRemoteUpdate({ restaurants, publicOrderSeq: this._lastOrderSeq });
        },
        (err) => {
          const msg = err?.code === 'permission-denied'
            ? 'Sin permiso para leer Firestore. Revisa firestore.rules.'
            : (err?.message || 'Error en suscripción Firestore');
          console.error('Error escuchando Firestore:', err);
          this._setStatus('ERROR', msg);
        }
      );
    }
  }
}
