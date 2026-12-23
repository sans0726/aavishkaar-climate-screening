
import { LocationGeoMeta } from '../utils/screeningLogic';

export type GeocoderProviderId =
  | 'photon'
  | 'custom-nominatim'
  | 'disabled';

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
const DEFAULT_NOMINATIM_URL =
  'https://nominatim.openstreetmap.org';

const INDIA_BBOX_PHOTON = '68.1,6.5,97.4,35.7';
const MIN_REQUEST_INTERVAL_MS = 1100;
const CACHE_STORAGE_KEY = 'aavishkaar_osm_geocoder_cache_v1';
const MAX_CACHE_ENTRIES = 120;
const OSM_ATTRIBUTION = '© OpenStreetMap contributors (ODbL)';

let lastNetworkRequestAt = 0;
let runtimeProviderOverride: GeocoderProviderId | null = null;

const memoryCache = new Map<
  string,
  GeocodedPlaceSuggestion[]
>();

function getEnv(key: string): string {
  try {
    const metaEnv = (
      import.meta as unknown as {
        env?: Record<string, string | undefined>;
      }
    ).env;

    return (metaEnv?.[key] || '').trim();
  } catch {
    return '';
  }
}

export function getActiveGeocoderProvider(): GeocoderProviderId {
  if (runtimeProviderOverride) return runtimeProviderOverride;

  const configured = getEnv('VITE_GEOCODER_PROVIDER').toLowerCase();

  if (configured === 'disabled' || configured === 'off') {
    return 'disabled';
  }

  if (configured === 'photon') {
    return 'photon';
  }

  return 'custom-nominatim';
}

export function setRuntimeGeocoderProvider(
  provider: GeocoderProviderId | null
): void {
  runtimeProviderOverride = provider;
}

export function getPhotonEndpoint(): string {
  return getEnv('VITE_PHOTON_ENDPOINT') || DEFAULT_PHOTON_URL;
}

export function getCustomNominatimUrl(): string {
  const configuredUrl = getEnv('VITE_NOMINATIM_ENDPOINT');

  return (configuredUrl || DEFAULT_NOMINATIM_URL).replace(/\/+$/, '');
}

function loadSessionCache(): void {
  if (
    memoryCache.size > 0 ||
    typeof sessionStorage === 'undefined'
  ) {
    return;
  }

  try {
    const raw = sessionStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;

    const parsed = JSON.parse(raw) as Record<
      string,
      GeocodedPlaceSuggestion[]
    >;

    for (const [key, value] of Object.entries(parsed)) {
      if (Array.isArray(value)) {
        memoryCache.set(key, value);
      }
    }
  } catch {
    // Ignore cache errors.
  }
}

