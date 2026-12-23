SELECT 'states_uts' AS table_name, COUNT(*) AS total FROM public.states_uts
UNION ALL
SELECT 'districts', COUNT(*) FROM public.districts
UNION ALL
SELECT 'cities_towns', COUNT(*) FROM public.cities_towns
UNION ALL
SELECT 'thinkhazard_divisions', COUNT(*) FROM public.thinkhazard_divisions
UNION ALL
SELECT 'thinkhazard_classifications', COUNT(*) FROM public.thinkhazard_classifications
UNION ALL
SELECT 'lgd_thinkhazard_map', COUNT(*) FROM public.lgd_thinkhazard_map
UNION ALL
SELECT 'aqueduct_basins', COUNT(*) FROM public.aqueduct_basins;