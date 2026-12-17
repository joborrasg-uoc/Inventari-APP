/**
*	ÚS DEL PLUGINS AFEGITS - CONNEXIÓ AMB ELS DISPOSITIUS/FUNCIONS NATIUS
*/

import { BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Toast } from '@capacitor/toast';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { EmailComposer } from 'capacitor-email-composer';

//Escaneja codi de barres. Retorna el codi llegit o null si l'usuari cancel·la/tanca
export async function scanBarcodeNative() {
  try {
    const { barcodes } = await BarcodeScanner.scan();
    if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
      return barcodes[0].rawValue;
    }
    return null;
  } catch (error) {
    console.warn('Escaneig cancel·lat o no disponible (mode navegador):', error);
    return null;
  }
}

//Vibració + Toast quan es detecta un article llegit anteriorment
export async function notifyDuplicateArticle() {
  try {
    await Haptics.impact({ style: ImpactStyle.Heavy });
  } catch {
    //Fallback silenciòs al navegador
  }

  await Toast.show({
    text: 'Article llegit anteriorment',
    duration: 'short',
    position: 'bottom'
  });
}

export async function showNativeToast(message) {
  await Toast.show({
    text: message,
    duration: 'short',
    position: 'bottom'
  });
}

//Genera el nom de l'arxiu CSV amb timestamp per evitar sobreescriure fitxers
function getCsvFileName() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `Inventari_${stamp}.csv`;
}

//Desa el CSV a la carpeta Documents del dispositiu
export async function saveCsvToDevice(csvContent) {
  const fileName = getCsvFileName();
  const result = await Filesystem.writeFile({
    path: fileName,
    data: csvContent,
    directory: Directory.Documents,
    encoding: Encoding.UTF8
  });
  return { fileName, uri: result.uri };
}

//Desa el CSV i obre l'app de correu / compartició nativa amb el fitxer adjunt
export async function exportAndShareCsvByMail(csvContent, targetEmail) {
  //Es genera un arxiu CSV amb el recompte d'articles
  const { fileName } = await saveCsvToDevice(csvContent);

  //Es genera una copia en cache per enviar-la per mail
  const cacheFile = await Filesystem.writeFile({
    path: fileName,
    data: csvContent,
    directory: Directory.Cache,
    encoding: Encoding.UTF8
  });

  const cleanPath = cacheFile.uri.replace('file://', '');

  //S'envia el fitxer CSV adjunt a la direcció de mail guardada a la opció de Configuració
  await EmailComposer.open({
    to: [targetEmail],
    subject: `Inventari - ${fileName}`,
    body: `S'adjunta el fitxer CSV corresponent a l'inventari realitzat (${fileName}).`,
    isHtml: false,
    attachments: [
      {
        type: 'absolute',
        path: cleanPath,
        name: fileName
      }
    ]
  });

  return fileName;
}