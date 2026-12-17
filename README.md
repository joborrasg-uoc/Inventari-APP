# Inventariat APP

Aplicació mòbil híbrida per a la gestió i el recompte d'inventaris d'estoc mitjançant l'escaneig de codis de barres EAN, desenvolupada amb **ViteJS**, **p5.js** i **Capacitor (Android)**.

> **Assignatura:** Desenvolupament d'aplicacions interactives (UOC) — PR1

---

## Funcionalitats principals

L'aplicació s'organitza en una capçalera fixa (estat de l'inventari i menú lateral desplegable) que dona accés a **7 pantalles**:

* **Inici:** Pantalla principal amb el logotip corporatiu (`caixa_tancada.png`), l'estat actual del recompte i l'accés directe per iniciar o reprendre l'inventari.
* **Inventari:** Captura d'articles mitjançant l'escàner de codis de barres (Google ML Kit) o entrada manual. Detecta automàticament codis duplicats amb vibració hàptica, avís *Toast* i recuperació de les dades per sumar unitats.
* **Repàs:** Llistat de tots els articles registrats. Amb una **pulsació llarga (*long press*)** sobre qualsevol línia s'obre un modal d'edició per modificar-ne la quantitat o eliminar-lo.
* **Resum Inventari:** Visualització numèrica i gràfic de barres dinàmic generat amb **p5.js** per revisar ràpidament el volum d'estoc acumulat.
* **Enviar:** Exporta l'inventari tancat en un fitxer `.csv` a la carpeta *Documents* del dispositiu, obre el client de correu natiu amb el destinatari preomplert i el CSV adjunt, i reinicia l'inventari per a una nova sessió.
* **Configuració:** Permet definir l'adreça de correu electrònic de destí i anul·lar/esborrar l'inventari en curs.
* **Contacte:** Informació general de la pràctica, versió de l'app i autoria.

---

## Stack tecnològic

* **Frontend:** HTML5, CSS3 (tema fosc *Dark Slate & Cyan*) i Vanilla JavaScript (ES Modules).
* **Bundler:** ViteJS (càrrega síncrona de vistes HTML mitjançant `?raw`).
* **Visualització:** `p5.js` en *Instance Mode*.
* **Runtime mòbil:** Capacitor per a Android.

### Plugins nadius de Capacitor
* `@capacitor-mlkit/barcode-scanning` — Lectura de codis de barres amb la càmera nativa.
* `@capacitor/preferences` — Persistència local de l'inventari i la configuració.
* `@capacitor/haptics` — Resposta hàptica (vibració) en esdeveniments clau.
* `@capacitor/toast` — Notificacions natives en pantalla.
* `@capacitor/filesystem` — Escriptura i gestió del fitxer `.csv` al dispositiu.
* `capacitor-email-composer` — Obertura del client de correu amb destinatari i adjunt CSV.

---

## Estructura del projecte

```text
Inventari-APP/
├── index.html                  # Contenidor principal (capçalera, menú lateral i <main>)
├── package.json                # Dependències i script postinstall de compatibilitat Gradle
├── public/                     # Recursos estàtics (caixa_tancada.png, p5.js)
├── android/                    # Projecte natiu d'Android Studio
└── src/
    ├── main.js                 # Controlador principal, navegació SPA i esdeveniments
    ├── state.js                # Estat global, CRUD d'articles, CSV i persistència
    ├── native.js               # Capa d'abstracció dels plugins de Capacitor
    ├── sketch.js               # Gràfic de barres de Resum Inventari (p5.js)
    ├── style.css               # Estils globals i variables CSS
    └── views/                  # Fragments HTML independents per a cada vista
        ├── inici.html
        ├── inventari.html
        ├── repas.html
        ├── repas-modificacio.html
        ├── resum.html
        ├── enviar.html
        ├── configuracio.html
        └── contacte.html