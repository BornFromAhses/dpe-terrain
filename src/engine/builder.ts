// Convertit un Dossier (modèle de saisie) en DPE au format XML ADEME (objet JSON équivalent),
// entrée attendue par le moteur Open3CL et base de l'export XML.
import type { Baie, Dossier, Isolation, Lnc, Mur, Porte, Source } from '../model';
import { ENUMS } from './enums';
import { ecsPourMixte } from './catalog';

const NON_LNC = new Set(['1', '2', '3', '5', '22']);
export const isLnc = (adj: string) => !NON_LNC.has(adj);
const n = (v: number | undefined, d = 2) => (v === undefined || isNaN(v) ? undefined : +v.toFixed(d));

/** Surface de baies + portes rattachées au mur (m²) */
export function surfaceOuvertures(d: Dossier, murId: string) {
  const b = d.baies.filter((x) => x.murId === murId).reduce((s, x) => s + x.surface * x.nombre, 0);
  const p = d.portes.filter((x) => x.murId === murId).reduce((s, x) => s + x.surface, 0);
  return b + p;
}

export function surfaceNetteMur(d: Dossier, m: Mur) {
  return Math.max(0, m.surface - surfaceOuvertures(d, m.id));
}

/** Méthode de saisie U ADEME selon la méthode d'isolation et la source */
function methodeU(iso: Isolation): string {
  const just = iso.source === 'justificatif';
  switch (iso.methode) {
    case 'non_isole':
      return '1';
    case 'inconnue':
      return '2';
    case 'periode':
      return '7';
    case 'epaisseur':
      return just ? '4' : '3';
    case 'r':
      return just ? '6' : '5';
    case 'u':
      return '9';
  }
}

function typeIsolation(iso: Isolation): string {
  if (iso.methode === 'non_isole') return '2';
  if (iso.methode === 'inconnue') return '1';
  return iso.typeIsolation || '9';
}

function isolationFields(iso: Isolation, uField: string) {
  const o: Record<string, unknown> = {
    enum_type_isolation_id: typeIsolation(iso),
    enum_methode_saisie_u_id: methodeU(iso)
  };
  if (iso.methode === 'periode' && iso.periodeIsolation) o.enum_periode_isolation_id = iso.periodeIsolation;
  if (iso.methode === 'epaisseur') o.epaisseur_isolation = iso.epaisseur ?? 0;
  if (iso.methode === 'r') o.resistance_isolation = iso.r ?? 0;
  if (iso.methode === 'u') o[uField] = iso.u ?? 0;
  return o;
}

function lncFields(adj: string, lnc: Lnc | undefined, surface: number) {
  if (!isLnc(adj)) return {};
  const l = lnc ?? { aiu: surface, aue: surface, cfg: '2' };
  return { surface_aiu: n(l.aiu), surface_aue: n(l.aue), enum_cfg_isolation_lnc_id: l.cfg };
}

function methodeApplication(d: Dossier) {
  return d.general.typeBien === 'maison' ? '1' : '2';
}

function perimetreBaie(b: Baie) {
  // Approximation : baie de proportions 1 x 1,2 → périmètre ≈ 4,02 √S (hors appui compté)
  return 4.02 * Math.sqrt(Math.max(b.surface, 0)) * b.nombre;
}
function perimetrePorte(p: Porte) {
  const h = 2.15;
  const w = p.surface / h;
  return 2 * h + w;
}

