import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const geo = require('../src/data/indiaGeography.json');

// Curated ThinkHazard! district IDs preserved from src/data/screeningData.ts HAZ_LOC
const THINKHAZARD_INDIA_REFS = [
  { state: 'Tamil Nadu', district: 'Coimbatore', code: '17867', url: 'https://thinkhazard.org/en/report/17867-india-tamil-nadu-coimbatore', r: 'L', u: 'L', co: 'NO_DATA', cy: 'H', w: 'M', he: 'H' },
  { state: 'Punjab', district: 'Ludhiana', code: '17830', url: 'https://thinkhazard.org/en/report/17830-india-punjab-ludhiana', r: 'H', u: 'M', co: 'NO_DATA', cy: 'VL', w: 'H', he: 'H' },
  { state: 'Bihar', district: 'Patna', code: '17619', url: 'https://thinkhazard.org/en/report/17619-india-bihar-patna', r: 'H', u: 'H', co: 'NO_DATA', cy: 'L', w: 'H', he: 'H' },
  { state: 'Bihar', district: 'Muzaffarpur', code: '17613', url: 'https://thinkhazard.org/en/report/17613-india-bihar-muzaffarpur', r: 'H', u: 'M', co: 'NO_DATA', cy: 'VL', w: 'H', he: 'H' },
  { state: 'Gujarat', district: 'Surat', code: '17649', url: 'https://thinkhazard.org/en/report/17649-india-gujarat-surat', r: 'M', u: 'L', co: 'H', cy: 'H', w: 'M', he: 'H' },
  { state: 'Maharashtra', district: 'Pune', code: '17776', url: 'https://thinkhazard.org/en/report/17776-india-maharashtra-pune', r: 'L', u: 'L', co: 'NO_DATA', cy: 'H', w: 'M', he: 'H' },
  { state: 'Maharashtra', district: 'Nashik', code: '17773', url: 'https://thinkhazard.org/en/report/17773-india-maharashtra-nashik', r: 'L', u: 'L', co: 'NO_DATA', cy: 'H', w: 'M', he: 'H' },
  { state: 'Tamil Nadu', district: 'Kancheepuram', code: '70244', url: 'https://thinkhazard.org/en/report/70244-india-tamil-nadu-kancheepuram', r: 'H', u: 'L', co: 'H', cy: 'H', w: 'H', he: 'H' },
  { state: 'Haryana', district: 'Gurugram', code: '17657', url: 'https://thinkhazard.org/en/report/17657-india-haryana-gurgaon', r: 'M', u: 'L', co: 'NO_DATA', cy: 'VL', w: 'H', he: 'H' },
];

const esc = (s) => String(s).replace(/'/g, "''");

const lines = [
  '-- Generated from official India LGD (08 Dec 2026) + preserved ThinkHazard! references',
  '-- Compact footprint (<1 MB) for Supabase Free Plan (500 MB limit)',
  '',
  'INSERT INTO public.states_uts (country_id, lgd_code, name, kind)',
  'SELECT c.id, v.lgd_code, v.name, v.kind',
  'FROM public.countries c',
  'CROSS JOIN (VALUES',
];

const stateRows = geo.states.map(
  ([code, name, kind]) =>
    `  ('${esc(code)}', '${esc(name)}', '${kind === 'UT' ? 'Union Territory' : 'State'}')`
);
lines.push(stateRows.join(',\n'));
lines.push(
  ') AS v(lgd_code, name, kind)',
  "WHERE c.iso3 = 'IND'",
  'ON CONFLICT (country_id, name) DO UPDATE SET lgd_code = EXCLUDED.lgd_code;',
  ''
);

lines.push(
  'INSERT INTO public.districts (state_ut_id, lgd_code, name)',
  'SELECT s.id, v.lgd_code, v.name',
  'FROM (VALUES'
);
const distRows = geo.districts.map(
  ([code, name, state]) => `  ('${esc(code)}', '${esc(name)}', '${esc(state)}')`
);
lines.push(distRows.join(',\n'));
lines.push(
  ') AS v(lgd_code, name, state_name)',
  'JOIN public.states_uts s ON LOWER(s.name) = LOWER(v.state_name)',
  'ON CONFLICT (state_ut_id, name) DO UPDATE SET lgd_code = EXCLUDED.lgd_code;',
  ''
);

// Update preserved ThinkHazard! codes and seed baseline indicators
for (const ref of THINKHAZARD_INDIA_REFS) {
  lines.push(
    `UPDATE public.districts d SET thinkhazard_code = '${ref.code}', thinkhazard_url = '${ref.url}'`,
    `FROM public.states_uts s WHERE d.state_ut_id = s.id AND LOWER(s.name) = LOWER('${esc(ref.state)}') AND LOWER(d.name) = LOWER('${esc(ref.district)}');`
  );
  const pairs = [
    ['FL', ref.r],
    ['UF', ref.u],
    ['CF', ref.co],
    ['CY', ref.cy],
    ['DG', ref.w],
    ['EH', ref.he],
  ];
  for (const [cat, lvl] of pairs) {
    lines.push(
      'INSERT INTO public.hazard_indicators (dataset_id, hazard_category_id, admin_level, country_id, state_ut_id, district_id, location_label, raw_level, normalized_level, reference_period, last_updated, report_url)',
      `SELECT cd.id, hc.id, 'district', s.country_id, s.id, d.id, '${esc(ref.district + ', ' + ref.state)}', '${lvl}', '${lvl}', '2026-09-23 baseline', '2026-09-23', '${ref.url}'`,
      'FROM public.climate_datasets cd, public.hazard_categories hc, public.districts d JOIN public.states_uts s ON s.id = d.state_ut_id',
      `WHERE cd.code = 'TH_ADM2_SCREEN' AND hc.code = '${cat}' AND LOWER(s.name) = LOWER('${esc(ref.state)}') AND LOWER(d.name) = LOWER('${esc(ref.district)}')`,
      'ON CONFLICT (dataset_id, hazard_category_id, admin_level, location_label) DO NOTHING;'
    );
  }
}

const outPath = path.resolve('supabase/migrations/003_seed_india_lgd_admin.sql');
fs.writeFileSync(outPath, lines.join('\n') + '\n', 'utf8');
console.log('Generated', outPath, 'bytes:', fs.statSync(outPath).size);
