// Exécute le moteur Open3CL sur un Dossier et extrait les résultats utiles à l'interface.
// @ts-expect-error module JS sans types
import { calcul_3cl, get_conso_coeff_1_7_2027 } from '@open3cl/engine';
import tvs from '@open3cl/engine/tv.js';
import { ENUMS } from './enums';
import type { Dossier } from '../model';
import { buildDpe } from './builder';
import { pretPourCalcul } from './pret';
export { pretPourCalcul };

export interface Resultat {
  ok: true;
  pef: number; // coefficient d'énergie primaire de l'électricité appliqué
  ep: number; // kWhEP/m².an
  ges: number; // kgCO2/m².an
  classeEnergie: string;
  classeGes: string;
  classe: string; // la plus mauvaise des deux
  ep2027?: number;
  classe2027?: string;
  ef: { ch: number; ecs: number; fr: number; ecl: number; aux: number; total: number };
  epUsages: { ch: number; ecs: number; fr: number; ecl: number; aux: number };
  cout: { min: number; max: number; total: number };
  gv: number;
  deperditions: { murs: number; planchers: number; plafonds: number; baies: number; portes: number; ponts: number; air: number };
  besoinCh: number;
  confortEte?: string;
  qualiteIsolation?: Record<string, string>;
  dureeMs: number;
  dpe: unknown;
}
export interface Erreur {
  ok: false;
  message: string;
}

export const PEF_1_7_DEPUIS = '2027-01-01';
const CLASSES = 'ABCDEFG';
export const pire = (a: string, b: string) => (CLASSES.indexOf(a) > CLASSES.indexOf(b) ? a : b);
const r = (x: unknown, d = 0) => +(Number(x) || 0).toFixed(d);


type Ligne = Record<string, string>;
const TV = tvs as unknown as Record<string, Ligne[]>;

/** Le moteur (chemin calcul_3cl) attend bver et le coefficient de transparence de la véranda déjà calculés (3CL §6.3). */
function avecEts(dpe: ReturnType<typeof buildDpe>, d: Dossier) {
  const ets = (dpe.logement.enveloppe.ets_collection as { ets?: { donnee_entree: Ligne; donnee_intermediaire?: unknown } }).ets;
  if (!ets) return dpe;
  const zone = (ENUMS.zone_climatique[d.general.zone] ?? '').toUpperCase();
  const bver = TV.coef_reduction_deperdition.find((r) => r.zone_climatique && zone.startsWith(r.zone_climatique) && r.enum_cfg_isolation_lnc_id === ets.donnee_entree.enum_cfg_isolation_lnc_id)?.b;
  const t = TV.coef_transparence_ets.find((r) => r.tv_coef_transparence_ets_id === String(ets.donnee_entree.tv_coef_transparence_ets_id))?.coef_transparence_ets;
  ets.donnee_intermediaire = { bver: Number(bver), coef_transparence_ets: Number(t) };
  return dpe;
}

export function calculer(d: Dossier): Resultat | Erreur {
  const manque = pretPourCalcul(d);
  if (manque) return { ok: false, message: manque };
  const t0 = performance.now();
  let out;
  const err = console.error;
  const warn = console.warn;
  console.error = console.warn = () => {}; // le moteur est bavard
  try {
    out = calcul_3cl(avecEts(structuredClone(buildDpe(d)), d), { sanitize: true });
  } catch (e) {
    return { ok: false, message: `Calcul impossible : ${(e as Error).message}` };
  } finally {
    console.error = err;
    console.warn = warn;
  }
  if (!out) return { ok: false, message: 'Calcul impossible : données incomplètes' };
  const s = out.logement.sortie;
  const dep = s.deperdition;
  const ef = s.ef_conso;
  const ep = s.ep_conso;
  const ges = s.emission_ges;
  let ep2027: number | undefined, classe2027: string | undefined;
  try {
    const p = get_conso_coeff_1_7_2027(out);
    ep2027 = r(p?.ep_conso_5_usages_m2_2027);
    classe2027 = p?.classe_bilan_dpe_2027;
  } catch {
    /* projection facultative */
  }
  // PEF électricité paramétré par date de visite : 1,9 jusqu'au 31/12/2026, 1,7 ensuite.
  const pef17 = d.dateVisite >= PEF_1_7_DEPUIS && ep2027 !== undefined && !!classe2027;
  const epM2 = pef17 ? ep2027! : r(ep.ep_conso_5_usages_m2);
  const classeEnergie: string = pef17 ? classe2027! : ep.classe_bilan_dpe;
  return {
    ok: true,
    pef: pef17 ? 1.7 : 1.9,
    ep: epM2,
    ges: r(ges.emission_ges_5_usages_m2),
    classeEnergie,
    classeGes: ges.classe_emission_ges,
    classe: pire(classeEnergie, ges.classe_emission_ges),
    ep2027,
    classe2027,
    ef: {
      ch: r(ef.conso_ch),
      ecs: r(ef.conso_ecs),
      fr: r(ef.conso_fr),
      ecl: r(ef.conso_eclairage),
      aux: r(ef.conso_totale_auxiliaire),
      total: r(ef.conso_5_usages)
    },
    epUsages: { ch: r(ep.ep_conso_ch), ecs: r(ep.ep_conso_ecs), fr: r(ep.ep_conso_fr), ecl: r(ep.ep_conso_eclairage), aux: r(ep.ep_conso_totale_auxiliaire) },
    cout: { total: r(s.cout?.cout_5_usages), min: Math.round(((s.cout?.cout_5_usages || 0) * 0.85) / 10) * 10, max: Math.round(((s.cout?.cout_5_usages || 0) * 1.15) / 10) * 10 },
    gv: r(dep.deperdition_enveloppe, 1),
    deperditions: {
      murs: r(dep.deperdition_mur, 1),
      planchers: r(dep.deperdition_plancher_bas, 1),
      plafonds: r(dep.deperdition_plancher_haut, 1),
      baies: r(dep.deperdition_baie_vitree, 1),
      portes: r(dep.deperdition_porte, 1),
      ponts: r(dep.deperdition_pont_thermique, 1),
      air: r((dep.deperdition_renouvellement_air ?? 0), 1)
    },
    besoinCh: r(s.apport_et_besoin?.besoin_ch),
    confortEte: s.confort_ete?.enum_indicateur_confort_ete_id,
    qualiteIsolation: s.qualite_isolation,
    dureeMs: r(performance.now() - t0),
    dpe: out
  };
}
