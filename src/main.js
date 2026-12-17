/**
*	CONTROL DE LA INTERFÍCIE, NAVEGACIÓ, GESTOS I EVENTS
*/

import './style.css';

//Importació de les vistes separades com a text (no necessito que les processi ni tracti)
//Es la millor manera que he trobat per tenir les vistes HTML separades i injectar-les al DOM sense tenir un HTML principal gegant
import iniciView from './views/inici.html?raw';
import inventariView from './views/inventari.html?raw';
import repasView from './views/repas.html?raw';
import resumView from './views/resum.html?raw';
import enviarView from './views/enviar.html?raw';
import configuracioView from './views/configuracio.html?raw';
import contacteView from './views/contacte.html?raw';
import modalModificacio from './views/repas-modificacio.html?raw';

// Injecció al DOM previ a l'ús de qualsevols funcionalitat
document.getElementById('app-content').innerHTML = [
  iniciView,
  inventariView,
  repasView,
  resumView,
  enviarView,
  configuracioView,
  contacteView
].join('\n');

//Injecció de l'apartat del popup de revisió/modificació article comptabilitzat
document.getElementById('modal-container').innerHTML = modalModificacio;

//Importem les diferents funcionalitats de cada mòdul (dels arxius JS separats) per tenir el codi més net i modular
import {
  appState,
  loadState,
  findItemByEan,
  updateInsertItem,
  updateItemQuantity,
  clearInventory,
  saveConfigEmail,
  getInventoryMetrics,
  buildCsvContent
} from './state.js';
import {
  scanBarcodeNative,
  notifyDuplicateArticle,
  showNativeToast,
  saveCsvToDevice,
  exportAndShareCsvByMail
} from './native.js';
import { initResumSketch, refreshResumCanvas } from './sketch.js';

let currentEntryIsManual = false;
let editingEan = null;

//Rellotge en temps real (dd/MM/yyyy hh:mm) ---
function updateClock() {
  const clockEl = document.getElementById('live-clock');
  if (!clockEl) return;
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  clockEl.textContent = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

// Actualitza el badge de l'estat de l'inventari a la barra superior
function updateStatusBadge() {
  const badge = document.getElementById('badge-status');
  const count = appState.items.length;
  if (count > 0) {
    badge.textContent = `Obert (${count})`;
    badge.classList.add('active');
  } else {
    badge.textContent = 'Sense inventari';
    badge.classList.remove('active');
  }
}

//Menú lateral i control de gest Swipe per a obrir/tancar
const sideMenu = document.getElementById('side-menu');
const backdrop = document.getElementById('drawer-backdrop');

function openMenu() {
  sideMenu.classList.add('open');
  backdrop.classList.remove('hidden');
}

function closeMenu() {
  sideMenu.classList.remove('open');
  backdrop.classList.add('hidden');
}

document.getElementById('btn-menu').addEventListener('click', openMenu);
backdrop.addEventListener('click', closeMenu);

let touchStartX = 0;
document.addEventListener('touchstart', (e) => {
  touchStartX = e.changedTouches[0].screenX;
}, { passive: true });

document.addEventListener('touchend', (e) => {
  const touchEndX = e.changedTouches[0].screenX;
  const deltaX = touchEndX - touchStartX;
  if (touchStartX < 60 && deltaX > 70) openMenu();
  if (deltaX < -70) closeMenu();
}, { passive: true });

//Navegació entre vistes 
async function navigateTo(viewId) {
  closeMenu();
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewId);
  });

  const targetView = document.getElementById(viewId);
  if (targetView) targetView.classList.add('active');

  if (viewId === 'view-inventari') {
    await startInventoryCaptureFlow();
  } else if (viewId === 'view-repas') {
    renderRepasList();
  } else if (viewId === 'view-resum') {
    renderResumView();
  } else if (viewId === 'view-configuracio') {
    document.getElementById('input-config-email').value = appState.configEmail;
  }
}

//Events de selecció d'opció del menú lateral
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => navigateTo(btn.dataset.view));
});

