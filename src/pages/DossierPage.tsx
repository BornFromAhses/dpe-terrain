import { useEffect, useMemo, useRef, useState } from 'react';
import { db } from '../db';
import { pretPourCalcul } from '../engine/pret';
import { controler, valeursParDefaut, type SectionId } from '../lib/controle';
import { useCalcul, useDossier } from '../store';
import { Pastille } from '../ui/etiquette';
import { Bilan, Detail, dossierRemplacement } from './Bilan';
import { Rapport } from './Rapport';
import { Scenarios } from './Scenarios';
import { Baies, Chauffages, Climatisation, EauChaude, General, Murs, Plafonds, Planchers, Ponts, Ventilation } from './Sections';
import { MODULES } from '../ddt/regles';
import { resume } from '../ddt/cloture';
import type { ModuleId } from '../ddt/model';
import { Amiante } from './ddt/Amiante';
import { Audit } from './ddt/Audit';
import { Electricite } from './ddt/Electricite';
import { Erp } from './ddt/Erp';
import { Gaz, dgiOuverts } from './ddt/Gaz';
import { Mesurage } from './ddt/Mesurage';
import { Mission } from './ddt/Mission';
import { Odm } from './ddt/Odm';
import { Pieces } from './ddt/Pieces';
import { Plomb } from './ddt/Plomb';
import { RapportDdt } from './ddt/RapportDdt';
import { Synthese } from './ddt/Synthese';

type Onglet = { id: SectionId; label: string };
const SECTIONS_DPE: Onglet[] = [
  { id: 'general', label: 'Caractéristiques' },
  { id: 'murs', label: 'Murs' },
  { id: 'planchers', label: 'Planchers' },
  { id: 'plafonds', label: 'Plafonds' },
  { id: 'baies', label: 'Baies et portes' },
  { id: 'ponts', label: 'Ponts thermiques' },
  { id: 'ventilation', label: 'Ventilation' },
  { id: 'chauffage', label: 'Chauffage' },
  { id: 'ecs', label: 'Eau chaude' },
  { id: 'clim', label: 'Clim' },
  { id: 'scenarios', label: 'Scénarios' },
  { id: 'bilan', label: 'Bilan et envoi' }
];

/** Navigation : la mission commune, puis un groupe par diagnostic coché, puis le DDT. */
type GroupeId = ModuleId | 'mission' | 'ddt';
const GROUPES: { id: GroupeId; label: string; sections: Onglet[] }[] = [
  {
    id: 'mission',
    label: 'Mission',
    sections: [
      { id: 'mission', label: 'Client et bien' },
      { id: 'pieces', label: 'Pièces' },
      { id: 'odm', label: 'Ordre de mission' }
    ]
  },
  { id: 'dpe', label: 'DPE', sections: SECTIONS_DPE },
  { id: 'audit', label: 'Audit', sections: [{ id: 'audit', label: 'Parcours de travaux' }] },
  { id: 'mesurage', label: 'Mesurage', sections: [{ id: 'mesurage', label: 'Surfaces' }] },
  { id: 'elec', label: 'Électricité', sections: [{ id: 'elec', label: 'Contrôles' }] },
  { id: 'gaz', label: 'Gaz', sections: [{ id: 'gaz', label: 'Contrôles' }] },
  { id: 'amiante', label: 'Amiante', sections: [{ id: 'amiante', label: 'Repérage' }] },
  { id: 'plomb', label: 'Plomb', sections: [{ id: 'plomb', label: 'Mesures' }] },
  { id: 'erp', label: 'ERP', sections: [{ id: 'erp', label: 'Risques' }] },
  { id: 'ddt', label: 'DDT', sections: [{ id: 'synthese', label: 'Synthèse et rapports' }] }
];

const STATUTS: Record<string, string> = {
  BROUILLON: 'Brouillon',
  TERRAIN_EN_COURS: 'Visite en cours',
  PRET_A_TRANSMETTRE: 'Prêt à transmettre',
  TRANSMIS_ADEME: 'Transmis ADEME',
  ANNULE_REMPLACE: 'Remplacé'
};

