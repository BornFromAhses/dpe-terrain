// État d'un dossier ouvert : sauvegarde automatique (500 ms), piste d'audit, calcul en Web Worker.
import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from './db';
import type { Dossier } from './model';
import { normaliserDdt } from './ddt/model';
import type { Erreur, Resultat } from './engine/calcul';

export type ScenarioRes = (Omit<Resultat, 'dpe'> | Erreur) | null;
export interface Calcul {
  base: Resultat | Erreur;
  scenarios: ScenarioRes[];
  audit?: { etapes: ScenarioRes[]; global: ScenarioRes };
}

const verrouille = (d: Dossier) => d.statut === 'TRANSMIS_ADEME' || d.statut === 'ANNULE_REMPLACE';

export function useDossier(id: string) {
  const [d, setD] = useState<Dossier | null | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef<Dossier | null>(null);

  useEffect(() => {
    db.dossiers.get(id).then((x) => {
      if (x) normaliserDdt(x);
      latest.current = x ?? null;
      setD(x ?? null);
    });
  }, [id]);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (latest.current) return db.dossiers.put(latest.current);
  }, []);

  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [flush]);

  /** Modifie le dossier. `champ` alimente la piste d'audit. */
  const update = useCallback(
    (fn: (x: Dossier) => void, champ?: string, valeur?: unknown, force = false) => {
      const cur = latest.current;
      if (!cur || (verrouille(cur) && !force)) return;
      const next: Dossier = structuredClone(cur);
      fn(next);
      next.updatedAt = new Date().toISOString();
      if (champ) {
        const last = next.audit[next.audit.length - 1];
        // Regroupe les frappes successives sur un même champ (< 1 min) en une seule entrée.
        if (last && last.champ === champ && Date.now() - Date.parse(last.date) < 60_000) Object.assign(last, { date: next.updatedAt, apres: valeur });
        else next.audit.push({ date: next.updatedAt, champ, avant: undefined, apres: valeur });
        if (next.audit.length > 2000) next.audit.splice(0, next.audit.length - 2000);
      }
      latest.current = next;
      setD(next);
      // Écrit au plus tard 500 ms après la première modification non enregistrée, même en saisie continue.
      timer.current ??= window.setTimeout(flush, 500);
    },
    [flush]
  );

  return { d, update, flush };
}

let worker: Worker | null = null;
let seq = 0;
function getWorker() {
  if (!worker) worker = new Worker(new URL('./engine/worker.ts', import.meta.url), { type: 'module' });
  return worker;
}

/** Recalcule 300 ms après la dernière modification. */
export function useCalcul(d: Dossier | null | undefined) {
  const [c, setC] = useState<Calcul | null>(null);
  const [enCours, setEnCours] = useState(false);
  useEffect(() => {
    if (!d) return;
    const w = getWorker();
    const id = ++seq;
    const t = setTimeout(() => {
      setEnCours(true);
      w.postMessage({ id, dossier: d });
    }, 300);
    const onMsg = (e: MessageEvent<Calcul & { id: number }>) => {
      if (e.data.id !== seq) return;
      setC(e.data);
      setEnCours(false);
    };
    w.addEventListener('message', onMsg);
    return () => {
      clearTimeout(t);
      w.removeEventListener('message', onMsg);
    };
  }, [d]);
  return { c, enCours };
}

/** État réseau vérifié par une requête réelle (navigator.onLine seul donne des faux positifs). */
export function useEnLigne() {
  const [ok, setOk] = useState(navigator.onLine);
  useEffect(() => {
    let stop = false;
    const ping = async () => {
      if (!navigator.onLine) return setOk(false);
      try {
        const r = await fetch(`https://api-adresse.data.gouv.fr/search/?q=paris&limit=1&_=${Date.now()}`, { method: 'GET', cache: 'no-store' });
        if (!stop) setOk(r.ok);
      } catch {
        if (!stop) setOk(false);
      }
    };
    ping();
    const t = setInterval(ping, 15_000);
    window.addEventListener('online', ping);
    window.addEventListener('offline', ping);
    return () => {
      stop = true;
      clearInterval(t);
      window.removeEventListener('online', ping);
      window.removeEventListener('offline', ping);
    };
  }, []);
  return ok;
}
