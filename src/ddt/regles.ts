// Règles réglementaires du pack DDT : fonctions pures, testées dans regles.test.ts.
import type { Dossier } from '../model';
import type { Amiante, Categorie, Forme, Materiau, ModuleId, Piece, Plomb, Ud } from './model';

export interface ModuleDef {
  id: ModuleId;
  label: string;
  court: string;
  certif?: string; // domaine de certification requis
}

export const MODULES: ModuleDef[] = [
  { id: 'dpe', label: 'DPE', court: 'DPE', certif: 'dpe' },
  { id: 'audit', label: 'Audit énergétique', court: 'Audit', certif: 'audit' },
  { id: 'mesurage', label: 'Mesurage Carrez / Boutin', court: 'Mesurage' },
  { id: 'elec', label: 'Électricité', court: 'Électricité', certif: 'elec' },
  { id: 'gaz', label: 'Gaz', court: 'Gaz', certif: 'gaz' },
  { id: 'amiante', label: 'Amiante', court: 'Amiante', certif: 'amiante' },
  { id: 'plomb', label: 'Plomb (CREP)', court: 'Plomb', certif: 'plomb' },
  { id: 'erp', label: 'État des risques (ERP)', court: 'ERP' }
];
export const moduleDef = (id: ModuleId) => MODULES.find((m) => m.id === id)!;

/* ------------------------------------------------------------ ordre de mission */

/** Le bien a-t-il été construit (permis délivré) avant cette date ? undefined si on ne sait pas. */
export function construitAvant(d: Dossier, date: string): boolean | undefined {
  if (d.ddt.datePermis) return d.ddt.datePermis < date;
  const a = d.general.annee;
  if (!a) return undefined;
  const an = +date.slice(0, 4);
  if (a < an) return true;
  if (a > an) return false;
  return date.slice(5) === '01-01' ? false : undefined;
}

const anneeVisite = (d: Dossier) => +d.dateVisite.slice(0, 4);

export type Obligation = { module: ModuleId; statut: 'obligatoire' | 'non' | 'a_verifier'; raison: string };

/** Arbre de décision de l'ordre de mission : diagnostics obligatoires selon la transaction et le bien. */
export function obligations(d: Dossier, classeDpe?: string): Obligation[] {
  const x = d.ddt;
  const vente = x.transaction === 'VENTE';
  const o: Obligation[] = [];
  const push = (module: ModuleId, statut: Obligation['statut'], raison: string) => o.push({ module, statut, raison });

  push('dpe', 'obligatoire', vente ? 'Toute vente' : 'Toute location');
  push('erp', 'obligatoire', 'Toute vente ou location (validité 6 mois)');

  if (vente) push('mesurage', x.copropriete ? 'obligatoire' : 'non', x.copropriete ? 'Lot de copropriété : surface Carrez' : 'Hors copropriété : Carrez non exigée');
  else push('mesurage', 'obligatoire', 'Location : surface habitable (Boutin)');

  const p97 = construitAvant(d, '1997-07-01');
  if (!vente) push('amiante', 'non', 'Location : pas de repérage dans le DDT (DAPP à tenir à disposition)');
  else push('amiante', p97 === undefined ? 'a_verifier' : p97 ? 'obligatoire' : 'non', p97 === undefined ? 'Date du permis à préciser (obligatoire avant le 1er juillet 1997)' : p97 ? 'Permis de construire antérieur au 1er juillet 1997' : 'Permis postérieur au 1er juillet 1997');

  const p49 = construitAvant(d, '1949-01-01');
  push('plomb', p49 === undefined ? 'a_verifier' : p49 ? 'obligatoire' : 'non', p49 === undefined ? 'Année de construction à préciser (obligatoire avant 1949)' : p49 ? 'Logement construit avant le 1er janvier 1949' : 'Construit après 1948');

  const ageElec = x.anneeElec ? anneeVisite(d) - x.anneeElec : undefined;
  push('elec', ageElec === undefined ? 'a_verifier' : ageElec > 15 ? 'obligatoire' : 'non', ageElec === undefined ? 'Année de l’installation à préciser (obligatoire au-delà de 15 ans)' : `Installation de ${ageElec} ans`);

  if (!x.presenceGaz) push('gaz', 'non', 'Pas d’installation de gaz');
  else {
    const ageGaz = x.anneeGaz ? anneeVisite(d) - x.anneeGaz : undefined;
    push('gaz', ageGaz === undefined ? 'a_verifier' : ageGaz > 15 ? 'obligatoire' : 'non', ageGaz === undefined ? 'Année de l’installation à préciser (obligatoire au-delà de 15 ans)' : `Installation de ${ageGaz} ans`);
  }

  const monopropriete = d.general.typeBien === 'maison' || !x.copropriete;
  const classes = d.dateVisite >= '2034-01-01' ? 'EFG' : d.dateVisite >= '2025-01-01' ? 'FG' : d.dateVisite >= '2023-04-01' ? 'G' : '';
  if (!vente || !monopropriete) push('audit', 'non', vente ? 'Bien en copropriété : audit non exigé' : 'Location : audit non exigé');
  else if (!classeDpe) push('audit', classes ? 'a_verifier' : 'non', `Obligatoire si le DPE classe le bien en ${classes.split('').join(', ')}`);
  else push('audit', classes.includes(classeDpe) ? 'obligatoire' : 'non', `Bien classé ${classeDpe}${classes.includes(classeDpe) ? ' : audit obligatoire à la vente' : ''}`);
  return o;
}

