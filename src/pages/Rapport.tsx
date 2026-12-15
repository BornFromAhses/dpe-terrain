// Rapport DPE imprimable, sur le modèle réglementaire (arrêté du 31 mars 2021 modifié, annexe) :
// p.1 étiquettes, p.2 déperditions et confort, p.3 consommations et usages, p.4 descriptif,
// p.5-6 recommandations de travaux, puis la fiche technique en annexe.
import { useLiveQuery } from 'dexie-react-hooks';
import QRCode from 'qrcode';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { db } from '../db';
import { surfaceNetteMur } from '../engine/builder';
import type { Resultat } from '../engine/calcul';
import { label } from '../engine/catalog';
import { DetailCalculs } from './DetailCalculs';
import { coutScenario, TRAVAUX } from '../engine/scenarios';
import type { Dossier, Isolation, Source } from '../model';
import type { Calcul } from '../store';
import { COULEURS_DPE, COULEURS_GES } from '../ui/etiquette';

const LETTRES = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const fr = (n: number, d = 0) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });
const date = (s: string) => new Date(s).toLocaleDateString('fr-FR');
const euros = (n: number) => fr(Math.round(n / 10) * 10);
const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const ORIGINE: Record<Source, string> = { defaut: 'Valeur par défaut', mesure: 'Observé / mesuré', justificatif: 'Document fourni' };
const QUALITE: Record<number, string> = { 1: 'très bonne', 2: 'bonne', 3: 'moyenne', 4: 'insuffisante' };
const CONFORT: Record<string, string> = { '1': 'insuffisant', '2': 'moyen', '3': 'bon' };
const ENERGIES: Record<string, string> = { '1': 'Électrique', '2': 'Gaz naturel', '3': 'Fioul', '4': 'Bois', '5': 'Bois', '6': 'Bois', '7': 'Bois', '8': 'Réseau de chaleur', '9': 'Propane', '10': 'Butane', '11': 'Charbon', '13': 'GPL', '14': 'Autre combustible' };
// Facteur d'émission d'un véhicule moyen utilisé pour l'équivalence kilométrique de l'étiquette (kg CO₂/km)
const KG_CO2_PAR_KM = 0.193;

type Sortie = Record<string, Record<string, number> & { sortie_par_energie?: Record<string, number | string>[] }>;

