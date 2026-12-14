// Stockage local (IndexedDB via Dexie). Les photos (Blob) sont séparées des dossiers (JSON).
import Dexie, { type Table } from 'dexie';
import type { Dossier, Photo } from './model';

export interface Profil {
  id: 'profil';
  nom: string;
  prenom: string;
  organisme: string;
  numeroCertificat: string;
  finValidite: string; // AAAA-MM-JJ
  mentionImmeuble: boolean;
  qrUrl: string;
  assurance: string;
  cabinet: string;
  adresseCabinet: string;
  telephone: string;
  email: string;
}

class Db extends Dexie {
  dossiers!: Table<Dossier, string>;
  photos!: Table<Photo, string>;
  profil!: Table<Profil, string>;
  constructor() {
    super('dpe-terrain');
    this.version(1).stores({
      dossiers: 'id, updatedAt, statut',
      photos: 'id, dossierId',
      profil: 'id'
    });
  }
}

export const db = new Db();

export const profilVide: Profil = {
  id: 'profil',
  nom: '',
  prenom: '',
  organisme: '',
  numeroCertificat: '',
  finValidite: '',
  mentionImmeuble: false,
  qrUrl: '',
  assurance: '',
  cabinet: '',
  adresseCabinet: '',
  telephone: '',
  email: ''
};

/** Demande au navigateur de ne jamais évincer les données (dossiers terrain). */
export async function demanderPersistance() {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
