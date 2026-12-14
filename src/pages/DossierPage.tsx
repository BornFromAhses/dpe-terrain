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

const SECTIONS: { id: SectionId; label: string }[] = [
  { id: 'general', label: 'Généralités' },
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
  const [rapport, setRapport] = useState(false);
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
  const idx = SECTIONS.findIndex((s) => s.id === section);
  const aller = (s: SectionId, el?: string) => nav(`#/d/${d.id}/${s}${el ? `/${el}` : ''}`);
  const base = c?.base;
  const r = base?.ok ? base : null;
  const manque = pretPourCalcul(d);

  if (rapport && r) return <Rapport d={d} r={r} calcul={c!} onClose={() => setRapport(false)} />;

  return (
    <div className="dossier">
      <header className="bandeau" ref={tete}>
        <button className="retour" aria-label="Retour aux dossiers" onClick={async () => (await flush(), nav('#/'))}>
          ‹
        </button>
        <div className="bandeau-id">
          <b>{d.adresse.label || d.reference}</b>
          <span>
            {d.reference} · {STATUTS[d.statut]}
            {locked && ' · lecture seule'}
          </span>
        </div>
        <button className={'resultat' + (enCours ? ' calcul' : '')} onClick={() => r && setDetail(!detail)} aria-expanded={detail} disabled={!r}>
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
      </header>

      {detail && r && (
        <div className="tiroir">
          <Detail r={r} />
          <button className="btn ghost" onClick={() => setDetail(false)}>
            Fermer le détail
          </button>
        </div>
      )}

      <div className="dossier-corps">
        <nav className="onglets" aria-label="Rubriques">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#/d/${d.id}/${s.id}`} className={'onglet' + (s.id === section ? ' on' : '')} aria-current={s.id === section ? 'page' : undefined}>
              <span className={'pt ' + (etat[s.id] ?? '')} aria-hidden />
              {s.label}
            </a>
          ))}
        </nav>
        <main className="contenu">
          {d.statut === 'BROUILLON' && !locked && section === 'general' && (
            <div className="avert">
              <p>Avant de partir sans réseau, marquez le dossier « Visite en cours » : il reste disponible et modifiable hors ligne sur cet appareil.</p>
              <button className="btn" onClick={() => update((x) => (x.statut = 'TERRAIN_EN_COURS'), 'statut', 'TERRAIN_EN_COURS')}>
                Préparer pour le terrain
              </button>
            </div>
          )}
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
              ouvrirRapport={() => setRapport(true)}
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
        <button className="btn ghost" disabled={idx <= 0} onClick={() => aller(SECTIONS[idx - 1].id)}>
          ‹ {SECTIONS[idx - 1]?.label ?? ''}
        </button>
        <button className="btn primary" disabled={idx >= SECTIONS.length - 1} onClick={() => aller(SECTIONS[idx + 1].id)}>
          {SECTIONS[idx + 1]?.label ?? ''} ›
        </button>
      </footer>
    </div>
  );
}
