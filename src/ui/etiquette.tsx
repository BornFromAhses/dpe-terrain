// Étiquettes énergie / climat aux couleurs réglementaires.
export const COULEURS_DPE: Record<string, string> = {
  A: '#009c6d',
  B: '#52b153',
  C: '#a5cc74',
  D: '#f4e70f',
  E: '#f0b40f',
  F: '#eb8235',
  G: '#d7221f'
};
export const COULEURS_GES: Record<string, string> = {
  A: '#a4dbf8',
  B: '#8cb4d3',
  C: '#7792b1',
  D: '#5d708e',
  E: '#4d5271',
  F: '#393551',
  G: '#281b35'
};
const LETTRES = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const clair = (l: string, ges?: boolean) => (ges ? ['A', 'B'].includes(l) : ['C', 'D', 'E'].includes(l));

export function Pastille({ classe, ges, size = 'm' }: { classe?: string; ges?: boolean; size?: 's' | 'm' | 'l' }) {
  const c = classe ? (ges ? COULEURS_GES : COULEURS_DPE)[classe] : undefined;
  return (
    <span className={`pastille ${size} ${classe && clair(classe, ges) ? 'dark' : ''}`} style={{ background: c ?? 'var(--line)' }}>
      {classe ?? '–'}
    </span>
  );
}

/** Échelle complète A→G, la classe obtenue mise en avant (rapport et tiroir de détail). */
export function Echelle({ classe, valeur, unite, ges }: { classe?: string; valeur?: number; unite: string; ges?: boolean }) {
  const pal = ges ? COULEURS_GES : COULEURS_DPE;
  return (
    <div className="echelle" role="img" aria-label={`Classe ${classe}${valeur !== undefined ? `, ${valeur} ${unite}` : ''}`}>
      {LETTRES.map((l, i) => (
        <div key={l} className={'echelle-row' + (l === classe ? ' on' : '')}>
          <span className={'echelle-bar' + (clair(l, ges) ? ' dark' : '')} style={{ background: pal[l], width: `${34 + i * 9}%` }}>
            {l}
          </span>
          {l === classe && valeur !== undefined && (
            <span className="echelle-val">
              <b>{valeur}</b> {unite}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
