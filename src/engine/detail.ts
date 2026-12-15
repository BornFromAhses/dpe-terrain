// Détail des calculs 3CL lu dans la sortie du moteur, pour l'annexe du rapport.
// Les valeurs intermédiaires viennent toutes du moteur ; on ne fait ici que des produits d'affichage (U × S × b, k × l).
/* eslint-disable @typescript-eslint/no-explicit-any */

export interface LigneParoi {
  famille: string;
  nom: string;
  surface: number; // m² ou m pour les ponts thermiques
  u: number; // W/m².K ou k en W/m.K
  b: number;
  h: number; // W/K
}

const liste = (c: any, k: string): any[] => c?.[k + '_collection']?.[k] ?? [];

export function paroisDeperditives(dpe: any): LigneParoi[] {
  const env = dpe.logement.enveloppe;
  const l: LigneParoi[] = [];
  const ajoute = (famille: string, nom: string, surface: number, u: number, b: number) => l.push({ famille, nom, surface, u, b, h: surface * u * b });
  for (const m of liste(env, 'mur')) ajoute('Murs', m.donnee_entree.description, m.donnee_entree.surface_paroi_opaque, m.donnee_intermediaire.umur, m.donnee_intermediaire.b);
  for (const p of liste(env, 'plancher_bas')) ajoute('Plancher bas', p.donnee_entree.description, p.donnee_entree.surface_paroi_opaque, p.donnee_intermediaire.upb_final, p.donnee_intermediaire.b);
  for (const p of liste(env, 'plancher_haut')) ajoute('Plafond / toiture', p.donnee_entree.description, p.donnee_entree.surface_paroi_opaque, p.donnee_intermediaire.uph, p.donnee_intermediaire.b);
  for (const x of liste(env, 'baie_vitree')) {
    const di = x.donnee_intermediaire;
    // 3CL : Ujn remplace Uw quand la baie a une fermeture (volet, persienne…)
    const u = x.donnee_entree.enum_type_fermeture_id && x.donnee_entree.enum_type_fermeture_id !== '1' ? di.ujn : di.uw;
    ajoute('Baies', x.donnee_entree.description, x.donnee_entree.surface_totale_baie, u, di.b);
  }
  for (const p of liste(env, 'porte')) ajoute('Portes', p.donnee_entree.description, p.donnee_entree.surface_porte, p.donnee_intermediaire.uporte, p.donnee_intermediaire.b);
  for (const p of liste(env, 'pont_thermique')) ajoute('Ponts thermiques', p.donnee_entree.description, p.donnee_entree.l * (p.donnee_entree.pourcentage_valeur_pont_thermique ?? 1), p.donnee_intermediaire.k, 1);
  return l;
}

/** Seuils des étiquettes (arrêté du 31 mars 2021 modifié), hors correctifs altitude et petites surfaces. */
export const SEUILS_EP = [70, 110, 180, 250, 330, 420];
export const SEUILS_GES = [6, 11, 30, 50, 70, 100];
