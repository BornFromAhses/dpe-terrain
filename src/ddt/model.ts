// Pack multi-diagnostics (DDT) : un dossier = une mission pour un client et un bien.
// Le client, l'adresse et les pièces sont saisis une fois et partagés par tous les diagnostics.
import type { Element } from '../model';

export type ModuleId = 'dpe' | 'audit' | 'mesurage' | 'elec' | 'gaz' | 'amiante' | 'plomb' | 'erp';
export type Transaction = 'VENTE' | 'LOCATION';

/**
 * Catégorie de local pour le mesurage :
 * - piece / service : surface privative (Carrez) et habitable (Boutin)
 * - dependance : close et couverte, comptée en Carrez mais pas en Boutin (combles non aménagés, sous-sol, remise, véranda, cellier)
 * - exclue : jamais comptée (cave, garage, parking, balcon, terrasse, loggia ouverte)
 */
export type Categorie = 'piece' | 'service' | 'dependance' | 'exclue';

/** Forme élémentaire d'un sol : rectangle a×b, triangle a×b/2, trapèze (a+b)/2×c. Signe -1 : déduction. */
export interface Forme {
  id: string;
  type: 'rect' | 'tri' | 'trap';
  a?: number;
  b?: number;
  c?: number;
  signe: 1 | -1;
}

export interface Piece extends Element {
  niveau: string;
  lot?: string;
  categorie: Categorie;
  eau: boolean; // baignoire ou douche (électricité B4)
  gaz: boolean; // appareil à gaz (ventilation)
  formes: Forme[];
  sousHauteur?: number; // m² de sol sous 1,80 m
  deductions?: number; // m² : murs, cloisons, marches, gaines, embrasures
}

export interface Lot {
  numero: string;
  designation: string;
}

/* ---------- électricité (NF C16-600) ---------- */
export type EtatPoint = 'ok' | 'anomalie' | 'na' | 'nv';
export interface PointElec {
  etat: EtatPoint;
  compensee?: boolean;
  motif?: string; // justification d'un point non vérifiable
  note?: string;
  photos?: string[];
}
export interface Elec {
  anneeInstallation?: number;
  distributeur?: string;
  alimentation?: 'mono' | 'tri';
  agcpCalibre?: number; // A
  diffOrigine?: number; // mA
  rTerre?: number; // Ω
  continuite?: 'ok' | 'nok' | 'nv';
  testDiff30?: 'ok' | 'nok' | 'nv';
  points: Record<string, PointElec>;
  nonVisites?: string;
}

/* ---------- gaz (NF P45-500) ---------- */
export type GraviteGaz = 'ok' | 'A1' | 'A2' | 'DGI' | '32c' | 'nv' | 'na';
export interface AppareilGaz extends Element {
  genre: 'chaudiere' | 'chauffe_eau' | 'cuisson' | 'radiateur' | 'autre';
  marque?: string;
  modele?: string;
  puissance?: number; // kW
  raccordement: 'etanche' | 'raccorde' | 'non_raccorde';
  co?: number; // ppm mesuré
}
export interface Dgi {
  pointId: string;
  numeroFiche: string;
  coupure: 'totale' | 'partielle';
  partie?: string;
  etiquette: boolean;
  signataire: string;
  signature?: string; // PNG data URL
  date: string;
  distributeurPrevenu: boolean;
}
export interface Gaz {
  typeGaz?: 'naturel' | 'propane_citerne' | 'propane_bouteille' | 'butane_bouteille';
  anneeInstallation?: number;
  compteur?: string;
  distributeur?: string;
  tuyauteries: string[];
  appareils: AppareilGaz[];
  points: Record<string, { etat: GraviteGaz; note?: string; photos?: string[] }>;
  dgi: Dgi[];
  nonVisites?: string;
}

/* ---------- amiante ---------- */
export type Critere = 'document' | 'jugement' | 'prelevement';
export interface Materiau extends Element {
  liste: 'A' | 'B';
  composant: string; // clé du catalogue
  critere: Critere;
  presence?: 'oui' | 'non'; // si document ou jugement
  prelevementId?: string;
  protection?: 'etanche' | 'non';
  degradation?: 'non' | 'ponctuelle' | 'generalisee';
  risque?: 'faible' | 'fort'; // risque de dégradation (circulation d'air, chocs, vibrations)
}
export interface Prelevement {
  id: string;
  ref: string; // ECH-01
  description: string;
  photos: string[];
  resultat?: 'positif' | 'negatif';
  fibres?: string;
}
export interface Amiante {
  materiaux: Materiau[];
  prelevements: Prelevement[];
  laboratoire?: string;
  nonVisites?: string;
}

