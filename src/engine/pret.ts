// Léger : utilisable par l'interface sans charger le moteur.
import type { Dossier } from '../model';

/** Conditions minimales pour lancer le moteur sans qu'il échoue. */
export function pretPourCalcul(d: Dossier): string | null {
  const g = d.general;
  if (!g.sref) return 'Renseigner la surface de référence';
  if (!g.zone) return 'Renseigner l’adresse ou la zone climatique';
  if (!g.periode) return 'Renseigner la période de construction';
  if (!d.murs.length) return 'Ajouter au moins un mur';
  if (!d.planchersBas.length) return 'Ajouter un plancher bas';
  if (!d.planchersHauts.length) return 'Ajouter un plafond / toiture';
  if (!d.ventilation.type) return 'Renseigner la ventilation';
  if (!d.chauffages.length) return 'Ajouter un chauffage';
  if (!d.ecs.length) return 'Ajouter une production d’eau chaude';
  if (d.chauffages.some((c) => !c.generateur || !c.emetteur)) return 'Compléter le générateur de chauffage';
  if (d.ecs.some((e) => !e.mixteAvec && !e.generateur)) return 'Compléter la production d’eau chaude';
  if ([...d.murs, ...d.planchersBas, ...d.planchersHauts].some((p) => !p.surface)) return 'Une paroi n’a pas de surface';
  return null;
}
