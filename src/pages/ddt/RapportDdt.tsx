// DDT imprimable : page de garde, attestation (art. R271-3 CCH), puis un rapport par diagnostic.
// Le rapport DPE réglementaire existant est inséré tel quel. Impression ou PDF via le navigateur.
import { useLiveQuery } from 'dexie-react-hooks';
import type { ReactNode } from 'react';
import { avecDefauts, db, type Profil } from '../../db';
import { CERTIFICATIONS, COMPOSANTS_AMIANTE, DOMAINES_ELEC, DOMAINES_GAZ, FACTEURS_PLOMB } from '../../ddt/catalogues';
import { resume } from '../../ddt/cloture';
import type { ModuleId } from '../../ddt/model';
import { alertesPlomb, classePlomb, EVAL_B, evaluationListeB, finValidite, mesurer, MODULES, presenceAmiante, SCORE_A, scoreListeA, totalHt } from '../../ddt/regles';
import type { Resultat } from '../../engine/calcul';
import type { Dossier } from '../../model';
import type { Calcul } from '../../store';
import { Pastille } from '../../ui/etiquette';
import { Rapport } from '../Rapport';
import { dateFr, fr } from './commun';

const CERTIF_MODULE: Partial<Record<ModuleId, string>> = { dpe: 'dpe', audit: 'audit', elec: 'elec', gaz: 'gaz', amiante: 'amiante', plomb: 'plomb' };

