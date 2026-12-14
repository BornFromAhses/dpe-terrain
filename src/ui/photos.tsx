import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { db } from '../db';
import { compresser, sha256 } from '../lib/photo';
import { uid } from '../model';

/** Appareil photo natif + vignettes. Les images sont compressées et stockées hors du dossier JSON. */
export function Photos({ dossierId, ids, onChange, disabled, libelle }: { dossierId: string; ids: string[]; onChange: (ids: string[]) => void; disabled?: boolean; libelle: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const ajouter = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const nouveaux: string[] = [];
    for (const f of Array.from(files)) {
      const blob = await compresser(f);
      const id = uid();
      await db.photos.put({ id, dossierId, blob, type: f.type.startsWith('image/') ? 'OBSERVATION_VISUELLE_PHOTO' : 'DOCUMENT', description: libelle, hash: await sha256(blob), date: new Date().toISOString() });
      nouveaux.push(id);
    }
    onChange([...ids, ...nouveaux]);
    setBusy(false);
  };
  return (
    <div className="photos">
      {ids.map((id) => (
        <Vignette key={id} id={id} onRemove={disabled ? undefined : () => onChange(ids.filter((x) => x !== id))} />
      ))}
      {!disabled && (
        <>
          <button type="button" className="photo-add" onClick={() => input.current?.click()} disabled={busy}>
            <CameraIcon />
            <span>{busy ? 'Enregistrement…' : ids.length ? 'Ajouter' : 'Photo ou justificatif'}</span>
          </button>
          <input ref={input} type="file" accept="image/*,application/pdf" capture="environment" hidden multiple onChange={(e) => (ajouter(e.target.files), (e.target.value = ''))} />
        </>
      )}
    </div>
  );
}

function Vignette({ id, onRemove }: { id: string; onRemove?: () => void }) {
  const p = useLiveQuery(() => db.photos.get(id), [id]);
  const [url, setUrl] = useState<string>();
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    if (!p) return;
    const u = URL.createObjectURL(p.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [p]);
  if (!p) return null;
  const image = p.blob.type.startsWith('image/');
  return (
    <div className="thumb">
      <button type="button" className="thumb-img" onClick={() => (image ? setZoom(true) : window.open(url))} aria-label="Voir">
        {image ? <img src={url} alt={p.description} /> : <span>PDF</span>}
      </button>
      {onRemove && (
        <button type="button" className="thumb-x" aria-label="Retirer la photo" onClick={onRemove}>
          ×
        </button>
      )}
      {zoom && (
        <div className="sheet-backdrop" onClick={() => setZoom(false)}>
          <figure className="zoom">
            <img src={url} alt={p.description} />
            <figcaption>
              {new Date(p.date).toLocaleString('fr-FR')} · empreinte {p.hash.slice(0, 12)}…
            </figcaption>
          </figure>
        </div>
      )}
    </div>
  );
}

export function CameraIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" strokeLinejoin="round" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}
