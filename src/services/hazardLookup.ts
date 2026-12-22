import { supabase } from '../lib/supabase';
import { HazardKey, LocationGeoMeta } from '../utils/screeningLogic';
import {
  THINKHAZARD_CATEGORY_DEFS,
  ThinkHazardCategoryItem,
  ThinkHazardMatchType,
  mapThinkHazardMnemonic,
  matchIndiaThinkHazard,
} from '../utils/thinkhazardMatcher';

export type HazardRating = 'H' | 'M' | 'L' | 'VL' | '—';

export type { ThinkHazardCategoryItem, ThinkHazardMatchType };

export interface HazardIndicatorsResult {
  riverFlood: HazardRating;
  urbanFlood: HazardRating;
  coastalFlood: HazardRating;
  cyclone: HazardRating;
  waterScarcity: HazardRating;
  extremeHeat: HazardRating;
}

export interface IndependentHazardItem {
  key: keyof HazardIndicatorsResult;
  label: string;
  tool1Key: HazardKey;
  status: 'available' | 'unavailable';
  rating: HazardRating;
  source: string;
  geographicResolution: string;
  referencePeriod: string;
  lastUpdated: string;
  license: string;
  isBroaderGeography: boolean;
}

export interface CheckedSourceRecord {
  id: 'thinkhazard' | 'aqueduct' | 'cckp' | 'postgis';
  name: string;
  status: 'available' | 'partial' | 'unavailable' | 'not-checked';
  resolution: string;
  referencePeriod: string;
  lastUpdated: string;
  license: string;
  attribution: string;
  detail: string;
  url?: string;
}

export interface SupplementaryCckpContext {
  status: 'available' | 'unavailable';
  country?: string;
  resolution?: string;
  baselineMeanTempC?: number | null;
  projected2040MaxTempC?: number | null;
  baselineAnnualPrecipMm?: number | null;
  projected2040AnnualPrecipMm?: number | null;
  referencePeriod?: string;
  license?: string;
  attribution?: string;
  message?: string;
}

export interface AqueductBasinResult {
  status: 'available' | 'unavailable' | 'no-data' | 'error' | 'no-location';
  string_id?: string;
  aq30_id?: number;
  pfaf_id?: number;
  gid_1?: string;
  aqid?: number;
  name_0?: string;
  name_1?: string;
  area_km2?: number;
  coordinateSource?: 'site' | 'provided';
  queryLat?: number;
  queryLng?: number;
  errorDetail?: string;
  // Updated 4.0 indicators
  bws_raw?: number | null;
  bws_score?: number | null;
  bws_cat?: number | null;
  bws_label?: string | null;
  bwd_raw?: number | null;
  bwd_score?: number | null;
  bwd_cat?: number | null;
  bwd_label?: string | null;
  iav_raw?: number | null;
  iav_score?: number | null;
  iav_cat?: number | null;
  iav_label?: string | null;
  sev_raw?: number | null;
  sev_score?: number | null;
  sev_cat?: number | null;
  sev_label?: string | null;
  // Aqueduct 3.0 carried indicators
  gtd_raw?: number | null;
  gtd_score?: number | null;
  gtd_cat?: number | null;
  gtd_label?: string | null;
  rfr_raw?: number | null;
  rfr_score?: number | null;
  rfr_cat?: number | null;
  rfr_label?: string | null;
  cfr_raw?: number | null;
  cfr_score?: number | null;
  cfr_cat?: number | null;
  cfr_label?: string | null;
  drr_raw?: number | null;
  drr_score?: number | null;
  drr_cat?: number | null;
  drr_label?: string | null;
  resolution?: string;
  reference_period?: string;
  last_updated?: string;
  message?: string;
  url: string;
  license: string;
  attribution: string;
}

export interface HazardLookupResponse {
  queryLocation: string;
  coordinates: { lat: number; lng: number; placeId: string; resolution: string } | null;
  backendMode: 'supabase-edge-postgis' | 'supabase-postgis-rpc' | 'local-hybrid-fallback';
  matchedDistrict: string | null;
  thinkHazardMatchType?: ThinkHazardMatchType;
  thinkHazardDivisionCode?: number | null;
  isBroaderGeography: boolean;
  geographicResolution: string;
  reportUrl: string | null;
  thinkHazardStatus: 'live' | 'reference' | 'unavailable' | 'no-location';
  thinkHazardMessage: string;
  thinkHazardLastUpdated: string;
  thinkHazardAll11: ThinkHazardCategoryItem[];
  aqueductStatus: 'available' | 'unavailable' | 'no-data' | 'error' | 'no-location';
  aqueductMessage: string;
  aqueductUrl: string;
  aqueduct: AqueductBasinResult;
  cckpContext: SupplementaryCckpContext | null;
  indicators: HazardIndicatorsResult | null;
  hazardItems: IndependentHazardItem[];
  checkedSources: CheckedSourceRecord[];
  recommendedKeys: HazardKey[];
}

