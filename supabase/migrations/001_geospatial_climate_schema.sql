-- ============================================================================
-- Aavishkaar Capital – Climate Screening Platform
-- Phase 3: Modular PostgreSQL + PostGIS Geospatial & Climate Database Schema
-- Compatible with Supabase Free Plan (500 MB limit; India-only footprint)
-- Preserves existing Supabase Auth (auth.users) completely untouched.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

-- 1. Administrative Hierarchy (India LGD 08 Dec 2026 + Supplemental)
CREATE TABLE IF NOT EXISTS public.countries (
  id BIGSERIAL PRIMARY KEY,
  iso2 CHAR(2) NOT NULL UNIQUE,
  iso3 CHAR(3) NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.states_uts (
  id BIGSERIAL PRIMARY KEY,
  country_id BIGINT NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  lgd_code TEXT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('State', 'Union Territory', 'Division', 'Region')),
  centroid extensions.geometry(Point, 4326),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (country_id, name)
);

CREATE TABLE IF NOT EXISTS public.districts (
  id BIGSERIAL PRIMARY KEY,
  state_ut_id BIGINT NOT NULL REFERENCES public.states_uts(id) ON DELETE CASCADE,
  lgd_code TEXT NOT NULL,
  name TEXT NOT NULL,
  centroid extensions.geometry(Point, 4326),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (state_ut_id, name)
);

