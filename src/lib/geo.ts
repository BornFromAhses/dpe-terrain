// Services en ligne facultatifs : Base Adresse Nationale et altimétrie IGN.
// Hors ligne, l'app se rabat sur la table départementale embarquée.

export interface AdresseBan {
  label: string;
  codePostal: string;
  commune: string;
  codeInsee: string;
  banId: string;
  lat: number;
  lon: number;
}

export async function chercherAdresse(q: string, signal?: AbortSignal): Promise<AdresseBan[]> {
  if (q.trim().length < 4) return [];
  const url = `https://api-adresse.data.gouv.fr/search/?limit=5&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`BAN ${res.status}`);
  const json = await res.json();
  return json.features.map((f: { properties: Record<string, string>; geometry: { coordinates: [number, number] } }) => ({
    label: f.properties.label,
    codePostal: f.properties.postcode,
    commune: f.properties.city,
    codeInsee: f.properties.citycode,
    banId: f.properties.id,
    lon: f.geometry.coordinates[0],
    lat: f.geometry.coordinates[1]
  }));
}

export async function altitude(lat: number, lon: number): Promise<number | null> {
  const url = `https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json?lon=${lon}&lat=${lat}&resource=ign_rge_alti_wld&zonly=true`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const json = await res.json();
  const z = json.elevations?.[0];
  return typeof z === 'number' && z > -100 ? z : null;
}
