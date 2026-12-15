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
  /** Certifications nominatives par domaine (DPE, amiante, plomb, électricité, gaz…) */
  certifications?: { domaine: string; numero: string; organisme: string; finValidite: string }[];
  /** Tarifs HT par diagnostic, pour le devis de l'ordre de mission */
  tarifs?: Record<string, number>;
  tva?: number; // %
  siret?: string;
  conditionsPaiement?: string;
  /** Dernier numéro de facture émis : la numérotation est séquentielle et sans trou. */
  compteurFacture?: { annee: number; n: number };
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

/** Profil complété des réglages ajoutés après sa création. */
export const avecDefauts = (p: Profil | undefined): Profil => ({ ...profilVide, certifications: [], tarifs: {}, tva: 20, ...p });

/** Certification valide pour un domaine à une date (AAAA-MM-JJ). */
export function certificationValide(p: Profil | undefined, domaine: string, date: string) {
  const c = p?.certifications?.find((x) => x.domaine === domaine || x.domaine === domaine + '_mention');
  if (c) return c.numero && c.finValidite >= date ? c : null;
  // Ancien profil : le certificat DPE unique
  if (domaine === 'dpe' && p?.numeroCertificat && p.finValidite >= date) return { domaine, numero: p.numeroCertificat, organisme: p.organisme, finValidite: p.finValidite };
  return null;
}

/** Demande au navigateur de ne jamais évincer les données (dossiers terrain). */
export async function demanderPersistance() {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