function saveToCache(
  key: string,
  items: GeocodedPlaceSuggestion[]
): void {
  if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }

  memoryCache.set(key, items);

  if (typeof sessionStorage === 'undefined') return;

  try {
    const stored: Record<string, GeocodedPlaceSuggestion[]> = {};

    for (const [cacheKey, value] of memoryCache.entries()) {
      stored[cacheKey] = value;
    }

    sessionStorage.setItem(
      CACHE_STORAGE_KEY,
      JSON.stringify(stored)
    );
  } catch {
    // Ignore storage quota errors.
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

function formatPhotonDisplayName(
  p: NonNullable<PhotonFeature['properties']>
): string {
  const parts = [
    p.name || [p.housenumber, p.street].filter(Boolean).join(' '),
    p.locality || p.district,
    p.city,
    p.county && p.county !== p.city ? p.county : '',
    p.state,
    p.postcode,
    p.country || 'India',
  ]
    .map((value) => (value || '').trim())
    .filter(Boolean);

  return Array.from(new Set(parts)).join(', ');
}

function parsePhotonFeatures(
  features: PhotonFeature[]
): GeocodedPlaceSuggestion[] {
  const results: GeocodedPlaceSuggestion[] = [];
  const seen = new Set<string>();

  for (const feature of features) {
    const p = feature.properties;
    const coords = feature.geometry?.coordinates;

    if (!p || !coords || coords.length < 2) continue;

    const countryCode = (p.countrycode || '').toUpperCase();
    const country = (p.country || '').trim();

    if (countryCode && countryCode !== 'IN') continue;

    if (
      !countryCode &&
      country &&
      country.toLowerCase() !== 'india'
    ) {
      continue;
    }

    const lng = Number(coords[0]);
    const lat = Number(coords[1]);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const prefix = p.osm_type
      ? `${p.osm_type.toUpperCase()}:`
      : 'OSM:';

    const placeId = p.osm_id
      ? `${prefix}${p.osm_id}`
      : `COORD:${lat.toFixed(5)},${lng.toFixed(5)}`;

    const displayName = formatPhotonDisplayName(p);
    if (!displayName) continue;

    const dedupKey =
      `${placeId}::${displayName.toLowerCase()}`;

    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    results.push({
      id: dedupKey,
      name: (
        p.name ||
        p.city ||
        p.locality ||
        displayName.split(',')[0]
      ).trim(),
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

function parseNominatimItems(
  items: NominatimItem[]
): GeocodedPlaceSuggestion[] {
  const results: GeocodedPlaceSuggestion[] = [];

  for (const item of items) {
    const lat = Number(item.lat);
    const lng = Number(item.lon);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      !item.display_name
    ) {
      continue;
    }

    const placeId = item.osm_id
      ? `${(item.osm_type || 'osm').charAt(0).toUpperCase()}:${item.osm_id}`
      : `NOM:${item.place_id || `${lat.toFixed(5)},${lng.toFixed(5)}`}`;

    const address = item.address || {};

    results.push({
      id: `${placeId}::${item.display_name}`,
      name:
        item.name ||
        item.display_name.split(',')[0].trim(),
      displayName: item.display_name,
      placeId,
      lat,
      lng,
      city:
        address.city ||
        address.town ||
        address.village ||
        undefined,
      district:
        address.state_district ||
        address.county ||
        undefined,
      state: address.state || undefined,
      country: address.country || 'India',
      postcode: address.postcode || undefined,
      osmType: item.osm_type,
      provider: 'custom-nominatim',
      attribution: OSM_ATTRIBUTION,
    });
  }

  return results;
}

export async function searchIndiaPlaces(
  rawQuery: string,
  options?: {
    limit?: number;
    signal?: AbortSignal;
    biasQuery?: string;
  }
): Promise<GeocoderSearchResult> {
  const query = rawQuery.trim();
  const provider = getActiveGeocoderProvider();

  if (provider === 'disabled') {
    return {
      suggestions: [],
      providerUsed: 'disabled',
      fromCache: false,
      error: 'External geocoding is disabled. You can enter the location manually.',
    };
  }

  if (query.length < 3) {
    return {
      suggestions: [],
      providerUsed: provider,
      fromCache: false,
    };
  }

  const limit = Math.min(options?.limit ?? 1, 1);

  const fullQuery =
    options?.biasQuery &&
    !query.toLowerCase().includes(
      options.biasQuery.toLowerCase()
    )
      ? `${query}, ${options.biasQuery}`
      : query;

  const cacheKey =
    `${provider}::${limit}::${fullQuery.toLowerCase()}`;

  loadSessionCache();

  const cached = memoryCache.get(cacheKey);

  if (cached) {
    return {
      suggestions: cached,
      providerUsed: provider,
      fromCache: true,
    };
  }

  const now = Date.now();
  const elapsed = now - lastNetworkRequestAt;

  if (elapsed < MIN_REQUEST_INTERVAL_MS) {
    return {
      suggestions: [],
      providerUsed: provider,
      fromCache: false,
      rateLimited: true,
      error: 'Please wait briefly before searching again.',
    };
  }

  lastNetworkRequestAt = now;

  try {
    if (provider === 'custom-nominatim') {
      const base = getCustomNominatimUrl();
      const url = new URL(`${base}/search`);

      url.searchParams.set('q', fullQuery);
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('countrycodes', 'in');
      url.searchParams.set('limit', String(limit));
      url.searchParams.set('accept-language', 'en');

      const response = await fetch(url.toString(), {
        signal: options?.signal,
        referrerPolicy: 'origin',
      });

      if (!response.ok) {
        throw new Error(`Nominatim HTTP ${response.status}`);
      }

      const json = (await response.json()) as NominatimItem[];

      const parsed = parseNominatimItems(
        Array.isArray(json) ? json : []
      );

      saveToCache(cacheKey, parsed);

      return {
        suggestions: parsed,
        providerUsed: provider,
        fromCache: false,
      };
    }

    // Photon is available only when explicitly configured.
    const url = new URL(getPhotonEndpoint());

    url.searchParams.set('q', fullQuery);
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('lang', 'en');
    url.searchParams.set('bbox', INDIA_BBOX_PHOTON);
    url.searchParams.set('lat', '20.5937');
    url.searchParams.set('lon', '78.9629');

    const response = await fetch(url.toString(), {
      signal: options?.signal,
    });

    if (!response.ok) {
      throw new Error(`Photon HTTP ${response.status}`);
    }

    const json = (await response.json()) as {
      features?: PhotonFeature[];
    };

    const parsed = parsePhotonFeatures(
      Array.isArray(json?.features)
        ? json.features
        : []
    ).slice(0, limit);

    saveToCache(cacheKey, parsed);

    return {
      suggestions: parsed,
      providerUsed: 'photon',
      fromCache: false,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === 'AbortError'
    ) {
      return {
        suggestions: [],
        providerUsed: provider,
        fromCache: false,
      };
    }

    return {
      suggestions: [],
      providerUsed: provider,
      fromCache: false,
      error:
        'Could not reach the OpenStreetMap geocoding service. You can still enter or select the location manually.',
    };
  }
}

export function suggestionToLocationMeta(
  suggestion: GeocodedPlaceSuggestion,
  resolution: LocationGeoMeta['resolution']
): LocationGeoMeta {
  return {
    displayName: suggestion.displayName,
    placeId: suggestion.placeId,
    lat: suggestion.lat,
    lng: suggestion.lng,
    city: suggestion.city,
    district: suggestion.district,
    state: suggestion.state,
    country: suggestion.country,
    provider: suggestion.provider,
    resolution,
    attribution: suggestion.attribution,
    retrievedAt: new Date().toISOString().slice(0, 10),
  };
}