export function Rapport({ d, r, calcul, onClose, integre }: { d: Dossier; r: Resultat; calcul: Calcul; onClose: () => void; integre?: boolean }) {
  const p = useLiveQuery(() => db.profil.get('profil'), []);
  const [qr, setQr] = useState<string>();
  useEffect(() => {
    if (p?.qrUrl) QRCode.toDataURL(p.qrUrl, { margin: 1, width: 240 }).then(setQr);
  }, [p?.qrUrl]);

  const s = (r.dpe as { logement: { sortie: Sortie } }).logement.sortie;
  const fin = new Date(d.dateEtablissement);
  fin.setFullYear(fin.getFullYear() + 10);
  fin.setDate(fin.getDate() - 1);
  const gesAn = s.emission_ges?.emission_ges_5_usages ?? r.ges * d.general.sref;
  const efM2 = Math.round(r.ef.total / d.general.sref);
  const numero = d.numeroAdeme || 'non encore transmis';
  const pied = (n: number) => (
    <footer className="dpe-pied">
      {p?.cabinet || 'DPE terrain'} · Dossier {d.reference}
      <span>
        Page {n}
      </span>
    </footer>
  );
  const enTete = (n: number) => (
    <header className="dpe-bandeau">
      <b>DPE</b> Diagnostic de performance énergétique <small>(logement)</small>
      <span>p.{n}</span>
    </header>
  );

  return (
    <div className="rapport">
      {!integre && <div className="rapport-barre no-print">
        <button className="btn ghost" onClick={onClose}>
          ‹ Retour au dossier
        </button>
        <button className="btn primary" onClick={() => window.print()}>
          Imprimer ou enregistrer en PDF
        </button>
      </div>}

      {/* ------------------------------------------------------------ page 1 */}
      <article className="page dpe">
        <header className="dpe-titre">
          <div className="dpe-logo">DPE</div>
          <h1>
            Diagnostic de performance
            <br />
            énergétique <small>(logement)</small>
          </h1>
          <div className="dpe-numero">
            <span>
              N° : <b>{numero}</b>
            </span>
            <span>Établi le : {date(d.dateEtablissement)}</span>
            <b>Valable jusqu’au : {fin.toLocaleDateString('fr-FR')}</b>
            {d.dossierRemplace && <span>Remplace le DPE n° {d.dossierRemplace}</span>}
          </div>
        </header>
        <p className="dpe-intro">
          Ce document vous permet de savoir si votre logement est économe en énergie et préserve le climat. Il vous donne également des pistes pour améliorer ses performances et réduire vos
          factures. Pour en savoir plus : https://www.ecologie.gouv.fr/diagnostic-performance-energetique-dpe
        </p>
        <dl className="dpe-bien">
          <dt>Adresse</dt>
          <dd>
            <b>{d.adresse.label}</b>
            {d.adresse.complement && <>, {d.adresse.complement}</>}
          </dd>
          <dt>Type de bien</dt>
          <dd>{d.general.typeBien === 'maison' ? 'Maison individuelle' : 'Appartement'}</dd>
          <dt>Année de construction</dt>
          <dd>{d.general.annee ?? label('periode_construction', d.general.periode)}</dd>
          <dt>Surface de référence</dt>
          <dd>
            <b>{fr(d.general.sref, 2)} m²</b>
          </dd>
          <dt>Propriétaire</dt>
          <dd>{d.commanditaire.nom || '–'}</dd>
        </dl>

        <h2 className="dpe-h vert">Performance énergétique et climatique</h2>
        <div className="dpe-perf">
          <EtiquetteEnergie classe={r.classe} ep={r.ep} ges={r.ges} ef={efM2} />
          <div className="dpe-ges-cadre">
            <p>
              <b>*</b> Dont émissions de gaz à effet de serre
            </p>
            <EtiquetteGes classe={r.classeGes} valeur={r.ges} />
          </div>
        </div>
        <div className="dpe-notes">
          <p className="dpe-bulle vert">
            Le niveau de consommation énergétique dépend de l’isolation du logement et de la performance des équipements. Pour l’améliorer, voir pages 4 à 6.
          </p>
          <p className="dpe-bulle vert">
            <b>
              Ce logement émet {fr(gesAn)} kg de CO₂ par an, soit l’équivalent de {fr(gesAn / KG_CO2_PAR_KM)} km parcourus en voiture.
            </b>{' '}
            Le niveau d’émissions dépend principalement des types d’énergies utilisées (bois, électricité, gaz, fioul, etc.).
          </p>
        </div>

        <h2 className="dpe-h rose">Estimation des coûts annuels d’énergie du logement</h2>
        <p className="dpe-petit">
          Les coûts sont estimés en fonction des caractéristiques de votre logement et pour une utilisation standard sur 5 usages (chauffage, eau chaude sanitaire, climatisation, éclairage,
          auxiliaires). Voir p.3 pour le détail par poste.
        </p>
        <p className="dpe-cout">
          entre <b>{euros(r.cout.min)} €</b> et <b>{euros(r.cout.max)} €</b> par an
        </p>
        <p className="dpe-petit centre">Prix moyens des énergies indexés au 1er janvier 2021 (abonnements compris), conformément à l’arrêté du 31 mars 2021.</p>

        <section className="dpe-diag">
          <h3>Informations diagnostiqueur</h3>
          <div>
            <p>
              <b>{p?.cabinet || '–'}</b>
              <br />
              {p?.adresseCabinet}
              {p?.telephone && (
                <>
                  <br />
                  tél. : {p.telephone}
                </>
              )}
            </p>
            <p>
              Diagnostiqueur : {p?.prenom} {p?.nom}
              <br />
              {p?.email && (
                <>
                  Email : {p.email}
                  <br />
                </>
              )}
              N° de certification : {p?.numeroCertificat || '–'}
              <br />
              Organisme de certification : {p?.organisme || '–'}
            </p>
            {qr && <img className="dpe-qr" src={qr} alt="QR code de vérification de la certification" />}
          </div>
        </section>
        {pied(1)}
      </article>

      {/* ------------------------------------------------------------ page 2 */}
      <article className="page dpe">
        {enTete(2)}
        <div className="dpe-grille2">
          <section className="dpe-cadre">
            <h2 className="dpe-h vert">Schéma des déperditions de chaleur</h2>
            <Deperditions r={r} />
          </section>
          <div>
            <section className="dpe-cadre">
              <h2 className="dpe-h vert">Performance de l’isolation</h2>
              <Niveaux valeurs={['insuffisante', 'moyenne', 'bonne', 'très bonne']} actif={QUALITE[s.qualite_isolation?.qualite_isol_enveloppe ?? 0]} />
            </section>
            <section className="dpe-cadre">
              <h2 className="dpe-h vert">Système de ventilation en place</h2>
              <p className="dpe-ventil">{label('type_ventilation', d.ventilation.type) || '–'}</p>
            </section>
          </div>
          <section className="dpe-cadre">
            <h2 className="dpe-h vert">Confort d’été (hors climatisation)*</h2>
            <Niveaux valeurs={['insuffisant', 'moyen', 'bon']} actif={CONFORT[r.confortEte ?? '']} />
            <p>
              <b>Les caractéristiques de votre logement améliorant le confort d’été :</b>
            </p>
            <ul className="dpe-coches">
              {s.confort_ete?.aspect_traversant ? <li>logement traversant</li> : null}
              {s.confort_ete?.protection_solaire_exterieure ? <li>fenêtres équipées de volets extérieurs</li> : null}
              {s.confort_ete?.isolation_toiture ? <li>toiture isolée</li> : null}
              {s.confort_ete?.inertie_lourde ? <li>logement à inertie lourde</li> : null}
              {s.confort_ete?.brasseur_air ? <li>brasseurs d’air</li> : null}
            </ul>
          </section>
          <section className="dpe-cadre">
            <h2 className="dpe-h vert">Production d’énergies renouvelables</h2>
            <p>
              <b>Équipement(s) présent(s) dans ce logement :</b>
            </p>
            <ul className="dpe-coches">
              {[...d.chauffages.map((c) => c.energie), ...d.chauffages.filter((c) => c.appoint).map(() => '4')].some((e) => ['4', '5', '6', '7'].includes(e)) && <li>chauffage au bois</li>}
              {d.chauffages.some((c) => /pac|pompe/i.test(label('type_generateur_ch', c.generateur))) && <li>pompe à chaleur</li>}
              {d.ecs.some((e) => /thermodynamique|pac/i.test(label('type_generateur_ecs', e.generateur))) && <li>chauffe-eau thermodynamique</li>}
            </ul>
            <p>
              <b>D’autres solutions d’énergies renouvelables existent :</b> pompe à chaleur, chauffe-eau thermodynamique, panneaux solaires photovoltaïques, panneaux solaires thermiques,
              géothermie, réseau de chaleur ou de froid vertueux.
            </p>
          </section>
        </div>
        <p className="dpe-petit">* Le niveau de confort d’été présenté ici s’appuie uniquement sur les caractéristiques de votre logement (la localisation n’est pas prise en compte).</p>
        {pied(2)}
      </article>

      {/* ------------------------------------------------------------ page 3 */}
      <article className="page dpe">
        {enTete(3)}
        <h2 className="dpe-h rose">Montants et consommations annuels d’énergie</h2>
        <Consommations r={r} s={s} pef={r.pef} />
        <div className="dpe-grille2 dpe-petit">
          <p>
            Conventionnellement, ces chiffres sont donnés pour une température de chauffage de 19 °C réduite à 16 °C la nuit ou en cas d’absence du domicile, une climatisation réglée à 28 °C (si
            présence de clim), et une consommation d’eau chaude de {fr(s.apport_et_besoin?.v40_ecs_journalier ?? 0)} ℓ par jour.
            <br />
            é.f. : énergie finale. Prix moyens des énergies indexés au 1er janvier 2021 (abonnements compris).
          </p>
          <p>
            Seules les consommations d’énergie nécessaires au chauffage, à la climatisation, à la production d’eau chaude sanitaire, à l’éclairage et aux auxiliaires (ventilateurs, pompes) sont
            prises en compte dans cette estimation. Les consommations liées aux autres usages (électroménager, appareils électroniques…) ne sont pas comptabilisées. Les factures réelles dépendront
            de nombreux facteurs : prix des énergies, météo de l’année, nombre de personnes dans le logement et habitudes de vie, entretien des équipements…
          </p>
        </div>
        <h2 className="dpe-h orange">Recommandations d’usage pour votre logement</h2>
        <p>Quelques gestes simples pour maîtriser votre facture d’énergie :</p>
        <div className="dpe-usage">
          <div>
            <h3>Température recommandée en hiver : 19 °C</h3>
            <p>Chauffer à 19 °C plutôt que 21 °C, c’est environ −14 % sur votre facture de chauffage, soit −{euros((s.cout?.cout_ch ?? 0) * 0.14)} € par an.</p>
          </div>
          <aside>
            <b>Astuces</b>
            <br />
            Diminuez le chauffage quand vous n’êtes pas là. Chauffez les chambres à 17 °C la nuit.
          </aside>
          <div>
            <h3>Si climatisation, température recommandée en été : 28 °C</h3>
          </div>
          <aside>
            <b>Astuces</b>
            <br />
            Fermez les fenêtres et volets la journée quand il fait chaud. Aérez votre logement la nuit.
          </aside>
          <div>
            <h3>Consommation recommandée : {fr(s.apport_et_besoin?.v40_ecs_journalier ?? 0)} ℓ/jour d’eau chaude à 40 °C</h3>
            <p>Estimation faite par rapport à la surface de votre logement. Une douche de 5 minutes représente environ 40 ℓ.</p>
          </div>
          <aside>
            <b>Astuces</b>
            <br />
            Installez des mousseurs d’eau sur les robinets et un pommeau à faible débit sur la douche. Réduisez la durée des douches.
          </aside>
        </div>
        <p className="dpe-renov">En savoir plus sur les bons réflexes d’économie d’énergie : france-renov.gouv.fr</p>
        {pied(3)}
      </article>

      {/* ------------------------------------------------------------ page 4 */}
      <article className="page dpe">
        {enTete(4)}
        <p className="dpe-petit">Voir en annexe le descriptif détaillé du logement et de ses équipements.</p>
        <h2 className="dpe-h bleu">Vue d’ensemble du logement</h2>
        <table className="dpe-table">
          <thead>
            <tr>
              <th></th>
              <th>Description</th>
              <th>Isolation</th>
            </tr>
          </thead>
          <tbody>
            <Ligne titre="Murs" texte={descMurs(d)} qualite={s.qualite_isolation?.qualite_isol_mur} />
            <Ligne titre="Plancher bas" texte={descPlanchersBas(d)} qualite={s.qualite_isolation?.qualite_isol_plancher_bas} />
            <Ligne
              titre="Toiture / plafond"
              texte={descPlanchersHauts(d)}
              qualite={s.qualite_isolation?.qualite_isol_plancher_haut_comble_perdu ?? s.qualite_isolation?.qualite_isol_plancher_haut_comble_amenage ?? s.qualite_isolation?.qualite_isol_plancher_haut_toit_terrasse}
            />
            <Ligne titre="Portes et fenêtres" texte={descMenuiseries(d)} qualite={s.qualite_isolation?.qualite_isol_menuiserie} />
          </tbody>
        </table>
        <h2 className="dpe-h bleu">Vue d’ensemble des équipements</h2>
        <table className="dpe-table">
          <thead>
            <tr>
              <th></th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>Chauffage</th>
              <td>{descChauffage(d)}</td>
            </tr>
            <tr>
              <th>Eau chaude sanitaire</th>
              <td>{d.ecs.map((e) => (e.mixteAvec ? `Production par ${minuscule(d.chauffages.find((c) => c.id === e.mixteAvec)?.libelle ?? 'le chauffage')}` : `${label('type_generateur_ecs', e.generateur)}${e.volume ? `, contenance ballon ${e.volume} L` : ''}`)).join(' / ') || '–'}</td>
            </tr>
            <tr>
              <th>Climatisation</th>
              <td>{d.clims.map((c) => label('type_generateur_fr', c.generateur)).join(' / ') || 'Néant'}</td>
            </tr>
            <tr>
              <th>Ventilation</th>
              <td>{label('type_ventilation', d.ventilation.type) || '–'}</td>
            </tr>
            <tr>
              <th>Pilotage</th>
              <td>{[...new Set(d.chauffages.map((c) => label('equipement_intermittence', c.intermittence)))].join(' / ') || '–'}</td>
            </tr>
          </tbody>
        </table>
        <h2 className="dpe-h orange">Recommandations de gestion et d’entretien des équipements</h2>
        <p>Pour maîtriser vos consommations d’énergie, la bonne gestion et l’entretien régulier des équipements de votre logement sont essentiels.</p>
        <table className="dpe-table">
          <tbody>
            {d.ecs.some((e) => e.volume > 0) && (
              <tr>
                <th>Chauffe-eau</th>
                <td>Vérifier la température d’eau du ballon (55 °C à 60 °C) pour éviter le risque de développement de la légionelle (en dessous de 50 °C).</td>
              </tr>
            )}
            <tr>
              <th>Éclairage</th>
              <td>Éteindre les lumières lorsque personne n’utilise la pièce.</td>
            </tr>
            <tr>
              <th>Isolation</th>
              <td>Faire vérifier les isolants et les compléter tous les 20 ans.</td>
            </tr>
            {d.chauffages.some((c) => c.energie !== '1' || ['38', '39', '36', '37', '34', '35', '32', '33'].includes(c.emetteur)) && (
              <tr>
                <th>Chaudière et radiateurs</th>
                <td>
                  Faire entretenir la chaudière chaque année par un professionnel. Laisser les robinets thermostatiques en position ouverte en fin de saison de chauffe. Ne jamais placer de
                  meuble devant un émetteur de chaleur. Purger les radiateurs s’il y a de l’air.
                </td>
              </tr>
            )}
            <tr>
              <th>Ventilation</th>
              <td>Nettoyage et réglage de l’installation tous les 3 ans par un professionnel. Nettoyer régulièrement les bouches. Veiller à ouvrir les fenêtres de chaque pièce très régulièrement.</td>
            </tr>
          </tbody>
        </table>
        {pied(4)}
      </article>

      {/* ------------------------------------------------------------ pages 5 et 6 */}
      <Travaux d={d} r={r} calcul={calcul} enTete={enTete} pied={pied} />

      {/* ------------------------------------------------------------ annexe */}
      <FicheTechnique d={d} r={r} p={p} pied={pied} />
      <DetailCalculs d={d} r={r} />
    </div>
  );
}