const AQUEDUCT_ATLAS_URL = 'https://aqueduct.wri.org/water-risk-atlas';
const AQUEDUCT_ATTRIBUTION =
  'World Resources Institute (WRI) Aqueduct 4.0 (CC BY 4.0); Kuzma et al. (2023)';
const AQUEDUCT_RESOLUTION = 'Basin-level estimate (HydroBASINS Level 6 / GADM / WHYMAP)';
const CCKP_CACHE_KEY = 'aavishkaar_wb_cckp_ind_v1';

const AQUEDUCT_NO_SITE_COORDS_MSG =
  'Select a Specific Plant / Site Location with coordinates in Basic Information to run the WRI Aqueduct 4.0 basin lookup (city-centre coordinates are intentionally not substituted).';

const AQUEDUCT_UNAVAILABLE_MSG =
  'WRI Aqueduct 4.0 basin lookup unavailable. Do not assume low water risk — verify Baseline Water Stress manually in the Atlas.';

/**
 * Sanitizes WRI Aqueduct numeric values so sentinel placeholders (e.g. -9999)
 * are never treated or displayed as real risk scores.
 */
export function sanitizeAqueductNumber(val?: number | null): number | null {
  if (val == null || typeof val !== 'number' || !Number.isFinite(val)) return null;
  if (val <= -999) return null;
  return val;
}

export function sanitizeAqueductCat(val?: number | null): number | null {
  if (val == null || typeof val !== 'number' || !Number.isFinite(val)) return null;
  if (val <= -999) return null;
  return val;
}

export function sanitizeAqueductLabel(val?: string | null): string | null {
  const clean = (val || '').trim();
  if (!clean) return null;
  if (clean.toLowerCase() === 'no data') return null;
  return clean;
}

interface AqueductPointRpcRow {
  aqid?: number | null;
  country?: string | null;
  state?: string | null;
  area_km2?: number | null;
  bws_raw?: number | null;
  bws_score?: number | null;
  bws_cat?: number | null;
  bws_label?: string | null;
  bwd_raw?: number | null;
  bwd_score?: number | null;
  bwd_cat?: number | null;
  bwd_label?: string | null;
  iav_raw?: number | null;
  iav_score?: number | null;
  iav_cat?: number | null;
  iav_label?: string | null;
  sev_raw?: number | null;
  sev_score?: number | null;
  sev_cat?: number | null;
  sev_label?: string | null;
  gtd_raw?: number | null;
  gtd_score?: number | null;
  gtd_cat?: number | null;
  gtd_label?: string | null;
  rfr_raw?: number | null;
  rfr_score?: number | null;
  rfr_cat?: number | null;
  rfr_label?: string | null;
  cfr_raw?: number | null;
  cfr_score?: number | null;
  cfr_cat?: number | null;
  cfr_label?: string | null;
  drr_raw?: number | null;
  drr_score?: number | null;
  drr_cat?: number | null;
  drr_label?: string | null;
  reference_period?: string | null;
  last_updated?: string | null;
}

