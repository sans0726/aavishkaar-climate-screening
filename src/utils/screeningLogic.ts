import {
  HAZ_LOC,
  QUESTIONS_A,
  QUESTIONS_B,
  QUESTIONS_C1,
  QUESTIONS_C2,
  REG,
  REG_META,
} from '../data/screeningData';

export type AnswerVal = 'yes' | 'no' | 'unk';
export type MatVal = 'Y' | 'N' | 'U' | null;
export type ClassCode = 'ce' | 'cp' | 'cs' | 'cpcs' | 'cn' | 'pending' | 'inprog' | 'none';
export type FlagVal = 'green' | 'amber' | 'red' | null;

export interface HazardsState {
  hFlood: boolean;
  hDrought: boolean;
  hHeat: boolean;
  hCyclone: boolean;
  hSLR: boolean;
  hazardLoc: string;
}

export interface ScreeningState {
  company: string;
  sector: string;
  geography: string;
  sectorRef: string;
  bizmodel: string;
  eu: string;
  completedby: string;
  date: string;
  answers: Record<string, AnswerVal>;
  notes: Record<string, string>;
  matB: MatVal;
  matC: MatVal;
  hazards: HazardsState;
  manualClass: ClassCode | null;
  rationale: string;
  rationaleEdited: boolean;
  metric: string;
  metricbasis: string;
  currentFlag: FlagVal;
  manualFlag: boolean;
  prepName: string;
  prepDate: string;
  revName: string;
  revDate: string;
  confirmed: '' | 'Yes' | 'No';
}

export const QA = ['A1', 'A2', 'A3'];
export const QX = ['A1', 'A2'];
export const QB = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6'];
export const QC = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10'];
export const ALL_Q = [...QA, ...QB, ...QC];

const ALL_Q_DEFS = [...QUESTIONS_A, ...QUESTIONS_B, ...QUESTIONS_C1, ...QUESTIONS_C2];

export function qLabel(q: string): string {
  const def = ALL_Q_DEFS.find((d) => d.id === q);
  return def ? def.label : q;
}

export function qTextOf(q: string): string {
  const def = ALL_Q_DEFS.find((d) => d.id === q);
  return def ? def.text : q;
}

export const QSHORT: Record<string, string> = {
  A1: 'an activity on the Fund or KfW exclusion list',
  A2: 'a Category A project (incl. destruction of HCV / protected areas)',
  A3: 'a proposed climate exclusion (pending approval)',
  B1: 'products or services that directly reduce GHG emissions',
  B2: 'enabling renewable-energy generation or adoption',
  B3: 'electrification / lower-carbon technology',
  B4: 'energy or resource efficiency, recycling or circularity',
  B5: 'climate adaptation and resilience',
  B6: 'climate-smart agriculture or resilient livelihoods',
  C1: 'operations or assets in hazard-exposed locations',
  C2: 'dependence on climate-sensitive agricultural or natural-resource inputs',
  C3: 'supply chain in climate-vulnerable geographies',
  C4: 'a climate-exposed workforce',
  C5: 'women or informal workers in climate-exposed roles',
  C6: 'a sector in active low-carbon technology transition',
  C7: 'dependence on fossil fuels or carbon-intensive energy',
  C8: 'climate-related regulation affecting costs or the business model',
  C9: 'EU / climate-committed buyer requirements',
  C10: 'technology substitution risk',
};

export function computeAutoClass(state: ScreeningState): ClassCode {
  const { answers, matB, matC } = state;
  if (QX.some((q) => answers[q] === 'yes')) return 'ce';
  const bYes = QB.some((q) => answers[q] === 'yes');
  const cYes = QC.some((q) => answers[q] === 'yes');
  const cp = bYes && matB === 'Y';
  const cs = cYes && matC === 'Y';
  const pendB = bYes && matB !== 'Y' && matB !== 'N';
  const pendC = cYes && matC !== 'Y' && matC !== 'N';
  if (pendB || pendC) return 'pending';
  if (cp && cs) return 'cpcs';
  if (cp) return 'cp';
  if (cs) return 'cs';
  if (Object.keys(answers).length === 0) return 'none';
  const all = ALL_Q.every((q) => Boolean(answers[q]));
  return all ? 'cn' : 'inprog';
}

export function getEffectiveClass(state: ScreeningState): ClassCode {
  return state.manualClass || computeAutoClass(state);
}

