// État de chaque diagnostic du dossier : résumé, points bloquants avant clôture.
import { certificationValide, type Profil } from '../db';
import { controler } from '../lib/controle';
import type { Dossier } from '../model';
import { DOMAINES_ELEC, DOMAINES_GAZ } from './catalogues';
import type { ModuleId } from './model';
import { alertesPlomb, classePlomb, enAttenteLabo, mesurer, moduleDef, presenceAmiante } from './regles';

const pl = (n: number, s: string) => `${n} ${s}${n > 1 ? 's' : ''}`;
const fr2 = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

export function resume(d: Dossier, m: ModuleId): string {
  const x = d.ddt;
  switch (m) {
    case 'mesurage': {
      const r = mesurer(x.pieces);
      return x.pieces.length ? (x.mesurage.mode === 'BOUTIN' ? `${fr2(r.boutin)} m² habitables` : `${fr2(r.carrez)} m² Carrez${x.mesurage.mode === 'DOUBLE' ? ` · ${fr2(r.boutin)} m² Boutin` : ''}`) : 'Pièces à saisir';
    }
    case 'elec': {
      const n = Object.entries(x.elec.points).filter(([k, p]) => !k.startsWith('IC') && p.etat === 'anomalie' && !p.compensee).length;
      return Object.keys(x.elec.points).length ? (n ? pl(n, 'anomalie') : 'Aucune anomalie') : 'À faire';
    }
    case 'gaz': {
      const v = Object.values(x.gaz.points);
      if (!v.length) return 'À faire';
      if (v.some((p) => p.etat === 'DGI')) return 'Danger grave et immédiat';
      const n = v.filter((p) => ['A1', 'A2', '32c'].includes(p.etat)).length;
      return n ? pl(n, 'anomalie') : 'Aucune anomalie';
    }
    case 'amiante': {
      const a = x.amiante;
      if (!a.materiaux.length) return 'À faire';
      if (enAttenteLabo(a)) return 'En attente du laboratoire';
      const n = a.materiaux.filter((y) => presenceAmiante(y, a) === 'oui').length;
      return n ? `Amiante : ${pl(n, 'matériau')}` : 'Pas d’amiante repéré';
    }
    case 'plomb': {
      if (!x.plomb.uds.length) return 'À faire';
      const c = x.plomb.uds.map(classePlomb);
      const n3 = c.filter((k) => k === 3).length;
      const pos = c.filter((k) => (k ?? 0) > 0).length;
      return pos ? `${pl(pos, 'unité')} ≥ 1 mg/cm²${n3 ? `, dont ${n3} dégradée${n3 > 1 ? 's' : ''}` : ''}` : 'Pas de plomb au seuil';
    }
    case 'erp':
      return x.erp.date ? `Établi le ${new Date(x.erp.date).toLocaleDateString('fr-FR')}` : 'À établir';
    default:
      return '';
  }
}

/** Ce qui empêche de clôturer un diagnostic. */
export function bloquants(d: Dossier, m: ModuleId, p: Profil | undefined): string[] {
  const x = d.ddt;
  const out: string[] = [];
  const def = moduleDef(m);
  if (def.certif) {
    const domaine = m === 'amiante' && d.general.typeBien === 'appartement' && x.copropriete ? 'amiante' : def.certif;
    if (!certificationValide(p, domaine, d.dateVisite)) out.push(`Certification « ${def.court} » absente ou expirée à la date de visite (Réglages)`);
  }
  if (m !== 'erp' && !p?.assurance) out.push('Assurance RC Pro manquante (Réglages)');
  switch (m) {
    case 'dpe':
      if (controler(d).some((a) => a.niveau === 'bloquant')) out.push('Données obligatoires du DPE manquantes');
      break;
    case 'mesurage':
      if (!x.pieces.length) out.push('Aucune pièce mesurée');
      break;
    case 'elec': {
      const manque = DOMAINES_ELEC.filter((k) => k.id !== 'IC').flatMap((k) => k.points).filter((pt) => !x.elec.points[pt.id]).length;
      if (manque) out.push(`${pl(manque, 'point')} de contrôle à renseigner`);
      if (Object.values(x.elec.points).some((pt) => pt.etat === 'nv' && !pt.motif)) out.push('Motif manquant pour un point non vérifiable');
      break;
    }
    case 'gaz': {
      const manque = DOMAINES_GAZ.flatMap((k) => k.points).filter((pt) => !x.gaz.points[pt.id]).length;
      if (manque) out.push(`${pl(manque, 'point')} de contrôle à renseigner`);
      if (Object.entries(x.gaz.points).some(([id, pt]) => pt.etat === 'DGI' && !x.gaz.dgi.some((f) => f.pointId === id && f.signature))) out.push('Fiche DGI non signée');
      break;
    }
    case 'amiante':
      if (enAttenteLabo(x.amiante)) out.push('Résultats de laboratoire en attente');
      if (x.amiante.materiaux.some((y) => !presenceAmiante(y, x.amiante))) out.push('Matériau sans conclusion');
      break;
    case 'plomb':
      if (x.plomb.uds.some((u) => u.mesure === undefined)) out.push('Unités de diagnostic non mesurées');
      break;
    case 'erp':
      if (!x.erp.date || !x.erp.sismicite || !x.erp.radon) out.push('Date, sismicité et radon obligatoires');
      break;
  }
  return out;
}

/** Alertes qui demandent une confirmation explicite avant clôture. */
export const aConfirmer = (d: Dossier, m: ModuleId) => (m === 'plomb' ? alertesPlomb(d.ddt.plomb) : []);
