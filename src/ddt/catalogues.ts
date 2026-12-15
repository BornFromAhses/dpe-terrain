// Référentiels embarqués des modules (hors ligne).
// Les libellés suivent la structure des arrêtés publics (électricité : arrêté du 28 septembre 2017 ;
// gaz : arrêté du 23 février 2018 ; amiante : annexe 13-9 du CSP ; plomb : arrêté du 19 août 2011).
// Les normes NF C16-600 et NF P45-500 sont payantes : vérifier les libellés exacts et codes d'anomalie
// avec la version en vigueur avant usage en production.

export interface PointControle {
  id: string;
  libelle: string;
  recommandation?: string;
  compensation?: string; // mesure compensatoire normée qui neutralise l'anomalie
  pieceEau?: boolean; // à vérifier dans chaque local avec baignoire ou douche
}
export interface Domaine {
  id: string;
  titre: string;
  points: PointControle[];
}

export const DOMAINES_ELEC: Domaine[] = [
  {
    id: 'B1',
    titre: 'Appareil général de commande et de protection (AGCP) et son accessibilité',
    points: [
      { id: 'B1.1', libelle: 'Absence d’appareil général de commande et de protection', recommandation: 'Installer un AGCP coupant l’ensemble de l’installation.' },
      { id: 'B1.2', libelle: 'AGCP non accessible (hauteur, local fermé, encombrement)', recommandation: 'Rendre l’AGCP accessible depuis le logement.' },
      { id: 'B1.3', libelle: 'AGCP n’assurant pas la coupure omnipolaire', recommandation: 'Remplacer l’AGCP par un appareil à coupure omnipolaire.' }
    ]
  },
  {
    id: 'B2',
    titre: 'Protection différentielle à l’origine de l’installation, prise de terre et mise à la terre',
    points: [
      { id: 'B2.1', libelle: 'Absence de dispositif différentiel à l’origine de l’installation', recommandation: 'Installer un dispositif différentiel adapté à la valeur de la prise de terre.' },
      { id: 'B2.2', libelle: 'Dispositif différentiel ne fonctionnant pas au test', recommandation: 'Remplacer le dispositif différentiel.' },
      {
        id: 'B2.3',
        libelle: 'Absence de prise de terre',
        recommandation: 'Réaliser une prise de terre et la relier à l’installation.',
        compensation: 'Circuits protégés par un dispositif différentiel haute sensibilité ≤ 30 mA'
      },
      { id: 'B2.4', libelle: 'Valeur de la prise de terre non adaptée à la sensibilité du différentiel (R × IΔn > 50 V)', recommandation: 'Améliorer la prise de terre ou installer un différentiel plus sensible.' },
      { id: 'B2.5', libelle: 'Absence de conducteur principal de protection ou de liaison équipotentielle principale', recommandation: 'Mettre en place le conducteur principal de protection.' },
      {
        id: 'B2.6',
        libelle: 'Socles de prise de courant ou circuits sans conducteur de protection',
        recommandation: 'Relier les circuits au conducteur de protection.',
        compensation: 'Circuits concernés protégés par un dispositif différentiel ≤ 30 mA'
      }
    ]
  },
  {
    id: 'B3',
    titre: 'Protection contre les surintensités adaptée à la section des conducteurs sur chaque circuit',
    points: [
      { id: 'B3.1', libelle: 'Absence de protection contre les surintensités à l’origine d’un circuit', recommandation: 'Installer un disjoncteur divisionnaire adapté.' },
      { id: 'B3.2', libelle: 'Calibre de protection non adapté à la section des conducteurs', recommandation: 'Adapter le calibre à la section des conducteurs.' },
      { id: 'B3.3', libelle: 'Fusibles à broches non calibrées ou réparés (fil de cuivre)', recommandation: 'Remplacer par des dispositifs calibrés.' }
    ]
  },
  {
    id: 'B4',
    titre: 'Liaison équipotentielle et installation adaptées aux locaux contenant une baignoire ou une douche',
    points: [
      { id: 'B4.1', libelle: 'Absence ou continuité défaillante de la liaison équipotentielle supplémentaire', recommandation: 'Réaliser la liaison équipotentielle supplémentaire.', pieceEau: true },
      { id: 'B4.2', libelle: 'Matériel électrique non adapté dans les volumes 0, 1 ou 2', recommandation: 'Déplacer ou remplacer le matériel selon les volumes.', pieceEau: true },
      { id: 'B4.3', libelle: 'Socle de prise de courant dans le volume 1 ou 2 non protégé', recommandation: 'Supprimer ou déplacer le socle hors volume.', pieceEau: true }
    ]
  },
  {
    id: 'B5',
    titre: 'Matériels présentant des risques de contacts directs avec des éléments sous tension, conducteurs non protégés',
    points: [
      { id: 'B5.1', libelle: 'Enveloppes de matériel manquantes ou détériorées', recommandation: 'Remplacer les enveloppes détériorées.' },
      { id: 'B5.2', libelle: 'Conducteurs nus ou parties actives accessibles', recommandation: 'Isoler ou protéger les parties actives.' },
      { id: 'B5.3', libelle: 'Conducteurs non protégés mécaniquement (hors conduit, goulotte ou plinthe)', recommandation: 'Placer les conducteurs sous conduit ou goulotte.' },
      { id: 'B5.4', libelle: 'Boîtes de connexion sans couvercle', recommandation: 'Fermer les boîtes de connexion.' }
    ]
  },
  {
    id: 'B6',
    titre: 'Matériels électriques vétustes ou inadaptés à l’usage',
    points: [
      { id: 'B6.1', libelle: 'Matériel vétuste (interrupteur à manette, douille en laiton, fil sous tube)', recommandation: 'Remplacer le matériel vétuste.' },
      { id: 'B6.2', libelle: 'Matériel inadapté à l’usage (prise sans terre en local humide, rallonge en installation fixe)', recommandation: 'Remplacer par du matériel adapté.' }
    ]
  },
  {
    id: 'IC',
    titre: 'Informations complémentaires',
    points: [
      { id: 'IC.1', libelle: 'Ensemble de l’installation protégé par au moins un différentiel ≤ 30 mA' },
      { id: 'IC.2', libelle: 'Socles de prise de courant de type à obturateurs' },
      { id: 'IC.3', libelle: 'Socles de prise de courant à puits (15 mm minimum)' }
    ]
  }
];

