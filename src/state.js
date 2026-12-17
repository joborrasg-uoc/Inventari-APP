/**
*	ESTAT GLOBAL DE L'APLICACIÓ, PREFERENCIES (PREFERENCES) I CÀLCUL DE MÈTRIQUES
*/

import { Preferences } from '@capacitor/preferences';

//Claus per a les dades desades a Preferences
const STORAGE_KEYS = {
  INVENTORY: 'inventariat_active_items',
  EMAIL: 'inventariat_config_email'
};

export const DEFAULT_EMAIL = 'inventari@practica.edu';

export const appState = {
  items: [], // { ean: string, descripcio: string, quantitat: number, esManual: boolean }
  configEmail: DEFAULT_EMAIL
};

//Carrega les dades desades a Preferences en arrencar l'aplicació
export async function loadState() {
  const savedItems = await Preferences.get({ key: STORAGE_KEYS.INVENTORY });
  if (savedItems.value) {
    try {
      appState.items = JSON.parse(savedItems.value);
    } catch {
      appState.items = [];
    }
  }

  const savedEmail = await Preferences.get({ key: STORAGE_KEYS.EMAIL });
  if (savedEmail.value) {
    appState.configEmail = savedEmail.value;
  }
}

//Desa l'inventari actual
export async function saveInventory() {
  await Preferences.set({
    key: STORAGE_KEYS.INVENTORY,
    value: JSON.stringify(appState.items)
  });
}

//Esborra tot l'inventari i les dades desades
export async function clearInventory() {
  appState.items = [];
  await Preferences.remove({ key: STORAGE_KEYS.INVENTORY });
}

//Desa l'adreça de correu configurada a Preferences
export async function saveConfigEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const validEmail = email && emailRegex.test(email.trim()) ? email.trim() : DEFAULT_EMAIL;
  appState.configEmail = validEmail;
  await Preferences.set({
    key: STORAGE_KEYS.EMAIL,
    value: validEmail
  });
  return validEmail;
}

//Funcionalitats de cerca i actualització d'articles a l'inventari
export function findItemByEan(ean) {
  return appState.items.find((item) => item.ean === ean.trim());
}

// Afegeix o actualitza un article a l'inventari
export async function updateInsertItem({ ean, descripcio, quantitat, esManual }) {
  const cleanEan = ean.trim();
  const existingIndex = appState.items.findIndex((i) => i.ean === cleanEan);

  if (existingIndex >= 0) {
    appState.items[existingIndex] = {
      ...appState.items[existingIndex],
      descripcio: descripcio.trim(),
      quantitat: Number(quantitat),
      esManual: Boolean(esManual)
    };
  } else {
    appState.items.push({
      ean: cleanEan,
      descripcio: descripcio.trim(),
      quantitat: Number(quantitat),
      esManual: Boolean(esManual)
    });
  }
  await saveInventory();
}

//Actualitza la quantitat d'un article existent
export async function updateItemQuantity(ean, newQty) {
  const item = findItemByEan(ean);
  if (item) {
    item.quantitat = Number(newQty);
    await saveInventory();
  }
}

//Mètriques per al gràfic de barres ('Resum Inventari')
export function getInventoryMetrics() {
  const totalArticles = appState.items.length;
  const zeroUnits = appState.items.filter((i) => i.quantitat === 0).length;
  const manualArticles = appState.items.filter((i) => i.esManual).length;
  const withDescription = appState.items.filter((i) => i.descripcio && i.descripcio.length > 0).length;

  const activeItems = appState.items.filter((i) => i.quantitat > 0);
  const totalUnits = activeItems.reduce((acc, i) => acc + i.quantitat, 0);
  const avgQuantity = activeItems.length > 0 ? Number((totalUnits / activeItems.length).toFixed(1)) : 0;

  return {
    totalArticles,
    zeroUnits,
    manualArticles,
    withDescription,
    avgQuantity
  };
}

//Genera el text CSV excloent els articles amb quantitat 0
export function buildCsvContent() {
  const validItems = appState.items.filter((i) => i.quantitat > 0);
  const header = 'EAN;Descripcio;Quantitat;Origen';
  const rows = validItems.map((i) => {
    const safeDesc = (i.descripcio || '').replace(/;/g, ',');
    const source = i.esManual ? 'Manual' : 'Escaner';
    return `${i.ean};${safeDesc};${i.quantitat};${source}`;
  });
  return [header, ...rows].join('\n');
}