export async function lookupAqueductBasinByPoint(
  lng: number,
  lat: number,
  coordinateSource: 'site' | 'provided' = 'site'
): Promise<AqueductBasinResult> {
  if (!Number.isFinite(lng) || !Number.isFinite(lat) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return {
      status: 'error',
      queryLat: lat,
      queryLng: lng,
      coordinateSource,
      message: 'Invalid site coordinates provided for WRI Aqueduct lookup.',
      url: AQUEDUCT_ATLAS_URL,
      license: 'CC BY 4.0',
      attribution: AQUEDUCT_ATTRIBUTION,
    };
  }

  try {
    const { data, error } = await supabase.rpc('get_aqueduct_basin_by_point', {
      p_longitude: lng,
      p_latitude: lat,
    });

    if (error) {
      return {
        status: 'error',
        queryLat: lat,
        queryLng: lng,
        coordinateSource,
        errorDetail: error.message,
        message: `WRI Aqueduct lookup failed: ${error.message}`,
        url: AQUEDUCT_ATLAS_URL,
        license: 'CC BY 4.0',
        attribution: AQUEDUCT_ATTRIBUTION,
      };
    }

    const row: AqueductPointRpcRow | null = Array.isArray(data)
      ? (data[0] as AqueductPointRpcRow | undefined) || null
      : (data as AqueductPointRpcRow | null);

    if (!row || (row.aqid == null && !row.country && !row.state)) {
      return {
        status: 'no-data',
        queryLat: lat,
        queryLng: lng,
        coordinateSource,
        message: `No matching WRI Aqueduct basin polygon found for coordinates (${lat.toFixed(4)}, ${lng.toFixed(4)}). Note: if you are not signed in to local Supabase, sign in so authenticated RLS access is active.`,
        url: AQUEDUCT_ATLAS_URL,
        license: 'CC BY 4.0',
        attribution: AQUEDUCT_ATTRIBUTION,
      };
    }

    return {
      status: 'available',
      aqid: row.aqid ?? undefined,
      name_0: row.country ?? undefined,
      name_1: row.state ?? undefined,
      area_km2: sanitizeAqueductNumber(row.area_km2) ?? undefined,
      coordinateSource,
      queryLat: lat,
      queryLng: lng,
      bws_raw: sanitizeAqueductNumber(row.bws_raw),
      bws_score: sanitizeAqueductNumber(row.bws_score),
      bws_cat: sanitizeAqueductCat(row.bws_cat),
      bws_label: sanitizeAqueductLabel(row.bws_label),
      bwd_raw: sanitizeAqueductNumber(row.bwd_raw),
      bwd_score: sanitizeAqueductNumber(row.bwd_score),
      bwd_cat: sanitizeAqueductCat(row.bwd_cat),
      bwd_label: sanitizeAqueductLabel(row.bwd_label),
      iav_raw: sanitizeAqueductNumber(row.iav_raw),
      iav_score: sanitizeAqueductNumber(row.iav_score),
      iav_cat: sanitizeAqueductCat(row.iav_cat),
      iav_label: sanitizeAqueductLabel(row.iav_label),
      sev_raw: sanitizeAqueductNumber(row.sev_raw),
      sev_score: sanitizeAqueductNumber(row.sev_score),
      sev_cat: sanitizeAqueductCat(row.sev_cat),
      sev_label: sanitizeAqueductLabel(row.sev_label),
      gtd_raw: sanitizeAqueductNumber(row.gtd_raw),
      gtd_score: sanitizeAqueductNumber(row.gtd_score),
      gtd_cat: sanitizeAqueductCat(row.gtd_cat),
      gtd_label: sanitizeAqueductLabel(row.gtd_label),
      rfr_raw: sanitizeAqueductNumber(row.rfr_raw),
      rfr_score: sanitizeAqueductNumber(row.rfr_score),
      rfr_cat: sanitizeAqueductCat(row.rfr_cat),
      rfr_label: sanitizeAqueductLabel(row.rfr_label),
      cfr_raw: sanitizeAqueductNumber(row.cfr_raw),
      cfr_score: sanitizeAqueductNumber(row.cfr_score),
      cfr_cat: sanitizeAqueductCat(row.cfr_cat),
      cfr_label: sanitizeAqueductLabel(row.cfr_label),
      drr_raw: sanitizeAqueductNumber(row.drr_raw),
      drr_score: sanitizeAqueductNumber(row.drr_score),
      drr_cat: sanitizeAqueductCat(row.drr_cat),
      drr_label: sanitizeAqueductLabel(row.drr_label),
      resolution: AQUEDUCT_RESOLUTION,
      reference_period: row.reference_period || 'Baseline annual (Aqueduct 4.0; Y2023M07D05)',
      last_updated: row.last_updated || '2023-08-07',
      url: AQUEDUCT_ATLAS_URL,
      license: 'CC BY 4.0',
      attribution: AQUEDUCT_ATTRIBUTION,
    };
  } catch (err) {
    return {
      status: 'error',
      queryLat: lat,
      queryLng: lng,
      coordinateSource,
      errorDetail: err instanceof Error ? err.message : 'Unexpected RPC error',
      message: `WRI Aqueduct lookup failed: ${err instanceof Error ? err.message : 'Unexpected error'}.`,
      url: AQUEDUCT_ATLAS_URL,
      license: 'CC BY 4.0',
      attribution: AQUEDUCT_ATTRIBUTION,
    };
  }
}

const VALID_THINKHAZARD_RATINGS = new Set<HazardRating>(['H', 'M', 'L', 'VL']);

function isValidThinkHazardRating(r?: HazardRating | null): boolean {
  return Boolean(r && VALID_THINKHAZARD_RATINGS.has(r));
}

export function getRecommendedHazardKeys(
  ind: HazardIndicatorsResult | null,
  aqueduct?: AqueductBasinResult | null
): HazardKey[] {
  const keys = new Set<HazardKey>();
  if (ind) {
    if (
      isValidThinkHazardRating(ind.riverFlood) ||
      isValidThinkHazardRating(ind.urbanFlood) ||
      isValidThinkHazardRating(ind.coastalFlood)
    ) {
      keys.add('hFlood');
    }
    if (isValidThinkHazardRating(ind.waterScarcity)) keys.add('hDrought');
    if (isValidThinkHazardRating(ind.extremeHeat)) keys.add('hHeat');
    if (isValidThinkHazardRating(ind.cyclone)) keys.add('hCyclone');
    if (isValidThinkHazardRating(ind.coastalFlood)) keys.add('hSLR');
  }
  if (aqueduct?.status === 'available') {
    const isElevated = (lbl?: string | null) => {
      const s = (lbl || '').toLowerCase();
      if (!s || s.includes('no data') || s.includes('no risk') || s.includes('insignificant')) {
        return false;
      }
      return s.includes('high') && !s.includes('low - medium');
    };
    if (isElevated(aqueduct.bws_label) || isElevated(aqueduct.drr_label)) keys.add('hDrought');
    if (isElevated(aqueduct.rfr_label)) keys.add('hFlood');
    if (isElevated(aqueduct.cfr_label)) keys.add('hSLR');
  }
  return Array.from(keys);
}

