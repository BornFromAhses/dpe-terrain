// Modèle métier de l'app (saisie terrain). Converti au format XML ADEME par engine/builder.ts.
import type { Ddt } from './ddt/model';

export type Source = 'defaut' | 'mesure' | 'justificatif';
export type Statut = 'BROUILLON' | 'TERRAIN_EN_COURS' | 'PRET_A_TRANSMETTRE' | 'TRANSMIS_ADEME' | 'ANNULE_REMPLACE';

export interface Element {
  id: string;
  libelle: string;
  piece?: string;
  photos: string[]; // ids de la table photos
  note?: string;
}

/** Méthode de détermination de l'isolation d'une paroi */
export type MethodeIsolation =
  | 'inconnue' // table forfaitaire selon période → valeur par défaut
  | 'non_isole'
  | 'periode' // isolée, année d'isolation connue (table forfaitaire)
  | 'epaisseur' // épaisseur d'isolant mesurée/observée
  | 'r' // résistance justifiée
  | 'u'; // U justifié

export interface Isolation {
  methode: MethodeIsolation;
  source: Source;
  typeIsolation?: string; // enum type_isolation (3 iti, 4 ite, ...)
  periodeIsolation?: string; // enum periode_isolation
  epaisseur?: number; // cm
  r?: number;
  u?: number;
}

/** Paroi donnant sur un local non chauffé : coefficient b */
export interface Lnc {
  aiu: number; // surface paroi local chauffé / LNC
  aue: number; // surface paroi LNC / extérieur
  cfg: string; // enum cfg_isolation_lnc
}

export interface Mur extends Element {
  lnc?: Lnc;
  orientation: string; // enum orientation
  adjacence: string; // enum type_adjacence
  surface: number; // surface brute m²
  materiau: string; // enum materiaux_structure_mur
  epaisseurStructure?: number; // cm
  doublage: string; // enum type_doublage
  isolation: Isolation;
}

export interface PlancherBas extends Element {
  lnc?: Lnc;
  adjacence: string;
  surface: number;
  type: string; // enum type_plancher_bas
  perimetre?: number; // pour Ue (terre-plein / vide sanitaire / sous-sol)
  isolation: Isolation;
}

export interface PlancherHaut extends Element {
  lnc?: Lnc;
  adjacence: string;
  surface: number;
  type: string; // enum type_plancher_haut
  isolation: Isolation;
}

export interface Baie extends Element {
  murId?: string;
  orientation: string;
  surface: number; // surface unitaire
  nombre: number;
  typeBaie: string; // enum type_baie
  menuiserie: string; // enum type_materiaux_menuiserie
  vitrage: string; // enum type_vitrage
  gaz: string; // enum type_gaz_lame
  epaisseurLame: number; // mm
  vir: boolean; // vitrage peu émissif
  pose: string; // enum type_pose
  fermeture: string; // enum type_fermeture
  uw?: number; // justifié
  sourceUw: Source;
  inclinaison?: string; // enum inclinaison_vitrage (défaut : 3, vertical)
  /** Masque proche (3CL §6.2.2) : avancée en m pour balcon, loggia ou auvent */
  masqueProche?: { type: 'balcon' | 'auvent' | 'lateral' | 'lateral_sud'; avancee?: number };
  masqueLointain?: number; // masque lointain homogène : hauteur angulaire α en degrés
  masquesNonHomogenes?: { secteur: number; hauteur: number }[]; // secteur : index dans SECTEURS_MASQUE selon l'orientation
  largeurDormant?: number; // cm, pour le pont thermique menuiserie / mur
  retourIsolation?: boolean; // retour d'isolant en tableau
}

export interface Porte extends Element {
  murId?: string;
  surface: number;
  type: string; // enum type_porte
  pose: string;
  adjacence: string;
  u?: number;
  largeurDormant?: number; // cm
  retourIsolation?: boolean;
}

/** Pont thermique relevé (3CL §3.4). Sans liste saisie, l'app les génère à partir des parois. */
export interface PontThermique extends Element {
  liaison: string; // enum type_liaison
  murId: string;
  autreId?: string; // plancher, baie ou porte selon la liaison
  longueur: number; // m
  k?: number; // W/(m.K), si justifié
}