/* ------------------------------------------------------------ mesurage */

export function surfaceForme(f: Forme): number {
  const a = f.a ?? 0;
  const b = f.b ?? 0;
  const s = f.type === 'rect' ? a * b : f.type === 'tri' ? (a * b) / 2 : ((a + b) / 2) * (f.c ?? 0);
  return s * f.signe;
}
export const surfaceBrute = (p: Piece) => Math.max(0, p.formes.reduce((s, f) => s + surfaceForme(f), 0));
const retenue = (p: Piece) => Math.max(0, surfaceBrute(p) - (p.sousHauteur ?? 0) - (p.deductions ?? 0));

const DANS_CARREZ: Categorie[] = ['piece', 'service', 'dependance'];
const DANS_BOUTIN: Categorie[] = ['piece', 'service'];

export interface LigneMesurage {
  piece: Piece;
  brute: number;
  carrez: number;
  boutin: number;
  motif?: string;
}

/** Surfaces Carrez (privative) et Boutin (habitable) par pièce, avec motifs d'exclusion. */
export function mesurer(pieces: Piece[]) {
  const lignes: LigneMesurage[] = pieces.map((p) => {
    const r = retenue(p);
    const carrez = DANS_CARREZ.includes(p.categorie) ? r : 0;
    const boutin = DANS_BOUTIN.includes(p.categorie) ? r : 0;
    const motif = p.categorie === 'exclue' ? 'Local exclu (cave, garage, balcon, terrasse…)' : p.categorie === 'dependance' ? 'Dépendance : exclue de la surface habitable' : undefined;
    return { piece: p, brute: surfaceBrute(p), carrez, boutin, motif };
  });
  // Lot ou fraction de lot de moins de 8 m² : exclu de la surface Carrez.
  const parLot = new Map<string, number>();
  for (const l of lignes) if (l.piece.lot) parLot.set(l.piece.lot, (parLot.get(l.piece.lot) ?? 0) + l.carrez);
  const lotsExclus = [...parLot].filter(([, s]) => s > 0 && s < 8).map(([lot]) => lot);
  for (const l of lignes)
    if (l.piece.lot && lotsExclus.includes(l.piece.lot) && l.carrez) {
      l.carrez = 0;
      l.motif = `Lot ${l.piece.lot} inférieur à 8 m²`;
    }
  const tot = (k: 'carrez' | 'boutin') => Math.round(lignes.reduce((s, l) => s + l[k], 0) * 100) / 100;
  return { lignes, carrez: tot('carrez'), boutin: tot('boutin'), lotsExclus };
}

/* ------------------------------------------------------------ électricité */

/** Valeur maximale de la prise de terre pour la sensibilité du différentiel (R × IΔn ≤ 50 V). */
export const rTerreMax = (idnMa: number) => 50 / (idnMa / 1000);

/* ------------------------------------------------------------ amiante */

/** Liste A (flocages, calorifugeages, faux plafonds) : score 1, 2 ou 3. */
export function scoreListeA(m: Pick<Materiau, 'protection' | 'degradation' | 'risque'>): 1 | 2 | 3 | undefined {
  if (m.protection === 'etanche') return 1;
  if (!m.degradation) return undefined;
  if (m.degradation === 'generalisee') return 3;
  if (m.degradation === 'ponctuelle') return m.risque === 'fort' ? 3 : 2;
  return m.risque === 'fort' ? 2 : 1;
}
export const SCORE_A: Record<number, string> = {
  1: 'Score 1 : évaluation périodique de l’état de conservation sous 3 ans',
  2: 'Score 2 : mesure d’empoussièrement sous 3 mois',
  3: 'Score 3 : travaux de confinement ou de retrait sous 36 mois'
};

