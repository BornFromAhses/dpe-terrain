// Web Worker : exécute le moteur 3CL hors du fil de l'interface.
import { calculer } from './calcul';
import { appliquerScenario } from './scenarios';
import type { Dossier } from '../model';

self.onmessage = (e: MessageEvent<{ id: number; dossier: Dossier; scenarios?: boolean }>) => {
  const { id, dossier } = e.data;
  const base = calculer(dossier);
  const strip = <T extends { ok: boolean }>(r: T) => ({ ...r, dpe: undefined });
  const res = {
    id,
    base,
    scenarios: base.ok
      ? dossier.scenarios.map((s) => (s.travaux.length ? strip(calculer(appliquerScenario(dossier, s.travaux))) : null))
      : [null, null]
  };
  (self as unknown as Worker).postMessage(res);
};
