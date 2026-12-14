import { PERIODES, TYPES_ISOLATION } from '../engine/catalog';
import type { Isolation, MethodeIsolation } from '../model';
import { Choix, Field, Num, Select, SOURCES } from '../ui/fields';

const METHODES: { value: MethodeIsolation; label: string }[] = [
  { value: 'inconnue', label: 'Inconnue' },
  { value: 'non_isole', label: 'Non isolé' },
  { value: 'periode', label: 'Isolé, année connue' },
  { value: 'epaisseur', label: 'Épaisseur d’isolant' },
  { value: 'r', label: 'Résistance R' },
  { value: 'u', label: 'Valeur U' }
];

/** Saisie de l'isolation d'une paroi, du plus simple (inconnue) au plus précis (U justifié). */
export function IsolationEditor({ iso, onChange, disabled }: { iso: Isolation; onChange: (i: Isolation) => void; disabled?: boolean }) {
  const set = (p: Partial<Isolation>) => onChange({ ...iso, ...p });
  const precise = ['periode', 'epaisseur', 'r', 'u'].includes(iso.methode);
  return (
    <div className="bloc">
      <Field label="Isolation" wide>
        <Choix
          value={iso.methode}
          disabled={disabled}
          options={METHODES}
          onChange={(methode) => set({ methode, source: methode === 'inconnue' ? 'defaut' : iso.source === 'defaut' ? 'mesure' : iso.source })}
        />
      </Field>
      {iso.methode === 'inconnue' && (
        <p className="aide-defaut">La valeur forfaitaire de la période de construction s’applique. Elle pénalise souvent l’étiquette : une photo de l’isolant ou une facture permet de faire mieux.</p>
      )}
      {precise && (
        <div className="grid">
          <Field label="Type d’isolation">
            <Select value={iso.typeIsolation} disabled={disabled} options={TYPES_ISOLATION} onChange={(typeIsolation) => set({ typeIsolation })} />
          </Field>
          {iso.methode === 'periode' && (
            <Field label="Année des travaux d’isolation">
              <Select value={iso.periodeIsolation} disabled={disabled} options={PERIODES} onChange={(periodeIsolation) => set({ periodeIsolation })} />
            </Field>
          )}
          {iso.methode === 'epaisseur' && (
            <Field label="Épaisseur d’isolant">
              <Num value={iso.epaisseur} disabled={disabled} unit="cm" onChange={(epaisseur) => set({ epaisseur })} />
            </Field>
          )}
          {iso.methode === 'r' && (
            <Field label="Résistance thermique R">
              <Num value={iso.r} disabled={disabled} unit="m².K/W" onChange={(r) => set({ r })} />
            </Field>
          )}
          {iso.methode === 'u' && (
            <Field label="Coefficient U">
              <Num value={iso.u} disabled={disabled} unit="W/m².K" onChange={(u) => set({ u })} />
            </Field>
          )}
          {iso.methode !== 'periode' && (
            <Field label="Origine de la donnée" wide>
              <Choix value={iso.source} disabled={disabled} options={SOURCES.filter((s) => s.value !== 'defaut')} onChange={(source) => set({ source })} />
            </Field>
          )}
        </div>
      )}
    </div>
  );
}