//Event de selecció del logo del meú lateral --> també va a l'inici
document.getElementById('menu-logo-btn').addEventListener('click', () => {
  navigateTo('view-inici');
});


//Flux de control d'Inventari (Càmera ML Kit + Fallback Manual + Duplicats)
async function startInventoryCaptureFlow() {
  const inputEan = document.getElementById('input-ean');
  const inputDesc = document.getElementById('input-descripcio');
  const inputQty = document.getElementById('input-quantitat');

  inputEan.value = '';
  inputDesc.value = '';
  inputQty.value = '';

  const scannedCode = await scanBarcodeNative();

  if (scannedCode) {
    currentEntryIsManual = false;
    inputEan.value = scannedCode;

    // Comprova si l'article ja s'havia llegit abans
    const existing = findItemByEan(scannedCode);
    if (existing) {
      inputDesc.value = existing.descripcio || '';
      inputQty.value = existing.quantitat;
      await notifyDuplicateArticle();
    }
    inputQty.focus();
  } else {
    // Usuari ha tancat/cancel·lat la càmera -> Entrada manual
    currentEntryIsManual = true;
    inputEan.focus();
  }
}

document.getElementById('btn-rescan').addEventListener('click', startInventoryCaptureFlow);

//Es comproba si s'introdueix manualment l'EAN
document.getElementById('input-ean').addEventListener('change', async (e) => {
  const existing = findItemByEan(e.target.value);
  if (existing) {
    document.getElementById('input-descripcio').value = existing.descripcio || '';
    document.getElementById('input-quantitat').value = existing.quantitat;
    await notifyDuplicateArticle();
  }
});

//Event d'execució del formulari d'inventari (afegeix o actualitza article)
document.getElementById('form-inventari').addEventListener('submit', async (e) => {
  e.preventDefault();
  const ean = document.getElementById('input-ean').value.trim();
  const descripcio = document.getElementById('input-descripcio').value.trim();
  const quantitat = Number(document.getElementById('input-quantitat').value);
  //Validacions del formulari abans de guardar l'article
  if (!ean) {
    await showNativeToast('Cal informar un codi EAN');
    return;
  }
  if (!Number.isFinite(quantitat) || quantitat <= 0) {
    await showNativeToast('La quantitat ha de ser superior a 0');
    return;
  }
  // Afegeix o actualitza un article a l'inventari
  await updateInsertItem({
    ean,
    descripcio,
    quantitat,
    esManual: currentEntryIsManual
  });

  updateStatusBadge();
  await showNativeToast('Article guardat correctament');

  // Torna a obrir la càmera per iterar el següent article
  await startInventoryCaptureFlow();
});

//Genera la llista d'articles del Repàs amb Long Press
function renderRepasList() {
  const container = document.getElementById('repas-list');
  container.innerHTML = '';

  if (appState.items.length === 0) {
    container.innerHTML = '<div class="card center-card"><p class="info-text">Encara no hi ha articles escanejats.</p></div>';
    return;
  }
  //Mostra els articles de l'inventari (afegeix estil corresponent segons la quantitat)
  appState.items.forEach((item) => {
    const card = document.createElement('div');
    card.className = `item-card ${item.quantitat === 0 ? 'cancelled' : ''}`;
    card.innerHTML = `
      <div>
        <div class="item-ean">${item.ean}</div>
        ${item.descripcio ? `<div class="item-desc">${item.descripcio}</div>` : ''}
      </div>
      <div class="item-qty">${item.quantitat} u.</div>
    `;

    // Detecció de pulsació llarga (600ms)
    let pressTimer = null;
    const startPress = () => {
      pressTimer = setTimeout(() => openEditModal(item), 600);
    };
    const cancelPress = () => {
      if (pressTimer) clearTimeout(pressTimer);
    };

    card.addEventListener('touchstart', startPress, { passive: true });
    card.addEventListener('touchend', cancelPress);
    card.addEventListener('touchmove', cancelPress);
    card.addEventListener('mousedown', startPress);
    card.addEventListener('mouseup', cancelPress);
    card.addEventListener('mouseleave', cancelPress);

    container.appendChild(card);
  });
}

