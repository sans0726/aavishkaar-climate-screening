// Supabase Edge Function (Deno) — Phase 5
// Location validation, PostGIS spatial matching (WRI Aqueduct 4.0 + LGD + ThinkHazard!),
// bundled India-wide GFDRR ThinkHazard! (573 ADM2 / 790 LGD) lookup + live server-side fallback,
// and supplementary World Bank CCKP (CC BY 4.0) macro context.
// Zero paid APIs; compatible with Supabase Free Plan.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type HazardRating = 'H' | 'M' | 'L' | 'VL' | '—';

interface LookupRequest {
  primaryGeography?: string;
  siteLocation?: string;
  lat?: number | null;
  lng?: number | null;
  city?: string;
  district?: string;
  state?: string;
  country?: string;
  placeId?: string;
}

interface CompactThDataset {
  meta: {
    source: string;
    retrieved: string;
    license: string;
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
      mt: 'direct' | 'parent_district' | 'unmatched';
      tc: string | null;
    }
  >;
}

interface ThinkHazardCategoryEntry {
  code: string;
  name: string;
  tool1Field: string | null;
  isClimateHazard: boolean;
  rawLevel: string;
  rating: HazardRating;
}

interface ThinkHazardSearchItem {
  code?: number | string;
  admin0?: string;
  admin1?: string;
  admin2?: string;
  url?: string;
}

interface ThinkHazardReportEntry {
  hazardtype?: { mnemonic?: string; hazardtype?: string };
  hazardlevel?: { mnemonic?: string; title?: string };
}

