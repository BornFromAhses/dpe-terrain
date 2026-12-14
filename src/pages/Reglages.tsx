import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db, profilVide, type Profil } from '../db';
import { Field, Text, Toggle } from '../ui/fields';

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
  const v = p ?? profilVide;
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
