import rawData from './indiaGeography.json';

export type IndiaGeoKind = 'State' | 'Union Territory' | 'District' | 'City / Town';

export interface IndiaGeographyItem {
  id: string;
  kind: IndiaGeoKind;
  name: string;
  district: string;
  state: string;
  displayValue: string;
  subtitle: string;
  searchText: string;
  lgdCode?: string;
  source: 'LGD' | 'Supplemental';
}

interface RawIndiaGeographyJson {
  meta: {
    source: string;
    stateCount: number;
    utCount: number;
    districtCount: number;
    cityCount: number;
    lgdUlbCount: number;
    supplementaryCityCount: number;
  };
  states: [string, string, 'State' | 'UT'][];
  districts: [string, string, string][];
  cities: [string, string, string, 'lgd' | 'csc', string][];
}

const data = rawData as unknown as RawIndiaGeographyJson;

export const INDIA_GEOGRAPHY_META = data.meta;

function buildIndiaGeographyList(): IndiaGeographyItem[] {
  const items: IndiaGeographyItem[] = [];

  for (const [code, name, kindCode] of data.states) {
    const kind: IndiaGeoKind = kindCode === 'UT' ? 'Union Territory' : 'State';
    items.push({
      id: `st-${code}`,
      kind,
      name,
      district: '',
      state: name,
      displayValue: name,
      subtitle: `${kind} · India (LGD ${code})`,
      searchText: `${name} ${kind} india`.toLowerCase(),
      lgdCode: code,
      source: 'LGD',
    });
  }

  for (const [code, name, state] of data.districts) {
    const displayValue = `${name} District, ${state}`;
    items.push({
      id: `dt-${code}`,
      kind: 'District',
      name,
      district: name,
      state,
      displayValue,
      subtitle: `District · ${state}, India (LGD ${code})`,
      searchText: `${name} district ${state} india`.toLowerCase(),
      lgdCode: code,
      source: 'LGD',
    });
  }

  data.cities.forEach(([name, district, state, src, code], idx) => {
    const displayValue = district
      ? `${name}, ${district}, ${state}`
      : `${name}, ${state}`;
    const subtitle = district
      ? `${district} District, ${state}`
      : `${state}, India`;
    items.push({
      id: src === 'lgd' && code ? `ulb-${code}` : `ct-${idx}`,
      kind: 'City / Town',
      name,
      district,
      state,
      displayValue,
      subtitle,
      searchText: `${name} ${district} ${state} india`.toLowerCase(),
      lgdCode: code || undefined,
      source: src === 'lgd' ? 'LGD' : 'Supplemental',
    });
  });

  return items;
}

export const INDIA_GEOGRAPHY_LIST: IndiaGeographyItem[] = buildIndiaGeographyList();