export const MOTIFS_NV = ['Impossibilité de couper le courant à la demande de l’occupant', 'Coffret plombé par le distributeur', 'Partie non accessible (encombrement, hauteur)', 'Local non visité (clé absente)'];

export const DOMAINES_GAZ: Domaine[] = [
  {
    id: 'C1',
    titre: 'Tuyauteries fixes et robinets de commande',
    points: [
      { id: 'C1.1', libelle: 'Étanchéité de la tuyauterie fixe (test à l’eau savonneuse ou détecteur)' },
      { id: 'C1.2', libelle: 'Tuyauterie en plomb (interdite en partie nouvelle)' },
      { id: 'C1.3', libelle: 'Robinet de commande d’appareil présent et accessible' },
      { id: 'C1.4', libelle: 'Extrémités de tuyauterie non raccordées obturées' },
      { id: 'C1.5', libelle: 'Flexible ou tuyau souple dans sa date limite d’utilisation et non traversant' }
    ]
  },
  {
    id: 'C2',
    titre: 'Ventilation des locaux (amenée et sortie d’air)',
    points: [
      { id: 'C2.1', libelle: 'Amenée d’air présente et non obstruée' },
      { id: 'C2.2', libelle: 'Sortie d’air haute présente et non obstruée' },
      { id: 'C2.3', libelle: 'Volume du local adapté aux appareils non raccordés' }
    ]
  },
  {
    id: 'C3',
    titre: 'Combustion et évacuation des produits de combustion',
    points: [
      { id: 'C3.1', libelle: 'Appareil raccordé : conduit de raccordement en bon état et étanche' },
      { id: 'C3.2', libelle: 'Teneur en CO mesurée dans l’ambiance inférieure au seuil' },
      { id: 'C3.3', libelle: 'VMC gaz : dispositif de sécurité collective (DSC) fonctionnel' },
      { id: 'C3.4', libelle: 'Appareil non raccordé (hors cuisson) installé dans une chambre ou salle de bain' }
    ]
  },
  {
    id: 'C4',
    titre: 'Compteur et organe de coupure',
    points: [
      { id: 'C4.1', libelle: 'Organe de coupure générale accessible et manœuvrable' },
      { id: 'C4.2', libelle: 'Compteur : anomalie à signaler au distributeur (32c)' }
    ]
  }
];

export const TUYAUTERIES = [
  { value: 'cuivre', label: 'Cuivre' },
  { value: 'acier', label: 'Acier' },
  { value: 'polyethylene', label: 'Polyéthylène' },
  { value: 'multicouche', label: 'Multicouche' },
  { value: 'plomb', label: 'Plomb' }
];

