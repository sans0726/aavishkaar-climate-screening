import { LocationGeoMeta } from '../utils/screeningLogic';

export type GeocoderProviderId = 'photon' | 'custom-nominatim' | 'disabled';

export interface GeocodedPlaceSuggestion {
  id: string;
  name: string;
  displayName: string;
  placeId: string;
  lat: number;
  lng: number;
  city?: string;
  district?: string;
  state?: string;
  country: string;
  postcode?: string;
  osmType?: string;
  osmKey?: string;
  osmValue?: string;
  provider: 'photon-osm' | 'custom-nominatim';
  attribution: string;
}

export interface GeocoderSearchResult {
  suggestions: GeocodedPlaceSuggestion[];
  providerUsed: GeocoderProviderId;
  fromCache: boolean;
  rateLimited?: boolean;
  error?: string;
}

const DEFAULT_PHOTON_URL = 'https://photon.komoot.io/api/';
const INDIA_BBOX_PHOTON = '68.1,6.5,97.4,35.7'; // minLon,minLat,maxLon,maxLat
const MIN_REQUEST_INTERVAL_MS = 1100;
const CACHE_STORAGE_KEY = 'aavishkaar_osm_geocoder_cache_v1';
const MAX_CACHE_ENTRIES = 120;
const OSM_ATTRIBUTION = '© OpenStreetMap contributors (ODbL)';

let lastNetworkRequestAt = 0;
let runtimeProviderOverride: GeocoderProviderId | null = null;
const memoryCache = new Map<string, GeocodedPlaceSuggestion[]>();

function getEnv(key: string): string {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return (metaEnv?.[key] || '').trim();
  } catch {
    return '';
  }
}

export function getActiveGeocoderProvider(): GeocoderProviderId {
  if (runtimeProviderOverride) return runtimeProviderOverride;
  const configured = getEnv('VITE_GEOCODER_PROVIDER').toLowerCase();
  if (configured === 'disabled' || configured === 'off') return 'disabled';
  if (configured === 'custom-nominatim' && getCustomNominatimUrl()) return 'custom-nominatim';
  return 'photon';
}

export function setRuntimeGeocoderProvider(provider: GeocoderProviderId | null): void {
  runtimeProviderOverride = provider;
}

export function getPhotonEndpoint(): string {
  return getEnv('VITE_PHOTON_ENDPOINT') || DEFAULT_PHOTON_URL;
}

export function getCustomNominatimUrl(): string {
  const url = getEnv('VITE_NOMINATIM_ENDPOINT');
  // Never permit public nominatim.openstreetmap.org for autocomplete per OSMF Usage Policy.
  if (!url || url.includes('nominatim.openstreetmap.org')) return '';
  return url;
}

function loadSessionCache(): void {
  if (memoryCache.size > 0 || typeof sessionStorage === 'undefined') return;
  try {
    const raw = sessionStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, GeocodedPlaceSuggestion[]>;
    for (const [k, v] of Object.entries(parsed)) {
      if (Array.isArray(v)) memoryCache.set(k, v);
    }
  } catch {
    // ignore cache parse errors
  }
}

function saveToCache(key: string, items: GeocodedPlaceSuggestion[]): void {
  if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, items);
  if (typeof sessionStorage === 'undefined') return;
  try {
    const obj: Record<string, GeocodedPlaceSuggestion[]> = {};
    for (const [k, v] of memoryCache.entries()) obj[k] = v;
    sessionStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // ignore storage quota errors
  }
}

interface PhotonFeature {
  properties?: {
    osm_type?: string;
    osm_id?: number;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    locality?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    postcode?: string;
  };
  geometry?: {
    coordinates?: [number, number];
  };
}

function formatPhotonDisplayName(p: NonNullable<PhotonFeature['properties']>): string {
  const parts = [
    p.name || [p.housenumber, p.street].filter(Boolean).join(' '),
    p.locality || p.district,
    p.city,
    p.county && p.county !== p.city ? p.county : '',
    p.state,
    p.postcode,
    p.country || 'India',
  ]
    .map((x) => (x || '').trim())
    .filter(Boolean);
  return Array.from(new Set(parts)).join(', ');
}

