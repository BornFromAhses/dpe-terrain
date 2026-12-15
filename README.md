# DPE terrain

Application web installable (PWA) pour réaliser des diagnostics de performance énergétique (méthode 3CL-DPE 2021) sur le terrain, **entièrement hors ligne**, sur ordinateur, iPad et téléphone.

## Ce que fait l'app

- Dossiers stockés sur l'appareil (IndexedDB), photos compressées et horodatées (empreinte SHA-256), stockage protégé contre l'effacement.
- Saisie guidée par rubriques : généralités, murs, planchers, plafonds, baies et portes, ventilation, chauffage, eau chaude, climatisation.
- Calcul réglementaire en direct par le moteur open source [Open3CL](https://github.com/Open3CL/engine), exécuté dans un Web Worker (≈ 25 ms par calcul). Électricité : coefficient 1,9, puis 1,7 pour les visites à partir du 1er janvier 2027.
- Ponts thermiques générés automatiquement depuis l'enveloppe ; surfaces des fenêtres et portes déduites des murs.
- Alertes « valeur par défaut », contrôle de complétude cliquable, piste d'audit.
- Deux scénarios de travaux recalculés instantanément (étiquette projetée, coûts, économies).
- Rapport imprimable / PDF avec QR code de certification, export XML au format ADEME, sauvegarde `.dpez` chiffrée (AES-GCM 256).
- Verrouillage après saisie du numéro ADEME et création d'un DPE de remplacement.

### Pack multi-diagnostics (DDT)

Un dossier = une mission pour un client et un bien. Client, adresse, lots, niveaux et pièces sont saisis une seule fois et servent à tous les diagnostics.

- Ordre de mission : diagnostics obligatoires proposés selon la transaction (vente / location), la date du permis, l'âge des installations, la copropriété et la classe DPE ; devis depuis les tarifs, signature du client sur l'appareil (empreinte SHA-256, position GPS facultative), facture numérotée FAC-année-numéro, journal CSV.
- Mesurage Carrez / Boutin : calculateur multi-formes par pièce, déductions sous 1,80 m, dépendances et annexes, lots de moins de 8 m², report de la surface vers le DPE ; croquis à main levée par niveau.
- Électricité : 6 domaines + informations complémentaires, mesures (prise de terre contrôlée contre R × IΔn ≤ 50 V), mesures compensatoires, points non vérifiables motivés.
- Gaz : appareils, contrôles A1 / A2 / DGI / 32c ; procédure DGI bloquante avec signature sur place, hors ligne.
- Amiante : listes A et B par pièce, critère de décision, grilles d'état (score 1-3, EP/AC1/AC2), prélèvements ECH-xx, export CSV de la demande d'analyse et import des résultats.
- Plomb (CREP) : unités de diagnostic standard en un geste, import CSV de l'appareil XRF, classes 0 à 3, facteurs de dégradation et alerte ARS.
- ERP : pré-remplissage Géorisques en ligne, saisie manuelle hors ligne, validité 6 mois.
- Audit énergétique : reprend l'état initial du DPE, parcours en 2-3 étapes et rénovation en une étape, recalculés par le moteur 3CL.
- Synthèse : validité de chaque diagnostic, contrôle des certifications par domaine, clôture, DDT imprimable (garde, attestation R271-3, rapports, DPE réglementaire), nouvelle mission sur le même bien.

## Limites actuelles

- Pas de télétransmission directe à l'Observatoire ADEME (exige l'homologation du logiciel et des identifiants) : l'XML est exporté pour dépôt.
- Pas de serveur : pas de synchronisation multi-appareils ni de rôles (secrétariat, administrateur).
- XML non encore validé contre le XSD officiel ; dossiers non validés contre les cas-tests CSTB.
- DDT : libellés électricité / gaz à aligner sur les normes NF C16-600 et NF P45-500 en vigueur (payantes) ; pas d'export XML de l'audit, d'import d'un DPE par numéro ADEME, d'extranet client ni d'export FEC (journal CSV seulement).

## Développement

```sh
npm install
npm run dev      # http://localhost:5173/dpe-terrain/
npx vitest run   # tests du moteur et du catalogue d'équipements
npm run build
```

Le déploiement sur GitHub Pages se fait à chaque push sur `main` (`.github/workflows/pages.yml`).
