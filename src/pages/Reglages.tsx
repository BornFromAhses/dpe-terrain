import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { avecDefauts, db, type Profil } from '../db';
import { CERTIFICATIONS } from '../ddt/catalogues';
import { MODULES, totalHt } from '../ddt/regles';
import { telecharger } from '../lib/backup';
import { Field, Num, Select, Text, Toggle } from '../ui/fields';
import { versCsv } from './ddt/commun';

/** Journal des factures émises sur cet appareil, pour la comptabilité. */
async function exporterFactures() {
  const ds = await db.dossiers.toArray();
  const rows: (string | number)[][] = [['Numéro', 'Date', 'Client', 'Dossier', 'Bien', 'HT', 'TVA', 'TTC', 'Règlement']];
  for (const d of ds) {
    const f = d.ddt?.admin?.facture;
    if (!f) continue;
    const ht = totalHt(f.lignes);
    const tva = Math.round(ht * f.tva) / 100;
    rows.push([f.numero, f.date, d.commanditaire.nom, d.reference, d.adresse.label, ht.toFixed(2).replace('.', ','), tva.toFixed(2).replace('.', ','), (ht + tva).toFixed(2).replace('.', ','), d.ddt.admin.paiement]);
  }
  rows.splice(1, rows.length, ...rows.slice(1).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
  telecharger(new Blob([versCsv(rows)], { type: 'text/csv' }), `factures-${new Date().toISOString().slice(0, 10)}.csv`);
}

export function Reglages() {
  const p = useLiveQuery(() => db.profil.get('profil'), []);
  const [quota, setQuota] = useState<{ usage: number; quota: number; persist: boolean }>();
  useEffect(() => {
    (async () => {
      const e = await navigator.storage?.estimate?.();
      const persist = (await navigator.storage?.persisted?.()) ?? false;
      if (e) setQuota({ usage: e.usage ?? 0, quota: e.quota ?? 0, persist });
    })();
  }, []);
  const v = avecDefauts(p);
  const set = (patch: Partial<Profil>) => db.profil.put({ ...v, ...patch });
  const expire = v.finValidite && v.finValidite < new Date().toISOString().slice(0, 10);
  const mo = (n: number) => `${(n / 1024 / 1024).toFixed(n > 1e9 ? 0 : 1).replace('.', ',')} Mo`;

  return (
    <main className="reglages">
      <h1>Réglages</h1>
      <section className="bloc">
        <h2>Diagnostiqueur</h2>
        <p className="intro">Ces informations figurent sur chaque rapport. La transmission est bloquée si le certificat est absent ou expiré à la date de visite.</p>
        <div className="grid">
          <Field label="Prénom">
            <Text value={v.prenom} onChange={(prenom) => set({ prenom })} />
          </Field>
          <Field label="Nom">
            <Text value={v.nom} onChange={(nom) => set({ nom })} />
          </Field>
          <Field label="Organisme certificateur">
            <Text value={v.organisme} onChange={(organisme) => set({ organisme })} />
          </Field>
          <Field label="Numéro de certificat">
            <Text value={v.numeroCertificat} onChange={(numeroCertificat) => set({ numeroCertificat })} />
          </Field>
          <Field label="Fin de validité" hint={expire ? <span className="err">Certificat expiré</span> : undefined}>
            <Text type="date" value={v.finValidite} onChange={(finValidite) => set({ finValidite })} />
          </Field>
          <Field label="Mention">
            <Toggle checked={v.mentionImmeuble} onChange={(mentionImmeuble) => set({ mentionImmeuble })} label="Certification avec mention (immeubles)" />
          </Field>
          <Field label="Lien de vérification (QR code)" wide hint="Adresse fournie par l’organisme certificateur ; le QR code est imprimé en première page du rapport.">
            <Text type="url" value={v.qrUrl} onChange={(qrUrl) => set({ qrUrl })} placeholder="https://…" />
          </Field>
          <Field label="Assurance RC Pro" wide>
            <Text value={v.assurance} onChange={(assurance) => set({ assurance })} placeholder="Assureur et numéro de police" />
          </Field>
        </div>
      </section>
      <section className="bloc">
        <h2>Certifications par diagnostic</h2>
        <p className="intro">Chaque diagnostic vérifie avant clôture qu’une certification valide à la date de visite couvre son domaine. Mesurage et ERP n’en demandent pas.</p>
        {(v.certifications ?? []).map((c, i) => {
          const maj = (patch: Partial<typeof c>) => set({ certifications: v.certifications!.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
          const exp = c.finValidite && c.finValidite < new Date().toISOString().slice(0, 10);
          return (
            <div className="sous-bloc grid" key={i}>
              <Field label="Domaine">
                <Select value={c.domaine} options={CERTIFICATIONS.map((k) => ({ value: k.domaine, label: k.libelle }))} onChange={(domaine) => maj({ domaine })} />
              </Field>
              <Field label="Organisme">
                <Text value={c.organisme} onChange={(organisme) => maj({ organisme })} />
              </Field>
              <Field label="N° de certificat">
                <Text value={c.numero} onChange={(numero) => maj({ numero })} />
              </Field>
              <Field label="Fin de validité" hint={exp ? <span className="err">Expirée</span> : undefined}>
                <Text type="date" value={c.finValidite} onChange={(finValidite) => maj({ finValidite })} />
              </Field>
              <button type="button" className="btn ghost danger" onClick={() => set({ certifications: v.certifications!.filter((_, j) => j !== i) })}>
                Retirer
              </button>
            </div>
          );
        })}
        <button type="button" className="btn add" onClick={() => set({ certifications: [...(v.certifications ?? []), { domaine: CERTIFICATIONS.find((k) => !v.certifications?.some((x) => x.domaine === k.domaine))?.domaine ?? 'dpe', organisme: v.organisme, numero: '', finValidite: '' }] })}>
          + Certification
        </button>
      </section>
      <section className="bloc">
        <h2>Tarifs et facturation</h2>
        <div className="grid">
          {MODULES.map((m) => (
            <Field key={m.id} label={m.label}>
              <Num value={v.tarifs?.[m.id]} unit="€ HT" onChange={(t) => set({ tarifs: { ...v.tarifs, [m.id]: t ?? 0 } })} />
            </Field>
          ))}
          <Field label="TVA">
            <Num value={v.tva} unit="%" onChange={(tva) => set({ tva: tva ?? 20 })} />
          </Field>
          <Field label="SIRET">
            <Text value={v.siret} onChange={(siret) => set({ siret })} />
          </Field>
          <Field label="Conditions de paiement" wide>
            <Text value={v.conditionsPaiement} placeholder="Paiement à réception…" onChange={(conditionsPaiement) => set({ conditionsPaiement })} />
          </Field>
        </div>
        <p className="note">Dernière facture émise sur cet appareil : {v.compteurFacture ? `n° ${v.compteurFacture.n} de ${v.compteurFacture.annee}` : 'aucune'}. Émettez les factures depuis un seul appareil pour garder une numérotation continue.</p>
        <button type="button" className="btn" onClick={exporterFactures}>
          Exporter le journal des factures (CSV)
        </button>
      </section>
      <section className="bloc">
        <h2>Cabinet</h2>
        <div className="grid">
          <Field label="Nom du cabinet">
            <Text value={v.cabinet} onChange={(cabinet) => set({ cabinet })} />
          </Field>
          <Field label="Téléphone">
            <Text type="tel" value={v.telephone} onChange={(telephone) => set({ telephone })} />
          </Field>
          <Field label="E-mail">
            <Text type="email" value={v.email} onChange={(email) => set({ email })} />
          </Field>
          <Field label="Adresse" wide>
            <Text value={v.adresseCabinet} onChange={(adresseCabinet) => set({ adresseCabinet })} />
          </Field>
        </div>
      </section>
      <section className="bloc">
        <h2>Stockage sur cet appareil</h2>
        {quota ? (
          <>
            <div className="jauge" role="meter" aria-valuenow={quota.usage} aria-valuemax={quota.quota}>
              <span style={{ width: `${Math.max(1, (quota.usage / Math.max(quota.quota, 1)) * 100)}%` }} />
            </div>
            <p>
              {mo(quota.usage)} utilisés sur {mo(quota.quota)} disponibles.{' '}
              {quota.persist ? 'Stockage protégé : le navigateur ne supprimera pas vos dossiers.' : 'Stockage non protégé : installez l’app sur l’écran d’accueil pour éviter toute suppression automatique.'}
            </p>
          </>
        ) : (
          <p>Information indisponible sur ce navigateur.</p>
        )}
      </section>
      <section className="bloc">
        <h2>À propos</h2>
        <p>
          Méthode 3CL-DPE 2021, moteur Open3CL. Électricité : coefficient d’énergie primaire 1,9, puis 1,7 pour les visites à partir du 1er janvier 2027. Les données restent sur cet appareil.
        </p>
      </section>
    </main>
  );
}