function parsePhotonFeatures(features: PhotonFeature[]): GeocodedPlaceSuggestion[] {
  const results: GeocodedPlaceSuggestion[] = [];
  const seen = new Set<string>();

  for (const feat of features) {
    const p = feat.properties;
    const coords = feat.geometry?.coordinates;
    if (!p || !coords || coords.length < 2) continue;

    // Restrict to India results
    const cc = (p.countrycode || '').toUpperCase();
    const country = (p.country || '').trim();
    if (cc && cc !== 'IN') continue;
    if (!cc && country && country.toLowerCase() !== 'india') continue;

    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const osmPrefix = p.osm_type ? `${p.osm_type.toUpperCase()}:` : 'OSM:';
    const placeId = p.osm_id ? `${osmPrefix}${p.osm_id}` : `COORD:${lat.toFixed(5)},${lng.toFixed(5)}`;
    const displayName = formatPhotonDisplayName(p);
    if (!displayName) continue;

    const dedupKey = `${placeId}::${displayName.toLowerCase()}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    results.push({
      id: dedupKey,
      name: (p.name || p.city || p.locality || displayName.split(',')[0]).trim(),
      displayName,
      placeId,
      lat,
      lng,
      city: p.city || p.locality || undefined,
      district: p.county || p.district || undefined,
      state: p.state || undefined,
      country: country || 'India',
      postcode: p.postcode || undefined,
      osmType: p.osm_type,
      osmKey: p.osm_key,
      osmValue: p.osm_value,
      provider: 'photon-osm',
      attribution: OSM_ATTRIBUTION,
    });
  }

  return results;
}

interface NominatimItem {
  place_id?: number;
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  display_name?: string;
  name?: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state_district?: string;
    state?: string;
    country?: string;
    postcode?: string;
  };
}

function parseNominatimItems(items: NominatimItem[]): GeocodedPlaceSuggestion[] {
  const results: GeocodedPlaceSuggestion[] = [];
  for (const item of items) {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !item.display_name) continue;
    const placeId = item.osm_id
      ? `${(item.osm_type || 'osm').charAt(0).toUpperCase()}:${item.osm_id}`
      : `NOM:${item.place_id || `${lat.toFixed(5)},${lng.toFixed(5)}`}`;
    const addr = item.address || {};
    results.push({
      id: `${placeId}::${item.display_name}`,
      name: item.name || item.display_name.split(',')[0].trim(),
      displayName: item.display_name,
      placeId,
      lat,
      lng,
      city: addr.city || addr.town || addr.village || undefined,
      district: addr.state_district || addr.county || undefined,
      state: addr.state || undefined,
      country: addr.country || 'India',
      postcode: addr.postcode || undefined,
      osmType: item.osm_type,
      provider: 'custom-nominatim',
      attribution: OSM_ATTRIBUTION,
    });
  }
  return results;
}

export async function searchIndiaPlaces(
  rawQuery: string,
  options?: { limit?: number; signal?: AbortSignal; biasQuery?: string }
): Promise<GeocoderSearchResult> {
  const query = rawQuery.trim();
  const provider = getActiveGeocoderProvider();
  if (provider === 'disabled') {
    return {
      suggestions: [],
      providerUsed: 'disabled',
      fromCache: false,
      error: 'External OSM autocomplete is disabled. Manual location entry remains active.',
    };
  }

  if (query.length < 3) {
    return { suggestions: [], providerUsed: provider, fromCache: false };
  }

  const limit = options?.limit ?? 6;
  const fullQuery =
    options?.biasQuery && !query.toLowerCase().includes(options.biasQuery.toLowerCase())
      ? `${query}, ${options.biasQuery}`
      : query;
  const cacheKey = `${provider}::${limit}::${fullQuery.toLowerCase()}`;

  loadSessionCache();
  const cached = memoryCache.get(cacheKey);
  if (cached) {
    return { suggestions: cached, providerUsed: provider, fromCache: true };
  }

  const now = Date.now();
  const elapsed = now - lastNetworkRequestAt;
  if (elapsed < MIN_REQUEST_INTERVAL_MS) {
    return {
      suggestions: [],
      providerUsed: provider,
      fromCache: false,
      rateLimited: true,
      error: 'Rate-limit safeguard active — pause briefly before querying again.',
    };
  }
  lastNetworkRequestAt = now;

  try {
    if (provider === 'custom-nominatim') {
      const base = getCustomNominatimUrl().replace(/\/$/, '');
      const url = `${base}/search?q=${encodeURIComponent(fullQuery)}&format=jsonv2&addressdetails=1&countrycodes=in&limit=${limit}`;
      const resp = await fetch(url, { signal: options?.signal });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = (await resp.json()) as NominatimItem[];
      const parsed = parseNominatimItems(Array.isArray(json) ? json : []);
      saveToCache(cacheKey, parsed);
      return { suggestions: parsed, providerUsed: provider, fromCache: false };
    }

    // Photon (default): search-as-you-type OpenStreetMap geocoder biased to India
    const base = getPhotonEndpoint();
    const url = new URL(base);
    url.searchParams.set('q', fullQuery);
    url.searchParams.set('limit', String(Math.min(limit * 2, 15)));
    url.searchParams.set('lang', 'en');
    url.searchParams.set('bbox', INDIA_BBOX_PHOTON);
    // Center bias towards central India
    url.searchParams.set('lat', '20.5937');
    url.searchParams.set('lon', '78.9629');

    const resp = await fetch(url.toString(), { signal: options?.signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = (await resp.json()) as { features?: PhotonFeature[] };
    const parsed = parsePhotonFeatures(Array.isArray(json?.features) ? json.features : []).slice(
      0,
      limit
    );
    saveToCache(cacheKey, parsed);
    return { suggestions: parsed, providerUsed: 'photon', fromCache: false };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { suggestions: [], providerUsed: provider, fromCache: false };
    }
    return {
      suggestions: [],
      providerUsed: provider,
      fromCache: false,
      error:
        'Could not reach OpenStreetMap geocoding service. You can still enter or select the location manually.',
    };
  }
}

export function suggestionToLocationMeta(
  s: GeocodedPlaceSuggestion,
  resolution: LocationGeoMeta['resolution']
): LocationGeoMeta {
  return {
    displayName: s.displayName,
    placeId: s.placeId,
    lat: s.lat,
    lng: s.lng,
    city: s.city,
    district: s.district,
    state: s.state,
    country: s.country,
    provider: s.provider,
    resolution,
    attribution: s.attribution,
    retrievedAt: new Date().toISOString().slice(0, 10),
  };
}