export function getUnknownList(state: ScreeningState): { ref: string; text: string; qid: string }[] {
  const { answers, matB, matC } = state;
  const out = ALL_Q.filter((q) => answers[q] === 'unk').map((q) => ({
    ref: qLabel(q),
    text: qTextOf(q),
    qid: q,
  }));
  if (QB.some((q) => answers[q] === 'yes') && matB === 'U') {
    out.push({
      ref: 'B-mat',
      text: 'Whether the climate-positive activity is material to the business model',
      qid: 'matB',
    });
  }
  if (QC.some((q) => answers[q] === 'yes') && matC === 'U') {
    out.push({
      ref: 'C-mat',
      text: 'Whether the flagged physical / transition exposure is material',
      qid: 'matC',
    });
  }
  return out;
}

export function getSuggestedLabel(state: ScreeningState): string {
  const bYes = QB.some((q) => state.answers[q] === 'yes');
  const cYes = QC.some((q) => state.answers[q] === 'yes');
  const parts: string[] = [];
  if (bYes && state.matB !== 'N') parts.push('Climate-Positive');
  if (cYes && state.matC !== 'N') parts.push('Climate-Sensitive');
  return parts.join(' + ');
}

export function propItemsText(state: ScreeningState): string[] {
  if (state.answers.A3 !== 'yes') return [];
  const note = (state.notes.A3 || '').trim();
  return [note || 'proposed climate exclusion (E1–E4) — details not recorded'];
}

const listJoin = (a: string[]): string =>
  a.length <= 1 ? a[0] || '' : a.slice(0, -1).join('; ') + ' and ' + a[a.length - 1];

export function getHazardLabels(hazards: HazardsState): string[] {
  const list: string[] = [];
  if (hazards.hFlood) list.push('Flooding');
  if (hazards.hDrought) list.push('Drought / water stress');
  if (hazards.hHeat) list.push('Extreme heat');
  if (hazards.hCyclone) list.push('Cyclone');
  if (hazards.hSLR) list.push('Sea-level rise / salinity');
  return list;
}

export function draftRationale(state: ScreeningState, cls: ClassCode): string {
  const { answers, notes, matB, matC, hazards, metric, metricbasis } = state;
  const out: string[] = [];
  const yesOf = (qs: string[]) => qs.filter((q) => answers[q] === 'yes');
  const noteOf = (q: string) => (notes[q] || '').trim();

  const hz = getHazardLabels(hazards).map((s) => s.toLowerCase());
  const phys = yesOf(['C1', 'C2', 'C3', 'C4', 'C5']).map(
    (q) =>
      QSHORT[q] +
      (q === 'C1' && hz.length
        ? ` (${hz.join(', ')}${hazards.hazardLoc ? ' — ' + hazards.hazardLoc : ''})`
        : '') +
      ` [${qLabel(q)}]`
  );
  const trans = yesOf(['C6', 'C7', 'C8', 'C9', 'C10']).map((q) => `${QSHORT[q]} [${qLabel(q)}]`);
  const pos = yesOf(QB).map((q) => `${QSHORT[q]} [${q}]`);
  const effCP = cls === 'cp' || cls === 'cpcs';
  const effCS = cls === 'cs' || cls === 'cpcs';

  if (cls === 'ce') {
    const trig = [
      ...(answers.A1 === 'yes' ? [QSHORT.A1 + ' [A1]' + (noteOf('A1') ? ' — ' + noteOf('A1') : '')] : []),
      ...(answers.A2 === 'yes' ? [QSHORT.A2 + ' [A2]' + (noteOf('A2') ? ' — ' + noteOf('A2') : '')] : []),
    ];
    out.push(
      `Climate-Excluded: exclusion trigger identified — ${listJoin(trig)}. Screening stopped and escalated to Head – Impact & ESG.`
    );
    return out.join(' ');
  }

  if (effCP) {
    out.push(
      `Climate-Positive: the business makes a material climate contribution through ${listJoin(pos)}.${
        metric
          ? ` Proposed climate-impact metric: ${metric}${metricbasis ? ' (' + metricbasis + ')' : ''}, to be validated at ESDD.`
          : ' The carbon-avoided / climate-impact metric is to be identified and validated at ESDD.'
      }`
    );
  }
  if (effCS) {
    const parts: string[] = [];
    if (phys.length) parts.push(`physical risk — ${listJoin(phys)}`);
    if (trans.length) parts.push(`transition risk — ${listJoin(trans)}`);
    out.push(`Climate-Sensitive: material exposure to ${parts.join('; and to ')}.`);
  }
  if (cls === 'cn') {
    out.push(
      'Climate-Neutral: no exclusion trigger, no material climate-positive contribution and no material physical or transition risk exposure identified at screening.'
    );
  }
  if (!effCP && pos.length && matB === 'N') {
    out.push(`Climate-positive features noted (${listJoin(pos)}) were judged incidental to the business model.`);
  }
  if (!effCS && (phys.length || trans.length) && matC === 'N') {
    out.push(`Exposures noted (${listJoin([...phys, ...trans])}) were judged not material at screening.`);
  }
  if ((effCS && !effCP) || cls === 'cpcs') {
    out.push('Risk ratings to be developed at IRC (Tool 2) and to inform the ESDD climate scope at IC1.');
  } else if (cls === 'cn' || cls === 'cp') {
    out.push('A light-touch climate ESDD module applies.');
  }
  const pe = propItemsText(state);
  if (pe.length) {
    out.push(`Proposed climate exclusion flagged for escalation (pending policy approval): ${pe.join('; ')}.`);
  }
  const g = getUnknownList(state);
  if (g.length) {
    out.push(`Provisional: ${g.length} information gap(s) to resolve before or at IRC (${g.map((x) => x.ref).join(', ')}).`);
  }
  return out.join(' ');
}