function buildIndependentHazardItems(
  indicators: HazardIndicatorsResult | null,
  sourceLabel: string,
  resolutionLabel: string,
  refPeriod: string,
  lastUpdated: string,
  isBroader: boolean
): IndependentHazardItem[] {
  const defs: Array<{
    key: keyof HazardIndicatorsResult;
    label: string;
    tool1Key: HazardKey;
  }> = [
    { key: 'riverFlood', label: 'River flood', tool1Key: 'hFlood' },
    { key: 'urbanFlood', label: 'Urban flood', tool1Key: 'hFlood' },
    { key: 'coastalFlood', label: 'Coastal flood', tool1Key: 'hSLR' },
    { key: 'cyclone', label: 'Cyclone', tool1Key: 'hCyclone' },
    { key: 'waterScarcity', label: 'Water scarcity', tool1Key: 'hDrought' },
    { key: 'extremeHeat', label: 'Extreme heat', tool1Key: 'hHeat' },
  ];

  return defs.map((d) => {
    const rating: HazardRating = indicators ? indicators[d.key] : '—';
    const available = rating !== '—';
    return {
      key: d.key,
      label: d.label,
      tool1Key: d.tool1Key,
      status: available ? 'available' : 'unavailable',
      rating,
      source: available ? sourceLabel : 'Data unavailable',
      geographicResolution: available ? resolutionLabel : 'Unavailable',
      referencePeriod: available ? refPeriod : '—',
      lastUpdated: available ? lastUpdated : '—',
      license: 'CC BY (ThinkHazard! classified levels)',
      isBroaderGeography: available && isBroader,
    };
  });
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 3500): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.json();
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchIndiaCckpContext(): Promise<SupplementaryCckpContext> {
  if (typeof sessionStorage !== 'undefined') {
    try {
      const cached = sessionStorage.getItem(CCKP_CACHE_KEY);
      if (cached) {
        return JSON.parse(cached) as SupplementaryCckpContext;
      }
    } catch {
      // ignore storage errors
    }
  }

  try {
    const [tasHist, tasProj, prHist, prProj] = await Promise.all([
      fetchJsonWithTimeout(
        'https://cckpapi.worldbank.org/api/v1/cru-x0.5_climatology_tas_climatology_annual_1991-2020_mean_historical_cru_ts4.09_mean/IND?_format=json',
        3500
      ),
      fetchJsonWithTimeout(
        'https://cckpapi.worldbank.org/api/v1/cmip6-x0.25_climatology_tasmax_climatology_annual_2040-2059_median_ssp245_ensemble_all_mean/IND?_format=json',
        3500
      ),
      fetchJsonWithTimeout(
        'https://cckpapi.worldbank.org/api/v1/cru-x0.5_climatology_pr_climatology_annual_1991-2020_mean_historical_cru_ts4.09_mean/IND?_format=json',
        3500
      ),
      fetchJsonWithTimeout(
        'https://cckpapi.worldbank.org/api/v1/cmip6-x0.25_climatology_pr_climatology_annual_2040-2059_median_ssp245_ensemble_all_mean/IND?_format=json',
        3500
      ),
    ]);

    const extractVal = (p: unknown): number | null => {
      const d = (p as { data?: { IND?: Record<string, number> } })?.data?.IND;
      if (!d) return null;
      const first = Object.values(d)[0];
      return typeof first === 'number' ? first : null;
    };

    const ctx: SupplementaryCckpContext = {
      status: 'available',
      country: 'India',
      resolution: 'Country-level (0.25°–0.5° grid aggregate)',
      baselineMeanTempC: extractVal(tasHist),
      projected2040MaxTempC: extractVal(tasProj),
      baselineAnnualPrecipMm: extractVal(prHist),
      projected2040AnnualPrecipMm: extractVal(prProj),
      referencePeriod: '1991–2020 (CRU TS 4.09) & 2040–2059 SSP2-4.5 (CMIP6)',
      license: 'CC BY 4.0 + World Bank Dataset Terms of Use',
      attribution: 'World Bank Climate Change Knowledge Portal (CCKP) API v1',
    };

    if (typeof sessionStorage !== 'undefined' && ctx.baselineMeanTempC !== null) {
      try {
        sessionStorage.setItem(CCKP_CACHE_KEY, JSON.stringify(ctx));
      } catch {
        // ignore quota errors
      }
    }
    return ctx;
  } catch {
    return {
      status: 'unavailable',
      message: 'World Bank CCKP API v1 could not be reached.',
    };
  }
}