/* ---------- plomb (CREP, NF X46-030) ---------- */
export type EtatRevetement = 'non_visible' | 'non_degrade' | 'usage' | 'degrade';
export interface Ud extends Element {
  substrat: string;
  revetement: string;
  numeroMesure?: string;
  mesure?: number; // mg/cm²
  etat: EtatRevetement;
}
export interface Plomb {
  appareil?: string;
  uds: Ud[];
  facteurs: string[]; // clés des facteurs de dégradation du bâti cochés
}

/* ---------- ERP ---------- */
export interface Erp {
  date?: string; // date de l'état
  source?: 'georisques' | 'manuel';
  sismicite?: string; // 1 à 5
  radon?: string; // 1 à 3
  pprn?: string;
  pprm?: string;
  pprt?: string;
  sis?: boolean;
  old?: boolean; // obligation légale de débroussaillement
  peb?: boolean; // plan d'exposition au bruit
  traitCote?: boolean;
  risquesCommune: string[];
  catnat?: number; // arrêtés de catastrophe naturelle sur la commune
  sinistre?: 'oui' | 'non'; // déclaration du vendeur / bailleur
}

/* ---------- audit énergétique ---------- */
export interface AuditEnergetique {
  motif: 'vente' | 'volontaire';
  pathologies?: string;
  etapes: string[][]; // proposition 1 : travaux ajoutés à chaque étape (cumulatif)
  global: string[]; // proposition 2 : rénovation en une étape
  justification?: string;
}

/* ---------- administratif ---------- */
export interface LigneFacture {
  libelle: string;
  ht: number;
}
export interface Admin {
  odm?: { signataire: string; signature: string; date: string; hash: string; lat?: number; lon?: number };
  devis: LigneFacture[];
  facture?: { numero: string; date: string; lignes: LigneFacture[]; tva: number };
  paiement: 'attente' | 'paye' | 'relance';
  clos: Partial<Record<ModuleId, string>>; // module → date de clôture
}

export interface Ddt {
  transaction: Transaction;
  copropriete: boolean;
  datePermis?: string; // AAAA-MM-JJ, sinon on se fonde sur l'année de construction
  presenceGaz: boolean;
  anneeElec?: number;
  anneeGaz?: number;
  cadastre?: string;
  lots: Lot[];
  modules: ModuleId[];
  niveaux: string[];
  pieces: Piece[];
  croquis: Record<string, string>; // niveau → dessin (PNG data URL)
  mesurage: { mode: 'CARREZ' | 'BOUTIN' | 'DOUBLE' };
  elec: Elec;
  gaz: Gaz;
  amiante: Amiante;
  plomb: Plomb;
  erp: Erp;
  auditEnergetique: AuditEnergetique;
  admin: Admin;
}

export function ddtVide(modules: ModuleId[] = ['dpe', 'erp']): Ddt {
  return {
    transaction: 'VENTE',
    copropriete: false,
    presenceGaz: false,
    lots: [],
    modules,
    niveaux: ['Rez-de-chaussée'],
    pieces: [],
    croquis: {},
    mesurage: { mode: 'CARREZ' },
    elec: { points: {} },
    gaz: { tuyauteries: [], appareils: [], points: {}, dgi: [] },
    amiante: { materiaux: [], prelevements: [] },
    plomb: { uds: [], facteurs: [] },
    erp: { risquesCommune: [] },
    auditEnergetique: { motif: 'vente', etapes: [[], []], global: [] },
    admin: { devis: [], paiement: 'attente', clos: {} }
  };
}

/** Complète un dossier enregistré avant le pack DDT (ou une version antérieure du pack). */
export function normaliserDdt<T extends { ddt?: Ddt }>(d: T): T & { ddt: Ddt } {
  const base = ddtVide(['dpe']);
  const x = d.ddt ?? base;
  d.ddt = { ...base, ...x, admin: { ...base.admin, ...x.admin } };
  return d as T & { ddt: Ddt };
}