CREATE TABLE IF NOT EXISTS public.cities_towns (
  id BIGSERIAL PRIMARY KEY,
  state_ut_id BIGINT NOT NULL REFERENCES public.states_uts(id) ON DELETE CASCADE,
  district_id BIGINT REFERENCES public.districts(id) ON DELETE SET NULL,
  lgd_code TEXT,
  name TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'LGD',
  centroid extensions.geometry(Point, 4326),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_cities_lgd_code_uniq ON public.cities_towns (lgd_code) WHERE lgd_code IS NOT NULL AND lgd_code <> '';
CREATE INDEX IF NOT EXISTS idx_cities_state_district ON public.cities_towns (state_ut_id, district_id);

CREATE INDEX IF NOT EXISTS idx_states_centroid_gist ON public.states_uts USING GIST (centroid);
CREATE INDEX IF NOT EXISTS idx_districts_centroid_gist ON public.districts USING GIST (centroid);
CREATE INDEX IF NOT EXISTS idx_cities_centroid_gist ON public.cities_towns USING GIST (centroid);
CREATE INDEX IF NOT EXISTS idx_districts_name_lower ON public.districts (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_states_name_lower ON public.states_uts (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_cities_name_lower ON public.cities_towns (LOWER(name));

-- 2. Data Source Governance, Climate Datasets & Hazard Categories
CREATE TABLE IF NOT EXISTS public.data_sources (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  organization TEXT NOT NULL,
  license TEXT NOT NULL,
  commercial_use_allowed BOOLEAN NOT NULL DEFAULT TRUE,
  attribution_text TEXT NOT NULL,
  portal_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.climate_datasets (
  id BIGSERIAL PRIMARY KEY,
  source_id BIGINT NOT NULL REFERENCES public.data_sources(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  geographic_coverage TEXT NOT NULL,
  geographic_resolution TEXT NOT NULL,
  reference_period TEXT NOT NULL,
  last_updated DATE NOT NULL,
  scale_type TEXT NOT NULL,
  methodology_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.hazard_categories (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tool1_field TEXT,
  is_climate_hazard BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT
);

-- 3. ThinkHazard! (GFDRR) ADM2 Divisions & Classifications (Kept separate from WRI)
CREATE TABLE IF NOT EXISTS public.thinkhazard_divisions (
  code INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  gaul_state_name TEXT NOT NULL,
  country_name TEXT NOT NULL DEFAULT 'India',
  admin_level TEXT NOT NULL DEFAULT 'ADM2',
  report_url TEXT NOT NULL,
  last_retrieved DATE NOT NULL DEFAULT '2026-12-21'
);

CREATE TABLE IF NOT EXISTS public.thinkhazard_classifications (
  id BIGSERIAL PRIMARY KEY,
  division_code INTEGER NOT NULL REFERENCES public.thinkhazard_divisions(code) ON DELETE CASCADE,
  hazard_category_id BIGINT NOT NULL REFERENCES public.hazard_categories(id) ON DELETE CASCADE,
  dataset_id BIGINT NOT NULL REFERENCES public.climate_datasets(id) ON DELETE CASCADE,
  raw_level TEXT NOT NULL,            -- HIG, MED, LOW, VLO, no-data
  normalized_level TEXT NOT NULL CHECK (normalized_level IN ('H', 'M', 'L', 'VL', 'NO_DATA')),
  reference_period TEXT NOT NULL DEFAULT 'ThinkHazard! v2020 screening baseline',
  last_updated DATE NOT NULL DEFAULT '2020-06-30',
  UNIQUE (division_code, hazard_category_id)
);

-- Explicit LGD District -> ThinkHazard! Division Mapping (direct vs parent_district vs unmatched)
CREATE TABLE IF NOT EXISTS public.lgd_thinkhazard_map (
  id BIGSERIAL PRIMARY KEY,
  district_id BIGINT NOT NULL UNIQUE REFERENCES public.districts(id) ON DELETE CASCADE,
  lgd_district_code TEXT NOT NULL,
  thinkhazard_code INTEGER REFERENCES public.thinkhazard_divisions(code) ON DELETE SET NULL,
  match_type TEXT NOT NULL CHECK (match_type IN ('direct', 'parent_district', 'unmatched')),
  match_note TEXT
);

CREATE INDEX IF NOT EXISTS idx_th_divisions_name_lower ON public.thinkhazard_divisions (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_th_class_div ON public.thinkhazard_classifications (division_code);
CREATE INDEX IF NOT EXISTS idx_lgd_th_map_thcode ON public.lgd_thinkhazard_map (thinkhazard_code);

-- 4. WRI Aqueduct 4.0 India-Only Spatial Polygons & Water-Risk Indicators (CC BY 4.0)
-- Geometries are the union of HydroBASINS Level 6 (pfaf_id), GADM (gid_1), and WHYMAP (aqid).
CREATE TABLE IF NOT EXISTS public.aqueduct_basins (
  id BIGSERIAL PRIMARY KEY,
  string_id TEXT NOT NULL UNIQUE,
  aq30_id INTEGER,
  pfaf_id INTEGER NOT NULL,
  gid_1 TEXT,
  aqid INTEGER,
  gid_0 CHAR(3) NOT NULL DEFAULT 'IND',
  name_0 TEXT NOT NULL DEFAULT 'India',
  name_1 TEXT,
  area_km2 DOUBLE PRECISION,
  -- Baseline Water Stress (Aqueduct 4.0)
  bws_raw DOUBLE PRECISION,
  bws_score DOUBLE PRECISION,
  bws_cat INTEGER,
  bws_label TEXT,
  -- Baseline Water Depletion (Aqueduct 4.0)
  bwd_raw DOUBLE PRECISION,
  bwd_score DOUBLE PRECISION,
  bwd_cat INTEGER,
  bwd_label TEXT,
  -- Interannual Variability (Aqueduct 4.0)
  iav_raw DOUBLE PRECISION,
  iav_score DOUBLE PRECISION,
  iav_cat INTEGER,
  iav_label TEXT,
  -- Seasonal Variability (Aqueduct 4.0)
  sev_raw DOUBLE PRECISION,
  sev_score DOUBLE PRECISION,
  sev_cat INTEGER,
  sev_label TEXT,
  -- Groundwater Table Decline (Aqueduct 3.0 in 4.0 release)
  gtd_raw DOUBLE PRECISION,
  gtd_score DOUBLE PRECISION,
  gtd_cat INTEGER,
  gtd_label TEXT,
  -- Riverine Flood Risk (Aqueduct 3.0 in 4.0 release)
  rfr_raw DOUBLE PRECISION,
  rfr_score DOUBLE PRECISION,
  rfr_cat INTEGER,
  rfr_label TEXT,
  -- Coastal Flood Risk (Aqueduct 3.0 in 4.0 release)
  cfr_raw DOUBLE PRECISION,
  cfr_score DOUBLE PRECISION,
  cfr_cat INTEGER,
  cfr_label TEXT,
  -- Drought Risk (Aqueduct 3.0 in 4.0 release)
  drr_raw DOUBLE PRECISION,
  drr_score DOUBLE PRECISION,
  drr_cat INTEGER,
  drr_label TEXT,
  reference_period TEXT NOT NULL DEFAULT 'Baseline annual (Aqueduct 4.0; Y2023M07D05)',
  last_updated DATE NOT NULL DEFAULT '2023-08-07',
  geom extensions.geometry(MultiPolygon, 4326) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_aqueduct_basins_geom_gist ON public.aqueduct_basins USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_aqueduct_basins_pfaf ON public.aqueduct_basins (pfaf_id);
CREATE INDEX IF NOT EXISTS idx_aqueduct_basins_gid1 ON public.aqueduct_basins (gid_1);

-- 5. Spatial + Administrative Matching RPC
DROP FUNCTION IF EXISTS public.match_location_and_hazards(DOUBLE PRECISION, DOUBLE PRECISION, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.match_location_and_hazards(
  p_lat DOUBLE PRECISION DEFAULT NULL,
  p_lng DOUBLE PRECISION DEFAULT NULL,
  p_district_name TEXT DEFAULT NULL,
  p_state_name TEXT DEFAULT NULL,
  p_city_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_point extensions.geometry(Point, 4326);
  v_district RECORD;
  v_state RECORD;
  v_th_div RECORD;
  v_aqueduct RECORD;
  v_matched_level TEXT := 'none';
  v_match_type TEXT := 'unmatched';
  v_th_indicators JSONB := '[]'::jsonb;
  v_clean_district TEXT := NULLIF(TRIM(REGEXP_REPLACE(COALESCE(p_district_name, ''), '\s+District$', '', 'i')), '');
  v_clean_state TEXT := NULLIF(TRIM(COALESCE(p_state_name, '')), '');
  v_clean_city TEXT := NULLIF(TRIM(COALESCE(p_city_name, '')), '');
BEGIN
  -- A. Coordinate-based WRI Aqueduct 4.0 HydroBASINS Level 6 spatial match (ST_Contains)
  IF p_lat IS NOT NULL AND p_lng IS NOT NULL THEN
    v_point := ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326);

    SELECT
      string_id, aq30_id, pfaf_id, gid_1, aqid, name_0, name_1, area_km2,
      bws_raw, bws_score, bws_cat, bws_label,
      bwd_raw, bwd_score, bwd_cat, bwd_label,
      iav_raw, iav_score, iav_cat, iav_label,
      sev_raw, sev_score, sev_cat, sev_label,
      gtd_raw, gtd_score, gtd_cat, gtd_label,
      rfr_raw, rfr_score, rfr_cat, rfr_label,
      cfr_raw, cfr_score, cfr_cat, cfr_label,
      drr_raw, drr_score, drr_cat, drr_label,
      reference_period, last_updated
    INTO v_aqueduct
    FROM public.aqueduct_basins
    WHERE ST_Contains(geom, v_point)
    ORDER BY area_km2 ASC NULLS LAST
    LIMIT 1;
  END IF;

  -- B. Match LGD District directly (state + district)
  IF v_clean_district IS NOT NULL THEN
    SELECT
      d.id, d.name, d.lgd_code, s.id AS state_id, s.name AS state_name,
      m.thinkhazard_code, m.match_type
    INTO v_district
    FROM public.districts d
    JOIN public.states_uts s ON s.id = d.state_ut_id
    LEFT JOIN public.lgd_thinkhazard_map m ON m.district_id = d.id
    WHERE LOWER(d.name) = LOWER(v_clean_district)
      AND (v_clean_state IS NULL OR LOWER(s.name) = LOWER(v_clean_state))
    LIMIT 1;

    IF FOUND THEN
      v_matched_level := 'lgd_district';
      v_match_type := COALESCE(v_district.match_type, 'unmatched');
    END IF;
  END IF;

  -- C. Match LGD City/Town -> verified parent LGD District (never by city name alone without state when ambiguous)
  IF v_district.id IS NULL AND v_clean_city IS NOT NULL THEN
    SELECT
      d.id, d.name, d.lgd_code, s.id AS state_id, s.name AS state_name,
      m.thinkhazard_code, m.match_type
    INTO v_district
    FROM public.cities_towns c
    JOIN public.states_uts s ON s.id = c.state_ut_id
    LEFT JOIN public.districts d ON d.id = c.district_id
    LEFT JOIN public.lgd_thinkhazard_map m ON m.district_id = d.id
    WHERE LOWER(c.name) = LOWER(v_clean_city)
      AND (v_clean_state IS NULL OR LOWER(s.name) = LOWER(v_clean_state))
      AND d.id IS NOT NULL
    ORDER BY c.source ASC
    LIMIT 1;

    IF FOUND THEN
      v_matched_level := 'lgd_city_to_district';
      v_match_type := COALESCE(v_district.match_type, 'unmatched');
    END IF;
  END IF;

  -- D. Fallback: city name equals district name within state (for supplementary cities without district_id)
  IF v_district.id IS NULL AND v_clean_city IS NOT NULL THEN
    SELECT
      d.id, d.name, d.lgd_code, s.id AS state_id, s.name AS state_name,
      m.thinkhazard_code, m.match_type
    INTO v_district
    FROM public.districts d
    JOIN public.states_uts s ON s.id = d.state_ut_id
    LEFT JOIN public.lgd_thinkhazard_map m ON m.district_id = d.id
    WHERE LOWER(d.name) = LOWER(v_clean_city)
      AND (v_clean_state IS NULL OR LOWER(s.name) = LOWER(v_clean_state))
    LIMIT 1;

    IF FOUND THEN
      v_matched_level := 'lgd_city_to_district';
      v_match_type := COALESCE(v_district.match_type, 'unmatched');
    END IF;
  END IF;

  -- E. Fallback: Aqueduct GADM state name (name_1) + district/city if state wasn't supplied
  IF v_district.id IS NULL AND v_aqueduct.name_1 IS NOT NULL AND (v_clean_district IS NOT NULL OR v_clean_city IS NOT NULL) THEN
    SELECT
      d.id, d.name, d.lgd_code, s.id AS state_id, s.name AS state_name,
      m.thinkhazard_code, m.match_type
    INTO v_district
    FROM public.districts d
    JOIN public.states_uts s ON s.id = d.state_ut_id
    LEFT JOIN public.lgd_thinkhazard_map m ON m.district_id = d.id
    WHERE LOWER(s.name) = LOWER(v_aqueduct.name_1)
      AND LOWER(d.name) = LOWER(COALESCE(v_clean_district, v_clean_city))
    LIMIT 1;

    IF FOUND THEN
      v_matched_level := 'spatial_state_district';
      v_match_type := COALESCE(v_district.match_type, 'unmatched');
    END IF;
  END IF;

  -- Fetch ThinkHazard! division + all 11 hazard categories if matched
  IF v_district.thinkhazard_code IS NOT NULL THEN
    SELECT code, name, gaul_state_name, country_name, admin_level, report_url, last_retrieved
    INTO v_th_div
    FROM public.thinkhazard_divisions
    WHERE code = v_district.thinkhazard_code;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'category_code', hc.code,
      'category_name', hc.name,
      'tool1_field', hc.tool1_field,
      'is_climate_hazard', hc.is_climate_hazard,
      'raw_level', tc.raw_level,
      'normalized_level', tc.normalized_level,
      'reference_period', tc.reference_period,
      'last_updated', tc.last_updated
    ) ORDER BY hc.id), '[]'::jsonb)
    INTO v_th_indicators
    FROM public.thinkhazard_classifications tc
    JOIN public.hazard_categories hc ON hc.id = tc.hazard_category_id
    WHERE tc.division_code = v_district.thinkhazard_code;
  END IF;

  IF v_clean_state IS NOT NULL THEN
    SELECT id, name, lgd_code, kind INTO v_state
    FROM public.states_uts
    WHERE LOWER(name) = LOWER(v_clean_state)
    LIMIT 1;
  END IF;

  RETURN jsonb_build_object(
    'matched_level', v_matched_level,
    'match_type', v_match_type,
    'district', CASE WHEN v_district.id IS NOT NULL THEN jsonb_build_object(
      'id', v_district.id,
      'name', v_district.name,
      'lgd_code', v_district.lgd_code,
      'state_name', v_district.state_name
    ) ELSE NULL END,
    'state', CASE WHEN v_state.id IS NOT NULL THEN jsonb_build_object(
      'id', v_state.id,
      'name', v_state.name,
      'lgd_code', v_state.lgd_code,
      'kind', v_state.kind
    ) ELSE NULL END,
    'thinkhazard_division', CASE WHEN v_th_div.code IS NOT NULL THEN jsonb_build_object(
      'code', v_th_div.code,
      'name', v_th_div.name,
      'gaul_state_name', v_th_div.gaul_state_name,
      'country_name', v_th_div.country_name,
      'admin_level', v_th_div.admin_level,
      'report_url', v_th_div.report_url,
      'last_retrieved', v_th_div.last_retrieved
    ) ELSE NULL END,
    'thinkhazard_indicators', v_th_indicators,
    'aqueduct', CASE WHEN v_aqueduct.string_id IS NOT NULL THEN jsonb_build_object(
      'string_id', v_aqueduct.string_id,
      'aq30_id', v_aqueduct.aq30_id,
      'pfaf_id', v_aqueduct.pfaf_id,
      'gid_1', v_aqueduct.gid_1,
      'aqid', v_aqueduct.aqid,
      'name_0', v_aqueduct.name_0,
      'name_1', v_aqueduct.name_1,
      'area_km2', v_aqueduct.area_km2,
      'bws_raw', v_aqueduct.bws_raw, 'bws_score', v_aqueduct.bws_score, 'bws_cat', v_aqueduct.bws_cat, 'bws_label', v_aqueduct.bws_label,
      'bwd_raw', v_aqueduct.bwd_raw, 'bwd_score', v_aqueduct.bwd_score, 'bwd_cat', v_aqueduct.bwd_cat, 'bwd_label', v_aqueduct.bwd_label,
      'iav_raw', v_aqueduct.iav_raw, 'iav_score', v_aqueduct.iav_score, 'iav_cat', v_aqueduct.iav_cat, 'iav_label', v_aqueduct.iav_label,
      'sev_raw', v_aqueduct.sev_raw, 'sev_score', v_aqueduct.sev_score, 'sev_cat', v_aqueduct.sev_cat, 'sev_label', v_aqueduct.sev_label,
      'gtd_raw', v_aqueduct.gtd_raw, 'gtd_score', v_aqueduct.gtd_score, 'gtd_cat', v_aqueduct.gtd_cat, 'gtd_label', v_aqueduct.gtd_label,
      'rfr_raw', v_aqueduct.rfr_raw, 'rfr_score', v_aqueduct.rfr_score, 'rfr_cat', v_aqueduct.rfr_cat, 'rfr_label', v_aqueduct.rfr_label,
      'cfr_raw', v_aqueduct.cfr_raw, 'cfr_score', v_aqueduct.cfr_score, 'cfr_cat', v_aqueduct.cfr_cat, 'cfr_label', v_aqueduct.cfr_label,
      'drr_raw', v_aqueduct.drr_raw, 'drr_score', v_aqueduct.drr_score, 'drr_cat', v_aqueduct.drr_cat, 'drr_label', v_aqueduct.drr_label,
      'reference_period', v_aqueduct.reference_period,
      'last_updated', v_aqueduct.last_updated
    ) ELSE NULL END
  );
END;
$$;

-- 6. Row-Level Security (Read-only for authenticated Supabase users)
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.states_uts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities_towns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.climate_datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hazard_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.thinkhazard_divisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.thinkhazard_classifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lgd_thinkhazard_map ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aqueduct_basins ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'countries','states_uts','districts','cities_towns',
    'data_sources','climate_datasets','hazard_categories',
    'thinkhazard_divisions','thinkhazard_classifications','lgd_thinkhazard_map',
    'aqueduct_basins'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "authenticated_read_%s" ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY "authenticated_read_%s" ON public.%I FOR SELECT TO authenticated USING (true);',
      t, t
    );
  END LOOP;
END $$;

GRANT EXECUTE ON FUNCTION public.match_location_and_hazards(DOUBLE PRECISION, DOUBLE PRECISION, TEXT, TEXT, TEXT) TO authenticated;
