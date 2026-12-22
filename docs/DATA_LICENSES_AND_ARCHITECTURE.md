# Data Licensing, Usage Policies, and Free Architecture Verification

Verified prior to Phase 2 implementation (all services below require **$0 billing / no paid API keys**):

## 1. Geocoding & Autocomplete Providers

| Provider | Role | Policy / Terms Verified | Implementation Safeguards |
| :--- | :--- | :--- | :--- |
| **India Local Government Directory (LGD)** + `country-state-city` | Primary Geography offline dropdown (States, UTs, Districts, Cities/Towns) | Government Open Data License – India (OGDL) | Bundled locally (`7,889` entries); zero runtime API calls. |
| **Photon** (`https://photon.komoot.io/api/`) | Free OSM-based search-as-you-type autocomplete | Apache 2.0 software; ODbL OSM data. Public Komoot server is fair-use only with no SLA; high-volume commercial apps must self-host. | `>= 3` chars minimum, `450ms` debounce, `1100ms` min request interval, session cache, India bbox bias, `AbortController`, and env-configurable endpoint (`VITE_PHOTON_ENDPOINT`) for self-hosting. |
| **OSM Nominatim** (`nominatim.openstreetmap.org`) | **NOT used on public server for autocomplete** | OSMF Nominatim Usage Policy explicitly forbids auto-complete / type-ahead on `nominatim.openstreetmap.org` and restricts heavy commercial use. | Public `nominatim.openstreetmap.org` is excluded from autocomplete. Optional `custom-nominatim` provider is only enabled if a self-hosted `VITE_NOMINATIM_ENDPOINT` is configured. |

Required attribution whenever OSM-derived coordinates/suggestions are displayed: `© OpenStreetMap contributors (ODbL)`.

---

## 2. Climate Hazard & Supplementary Datasets (For Phases 5–8)

| Dataset | Software / Indicator License | Underlying Data Licensing & Commercial Status | Limitations & Compliance Rule |
| :--- | :--- | :--- | :--- |
| **ThinkHazard! (GFDRR)** | Software: `GPL-3.0`; Text: `CC BY-SA`; Classified hazard levels (`VLO`/`LOW`/`MED`/`HIG`): `CC BY` (commercial use allowed with attribution) | **Original provider terms apply per layer.** E.g., `FL-GLOBAL-FATHOM` (GFDRR/Fathom), `CY-ASIA-IF` (Impact Forecasting / Aon), `DR-GLOBAL-IVM-WCI` (IVM/VU Amsterdam), `EH-GLOBAL-VITO` (World Bank/VITO). | Do **not** bulk-scrape or redistribute raw third-party hazard rasters. Use only CC-BY classified division levels with GFDRR/ThinkHazard! attribution via server-side Edge Function (live browser requests lack CORS headers). |
| **WRI Aqueduct 4.0** | Core Aqueduct 4.0 data & indicators: `CC BY 4.0` (commercial use allowed with attribution) | Third-party basemaps carry separate terms. | Requires explicit WRI Aqueduct 4.0 attribution + Kuzma et al. (2023) citation. Must be clipped to India-only HydroBASINS for Supabase Free plan (`500 MB` limit). |
| **World Bank CCKP API v1** (`cckpapi.worldbank.org`) | `CC BY 4.0` + World Bank Dataset Terms of Use (commercial use allowed with attribution) | Dataset-specific exceptions may apply; World Bank mediation/UNCITRAL arbitration terms apply. | Sub-national / 0.25°–0.5° resolution; must not be merged into ThinkHazard! categorical scales without documented methodology. |
| **Open-Meteo Flood API** | Data `CC BY 4.0`, code `AGPLv3` | **Free tier is strictly non-commercial.** | **Excluded** from this platform because free tier prohibits commercial use. |
