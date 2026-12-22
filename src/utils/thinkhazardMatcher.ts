import rawThData from '../data/thinkhazardIndia.json';
import { INDIA_GEOGRAPHY_LIST } from '../data/indiaGeography';
import { HazardRating } from '../services/hazardLookup';

export type ThinkHazardMatchType = 'direct' | 'parent_district' | 'unmatched';

export interface ThinkHazardCategoryItem {
  code: string;
  name: string;
  tool1Field: string | null;
  isClimateHazard: boolean;
  rawLevel: string;
  rating: HazardRating;
}

interface CompactThDataset {
  meta: {
    source: string;
    retrieved: string;
    license: string;
    totalNamedDivisions: number;
    totalLgdDistricts: number;
    counts: Record<string, number>;
  };
  divisions: Record<
    string,
    {
      n: string;
      s: string;
      h: Record<string, string>;
    }
  >;
  lgdDistricts: Record<
    string,
    {
      lc: string;
      dn: string;
      sn: string;
      mt: ThinkHazardMatchType;
      tc: string | null;
    }
  >;
}

const thData = rawThData as unknown as CompactThDataset;

export const THINKHAZARD_CATEGORY_DEFS: Array<{
  code: string;
  name: string;
  tool1Field: string | null;
  isClimateHazard: boolean;
}> = [
  { code: 'FL', name: 'River flood', tool1Field: 'hFlood', isClimateHazard: true },
  { code: 'UF', name: 'Urban flood', tool1Field: 'hFlood', isClimateHazard: true },
  { code: 'CF', name: 'Coastal flood', tool1Field: 'hSLR', isClimateHazard: true },
  { code: 'CY', name: 'Cyclone', tool1Field: 'hCyclone', isClimateHazard: true },
  { code: 'DG', name: 'Water scarcity', tool1Field: 'hDrought', isClimateHazard: true },
  { code: 'EH', name: 'Extreme heat', tool1Field: 'hHeat', isClimateHazard: true },
  { code: 'WF', name: 'Wildfire', tool1Field: null, isClimateHazard: true },
  { code: 'LS', name: 'Landslide', tool1Field: null, isClimateHazard: true },
  { code: 'EQ', name: 'Earthquake', tool1Field: null, isClimateHazard: false },
  { code: 'TS', name: 'Tsunami', tool1Field: null, isClimateHazard: false },
  { code: 'VA', name: 'Volcano', tool1Field: null, isClimateHazard: false },
];

