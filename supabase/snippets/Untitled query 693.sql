
CREATE OR REPLACE FUNCTION public.get_aqueduct_basin_by_point(
    p_longitude double precision,
    p_latitude double precision
)
RETURNS TABLE (
    aqid integer,
    country text,
    state text,
    area_km2 double precision,

    bws_raw double precision,
    bws_score double precision,
    bws_cat integer,
    bws_label text,

    bwd_raw double precision,
    bwd_score double precision,
    bwd_cat integer,
    bwd_label text,

    iav_raw double precision,
    iav_score double precision,
    iav_cat integer,
    iav_label text,

    sev_raw double precision,
    sev_score double precision,
    sev_cat integer,
    sev_label text,

    gtd_raw double precision,
    gtd_score double precision,
    gtd_cat integer,
    gtd_label text,

    rfr_raw double precision,
    rfr_score double precision,
    rfr_cat integer,
    rfr_label text,

    cfr_raw double precision,
    cfr_score double precision,
    cfr_cat integer,
    cfr_label text,

    drr_raw double precision,
    drr_score double precision,
    drr_cat integer,
    drr_label text,

    reference_period text,
    last_updated date
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
    SELECT
        b.aqid,
        b.name_0::text,
        b.name_1,
        b.area_km2,

        b.bws_raw, b.bws_score, b.bws_cat, b.bws_label,
        b.bwd_raw, b.bwd_score, b.bwd_cat, b.bwd_label,
        b.iav_raw, b.iav_score, b.iav_cat, b.iav_label,
        b.sev_raw, b.sev_score, b.sev_cat, b.sev_label,
        b.gtd_raw, b.gtd_score, b.gtd_cat, b.gtd_label,
        b.rfr_raw, b.rfr_score, b.rfr_cat, b.rfr_label,
        b.cfr_raw, b.cfr_score, b.cfr_cat, b.cfr_label,
        b.drr_raw, b.drr_score, b.drr_cat, b.drr_label,

        b.reference_period,
        b.last_updated

    FROM public.aqueduct_basins AS b

    WHERE
        p_longitude BETWEEN -180 AND 180
        AND p_latitude BETWEEN -90 AND 90
        AND b.geom IS NOT NULL
        AND ST_Intersects(
            b.geom,
            ST_SetSRID(
                ST_MakePoint(p_longitude, p_latitude),
                4326
            )
        )

    ORDER BY b.area_km2 ASC
    LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION
public.get_aqueduct_basin_by_point(double precision, double precision)
TO authenticated;
