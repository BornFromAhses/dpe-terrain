import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../db';
import type { Resultat } from '../engine/calcul';
import { exporterArchive, telecharger } from '../lib/backup';
import { controler, controleTransmission, valeursParDefaut, type SectionId } from '../lib/controle';
import { versXml } from '../lib/xml';
import { uid, type Dossier } from '../model';
import type { Calcul } from '../store';
import { Field, Text } from '../ui/fields';
import { confirmer } from '../ui/liste';
import type { SectionProps } from './Sections';

export function Detail({ r }: { r: Resultat }) {
  const dep = r.deperditions;
  const total = Object.values(dep).reduce((s, x) => s + x, 0) || 1;
  const postes: [string, number][] = [
    ['Murs', dep.murs],
    ['Toiture / plafonds', dep.plafonds],
    ['Fenêtres', dep.baies],
    ['Portes', dep.portes],
    ['Planchers bas', dep.planchers],
    ['Ponts thermiques', dep.ponts],
    ['Renouvellement d’air', dep.air]
  ];
  const usages: [string, number, number][] = [
    ['Chauffage', r.ef.ch, r.epUsages.ch],
    ['Eau chaude', r.ef.ecs, r.epUsages.ecs],
    ['Refroidissement', r.ef.fr, r.epUsages.fr],
    ['Éclairage', r.ef.ecl, r.epUsages.ecl],
    ['Auxiliaires', r.ef.aux, r.epUsages.aux]
  ];
  const n = (x: number) => x.toLocaleString('fr-FR');
  return (
    <div className="detail">
      <h3>Déperditions (GV = {n(r.gv)} W/K)</h3>
      <ul className="barres">
        {postes.map(([l, v]) => (
          <li key={l}>
            <span>{l}</span>
            <span className="barre">
              <span style={{ width: `${(v / total) * 100}%` }} />
            </span>
            <b>{Math.round((v / total) * 100)} %</b>
          </li>
        ))}
      </ul>
      <h3>Consommations annuelles</h3>
      <table className="tableau">
        <thead>
          <tr>
            <th>Usage</th>
            <th>Énergie finale</th>
            <th>Énergie primaire</th>
          </tr>
        </thead>
        <tbody>
          {usages.map(([l, ef, ep]) => (
            <tr key={l}>
              <td>{l}</td>
              <td>{n(ef)} kWh</td>
              <td>{n(ep)} kWh</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">
        Besoin de chauffage {n(r.besoinCh)} kWh/an · facture estimée {n(r.cout.min)} à {n(r.cout.max)} €/an · électricité coefficient {String(r.pef).replace('.', ',')} · calcul en {r.dureeMs} ms (moteur Open3CL, méthode 3CL-DPE 2021)
      </p>
    </div>
  );
}

export function Bilan({ d, update, calcul, aller, ouvrirRapport, remplacer }: SectionProps & { calcul: Calcul | null; aller: (s: SectionId, id?: string) => void; ouvrirRapport: () => void; remplacer: () => void }) {
  const profil = useLiveQuery(() => db.profil.get('profil'), []);
  const anomalies = controler(d);
  const defauts = valeursParDefaut(d);
  const bloquants = controleTransmission(d, profil);
  const [mdp, setMdp] = useState('');
  const [numero, setNumero] = useState('');
  const r = calcul?.base.ok ? calcul.base : null;
  const transmis = d.statut === 'TRANSMIS_ADEME';

  const xml = () => (r ? versXml({ ...(r.dpe as object), administratif: { ...(r.dpe as { administratif: object }).administratif } }) : '');

  return (
    <>
      <section className="bloc">
        <h2>Contrôle du relevé</h2>
        {anomalies.length === 0 ? (
          <p className="ok-mark">Toutes les données obligatoires sont présentes.</p>
        ) : (
          <ul className="anomalies">
            {anomalies.map((a, i) => (
              <li key={i}>
                <button type="button" className={a.niveau} onClick={() => aller(a.section, a.elementId)}>
                  {a.message}
                </button>
              </li>
            ))}
          </ul>
        )}
        {defauts.length > 0 && (
          <>
            <h3>Valeurs par défaut appliquées</h3>
            <p className="intro">Elles pénalisent l’étiquette. Une photo d’observation ou un justificatif permet souvent de les remplacer.</p>
            <ul className="anomalies">
              {defauts.map((x) => (
                <li key={x.id}>
                  <button type="button" className="defaut" onClick={() => aller(x.section, x.id)}>
                    {x.libelle} : {x.quoi}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {r && (
        <section className="bloc">
          <h2>Détail des calculs</h2>
          <Detail r={r} />
        </section>
      )}

      <section className="bloc">
        <h2>Rapport et fichiers</h2>
        <div className="actions-col">
          <button type="button" className="btn primary" disabled={!r} onClick={ouvrirRapport}>
            Ouvrir le rapport PDF
          </button>
          <button type="button" className="btn" disabled={!r} onClick={() => telecharger(new Blob([xml()], { type: 'application/xml' }), `${d.reference}.xml`)}>
            Exporter le XML ADEME
          </button>
        </div>
        <h3>Sauvegarde de secours</h3>
        <p className="intro">Archive chiffrée du dossier complet (données, photos, XML), enregistrée sur l’appareil. Fonctionne sans réseau.</p>
        <div className="grid">
          <Field label="Mot de passe de l’archive" hint="8 caractères minimum. Sans lui, l’archive est illisible.">
            <Text type="password" value={mdp} onChange={setMdp} />
          </Field>
        </div>
        <button type="button" className="btn" disabled={mdp.length < 8} onClick={async () => telecharger(await exporterArchive(d, mdp, r ? xml() : undefined), `${d.reference}.dpez`)}>
          Télécharger la sauvegarde chiffrée
        </button>
      </section>

      <section className="bloc">
        <h2>Transmission à l’ADEME</h2>
        {transmis ? (
          <>
            <p className="ok-mark">
              Transmis le {new Date(d.dateTransmission!).toLocaleDateString('fr-FR')} sous le numéro <b>{d.numeroAdeme}</b>. Le dossier est verrouillé.
            </p>
            <p className="intro">Pour corriger une donnée, créez un DPE de remplacement : il reprend ce dossier et référence le numéro annulé.</p>
            <button type="button" className="btn" onClick={remplacer}>
              Créer un DPE de remplacement
            </button>
          </>
        ) : d.statut === 'ANNULE_REMPLACE' ? (
          <p className="intro">Ce DPE a été remplacé. Il reste consultable en lecture seule.</p>
        ) : (
          <>
            {bloquants.length > 0 ? (
              <ul className="anomalies">
                {bloquants.map((b) => (
                  <li key={b}>
                    <span className="bloquant">{b}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ok-mark">Le dossier est prêt à être transmis.</p>
            )}
            <p className="intro">
              Déposez le fichier XML sur l’Observatoire DPE-Audit, puis reportez ici le numéro à 13 caractères attribué. Le dossier sera alors verrouillé.
            </p>
            <div className="grid">
              <Field label="Numéro ADEME">
                <Text value={numero} placeholder="2669E1234567A" onChange={(v) => setNumero(v.toUpperCase().replace(/\s/g, ''))} />
              </Field>
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={bloquants.length > 0 || !/^[0-9A-Z]{13}$/.test(numero)}
              onClick={() => {
                if (!confirmer('Après enregistrement du numéro ADEME, le dossier ne sera plus modifiable. Continuer ?')) return;
                update(
                  (x) => {
                    x.numeroAdeme = numero;
                    x.statut = 'TRANSMIS_ADEME';
                    x.dateTransmission = new Date().toISOString();
                  },
                  'transmission ADEME',
                  numero
                );
              }}
            >
              Enregistrer le numéro et verrouiller
            </button>
          </>
        )}
      </section>

      <section className="bloc">
        <h2>Historique des modifications</h2>
        <details>
          <summary>{d.audit.length} modifications enregistrées</summary>
          <ul className="audit">
            {[...d.audit]
              .reverse()
              .slice(0, 300)
              .map((a, i) => (
                <li key={i}>
                  <time>{new Date(a.date).toLocaleString('fr-FR')}</time> {a.champ}
                  {a.apres !== undefined && typeof a.apres !== 'object' ? ` : ${String(a.apres)}` : ''}
                </li>
              ))}
          </ul>
        </details>
      </section>
    </>
  );
}

/** Duplique un dossier transmis en DPE de remplacement. */
export function dossierRemplacement(d: Dossier): Dossier {
  const now = new Date().toISOString();
  return {
    ...structuredClone(d),
    id: uid(),
    reference: `${d.reference}-R`,
    statut: 'BROUILLON',
    numeroAdeme: undefined,
    dateTransmission: undefined,
    dossierRemplace: d.numeroAdeme,
    createdAt: now,
    updatedAt: now,
    audit: [{ date: now, champ: `création en remplacement du DPE ${d.numeroAdeme}`, avant: undefined, apres: undefined }]
  };
}
