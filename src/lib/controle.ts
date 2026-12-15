// Contrôle de complétude et de cohérence (avant calcul et avant transmission).
import type { Profil } from '../db';
import type { Dossier } from '../model';
import { surfaceOuvertures } from '../engine/builder';

export type SectionId =
  | 'general'
  | 'murs'
  | 'planchers'
  | 'plafonds'
  | 'baies'
  | 'ponts'
  | 'ventilation'
  | 'chauffage'
  | 'ecs'
  | 'clim'
  | 'scenarios'
  | 'bilan'
  | 'mission'
  | 'pieces'
  | 'odm'
  | 'synthese'
  | 'mesurage'
  | 'elec'
  | 'gaz'
  | 'amiante'
  | 'plomb'
  | 'erp'
  | 'audit';

export interface Anomalie {
  section: SectionId;
  elementId?: string;
  niveau: 'bloquant' | 'alerte';
  message: string;
}

/** Valeur par défaut appliquée sur un élément : impact fort sur l'étiquette. */
export function valeursParDefaut(d: Dossier) {
  const out: { section: SectionId; id: string; libelle: string; quoi: string }[] = [];
  d.murs.forEach((m) => {
    if (m.adjacence === '22') return;
    if (m.isolation.methode === 'inconnue') out.push({ section: 'murs', id: m.id, libelle: m.libelle, quoi: 'isolation inconnue' });
    else if (m.materiau === '1') out.push({ section: 'murs', id: m.id, libelle: m.libelle, quoi: 'matériau inconnu' });
  });
  d.planchersBas.forEach((p) => {
    if (p.adjacence !== '22' && (p.isolation.methode === 'inconnue' || p.type === '1'))
      out.push({ section: 'planchers', id: p.id, libelle: p.libelle, quoi: p.type === '1' ? 'type inconnu' : 'isolation inconnue' });
  });
  d.planchersHauts.forEach((p) => {
    if (p.adjacence !== '22' && (p.isolation.methode === 'inconnue' || p.type === '1'))
      out.push({ section: 'plafonds', id: p.id, libelle: p.libelle, quoi: p.type === '1' ? 'type inconnu' : 'isolation inconnue' });
  });
  return out;
}

export function estParDefaut(d: Dossier, id: string) {
  return valeursParDefaut(d).find((x) => x.id === id);
}

export function controler(d: Dossier): Anomalie[] {
  const a: Anomalie[] = [];
  const g = d.general;
  const bloq = (section: SectionId, message: string, elementId?: string) => a.push({ section, message, elementId, niveau: 'bloquant' });
  const alerte = (section: SectionId, message: string, elementId?: string) => a.push({ section, message, elementId, niveau: 'alerte' });

  if (!d.adresse.label) bloq('mission', 'Adresse du bien manquante');
  if (!g.sref || g.sref <= 0) bloq('general', 'Surface de référence nulle');
  if (!g.zone) bloq('general', 'Zone climatique non déterminée');
  if (!g.periode) bloq('general', 'Période de construction manquante');
  if (!g.hsp || g.hsp < 1.8 || g.hsp > 6) alerte('general', 'Hauteur sous plafond inhabituelle');
  if (!d.commanditaire.nom) alerte('mission', 'Nom du commanditaire manquant');

  if (!d.murs.length) bloq('murs', 'Aucun mur saisi');
  d.murs.forEach((m) => {
    if (!m.surface) bloq('murs', `${m.libelle} : surface manquante`, m.id);
    const o = surfaceOuvertures(d, m.id);
    if (o > m.surface) bloq('murs', `${m.libelle} : les ouvertures (${o.toFixed(1)} m²) dépassent la surface du mur`, m.id);
    if (m.isolation.methode === 'epaisseur' && !m.isolation.epaisseur) bloq('murs', `${m.libelle} : épaisseur d’isolant manquante`, m.id);
    if (m.isolation.methode === 'r' && !m.isolation.r) bloq('murs', `${m.libelle} : résistance thermique manquante`, m.id);
    if (m.isolation.methode === 'u' && !m.isolation.u) bloq('murs', `${m.libelle} : valeur U manquante`, m.id);
    if (m.isolation.source === 'justificatif' && !m.photos.length) alerte('murs', `${m.libelle} : justificatif annoncé mais aucune pièce jointe`, m.id);
  });
  if (!d.planchersBas.length) bloq('planchers', 'Aucun plancher bas saisi');
  d.planchersBas.forEach((p) => !p.surface && bloq('planchers', `${p.libelle} : surface manquante`, p.id));
  if (!d.planchersHauts.length) bloq('plafonds', 'Aucun plafond ou toiture saisi');
  d.planchersHauts.forEach((p) => !p.surface && bloq('plafonds', `${p.libelle} : surface manquante`, p.id));
  d.baies.forEach((b) => {
    if (!b.surface) bloq('baies', `${b.libelle} : surface manquante`, b.id);
    if (!b.murId) alerte('baies', `${b.libelle} : rattacher à un mur pour déduire sa surface`, b.id);
  });
  if (!d.baies.length) alerte('baies', 'Aucune fenêtre saisie');
  if (!d.ventilation.type) bloq('ventilation', 'Système de ventilation non renseigné');
  if (!d.chauffages.length) bloq('chauffage', 'Aucun système de chauffage');
  const parts = d.chauffages.reduce((s, c) => s + c.part, 0);
  if (d.chauffages.length && Math.abs(parts - 1) > 0.01) alerte('chauffage', `Les parts de surface chauffée totalisent ${Math.round(parts * 100)} %`);
  if (!d.ecs.length) bloq('ecs', 'Aucune production d’eau chaude');

  const surfPb = d.planchersBas.reduce((s, p) => s + p.surface, 0);
  if (g.typeBien === 'maison' && g.sref && surfPb && surfPb < (g.sref / Math.max(g.niveaux, 1)) * 0.6)
    alerte('planchers', 'Surface de plancher bas faible par rapport à la surface de référence');
  return a;
}

/** Conditions réglementaires pour transmettre à l'ADEME. */
export function controleTransmission(d: Dossier, p: Profil | undefined): string[] {
  const e: string[] = [];
  if (!p?.numeroCertificat) e.push('Numéro de certificat du diagnostiqueur manquant (Réglages)');
  if (!p?.finValidite) e.push('Date de fin de validité du certificat manquante (Réglages)');
  else if (p.finValidite < d.dateVisite) e.push('Le certificat est expiré à la date de visite');
  if (!p?.assurance) e.push('Assurance RC Pro manquante (Réglages)');
  if (controler(d).some((x) => x.niveau === 'bloquant')) e.push('Des données obligatoires sont manquantes');
  const s2 = d.scenarios[1];
  if (!d.scenarios[0].travaux.length || !s2.travaux.length) e.push('Les deux scénarios de travaux sont obligatoires');
  return e;
}
