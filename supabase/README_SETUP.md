# Supabase Free Plan Setup (Phases 3–7)

This folder adds PostgreSQL + PostGIS spatial tables and a Supabase Edge Function to your **existing** Supabase project while staying completely within the **Supabase Free Plan** (500 MB DB limit, 500,000 Edge Function invocations/month, zero paid subscriptions).

## 1. Apply Database Migrations (PostgreSQL + PostGIS)

Open your Supabase Dashboard → **SQL Editor** and run these three files in order:

1. `supabase/migrations/001_geospatial_climate_schema.sql` — Enables `postgis`, creates modular admin/climate/boundary tables with `GIST` spatial indexes, creates `match_location_and_hazards()` RPC, and sets read-only `authenticated` RLS policies (leaving Supabase Auth untouched).
2. `supabase/migrations/002_seed_climate_metadata_and_thinkhazard.sql` — Seeds `countries`, `data_sources` (ThinkHazard! CC BY, WRI Aqueduct 4.0 CC BY 4.0, World Bank CCKP CC BY 4.0, India LGD OGDL), `climate_datasets`, and `hazard_categories`.
3. `supabase/migrations/003_seed_india_lgd_admin.sql` — Seeds all **28 States**, **8 Union Territories**, **790 LGD Districts**, and preserved ThinkHazard! reference indicators (~75 KB total).

*(Optional: If you later import India-clipped WRI Aqueduct 4.0 HydroBASINS Level 6 GeoJSON/Shapefile data into `public.aqueduct_basins`, use `ST_SimplifyPreserveTopology` so your database stays well below the 500 MB Free limit.)*

## 2. Deploy the Edge Function (Server-Side ThinkHazard! + PostGIS Lookup)

Using the Supabase CLI (no new keys or paid tier needed):

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase functions deploy location-hazard-lookup
```

The Edge Function uses Supabase's built-in `SUPABASE_URL` and `SUPABASE_ANON_KEY` runtime environment variables and forwards the authenticated user's JWT. **Never** place service-role keys in frontend code or `.env`.

## 3. Graceful Fallback Before Deployment

Until `location-hazard-lookup` is deployed, the frontend automatically runs in `local-hybrid-fallback` mode:
- **Primary Geography**: All 7,889 India LGD + supplementary entries work offline.
- **Specific Plant / Site Location**: Photon OSM autocomplete works with caching, rate limiting, and `© OpenStreetMap contributors (ODbL)` attribution.
- **Climate Hazards**: Matches the 16 preserved `HAZ_LOC` districts + live World Bank CCKP macro trend context (`CC BY 4.0`), and explicitly marks all other districts & WRI Aqueduct as **`Data unavailable`** (never fabricating data).