export function DossierPage({ id, section, focus, nav, enLigne }: { id: string; section: SectionId; focus?: string; nav: (h: string) => void; enLigne: boolean }) {
  const { d, update, flush } = useDossier(id);
  const { c, enCours } = useCalcul(d);
  const [detail, setDetail] = useState(false);
  const [rapport, setRapport] = useState<'dpe' | 'ddt' | 'facture' | null>(null);
  // Un rapport s'ouvre toujours en haut de la première page, pas à la hauteur du bouton qui l'a ouvert.
  useEffect(() => {
    if (rapport) window.scrollTo(0, 0);
  }, [rapport]);
  const tete = useRef<HTMLElement>(null);

  // Hauteur réelle du bandeau (variable selon l'écran) : les onglets se collent juste dessous.
  useEffect(() => {
    const el = tete.current;
    if (!el) return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--hb', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  });

  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.querySelector('.modules .module.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [section]);
  useEffect(() => {
    if (!focus) return;
    const t = setTimeout(() => document.getElementById(`el-${focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    return () => clearTimeout(t);
  }, [focus, section]);

  const etat = useMemo(() => {
    if (!d) return {} as Record<string, string>;
    const s: Record<string, string> = {};
    for (const a of controler(d)) if (a.niveau === 'bloquant') s[a.section] = 'rouge';
    for (const v of valeursParDefaut(d)) s[v.section] ??= 'ambre';
    if (dgiOuverts(d.ddt.gaz).length) s.gaz = 'rouge';
    for (const m of d.ddt.modules) if (d.ddt.admin.clos[m]) s[m] = 'clos';
    return s;
  }, [d]);

  if (d === undefined) return <div className="chargement">Ouverture du dossier…</div>;
  if (d === null)
    return (
      <div className="vide-page">
        <p>Ce dossier n’existe pas sur cet appareil.</p>
        <button className="btn" onClick={() => nav('#/')}>
          Retour aux dossiers
        </button>
      </div>
    );

  const locked = d.statut === 'TRANSMIS_ADEME' || d.statut === 'ANNULE_REMPLACE';
  const props = { d, update, locked, focusId: focus, enLigne };
  const groupes = GROUPES.filter((g) => g.id === 'mission' || g.id === 'ddt' || d.ddt.modules.includes(g.id as ModuleId) || g.sections.some((s) => s.id === section));
  const courant = groupes.find((g) => g.sections.some((s) => s.id === section)) ?? groupes[0];
  const plat = groupes.flatMap((g) => g.sections.map((s) => ({ ...s, groupe: g })));
  const idx = plat.findIndex((s) => s.id === section);
  const libelle = (k: number) => (plat[k] ? (plat[k].groupe.id === courant.id || plat[k].groupe.sections.length > 1 ? plat[k].label : plat[k].groupe.label) : '');
  const aller = (s: SectionId, el?: string) => nav(`#/d/${d.id}/${s}${el ? `/${el}` : ''}`);
  const base = c?.base;
  const r = base?.ok ? base : null;
  const manque = pretPourCalcul(d);
  const voirDpe = ['mission', 'dpe', 'audit', 'ddt'].includes(courant.id) && d.ddt.modules.includes('dpe');

  if (rapport === 'dpe' && r) return <Rapport d={d} r={r} calcul={c!} onClose={() => setRapport(null)} />;
  if (rapport === 'ddt' || rapport === 'facture') return <RapportDdt d={d} r={r} calcul={c} quoi={rapport} onClose={() => setRapport(null)} />;

  return (
    <div className="dossier">
      <header className="bandeau" ref={tete}>
        <button className="retour" aria-label="Retour aux dossiers" onClick={async () => (await flush(), nav('#/'))}>
          ‹
        </button>
        <div className="bandeau-id">
          <b>{d.adresse.label || d.reference}</b>
          <span>
            {d.commanditaire.nom ? `${d.commanditaire.nom} · ` : ''}
            {d.reference} · {STATUTS[d.statut]}
            {locked && ' · lecture seule'}
          </span>
        </div>
        {voirDpe ? (
          <button className={'resultat' + (enCours ? ' calcul' : '') + (courant.id === 'mission' || courant.id === 'ddt' ? ' secondaire' : '')} onClick={() => r && setDetail(!detail)} aria-expanded={detail} disabled={!r}>
            {r ? (
              <>
                <span className="res-bloc">
                  <Pastille classe={r.classeEnergie} />
                  <span className="res-val">
                    <b>{r.ep}</b>
                    <small>kWh/m²/an</small>
                  </span>
                </span>
                <span className="res-bloc">
                  <Pastille classe={r.classeGes} ges />
                  <span className="res-val">
                    <b>{r.ges}</b>
                    <small>kg CO₂/m²/an</small>
                  </span>
                </span>
                <span className="res-final" title="Étiquette retenue : la plus défavorable des deux">
                  <Pastille classe={r.classe} size="l" />
                </span>
              </>
            ) : (
              <span className="res-manque">{manque ?? (base && !base.ok ? base.message : 'Calcul…')}</span>
            )}
          </button>
        ) : (
          MODULES.some((m) => m.id === courant.id) && (
            <span className="resultat module-res">
              <span className="res-manque">
                <b>{courant.label}</b>
                <br />
                {resume(d, courant.id as ModuleId)}
              </span>
            </span>
          )
        )}
      </header>

      {detail && r && voirDpe && (
        <div className="tiroir">
          <Detail r={r} />
          <button className="btn ghost" onClick={() => setDetail(false)}>
            Fermer le détail
          </button>
        </div>
      )}

      <nav className="modules" aria-label="Diagnostics">
        {groupes.map((g) => (
          <a key={g.id} href={`#/d/${d.id}/${g.sections[0].id}`} className={'module' + (g.id === courant.id ? ' on' : '')} aria-current={g.id === courant.id ? 'page' : undefined}>
            <span className={'pt ' + (etat[g.id] ?? (g.sections.some((s) => etat[s.id] === 'rouge') ? 'rouge' : ''))} aria-hidden />
            {g.label}
          </a>
        ))}
      </nav>

      <div className="dossier-corps">
        <nav className="onglets" aria-label="Rubriques">
          {groupes.map((g) => (
            <div key={g.id} className={'groupe' + (g.id === courant.id ? ' courant' : '') + (g.sections.length === 1 ? ' seul' : '')}>
              <span className="groupe-titre">{g.label}</span>
              {g.sections.map((s) => (
                <a key={s.id} href={`#/d/${d.id}/${s.id}`} className={'onglet' + (s.id === section ? ' on' : '')} aria-current={s.id === section ? 'page' : undefined}>
                  <span className={'pt ' + (etat[s.id] ?? '')} aria-hidden />
                  {s.label}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <main className="contenu">
          {d.statut === 'BROUILLON' && !locked && section === 'mission' && (
            <div className="avert">
              <p>Avant de partir sans réseau, marquez le dossier « Visite en cours » : il reste disponible et modifiable hors ligne sur cet appareil.</p>
              <button className="btn" onClick={() => update((x) => (x.statut = 'TERRAIN_EN_COURS'), 'statut', 'TERRAIN_EN_COURS')}>
                Préparer pour le terrain
              </button>
            </div>
          )}
          {section === 'mission' && <Mission {...props} classeDpe={r?.classe} />}
          {section === 'pieces' && <Pieces {...props} />}
          {section === 'odm' && <Odm {...props} ouvrirFacture={() => setRapport('facture')} />}
          {section === 'synthese' && <Synthese {...props} dpe={r} ouvrirDdt={() => setRapport('ddt')} ouvrirDpe={() => setRapport('dpe')} />}
          {section === 'mesurage' && <Mesurage {...props} />}
          {section === 'elec' && <Electricite {...props} />}
          {section === 'gaz' && <Gaz {...props} />}
          {section === 'amiante' && <Amiante {...props} />}
          {section === 'plomb' && <Plomb {...props} />}
          {section === 'erp' && <Erp {...props} />}
          {section === 'audit' && <Audit {...props} calcul={c} />}
          {section === 'general' && <General {...props} />}
          {section === 'murs' && <Murs {...props} />}
          {section === 'planchers' && <Planchers {...props} />}
          {section === 'plafonds' && <Plafonds {...props} />}
          {section === 'baies' && <Baies {...props} />}
          {section === 'ponts' && <Ponts {...props} />}
          {section === 'ventilation' && <Ventilation {...props} />}
          {section === 'chauffage' && <Chauffages {...props} />}
          {section === 'ecs' && <EauChaude {...props} />}
          {section === 'clim' && <Climatisation {...props} />}
          {section === 'scenarios' && <Scenarios {...props} calcul={c} />}
          {section === 'bilan' && (
            <Bilan
              {...props}
              calcul={c}
              aller={aller}
              ouvrirRapport={() => setRapport('dpe')}
              remplacer={async () => {
                const n = dossierRemplacement(d);
                await db.dossiers.put(n);
                update((x) => (x.statut = 'ANNULE_REMPLACE'), 'remplacé par ' + n.reference, undefined, true);
                await flush();
                nav(`#/d/${n.id}/general`);
              }}
            />
          )}
        </main>
      </div>

      <footer className="pied">
        <button className="btn ghost" disabled={idx <= 0} onClick={() => aller(plat[idx - 1].id)}>
          ‹ {libelle(idx - 1)}
        </button>
        <button className="btn primary" disabled={idx < 0 || idx >= plat.length - 1} onClick={() => aller(plat[idx + 1].id)}>
          {libelle(idx + 1)} ›
        </button>
      </footer>
    </div>
  );
}
