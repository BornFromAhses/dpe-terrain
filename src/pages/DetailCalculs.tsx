// Annexe du rapport : le détail des calculs 3CL-DPE 2021, étape par étape, avec les valeurs du moteur.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Fragment, type ReactNode } from 'react';
import type { Resultat } from '../engine/calcul';
import { label } from '../engine/catalog';
import { paroisDeperditives, SEUILS_EP, SEUILS_GES } from '../engine/detail';
import type { Dossier } from '../model';

const fr = (n: number | undefined, d = 0) => (n ?? 0).toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: d });
const kwh = (wh: number | undefined) => fr((wh ?? 0) / 1000);
const LETTRES = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

function Etape({ n, titre, children }: { n: number; titre: string; children: ReactNode }) {
  return (
    <section className="dpe-calc">
      <h2 className="dpe-h bleu">
        {n}. {titre}
      </h2>
      {children}
    </section>
  );
}

const Formule = ({ children }: { children: ReactNode }) => <p className="dpe-formule">{children}</p>;

export function DetailCalculs({ d, r }: { d: Dossier; r: Resultat }) {
  const L = (r.dpe as any).logement;
  const s = L.sortie;
  const dep = s.deperdition;
  const ab = s.apport_et_besoin;
  const parois = paroisDeperditives(r.dpe);
  const familles = [...new Set(parois.map((p) => p.famille))];
  const sref = d.general.sref;
  const installations: any[] = L.installation_chauffage_collection?.installation_chauffage ?? [];
  const ecs: any[] = L.installation_ecs_collection?.installation_ecs ?? [];
  const ventil = L.ventilation_collection?.ventilation?.[0]?.donnee_intermediaire ?? {};
  const energies: any[] = s.sortie_par_energie_collection?.sortie_par_energie ?? [];
  const ef = s.ef_conso;
  const ep = s.ep_conso;
  const ges = s.emission_ges;
  const cout = s.cout;
  const usages = [
    ['Chauffage', ef.conso_ch, ep.ep_conso_ch, ges.emission_ges_ch, cout.cout_ch],
    ['Eau chaude sanitaire', ef.conso_ecs, ep.ep_conso_ecs, ges.emission_ges_ecs, cout.cout_ecs],
    ['Refroidissement', ef.conso_fr, ep.ep_conso_fr, ges.emission_ges_fr, cout.cout_fr],
    ['Éclairage', ef.conso_eclairage, ep.ep_conso_eclairage, ges.emission_ges_eclairage, cout.cout_eclairage],
    ['Auxiliaires', ef.conso_totale_auxiliaire, ep.ep_conso_totale_auxiliaire, ges.emission_ges_totale_auxiliaire, cout.cout_total_auxiliaire]
  ] as const;

  return (
    <article className="page dpe">
      <header className="dpe-bandeau annexe">
        <b>DPE / ANNEXES</b> Détail des calculs
      </header>
      <p>
        Cette annexe reprend, dans l’ordre de la méthode 3CL-DPE 2021 (annexe 1 de l’arrêté du 31 mars 2021 modifié), les étapes qui mènent aux chiffres des pages 1 à 3. Toutes les valeurs
        intermédiaires sont celles calculées par le moteur ; les totaux peuvent différer d’une unité à cause des arrondis.
      </p>

      <Etape n={1} titre="Données de calcul">
        <table className="dpe-fiche">
          <tbody>
            <tr>
              <th>Zone climatique / altitude</th>
              <td>
                {label('zone_climatique', L.meteo.enum_zone_climatique_id).toUpperCase()} · {label('classe_altitude', L.meteo.enum_classe_altitude_id)}
              </td>
            </tr>
            <tr>
              <th>Surface de référence (Sref)</th>
              <td>{fr(sref, 2)} m²</td>
            </tr>
            <tr>
              <th>Hauteur sous plafond / volume</th>
              <td>
                {fr(d.general.hsp, 2)} m · {fr(sref * d.general.hsp)} m³
              </td>
            </tr>
            <tr>
              <th>Coefficient d’énergie primaire de l’électricité</th>
              <td>{fr(r.pef, 1)} (autres énergies : 1)</td>
            </tr>
          </tbody>
        </table>
      </Etape>

      <Etape n={2} titre="Déperditions par les parois (§ 3)">
        <Formule>
          Pour chaque paroi : D = U × S × b, en W/K. U est le coefficient de transmission de la paroi, S sa surface déperditive et b le coefficient de réduction des déperditions (1 vers
          l’extérieur, moins de 1 vers un local non chauffé). Pour un pont thermique : D = k × l.
        </Formule>
        <table className="dpe-fiche dpe-calc-table">
          <thead>
            <tr>
              <th>Paroi</th>
              <th className="nb">S (m²) ou l (m)</th>
              <th className="nb">U ou k</th>
              <th>b</th>
              <th className="nb">D (W/K)</th>
            </tr>
          </thead>
          <tbody>
            {familles.map((f) => {
              const l = parois.filter((p) => p.famille === f);
              return (
                <Fragment key={f}>
                  {l.map((p, i) => (
                    <tr key={i}>
                      <td>{p.nom}</td>
                      <td className="nb">{fr(p.surface, 2)}</td>
                      <td className="nb">{fr(p.u, 3)}</td>
                      <td className="nb">{fr(p.b, 2)}</td>
                      <td className="nb">{fr(p.h, 1)}</td>
                    </tr>
                  ))}
                  <tr className="sous-total">
                    <th colSpan={4}>Total {f.toLowerCase()}</th>
                    <td className="nb">{fr(l.reduce((a, p) => a + p.h, 0), 1)}</td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </Etape>

      <Etape n={3} titre="Renouvellement d’air (§ 4)">
        <Formule>
          Hvent = 0,34 × Qvarep,conv × Sref (débit de ventilation) ; Hperm = 0,34 × Qvinf (infiltrations, calculées à partir de la perméabilité Q4Pa,conv). Hvent + Hperm donne la
          déperdition par renouvellement d’air.
        </Formule>
        <table className="dpe-fiche">
          <tbody>
            <tr>
              <th>Q4Pa,conv retenu</th>
              <td>{fr(ventil.q4pa_conv, 2)} m³/(h.m²)</td>
            </tr>
            <tr>
              <th>Hvent</th>
              <td>{fr(dep.hvent, 1)} W/K</td>
            </tr>
            <tr>
              <th>Hperm</th>
              <td>{fr(dep.hperm, 1)} W/K</td>
            </tr>
            <tr className="sous-total">
              <th>Renouvellement d’air</th>
              <td>{fr(dep.deperdition_renouvellement_air, 1)} W/K</td>
            </tr>
          </tbody>
        </table>
      </Etape>

      <Etape n={4} titre="Déperdition totale et qualité de l’isolation">
        <Formule>GV = somme des déperditions des parois + renouvellement d’air. Ubat = déperditions des parois, ponts thermiques compris, rapportées à la surface des parois déperditives.</Formule>
        <table className="dpe-fiche">
          <tbody>
            <tr className="sous-total">
              <th>GV (déperdition de l’enveloppe)</th>
              <td>{fr(dep.deperdition_enveloppe, 1)} W/K</td>
            </tr>
            <tr>
              <th>Ubat</th>
              <td>{fr(s.qualite_isolation?.ubat, 3)} W/(m².K)</td>
            </tr>
          </tbody>
        </table>
      </Etape>

      <Etape n={5} titre="Besoin de chauffage (§ 5 à 8)">
        <Formule>
          Bch = Σ sur les mois de chauffe [ GV × DH × (1 − F) ] / 1000, en kWh. DH sont les degrés-heures de la zone climatique et F la fraction des besoins couverte par les apports gratuits
          (apports internes des occupants et des appareils, apports solaires des baies).
        </Formule>
        <table className="dpe-fiche">
          <tbody>
            <tr>
              <th>Apports internes sur la saison</th>
              <td>{kwh(ab.apport_interne_ch)} kWh</td>
            </tr>
            <tr>
              <th>Apports solaires sur la saison (surface sud équivalente {fr(ab.surface_sud_equivalente, 1)} m²)</th>
              <td>{kwh(ab.apport_solaire_ch)} kWh</td>
            </tr>
            <tr>
              <th>Fraction d’apports gratuits F</th>
              <td>{fr(ab.fraction_apport_gratuit_ch * 100, 1)} %</td>
            </tr>
            <tr className="sous-total">
              <th>Besoin de chauffage Bch</th>
              <td>{fr(ab.besoin_ch)} kWh/an</td>
            </tr>
          </tbody>
        </table>
      </Etape>

      <Etape n={6} titre="Consommation de chauffage (§ 9)">
        <Formule>
          Cch = Bch × Ich × part de l’installation, avec Ich = 1 / (Rg × Re × Rd × Rr) : rendements de génération, d’émission, de distribution et de régulation. Le coefficient
          d’intermittence I0 réduit le besoin selon l’équipement de programmation. En présence d’un appoint, la répartition entre générateurs suit la configuration de l’installation.
        </Formule>
        {installations.map((inst, k) => {
          const em = inst.emetteur_chauffage_collection?.emetteur_chauffage?.[0]?.donnee_intermediaire ?? {};
          const gens: any[] = inst.generateur_chauffage_collection?.generateur_chauffage ?? [];
          return (
            <table className="dpe-fiche" key={k}>
              <thead>
                <tr>
                  <th colSpan={2}>
                    {inst.donnee_entree.description} — surface chauffée {fr(inst.donnee_entree.surface_chauffee, 2)} m² ({fr((inst.donnee_entree.surface_chauffee / sref) * 100)} % de Sref)
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>Re · Rd · Rr · I0</th>
                  <td>
                    {fr(em.rendement_emission, 2)} · {fr(em.rendement_distribution, 2)} · {fr(em.rendement_regulation, 2)} · {fr(em.i0, 2)}
                  </td>
                </tr>
                {gens.map((g, i) => (
                  <tr key={i}>
                    <th>Générateur : {g.donnee_entree.description}</th>
                    <td>
                      Rg = {fr(g.donnee_intermediaire.rg, 3)} · consommation {fr(g.donnee_intermediaire.conso_ch)} kWh é.f.
                    </td>
                  </tr>
                ))}
                <tr className="sous-total">
                  <th>Consommation de l’installation</th>
                  <td>{fr(inst.donnee_intermediaire.conso_ch)} kWh é.f./an</td>
                </tr>
              </tbody>
            </table>
          );
        })}
      </Etape>

      <Etape n={7} titre="Eau chaude sanitaire (§ 11)">
        <Formule>
          Becs = 1,163 × Nadeq × 56 ℓ × (40 − Tefs) × nombre de jours, sommé par mois (en kWh). Cecs = Becs / (Rg × Rs × Rd) : rendements de génération, de stockage et de distribution.
        </Formule>
        <table className="dpe-fiche">
          <tbody>
            <tr>
              <th>Nombre d’adultes équivalent Nadeq</th>
              <td>{fr(ab.nadeq, 2)}</td>
            </tr>
            <tr>
              <th>Volume d’eau chaude à 40 °C</th>
              <td>{fr(ab.v40_ecs_journalier)} ℓ/jour</td>
            </tr>
            <tr>
              <th>Besoin Becs</th>
              <td>{fr(ab.besoin_ecs)} kWh/an</td>
            </tr>
            {ecs.map((x, k) => {
              const g = x.generateur_ecs_collection?.generateur_ecs?.[0]?.donnee_intermediaire ?? {};
              return (
                <tr key={k}>
                  <th>{x.donnee_entree.description}</th>
                  <td>
                    Rd = {fr(x.donnee_intermediaire.rendement_distribution, 2)}
                    {g.rendement_stockage ? ` · Rs = ${fr(g.rendement_stockage, 3)}` : ''}
                    {g.rendement_generation ? ` · Rg = ${fr(g.rendement_generation, 3)}` : ''}
                  </td>
                </tr>
              );
            })}
            <tr className="sous-total">
              <th>Consommation d’eau chaude</th>
              <td>{fr(ef.conso_ecs)} kWh é.f./an</td>
            </tr>
          </tbody>
        </table>
      </Etape>

      <Etape n={8} titre="Éclairage et auxiliaires (§ 12 et 16)">
        <table className="dpe-fiche">
          <tbody>
            <tr>
              <th>Éclairage (forfait selon la surface et la zone)</th>
              <td>{fr(ef.conso_eclairage)} kWh é.f.</td>
            </tr>
            <tr>
              <th>Ventilateurs ({fr(ventil.pvent_moy)} W en moyenne × 8 760 h)</th>
              <td>{fr(ef.conso_auxiliaire_ventilation)} kWh é.f.</td>
            </tr>
            <tr>
              <th>Circulateurs du chauffage (distribution)</th>
              <td>{fr(ef.conso_auxiliaire_distribution_ch)} kWh é.f.</td>
            </tr>
            <tr>
              <th>Auxiliaires des générateurs (chauffage et eau chaude)</th>
              <td>{fr((ef.conso_auxiliaire_generation_ch ?? 0) + (ef.conso_auxiliaire_generation_ecs ?? 0) + (ef.conso_auxiliaire_distribution_ecs ?? 0))} kWh é.f.</td>
            </tr>
          </tbody>
        </table>
      </Etape>

      <Etape n={9} titre="Énergie primaire, émissions et coûts par énergie">
        <Formule>
          Énergie primaire = énergie finale × coefficient de conversion ({fr(r.pef, 1)} pour l’électricité, 1 pour les autres énergies). Émissions = énergie finale × facteur d’émission de
          l’énergie et de l’usage (annexe 3 de l’arrêté).
        </Formule>
        <table className="dpe-fiche dpe-calc-table">
          <thead>
            <tr>
              <th>Énergie</th>
              <th className="nb">É.f. (kWh)</th>
              <th>Coef. EP</th>
              <th className="nb">É.p. (kWh)</th>
              <th className="nb">CO₂ (kg)</th>
              <th className="nb">g CO₂/kWh é.f.</th>
            </tr>
          </thead>
          <tbody>
            {energies.map((e, k) => {
              const coef = String(e.enum_type_energie_id) === '1' ? r.pef : 1;
              return (
                <tr key={k}>
                  <td>{label('type_energie', String(e.enum_type_energie_id))}</td>
                  <td className="nb">{fr(e.conso_5_usages)}</td>
                  <td className="nb">{fr(coef, 1)}</td>
                  <td className="nb">{fr(e.conso_5_usages * coef)}</td>
                  <td className="nb">{fr(e.emission_ges_5_usages)}</td>
                  <td className="nb">{e.conso_5_usages ? fr((e.emission_ges_5_usages / e.conso_5_usages) * 1000) : '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <table className="dpe-fiche dpe-calc-table">
          <thead>
            <tr>
              <th>Usage</th>
              <th className="nb">É.f. (kWh)</th>
              <th className="nb">É.p. (kWh)</th>
              <th className="nb">CO₂ (kg)</th>
              <th className="nb">Coût (€)</th>
            </tr>
          </thead>
          <tbody>
            {usages.map(([nom, a, b, c, e]) => (
              <tr key={nom}>
                <td>{nom}</td>
                <td className="nb">{fr(a)}</td>
                <td className="nb">{fr(b)}</td>
                <td className="nb">{fr(c)}</td>
                <td className="nb">{fr(e)}</td>
              </tr>
            ))}
            <tr className="sous-total">
              <th>Total 5 usages</th>
              <td className="nb">{fr(ef.conso_5_usages)}</td>
              <td className="nb">{fr(ep.ep_conso_5_usages)}</td>
              <td className="nb">{fr(ges.emission_ges_5_usages)}</td>
              <td className="nb">{fr(cout.cout_5_usages)}</td>
            </tr>
          </tbody>
        </table>
        <p className="dpe-petit">
          Les coûts appliquent aux consommations les prix moyens des énergies, abonnements compris. La fourchette de la page 1 est affichée à ±15 % autour du coût total ({fr(cout.cout_5_usages)} €).
        </p>
      </Etape>

      <Etape n={10} titre="Indicateurs et étiquettes">
        <table className="dpe-fiche">
          <tbody>
            <tr>
              <th>Consommation d’énergie primaire</th>
              <td>
                {fr(ep.ep_conso_5_usages)} kWh / {fr(sref, 2)} m² = <b>{r.ep} kWh/m²/an</b>
              </td>
            </tr>
            <tr>
              <th>Émissions de gaz à effet de serre</th>
              <td>
                {fr(ges.emission_ges_5_usages)} kg / {fr(sref, 2)} m² = <b>{r.ges} kg CO₂/m²/an</b>
              </td>
            </tr>
            <tr>
              <th>Énergie finale</th>
              <td>
                {fr(ef.conso_5_usages)} kWh / {fr(sref, 2)} m² = {fr(ef.conso_5_usages / sref)} kWh/m²/an
              </td>
            </tr>
          </tbody>
        </table>
        <table className="dpe-fiche dpe-calc-table">
          <thead>
            <tr>
              <th>Classe</th>
              {LETTRES.map((l) => (
                <th key={l} className={l === r.classeEnergie || l === r.classeGes ? 'on' : ''}>
                  {l}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['Énergie (kWh/m²/an)', SEUILS_EP, r.classeEnergie],
                ['Climat (kg CO₂/m²/an)', SEUILS_GES, r.classeGes]
              ] as const
            ).map(([nom, seuils, c]) => (
              <tr key={nom}>
                <th>{nom}</th>
                {LETTRES.map((l, i) => (
                  <td key={l} className={'nb' + (l === c ? ' on' : '')}>
                    {i === 0 ? `≤ ${seuils[0]}` : i === 6 ? `> ${seuils[5]}` : `${seuils[i - 1] + 1} à ${seuils[i]}`}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          La classe du logement est la plus mauvaise des deux : énergie {r.classeEnergie}, climat {r.classeGes}, soit <b>classe {r.classe}</b>.
          {r.pef !== 1.7 && r.ep2027 !== undefined && (
            <>
              {' '}
              Pour information, avec un coefficient de l’électricité de 1,7, la consommation serait de {r.ep2027} kWh/m²/an (classe {r.classe2027}).
            </>
          )}
        </p>
        <p className="dpe-petit">Seuils de l’arrêté du 31 mars 2021 modifié. Ils sont ajustés pour les logements situés à plus de 800 m d’altitude et pour ceux de moins de 40 m².</p>
      </Etape>
    </article>
  );
}