/* ================================================================= étiquettes */

/** Étiquette énergie : flèches A à G, la classe obtenue en relief avec la consommation et les émissions. */
function EtiquetteEnergie({ classe, ep, ges, ef }: { classe: string; ep: number; ges: number; ef: number }) {
  return (
    <div className="dpe-etiq">
      <p className="dpe-etiq-haut">logement extrêmement performant</p>
      {LETTRES.map((l, i) => {
        const on = l === classe;
        return (
          <div key={l} className={'dpe-etiq-ligne' + (on ? ' on' : '')}>
            {on && (
              <div className="dpe-valeurs">
                <span className="dpe-valeurs-tete">
                  <span>consommation (énergie primaire)</span>
                  <span>émissions</span>
                </span>
                <span className="dpe-valeurs-boite">
                  <b>{ep}</b>
                  <small>kWh/m²/an</small>
                  <b>
                    {ges}
                    <sup>*</sup>
                  </b>
                  <small>kg CO₂/m²/an</small>
                </span>
                <span className="dpe-valeurs-ef">{ef} kWh/m²/an d’énergie finale</span>
              </div>
            )}
            <span className="dpe-fleche" style={{ background: COULEURS_DPE[l], width: `${30 + i * 8}%` }}>
              {l}
            </span>
          </div>
        );
      })}
      <p className="dpe-etiq-bas">logement extrêmement peu performant</p>
    </div>
  );
}