/** Espace tampon solarisé (véranda, loggia fermée), 3CL §3.1 et §6.3 */
export interface Veranda {
  cfg: string; // enum cfg_isolation_lnc (6 à 11)
  menuiserie: string;
  vitrage: string;
  vir: boolean;
  baies: { id: string; orientation: string; inclinaison: string; surface: number; nombre: number }[];
}

export interface Ventilation {
  type: string; // enum type_ventilation
  plusieursFacades: boolean;
  q4pa?: number; // perméabilité mesurée (m³/h.m²), test d'étanchéité
  source: Source;
  photos: string[];
}

export interface Chauffage extends Element {
  generateur: string; // enum type_generateur_ch
  energie: string; // enum type_energie
  emetteur: string; // enum type_emission_distribution
  part: number; // part de surface chauffée 0..1
  reseauIsole: boolean;
  regulationPiece: boolean;
  intermittence: string; // enum equipement_intermittence
  puissance?: number; // kW (plaque)
  tempDistribution?: string; // enum temp_distribution_ch (2 basse, 3 moyenne, 4 haute)
  periodeEmetteur?: string; // enum periode_installation_emetteur
  ventouse?: boolean;
  veilleuse?: boolean;
  regulationCombustion?: boolean; // brûleur modulant / régulation de la combustion
  appoint?: string; // enum type_generateur_ch d'un insert ou poêle bois en appoint (cfg 3)
  source: Source;
}

export interface Ecs extends Element {
  generateur: string; // enum type_generateur_ecs
  mixteAvec?: string; // id du chauffage si chaudière/PAC double service (chauffage + ECS)
  energie: string;
  volume: number; // L (0 = instantané)
  dansVolumeChauffe: boolean;
  source: Source;
}

export interface Clim extends Element {
  surface: number;
  generateur: string; // enum type_generateur_fr
  energie: string;
}

export interface Photo {
  id: string;
  dossierId: string;
  blob: Blob;
  type: string; // enum type_justificatif-like libellé
  description: string;
  hash: string;
  date: string;
}

export interface Travaux {
  id: string; // clé du catalogue
  actif: boolean;
}

export interface Scenario {
  travaux: string[]; // ids du catalogue
  justification?: string; // si classe cible non atteinte (scénario 2)
}

export interface AuditEntry {
  date: string;
  champ: string;
  avant: unknown;
  apres: unknown;
}

export interface Dossier {
  id: string;
  reference: string;
  statut: Statut;
  numeroAdeme?: string;
  dateTransmission?: string;
  dossierRemplace?: string; // numéro ADEME remplacé
  terrainPret?: boolean;
  createdAt: string;
  updatedAt: string;
  dateVisite: string;
  dateEtablissement: string;
  commanditaire: { qualite: string; nom: string; adresseFacturation: string; telephone?: string; email?: string };
  adresse: {
    label: string;
    codePostal: string;
    commune: string;
    codeInsee?: string;
    banId?: string;
    lat?: number;
    lon?: number;
    complement?: string;
  };
  general: {
    typeBien: 'maison' | 'appartement';
    periode: string; // enum periode_construction
    annee?: number;
    sref: number;
    hsp: number;
    niveaux: number;
    zone: string; // enum zone_climatique
    altitude: string; // enum classe_altitude
    inertie: string; // enum classe_inertie
    etage?: number;
    niveauxImmeuble?: number;
    materiauxAnciens: boolean;
  };
  murs: Mur[];
  planchersBas: PlancherBas[];
  planchersHauts: PlancherHaut[];
  baies: Baie[];
  portes: Porte[];
  ponts?: PontThermique[]; // absent : ponts thermiques générés automatiquement
  veranda?: Veranda;
  ventilation: Ventilation;
  chauffages: Chauffage[];
  ecs: Ecs[];
  clims: Clim[];
  scenarios: [Scenario, Scenario];
  audit: AuditEntry[];
  /** Mission multi-diagnostics : modules actifs, pièces communes et données de chaque diagnostic. */
  ddt: Ddt;
}

export const uid = () => crypto.randomUUID();