/** Ponts thermiques générés automatiquement depuis l'enveloppe (valeurs forfaitaires). */
export function pontsThermiques(d: Dossier) {
  const out: { de: Record<string, unknown> }[] = [];
  const hauteur = d.general.hsp * Math.max(1, d.general.niveaux);
  const NON_PT = ['14', '15', '16', '17', '18', '22'];
  const pbDep = d.planchersBas.filter((p) => !NON_PT.includes(p.adjacence));
  const phLourds = d.planchersHauts.filter((p) => !NON_PT.includes(p.adjacence) && ['8', '11'].includes(p.type));
  d.murs.forEach((m, i) => {
      // Pas de pont thermique sur les parois mitoyennes ni sur les circulations communes (méthode 3CL §3.4).
      if (['14', '15', '16', '17', '18', '22'].includes(m.adjacence)) return;
      const longueur = m.surface / Math.max(hauteur, 1);
      const ref = `M${i}`;
      if (pbDep[0]) {
        out.push({
          de: {
            description: `${m.libelle} / ${pbDep[0].libelle}`,
            reference: `PT-PB-${i}`,
            reference_1: ref,
            reference_2: `PB${d.planchersBas.indexOf(pbDep[0])}`,
            l: n(longueur),
            enum_methode_saisie_pont_thermique_id: '1',
            enum_type_liaison_id: '1',
            pourcentage_valeur_pont_thermique: 1
          }
        });
      }
      if (phLourds[0]) {
        out.push({
          de: {
            description: `${m.libelle} / ${phLourds[0].libelle}`,
            reference: `PT-PH-${i}`,
            reference_1: ref,
            reference_2: `PH${d.planchersHauts.indexOf(phLourds[0])}`,
            l: n(longueur),
            enum_methode_saisie_pont_thermique_id: '1',
            enum_type_liaison_id: '3',
            pourcentage_valeur_pont_thermique: 1
          }
        });
      }
      d.baies.forEach((b, j) => {
        if (b.murId !== m.id) return;
        out.push({
          de: {
            description: `${m.libelle} / ${b.libelle}`,
            reference: `PT-B-${j}`,
            reference_1: ref,
            reference_2: `B${j}`,
            l: n(perimetreBaie(b)),
            enum_methode_saisie_pont_thermique_id: '1',
            enum_type_liaison_id: '5',
            pourcentage_valeur_pont_thermique: 1
          }
        });
      });
      d.portes.forEach((p, j) => {
        if (p.murId !== m.id) return;
        out.push({
          de: {
            description: `${m.libelle} / ${p.libelle}`,
            reference: `PT-P-${j}`,
            reference_1: ref,
            reference_2: `P${j}`,
            l: n(perimetrePorte(p)),
            enum_methode_saisie_pont_thermique_id: '1',
            enum_type_liaison_id: '5',
            pourcentage_valeur_pont_thermique: 1
          }
        });
      });
    });
  return out.map((x) => ({ donnee_entree: x.de }));
}

// Masques solaires (3CL §6.2.2) : choix de la ligne des tables à partir de la saisie terrain.
const tranche = (v: number, bornes: number[]) => bornes.filter((b) => v >= b).length;
const groupeOrientation = (o: string) => (o === '2' ? 0 : o === '1' ? 1 : 2); // nord, sud, est/ouest

export function masqueProcheId(b: Baie): number | undefined {
  const m = b.masqueProche;
  if (!m) return 19;
  const av = tranche(m.avancee ?? 0, [1, 2, 3]);
  if (m.type === 'balcon') return b.orientation === '5' ? undefined : 1 + 4 * groupeOrientation(b.orientation) + av;
  if (m.type === 'auvent') return 13 + av;
  return m.type === 'lateral' ? 17 : 18;
}

export function masqueLointainId(b: Baie): number | undefined {
  if (b.masqueLointain === undefined || b.orientation === '5') return undefined;
  return 1 + 4 * groupeOrientation(b.orientation) + tranche(b.masqueLointain, [15, 30, 60]);
}

/** Secteurs des masques lointains non homogènes, selon l'orientation de la baie */
export const SECTEURS_MASQUE = (orientation: string) =>
  orientation === '3' || orientation === '4'
    ? ['Secteur latéral vers le sud', 'Secteur central vers le sud', 'Deux autres secteurs']
    : ['Deux secteurs latéraux', 'Deux secteurs centraux'];

export function masqueNonHomogeneId(orientation: string, secteur: number, hauteur: number) {
  const base = orientation === '3' || orientation === '4' ? 9 + 4 * secteur : 1 + 4 * secteur;
  return base + tranche(hauteur, [15, 30, 60]);
}

/** Ligne de la table coef_transparence_ets (3CL §6.3) */
export function transparenceEts(v: { menuiserie: string; vitrage: string; vir: boolean }) {
  if (v.menuiserie === '2') return 1;
  const col = ['3', '4'].includes(v.menuiserie) ? 0 : v.menuiserie === '5' ? 1 : v.menuiserie === '6' ? 2 : 3;
  const vit = v.vitrage === '1' ? 0 : v.vitrage === '3' ? 2 : 1;
  return 2 + col * 5 + (vit === 0 ? 0 : vit === 1 ? (v.vir ? 2 : 1) : v.vir ? 4 : 3);
}