export const COMPOSANTS_AMIANTE: { id: string; liste: 'A' | 'B'; groupe: string; libelle: string }[] = [
  { id: 'A-floc', liste: 'A', groupe: 'Liste A', libelle: 'Flocages' },
  { id: 'A-calo', liste: 'A', groupe: 'Liste A', libelle: 'Calorifugeages' },
  { id: 'A-fp', liste: 'A', groupe: 'Liste A', libelle: 'Faux plafonds' },
  { id: 'B-murs-enduit', liste: 'B', groupe: 'Parois verticales intérieures', libelle: 'Murs et poteaux : enduits projetés' },
  { id: 'B-murs-dur', liste: 'B', groupe: 'Parois verticales intérieures', libelle: 'Murs et poteaux : revêtements durs (plaques, amiante-ciment)' },
  { id: 'B-poteaux', liste: 'B', groupe: 'Parois verticales intérieures', libelle: 'Entourages de poteaux (carton, amiante-ciment, matériau sandwich)' },
  { id: 'B-cloisons', liste: 'B', groupe: 'Parois verticales intérieures', libelle: 'Cloisons légères et préfabriquées, gaines et coffres verticaux' },
  { id: 'B-plafonds', liste: 'B', groupe: 'Planchers et plafonds', libelle: 'Plafonds, poutres, charpentes, gaines et coffres : enduits projetés, panneaux collés ou vissés' },
  { id: 'B-sol', liste: 'B', groupe: 'Planchers et plafonds', libelle: 'Planchers : dalles de sol, revêtements de sol' },
  { id: 'B-conduits', liste: 'B', groupe: 'Conduits, canalisations et équipements', libelle: 'Conduits de fluides (air, eau, autres) : conduits, enveloppes de calorifuges' },
  { id: 'B-clapets', liste: 'B', groupe: 'Conduits, canalisations et équipements', libelle: 'Clapets et volets coupe-feu, rebouchages' },
  { id: 'B-portes-cf', liste: 'B', groupe: 'Conduits, canalisations et équipements', libelle: 'Portes coupe-feu : joints (tresses, bandes)' },
  { id: 'B-vo', liste: 'B', groupe: 'Conduits, canalisations et équipements', libelle: 'Vide-ordures : conduits' },
  { id: 'B-toiture', liste: 'B', groupe: 'Éléments extérieurs', libelle: 'Toitures : plaques, ardoises, accessoires de couverture (fibres-ciment), bardeaux bitumineux' },
  { id: 'B-bardage', liste: 'B', groupe: 'Éléments extérieurs', libelle: 'Bardages et façades légères : plaques, ardoises, panneaux (fibres-ciment)' },
  { id: 'B-ext-conduits', liste: 'B', groupe: 'Éléments extérieurs', libelle: 'Conduits en toiture et façade : eaux pluviales, eaux usées, conduits de fumée (amiante-ciment)' }
];

export const FIBRES = ['Chrysotile', 'Amosite', 'Crocidolite', 'Trémolite', 'Actinolite', 'Anthophyllite'];

export const UD_STANDARD = ['Mur A', 'Mur B', 'Mur C', 'Mur D', 'Plafond', 'Plinthes', 'Porte', 'Huisserie de porte', 'Fenêtre (intérieur)', 'Fenêtre (extérieur)', 'Volets'];
export const SUBSTRATS = ['Plâtre', 'Bois', 'Métal', 'Béton', 'Brique', 'Pierre', 'Enduit'];
export const REVETEMENTS = ['Peinture', 'Papier peint', 'Vernis', 'Enduit', 'Toile de verre', 'Crépi', 'Faïence'];
export const substratParDefaut = (ud: string) => (/porte|huisserie|fenêtre|volets|plinthes/i.test(ud) ? 'Bois' : 'Plâtre');

export const FACTEURS_PLOMB = [
  { id: 'effondrement', libelle: 'Au moins un plancher ou plafond menaçant de s’effondrer, ou effondré en tout ou partie' },
  { id: 'eau', libelle: 'Traces importantes de coulures, ruissellement ou écoulement d’eau sur plusieurs unités d’une même pièce' },
  { id: 'humidite', libelle: 'Plusieurs unités d’une même pièce recouvertes de moisissures ou de nombreuses taches d’humidité' }
];

export const CERTIFICATIONS: { domaine: string; libelle: string }[] = [
  { domaine: 'dpe', libelle: 'DPE (sans mention)' },
  { domaine: 'dpe_mention', libelle: 'DPE avec mention' },
  { domaine: 'audit', libelle: 'Audit énergétique' },
  { domaine: 'amiante', libelle: 'Amiante (sans mention)' },
  { domaine: 'amiante_mention', libelle: 'Amiante avec mention' },
  { domaine: 'plomb', libelle: 'Plomb (CREP)' },
  { domaine: 'elec', libelle: 'Électricité' },
  { domaine: 'gaz', libelle: 'Gaz' },
  { domaine: 'termites', libelle: 'Termites' }
];