/** Liste B : EP, AC1 ou AC2. */
export function evaluationListeB(m: Pick<Materiau, 'protection' | 'degradation' | 'risque'>): 'EP' | 'AC1' | 'AC2' | undefined {
  if (m.protection === 'etanche') return 'EP';
  if (!m.degradation) return undefined;
  if (m.degradation === 'generalisee') return 'AC2';
  if (m.degradation === 'ponctuelle') return 'AC1';
  return m.risque === 'fort' ? 'AC1' : 'EP';
}
export const EVAL_B: Record<string, string> = {
  EP: 'EP : évaluation périodique',
  AC1: 'AC1 : action corrective de 1er niveau',
  AC2: 'AC2 : action corrective de 2e niveau'
};

/** Présence d'amiante d'un matériau, selon le critère de décision. */
export function presenceAmiante(m: Materiau, a: Amiante): 'oui' | 'non' | 'attente' | undefined {
  if (m.critere !== 'prelevement') return m.presence;
  const p = a.prelevements.find((x) => x.id === m.prelevementId);
  if (!p) return undefined;
  return p.resultat ? (p.resultat === 'positif' ? 'oui' : 'non') : 'attente';
}
export const enAttenteLabo = (a: Amiante) => a.prelevements.some((p) => !p.resultat);

/* ------------------------------------------------------------ plomb */

/** Classement d'une unité de diagnostic (arrêté du 19 août 2011). */
export function classePlomb(ud: Pick<Ud, 'mesure' | 'etat'>): 0 | 1 | 2 | 3 | undefined {
  if (ud.mesure === undefined) return undefined;
  if (ud.mesure < 1) return 0;
  return ud.etat === 'degrade' ? 3 : ud.etat === 'usage' ? 2 : 1;
}

/** Situations de risque de saturnisme ou de dégradation du bâti à signaler au préfet (ARS). */
export function alertesPlomb(p: Plomb): string[] {
  const out: string[] = [];
  if (p.facteurs.length) out.push('Facteur de dégradation du bâti relevé');
  const classes = p.uds.map((u) => ({ piece: u.piece ?? '', c: classePlomb(u) })).filter((x) => x.c !== undefined);
  if (classes.length) {
    const c3 = classes.filter((x) => x.c === 3).length;
    if (c3 / classes.length >= 0.2) out.push(`${Math.round((c3 / classes.length) * 100)} % des unités de diagnostic sont en classe 3 (seuil 20 %)`);
    const pieces = [...new Set(classes.map((x) => x.piece))];
    for (const pc of pieces) {
      const l = classes.filter((x) => x.piece === pc);
      const n3 = l.filter((x) => x.c === 3).length;
      if (n3 && n3 / l.length >= 0.5) out.push(`${pc || 'Une pièce'} : au moins 50 % d’unités en classe 3`);
    }
  }
  return out;
}

/* ------------------------------------------------------------ validité */

const plus = (iso: string, ans = 0, mois = 0) => {
  const x = new Date(iso);
  x.setFullYear(x.getFullYear() + ans, x.getMonth() + mois);
  x.setDate(x.getDate() - 1);
  return x.toISOString().slice(0, 10);
};

/** Fin de validité d'un diagnostic (undefined : validité illimitée). */
export function finValidite(d: Dossier, m: ModuleId): string | undefined {
  const v = d.dateVisite;
  const vente = d.ddt.transaction === 'VENTE';
  switch (m) {
    case 'dpe':
      return plus(d.dateEtablissement || v, 10);
    case 'audit':
      return plus(v, 5);
    case 'erp':
      return plus(d.ddt.erp.date || v, 0, 6);
    case 'elec':
    case 'gaz':
      return plus(v, vente ? 3 : 6);
    case 'amiante':
      return d.ddt.amiante.materiaux.some((x) => presenceAmiante(x, d.ddt.amiante) === 'oui') ? plus(v, 3) : undefined;
    case 'plomb':
      return d.ddt.plomb.uds.some((u) => (classePlomb(u) ?? 0) > 0) ? plus(v, vente ? 1 : 6) : undefined;
    default:
      return undefined;
  }
}

/* ------------------------------------------------------------ facturation */

export const numeroFacture = (annee: number, n: number) => `FAC-${annee}-${String(n).padStart(4, '0')}`;
export const totalHt = (l: { ht: number }[]) => Math.round(l.reduce((s, x) => s + (x.ht || 0), 0) * 100) / 100;