//Finestra Modal Repàs - Modificació
const modal = document.getElementById('modal-modificacio');

function openEditModal(item) {
  editingEan = item.ean;
  document.getElementById('modal-ean').value = item.ean;
  document.getElementById('modal-quantitat').value = item.quantitat;
  modal.classList.remove('hidden');
}

document.getElementById('btn-modal-tornar').addEventListener('click', () => {
  modal.classList.add('hidden');
  editingEan = null;
});

//Event guardar modificació modal amb la funcionalitat de modificar la quantitat d'un article ja escanejat
document.getElementById('btn-modal-guardar').addEventListener('click', async () => {
  const qty = Number(document.getElementById('modal-quantitat').value);
  if (!Number.isFinite(qty) || qty < 0) {
    await showNativeToast('Introdueix una quantitat vàlida (0 o superior)');
    return;
  }
  await updateItemQuantity(editingEan, qty);
  modal.classList.add('hidden');
  editingEan = null;
  renderRepasList();
  updateStatusBadge();
});

//Genera Resum Inventari amb gràfic de barres i KPIs
function renderResumView() {
  initResumSketch();
  refreshResumCanvas();

  const m = getInventoryMetrics();
  const kpiContainer = document.getElementById('resum-kpis');
  kpiContainer.innerHTML = `
    <div class="kpi-item"><strong>Total articles:</strong> ${m.totalArticles}</div>
    <div class="kpi-item"><strong>Unitats a 0:</strong> ${m.zeroUnits}</div>
    <div class="kpi-item"><strong>Manuals:</strong> ${m.manualArticles}</div>
    <div class="kpi-item"><strong>Amb descripció:</strong> ${m.withDescription}</div>
    <div class="kpi-item" style="grid-column: span 2;"><strong>Promig quantitats/article:</strong> ${m.avgQuantity}</div>
  `;
}

//Event de tancament d'inventari (genera CSV + desa a Documents + envia per mail)
document.getElementById('btn-tancar-inv').addEventListener('click', async () => {
  const csv = buildCsvContent();
  const { fileName } = await saveCsvToDevice(csv);
  await clearInventory();
  updateStatusBadge();
  await showNativeToast(`Inventari tancat i desat: ${fileName}`);
  navigateTo('view-inici');
});

//Event d'enviament d'inventari per mail (genera CSV + desa a Documents + obre app nativa de correu amb fitxer adjunt)
document.getElementById('btn-enviar-mail').addEventListener('click', async () => {
  try {
    const csv = buildCsvContent();
    await exportAndShareCsvByMail(csv, appState.configEmail);
    await clearInventory();
    updateStatusBadge();
    await showNativeToast('Inventari tancat i preparat per enviar');
    navigateTo('view-inici');
  } catch (error) {
    console.error('Error al enviar el correu:', error);
    await showNativeToast('Error al preparar l\'enviament del correu' + (error.message || JSON.stringify(error)));
  }
});

//Event del boto Sortir
document.getElementById('btn-sortir-enviar').addEventListener('click', () => {
  navigateTo('view-inici');
});

//Event del boto Guardar Correu Configuració
document.getElementById('btn-save-config').addEventListener('click', async () => {
  const inputVal = document.getElementById('input-config-email').value;
  const saved = await saveConfigEmail(inputVal);
  document.getElementById('input-config-email').value = saved;
  await showNativeToast(`Correu guardat: ${saved}`);
});

//Event del boto Anul·lar Inventari
document.getElementById('btn-anullar-inv').addEventListener('click', async () => {
  await clearInventory();
  updateStatusBadge();
  await showNativeToast('Inventari anul·lat');
  navigateTo('view-inici');
});

//Inicialització de l'App
(async function init() {
  await loadState();
  updateClock();
  setInterval(updateClock, 15000);
  updateStatusBadge();
})();