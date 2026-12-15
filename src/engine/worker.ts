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
      : [null, null],
    audit: undefined as unknown
  };
  // Audit énergétique : chaque étape cumule les travaux des étapes précédentes.
  const a = dossier.ddt?.modules.includes('audit') && base.ok ? dossier.ddt.auditEnergetique : undefined;
  if (a) {
    const calc = (t: string[]) => (t.length ? strip(calculer(appliquerScenario(dossier, t))) : null);
    res.audit = { etapes: a.etapes.map((_, k) => calc([...new Set(a.etapes.slice(0, k + 1).flat())])), global: calc(a.global) };
  }
  (self as unknown as Worker).postMessage(res);
};
