// Sauvegarde de secours : archive .zip (dossier JSON + photos + XML) chiffrée AES-GCM 256
// avec une clé dérivée du mot de passe (PBKDF2, 250 000 itérations). Fonctionne hors ligne.
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { db } from '../db';
import type { Dossier, Photo } from '../model';

const MAGIC = strToU8('DPEZ1');

async function cle(mdp: string, sel: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', strToU8(mdp), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sel, iterations: 250_000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt'
  ]);
}

export async function exporterArchive(d: Dossier, mdp: string, xml?: string): Promise<Blob> {
  const photos = await db.photos.where('dossierId').equals(d.id).toArray();
  const files: Record<string, Uint8Array> = {
    'dossier.json': strToU8(JSON.stringify(d, null, 1)),
    'photos.json': strToU8(JSON.stringify(photos.map(({ blob, ...m }) => ({ ...m, mime: blob.type }))))
  };
  if (xml) files['dpe.xml'] = strToU8(xml);
  for (const p of photos) files[`photos/${p.id}`] = new Uint8Array(await p.blob.arrayBuffer());
  const zip = zipSync(files, { level: 0 });
  const sel = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const chiffre = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cle(mdp, sel), zip);
  return new Blob([MAGIC, sel, iv, chiffre], { type: 'application/octet-stream' });
}

/** Restaure une archive. Renvoie le dossier importé (nouvel identifiant si déjà présent). */
export async function importerArchive(file: Blob, mdp: string): Promise<Dossier> {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (strFromU8(buf.slice(0, 5)) !== 'DPEZ1') throw new Error('Ce fichier n’est pas une sauvegarde DPE.');
  const sel = buf.slice(5, 21);
  const iv = buf.slice(21, 33);
  let zip: Uint8Array;
  try {
    zip = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await cle(mdp, sel), buf.slice(33)));
  } catch {
    throw new Error('Mot de passe incorrect.');
  }
  const files = unzipSync(zip);
  const d: Dossier = JSON.parse(strFromU8(files['dossier.json']));
  const metas: (Omit<Photo, 'blob'> & { mime: string })[] = JSON.parse(strFromU8(files['photos.json']));
  if (await db.dossiers.get(d.id)) {
    d.id = crypto.randomUUID();
    d.reference += ' (restauré)';
  }
  await db.transaction('rw', db.dossiers, db.photos, async () => {
    await db.dossiers.put(d);
    for (const m of metas) {
      const { mime, ...meta } = m;
      await db.photos.put({ ...meta, dossierId: d.id, blob: new Blob([files[`photos/${m.id}`] as Uint8Array<ArrayBuffer>], { type: mime }) });
    }
  });
  return d;
}

export function telecharger(blob: Blob, nom: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