/** Ponts thermiques relevés par le diagnostiqueur (remplacent la génération automatique). */
export function pontsSaisis(d: Dossier) {
  const ref = (id: string | undefined) => {
    if (!id) return undefined;
    const tables: [{ id: string }[], string][] = [
      [d.murs, 'M'],
      [d.planchersBas, 'PB'],
      [d.planchersHauts, 'PH'],
      [d.baies, 'B'],
      [d.portes, 'P']
    ];
    for (const [l, pre] of tables) {
      const i = l.findIndex((x) => x.id === id);
      if (i >= 0) return `${pre}${i}`;
    }
  };
  return (d.ponts ?? [])
    .filter((p) => ref(p.murId) && p.longueur > 0)
    .map((p, i) => ({
      donnee_entree: {
        description: p.libelle,
        reference: `PT${i}`,
        reference_1: ref(p.murId),
        ...(ref(p.autreId) ? { reference_2: ref(p.autreId) } : {}),
        l: n(p.longueur),
        enum_methode_saisie_pont_thermique_id: p.k ? '2' : '1',
        ...(p.k ? { k_saisi: p.k } : {}),
        enum_type_liaison_id: p.liaison,
        pourcentage_valeur_pont_thermique: 1
      }
    }));
}

const CARAC: Record<Source, string> = { defaut: '1', mesure: '1', justificatif: '2' };