function EtiquetteGes({ classe, valeur }: { classe: string; valeur: number }) {
  return (
    <div className="dpe-ges">
      <p className="dpe-etiq-haut">peu d’émissions de CO₂</p>
      {LETTRES.map((l, i) => (
        <div key={l} className={'dpe-ges-ligne' + (l === classe ? ' on' : '')}>
          <span className="dpe-barre" style={{ background: COULEURS_GES[l], width: `${28 + i * 10}%`, color: i < 2 ? '#1d3346' : '#fff' }}>
            {l}
          </span>
          {l === classe && (
            <span className="dpe-ges-val">
              <b>{valeur}</b> kg CO₂/m²/an
            </span>
          )}
        </div>
      ))}
      <p className="dpe-etiq-bas">émissions de CO₂ très importantes</p>
    </div>
  );
}

function Niveaux({ valeurs, actif }: { valeurs: string[]; actif?: string }) {
  return (
    <div className="dpe-niveaux">
      {valeurs.map((v) => (
        <span key={v} className={v === actif ? 'on' : ''}>
          {v.toUpperCase()}
        </span>
      ))}
    </div>
  );
}

function Deperditions({ r }: { r: Resultat }) {
  const dep = r.deperditions;
  const total = Object.values(dep).reduce((a, b) => a + b, 0) || 1;
  const pc = (x: number) => `${Math.round((x / total) * 100)} %`;
  return (
    <svg className="dpe-maison" viewBox="0 0 320 245" role="img" aria-label="Répartition des déperditions de chaleur">
      <defs>
        <marker id="fl" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#e8513f" />
        </marker>
      </defs>
      <path d="M95 95 L160 45 L225 95 L225 175 L95 175 Z" fill="none" stroke="#c9d1cf" strokeWidth="8" strokeLinejoin="round" />
      {[
        [150, 70, 115, 35],
        [170, 70, 205, 35],
        [105, 130, 65, 130],
        [215, 130, 255, 130],
        [110, 165, 80, 200],
        [160, 170, 160, 205]
      ].map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#e8513f" strokeWidth="7" markerEnd="url(#fl)" />
      ))}
      <text x="40" y="22">ventilation</text>
      <text x="40" y="40" className="pc">
        {pc(dep.air)}
      </text>
      <text x="222" y="22">toiture ou plafond</text>
      <text x="222" y="40" className="pc">
        {pc(dep.plafonds)}
      </text>
      <text x="5" y="100">portes et fenêtres</text>
      <text x="5" y="116" className="pc">
        {pc(dep.baies + dep.portes)}
      </text>
      <text x="262" y="100">murs</text>
      <text x="262" y="116" className="pc">
        {pc(dep.murs)}
      </text>
      <text x="5" y="224">ponts thermiques</text>
      <text x="5" y="240" className="pc">
        {pc(dep.ponts)}
      </text>
      <text x="170" y="224">plancher bas</text>
      <text x="170" y="240" className="pc">
        {pc(dep.planchers)}
      </text>
    </svg>
  );
}

/* ================================================================= consommations */

