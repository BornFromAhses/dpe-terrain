// Choix guidés présentés au diagnostiqueur : regroupe les référentiels ADEME en familles lisibles.
import { ENUMS } from './enums';

export interface Option {
  value: string;
  label: string;
}

const opts = (e: string, ids?: string[], rename?: (l: string) => string): Option[] =>
  (ids ?? Object.keys(ENUMS[e])).map((id) => ({ value: id, label: cap(rename ? rename(ENUMS[e][id]) : ENUMS[e][id]) }));
const SIGLES: [RegExp, string][] = [
  [/\bpvc\b/g, 'PVC'],
  [/\bvmc\b/g, 'VMC'],
  [/\bpac\b/g, 'PAC'],
  [/\becs\b/g, 'ECS'],
  [/\bgpl\b/g, 'GPL'],
  [/\bcet\b/g, 'CET'],
  [/\bsf\b/g, 'simple flux'],
  [/\bdf\b/g, 'double flux'],
  [/\bnfc\b/g, 'NFC'],
  [/\bnf\b/g, 'NF']
];
export const cap = (s: string) => {
  if (!s) return s;
  for (const [re, r] of SIGLES) s = s.replace(re, r);
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const label = (e: string, id: string | undefined) => (id ? cap(ENUMS[e]?.[id] ?? '') : '');

/** Générateurs non calculables en valeurs forfaitaires (exigent des données constructeur). */
const EXCLUS_CH = new Set(['80', '82', '90', '93', '113', '114', '115', '116', '117', '118', '119', '132', '135', '143', '144']);
const EXCLUS_ECS = new Set(['40', '42', '50', '53', '97', '100', '78', '79', '80', '81', '82', '83', '84']);

export interface FamilleCh {
  id: string;
  label: string;
  icon: string;
  match: RegExp;
  energie: string;
  emetteurs: string[]; // émetteurs compatibles (1er = défaut)
  central: boolean;
}

const RADIATEURS_EAU = ['38', '39', '34', '35', '30', '31', '26', '27', '14', '13', '18', '17', '48', '49'];

export const FAMILLES_CH: FamilleCh[] = [
  { id: 'gaz', label: 'Chaudière gaz', icon: '🔥', match: /^chaudière gaz /, energie: '2', emetteurs: RADIATEURS_EAU, central: true },
  { id: 'fioul', label: 'Chaudière fioul', icon: '🛢️', match: /^chaudière fioul /, energie: '3', emetteurs: RADIATEURS_EAU, central: true },
  { id: 'gpl', label: 'Chaudière GPL / propane', icon: '🔥', match: /^chaudière gpl/, energie: '13', emetteurs: RADIATEURS_EAU, central: true },
  { id: 'bois', label: 'Chaudière bois', icon: '🪵', match: /^chaudière bois/, energie: '4', emetteurs: RADIATEURS_EAU, central: true },
  { id: 'elec_chaud', label: 'Chaudière électrique', icon: '⚡', match: /^chaudière électrique/, energie: '1', emetteurs: RADIATEURS_EAU, central: true },
  { id: 'pac_eau', label: 'PAC air/eau', icon: '♨️', match: /^pac air\/eau/, energie: '1', emetteurs: RADIATEURS_EAU, central: true },
  { id: 'pac_geo', label: 'PAC eau/eau ou géothermique', icon: '♨️', match: /^pac (eau|géo)/, energie: '1', emetteurs: RADIATEURS_EAU, central: true },
  { id: 'pac_air', label: 'PAC air/air (clim réversible)', icon: '❄️', match: /^pac air\/air/, energie: '1', emetteurs: ['5'], central: false },
  { id: 'hybride', label: 'PAC hybride', icon: '♨️', match: /^pompe à chaleur hybride/, energie: '1', emetteurs: RADIATEURS_EAU, central: true },
  {
    id: 'joule',
    label: 'Radiateurs électriques',
    icon: '⚡',
    match: /^(convecteur électrique|panneau rayonnant|radiateur électrique|autres émetteurs à effet joule|convecteur bi-jonction)/,
    energie: '1',
    emetteurs: ['3', '1', '2', '10', '4', '40'],
    central: false
  },
  { id: 'plancher_elec', label: 'Plancher / plafond rayonnant électrique', icon: '⚡', match: /^plancher ou plafond rayonnant/, energie: '1', emetteurs: ['8', '9', '6', '7'], central: false },
  { id: 'poele_bois', label: 'Poêle, insert, foyer bois', icon: '🪵', match: /^(cuisinière|foyer fermé|poêle bûche|insert)/, energie: '4', emetteurs: ['21'], central: false },
  { id: 'granules', label: 'Poêle à granulés', icon: '🪵', match: /^poêle à granulés/, energie: '5', emetteurs: ['21'], central: false },
  { id: 'poele_fossile', label: 'Poêle fioul / GPL / charbon', icon: '🛢️', match: /^poêle fioul/, energie: '3', emetteurs: ['22', '23', '20'], central: false },
  { id: 'radiateur_gaz', label: 'Radiateur gaz indépendant', icon: '🔥', match: /^radiateur à gaz/, energie: '2', emetteurs: ['19'], central: false },
  { id: 'air_chaud', label: 'Générateur d’air chaud', icon: '🔥', match: /^générateur à air chaud/, energie: '2', emetteurs: ['5'], central: true },
  { id: 'reseau', label: 'Réseau de chaleur urbain', icon: '🏙️', match: /^réseau de chaleur/, energie: '8', emetteurs: RADIATEURS_EAU, central: true },
  { id: 'charbon', label: 'Chaudière charbon', icon: '⚫', match: /^chaudière charbon/, energie: '11', emetteurs: RADIATEURS_EAU, central: true }
];

const stripFamille = (l: string, f: FamilleCh) => l.replace(f.match, '').trim() || l;

export function famillePourGenerateur(id: string): FamilleCh | undefined {
  const l = ENUMS.type_generateur_ch[id] ?? '';
  return FAMILLES_CH.find((f) => f.match.test(l));
}
export function modelesCh(f: FamilleCh): Option[] {
  return Object.entries(ENUMS.type_generateur_ch)
    .filter(([id, l]) => f.match.test(l) && !EXCLUS_CH.has(id) && !/multi bâtiment/.test(l))
    .map(([id, l]) => ({ value: id, label: cap(stripFamille(l, f)) }));
}
export function emetteurs(f: FamilleCh): Option[] {
  return opts('type_emission_distribution', f.emetteurs);
}

/** Énergie correcte pour un modèle (bois bûche vs plaquettes etc.) */
export function energiePour(f: FamilleCh, generateur: string) {
  const l = ENUMS.type_generateur_ch[generateur] ?? '';
  if (/granulés/.test(l)) return '5';
  if (/plaquette/.test(l)) return '6';
  if (f.id === 'hybride') return /gaz/.test(l) ? '2' : /fioul/.test(l) ? '3' : /bois/.test(l) ? '4' : '1';
  return f.energie;
}

export interface FamilleEcs {
  id: string;
  label: string;
  icon: string;
  match: RegExp;
  energie: string;
  stockage: 'oui' | 'non' | 'option';
}
export const FAMILLES_ECS: FamilleEcs[] = [
  { id: 'ballon', label: 'Ballon électrique (cumulus)', icon: '⚡', match: /^ballon électrique/, energie: '1', stockage: 'oui' },
  { id: 'instant_elec', label: 'Chauffe-eau électrique instantané', icon: '⚡', match: /^chauffe-eau électrique instantané/, energie: '1', stockage: 'non' },
  { id: 'cet', label: 'Chauffe-eau thermodynamique', icon: '♨️', match: /^cet /, energie: '1', stockage: 'oui' },
  { id: 'pac_ds', label: 'PAC double service', icon: '♨️', match: /^pac double service/, energie: '1', stockage: 'oui' },
  { id: 'instant_gaz', label: 'Chauffe-eau gaz instantané', icon: '🔥', match: /^chauffe-eau gaz/, energie: '2', stockage: 'non' },
  { id: 'accu_gaz', label: 'Accumulateur gaz', icon: '🔥', match: /^accumulateur gaz/, energie: '2', stockage: 'oui' },
  { id: 'gaz', label: 'Chaudière gaz (ECS seule)', icon: '🔥', match: /^chaudière gaz /, energie: '2', stockage: 'option' },
  { id: 'fioul', label: 'Chaudière fioul (ECS seule)', icon: '🛢️', match: /^chaudière fioul /, energie: '3', stockage: 'option' },
  { id: 'gpl', label: 'Chauffe-eau / chaudière GPL', icon: '🔥', match: /^(chaudière gpl|chauffe-eau gpl|accumulateur gpl)/, energie: '13', stockage: 'option' },
  { id: 'bois', label: 'Chaudière ou poêle bouilleur bois', icon: '🪵', match: /^(chaudière bois|poêle à bois bouilleur)/, energie: '4', stockage: 'option' },
  { id: 'reseau', label: 'Réseau de chaleur', icon: '🏙️', match: /^réseau de chaleur/, energie: '8', stockage: 'option' },
  { id: 'elec_chaud', label: 'Chaudière électrique', icon: '⚡', match: /^chaudière électrique/, energie: '1', stockage: 'option' }
];
export function familleEcs(id: string) {
  const l = ENUMS.type_generateur_ecs[id] ?? '';
  return FAMILLES_ECS.find((f) => f.match.test(l));
}
export function modelesEcs(f: FamilleEcs): Option[] {
  return Object.entries(ENUMS.type_generateur_ecs)
    .filter(([id, l]) => f.match.test(l) && !EXCLUS_ECS.has(id) && !/multi bâtiment/.test(l))
    .map(([id, l]) => ({ value: id, label: cap(l.replace(f.match, '').trim() || l) }));
}
export function energieEcs(f: FamilleEcs, gen: string) {
  const l = ENUMS.type_generateur_ecs[gen] ?? '';
  if (/granulés/.test(l)) return '5';
  if (/plaquette/.test(l)) return '6';
  return f.energie;
}

/** Générateur ECS équivalent pour un générateur de chauffage « double service ». */
export function ecsPourMixte(generateurCh: string): string | undefined {
  const l = ENUMS.type_generateur_ch[generateurCh] ?? '';
  const same = Object.entries(ENUMS.type_generateur_ecs).find(([, x]) => x === l)?.[0];
  if (same) return same;
  if (/^pac (air\/eau|eau|géo)|^pompe à chaleur hybride : partie pompe/.test(l)) {
    if (/avant 2008|2008 et 2014/.test(l)) return '11';
    if (/2015|2017/.test(l)) return '12';
    return '138';
  }
  if (/^chaudière électrique/.test(l)) return '118';
  return undefined;
}

export const ORIENTATIONS: Option[] = [
  { value: '2', label: 'Nord' },
  { value: '3', label: 'Est' },
  { value: '1', label: 'Sud' },
  { value: '4', label: 'Ouest' },
  { value: '5', label: 'Horizontal' }
];

export const ADJACENCES = opts('type_adjacence');
export const ADJ_MUR = opts('type_adjacence', ['1', '22', '2', '8', '9', '6', '7', '4', '10', '14', '15', '16', '17', '18', '19', '20', '21']);
export const ADJ_PB = opts('type_adjacence', ['5', '3', '6', '22', '2', '1', '8', '9', '7', '4', '19', '20', '21']);
export const ADJ_PH = opts('type_adjacence', ['11', '12', '13', '1', '22', '7', '4', '8', '9', '20', '21']);
export const ADJ_PORTE = opts('type_adjacence', ['1', '4', '14', '15', '16', '17', '18', '8', '9', '6', '19', '21']);
export const MATERIAUX_MUR = opts('materiaux_structure_mur');
export const TYPES_PB = opts('type_plancher_bas');
export const TYPES_PH = opts('type_plancher_haut');
export const DOUBLAGES = opts('type_doublage');
export const TYPES_ISOLATION = opts('type_isolation', ['3', '4', '5', '6', '7', '8', '9']);
export const PERIODES = opts('periode_construction');
export const ZONES = opts('zone_climatique', undefined, (l) => l.toUpperCase());
export const ALTITUDES = opts('classe_altitude');
export const INERTIES = opts('classe_inertie');
export const LNC_CFG = opts('cfg_isolation_lnc', ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11']);
export const TYPES_BAIE = opts('type_baie', ['4', '5', '7', '8', '6', '1', '2', '3']);
export const MENUISERIES = opts('type_materiaux_menuiserie', ['5', '3', '6', '7', '4', '1', '2']);
export const VITRAGES = opts('type_vitrage');
export const GAZ = opts('type_gaz_lame');
export const POSES = opts('type_pose', ['2', '1', '3']);
export const FERMETURES = opts('type_fermeture');
export const INCLINAISONS: Option[] = [
  { value: '3', label: 'Verticale (plus de 75°)' },
  { value: '2', label: 'Inclinée (25° à 75°)' },
  { value: '1', label: 'Peu inclinée (moins de 25°)' },
  { value: '4', label: 'Horizontale' }
];
export const MASQUES_PROCHES: Option[] = [
  { value: '', label: 'Aucun masque proche' },
  { value: 'balcon', label: 'Baie en fond de balcon ou fond et flanc de loggia' },
  { value: 'auvent', label: 'Baie sous un balcon ou un auvent' },
  { value: 'lateral', label: 'Paroi latérale, retour sans obstacle au sud' },
  { value: 'lateral_sud', label: 'Paroi latérale, retour faisant obstacle au sud' }
];
export const LIAISONS = opts('type_liaison', ['1', '3', '5', '4', '2']);
export const TYPES_PORTE = opts('type_porte');
export const VENTILATIONS = opts('type_ventilation');
export const INTERMITTENCES = opts('equipement_intermittence', ['1', '2', '3', '4', '5', '8']);
export const CLIMS = opts('type_generateur_fr', ['3', '2', '1', '7', '11', '15', '19', '20', '22']);
export const PIECES = ['Séjour', 'Cuisine', 'Chambre 1', 'Chambre 2', 'Chambre 3', 'Salle de bain', 'WC', 'Entrée', 'Bureau', 'Cellier', 'Garage', 'Combles'];

/** Zone climatique par département (arrêté du 31 mars 2021, annexe). */
const ZONE_DEPT: Record<string, string> = {};
const Z: Record<string, string> = {
  h1a: '02 14 27 59 60 61 62 75 76 77 78 80 91 92 93 94 95',
  h1b: '08 10 45 51 52 54 55 57 58 67 68 70 88 89 90',
  h1c: '01 03 05 15 19 21 23 25 38 39 42 43 63 69 71 73 74 87',
  h2a: '22 29 35 50 56',
  h2b: '16 17 18 28 36 37 41 44 49 53 72 79 85 86',
  h2c: '09 12 24 31 32 33 40 46 47 64 65 81 82',
  h2d: '04 07 26 48 84',
  h3: '06 11 13 2A 2B 30 34 66 83'
};
const ZONE_ID: Record<string, string> = { h1a: '1', h1b: '2', h1c: '3', h2a: '4', h2b: '5', h2c: '6', h2d: '7', h3: '8' };
for (const [z, depts] of Object.entries(Z)) for (const d of depts.split(' ')) ZONE_DEPT[d] = ZONE_ID[z];

export function departement(codePostal: string, codeInsee?: string) {
  const c = codeInsee || codePostal;
  if (!c) return '';
  if (c.startsWith('20')) {
    if (codeInsee) return codeInsee.slice(0, 2);
    return Number(codePostal) < 20200 ? '2A' : '2B';
  }
  return c.slice(0, 2);
}
export function zonePourDepartement(dept: string) {
  return ZONE_DEPT[dept] ?? '';
}
export function classeAltitude(m: number) {
  return m < 400 ? '1' : m <= 800 ? '2' : '3';
}
export function periodePourAnnee(a: number) {
  if (a < 1948) return '1';
  if (a <= 1974) return '2';
  if (a <= 1977) return '3';
  if (a <= 1982) return '4';
  if (a <= 1988) return '5';
  if (a <= 2000) return '6';
  if (a <= 2005) return '7';
  if (a <= 2012) return '8';
  if (a <= 2021) return '9';
  return '10';
}