export function parsePrimaryComponents(
  primaryGeography: string,
  primaryMeta?: LocationGeoMeta | null,
  siteMeta?: LocationGeoMeta | null
) {
  const parts = primaryGeography
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  let city = primaryMeta?.city || siteMeta?.city || '';
  let district = primaryMeta?.district || siteMeta?.district || '';
  let state = primaryMeta?.state || siteMeta?.state || '';

  if (!district) {
    const distPart = parts.find((p) => /\bDistrict$/i.test(p));
    if (distPart) district = distPart.replace(/\s+District$/i, '').trim();
    else if (parts.length >= 3) {
      // e.g. "Baramati, Pune, Maharashtra" -> [0]=city, [1]=district, [2]=state
      district = parts[1];
    }
  }
  if (!state && parts.length >= 2) {
    const last = parts[parts.length - 1];
    state = last.toLowerCase() === 'india' && parts.length >= 3 ? parts[parts.length - 2] : last;
  }
  if (!city && parts.length >= 1 && !/\bDistrict$/i.test(parts[0]) && parts.length >= 2) {
    city = parts[0];
  }

  return { city, district, state };
}

interface EdgeLookupPayload {
  backend?: string;
  matchedLevel?: string;
  thinkHazardMatchType?: ThinkHazardMatchType;
  thinkHazardDivisionCode?: number | null;
  isBroaderGeography?: boolean;
  geographicResolution?: string;
  matchedDistrict?: string | null;
  reportUrl?: string | null;
  thinkHazardStatus?: 'live' | 'postgis_reference' | 'unavailable';
  thinkHazardLastUpdated?: string;
  thinkHazardAll11?: ThinkHazardCategoryItem[];
  indicators?: HazardIndicatorsResult | null;
  aqueduct?: Partial<AqueductBasinResult> & { status?: 'available' | 'unavailable' };
  cckpContext?: SupplementaryCckpContext | null;
}

interface PostgisRpcPayload {
  matched_level?: string;
  match_type?: ThinkHazardMatchType;
  district?: { name?: string; lgd_code?: string; state_name?: string } | null;
  thinkhazard_division?: {
    code?: number;
    name?: string;
    gaul_state_name?: string;
    report_url?: string;
    last_retrieved?: string;
  } | null;
  thinkhazard_indicators?: Array<{
    category_code?: string;
    category_name?: string;
    tool1_field?: string | null;
    is_climate_hazard?: boolean;
    raw_level?: string;
    normalized_level?: string;
    reference_period?: string;
    last_updated?: string;
  }>;
  aqueduct?: Partial<AqueductBasinResult> | null;
}

function isSupabaseConfigured(): boolean {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    if (env?.VITE_ENABLE_EDGE_HAZARD_API === 'false') return false;
    return Boolean(env?.VITE_SUPABASE_URL && env?.VITE_SUPABASE_PUBLISHABLE_KEY);
  } catch {
    return false;
  }
}

function buildAqueductResult(
  raw?: (Partial<AqueductBasinResult> & { status?: string }) | null,
  hasCoords = true
): AqueductBasinResult {
  if (raw && (raw.status === 'available' || raw.string_id || raw.pfaf_id)) {
    return {
      status: 'available',
      ...raw,
      resolution: raw.resolution || AQUEDUCT_RESOLUTION,
      reference_period: raw.reference_period || 'Baseline annual (Aqueduct 4.0; Y2023M07D05)',
      last_updated: raw.last_updated || '2023-08-07',
      url: AQUEDUCT_ATLAS_URL,
      license: 'CC BY 4.0',
      attribution: AQUEDUCT_ATTRIBUTION,
    };
  }
  return {
    status: 'unavailable',
    message:
      raw?.message ||
      (!hasCoords
        ? 'Valid site coordinates (lat/lng) are needed for PostGIS HydroBASINS Level 6 spatial matching.'
        : AQUEDUCT_UNAVAILABLE_MSG),
    url: AQUEDUCT_ATLAS_URL,
    license: 'CC BY 4.0',
    attribution: AQUEDUCT_ATTRIBUTION,
  };
}