export function getAutoFlag(cls: ClassCode): FlagVal {
  const flagMap: Record<ClassCode, FlagVal> = {
    ce: 'red',
    cp: 'green',
    cs: 'amber',
    cpcs: 'amber',
    cn: 'green',
    none: null,
    inprog: null,
    pending: null,
  };
  return flagMap[cls];
}

export const FLAG_TEXT: Record<Exclude<FlagVal, null>, string> = {
  green: '🟢 GREEN — Proceed; light-touch climate ESDD module',
  amber: '🟡 AMBER — Proceed; enhanced climate ESDD scope required',
  red: '🔴 RED — STOP; exclusion trigger',
};

export function buildClipboardSummary(state: ScreeningState): string {
  const cls = getEffectiveClass(state);
  const names: Record<ClassCode, string> = {
    ce: 'Climate-Excluded',
    cp: 'Climate-Positive',
    cs: 'Climate-Sensitive',
    cpcs: 'Climate-Positive + Climate-Sensitive',
    cn: 'Climate-Neutral',
    pending: 'Pending materiality confirmation (' + getSuggestedLabel(state) + ')',
    inprog: 'In progress',
    none: 'Not started',
  };
  const effectiveFlag = state.manualFlag ? state.currentFlag : getAutoFlag(cls) || state.currentFlag;
  const flag = effectiveFlag ? FLAG_TEXT[effectiveFlag] : '—';
  const hz = getHazardLabels(state.hazards);
  const gaps = getUnknownList(state);
  const lines = [
    'TOOL 1 — CLIMATE SCREENING SUMMARY (for Screening Memo)',
    `Company: ${state.company || '—'} | Sector: ${state.sector || '—'} | Geography: ${state.geography || '—'}`,
    `Classification: ${names[cls] || '—'}${gaps.length ? ' (provisional)' : ''}`,
    `Flag: ${flag}`,
    state.answers.A3 === 'yes'
      ? `Proposed climate exclusion flagged (pending approval): ${propItemsText(state).join('; ')}`
      : '',
    `Rationale: ${state.rationale || '—'}`,
    hz.length
      ? `Physical hazards flagged: ${hz.join(', ')}${state.hazards.hazardLoc ? ' — ' + state.hazards.hazardLoc : ''}`
      : '',
    cls === 'cp' || cls === 'cpcs'
      ? `Proposed climate-impact metric: ${state.metric || '—'} (basis: ${state.metricbasis || '—'})`
      : '',
    `Information gaps to carry into Tool 2 / IRC (${gaps.length}):` +
      (gaps.length ? '\n' + gaps.map((g, i) => `  ${i + 1}. ${g.ref} — ${g.text}`).join('\n') : ' none'),
    `Prepared by: ${state.prepName || '—'} ${state.prepDate}`,
  ].filter(Boolean);
  return lines.join('\n');
}

export function formatRegDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function isRegOverdue(): boolean {
  return new Date() > new Date(REG_META.nextReview + 'T23:59:59');
}

export function getRegTitle(id: string): string {
  return REG.find((r) => r.id === id)?.name || '';
}

export function getHazardApplyValues(index: number): Partial<HazardsState> | null {
  const h = HAZ_LOC[index];
  if (!h) return null;
  return {
    hFlood: [h.r, h.u, h.co].includes('H'),
    hDrought: h.w === 'H',
    hHeat: h.he === 'H',
    hCyclone: h.cy === 'H',
    hSLR: h.co === 'H',
    hazardLoc: h.n.replace(/ \(.*\)$/, ''),
  };
}