function Consommations({ r, s, pef }: { r: Resultat; s: Sortie; pef: number }) {
  const parEnergie = (s.sortie_par_energie_collection?.sortie_par_energie ?? []) as unknown as Record<string, number | string>[];
  const cout = s.cout ?? {};
  const total = cout.cout_5_usages || 1;
  const coef = (e: string) => (e === '1' ? pef : 1);
  const lignesCh = parEnergie.filter((x) => Number(x.conso_ch) > 0);
  const efCh = lignesCh.reduce((a, x) => a + Number(x.conso_ch), 0) || 1;
  const fourchette = (c: number) => `entre ${euros(c * 0.85)} € et ${euros(c * 1.15)} €`;
  const pct = (c: number) => Math.round((c / total) * 100);
  const usages: { nom: string; energie: string; ef: number; cout: number; premier?: boolean; n?: number }[] = [
    ...lignesCh.map((x, i) => ({
      nom: 'chauffage',
      energie: String(x.enum_type_energie_id),
      ef: Number(x.conso_ch),
      // shortcut: coût du chauffage réparti au prorata de l'énergie primaire de chaque énergie, à remplacer par le coût par énergie si le moteur le fournit
      cout: (cout.cout_ch ?? 0) * ((Number(x.conso_ch) * coef(String(x.enum_type_energie_id))) / lignesCh.reduce((a, y) => a + Number(y.conso_ch) * coef(String(y.enum_type_energie_id)), 0)),
      premier: i === 0,
      n: lignesCh.length
    })),
    { nom: 'eau chaude', energie: String(parEnergie.find((x) => Number(x.conso_ecs) > 0)?.enum_type_energie_id ?? '1'), ef: r.ef.ecs, cout: cout.cout_ecs ?? 0, premier: true, n: 1 },
    { nom: 'refroidissement', energie: '1', ef: r.ef.fr, cout: cout.cout_fr ?? 0, premier: true, n: 1 },
    { nom: 'éclairage', energie: '1', ef: r.ef.ecl, cout: cout.cout_eclairage ?? 0, premier: true, n: 1 },
    { nom: 'auxiliaires', energie: '1', ef: r.ef.aux, cout: cout.cout_total_auxiliaire ?? 0, premier: true, n: 1 }
  ];
  void efCh;
  const epTotal = usages.reduce((a, u) => a + u.ef * coef(u.energie), 0);
  return (
    <table className="dpe-conso">
      <thead>
        <tr>
          <th>Usage</th>
          <th colSpan={2}>
            Consommation d’énergie
            <br />
            <small>(en kWh énergie primaire)</small>
          </th>
          <th>
            Frais annuels d’énergie
            <br />
            <small>(fourchette d’estimation)</small>
          </th>
          <th>Répartition des dépenses</th>
        </tr>
      </thead>
      <tbody>
        {usages.map((u, i) => (
          <tr key={i}>
            {u.premier && <th rowSpan={u.n}>{u.nom}</th>}
            {u.ef > 0 ? (
              <>
                <td>{ENERGIES[u.energie] ?? label('type_energie', u.energie)}</td>
                <td className="nb">
                  {fr(u.ef * coef(u.energie))} <small>({fr(u.ef)} é.f.)</small>
                </td>
                <td>{fourchette(u.cout)}</td>
              </>
            ) : (
              <td colSpan={3}></td>
            )}
            <td>
              <span className="dpe-repart">
                <i style={{ width: `${pct(u.cout)}%` }} />
                {pct(u.cout)} %
              </span>
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th>énergie totale pour les usages recensés</th>
          <td colSpan={2} className="nb">
            {fr(epTotal)} kWh <small>({fr(r.ef.total)} kWh é.f.)</small>
          </td>
          <td colSpan={2}>
            entre <b>{euros(r.cout.min)} €</b> et <b>{euros(r.cout.max)} €</b> par an
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

/* ================================================================= descriptifs */

function isolationTexte(i: Isolation) {
  switch (i.methode) {
    case 'non_isole':
      return 'non isolé';
    case 'inconnue':
      return 'isolation inconnue';
    case 'periode':
      return `avec isolation ${minuscule(label('type_isolation', i.typeIsolation) || '')} (réalisée ${label('periode_isolation', i.periodeIsolation)})`.replace('  ', ' ');
    case 'epaisseur':
      return `avec isolation ${label('type_isolation', i.typeIsolation) ? minuscule(label('type_isolation', i.typeIsolation)) + ' ' : ''}(${fr(i.epaisseur ?? 0)} cm)`;
    case 'r':
      return `avec isolation (R = ${fr(i.r ?? 0, 2)} m².K/W)`;
    case 'u':
      return `U = ${fr(i.u ?? 0, 2)} W/m².K`;
  }
}

const uniques = (l: string[]) => [...new Set(l.filter(Boolean))].join(' / ');
const descMurs = (d: Dossier) =>
  uniques(
    d.murs.map((m) => `${label('materiaux_structure_mur', m.materiau)}${m.epaisseurStructure ? ` d’épaisseur ${m.epaisseurStructure} cm` : ''} ${isolationTexte(m.isolation)} donnant sur ${minuscule(label('type_adjacence', m.adjacence))}`)
  );
const descPlanchersBas = (d: Dossier) => uniques(d.planchersBas.map((p) => `${label('type_plancher_bas', p.type)} donnant sur ${minuscule(label('type_adjacence', p.adjacence))} ${isolationTexte(p.isolation)}`));
const descPlanchersHauts = (d: Dossier) => uniques(d.planchersHauts.map((p) => `${label('type_plancher_haut', p.type)} donnant sur ${minuscule(label('type_adjacence', p.adjacence))} ${isolationTexte(p.isolation)}`));
const descMenuiseries = (d: Dossier) =>
  uniques([
    ...d.baies.map((b) => `${label('type_baie', b.typeBaie)} ${minuscule(label('type_materiaux_menuiserie', b.menuiserie))}, ${minuscule(label('type_vitrage', b.vitrage))}`),
    ...d.portes.map((p) => `Porte : ${minuscule(label('type_porte', p.type))}`)
  ]);
const descChauffage = (d: Dossier) =>
  d.chauffages
    .map(
      (c) =>
        `${label('type_generateur_ch', c.generateur)}${c.appoint ? ` avec en appoint : ${minuscule(label('type_generateur_ch', c.appoint))}` : ''}. Émetteur(s) : ${minuscule(label('type_emission_distribution', c.emetteur))}`
    )
    .join(' / ') || '–';

function Ligne({ titre, texte, qualite }: { titre: string; texte: string; qualite?: number }) {
  const q = QUALITE[qualite ?? 0];
  return (
    <tr>
      <th>{titre}</th>
      <td>{texte || '–'}</td>
      <td>{q && <span className={`dpe-qualite q${qualite}`}>{q}</span>}</td>
    </tr>
  );
}

/* ================================================================= travaux */

function Travaux({ d, r, calcul, enTete, pied }: { d: Dossier; r: Resultat; calcul: Calcul; enTete: (n: number) => ReactNode; pied: (n: number) => ReactNode }) {
  const s1 = d.scenarios[0].travaux;
  const s2 = d.scenarios[1].travaux.filter((t) => !s1.includes(t));
  const pack = (ids: string[], n: 1 | 2) => {
    const [a, b] = coutScenario(d, n === 1 ? ids : [...s1, ...ids]);
    const [a1, b1] = n === 2 ? coutScenario(d, s1) : [0, 0];
    return (
      <section className="dpe-pack">
        <h3>
          <span className="dpe-num">{n}</span> {n === 1 ? 'Les travaux essentiels' : 'Les travaux à envisager'}
          <small>
            {b - b1 > 0 ? <>Montant estimé : {fr(Math.round((a - a1) / 100) * 100)} à {fr(Math.round((b - b1) / 100) * 100)} €</> : 'Montant non estimé'}
          </small>
        </h3>
        <table className="dpe-table">
          <thead>
            <tr>
              <th>Lot</th>
              <th>Description</th>
              <th>Performance recommandée</th>
            </tr>
          </thead>
          <tbody>
            {TRAVAUX.filter((t) => ids.includes(t.id)).map((t) => (
              <tr key={t.id}>
                <th>{t.lot}</th>
                <td>{t.label}</td>
                <td>{t.detail}</td>
              </tr>
            ))}
            {ids.length === 0 && (
              <tr>
                <td colSpan={3}>{n === 2 && d.scenarios[1].justification ? d.scenarios[1].justification : 'Aucun travaux supplémentaire retenu.'}</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    );
  };
  const etapes = [
    { titre: 'état actuel', ep: r.ep, ges: r.ges, classe: r.classe, classeGes: r.classeGes },
    ...[0, 1].flatMap((i) => {
      const x = calcul.scenarios[i];
      return x && x.ok ? [{ titre: i === 0 ? 'avec travaux 1' : 'avec travaux 1 + 2', ep: x.ep, ges: x.ges, classe: x.classe, classeGes: x.classeGes }] : [];
    })
  ];
  return (
    <>
      <article className="page dpe">
        {enTete(5)}
        <h2 className="dpe-h orange">Recommandations d’amélioration de la performance</h2>
        <p className="dpe-encart">
          Des travaux peuvent vous permettre d’améliorer significativement l’efficacité énergétique de votre logement et ainsi de faire des économies d’énergie, d’améliorer son confort, de le
          valoriser et de le rendre plus écologique. Le pack 1 de travaux vous permet de réaliser les travaux prioritaires, et le pack 2 d’aller vers un logement très performant.
        </p>
        <p className="dpe-encart">
          Si vous en avez la possibilité, il est plus efficace et rentable de procéder à une rénovation globale de votre logement (packs de travaux 1 + 2). La rénovation performante par étapes est
          aussi une alternative possible (réalisation du pack 1 avant le pack 2). Faites-vous accompagner par un professionnel compétent (bureau d’études, architecte, entreprise générale de travaux,
          groupement d’artisans…) pour préciser votre projet et coordonner vos travaux.
        </p>
        {pack(s1, 1)}
        {pack(s2, 2)}
        {d.scenarios[1].justification && s2.length > 0 && (
          <p>
            <b>Commentaires :</b> {d.scenarios[1].justification}
          </p>
        )}
        {pied(5)}
      </article>
      <article className="page dpe">
        {enTete(6)}
        <h2 className="dpe-h orange">Recommandations d’amélioration de la performance (suite)</h2>
        <h3>Évolution de la performance après travaux</h3>
        <div className="dpe-evol">
          <Evolution etapes={etapes} />
          <aside className="dpe-renov-encart">
            <h3>Préparez votre projet !</h3>
            <p>Contactez le conseiller France Rénov’ le plus proche de chez vous, pour des conseils gratuits et indépendants sur vos choix de travaux et d’artisans :</p>
            <p>
              <b>france-renov.gouv.fr/espaces-conseil-fr</b>
              <br />
              ou 0808 800 700 (prix d’un appel local)
            </p>
            <p>
              Vous pouvez bénéficier d’aides, de primes et de subventions pour vos travaux : <b>france-renov.gouv.fr/aides</b>
            </p>
          </aside>
        </div>
        <p className="dpe-petit">
          Pour répondre à l’urgence climatique et environnementale, la France s’est fixé pour objectif d’ici 2050 de rénover l’ensemble des logements à un haut niveau de performance énergétique.
          À court terme, la priorité est donnée à la suppression des énergies fortement émettrices de gaz à effet de serre (fioul, charbon) et à l’éradication des « passoires énergétiques ».
        </p>
        {pied(6)}
      </article>
    </>
  );
}

function Evolution({ etapes }: { etapes: { titre: string; ep: number; ges: number; classe: string; classeGes: string }[] }) {
  const echelle = (ges: boolean) => (
    <div className="dpe-evol-bloc">
      <div className="dpe-evol-etapes">
        {etapes.map((e, k) => (
          <div key={e.titre} className="dpe-evol-etape" style={{ gridRow: LETTRES.indexOf(ges ? e.classeGes : e.classe) + 1, gridColumn: k + 1 }}>
            <b>{e.titre}</b>
            <span>{ges ? `${e.ges} kg CO₂/m²/an` : `${e.ep} kWh/m²/an · ${e.ges} kg CO₂`}</span>
          </div>
        ))}
      </div>
      <div className="dpe-evol-lettres">
        {LETTRES.map((l, i) =>
          ges ? (
            <span key={l} className="dpe-barre" style={{ background: COULEURS_GES[l], width: `${30 + i * 10}%`, color: i < 2 ? '#1d3346' : '#fff' }}>
              {l}
            </span>
          ) : (
            <span key={l} className="dpe-fleche" style={{ background: COULEURS_DPE[l], width: `${40 + i * 9}%` }}>
              {l}
            </span>
          )
        )}
      </div>
    </div>
  );
  return (
    <div>
      {echelle(false)}
      <h3 className="centre">Dont émissions de gaz à effet de serre</h3>
      {echelle(true)}
    </div>
  );
}

/* ================================================================= fiche technique */

type Champ = [string, string, ReactNode];

function FicheTechnique({ d, r, p, pied }: { d: Dossier; r: Resultat; p?: { organisme?: string }; pied: (n: number) => ReactNode }) {
  const g = d.general;
  const iso = (i: Isolation): Champ[] => {
    const o = i.methode === 'inconnue' ? ORIGINE.defaut : ORIGINE[i.source];
    const out: Champ[] = [['Isolation', i.methode === 'periode' ? ORIGINE.defaut : o, i.methode === 'non_isole' ? 'non' : i.methode === 'inconnue' ? 'inconnue' : 'oui']];
    if (i.typeIsolation && i.methode !== 'non_isole') out.push(['Type d’isolation', o, label('type_isolation', i.typeIsolation)]);
    if (i.methode === 'periode') out.push(['Année isolation', ORIGINE.defaut, label('periode_isolation', i.periodeIsolation)]);
    if (i.methode === 'epaisseur') out.push(['Épaisseur isolant', o, `${fr(i.epaisseur ?? 0)} cm`]);
    if (i.methode === 'r') out.push(['Résistance isolant', o, `${fr(i.r ?? 0, 2)} m².K/W`]);
    if (i.methode === 'u') out.push(['U saisi', o, `${fr(i.u ?? 0, 2)} W/m².K`]);
    return out;
  };
  const lnc = (l: { aiu: number; aue: number; cfg: string } | undefined): Champ[] =>
    l
      ? [
          ['Surface Aiu', ORIGINE.mesure, `${fr(l.aiu, 2)} m²`],
          ['Surface Aue', ORIGINE.mesure, `${fr(l.aue, 2)} m²`],
          ['État isolation LNC', ORIGINE.mesure, label('cfg_isolation_lnc', l.cfg)]
        ]
      : [];
  const M = ORIGINE.mesure;
  const nomMur = (id?: string) => d.murs.find((m) => m.id === id)?.libelle ?? '–';
  const nomAutre = (id?: string) => [...d.planchersBas, ...d.planchersHauts, ...d.baies, ...d.portes].find((x) => x.id === id)?.libelle ?? '–';

  const enveloppe: [string, Champ[]][] = [
    ...d.murs.map((m): [string, Champ[]] => [
      m.libelle + (m.piece ? ` (${m.piece})` : ''),
      [
        ['Surface du mur', M, `${fr(m.surface, 2)} m² (déperditive ${fr(surfaceNetteMur(d, m), 2)} m²)`],
        ['Orientation', M, label('orientation', m.orientation)],
        ['Type d’adjacence', M, label('type_adjacence', m.adjacence)],
        ...lnc(m.lnc),
        ['Matériau mur', M, label('materiaux_structure_mur', m.materiau)],
        ...(m.epaisseurStructure ? [['Épaisseur mur', M, `${m.epaisseurStructure} cm`] as Champ] : []),
        ['Doublage', M, label('type_doublage', m.doublage)],
        ...iso(m.isolation)
      ]
    ]),
    ...d.planchersBas.map((x): [string, Champ[]] => [
      x.libelle,
      [
        ['Surface de plancher bas', M, `${fr(x.surface, 2)} m²`],
        ['Type d’adjacence', M, label('type_adjacence', x.adjacence)],
        ...lnc(x.lnc),
        ...(x.perimetre ? [['Périmètre plancher déperditif', M, `${fr(x.perimetre, 2)} m`] as Champ] : []),
        ['Type de plancher bas', M, label('type_plancher_bas', x.type)],
        ...iso(x.isolation)
      ]
    ]),
    ...d.planchersHauts.map((x): [string, Champ[]] => [
      x.libelle,
      [
        ['Surface de plancher haut', M, `${fr(x.surface, 2)} m²`],
        ['Type d’adjacence', M, label('type_adjacence', x.adjacence)],
        ...lnc(x.lnc),
        ['Type de plancher haut', M, label('type_plancher_haut', x.type)],
        ...iso(x.isolation)
      ]
    ]),
    ...d.baies.map((b): [string, Champ[]] => [
      b.libelle + (b.piece ? ` (${b.piece})` : ''),
      [
        ['Surface de baies', M, `${b.nombre > 1 ? `${b.nombre} × ` : ''}${fr(b.surface, 2)} m²`],
        ['Placement', M, nomMur(b.murId)],
        ['Orientation des baies', M, label('orientation', b.orientation)],
        ['Inclinaison vitrage', M, label('inclinaison_vitrage', b.inclinaison ?? (b.orientation === '5' ? '4' : '3'))],
        ...(b.uw ? [['Uw (saisie directe)', ORIGINE[b.sourceUw], fr(b.uw, 2)] as Champ] : []),
        ['Type ouverture', M, label('type_baie', b.typeBaie)],
        ['Type menuiserie', M, label('type_materiaux_menuiserie', b.menuiserie)],
        ['Type de vitrage', M, label('type_vitrage', b.vitrage)],
        ...(['2', '3', '4'].includes(b.vitrage)
          ? ([
              ['Épaisseur lame air', M, `${b.epaisseurLame} mm`],
              ['Présence couche peu émissive', M, b.vir ? 'oui' : 'non'],
              ['Gaz de remplissage', M, label('type_gaz_lame', b.gaz)]
            ] as Champ[])
          : []),
        ['Positionnement de la menuiserie', M, label('type_pose', b.pose)],
        ['Largeur du dormant', M, `${fr(b.largeurDormant ?? 5, 1)} cm`],
        ['Type volets', M, label('type_fermeture', b.fermeture)],
        ['Masque proche', M, b.masqueProche ? `${b.masqueProche.type === 'balcon' ? 'Baie en fond de balcon ou fond et flanc de loggia' : b.masqueProche.type === 'auvent' ? 'Baie sous un balcon ou auvent' : 'Paroi latérale'}${b.masqueProche.avancee !== undefined ? `, avancée ${fr(b.masqueProche.avancee, 2)} m` : ''}` : 'Absence de masque proche'],
        ['Masque lointain', M, b.masqueLointain !== undefined ? `Masque homogène, hauteur ${fr(b.masqueLointain)}°` : b.masquesNonHomogenes?.length ? `${b.masquesNonHomogenes.length} masque(s) non homogène(s)` : 'Absence de masque lointain']
      ]
    ]),
    ...d.portes.map((x): [string, Champ[]] => [
      x.libelle,
      [
        ['Surface de porte', M, `${fr(x.surface, 2)} m²`],
        ['Placement', M, nomMur(x.murId)],
        ['Type d’adjacence', M, label('type_adjacence', x.adjacence)],
        ['Type de porte', M, label('type_porte', x.type)],
        ...(x.u ? [['U porte (saisie directe)', ORIGINE.justificatif, fr(x.u, 3)] as Champ] : []),
        ['Positionnement de la menuiserie', M, label('type_pose', x.pose)],
        ['Largeur du dormant', M, `${fr(x.largeurDormant ?? 5, 1)} cm`]
      ]
    ]),
    ...(d.ponts ?? []).map((x): [string, Champ[]] => [
      x.libelle,
      [
        ['Type de pont thermique', M, `${label('type_liaison', x.liaison)} : ${nomMur(x.murId)}${x.autreId ? ` / ${nomAutre(x.autreId)}` : ''}`],
        ['Longueur du PT', M, `${fr(x.longueur, 2)} m`],
        ...(x.k ? [['k saisi', ORIGINE.justificatif, `${fr(x.k, 3)} W/m.K`] as Champ] : [])
      ]
    ])
  ];
  const systemes: [string, Champ[]][] = [
    [
      'Ventilation',
      [
        ['Type de ventilation', ORIGINE[d.ventilation.source], label('type_ventilation', d.ventilation.type)],
        ['Façades exposées', M, d.ventilation.plusieursFacades ? 'plusieurs' : 'une seule'],
        ...(d.ventilation.q4pa ? [['Q4Pa-surf mesuré', ORIGINE.justificatif, `${fr(d.ventilation.q4pa, 2)} m³/h.m²`] as Champ] : [])
      ]
    ],
    ...d.chauffages.map((c): [string, Champ[]] => [
      c.libelle,
      [
        ['Type d’installation de chauffage', M, c.appoint ? 'Installation de chauffage avec appoint (insert ou poêle bois)' : 'Installation de chauffage simple'],
        ['Surface chauffée', M, `${fr(g.sref * c.part, 2)} m²`],
        ['Type générateur', ORIGINE[c.source], label('type_generateur_ch', c.generateur)],
        ['Énergie utilisée', M, label('type_energie', c.energie)],
        ...(c.appoint ? [['Générateur d’appoint', M, label('type_generateur_ch', c.appoint)] as Champ] : []),
        ...(c.puissance ? [['Puissance nominale', ORIGINE.justificatif, `${fr(c.puissance, 1)} kW`] as Champ] : []),
        ...(c.ventouse !== undefined ? [['Présence d’une ventouse', M, c.ventouse ? 'oui' : 'non'] as Champ] : []),
        ...(c.veilleuse !== undefined ? [['Présence d’une veilleuse', M, c.veilleuse ? 'oui' : 'non'] as Champ] : []),
        ...(c.regulationCombustion !== undefined ? [['Régulation de la combustion', M, c.regulationCombustion ? 'oui' : 'non'] as Champ] : []),
        ['Type émetteur', M, label('type_emission_distribution', c.emetteur)],
        ...(c.tempDistribution ? [['Température de distribution', M, label('temp_distribution_ch', c.tempDistribution)] as Champ] : []),
        ['Année installation émetteur', c.periodeEmetteur ? M : ORIGINE.defaut, label('periode_installation_emetteur', c.periodeEmetteur ?? '1')],
        ['Équipement intermittence', M, label('equipement_intermittence', c.intermittence)]
      ]
    ]),
    ...d.ecs.map((e): [string, Champ[]] => [
      e.libelle,
      [
        ['Type générateur', ORIGINE[e.source], e.mixteAvec ? 'Production par le générateur de chauffage' : label('type_generateur_ecs', e.generateur)],
        ['Énergie utilisée', M, label('type_energie', e.energie)],
        ['Type de distribution', M, e.dansVolumeChauffe ? 'production en volume habitable' : 'production hors volume habitable'],
        ['Type de production', M, e.volume > 0 ? 'accumulation' : 'instantanée'],
        ...(e.volume > 0 ? [['Volume de stockage', M, `${e.volume} L`] as Champ] : [])
      ]
    ]),
    ...d.clims.map((c): [string, Champ[]] => [
      c.libelle,
      [
        ['Type générateur', M, label('type_generateur_fr', c.generateur)],
        ['Surface climatisée', M, `${fr(c.surface, 2)} m²`]
      ]
    ])
  ];
  const tableau = (titre: string, blocs: [string, Champ[]][]) => (
    <>
      <h2 className="dpe-h bleu">{titre}</h2>
      <table className="dpe-fiche">
        <thead>
          <tr>
            <th></th>
            <th>Donnée d’entrée</th>
            <th>Origine de la donnée</th>
            <th>Valeur renseignée</th>
          </tr>
        </thead>
        {blocs.map(([nom, champs], k) => (
          <tbody key={k}>
            {champs.map(([c, o, v], i) => (
              <tr key={i}>
                {i === 0 && <th rowSpan={champs.length}>{nom}</th>}
                <td>{c}</td>
                <td className="origine">{o}</td>
                <td>{v || '–'}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </>
  );
  return (
    <article className="page dpe">
      <header className="dpe-bandeau annexe">
        <b>DPE / ANNEXES</b>
        <span>p.7</span>
      </header>
      <h2 className="dpe-h bleu">Fiche technique du logement</h2>
      <p>
        Cette fiche liste les caractéristiques techniques du bien diagnostiqué renseignées par le diagnostiqueur pour obtenir les résultats présentés dans ce document. En cas de problème,
        contactez la personne ayant réalisé ce document ou l’organisme certificateur qui l’a certifiée.
        {p?.organisme && <> Le présent rapport est établi par une personne dont les compétences sont certifiées par {p.organisme}.</>}
      </p>
      <dl className="dpe-ref">
        <dt>Référence du logiciel</dt>
        <dd>DPE terrain (moteur Open3CL)</dd>
        <dt>Référence du DPE</dt>
        <dd>{d.reference}</dd>
        <dt>Date de visite du bien</dt>
        <dd>{date(d.dateVisite)}</dd>
        {d.adresse.complement && (
          <>
            <dt>Référence cadastrale</dt>
            <dd>{d.adresse.complement}</dd>
          </>
        )}
        <dt>Méthode de calcul</dt>
        <dd>3CL-DPE 2021, coefficient d’énergie primaire de l’électricité {String(r.pef).replace('.', ',')}</dd>
      </dl>
      <p className="dpe-petit">
        La surface de référence d’un logement est la surface habitable du logement au sens de l’article R. 156-1 du code de la construction et de l’habitation, à laquelle sont ajoutées les surfaces
        des vérandas chauffées ainsi que les surfaces des locaux chauffés pour l’usage principal d’occupation humaine, d’une hauteur sous plafond d’au moins 1,80 mètre.
      </p>
      <h2 className="dpe-h bleu">Généralités</h2>
      <table className="dpe-fiche">
        <thead>
          <tr>
            <th>Donnée d’entrée</th>
            <th>Origine de la donnée</th>
            <th>Valeur renseignée</th>
          </tr>
        </thead>
        <tbody>
          {(
            [
              ['Département', M, d.adresse.codePostal.slice(0, 2)],
              ['Zone climatique', M, label('zone_climatique', g.zone).toUpperCase()],
              ['Altitude', M, label('classe_altitude', g.altitude)],
              ['Type de bien', M, g.typeBien === 'maison' ? 'Maison individuelle' : 'Appartement'],
              ['Année de construction', g.annee ? M : ORIGINE.defaut, g.annee ? String(g.annee) : label('periode_construction', g.periode)],
              ['Surface de référence du logement', M, `${fr(g.sref, 2)} m²`],
              ['Nombre de niveaux du logement', M, String(g.niveaux)],
              ['Hauteur moyenne sous plafond', M, `${fr(g.hsp, 2)} m`],
              ['Classe d’inertie', M, label('classe_inertie', g.inertie)]
            ] as Champ[]
          ).map(([c, o, v]) => (
            <tr key={c}>
              <td>{c}</td>
              <td className="origine">{o}</td>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {tableau('Enveloppe', enveloppe)}
      {d.veranda && (
        <>
          <h2 className="dpe-h bleu">Espace tampon solarisé</h2>
          <p>
            {label('cfg_isolation_lnc', d.veranda.cfg)} · menuiseries {minuscule(label('type_materiaux_menuiserie', d.veranda.menuiserie))}, {minuscule(label('type_vitrage', d.veranda.vitrage))}
            {d.veranda.baies.map((b, i) => (
              <Fragment key={i}>
                {' · '}
                {fr(b.surface * b.nombre, 2)} m² {minuscule(label('orientation', b.orientation))}
              </Fragment>
            ))}
          </p>
        </>
      )}
      {tableau('Systèmes', systemes)}
      {pied(7)}
    </article>
  );
}