export function RapportDdt({ d, r, calcul, quoi, onClose }: { d: Dossier; r: Resultat | null; calcul: Calcul | null; quoi: 'ddt' | 'facture'; onClose: () => void }) {
  const p = avecDefauts(useLiveQuery(() => db.profil.get('profil'), []));
  const x = d.ddt;
  const actifs = MODULES.filter((m) => x.modules.includes(m.id));
  const projet = !actifs.every((m) => x.admin.clos[m.id]);
  const pp = { d, p, projet: projet && quoi === 'ddt' };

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

      {quoi === 'facture' ? (
        <Facture d={d} p={p} />
      ) : (
        <>
          <PageDdt {...pp} titre="Dossier de diagnostic technique">
            <div className="ddt-garde">
              <div>
                <h1>Dossier de diagnostic technique</h1>
                <p>
                  {x.transaction === 'VENTE' ? 'Vente' : 'Location'} · {d.general.typeBien === 'maison' ? 'Maison individuelle' : 'Appartement'}
                  {d.general.annee ? ` construit en ${d.general.annee}` : ''}
                </p>
              </div>
              <dl className="ddt-infos">
                <dt>Adresse</dt>
                <dd>
                  {d.adresse.label}
                  {d.adresse.complement ? `, ${d.adresse.complement}` : ''}
                </dd>
                {x.cadastre && (
                  <>
                    <dt>Cadastre</dt>
                    <dd>{x.cadastre}</dd>
                  </>
                )}
                {x.lots.length > 0 && (
                  <>
                    <dt>Lots</dt>
                    <dd>{x.lots.map((l) => `${l.numero} ${l.designation}`).join(' ; ')}</dd>
                  </>
                )}
                <dt>Donneur d’ordre</dt>
                <dd>{d.commanditaire.nom}</dd>
                <dt>Date de visite</dt>
                <dd>{dateFr(d.dateVisite)}</dd>
                <dt>Opérateur</dt>
                <dd>
                  {p.prenom} {p.nom}, {p.cabinet}
                </dd>
              </dl>
            </div>
            <table className="ddt-table">
              <thead>
                <tr>
                  <th>Diagnostic</th>
                  <th>Conclusion</th>
                  <th>Validité</th>
                </tr>
              </thead>
              <tbody>
                {actifs.map((m) => {
                  const fin = finValidite(d, m.id);
                  return (
                    <tr key={m.id}>
                      <th>{m.label}</th>
                      <td>{m.id === 'dpe' ? r ? <span className="ddt-dpe"><Pastille classe={r.classe} size="s" /> {r.ep} kWh/m²/an · {r.ges} kg CO₂/m²/an</span> : 'Non calculé' : m.id === 'audit' ? auditResume(calcul) : resume(d, m.id)}</td>
                      <td>{fin ? `Jusqu’au ${dateFr(fin)}` : 'Illimitée'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </PageDdt>

          <PageDdt {...pp} titre="Attestation d’indépendance et de compétence">
            <p>
              Je soussigné(e) {p.prenom} {p.nom}, {p.cabinet}, atteste sur l’honneur, conformément à l’article R271-3 du code de la construction et de l’habitation, disposer des compétences certifiées requises, d’une assurance couvrant ma responsabilité professionnelle, et n’avoir aucun lien de nature à porter atteinte à mon impartialité et à mon indépendance ni avec le propriétaire ou son mandataire, ni avec une entreprise pouvant réaliser des travaux sur les ouvrages pour lesquels il m’est demandé d’établir l’un des documents du présent dossier.
            </p>
            <h2>Certifications</h2>
            <table className="ddt-table">
              <thead>
                <tr>
                  <th>Domaine</th>
                  <th>Organisme</th>
                  <th>N°</th>
                  <th>Fin de validité</th>
                </tr>
              </thead>
              <tbody>
                {actifs
                  .filter((m) => CERTIF_MODULE[m.id])
                  .map((m) => {
                    const c = p.certifications?.find((k) => k.domaine.startsWith(CERTIF_MODULE[m.id]!)) ?? (m.id === 'dpe' && p.numeroCertificat ? { domaine: 'dpe', organisme: p.organisme, numero: p.numeroCertificat, finValidite: p.finValidite } : undefined);
                    return (
                      <tr key={m.id}>
                        <th>{CERTIFICATIONS.find((k) => k.domaine === c?.domaine)?.libelle ?? m.label}</th>
                        <td>{c?.organisme ?? '—'}</td>
                        <td>{c?.numero ?? 'à renseigner'}</td>
                        <td>{c ? dateFr(c.finValidite) : ''}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
            <p>Assurance responsabilité civile professionnelle : {p.assurance || 'à renseigner'}.</p>
            {x.admin.odm && (
              <p className="muted">
                Ordre de mission signé par {x.admin.odm.signataire} le {new Date(x.admin.odm.date).toLocaleString('fr-FR')} (empreinte {x.admin.odm.hash.slice(0, 16)}…).
              </p>
            )}
          </PageDdt>

          {x.modules.includes('mesurage') && (
            <PageDdt {...pp} titre={x.mesurage.mode === 'BOUTIN' ? 'Attestation de surface habitable (loi Boutin)' : x.mesurage.mode === 'CARREZ' ? 'Attestation de surface privative (loi Carrez)' : 'Attestation de surfaces Carrez et Boutin'}>
              <MesurageRapport d={d} />
            </PageDdt>
          )}
          {x.modules.includes('elec') && (
            <PageDdt {...pp} titre="État de l’installation intérieure d’électricité">
              <ElecRapport d={d} />
            </PageDdt>
          )}
          {x.modules.includes('gaz') && (
            <PageDdt {...pp} titre="État de l’installation intérieure de gaz">
              <GazRapport d={d} />
            </PageDdt>
          )}
          {x.modules.includes('amiante') && (
            <PageDdt {...pp} titre="Repérage des matériaux et produits contenant de l’amiante">
              <AmianteRapport d={d} />
            </PageDdt>
          )}
          {x.modules.includes('plomb') && (
            <PageDdt {...pp} titre="Constat de risque d’exposition au plomb (CREP)">
              <PlombRapport d={d} />
            </PageDdt>
          )}
          {x.modules.includes('erp') && (
            <PageDdt {...pp} titre="État des risques et pollutions">
              <ErpRapport d={d} />
            </PageDdt>
          )}
          {x.modules.includes('dpe') && r && calcul && <Rapport d={d} r={r} calcul={calcul} onClose={onClose} integre />}
        </>
      )}
    </div>
  );
}

function PageDdt({ titre, d, p, projet, children }: { titre: string; d: Dossier; p: Profil; projet: boolean; children: ReactNode }) {
  return (
    <article className="page ddt">
      <header className="ddt-bandeau">
        <b>{titre}</b>
        <span>
          {d.reference} · {d.adresse.label}
        </span>
      </header>
      {projet && <div className="ddt-projet">Projet, non définitif</div>}
      {children}
      <footer className="ddt-pied">
        {p.cabinet} · {p.prenom} {p.nom} · visite du {dateFr(d.dateVisite)}
      </footer>
    </article>
  );
}

function auditResume(c: Calcul | null) {
  const e = c?.audit?.etapes.filter((k) => k && k.ok);
  const last = e?.[e.length - 1];
  return last && last.ok ? `Parcours en ${e!.length} étapes jusqu’à la classe ${last.classe}` : 'À compléter';
}

function Croquis({ d }: { d: Dossier }) {
  const c = Object.entries(d.ddt.croquis);
  if (!c.length) return null;
  return (
    <div className="ddt-croquis">
      {c.map(([n, png]) => (
        <figure key={n}>
          <img src={png} alt={`Croquis ${n}`} />
          <figcaption>{n}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function MesurageRapport({ d }: { d: Dossier }) {
  const m = mesurer(d.ddt.pieces);
  const mode = d.ddt.mesurage.mode;
  return (
    <>
      <div className="ddt-total">
        {mode !== 'BOUTIN' && (
          <p>
            Surface privative (loi Carrez) : <b>{fr(m.carrez)} m²</b>
          </p>
        )}
        {mode !== 'CARREZ' && (
          <p>
            Surface habitable (loi Boutin) : <b>{fr(m.boutin)} m²</b>
          </p>
        )}
      </div>
      <table className="ddt-table">
        <thead>
          <tr>
            <th>Niveau</th>
            <th>Pièce</th>
            {mode !== 'BOUTIN' && <th>Carrez (m²)</th>}
            {mode !== 'CARREZ' && <th>Boutin (m²)</th>}
            <th>Observation</th>
          </tr>
        </thead>
        <tbody>
          {m.lignes.map((l) => (
            <tr key={l.piece.id}>
              <td>{l.piece.niveau}</td>
              <td>{l.piece.libelle}</td>
              {mode !== 'BOUTIN' && <td>{fr(l.carrez)}</td>}
              {mode !== 'CARREZ' && <td>{fr(l.boutin)}</td>}
              <td>{[l.motif, l.piece.sousHauteur ? `${fr(l.piece.sousHauteur)} m² sous 1,80 m` : ''].filter(Boolean).join(' · ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">Surfaces de plancher des locaux clos et couverts, déduction faite des murs, cloisons, marches et cages d’escalier, gaines, embrasures de portes et fenêtres, et des parties d’une hauteur inférieure à 1,80 m.</p>
      <Croquis d={d} />
    </>
  );
}

function ElecRapport({ d }: { d: Dossier }) {
  const e = d.ddt.elec;
  return (
    <>
      <dl className="ddt-infos">
        <dt>Installation</dt>
        <dd>
          {e.anneeInstallation ?? d.ddt.anneeElec ?? 'année inconnue'} · {e.alimentation === 'tri' ? 'triphasé' : 'monophasé'} · distributeur {e.distributeur || 'non précisé'}
        </dd>
        <dt>Mesures</dt>
        <dd>
          AGCP {e.agcpCalibre ?? '—'} A · différentiel {e.diffOrigine ?? '—'} mA · prise de terre {e.rTerre ?? '—'} Ω
        </dd>
      </dl>
      {DOMAINES_ELEC.map((dom) => {
        const l = dom.points.filter((pt) => ['anomalie', 'nv'].includes(e.points[pt.id]?.etat ?? '') || (dom.id === 'IC' && e.points[pt.id]));
        return (
          <section key={dom.id} className="ddt-domaine">
            <h3>
              {dom.id} · {dom.titre}
            </h3>
            {!l.length ? (
              <p className="muted">Aucune anomalie relevée.</p>
            ) : (
              <ul>
                {l.map((pt) => {
                  const v = e.points[pt.id];
                  return (
                    <li key={pt.id}>
                      <b>{pt.id}</b> {pt.libelle} :{' '}
                      {dom.id === 'IC' ? (v.etat === 'ok' ? 'oui' : 'non') : v.etat === 'nv' ? `non vérifiable (${v.motif ?? 'motif non précisé'})` : v.compensee ? `mesure compensatoire correctement mise en œuvre (${pt.compensation})` : `anomalie. ${pt.recommandation ?? ''}`}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
      {e.nonVisites && <p>Parties non visitées : {e.nonVisites}</p>}
    </>
  );
}

function GazRapport({ d }: { d: Dossier }) {
  const g = d.ddt.gaz;
  return (
    <>
      <dl className="ddt-infos">
        <dt>Gaz</dt>
        <dd>
          {g.typeGaz?.replace('_', ' ') ?? '—'} · installation {g.anneeInstallation ?? d.ddt.anneeGaz ?? 'année inconnue'} · compteur {g.compteur || '—'}
        </dd>
        <dt>Tuyauteries</dt>
        <dd>{g.tuyauteries.join(', ') || '—'}</dd>
      </dl>
      <table className="ddt-table">
        <thead>
          <tr>
            <th>Appareil</th>
            <th>Pièce</th>
            <th>Marque, modèle</th>
            <th>Raccordement</th>
          </tr>
        </thead>
        <tbody>
          {g.appareils.map((a) => (
            <tr key={a.id}>
              <td>{a.libelle}</td>
              <td>{a.piece}</td>
              <td>{[a.marque, a.modele, a.puissance && `${a.puissance} kW`].filter(Boolean).join(' ')}</td>
              <td>{a.raccordement === 'etanche' ? 'Étanche' : a.raccordement === 'raccorde' ? 'Raccordé' : 'Non raccordé'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Anomalies</h3>
      <ul>
        {DOMAINES_GAZ.flatMap((dom) => dom.points)
          .filter((pt) => !['ok', 'na', undefined].includes(g.points[pt.id]?.etat))
          .map((pt) => (
            <li key={pt.id}>
              <b>
                {pt.id} · {g.points[pt.id].etat}
              </b>{' '}
              {pt.libelle}
              {g.points[pt.id].note ? ` : ${g.points[pt.id].note}` : ''}
            </li>
          ))}
      </ul>
      {g.dgi.map((f) => (
        <div className="ddt-dgi" key={f.pointId}>
          <b>Danger grave et immédiat ({f.pointId})</b> : fiche n° {f.numeroFiche}, coupure {f.coupure === 'totale' ? 'totale au compteur' : `partielle (${f.partie})`}, étiquette de condamnation posée, remise le {new Date(f.date).toLocaleString('fr-FR')} à {f.signataire}.
          {f.signature && <img src={f.signature} alt="Signature" />}
        </div>
      ))}
    </>
  );
}

function AmianteRapport({ d }: { d: Dossier }) {
  const a = d.ddt.amiante;
  return (
    <>
      <table className="ddt-table">
        <thead>
          <tr>
            <th>Pièce</th>
            <th>Matériau</th>
            <th>Critère</th>
            <th>Conclusion</th>
            <th>État / préconisation</th>
          </tr>
        </thead>
        <tbody>
          {a.materiaux.map((m) => {
            const pr = presenceAmiante(m, a);
            const c = m.liste === 'A' ? scoreListeA(m) : evaluationListeB(m);
            return (
              <tr key={m.id}>
                <td>{m.piece}</td>
                <td>
                  {m.libelle}
                  <br />
                  <small>
                    Liste {m.liste} · {COMPOSANTS_AMIANTE.find((k) => k.id === m.composant)?.libelle}
                  </small>
                </td>
                <td>{m.critere === 'prelevement' ? a.prelevements.find((k) => k.id === m.prelevementId)?.ref : m.critere === 'document' ? 'Document' : 'Jugement'}</td>
                <td>{pr === 'oui' ? 'Amiante' : pr === 'non' ? 'Sans amiante' : pr === 'attente' ? 'Analyse en cours' : '—'}</td>
                <td>{pr === 'oui' && c !== undefined ? (m.liste === 'A' ? SCORE_A[c as number] : EVAL_B[c as string]) : ''}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {a.prelevements.length > 0 && (
        <p>
          Prélèvements analysés par {a.laboratoire || 'laboratoire accrédité'} :{' '}
          {a.prelevements.map((k) => `${k.ref} ${k.resultat === 'positif' ? `positif${k.fibres ? ` (${k.fibres})` : ''}` : k.resultat === 'negatif' ? 'négatif' : 'en attente'}`).join(' ; ')}.
        </p>
      )}
      {a.nonVisites && <p>Locaux non visités : {a.nonVisites}</p>}
      <Croquis d={d} />
    </>
  );
}

function PlombRapport({ d }: { d: Dossier }) {
  const p = d.ddt.plomb;
  const al = alertesPlomb(p);
  return (
    <>
      <p className="muted">Appareil : {p.appareil || 'non précisé'}. Seuil réglementaire : 1 mg/cm².</p>
      <table className="ddt-table">
        <thead>
          <tr>
            <th>Pièce</th>
            <th>Unité</th>
            <th>Substrat / revêtement</th>
            <th>Mesure</th>
            <th>Classe</th>
          </tr>
        </thead>
        <tbody>
          {p.uds.map((u) => (
            <tr key={u.id}>
              <td>{u.piece}</td>
              <td>{u.libelle}</td>
              <td>
                {u.substrat} / {u.revetement}
              </td>
              <td>{u.mesure !== undefined ? `${String(u.mesure).replace('.', ',')} mg/cm²` : '—'}</td>
              <td>{classePlomb(u) ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {p.facteurs.length > 0 && (
        <ul>
          {FACTEURS_PLOMB.filter((f) => p.facteurs.includes(f.id)).map((f) => (
            <li key={f.id}>{f.libelle}</li>
          ))}
        </ul>
      )}
      {al.length > 0 && (
        <div className="ddt-dgi">
          <b>Transmission au préfet (directeur général de l’ARS)</b>, article L1334-10 du code de la santé publique : {al.join(' ; ')}. Copie du présent constat adressée à l’ARS.
        </div>
      )}
    </>
  );
}

function ErpRapport({ d }: { d: Dossier }) {
  const e = d.ddt.erp;
  const oui = (b?: boolean) => (b ? 'Oui' : 'Non');
  return (
    <>
      <dl className="ddt-infos">
        <dt>Date de l’état</dt>
        <dd>
          {dateFr(e.date)} {e.source === 'georisques' ? '(données Géorisques)' : ''}
        </dd>
        <dt>Zone de sismicité</dt>
        <dd>{e.sismicite ?? '—'}</dd>
        <dt>Potentiel radon</dt>
        <dd>{e.radon ? `Catégorie ${e.radon}` : '—'}</dd>
        <dt>PPR naturels</dt>
        <dd>{e.pprn || 'Aucun'}</dd>
        <dt>PPR miniers</dt>
        <dd>{e.pprm || 'Aucun'}</dd>
        <dt>PPR technologiques</dt>
        <dd>{e.pprt || 'Aucun'}</dd>
        <dt>Secteur d’information sur les sols</dt>
        <dd>{oui(e.sis)}</dd>
        <dt>Débroussaillement obligatoire</dt>
        <dd>{oui(e.old)}</dd>
        <dt>Plan d’exposition au bruit</dt>
        <dd>{oui(e.peb)}</dd>
        <dt>Recul du trait de côte</dt>
        <dd>{oui(e.traitCote)}</dd>
        <dt>Arrêtés CatNat (commune)</dt>
        <dd>{e.catnat ?? '—'}</dd>
        <dt>Sinistre indemnisé déclaré</dt>
        <dd>{e.sinistre === 'oui' ? 'Oui' : e.sinistre === 'non' ? 'Non' : '—'}</dd>
      </dl>
      {e.risquesCommune.length > 0 && <p>Risques recensés sur la commune : {e.risquesCommune.join(', ')}.</p>}
      <p className="muted">Signatures du vendeur ou bailleur et de l’acquéreur ou locataire :</p>
      <div className="ddt-signatures">
        <span />
        <span />
      </div>
    </>
  );
}

function Facture({ d, p }: { d: Dossier; p: Profil }) {
  const f = d.ddt.admin.facture;
  if (!f) return null;
  const ht = totalHt(f.lignes);
  return (
    <article className="page ddt">
      <div className="ddt-garde">
        <div>
          <h1>Facture {f.numero}</h1>
          <p>Date : {dateFr(f.date)}</p>
        </div>
        <dl className="ddt-infos">
          <dt>Émetteur</dt>
          <dd>
            {p.cabinet}
            <br />
            {p.adresseCabinet}
            {p.siret && (
              <>
                <br />
                SIRET {p.siret}
              </>
            )}
          </dd>
          <dt>Client</dt>
          <dd>
            {d.commanditaire.nom}
            <br />
            {d.commanditaire.adresseFacturation}
          </dd>
          <dt>Bien</dt>
          <dd>
            {d.adresse.label} · dossier {d.reference}
          </dd>
        </dl>
      </div>
      <table className="ddt-table">
        <thead>
          <tr>
            <th>Prestation</th>
            <th>Montant HT</th>
          </tr>
        </thead>
        <tbody>
          {f.lignes.map((l, i) => (
            <tr key={i}>
              <td>{l.libelle}</td>
              <td>{fr(l.ht)} €</td>
            </tr>
          ))}
          <tr>
            <th>Total HT</th>
            <td>{fr(ht)} €</td>
          </tr>
          <tr>
            <th>TVA {String(f.tva).replace('.', ',')} %</th>
            <td>{fr((ht * f.tva) / 100)} €</td>
          </tr>
          <tr>
            <th>Total TTC</th>
            <td>
              <b>{fr(ht * (1 + f.tva / 100))} €</b>
            </td>
          </tr>
        </tbody>
      </table>
      <p>{p.conditionsPaiement || 'Paiement à réception. Pénalités de retard : trois fois le taux d’intérêt légal. Indemnité forfaitaire pour frais de recouvrement : 40 €.'}</p>
      {d.ddt.admin.paiement === 'paye' && <p className="ddt-acquittee">Facture acquittée</p>}
    </article>
  );
}