export function buildDpe(d: Dossier) {
  const g = d.general;
  const sref = g.sref;
  const map = methodeApplication(d);
  const murRef = new Map(d.murs.map((m, i) => [m.id, `M${i}`]));

  const murs = d.murs.map((m, i) => {
    const sn = surfaceNetteMur(d, m);
    const u0Connu = m.materiau !== '1';
    return {
      donnee_entree: {
        description: m.libelle,
        reference: `M${i}`,
        enum_type_adjacence_id: m.adjacence,
        enum_orientation_id: m.orientation,
        surface_paroi_totale: n(m.surface),
        surface_paroi_opaque: n(sn),
        enum_materiaux_structure_mur_id: m.materiau,
        ...(m.epaisseurStructure ? { epaisseur_structure: m.epaisseurStructure } : {}),
        enum_methode_saisie_u0_id: m.isolation.methode === 'u' ? '5' : u0Connu ? '2' : '1',
        paroi_ancienne: g.materiauxAnciens && ['2', '3', '4', '5', '6', '7', '21'].includes(m.materiau) ? 1 : 0,
        enum_type_doublage_id: m.doublage,
        ...isolationFields(m.isolation, 'umur_saisi'),
        ...lncFields(m.adjacence, m.lnc, m.surface)
      }
    };
  });

  const pbs = d.planchersBas.map((p, i) => ({
    donnee_entree: {
      description: p.libelle,
      reference: `PB${i}`,
      enum_type_adjacence_id: p.adjacence,
      surface_paroi_opaque: n(p.surface),
      enum_type_plancher_bas_id: p.type,
      enum_methode_saisie_u0_id: p.type === '1' ? '1' : '2',
      ...isolationFields(p.isolation, 'upb_saisi'),
      ...(['3', '5', '6'].includes(p.adjacence)
        ? { calcul_ue: 1, perimetre_ue: n(p.perimetre ?? 4 * Math.sqrt(p.surface)), surface_ue: n(p.surface) }
        : {}),
      ...lncFields(p.adjacence, p.lnc, p.surface)
    }
  }));

  const phs = d.planchersHauts.map((p, i) => ({
    donnee_entree: {
      description: p.libelle,
      reference: `PH${i}`,
      enum_type_adjacence_id: p.adjacence,
      surface_paroi_opaque: n(p.surface),
      enum_type_plancher_haut_id: p.type,
      enum_methode_saisie_u0_id: p.type === '1' ? '1' : '2',
      ...isolationFields(p.isolation, 'uph_saisi'),
      ...lncFields(p.adjacence, p.lnc, p.surface)
    }
  }));

  const baies = d.baies.map((b, i) => {
    const mur = d.murs.find((m) => m.id === b.murId);
    const adj = mur?.adjacence ?? '1';
    const horizontal = b.orientation === '5';
    return {
      donnee_entree: {
        description: b.libelle,
        reference: `B${i}`,
        ...(b.murId ? { reference_paroi: murRef.get(b.murId) } : {}),
        enum_type_adjacence_id: adj,
        surface_totale_baie: n(b.surface * b.nombre),
        nb_baie: b.nombre,
        enum_type_vitrage_id: b.vitrage,
        enum_inclinaison_vitrage_id: b.inclinaison ?? (horizontal ? '4' : '3'),
        ...(['2', '3', '4'].includes(b.vitrage)
          ? { enum_type_gaz_lame_id: b.gaz, epaisseur_lame: b.epaisseurLame, vitrage_vir: b.vir ? 1 : 0 }
          : {}),
        enum_methode_saisie_perf_vitrage_id: b.uw ? '13' : '1',
        ...(b.uw ? { uw_saisi: b.uw } : {}),
        enum_type_materiaux_menuiserie_id: b.menuiserie,
        enum_type_baie_id: b.typeBaie,
        double_fenetre: 0,
        enum_type_fermeture_id: b.fermeture,
        presence_retour_isolation: b.retourIsolation ? 1 : 0,
        largeur_dormant: b.largeurDormant ?? 5,
        enum_type_pose_id: b.pose,
        enum_orientation_id: b.orientation,
        ...(masqueProcheId(b) ? { tv_coef_masque_proche_id: masqueProcheId(b) } : {}),
        ...(masqueLointainId(b) ? { tv_coef_masque_lointain_homogene_id: masqueLointainId(b) } : {}),
        ...(b.masquesNonHomogenes?.length
          ? {
              masque_lointain_non_homogene_collection: {
                masque_lointain_non_homogene: b.masquesNonHomogenes.map((m) => ({
                  tv_coef_masque_lointain_non_homogene_id: masqueNonHomogeneId(b.orientation, m.secteur, m.hauteur)
                }))
              }
            }
          : {}),
        ...lncFields(adj, mur?.lnc, b.surface * b.nombre)
      }
    };
  });

  const portes = d.portes.map((p, i) => {
    const mur = d.murs.find((m) => m.id === p.murId);
    const adj = p.adjacence;
    return {
      donnee_entree: {
        description: p.libelle,
        reference: `P${i}`,
        ...(p.murId ? { reference_paroi: murRef.get(p.murId) } : {}),
        enum_type_adjacence_id: adj,
        surface_porte: n(p.surface),
        enum_methode_saisie_uporte_id: p.u ? '2' : '1',
        ...(p.u ? { uporte_saisi: p.u } : {}),
        enum_type_porte_id: p.type,
        enum_type_pose_id: p.pose,
        presence_retour_isolation: p.retourIsolation ? 1 : 0,
        largeur_dormant: p.largeurDormant ?? 5,
        ...lncFields(adj, mur?.lnc, p.surface)
      }
    };
  });

  const mixtes = new Map(d.ecs.filter((e) => e.mixteAvec).map((e) => [e.mixteAvec!, e]));

  const chauffages = d.chauffages.map((c, i) => {
    const surf = n(sref * c.part);
    const mixte = mixtes.has(c.id);
    const central = !['1', '2', '3', '4', '6', '7', '8', '9', '10', '19', '20', '21', '22', '23', '40', '41'].includes(c.emetteur);
    return {
      donnee_entree: {
        description: c.libelle,
        reference: `CH${i}`,
        surface_chauffee: surf,
        nombre_niveau_installation_ch: g.niveaux,
        enum_cfg_installation_ch_id: c.appoint ? '3' : '1',
        cle_repartition_ch: 1,
        enum_type_installation_id: '1',
        enum_methode_calcul_conso_id: '1'
      },
      emetteur_chauffage_collection: {
        emetteur_chauffage: [
          {
            donnee_entree: {
              description: ENUMS.type_emission_distribution[c.emetteur],
              reference: `CH${i}-E`,
              surface_chauffee: surf,
              enum_type_emission_distribution_id: c.emetteur,
              ...(central ? { reseau_distribution_isole: c.reseauIsole ? 1 : 0 } : {}),
              enum_equipement_intermittence_id: c.intermittence,
              enum_type_chauffage_id: central ? '2' : '1',
              enum_type_regulation_id: c.regulationPiece ? '2' : '1',
              enum_temp_distribution_ch_id: central ? (c.tempDistribution ?? '4') : '1',
              enum_periode_installation_emetteur_id: c.periodeEmetteur ?? '1',
              enum_lien_generateur_emetteur_id: '1'
            }
          }
        ]
      },
      generateur_chauffage_collection: {
        generateur_chauffage: [
          {
            donnee_entree: {
              description: c.libelle,
              reference: `CH${i}-G`,
              ...(mixte ? { reference_generateur_mixte: `MIXTE-${i}` } : {}),
              enum_type_generateur_ch_id: c.generateur,
              enum_usage_generateur_id: mixte ? '3' : '1',
              enum_type_energie_id: c.energie,
              position_volume_chauffe: 1,
              ...(c.ventouse !== undefined ? { presence_ventouse: c.ventouse ? 1 : 0 } : {}),
              ...(c.veilleuse !== undefined ? { presence_veilleuse: c.veilleuse ? 1 : 0 } : {}),
              ...(c.regulationCombustion !== undefined ? { presence_regulation_combustion: c.regulationCombustion ? 1 : 0 } : {}),
              enum_methode_saisie_carac_sys_id: c.puissance ? '2' : CARAC[c.source],
              enum_lien_generateur_emetteur_id: '1'
            },
            ...(c.puissance ? { donnee_intermediaire: { pn: c.puissance * 1000 } } : {})
          },
          ...(c.appoint
            ? [
                {
                  donnee_entree: {
                    description: ENUMS.type_generateur_ch[c.appoint],
                    reference: `CH${i}-A`,
                    enum_type_generateur_ch_id: c.appoint,
                    enum_usage_generateur_id: '1',
                    enum_type_energie_id: '4',
                    position_volume_chauffe: 1,
                    enum_methode_saisie_carac_sys_id: '1',
                    enum_lien_generateur_emetteur_id: '1'
                  }
                }
              ]
            : [])
        ]
      }
    };
  });

  const ecs = d.ecs.map((e, i) => {
    const chIndex = e.mixteAvec ? d.chauffages.findIndex((c) => c.id === e.mixteAvec) : -1;
    const ch = chIndex >= 0 ? d.chauffages[chIndex] : undefined;
    const gen = ch ? (ecsPourMixte(ch.generateur) ?? e.generateur) : e.generateur;
    const stockage = e.volume > 0 ? (ch ? '3' : '2') : '1';
    return {
      donnee_entree: {
        description: e.libelle,
        reference: `ECS${i}`,
        enum_cfg_installation_ecs_id: d.ecs.length > 1 ? '3' : '1',
        enum_type_installation_id: '1',
        enum_methode_calcul_conso_id: '1',
        surface_habitable: n(sref / d.ecs.length),
        nombre_logement: 1,
        nombre_niveau_installation_ecs: g.niveaux,
        enum_bouclage_reseau_ecs_id: '1',
        reseau_distribution_isole: 0
      },
      generateur_ecs_collection: {
        generateur_ecs: [
          {
            donnee_entree: {
              description: e.libelle,
              reference: `ECS${i}-G`,
              ...(ch ? { reference_generateur_mixte: `MIXTE-${chIndex}` } : {}),
              enum_type_generateur_ecs_id: gen,
              enum_usage_generateur_id: ch ? '3' : '2',
              enum_type_energie_id: ch ? ch.energie : e.energie,
              enum_methode_saisie_carac_sys_id: CARAC[e.source],
              enum_periode_installation_ecs_thermo_id: '3',
              enum_type_stockage_ecs_id: stockage,
              position_volume_chauffe: e.dansVolumeChauffe ? 1 : 0,
              volume_stockage: e.volume
            }
          }
        ]
      }
    };
  });

  const clims = d.clims.map((c, i) => ({
    donnee_entree: {
      description: c.libelle,
      reference: `FR${i}`,
      surface_clim: n(c.surface),
      enum_methode_calcul_conso_id: '1',
      enum_type_generateur_fr_id: c.generateur,
      enum_type_energie_id: c.energie,
      enum_methode_saisie_carac_sys_id: '1'
    }
  }));

  const inertieLourde = g.inertie === '1' || g.inertie === '2';
  const pt = d.ponts ? pontsSaisis(d) : pontsThermiques(d);

  return {
    numero_dpe: d.numeroAdeme || '',
    statut: 'ACTIF',
    administratif: {
      ...(d.dossierRemplace ? { dpe_a_remplacer: d.dossierRemplace } : {}),
      date_visite_diagnostiqueur: d.dateVisite,
      date_etablissement_dpe: d.dateEtablissement,
      enum_modele_dpe_id: '1',
      enum_version_id: '2.6',
      diagnostiqueur: { version_logiciel: '0.1.0', version_moteur_calcul: 'open3cl' },
      geolocalisation: {
        adresses: {
          adresse_bien: {
            adresse_brut: d.adresse.label,
            code_postal_brut: d.adresse.codePostal,
            nom_commune_brut: d.adresse.commune,
            label_brut: d.adresse.label,
            ...(d.adresse.banId ? { ban_id: d.adresse.banId, ban_citycode: d.adresse.codeInsee } : {})
          }
        }
      }
    },
    logement: {
      caracteristique_generale: {
        ...(g.annee ? { annee_construction: g.annee } : {}),
        enum_periode_construction_id: g.periode,
        enum_methode_application_dpe_log_id: map,
        surface_habitable_logement: n(sref),
        nombre_niveau_logement: g.niveaux,
        nombre_niveau_immeuble: g.typeBien === 'maison' ? g.niveaux : (g.niveauxImmeuble ?? 1),
        hsp: g.hsp,
        nombre_appartement: 1
      },
      meteo: {
        enum_zone_climatique_id: g.zone,
        enum_classe_altitude_id: g.altitude,
        batiment_materiaux_anciens: g.materiauxAnciens ? 1 : 0
      },
      enveloppe: {
        inertie: {
          inertie_plancher_bas_lourd: inertieLourde ? 1 : 0,
          inertie_plancher_haut_lourd: inertieLourde ? 1 : 0,
          inertie_paroi_verticale_lourd: g.inertie !== '4' ? 1 : 0,
          enum_classe_inertie_id: g.inertie
        },
        mur_collection: { mur: murs },
        plancher_bas_collection: { plancher_bas: pbs },
        plancher_haut_collection: { plancher_haut: phs },
        baie_vitree_collection: { baie_vitree: baies },
        porte_collection: { porte: portes },
        ets_collection: d.veranda
          ? {
              ets: {
                donnee_entree: {
                  description: 'Véranda',
                  reference: 'ETS0',
                  enum_cfg_isolation_lnc_id: d.veranda.cfg,
                  tv_coef_transparence_ets_id: transparenceEts(d.veranda)
                },
                baie_ets_collection: {
                  baie_ets: d.veranda.baies.map((b, i) => ({
                    donnee_entree: {
                      reference: `ETS0-B${i}`,
                      enum_orientation_id: b.orientation,
                      enum_inclinaison_vitrage_id: b.inclinaison,
                      surface_totale_baie: n(b.surface * b.nombre),
                      nb_baie: b.nombre
                    }
                  }))
                }
              }
            }
          : '',
        pont_thermique_collection: { pont_thermique: pt }
      },
      ventilation_collection: {
        ventilation: [
          {
            donnee_entree: {
              description: ENUMS.type_ventilation[d.ventilation.type],
              reference: 'V0',
              surface_ventile: n(sref),
              plusieurs_facade_exposee: d.ventilation.plusieursFacades ? 1 : 0,
              enum_methode_saisie_q4pa_conv_id: d.ventilation.q4pa ? '2' : '1',
              ...(d.ventilation.q4pa ? { q4pa_conv_saisi: d.ventilation.q4pa } : {}),
              enum_type_ventilation_id: d.ventilation.type,
              ventilation_post_2012: ['6', '9', '12', '15', '20', '22', '24', '28', '31', '33', '36', '38'].includes(
                d.ventilation.type
              )
                ? 1
                : 0
            }
          }
        ]
      },
      climatisation_collection: clims.length ? { climatisation: clims } : '',
      production_elec_enr: {
        donnee_entree: { reference: 'ENR0', presence_production_pv: 0, enum_type_enr_id: '1' }
      },
      installation_ecs_collection: { installation_ecs: ecs },
      installation_chauffage_collection: { installation_chauffage: chauffages }
    }
  };
}