export async function lookupPhysicalHazards(
  primaryGeography: string,
  siteLocation?: string,
  primaryMeta?: LocationGeoMeta | null,
  siteMeta?: LocationGeoMeta | null
): Promise<HazardLookupResponse> {
  const primary = primaryGeography.trim();
  const site = (siteLocation || '').trim();
  const queryLocation = [primary, site].filter(Boolean).join(' · ');

  // Strictly use actual selected plant/site latitude & longitude for WRI Aqueduct RPC.
  // Never substitute arbitrary city-centre coordinates or hardcoded coordinates.
  const siteCoords =
    siteMeta?.lat != null && siteMeta?.lng != null
      ? {
          lat: siteMeta.lat,
          lng: siteMeta.lng,
          placeId: siteMeta.placeId,
          resolution: siteMeta.resolution,
        }
      : null;

  const activeMeta =
    siteMeta?.lat != null && siteMeta?.lng != null
      ? siteMeta
      : primaryMeta?.lat != null && primaryMeta?.lng != null
      ? primaryMeta
      : null;

  const coordinates =
    activeMeta && activeMeta.lat != null && activeMeta.lng != null
      ? {
          lat: activeMeta.lat,
          lng: activeMeta.lng,
          placeId: activeMeta.placeId,
          resolution: activeMeta.resolution,
        }
      : null;

  const defaultAqueduct = buildAqueductResult(null, Boolean(siteCoords));

  if (!queryLocation) {
    return {
      queryLocation: '',
      coordinates: null,
      backendMode: 'local-hybrid-fallback',
      matchedDistrict: null,
      isBroaderGeography: false,
      geographicResolution: 'Unavailable',
      reportUrl: null,
      thinkHazardStatus: 'no-location',
      thinkHazardMessage:
        'Enter Primary Geography (and optionally Plant / Site Location) in Basic Information to look up physical climate hazards.',
      thinkHazardLastUpdated: '—',
      thinkHazardAll11: [],
      aqueductStatus: 'no-location',
      aqueductMessage: 'Location required before checking WRI Aqueduct water stress.',
      aqueductUrl: AQUEDUCT_ATLAS_URL,
      aqueduct: { ...defaultAqueduct, status: 'no-location' },
      cckpContext: null,
      indicators: null,
      hazardItems: [],
      checkedSources: [],
      recommendedKeys: [],
    };
  }

  const parsed = parsePrimaryComponents(primary, primaryMeta, siteMeta);

  // 1. Direct WRI Aqueduct 4.0 PostGIS RPC using ACTUAL selected plant/site coordinates
  let directAqueduct: AqueductBasinResult = !siteCoords
    ? {
        status: 'no-location',
        message: AQUEDUCT_NO_SITE_COORDS_MSG,
        url: AQUEDUCT_ATLAS_URL,
        license: 'CC BY 4.0',
        attribution: AQUEDUCT_ATTRIBUTION,
      }
    : defaultAqueduct;

  if (siteCoords && isSupabaseConfigured()) {
    directAqueduct = await lookupAqueductBasinByPoint(siteCoords.lng, siteCoords.lat, 'site');
  } else if (siteCoords && !isSupabaseConfigured()) {
    directAqueduct = {
      status: 'unavailable',
      queryLat: siteCoords.lat,
      queryLng: siteCoords.lng,
      coordinateSource: 'site',
      message: 'Supabase local/cloud environment is not configured.',
      url: AQUEDUCT_ATLAS_URL,
      license: 'CC BY 4.0',
      attribution: AQUEDUCT_ATTRIBUTION,
    };
  }

  // 2. Verified All-India ThinkHazard! Extract (573 ADM2 divisions, 757/790 LGD districts, all 11 hazards)
  //    + Open-CORS World Bank CCKP v1 context, combined with real PostGIS WRI Aqueduct result above.
  const thMatch = matchIndiaThinkHazard(
    primary,
    parsed.city,
    parsed.district,
    parsed.state
  );
  const cckp =
    typeof window !== 'undefined' && typeof fetch === 'function'
      ? await fetchIndiaCckpContext()
      : null;

  const aqStatus = directAqueduct.status;
  const aqMessage =
    directAqueduct.status === 'available'
      ? `Basin-level estimate (aqid ${directAqueduct.aqid ?? '—'}, ${
          directAqueduct.name_1 || directAqueduct.name_0 || 'India'
        }${
          directAqueduct.area_km2 != null ? `, ${Math.round(directAqueduct.area_km2).toLocaleString()} km²` : ''
        }) · Baseline Water Stress: ${directAqueduct.bws_label || 'Data unavailable'}.`
      : directAqueduct.message || AQUEDUCT_UNAVAILABLE_MSG;

  const buildAqueductAuditDetail = (): string => {
    if (directAqueduct.status === 'available') {
      return `Basin aqid ${directAqueduct.aqid ?? '—'} matched for site (${directAqueduct.queryLat?.toFixed(4)}, ${directAqueduct.queryLng?.toFixed(4)}): BWS = ${directAqueduct.bws_label || 'Data unavailable'}.`;
    }
    return aqMessage;
  };

  const backendMode: HazardLookupResponse['backendMode'] =
    directAqueduct.status === 'available' ? 'supabase-postgis-rpc' : 'local-hybrid-fallback';

  if (thMatch.matched && thMatch.indicators) {
    const isBroader = Boolean(
      site ||
        parsed.city ||
        thMatch.cityResolvedViaDistrict ||
        thMatch.matchType === 'parent_district' ||
        !primary.toLowerCase().includes('district')
    );

    const distLabel = [
      thMatch.lgdDistrictName && thMatch.lgdDistrictName !== thMatch.divisionName
        ? `${thMatch.lgdDistrictName} (via parent ${thMatch.divisionName})`
        : thMatch.divisionName,
      thMatch.lgdStateName,
      'India',
    ]
      .filter(Boolean)
      .join(', ');

    const hazardItems = buildIndependentHazardItems(
      thMatch.indicators,
      'ThinkHazard! (GFDRR) India ADM2 Dataset',
      'District (ADM2)',
      'ThinkHazard! v2020 screening baseline',
      thMatch.retrievedDate,
      isBroader
    );

    const checkedSources: CheckedSourceRecord[] = [
      {
        id: 'postgis',
        name: 'Supabase PostGIS (get_aqueduct_basin_by_point)',
        status:
          directAqueduct.status === 'available'
            ? 'available'
            : directAqueduct.status === 'no-location'
            ? 'not-checked'
            : 'unavailable',
        resolution: 'HydroBASINS Level 6 (EPSG:4326)',
        referencePeriod: directAqueduct.reference_period || 'Baseline annual (Y2023M07D05)',
        lastUpdated: directAqueduct.last_updated || '2023-08-07',
        license: 'Supabase Local / CC BY 4.0',
        attribution: 'PostGIS ST_Intersects on public.aqueduct_basins',
        detail: buildAqueductAuditDetail(),
      },
      {
        id: 'thinkhazard',
        name: 'ThinkHazard! (GFDRR)',
        status: 'available',
        resolution: 'District (ADM2)',
        referencePeriod: 'ThinkHazard! v2020 screening baseline',
        lastUpdated: thMatch.retrievedDate,
        license: 'CC BY (classified levels)',
        attribution: 'ThinkHazard! (GFDRR)',
        detail: `Matched ${distLabel} (${thMatch.matchType}; all 11 categories verified from GFDRR).`,
        url: thMatch.reportUrl || 'https://thinkhazard.org',
      },
      {
        id: 'aqueduct',
        name: 'WRI Aqueduct 4.0',
        status: directAqueduct.status === 'available' ? 'available' : 'unavailable',
        resolution: AQUEDUCT_RESOLUTION,
        referencePeriod: directAqueduct.reference_period || 'Baseline annual (Y2023M07D05)',
        lastUpdated: directAqueduct.last_updated || '2023-08-07',
        license: 'CC BY 4.0',
        attribution: AQUEDUCT_ATTRIBUTION,
        detail: buildAqueductAuditDetail(),
        url: AQUEDUCT_ATLAS_URL,
      },
      {
        id: 'cckp',
        name: 'World Bank CCKP API v1',
        status: cckp?.status === 'available' ? 'available' : 'unavailable',
        resolution: cckp?.resolution || 'Country-level (0.25°–0.5°)',
        referencePeriod: cckp?.referencePeriod || '1991–2020 & 2040–2059',
        lastUpdated: '2025-01-01',
        license: 'CC BY 4.0',
        attribution: 'World Bank CCKP',
        detail:
          cckp?.status === 'available'
            ? 'India baseline & SSP2-4.5 macro trend context retrieved.'
            : 'World Bank CCKP API unavailable.',
        url: 'https://climateknowledgeportal.worldbank.org',
      },
    ];

    const cityNote = thMatch.cityResolvedViaDistrict
      ? ` City/town resolved to ${thMatch.cityResolvedViaDistrict} District.`
      : '';
    const parentNote =
      thMatch.matchType === 'parent_district'
        ? ` Split/post-2015 LGD district mapped to parent GAUL ADM2 division "${thMatch.divisionName}".`
        : '';

    return {
      queryLocation,
      coordinates: siteCoords || coordinates,
      backendMode,
      matchedDistrict: distLabel,
      thinkHazardMatchType: thMatch.matchType,
      thinkHazardDivisionCode: thMatch.divisionCode,
      isBroaderGeography: isBroader,
      geographicResolution: 'District (ADM2)',
      reportUrl: thMatch.reportUrl || 'https://thinkhazard.org',
      thinkHazardStatus: 'reference',
      thinkHazardLastUpdated: thMatch.retrievedDate,
      thinkHazardMessage: `Matched verified GFDRR ThinkHazard! India ADM2 dataset for ${distLabel}.${cityNote}${parentNote}${
        isBroader ? ' District-level (ADM2) screening — verify site-level conditions separately.' : ''
      }`,
      thinkHazardAll11: thMatch.all11,
      aqueductStatus: aqStatus,
      aqueductMessage: aqMessage,
      aqueductUrl: AQUEDUCT_ATLAS_URL,
      aqueduct: directAqueduct,
      cckpContext: cckp,
      indicators: thMatch.indicators,
      hazardItems,
      checkedSources,
      recommendedKeys: getRecommendedHazardKeys(thMatch.indicators, null),
    };
  }

  // Explicitly unmatched in GFDRR GAUL 2015 (33 districts in J&K, Ladakh, 5 in Arunachal Pradesh) or unknown custom text
  const unavailableItems = buildIndependentHazardItems(
    null,
    'Data unavailable',
    'Unavailable',
    '—',
    '—',
    false
  );

  const unmatchedReason = thMatch.explicitlyUnmatched
    ? `No ThinkHazard! (GFDRR) ADM2 report exists for ${thMatch.lgdDistrictName}, ${thMatch.lgdStateName} in the official GFDRR GAUL 2015 dataset (known gap across Jammu & Kashmir, Ladakh, and 5 districts of Arunachal Pradesh). Do not assume Low risk — verify site hazards manually.`
    : `ThinkHazard! data unavailable for "${queryLocation}" (include State/District from the India LGD dropdown, or verify manually on ThinkHazard!).`;

  const checkedSources: CheckedSourceRecord[] = [
    {
      id: 'postgis',
      name: 'Supabase PostGIS (get_aqueduct_basin_by_point)',
      status:
        directAqueduct.status === 'available'
          ? 'available'
          : directAqueduct.status === 'no-location'
          ? 'not-checked'
          : 'unavailable',
      resolution: 'HydroBASINS Level 6 (EPSG:4326)',
      referencePeriod: directAqueduct.reference_period || 'Baseline annual (Y2023M07D05)',
      lastUpdated: directAqueduct.last_updated || '2023-08-07',
      license: 'Supabase Local / CC BY 4.0',
      attribution: 'PostGIS ST_Intersects on public.aqueduct_basins',
      detail: buildAqueductAuditDetail(),
    },
    {
      id: 'thinkhazard',
      name: 'ThinkHazard! (GFDRR)',
      status: 'unavailable',
      resolution: 'District (ADM2)',
      referencePeriod: 'ThinkHazard! v2020 screening baseline',
      lastUpdated: thMatch.retrievedDate,
      license: 'CC BY (classified levels)',
      attribution: 'ThinkHazard! (GFDRR)',
      detail: unmatchedReason,
      url: 'https://thinkhazard.org',
    },
    {
      id: 'aqueduct',
      name: 'WRI Aqueduct 4.0',
      status: directAqueduct.status === 'available' ? 'available' : 'unavailable',
      resolution: AQUEDUCT_RESOLUTION,
      referencePeriod: directAqueduct.reference_period || 'Baseline annual (Y2023M07D05)',
      lastUpdated: directAqueduct.last_updated || '2023-08-07',
      license: 'CC BY 4.0',
      attribution: AQUEDUCT_ATTRIBUTION,
      detail: buildAqueductAuditDetail(),
      url: AQUEDUCT_ATLAS_URL,
    },
    {
      id: 'cckp',
      name: 'World Bank CCKP API v1',
      status: cckp?.status === 'available' ? 'available' : 'unavailable',
      resolution: cckp?.resolution || 'Country-level (0.25°–0.5°)',
      referencePeriod: cckp?.referencePeriod || '1991–2020 & 2040–2059',
      lastUpdated: '2025-01-01',
      license: 'CC BY 4.0',
      attribution: 'World Bank CCKP',
      detail:
        cckp?.status === 'available'
          ? 'India baseline & SSP2-4.5 macro trend context retrieved.'
          : 'World Bank CCKP API unavailable.',
      url: 'https://climateknowledgeportal.worldbank.org',
    },
  ];

  return {
    queryLocation,
    coordinates: siteCoords || coordinates,
    backendMode,
    matchedDistrict: thMatch.explicitlyUnmatched
      ? `${thMatch.lgdDistrictName}, ${thMatch.lgdStateName}`
      : null,
    thinkHazardMatchType: 'unmatched',
    thinkHazardDivisionCode: null,
    isBroaderGeography: false,
    geographicResolution: 'Unavailable',
    reportUrl: 'https://thinkhazard.org',
    thinkHazardStatus: 'unavailable',
    thinkHazardLastUpdated: thMatch.retrievedDate,
    thinkHazardMessage: unmatchedReason,
    thinkHazardAll11: thMatch.all11,
    aqueductStatus: aqStatus,
    aqueductMessage: aqMessage,
    aqueductUrl: AQUEDUCT_ATLAS_URL,
    aqueduct: directAqueduct,
    cckpContext: cckp,
    indicators: null,
    hazardItems: unavailableItems,
    checkedSources,
    recommendedKeys: [],
  };
}
