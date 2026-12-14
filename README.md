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

## Limites actuelles

- Pas de télétransmission directe à l'Observatoire ADEME (exige l'homologation du logiciel et des identifiants) : l'XML est exporté pour dépôt.
- Pas de serveur : pas de synchronisation multi-appareils ni de rôles (secrétariat, administrateur).
- XML non encore validé contre le XSD officiel ; dossiers non validés contre les cas-tests CSTB.

## Développement

```sh
npm install
npm run dev      # http://localhost:5173/dpe-terrain/
npx vitest run   # tests du moteur et du catalogue d'équipements
npm run build
```

Le déploiement sur GitHub Pages se fait à chaque push sur `main` (`.github/workflows/pages.yml`).