const HAZARD_META: Array<{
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

let cachedThData: CompactThDataset | null = null;

async function getCompactThData(): Promise<CompactThDataset | null> {
  if (cachedThData) return cachedThData;
  try {
    const raw = await Deno.readTextFile(
      new URL('./thinkhazard_india_compact.json', import.meta.url)
    );
    cachedThData = JSON.parse(raw) as CompactThDataset;
    return cachedThData;
  } catch {
    return null;
  }
}

function normKey(s: string): string {
  return (s || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapLevel(lvl?: string | null): HazardRating {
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

async function fetchJson(url: string, timeoutMs = 4500): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

function pickBestThinkHazardMatch(
  items: ThinkHazardSearchItem[],
  stateHint?: string,
  countryHint = 'India'
): ThinkHazardSearchItem | null {
  if (!Array.isArray(items) || items.length === 0) return null;
  const cLower = countryHint.toLowerCase();
  const sLower = normKey(stateHint || '');

  const countryFiltered = items.filter(
    (x) => (x.admin0 || '').toLowerCase() === cLower
  );
  const pool = countryFiltered.length > 0 ? countryFiltered : items;

  if (sLower) {
    const stateMatched = pool.find((x) => {
      const a1 = normKey(x.admin1 || '');
      return a1 === sLower || a1.includes(sLower) || sLower.includes(a1);
    });
    if (stateMatched) return stateMatched;
  }

  return pool[0] || null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await req.json()) as LookupRequest;
    const primaryGeography = (body.primaryGeography || '').trim();
    const siteLocation = (body.siteLocation || '').trim();
    const lat = typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : null;
    const lng = typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : null;

    if (!primaryGeography && !siteLocation && (lat === null || lng === null)) {
      return new Response(
        JSON.stringify({ error: 'Location text or coordinates are required.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (lat !== null && (lat < -90 || lat > 90)) {
      return new Response(JSON.stringify({ error: 'Invalid latitude' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (lng !== null && (lng < -180 || lng > 180)) {
      return new Response(JSON.stringify({ error: 'Invalid longitude' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const authHeader = req.headers.get('Authorization') || '';

    let postgisMatch: Record<string, unknown> | null = null;
    if (supabaseUrl && supabaseAnonKey) {
      try {
        const supabase = createClient(supabaseUrl, supabaseAnonKey, {
          global: { headers: authHeader ? { Authorization: authHeader } : {} },
        });
        const { data: rpcData } = await supabase.rpc('match_location_and_hazards', {
          p_lat: lat,
          p_lng: lng,
          p_district_name: body.district || null,
          p_state_name: body.state || null,
          p_city_name: body.city || null,
        });
        if (rpcData && typeof rpcData === 'object') {
          postgisMatch = rpcData as Record<string, unknown>;
        }
      } catch {
        // PostGIS RPC optional fallback to compact ThinkHazard dataset below
      }
    }

    const pgDistrict = (postgisMatch?.district || null) as {
      id?: number;
      name?: string;
      lgd_code?: string;
      state_name?: string;
    } | null;

    const pgThDiv = (postgisMatch?.thinkhazard_division || null) as {
      code?: number;
      name?: string;
      gaul_state_name?: string;
      country_name?: string;
      admin_level?: string;
      report_url?: string;
      last_retrieved?: string;
    } | null;

    const pgThInds = Array.isArray(postgisMatch?.thinkhazard_indicators)
      ? (postgisMatch.thinkhazard_indicators as Array<{
          category_code?: string;
          category_name?: string;
          tool1_field?: string | null;
          is_climate_hazard?: boolean;
          raw_level?: string;
          normalized_level?: string;
          reference_period?: string;
          last_updated?: string;
        }>)
      : [];

    const pgMatchType = (postgisMatch?.match_type as string | undefined) || undefined;

    let thStatus: 'live' | 'postgis_reference' | 'unavailable' = 'unavailable';
    let thDivisionLabel: string | null = null;
    let thDivisionCode: number | null = null;
    let thUrl: string | null = null;
    let thMatchType: 'direct' | 'parent_district' | 'unmatched' = 'unmatched';
    let thLastUpdated = '2026-12-21';
    const thRawByCode = new Map<string, string>();
    const thRatingByCode = new Map<string, HazardRating>();

    // Step A: Use PostGIS seeded ThinkHazard! indicators if returned by match_location_and_hazards
    if (pgThDiv?.code && pgThInds.length > 0) {
      thDivisionCode = pgThDiv.code;
      thUrl = pgThDiv.report_url || `https://thinkhazard.org/en/report/${pgThDiv.code}`;
      thDivisionLabel = [
        pgDistrict?.name && pgDistrict.name !== pgThDiv.name
          ? `${pgDistrict.name} -> ThinkHazard! ${pgThDiv.name}`
          : pgThDiv.name,
        pgDistrict?.state_name || pgThDiv.gaul_state_name,
        'India',
      ]
        .filter(Boolean)
        .join(', ');
      thMatchType = pgMatchType === 'parent_district' ? 'parent_district' : 'direct';
      for (const row of pgThInds) {
        if (!row.category_code) continue;
        const c = row.category_code.toUpperCase();
        thRawByCode.set(c, row.raw_level || 'no-data');
        thRatingByCode.set(c, mapLevel(row.raw_level || row.normalized_level));
        if (row.last_updated) thLastUpdated = row.last_updated;
      }
      thStatus = 'postgis_reference';
    }

    // Step B: If PostGIS DB wasn't populated yet (or no PostGIS match), check bundled verified India 573/790 dataset
    const thCompact = thStatus === 'unavailable' ? await getCompactThData() : null;
    let explicitlyUnmatchedInIndia = pgMatchType === 'unmatched';

    if (thStatus === 'unavailable' && thCompact) {
      const distNorm = normKey(
        (pgDistrict?.name || body.district || '')
          .replace(/\s+District$/i, '')
      );
      const stateNorm = normKey(pgDistrict?.state_name || body.state || '');
      const cityNorm = normKey(
        body.city || primaryGeography.split(',')[0]?.replace(/\s+District$/i, '') || ''
      );

      let lgdHit =
        stateNorm && distNorm ? thCompact.lgdDistricts[`${stateNorm}|${distNorm}`] : undefined;

      // Only fall back to city token within explicit state (never across states!)
      if (!lgdHit && stateNorm && cityNorm) {
        lgdHit = thCompact.lgdDistricts[`${stateNorm}|${cityNorm}`];
      }

      if (lgdHit) {
        if (lgdHit.mt === 'unmatched' || !lgdHit.tc) {
          explicitlyUnmatchedInIndia = true;
          thDivisionLabel = `${lgdHit.dn}, ${lgdHit.sn}, India`;
        } else {
          const div = thCompact.divisions[lgdHit.tc];
          if (div) {
            thDivisionCode = Number(lgdHit.tc);
            thUrl = `https://thinkhazard.org/en/report/${lgdHit.tc}`;
            thMatchType = lgdHit.mt;
            thDivisionLabel =
              lgdHit.mt === 'parent_district'
                ? `${lgdHit.dn} (via parent ${div.n}), ${lgdHit.sn}, India`
                : `${div.n}, ${lgdHit.sn}, India`;
            for (const [k, rawLvl] of Object.entries(div.h)) {
              thRawByCode.set(k.toUpperCase(), rawLvl);
              thRatingByCode.set(k.toUpperCase(), mapLevel(rawLvl));
            }
            thLastUpdated = thCompact.meta.retrieved;
            thStatus = 'postgis_reference';
          }
        }
      }
    }

    // Step C: Only query live ThinkHazard! API if still unmatched AND not one of the 33 known GAUL-missing districts
    if (thStatus === 'unavailable' && !explicitlyUnmatchedInIndia) {
      const candidates = Array.from(
        new Set(
          [
            pgDistrict?.name,
            body.district,
            body.city,
            primaryGeography.split(',')[0]?.replace(/\s+District$/i, '').trim(),
          ]
            .map((s) => (s || '').trim())
            .filter((s) => s.length >= 2)
        )
      );
      const stateHint = pgDistrict?.state_name || body.state || '';
      for (const cand of candidates) {
        try {
          const searchJson = (await fetchJson(
            `https://thinkhazard.org/en/administrativedivision?q=${encodeURIComponent(cand)}`
          )) as { data?: ThinkHazardSearchItem[] };
          const hit = pickBestThinkHazardMatch(
            searchJson?.data || [],
            stateHint,
            body.country || 'India'
          );
          if (hit?.code) {
            const reportJson = (await fetchJson(
              `https://thinkhazard.org/en/report/${hit.code}.json`
            )) as ThinkHazardReportEntry[];
            if (Array.isArray(reportJson) && reportJson.length > 0) {
              for (const entry of reportJson) {
                const c = (entry?.hazardtype?.mnemonic || '').toUpperCase();
                const rawLvl = entry?.hazardlevel?.mnemonic || 'no-data';
                if (c) {
                  thRawByCode.set(c, rawLvl);
                  thRatingByCode.set(c, mapLevel(rawLvl));
                }
              }
              thDivisionCode = Number(hit.code);
              thUrl = hit.url || `https://thinkhazard.org/en/report/${hit.code}`;
              thDivisionLabel = [hit.admin2, hit.admin1, hit.admin0].filter(Boolean).join(', ');
              thMatchType = 'direct';
              thLastUpdated = new Date().toISOString().slice(0, 10);
              thStatus = 'live';
              break;
            }
          }
        } catch {
          // continue checking remaining candidates
        }
      }
    }

    // Step D: Supplementary World Bank CCKP v1 API (CC BY 4.0)
    let cckpContext: Record<string, unknown> | null = null;
    try {
      const [tasHist, tasProj, prHist, prProj] = await Promise.all([
        fetchJson(
          'https://cckpapi.worldbank.org/api/v1/cru-x0.5_climatology_tas_climatology_annual_1991-2020_mean_historical_cru_ts4.09_mean/IND?_format=json',
          3500
        ),
        fetchJson(
          'https://cckpapi.worldbank.org/api/v1/cmip6-x0.25_climatology_tasmax_climatology_annual_2040-2059_median_ssp245_ensemble_all_mean/IND?_format=json',
          3500
        ),
        fetchJson(
          'https://cckpapi.worldbank.org/api/v1/cru-x0.5_climatology_pr_climatology_annual_1991-2020_mean_historical_cru_ts4.09_mean/IND?_format=json',
          3500
        ),
        fetchJson(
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
      cckpContext = {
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
    } catch {
      cckpContext = {
        status: 'unavailable',
        message: 'World Bank CCKP API v1 could not be reached.',
      };
    }

    const aqueductMatch = (postgisMatch?.aqueduct || null) as Record<string, unknown> | null;

    const thinkHazardAll11: ThinkHazardCategoryEntry[] = HAZARD_META.map((hm) => ({
      code: hm.code,
      name: hm.name,
      tool1Field: hm.tool1Field,
      isClimateHazard: hm.isClimateHazard,
      rawLevel: thRawByCode.get(hm.code) || 'no-data',
      rating: thRatingByCode.get(hm.code) || '—',
    }));

    const indicators =
      thStatus !== 'unavailable'
        ? {
            riverFlood: thRatingByCode.get('FL') ?? '—',
            urbanFlood: thRatingByCode.get('UF') ?? '—',
            coastalFlood: thRatingByCode.get('CF') ?? '—',
            cyclone: thRatingByCode.get('CY') ?? '—',
            waterScarcity: thRatingByCode.get('DG') ?? '—',
            extremeHeat: thRatingByCode.get('EH') ?? '—',
          }
        : null;

    const isBroaderDistrictMatch = Boolean(
      thStatus !== 'unavailable' &&
        (siteLocation ||
          body.city ||
          thMatchType === 'parent_district' ||
          (primaryGeography && !primaryGeography.toLowerCase().includes('district')))
    );

    return new Response(
      JSON.stringify({
        backend: 'supabase-edge-postgis',
        matchedLevel:
          (postgisMatch?.matched_level as string) ||
          (thStatus === 'postgis_reference'
            ? 'lgd_district'
            : thStatus === 'live'
            ? 'thinkhazard_district'
            : 'none'),
        thinkHazardMatchType: thMatchType,
        thinkHazardDivisionCode: thDivisionCode,
        isBroaderGeography: isBroaderDistrictMatch,
        geographicResolution: thStatus !== 'unavailable' ? 'District (ADM2)' : 'Unavailable',
        matchedDistrict: thDivisionLabel,
        reportUrl: thUrl || 'https://thinkhazard.org',
        thinkHazardStatus: thStatus,
        thinkHazardLastUpdated: thLastUpdated,
        thinkHazardAll11,
        indicators,
        aqueduct: aqueductMatch
          ? {
              status: 'available',
              ...aqueductMatch,
              resolution: 'Sub-basin × Province × Aquifer (HydroBASINS Level 6)',
              license: 'CC BY 4.0',
              attribution:
                'World Resources Institute (WRI) Aqueduct 4.0 (CC BY 4.0); Kuzma et al. (2023)',
              url: 'https://aqueduct.wri.org/water-risk-atlas',
            }
          : {
              status: 'unavailable',
              message:
                lat === null || lng === null
                  ? 'Valid site coordinates (latitude/longitude) are required for PostGIS WRI Aqueduct 4.0 HydroBASINS spatial matching.'
                  : 'No matching WRI Aqueduct 4.0 HydroBASINS polygon found in PostGIS aqueduct_basins for these coordinates (ensure SQL migrations 001–004d are applied).',
              url: 'https://aqueduct.wri.org/water-risk-atlas',
              license: 'CC BY 4.0',
              attribution:
                'World Resources Institute (WRI) Aqueduct 4.0 (CC BY 4.0); Kuzma et al. (2023)',
            },
        cckpContext,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Unexpected server error',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
