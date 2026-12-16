import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { db } from '../db';
import { importerArchive } from '../lib/backup';
import { dossierDemoCorrige, nouveauDossier } from '../sample';
import { MODULES } from '../ddt/regles';

const STATUTS: Record<string, string> = {
  BROUILLON: 'Brouillon',
  TERRAIN_EN_COURS: 'Visite en cours',
  PRET_A_TRANSMETTRE: 'Prêt à transmettre',
  TRANSMIS_ADEME: 'Transmis',
  ANNULE_REMPLACE: 'Remplacé'
};

const DEMO = dossierDemoCorrige().reference;

/** Supprime les maisons de démonstration (et leurs photos), sauf la plus récente de référence `garder`. */
async function supprimerDemos(garder?: string) {
  const demos = (await db.dossiers.orderBy('updatedAt').reverse().toArray()).filter((d) => d.reference.startsWith('DÉMO'));
  const garde = demos.find((d) => d.reference === garder);
  const ids = demos.filter((d) => d !== garde).map((d) => d.id);
  if (!ids.length) return;
  await db.transaction('rw', db.dossiers, db.photos, async () => {
    await db.dossiers.bulkDelete(ids);
    await db.photos.where('dossierId').anyOf(ids).delete();
  });
}

export function Accueil({ nav }: { nav: (h: string) => void }) {
  const dossiers = useLiveQuery(() => db.dossiers.orderBy('updatedAt').reverse().toArray(), []);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const fichier = useRef<HTMLInputElement>(null);

  const creer = async () => {
    const d = nouveauDossier((await db.dossiers.count()) + 1);
    await db.dossiers.put(d);
    nav(`#/d/${d.id}/mission`);
  };
  // Une seule maison de démonstration : la dernière version, sans les copies précédentes.
  const demos = async () => {
    await supprimerDemos();
    await db.dossiers.put(dossierDemoCorrige());
  };
  useEffect(() => {
    supprimerDemos(DEMO);
  }, []);
  const importer = async (f: File | undefined) => {
    if (!f) return;
    const mdp = window.prompt('Mot de passe de la sauvegarde');
    if (!mdp) return;
    try {
      const d = await importerArchive(f, mdp);
      setMsg(`Dossier ${d.reference} restauré.`);
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const liste = (dossiers ?? []).filter((d) => !q || `${d.reference} ${d.adresse.label} ${d.commanditaire.nom}`.toLowerCase().includes(q.toLowerCase()));
  const enCours = liste.filter((d) => !['TRANSMIS_ADEME', 'ANNULE_REMPLACE'].includes(d.statut));
  const archives = liste.filter((d) => ['TRANSMIS_ADEME', 'ANNULE_REMPLACE'].includes(d.statut));

  return (
    <main className="accueil">
      <div className="accueil-tete">
        <h1>Mes diagnostics</h1>
        <button className="btn primary grand" onClick={() => creer()}>
          + Nouveau dossier
        </button>
      </div>
      {(dossiers?.length ?? 0) > 3 && <input className="input recherche" type="search" placeholder="Rechercher une adresse, une référence, un client" value={q} onChange={(e) => setQ(e.target.value)} />}
      {msg && <p className="avert">{msg}</p>}

      {dossiers && dossiers.length === 0 && (
        <div className="bienvenue">
          <h2>Aucun dossier sur cet appareil</h2>
          <p>Créez votre premier dossier (DPE et autres diagnostics pour un même client et un même bien), ou ouvrez la maison de démonstration pour découvrir l’app : tout fonctionne aussi sans réseau.</p>
          <button className="btn" onClick={demos}>
            Ajouter la maison de démonstration
          </button>
        </div>
      )}

      {enCours.length > 0 && (
        <ul className="dossiers">
          {enCours.map((d) => (
            <li key={d.id}>
              <a href={`#/d/${d.id}/mission`} className="dossier-ligne">
                <b>{d.adresse.label || 'Adresse à saisir'}</b>
                <span>
                  {d.reference}
                  {d.commanditaire.nom && ` · ${d.commanditaire.nom}`} · visite le {new Date(d.dateVisite).toLocaleDateString('fr-FR')}
                </span>
                <span className="mods">
                  {MODULES.filter((m) => (d.ddt?.modules ?? ['dpe']).includes(m.id)).map((m) => (
                    <span key={m.id} className={'tag' + (d.ddt?.admin?.clos?.[m.id] ? ' tag-ok' : '')}>
                      {m.court}
                    </span>
                  ))}
                </span>
                <span className={'statut s-' + d.statut}>{STATUTS[d.statut]}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {archives.length > 0 && (
        <details className="archives">
          <summary>Transmis et remplacés ({archives.length})</summary>
          <ul className="dossiers">
            {archives.map((d) => (
              <li key={d.id}>
                <a href={`#/d/${d.id}/bilan`} className="dossier-ligne">
                  <b>{d.adresse.label}</b>
                  <span>
                    {d.numeroAdeme ?? d.reference} · {STATUTS[d.statut]}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="accueil-pied">
        <button className="btn ghost" onClick={() => fichier.current?.click()}>
          Restaurer une sauvegarde
        </button>
        {(dossiers?.length ?? 0) > 0 && (
          <button className="btn ghost" onClick={demos}>
            Maison de démonstration
          </button>
        )}
        <input ref={fichier} type="file" accept=".dpez" hidden onChange={(e) => (importer(e.target.files?.[0]), (e.target.value = ''))} />
      </div>
    </main>
  );
}
