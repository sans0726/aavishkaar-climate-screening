-- ============================================================================
-- Aavishkaar Capital – Climate Screening Platform
-- Phase 3: Seed Data Sources, Climate Datasets, and all 11 Hazard Categories
-- ============================================================================

INSERT INTO public.countries (iso2, iso3, name) VALUES
  ('IN', 'IND', 'India')
ON CONFLICT (iso3) DO NOTHING;

INSERT INTO public.data_sources (code, name, organization, license, commercial_use_allowed, attribution_text, portal_url, notes) VALUES
  (
    'THINKHAZARD_GFDRR',
    'ThinkHazard!',
    'Global Facility for Disaster Reduction and Recovery (GFDRR / World Bank)',
    'CC BY (classified hazard levels); underlying raster layers subject to original provider terms',
    TRUE,
    'ThinkHazard! (GFDRR), classified hazard levels CC BY, https://thinkhazard.org',
    'https://thinkhazard.org',
    'District (ADM2) screening indicators across 11 hazard types (573 named Indian divisions). Underlying raw rasters are not redistributed.'
  ),
  (
    'WRI_AQUEDUCT_4',
    'WRI Aqueduct 4.0 Water Risk Atlas',
    'World Resources Institute (WRI)',
    'CC BY 4.0',
    TRUE,
    'World Resources Institute (WRI) Aqueduct 4.0 (CC BY 4.0), aqueduct.wri.org; Kuzma et al. (2023), doi:10.46830/writn.23.00061',
    'https://aqueduct.wri.org/water-risk-atlas',
    'India-extracted union of HydroBASINS Level 6, GADM, and WHYMAP (1,269 polygons; Baseline Annual Y2023M07D05).'
  ),
  (
    'WORLD_BANK_CCKP',
    'World Bank Climate Change Knowledge Portal (CCKP) API v1',
    'The World Bank Group',
    'CC BY 4.0 + World Bank Dataset Terms of Use',
    TRUE,
    'World Bank Climate Change Knowledge Portal (CC BY 4.0), cckpapi.worldbank.org',
    'https://climateknowledgeportal.worldbank.org',
    'Macro 0.25°-0.5° historical (CRU TS 4.09) & projected (CMIP6 SSP2-4.5) climate trends. Supplementary context only.'
  ),
  (
    'INDIA_LGD',
    'Local Government Directory (LGD)',
    'Ministry of Panchayati Raj, Government of India',
    'Government Open Data License – India (OGDL)',
    TRUE,
    'Local Government Directory (LGD), Ministry of Panchayati Raj, Govt. of India (08 Dec 2026)',
    'https://lgdirectory.gov.in',
    'Official 28 States, 8 Union Territories, 790 Districts, and 5,050 Urban Local Bodies.'
  )
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  license = EXCLUDED.license,
  attribution_text = EXCLUDED.attribution_text,
  notes = EXCLUDED.notes;

INSERT INTO public.climate_datasets (source_id, code, name, geographic_coverage, geographic_resolution, reference_period, last_updated, scale_type, methodology_notes)
SELECT id, 'TH_ADM2_SCREEN', 'ThinkHazard! Administrative Division Screening Levels (11 Hazards)', 'India (573 named ADM2 divisions via GAUL 2015)', 'District (ADM2)', 'ThinkHazard! v2020 screening baseline', '2020-06-30', 'Categorical (VLO/LOW/MED/HIG/no-data)', 'Do not merge directly with continuous Aqueduct scores or assume missing divisions are Low risk.'
FROM public.data_sources WHERE code = 'THINKHAZARD_GFDRR'
ON CONFLICT (code) DO UPDATE SET last_updated = EXCLUDED.last_updated;

INSERT INTO public.climate_datasets (source_id, code, name, geographic_coverage, geographic_resolution, reference_period, last_updated, scale_type, methodology_notes)
SELECT id, 'AQUEDUCT_V4_BASELINE', 'WRI Aqueduct 4.0 Baseline Annual Indicators (India)', 'India (1,269 spatial units across 427 HydroBASINS Level 6)', 'Sub-basin x Province x Aquifer (HydroBASINS Level 6)', 'Baseline annual (Y2023M07D05)', '2023-08-07', 'Continuous Raw + 0-5 Score + Category Label', 'Aqueduct 4.0 updates bws/bwd/iav/sev; gtd/rfr/cfr/drr carried from 3.0 per official data dictionary.'
FROM public.data_sources WHERE code = 'WRI_AQUEDUCT_4'
ON CONFLICT (code) DO UPDATE SET last_updated = EXCLUDED.last_updated;

INSERT INTO public.climate_datasets (source_id, code, name, geographic_coverage, geographic_resolution, reference_period, last_updated, scale_type, methodology_notes)
SELECT id, 'WB_CCKP_CLIMATOLOGY', 'World Bank CCKP CRU TS 4.09 & CMIP6 SSP2-4.5', 'India National', 'Country-level (0.25°-0.5° grid aggregate)', '1991-2020 baseline & 2040-2059 SSP2-4.5', '2025-01-01', 'Continuous (°C, mm/yr)', 'Supplementary macro climate trend context only.'
FROM public.data_sources WHERE code = 'WORLD_BANK_CCKP'
ON CONFLICT (code) DO NOTHING;

-- All 11 official ThinkHazard! hazard categories
INSERT INTO public.hazard_categories (code, name, tool1_field, is_climate_hazard, description) VALUES
  ('FL', 'River flood', 'hFlood', TRUE, 'Riverine inundation hazard'),
  ('UF', 'Urban flood', 'hFlood', TRUE, 'Pluvial / surface urban flooding hazard'),
  ('CF', 'Coastal flood', 'hSLR', TRUE, 'Coastal inundation / storm surge / sea-level rise hazard'),
  ('CY', 'Cyclone', 'hCyclone', TRUE, 'Tropical cyclone / extreme wind hazard'),
  ('DG', 'Water scarcity', 'hDrought', TRUE, 'Drought / physical water scarcity hazard'),
  ('EH', 'Extreme heat', 'hHeat', TRUE, 'Extreme heat hazard'),
  ('WF', 'Wildfire', NULL, TRUE, 'Wildfire hazard (note: ThinkHazard! often rates wildfire High at coarse resolution)'),
  ('LS', 'Landslide', NULL, TRUE, 'Rainfall- or earthquake-triggered landslide hazard'),
  ('EQ', 'Earthquake', NULL, FALSE, 'Seismic shaking hazard (non-climate geophysical)'),
  ('TS', 'Tsunami', NULL, FALSE, 'Coastal tsunami hazard (non-climate geophysical)'),
  ('VA', 'Volcano', NULL, FALSE, 'Volcanic hazard (non-climate geophysical)')
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  tool1_field = EXCLUDED.tool1_field,
  is_climate_hazard = EXCLUDED.is_climate_hazard;