export function normalizeGeoKey(s: string): string {
  return (s || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/['’]/g, '')
    .replace(/\bdistrict$/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function mapThinkHazardMnemonic(lvl?: string | null): HazardRating {
  switch ((lvl || '').toUpperCase()) {
    case 'HIG':
    case 'HIGH':
    case 'H':
      return 'H';
    case 'MED':
    case 'MEDIUM':
    case 'M':
      return 'M';
    case 'LOW':
    case 'L':
      return 'L';
    case 'VLO':
    case 'VERY LOW':
    case 'VL':
      return 'VL';
    default:
      return '—';
  }
}

export interface IndiaThinkHazardMatchResult {
  matched: boolean;
  explicitlyUnmatched: boolean;
  matchType: ThinkHazardMatchType;
  divisionCode: number | null;
  divisionName: string | null;
  lgdDistrictName: string | null;
  lgdStateName: string | null;
  cityResolvedViaDistrict: string | null;
  reportUrl: string | null;
  retrievedDate: string;
  all11: ThinkHazardCategoryItem[];
  indicators: {
    riverFlood: HazardRating;
    urbanFlood: HazardRating;
    coastalFlood: HazardRating;
    cyclone: HazardRating;
    waterScarcity: HazardRating;
    extremeHeat: HazardRating;
  } | null;
}

// Lookup index of normalized city -> unique LGD (state, district) pairs when city name appears in only one state
// or multiple (state -> district) entries so we strictly match within the given state!
const cityToStateDistricts = new Map<string, Array<{ state: string; district: string }>>();
for (const item of INDIA_GEOGRAPHY_LIST) {
  if (item.kind !== 'City / Town' || !item.district || !item.state) continue;
  const k = normalizeGeoKey(item.name);
  if (!k) continue;
  const arr = cityToStateDistricts.get(k) || [];
  const sk = normalizeGeoKey(item.state);
  const dk = normalizeGeoKey(item.district);
  if (!arr.some((x) => x.state === sk && x.district === dk)) {
    arr.push({ state: sk, district: dk });
    cityToStateDistricts.set(k, arr);
  }
}

// Also build unique-district fallback only when a district name is unique across all of India
const distToEntries = new Map<
  string,
  Array<CompactThDataset['lgdDistricts'][string]>
>();
for (const entry of Object.values(thData.lgdDistricts)) {
  const dk = normalizeGeoKey(entry.dn);
  const arr = distToEntries.get(dk) || [];
  arr.push(entry);
  distToEntries.set(dk, arr);
}

export function matchIndiaThinkHazard(
  primaryGeography: string,
  parsedCity: string,
  parsedDistrict: string,
  parsedState: string
): IndiaThinkHazardMatchResult {
  const stateKey = normalizeGeoKey(parsedState);
  const distKey = normalizeGeoKey(parsedDistrict.replace(/\s+District$/i, ''));
  const firstTokenKey = normalizeGeoKey(
    (primaryGeography.split(',')[0] || '').replace(/\s+District$/i, '')
  );
  const cityKey = normalizeGeoKey(parsedCity || firstTokenKey);

  let lgdEntry: CompactThDataset['lgdDistricts'][string] | undefined;
  let cityResolvedViaDistrict: string | null = null;

  // 1. Exact State + District lookup (highest confidence, zero cross-state ambiguity)
  if (stateKey && distKey) {
    lgdEntry = thData.lgdDistricts[`${stateKey}|${distKey}`];
  }

  // 2. State + City -> District resolution via verified LGD hierarchy
  if (!lgdEntry && stateKey && cityKey) {
    // 2a. City has same name as District inside this state (e.g. Wardha, Pune, Patna, Nashik)
    lgdEntry = thData.lgdDistricts[`${stateKey}|${cityKey}`];

    // 2b. City is an LGD ULB inside a parent District of the SAME state (e.g. Baramati, Maharashtra -> Pune)
    if (!lgdEntry) {
      const cands = (cityToStateDistricts.get(cityKey) || []).filter(
        (c) => c.state === stateKey
      );
      if (cands.length === 1) {
        const hit = thData.lgdDistricts[`${cands[0].state}|${cands[0].district}`];
        if (hit) {
          lgdEntry = hit;
          cityResolvedViaDistrict = hit.dn;
        }
      }
    }
  }

  // 3. No explicit state provided: ONLY resolve if city or district is globally unique across all 790 districts
  //    (prevents matching Aurangabad, Bihar to Aurangabad, Maharashtra or Bilaspur HP to Bilaspur CG!)
  if (!lgdEntry && !stateKey) {
    const queryDist = distKey || firstTokenKey;
    if (queryDist) {
      const uniqueD = distToEntries.get(queryDist) || [];
      if (uniqueD.length === 1) {
        lgdEntry = uniqueD[0];
      }
    }
    if (!lgdEntry && cityKey) {
      const uniqueC = cityToStateDistricts.get(cityKey) || [];
      if (uniqueC.length === 1) {
        const hit = thData.lgdDistricts[`${uniqueC[0].state}|${uniqueC[0].district}`];
        if (hit) {
          lgdEntry = hit;
          cityResolvedViaDistrict = hit.dn;
        }
      }
    }
  }

  const buildEmptyAll11 = (): ThinkHazardCategoryItem[] =>
    THINKHAZARD_CATEGORY_DEFS.map((d) => ({
      code: d.code,
      name: d.name,
      tool1Field: d.tool1Field,
      isClimateHazard: d.isClimateHazard,
      rawLevel: 'no-data',
      rating: '—',
    }));

  if (!lgdEntry) {
    return {
      matched: false,
      explicitlyUnmatched: false,
      matchType: 'unmatched',
      divisionCode: null,
      divisionName: null,
      lgdDistrictName: null,
      lgdStateName: null,
      cityResolvedViaDistrict: null,
      reportUrl: null,
      retrievedDate: thData.meta.retrieved,
      all11: buildEmptyAll11(),
      indicators: null,
    };
  }

  if (lgdEntry.mt === 'unmatched' || !lgdEntry.tc) {
    return {
      matched: false,
      explicitlyUnmatched: true,
      matchType: 'unmatched',
      divisionCode: null,
      divisionName: null,
      lgdDistrictName: lgdEntry.dn,
      lgdStateName: lgdEntry.sn,
      cityResolvedViaDistrict,
      reportUrl: null,
      retrievedDate: thData.meta.retrieved,
      all11: buildEmptyAll11(),
      indicators: null,
    };
  }

  const div = thData.divisions[lgdEntry.tc];
  if (!div) {
    return {
      matched: false,
      explicitlyUnmatched: true,
      matchType: 'unmatched',
      divisionCode: null,
      divisionName: null,
      lgdDistrictName: lgdEntry.dn,
      lgdStateName: lgdEntry.sn,
      cityResolvedViaDistrict,
      reportUrl: null,
      retrievedDate: thData.meta.retrieved,
      all11: buildEmptyAll11(),
      indicators: null,
    };
  }

  const all11: ThinkHazardCategoryItem[] = THINKHAZARD_CATEGORY_DEFS.map((def) => {
    const rawLevel = div.h[def.code] || 'no-data';
    return {
      code: def.code,
      name: def.name,
      tool1Field: def.tool1Field,
      isClimateHazard: def.isClimateHazard,
      rawLevel,
      rating: mapThinkHazardMnemonic(rawLevel),
    };
  });

  const byCode = new Map(all11.map((x) => [x.code, x.rating]));

  return {
    matched: true,
    explicitlyUnmatched: false,
    matchType: lgdEntry.mt,
    divisionCode: Number(lgdEntry.tc),
    divisionName: div.n,
    lgdDistrictName: lgdEntry.dn,
    lgdStateName: lgdEntry.sn,
    cityResolvedViaDistrict,
    reportUrl: `https://thinkhazard.org/en/report/${lgdEntry.tc}`,
    retrievedDate: thData.meta.retrieved,
    all11,
    indicators: {
      riverFlood: byCode.get('FL') ?? '—',
      urbanFlood: byCode.get('UF') ?? '—',
      coastalFlood: byCode.get('CF') ?? '—',
      cyclone: byCode.get('CY') ?? '—',
      waterScarcity: byCode.get('DG') ?? '—',
      extremeHeat: byCode.get('EH') ?? '—',
    },
  };
}
