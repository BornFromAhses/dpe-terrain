import { useLiveQuery } from 'dexie-react-hooks';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { db } from '../db';
import type { Resultat } from '../engine/calcul';
import { label } from '../engine/catalog';
import { surfaceNetteMur } from '../engine/builder';
import { coutScenario, TRAVAUX } from '../engine/scenarios';
import type { Dossier, Isolation, Source } from '../model';
import type { Calcul } from '../store';
import { Echelle, Pastille } from '../ui/etiquette';

const SRC: Record<Source, string> = { defaut: 'Valeur par défaut', mesure: 'Mesurée / observée', justificatif: 'Justifiée' };
const srcIso = (i: Isolation) => (i.methode === 'inconnue' ? SRC.defaut : i.methode === 'periode' ? 'Table (année d’isolation)' : SRC[i.source]);
const fr = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const date = (s: string) => new Date(s).toLocaleDateString('fr-FR');

const CONFORT: Record<string, string> = { '1': 'Insuffisant', '2': 'Moyen', '3': 'Bon' };

export function Rapport({ d, r, calcul, onClose }: { d: Dossier; r: Resultat; calcul: Calcul; onClose: () => void }) {
  const p = useLiveQuery(() => db.profil.get('profil'), []);
  const [qr, setQr] = useState<string>();
  useEffect(() => {
    if (p?.qrUrl) QRCode.toDataURL(p.qrUrl, { margin: 1, width: 240 }).then(setQr);
  }, [p?.qrUrl]);
  const fin = new Date(d.dateEtablissement);
  fin.setFullYear(fin.getFullYear() + 10);
  const dep = r.deperditions;
  const total = Object.values(dep).reduce((s, x) => s + x, 0) || 1;
  const pc = (x: number) => Math.round((x / total) * 100);

  return (
    <div className="rapport">
      <div className="rapport-barre no-print">
        <button className="btn ghost" onClick={onClose}>
          ‹ Retour au dossier
        </button>
        <button className="btn primary" onClick={() => window.print()}>
          Imprimer ou enregistrer en PDF
        </button>
      </div>

      <article className="page">
        <header className="r-tete">
          <div>
            <h1>Diagnostic de performance énergétique</h1>
            <p>Logement · méthode 3CL-DPE 2021</p>
          </div>
          <div className="r-num">
            <span>N° ADEME</span>
            <b>{d.numeroAdeme ?? 'non encore transmis'}</b>
            <span>
              Établi le {date(d.dateEtablissement)}, valable jusqu’au {fin.toLocaleDateString('fr-FR')}
            </span>
            {d.dossierRemplace && <span>Remplace le DPE n° {d.dossierRemplace}</span>}
          </div>
        </header>
        <div className="r-cols">
          <dl className="r-infos">
            <dt>Adresse</dt>
            <dd>
              {d.adresse.label}
              {d.adresse.complement && <>, {d.adresse.complement}</>}
            </dd>
            <dt>Type de bien</dt>
            <dd>{d.general.typeBien === 'maison' ? 'Maison individuelle' : 'Appartement'}</dd>
            <dt>Année de construction</dt>
            <dd>{d.general.annee ?? label('periode_construction', d.general.periode)}</dd>
            <dt>Surface de référence</dt>
            <dd>{fr(d.general.sref)} m²</dd>
            <dt>Commanditaire</dt>
            <dd>{d.commanditaire.nom}</dd>
          </dl>
          <div className="r-diag">
            <dl className="r-infos">
              <dt>Diagnostiqueur</dt>
              <dd>
                {p?.prenom} {p?.nom}
                {p?.cabinet && <>, {p.cabinet}</>}
              </dd>
              <dt>Certification</dt>
              <dd>
                {p?.organisme} n° {p?.numeroCertificat}, valide jusqu’au {p?.finValidite ? date(p.finValidite) : '–'}
              </dd>
              <dt>Assurance</dt>
              <dd>{p?.assurance}</dd>
            </dl>
            {qr && (
              <figure className="r-qr">
                <img src={qr} alt="QR code de vérification de la certification" />
                <figcaption>Vérifier la certification</figcaption>
              </figure>
            )}
          </div>
        </div>
        <h2>Performance énergétique et climatique</h2>
        <div className="r-etiquettes">
          <div>
            <h3>Consommation d’énergie</h3>
            <Echelle classe={r.classeEnergie} valeur={r.ep} unite="kWh/m²/an" />
          </div>
          <div>
            <h3>Émissions de gaz à effet de serre</h3>
            <Echelle classe={r.classeGes} valeur={r.ges} unite="kg CO₂/m²/an" ges />
          </div>
        </div>
        <div className="r-final">
          <Pastille classe={r.classe} size="l" />
          <p>
            Ce logement est classé <b>{r.classe}</b> : la classe retenue est la plus défavorable entre énergie et climat.
          </p>
        </div>
        <div className="r-cout">
          Estimation des coûts annuels d’énergie : <b>entre {fr(r.cout.min)} € et {fr(r.cout.max)} €</b> par an, aux prix moyens des énergies, pour un usage standard.
        </div>
      </article>

      <article className="page">
        <h2>Où partent les calories</h2>
        <div className="r-maison">
          <svg viewBox="0 0 360 250" role="img" aria-label="Répartition des déperditions">
            <path d="M40 110 L160 30 L280 110 L280 210 L40 210 Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
            <rect x="120" y="140" width="40" height="70" fill="none" stroke="currentColor" strokeWidth="2" />
            <rect x="190" y="135" width="50" height="35" fill="none" stroke="currentColor" strokeWidth="2" />
            <text x="160" y="22" textAnchor="middle">Toiture {pc(dep.plafonds)} %</text>
            <text x="20" y="160" textAnchor="middle">Murs</text>
            <text x="20" y="176" textAnchor="middle">{pc(dep.murs)} %</text>
            <text x="215" y="190" textAnchor="middle">Fenêtres {pc(dep.baies)} %</text>
            <text x="140" y="132" textAnchor="middle">Portes {pc(dep.portes)} %</text>
            <text x="160" y="232" textAnchor="middle" dy="8">Plancher bas {pc(dep.planchers)} %</text>
            <text x="160" y="95" textAnchor="middle">Air {pc(dep.air)} %</text>
            <text x="290" y="150">Ponts</text>
            <text x="290" y="166">thermiques</text>
            <text x="290" y="182">{pc(dep.ponts)} %</text>
          </svg>
          <div>
            <h3>Confort d’été</h3>
            <p className="r-confort">{CONFORT[r.confortEte ?? ''] ?? '–'}</p>
            <h3>Consommation par usage</h3>
            <table className="tableau">
              <tbody>
                <tr>
                  <td>Chauffage</td>
                  <td>{fr(r.ef.ch)} kWh EF</td>
                </tr>
                <tr>
                  <td>Eau chaude</td>
                  <td>{fr(r.ef.ecs)} kWh EF</td>
                </tr>
                <tr>
                  <td>Refroidissement</td>
                  <td>{fr(r.ef.fr)} kWh EF</td>
                </tr>
                <tr>
                  <td>Éclairage</td>
                  <td>{fr(r.ef.ecl)} kWh EF</td>
                </tr>
                <tr>
                  <td>Auxiliaires</td>
                  <td>{fr(r.ef.aux)} kWh EF</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <h2>Recommandations de travaux</h2>
        <table className="tableau r-scen">
          <thead>
            <tr>
              <th></th>
              <th>Travaux</th>
              <th>Après travaux</th>
              <th>Coût estimé</th>
            </tr>
          </thead>
          <tbody>
            {[0, 1].map((i) => {
              const s = d.scenarios[i];
              const res = calcul.scenarios[i];
              const [a, b] = coutScenario(d, s.travaux);
              return (
                <tr key={i}>
                  <th>{i === 0 ? 'Scénario 1' : 'Scénario 2'}</th>
                  <td>
                    {TRAVAUX.filter((t) => s.travaux.includes(t.id))
                      .map((t) => t.label)
                      .join(', ') || '–'}
                    {i === 1 && s.justification && <p className="muted">Justification : {s.justification}</p>}
                  </td>
                  <td>
                    {res && res.ok ? (
                      <>
                        <Pastille classe={res.classe} size="s" /> {res.ep} kWh/m²/an
                      </>
                    ) : (
                      '–'
                    )}
                  </td>
                  <td>{s.travaux.length ? `${fr(Math.round(a / 100) * 100)} à ${fr(Math.round(b / 100) * 100)} €` : '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <h2>Gestes au quotidien</h2>
        <ul className="r-gestes">
          <li>Régler le chauffage à 19 °C dans les pièces de vie, 17 °C dans les chambres, et baisser la nuit.</li>
          <li>Faire entretenir la chaudière ou la pompe à chaleur par un professionnel selon la réglementation.</li>
          <li>Ne pas obstruer les entrées d’air et nettoyer les bouches de ventilation.</li>
          <li>Régler l’eau chaude entre 55 et 60 °C.</li>
        </ul>
      </article>

      <article className="page">
        <h2>Fiche technique</h2>
        <table className="tableau r-fiche">
          <thead>
            <tr>
              <th>Élément</th>
              <th>Description</th>
              <th>Origine</th>
            </tr>
          </thead>
          <tbody>
            {d.murs.map((m) => (
              <tr key={m.id}>
                <td>{m.libelle}</td>
                <td>
                  {label('materiaux_structure_mur', m.materiau)}, {fr(surfaceNetteMur(d, m))} m² déperditifs, {label('orientation', m.orientation)}
                </td>
                <td>{srcIso(m.isolation)}</td>
              </tr>
            ))}
            {d.planchersBas.map((x) => (
              <tr key={x.id}>
                <td>{x.libelle}</td>
                <td>
                  {label('type_plancher_bas', x.type)}, {fr(x.surface)} m², sur {label('type_adjacence', x.adjacence)}
                </td>
                <td>{srcIso(x.isolation)}</td>
              </tr>
            ))}
            {d.planchersHauts.map((x) => (
              <tr key={x.id}>
                <td>{x.libelle}</td>
                <td>
                  {label('type_plancher_haut', x.type)}, {fr(x.surface)} m², sous {label('type_adjacence', x.adjacence)}
                </td>
                <td>{srcIso(x.isolation)}</td>
              </tr>
            ))}
            {d.baies.map((b) => (
              <tr key={b.id}>
                <td>{b.libelle}</td>
                <td>
                  {b.nombre} × {fr(b.surface)} m², {label('type_vitrage', b.vitrage)} {label('type_materiaux_menuiserie', b.menuiserie)}
                  {b.uw ? `, Uw ${fr(b.uw)}` : ''}
                </td>
                <td>{b.uw ? SRC.justificatif : 'Tables forfaitaires, relevé observé'}</td>
              </tr>
            ))}
            {d.portes.map((x) => (
              <tr key={x.id}>
                <td>{x.libelle}</td>
                <td>
                  {label('type_porte', x.type)}, {fr(x.surface)} m²
                </td>
                <td>{x.u ? SRC.justificatif : SRC.mesure}</td>
              </tr>
            ))}
            <tr>
              <td>Ventilation</td>
              <td>{label('type_ventilation', d.ventilation.type)}</td>
              <td>{SRC[d.ventilation.source]}</td>
            </tr>
            {d.chauffages.map((c) => (
              <tr key={c.id}>
                <td>{c.libelle}</td>
                <td>
                  {label('type_generateur_ch', c.generateur)}, {label('type_emission_distribution', c.emetteur)}, {Math.round(c.part * 100)} % de la surface
                </td>
                <td>{SRC[c.source]}</td>
              </tr>
            ))}
            {d.ecs.map((e) => (
              <tr key={e.id}>
                <td>{e.libelle}</td>
                <td>{e.mixteAvec ? 'Production par le générateur de chauffage' : label('type_generateur_ecs', e.generateur)}{e.volume ? `, ${e.volume} L` : ''}</td>
                <td>{SRC[e.source]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">
          Coefficient d’énergie primaire de l’électricité appliqué : {String(r.pef).replace('.', ',')}. Calcul réalisé avec le moteur Open3CL.
        </p>
      </article>
    </div>
  );
}
