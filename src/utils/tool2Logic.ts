import {
  TOOL2_CAT_LABEL,
  TOOL2_HAZARDS,
  TOOL2_JQ,
  TOOL2_SECTORS,
  TOOL2_THRESHOLDS,
  TOOL2_WTFULL,
  Tool2AcType,
  Tool2CatCode,
  Tool2HazardKey,
  Tool2OppDimKey,
  Tool2QuestionItem,
  Tool2SectorKey,
  Tool2T1Class,
  mapTool1SectorToTool2Key,
} from '../data/tool2Data';
import {
  ClassCode,
  LocationGeoMeta,
  ScreeningState,
  formatMetricLine,
  getEffectiveClass,
  getNormalizedMetrics,
} from './screeningLogic';
import type { HazardLookupResponse } from '../services/hazardLookup';

export type Tool2AnswerVal = 'Y' | 'N' | 'U' | '';
export type Tool2OppVal = 'Y' | 'P' | 'N' | null;
export type Tool2HazardRating = 'HIGH' | 'MED' | 'LOW' | 'NA' | 'UNK' | '';
export type Tool2RiskLevel = 'HIGH' | 'MED' | 'LOW';
export type Tool2FlagVal = 'GREEN' | 'AMBER' | 'RED' | null;
export type Tool2CtrlVal = 'Y' | 'N' | 'U' | '';

export interface Tool2Geo {
  id: number;
  name: string;
  share: string;
  basis: 'Revenue' | 'Assets' | 'Sourcing' | 'Workforce';
  ctrl: Tool2CtrlVal;
  role?: 'primary' | 'site' | 'additional';
  lat?: number | null;
  lng?: number | null;
  geoMeta?: LocationGeoMeta | null;
  siteLocation?: string;
  siteGeoMeta?: LocationGeoMeta | null;
  fromTool1?: boolean;
}

export interface Tool2ThinkHazardCategorySnapshot {
  key: string;
  label: string;
  rating: string;
  source: string;
  isBroaderGeography?: boolean;
}

export interface Tool2ThinkHazardSnapshot {
  matchedDistrict: string | null;
  matchType?: string;
  divisionCode?: number | null;
  reportUrl: string | null;
  lastUpdated: string;
  geographicResolution: string;
  categories: Tool2ThinkHazardCategorySnapshot[];
}

export interface Tool2AqueductIndicatorSnapshot {
  key: string;
  label: string;
  raw: number | null;
  score: number | null;
  cat: number | null;
  labelText: string | null;
}

export interface Tool2AqueductSnapshot {
  status: string;
  aqid?: number | null;
  string_id?: string;
  name_1?: string;
  area_km2?: number | null;
  resolution?: string;
  reference_period?: string;
  last_updated?: string;
  license?: string;
  attribution?: string;
  url?: string;
  queryLat?: number | null;
  queryLng?: number | null;
  indicators: Tool2AqueductIndicatorSnapshot[];
}

export interface Tool2GeoSrcEntry {
  src: string;
  note: string;
}

export interface Tool2Trigger {
  level: 1 | 2 | 3;
  label: string;
  evidenced: boolean;
  src: 'geo' | 'q';
}

export interface Tool2RatingAssessment {
  rating: Tool2RiskLevel | null;
  trig: Tool2Trigger[];
  adj: string[];
  unk: number;
  jYes: string[];
  stepped: boolean;
}

export interface Tool2Gap {
  key: string;
  ref: string;
  area: string;
  text: string;
  mat: 'High' | 'Medium' | 'Low';
}

export interface Tool2BcqItem {
  cls: 'always' | 'p4' | 'p2' | 'p3' | 'cp' | 'gap';
  text: string;
}

export interface Tool2State {
  tool1AssessmentId: string | null;
  company: string;
  sectorKey: Tool2SectorKey | '';
  tool1SectorLabel: string;
  date: string;
  t1Class: Tool2T1Class | null;
  bizmodel: string;
  geos: Tool2Geo[];
  geoCounter: number;
  geoRatings: Record<number, Record<Tool2HazardKey, Tool2HazardRating>>;
  geoAC: Record<string, Tool2AcType>;
  geoSrc: Record<string, Tool2GeoSrcEntry>;
  answers: Record<string, Tool2AnswerVal>;
  notes: Record<string, string>;
  num: Record<string, string>;
  ev: Record<string, boolean>;
  qo: Record<string, 'Y' | 'P' | 'N'>;
  physOv: Tool2RiskLevel | null;
  transOv: Tool2RiskLevel | null;
  physRat: string;
  transRat: string;
  oppState: Record<Tool2OppDimKey, Tool2OppVal>;
  oppNotes: Record<Tool2OppDimKey, string>;
  oppOv: Tool2OppVal;
  oppOvManual: boolean;
  cpMetric: string;
  cpBasis: string;
  oppSum: string;
  catFinal: Tool2CatCode | null;
  catManual: boolean;
  catRat: string;
  // IRC editable fields
  ircPhysNote: string;
  ircTransNote: string;
  ircOppNote: string;
  ircCatNote: string;
  esddNotes: string;
  gapNotes: Record<string, string>;
  prepName: string;
  prepDate: string;
  revName: string;
  revDate: string;
  // Metadata showing what was imported from Tool 1
  importedSummary?: string[];
  transferredHazardSummary?: string;
  transferredThinkHazard?: Tool2ThinkHazardSnapshot | null;
  transferredAqueduct?: Tool2AqueductSnapshot | null;
}

const HORD: Record<Tool2HazardRating, number> = {
  HIGH: 3,
  MED: 2,
  LOW: 1,
  NA: 0,
  UNK: 0,
  '': 0,
};

const LVL: Record<number, Tool2RiskLevel> = { 3: 'HIGH', 2: 'MED', 1: 'LOW' };
const WTN: Record<'H' | 'M' | 'L', 1 | 2 | 3> = { H: 3, M: 2, L: 1 };

export function qText(it: Tool2QuestionItem): string {
  return it.num ? it.q.replace('{thr}', String(TOOL2_THRESHOLDS[it.num.key])) : it.q;
}

export function numRule(it: Tool2QuestionItem): string {
  if (!it.num) return '';
  const t = TOOL2_THRESHOLDS[it.num.key];
  return it.num.op === '>' ? `Yes if > ${t}${it.num.unit}` : `Yes if ≥ ${t}${it.num.unit}`;
}

export function findTool2Item(ref: string): Tool2QuestionItem | null {
  const j = TOOL2_JQ.find((x) => x.ref === ref);
  if (j) return j;
  for (const key of Object.keys(TOOL2_SECTORS) as Tool2SectorKey[]) {
    const sec = TOOL2_SECTORS[key];
    for (const part of ['phys', 'trans'] as const) {
      const hit = sec[part].find((x) => x.ref === ref);
      if (hit) return hit;
    }
  }
  return null;
}

export function deriveNumericAnswer(
  it: Tool2QuestionItem,
  rawVal: string
): 'Y' | 'N' | null {
  if (!it.num || rawVal === '' || rawVal == null) return null;
  const v = parseFloat(rawVal);
  if (Number.isNaN(v)) return null;
  const t = TOOL2_THRESHOLDS[it.num.key];
  const yes = it.num.op === '>' ? v > t : v >= t;
  return yes ? 'Y' : 'N';
}

export function emptyHazardRatings(): Record<Tool2HazardKey, Tool2HazardRating> {
  return { flood: '', drought: '', heat: '', cyclone: '', slr: '' };
}

export function geoDisplayName(g: Tool2Geo, geos: Tool2Geo[]): string {
  const combined = [g.name?.trim(), g.siteLocation?.trim()].filter(Boolean).join(' · ');
  return combined || `Location ${geos.indexOf(g) + 1}`;
}

/**
 * Determines whether evidence details have been entered for a question ref.
 * Note: text entry indicates details were provided for review, NOT that the
 * evidence has been independently verified. Legacy saved `ev` checkboxes are
 * still honoured for backward compatibility with older records.
 */
export function hasEvidenceDetails(state: Tool2State, ref: string): boolean {
  return Boolean((state.notes[ref] || '').trim()) || Boolean(state.ev[ref]);
}

export function formatThinkHazardFullRating(r?: string | null): string {
  switch ((r || '').trim().toUpperCase()) {
    case 'H':
    case 'HIG':
    case 'HIGH':
      return 'High';
    case 'M':
    case 'MED':
    case 'MEDIUM':
      return 'Medium';
    case 'L':
    case 'LOW':
      return 'Low';
    case 'VL':
    case 'VLO':
    case 'VERY LOW':
      return 'Very Low';
    case 'NA':
    case 'N/A':
      return 'N/A';
    default:
      return 'Not available';
  }
}

export function decideRating(trig: Tool2Trigger[], answered: boolean): Tool2RiskLevel | null {
  const H = trig.filter((t) => t.level === 3);
  const evH = H.some((t) => t.evidenced);
  if (
    H.length >= TOOL2_THRESHOLDS.hRequires ||
    (TOOL2_THRESHOLDS.hEvidencedSingle && H.length === 1 && evH)
  ) {
    return 'HIGH';
  }
  if (H.length >= 1 || trig.some((t) => t.level === 2)) return 'MED';
  if (answered) return 'LOW';
  return null;
}

export function assessPhys(state: Tool2State): Tool2RatingAssessment {
  const sector = state.sectorKey ? TOOL2_SECTORS[state.sectorKey] : null;
  const trig: Tool2Trigger[] = [];
  const adj: string[] = [];
  let answered = false;
  let unk = 0;

  state.geos.forEach((g) => {
    const share =
      g.share !== '' && !Number.isNaN(parseFloat(g.share)) ? parseFloat(g.share) : null;
    const gRatings = state.geoRatings[g.id] || emptyHazardRatings();
    TOOL2_HAZARDS.forEach((h) => {
      const r = gRatings[h.key];
      if (r) answered = true;
      if (r === 'UNK') {
        unk++;
        return;
      }
      const base = HORD[r] || 0;
      if (!base) return;
      let lvl = base;
      const why: string[] = [];
      if (share !== null && share < TOOL2_THRESHOLDS.minorSiteShare) {
        lvl--;
        why.push(`minor site (${share}% < ${TOOL2_THRESHOLDS.minorSiteShare}%)`);
      }
      if (g.ctrl === 'Y') {
        lvl--;
        why.push('adequate controls in place');
      }
      lvl = Math.max(lvl, 1);
      const src = (state.geoSrc[`${g.id}-${h.key}`] || {}).src || '';
      const label = `${geoDisplayName(g, state.geos)} — ${h.label} ${r}`;
      if (lvl < base) adj.push(`${label} counted as ${LVL[lvl]}: ${why.join('; ')}`);
      if (base === 3 && share === null) unk++;
      trig.push({
        level: lvl as 1 | 2 | 3,
        label,
        evidenced: Boolean(src) && share !== null,
        src: 'geo',
      });
    });
  });

  (sector ? sector.phys : []).forEach((it) => {
    const v = state.answers[it.ref];
    if (v === 'Y' || v === 'N') answered = true;
    if (v === 'U' && it.wt === 'H') unk++;
    if (v === 'Y') {
      trig.push({
        level: WTN[it.wt],
        label: it.ref,
        evidenced: hasEvidenceDetails(state, it.ref),
        src: 'q',
      });
    }
  });

  let rating = decideRating(trig, answered);
  const jYes = TOOL2_JQ.filter((j) => state.answers[j.ref] === 'Y').map((j) => j.ref);
  let stepped = false;
  if (rating && rating !== 'HIGH' && jYes.length >= TOOL2_THRESHOLDS.jStepUpMin) {
    rating = rating === 'LOW' ? 'MED' : 'HIGH';
    stepped = true;
  }

  return { rating, trig, adj, unk, jYes, stepped };
}

export function assessTrans(state: Tool2State): Tool2RatingAssessment {
  const sector = state.sectorKey ? TOOL2_SECTORS[state.sectorKey] : null;
  const trig: Tool2Trigger[] = [];
  let answered = false;
  let unk = 0;
  if (!sector) return { rating: null, trig, adj: [], unk, jYes: [], stepped: false };

  sector.trans.forEach((it) => {
    const v = state.answers[it.ref];
    if (v === 'Y' || v === 'N') answered = true;
    if (v === 'U' && it.wt === 'H') unk++;
    if (v === 'Y') {
      trig.push({
        level: WTN[it.wt],
        label: it.ref,
        evidenced: hasEvidenceDetails(state, it.ref),
        src: 'q',
      });
    }
  });

  return { rating: decideRating(trig, answered), trig, adj: [], unk, jYes: [], stepped: false };
}

export function getPhysRating(state: Tool2State): Tool2RiskLevel | null {
  return state.physOv || assessPhys(state).rating;
}

export function getTransRating(state: Tool2State): Tool2RiskLevel | null {
  return state.transOv || assessTrans(state).rating;
}

export function autoDeriveOppOv(oppState: Record<Tool2OppDimKey, Tool2OppVal>): Tool2OppVal {
  const vals = Object.values(oppState).filter((v): v is 'Y' | 'P' | 'N' => v !== null);
  if (vals.some((v) => v === 'Y')) return 'Y';
  if (vals.some((v) => v === 'P')) return 'P';
  if (vals.length > 0 && vals.every((v) => v === 'N')) return 'N';
  return null;
}

export function deriveCat(
  p: Tool2RiskLevel | null,
  t: Tool2RiskLevel | null,
  ce: boolean
): Tool2CatCode | null {
  if (ce) return 'A';
  if (!p || !t) return null;
  const isBp =
    (p === 'HIGH' && t === 'HIGH') ||
    (p === 'HIGH' && t === 'MED') ||
    (p === 'MED' && t === 'HIGH');
  if (isBp) return 'Bp';
  const isB =
    (p === 'HIGH' && t === 'LOW') ||
    (p === 'LOW' && t === 'HIGH') ||
    (p === 'MED' && t === 'MED') ||
    (p === 'MED' && t === 'LOW');
  if (isB) return 'B';
  return 'C';
}

export function getEffectiveCat(state: Tool2State): Tool2CatCode | null {
  if (state.catManual && state.catFinal) return state.catFinal;
  return deriveCat(getPhysRating(state), getTransRating(state), state.t1Class === 'CE');
}

export function computeTool2Flag(
  catFinal: Tool2CatCode | null,
  t1Class: Tool2T1Class | null
): Tool2FlagVal {
  if (catFinal === 'A' || t1Class === 'CE') return 'RED';
  if (catFinal === 'Bp' || catFinal === 'B') return 'AMBER';
  if (catFinal === 'C') return 'GREEN';
  return null;
}

export function collectTool2Gaps(state: Tool2State): Tool2Gap[] {
  const gaps: Tool2Gap[] = [];
  const sector = state.sectorKey ? TOOL2_SECTORS[state.sectorKey] : null;
  if (sector) {
    sector.phys.forEach((it) => {
      if (state.answers[it.ref] === 'U') {
        gaps.push({
          key: it.ref,
          ref: it.ref,
          area: 'Physical risk',
          text: qText(it),
          mat: TOOL2_WTFULL[it.wt],
        });
      }
    });
    sector.trans.forEach((it) => {
      if (state.answers[it.ref] === 'U') {
        gaps.push({
          key: it.ref,
          ref: it.ref,
          area: 'Transition risk',
          text: qText(it),
          mat: TOOL2_WTFULL[it.wt],
        });
      }
    });
  }
  TOOL2_JQ.forEach((it) => {
    if (state.answers[it.ref] === 'U') {
      gaps.push({
        key: it.ref,
        ref: it.ref,
        area: 'Workforce / gender',
        text: qText(it),
        mat: 'Medium',
      });
    }
  });
  state.geos.forEach((g, gi) => {
    const gn = geoDisplayName(g, state.geos);
    const ref = `LOC-${gi + 1}`;
    const gRatings = state.geoRatings[g.id] || emptyHazardRatings();
    TOOL2_HAZARDS.forEach((h) => {
      if (gRatings[h.key] === 'UNK') {
        gaps.push({
          key: `${g.id}-${h.key}-unk`,
          ref,
          area: 'Location hazard',
          text: `${gn}: ${h.label} exposure not determined`,
          mat: 'High',
        });
      }
    });
    const exposed = TOOL2_HAZARDS.some((h) => ['HIGH', 'MED'].includes(gRatings[h.key]));
    if (exposed && (g.share === '' || Number.isNaN(parseFloat(g.share)))) {
      gaps.push({
        key: `${g.id}-share`,
        ref,
        area: 'Location hazard',
        text: `${gn}: share of revenue/assets/sourcing not confirmed (treated as material)`,
        mat: 'Medium',
      });
    }
    if (exposed && (g.ctrl === '' || g.ctrl === 'U')) {
      gaps.push({
        key: `${g.id}-ctrl`,
        ref,
        area: 'Location hazard',
        text: `${gn}: adequacy of adaptation controls not confirmed`,
        mat: 'Medium',
      });
    }
    TOOL2_HAZARDS.forEach((h) => {
      const r = gRatings[h.key];
      if ((r === 'HIGH' || r === 'MED') && !((state.geoSrc[`${g.id}-${h.key}`] || {}).src)) {
        gaps.push({
          key: `${g.id}-${h.key}-src`,
          ref,
          area: 'Evidence',
          text: `${gn}: source not recorded for ${h.label} ${r} rating`,
          mat: 'Low',
        });
      }
    });
  });

  const order = { High: 0, Medium: 1, Low: 2 };
  return gaps.sort((a, b) => order[a.mat] - order[b.mat]);
}

export function formatGapsClipboardText(state: Tool2State, gaps: Tool2Gap[]): string {
  const co = state.company || '[Company]';
  return (
    `Climate information gaps — ${co} (Tool 2, IRC)\n` +
    (gaps.length
      ? gaps
          .map(
            (g, i) =>
              `${i + 1}. [${g.mat}] ${g.ref} (${g.area}): ${g.text}${
                state.gapNotes[g.key] ? ' — ' + state.gapNotes[g.key] : ''
              }`
          )
          .join('\n')
      : 'None recorded.')
  );
}

export function buildEsddScopeText(
  state: Tool2State,
  catFinal: Tool2CatCode | null,
  gaps: Tool2Gap[]
): { headline: string; body: string; gapNote: string } | null {
  if (!catFinal) return null;
  const cpNotBp = state.t1Class === 'CP' || state.t1Class === 'CP+CS';
  const esddMap: Record<Tool2CatCode, string> = {
    A: 'Category A (Climate-Excluded) — stop / escalate. Do not proceed unless the applicable fund process permits further consideration. Document exclusion rationale and notify Head — Impact & ESG.',
    Bp:
      'Category B+ — enhanced climate ESDD scope: full climate assessment (see Stage 3, ESDD climate scope by climate materiality). Physical and transition risk findings to be presented at IC2. Where Just Transition exposure identified, include gender-disaggregated workforce assessment.' +
      (cpNotBp
        ? ' Where the deal is also Climate-Positive from Tool 1, validate the climate-positive metric within this wider ESDD scope.'
        : ''),
    B:
      'Category B — enhanced climate ESDD scope: targeted climate assessment (see Stage 3, ESDD climate scope by climate materiality).' +
      (cpNotBp
        ? ' Where the deal is also Climate-Positive from Tool 1, validate the climate-positive metric within this wider ESDD scope.'
        : ''),
    C:
      'Category C — standard ESDD with a light-touch climate module.' +
      (cpNotBp
        ? ' As the deal is Climate-Positive from Tool 1, this light-touch module shall validate the climate-positive classification and the proposed carbon-avoided or climate-impact metric identified at screening.'
        : ' A Climate-Positive classification from Tool 1 does not, by itself, elevate this category — see the Climate-Positive note on the Climate Category tab.'),
  };
  return {
    headline: `Climate Category ${TOOL2_CAT_LABEL[catFinal]}.`,
    body: esddMap[catFinal],
    gapNote: gaps.length
      ? `${gaps.length} gap(s) recorded (${gaps.filter((g) => g.mat === 'High').length} High) — list them in the ESDD ToR scope and IC1 brief (see Section 7).`
      : '',
  };
}

export function generateTool2BCQ(state: Tool2State): Tool2BcqItem[] {
  const list: Tool2BcqItem[] = [];
  const p = getPhysRating(state);
  const t = getTransRating(state);
  const add = (cls: Tool2BcqItem['cls'], text: string) => list.push({ cls, text });

  // Always
  add(
    'always',
    'Energy sources and fuel dependency — what is the primary energy source for operations? Any fossil fuel dependency?'
  );
  add(
    'always',
    'Past climate events — has the business experienced any disruption from extreme weather events in the last 3–5 years?'
  );
  add(
    'always',
    'Existing climate targets — has the business set any GHG reduction, energy efficiency, or sustainability targets?'
  );

  if (p === 'HIGH' || p === 'MED') {
    add(
      'p4',
      'Physical hazard disruption — have operations, supply chain, or logistics been disrupted by flood, drought, heat, or cyclone events? What was the financial impact?'
    );
    add(
      'p4',
      'Insurance and contingency — what physical climate risks are insured? Is there a business continuity or emergency response plan that addresses climate events?'
    );
    add(
      'p4',
      'Climate adaptation measures — what steps has the business taken to reduce its physical climate risk exposure?'
    );
  }
  if (t === 'HIGH' || t === 'MED') {
    add(
      'p2',
      'EU buyer requirements — have any buyers or customers formally requested climate performance data, SBTi targets, or CSDDD-related disclosures?'
    );
    add(
      'p2',
      'Regulatory compliance — is the business tracking upcoming climate-related regulatory requirements in its operating or export markets?'
    );
    add(
      'p2',
      'Energy transition pathway — is there a plan to shift to renewable energy or reduce fossil fuel dependency over the investment horizon?'
    );
  }
  const sectorNow = state.sectorKey ? TOOL2_SECTORS[state.sectorKey] : null;
  const jtFlag =
    state.oppState.jt === 'Y' ||
    state.oppState.jt === 'P' ||
    Boolean(
      sectorNow &&
        sectorNow.phys.some(
          (it) =>
            /vulnerable|women|smallholder|informal|migrant/i.test(it.q) &&
            state.answers[it.ref] === 'Y'
        )
    );
  if (jtFlag) {
    add(
      'p3',
      'Female workforce exposure — what percentage of the workforce is female? Are women concentrated in any particularly climate-exposed roles or locations?'
    );
    add(
      'p3',
      'Smallholder supply chain — how many smallholder farmers are in the supply chain? Are any climate advisory or resilience programmes in place for smallholder suppliers?'
    );
    add(
      'p3',
      'Just Transition support — does the business have any programmes to support workers or suppliers as the low-carbon transition evolves?'
    );
  }
  if (state.t1Class === 'CP' || state.t1Class === 'CP+CS') {
    add(
      'cp',
      'Carbon measurement — how does the business currently measure or estimate its GHG emissions or the carbon-avoided impact of its products/services?'
    );
    add(
      'cp',
      "Renewable energy plans — what are the business's plans for renewable energy adoption or solar integration over the next 2–3 years?"
    );
    add(
      'cp',
      'Climate impact metric — what is the most credible basis for quantifying the climate-positive impact of this investment?'
    );
  }
  collectTool2Gaps(state)
    .filter((g) => g.mat !== 'Low')
    .forEach((g) => add('gap', `Information gap ${g.ref} — ${g.text}`));

  return list;
}

export function auditQuestionBank(): string[] {
  const neg = /\b(not|no|lack|lacks|without|unable|insecure|missing|absent|exclude|weak|gap|only)\b/i;
  const pats = [
    /^(is|are)\b.*\b(secure|secured|in place|wind-rated|creditworthy|assessed against|embedded)\b/i,
    /^can\b/i,
    /^(has|have)\b.*\b(set|committed)\b/i,
    /^does\b.*\b(track|have)\b/i,
  ];
  const flags: string[] = [];
  const all: Tool2QuestionItem[] = [...TOOL2_JQ];
  Object.values(TOOL2_SECTORS).forEach((sec) => {
    all.push(...sec.phys, ...sec.trans);
  });
  all.forEach((it) => {
    const q = qText(it);
    if (pats.some((re) => re.test(q)) && !neg.test(q)) {
      flags.push(`${it.ref}: possible inverted wording`);
    }
    if (/^what (share|is)\b/i.test(q) && !it.num) {
      flags.push(`${it.ref}: quantitative question without a numeric field`);
    }
  });
  return flags;
}

export function mapTool1ClassToTool2(cls: ClassCode): Tool2T1Class | null {
  switch (cls) {
    case 'cp':
      return 'CP';
    case 'cs':
      return 'CS';
    case 'cpcs':
      return 'CP+CS';
    case 'cn':
      return 'CN';
    case 'ce':
      return 'CE';
    default:
      return null;
  }
}

function mapThinkHazardRatingToTool2(r?: string): Tool2HazardRating {
  switch ((r || '').toUpperCase()) {
    case 'H':
    case 'HIG':
    case 'HIGH':
      return 'HIGH';
    case 'M':
    case 'MED':
    case 'MEDIUM':
      return 'MED';
    case 'L':
    case 'LOW':
      return 'LOW';
    case 'VL':
    case 'VLO':
    case 'VERY LOW':
      return 'LOW';
    default:
      return '';
  }
}

function maxTool2Rating(a: Tool2HazardRating, b: Tool2HazardRating): Tool2HazardRating {
  return (HORD[b] || 0) > (HORD[a] || 0) ? b : a;
}

export function createBlankTool2State(tool1AssessmentId: string | null = null): Tool2State {
  const today = new Date().toISOString().slice(0, 10);
  return {
    tool1AssessmentId,
    company: '',
    sectorKey: '',
    tool1SectorLabel: '',
    date: today,
    t1Class: null,
    bizmodel: '',
    geos: [],
    geoCounter: 0,
    geoRatings: {},
    geoAC: {},
    geoSrc: {},
    answers: {},
    notes: {},
    num: {},
    ev: {},
    qo: {},
    physOv: null,
    transOv: null,
    physRat: '',
    transRat: '',
    oppState: { rev: null, cost: null, jt: null },
    oppNotes: { rev: '', cost: '', jt: '' },
    oppOv: null,
    oppOvManual: false,
    cpMetric: '',
    cpBasis: '',
    oppSum: '',
    catFinal: null,
    catManual: false,
    catRat: '',
    ircPhysNote: '',
    ircTransNote: '',
    ircOppNote: '',
    ircCatNote: '',
    esddNotes: '',
    gapNotes: {},
    prepName: '',
    prepDate: today,
    revName: '',
    revDate: '',
    importedSummary: [],
    transferredHazardSummary: '',
    transferredThinkHazard: null,
    transferredAqueduct: null,
  };
}

/**
 * Automatically transfers relevant existing data from a completed/saved Tool 1 assessment
 * into a fresh Tool 2 state without inventing unverified answers (share & controls remain blank
 * for user confirmation; transferred ThinkHazard! / WRI findings record their exact source).
 */
export function createTool2FromTool1(
  tool1Id: string,
  t1: ScreeningState,
  hazardLookup?: HazardLookupResponse | null
): Tool2State {
  const base = createBlankTool2State(tool1Id);
  const effectiveCls = getEffectiveClass(t1);
  const t1Class = mapTool1ClassToTool2(effectiveCls);
  const sectorKey = mapTool1SectorToTool2Key(t1.sector, t1.sectorRef);
  const imported: string[] = [];

  base.company = t1.company || '';
  base.sectorKey = sectorKey;
  base.tool1SectorLabel = t1.sector || '';
  base.date = t1.date || base.date;
  base.t1Class = t1Class;
  base.bizmodel = t1.bizmodel || '';
  base.prepName = t1.prepName || t1.completedby || '';
  base.prepDate = t1.prepDate || t1.date || base.prepDate;
  base.revName = t1.revName || '';
  base.revDate = t1.revDate || '';

  if (base.company) imported.push(`Company: ${base.company}`);
  if (t1.sector) imported.push(`Sector mapped from "${t1.sector}" → ${TOOL2_SECTORS[sectorKey].label}`);
  if (t1Class) imported.push(`Tool 1 classification: ${t1Class}`);

  // Proposed climate metric from Tool 1 D.3
  const metricsText = getNormalizedMetrics(t1)
    .map((m) => formatMetricLine(m))
    .filter(Boolean)
    .join('; ');
  if (metricsText) {
    base.cpMetric = metricsText;
    base.cpBasis = t1.metricbasis || '';
    imported.push('Climate-impact metric(s) from Tool 1 D.3');
  }

  // Operating geographies from Tool 1: preserve Primary Geography + Site Location together as a paired entry
  const siteName = (t1.siteLocation || '').trim();
  const primaryName = (t1.geography || '').trim();
  const geoEntries: Array<{
    name: string;
    siteLocation?: string;
    role: 'primary' | 'site';
    lat?: number | null;
    lng?: number | null;
    geoMeta?: LocationGeoMeta | null;
    siteGeoMeta?: LocationGeoMeta | null;
  }> = [];
  if (primaryName || siteName) {
    geoEntries.push({
      name: primaryName,
      siteLocation: siteName,
      role: 'primary',
      lat: t1.siteGeoMeta?.lat ?? t1.primaryGeoMeta?.lat ?? null,
      lng: t1.siteGeoMeta?.lng ?? t1.primaryGeoMeta?.lng ?? null,
      geoMeta: t1.primaryGeoMeta ?? null,
      siteGeoMeta: t1.siteGeoMeta ?? null,
    });
  }

  const thInd = hazardLookup?.indicators;
  const aq = hazardLookup?.aqueduct?.status === 'available' ? hazardLookup.aqueduct : null;

  // Capture structured ThinkHazard! 11-category snapshot from Tool 1 using real { code, name, rating } fields
  if (hazardLookup?.thinkHazardAll11 && hazardLookup.thinkHazardAll11.length > 0) {
    base.transferredThinkHazard = {
      matchedDistrict: hazardLookup.matchedDistrict || null,
      matchType: hazardLookup.thinkHazardMatchType,
      divisionCode: hazardLookup.thinkHazardDivisionCode ?? null,
      reportUrl: hazardLookup.reportUrl || null,
      lastUpdated: hazardLookup.thinkHazardLastUpdated || '',
      geographicResolution: hazardLookup.geographicResolution || 'District-level (ADM2)',
      categories: hazardLookup.thinkHazardAll11
        .map((c) => {
          const anyC = c as unknown as {
            code?: string;
            name?: string;
            key?: string;
            label?: string;
            rating?: string;
            source?: string;
          };
          const code = anyC.code || anyC.key || '';
          const name = anyC.name || anyC.label || '';
          return {
            key: code,
            label: name,
            rating: anyC.rating || '—',
            source: anyC.source || 'ThinkHazard! (GFDRR)',
            isBroaderGeography: Boolean(hazardLookup.isBroaderGeography),
          };
        })
        .filter((c) => Boolean(c.key && c.label)),
    };
  } else {
    base.transferredThinkHazard = null;
  }

  // Capture structured WRI Aqueduct 4.0 8-indicator snapshot from Tool 1
  if (aq) {
    base.transferredAqueduct = {
      status: aq.status,
      aqid: aq.aqid ?? null,
      string_id: aq.string_id,
      name_1: aq.name_1,
      area_km2: aq.area_km2 ?? null,
      resolution: aq.resolution || 'Basin-level estimate (HydroBASINS Level 6)',
      reference_period: aq.reference_period,
      last_updated: aq.last_updated,
      license: aq.license,
      attribution: aq.attribution,
      url: aq.url,
      queryLat: aq.queryLat ?? null,
      queryLng: aq.queryLng ?? null,
      indicators: [
        { key: 'bws', label: 'Baseline Water Stress', raw: aq.bws_raw ?? null, score: aq.bws_score ?? null, cat: aq.bws_cat ?? null, labelText: aq.bws_label ?? null },
        { key: 'bwd', label: 'Baseline Water Depletion', raw: aq.bwd_raw ?? null, score: aq.bwd_score ?? null, cat: aq.bwd_cat ?? null, labelText: aq.bwd_label ?? null },
        { key: 'iav', label: 'Interannual Variability', raw: aq.iav_raw ?? null, score: aq.iav_score ?? null, cat: aq.iav_cat ?? null, labelText: aq.iav_label ?? null },
        { key: 'sev', label: 'Seasonal Variability', raw: aq.sev_raw ?? null, score: aq.sev_score ?? null, cat: aq.sev_cat ?? null, labelText: aq.sev_label ?? null },
        { key: 'gtd', label: 'Groundwater Table Decline', raw: aq.gtd_raw ?? null, score: aq.gtd_score ?? null, cat: aq.gtd_cat ?? null, labelText: aq.gtd_label ?? null },
        { key: 'rfr', label: 'Riverine Flood Risk', raw: aq.rfr_raw ?? null, score: aq.rfr_score ?? null, cat: aq.rfr_cat ?? null, labelText: aq.rfr_label ?? null },
        { key: 'cfr', label: 'Coastal Flood Risk', raw: aq.cfr_raw ?? null, score: aq.cfr_score ?? null, cat: aq.cfr_cat ?? null, labelText: aq.cfr_label ?? null },
        { key: 'drr', label: 'Drought Risk', raw: aq.drr_raw ?? null, score: aq.drr_score ?? null, cat: aq.drr_cat ?? null, labelText: aq.drr_label ?? null },
      ],
    };
  } else {
    base.transferredAqueduct = null;
  }

  geoEntries.forEach((entry) => {
    const id = ++base.geoCounter;
    base.geos.push({
      id,
      name: entry.name,
      siteLocation: entry.siteLocation || '',
      share: '', // left blank intentionally — must be confirmed by Investment Team
      basis: 'Revenue',
      ctrl: '', // left blank intentionally — must be confirmed by Investment Team
      role: entry.role,
      lat: entry.lat,
      lng: entry.lng,
      geoMeta: entry.geoMeta ?? null,
      siteGeoMeta: entry.siteGeoMeta ?? null,
      fromTool1: true,
    });
    const ratings = emptyHazardRatings();
    const setSrc = (hk: Tool2HazardKey, src: string, note: string) => {
      base.geoSrc[`${id}-${hk}`] = { src, note };
    };

    if (thInd && entry.role === 'primary') {
      const fl = maxTool2Rating(
        mapThinkHazardRatingToTool2(thInd.riverFlood),
        mapThinkHazardRatingToTool2(thInd.urbanFlood)
      );
      if (fl) {
        ratings.flood = fl;
        setSrc(
          'flood',
          'ThinkHazard!',
          `District-level (ADM2) match: ${hazardLookup?.matchedDistrict || entry.name} (transferred from Tool 1)`
        );
      }
      const dr = mapThinkHazardRatingToTool2(thInd.waterScarcity);
      if (dr) {
        ratings.drought = dr;
        setSrc(
          'drought',
          'ThinkHazard!',
          `District-level (ADM2) match: ${hazardLookup?.matchedDistrict || entry.name} (transferred from Tool 1)`
        );
      }
      const he = mapThinkHazardRatingToTool2(thInd.extremeHeat);
      if (he) {
        ratings.heat = he;
        setSrc(
          'heat',
          'ThinkHazard!',
          `District-level (ADM2) match: ${hazardLookup?.matchedDistrict || entry.name} (transferred from Tool 1)`
        );
      }
      const cy = mapThinkHazardRatingToTool2(thInd.cyclone);
      if (cy) {
        ratings.cyclone = cy;
        setSrc(
          'cyclone',
          'ThinkHazard!',
          `District-level (ADM2) match: ${hazardLookup?.matchedDistrict || entry.name} (transferred from Tool 1)`
        );
      }
      const slr = mapThinkHazardRatingToTool2(thInd.coastalFlood);
      if (slr) {
        ratings.slr = slr;
        setSrc(
          'slr',
          'ThinkHazard!',
          `District-level (ADM2) match: ${hazardLookup?.matchedDistrict || entry.name} (transferred from Tool 1)`
        );
      }
    }

    // Add WRI Aqueduct basin note for the paired entry (or matching row)
    const isAqTarget = entry.role === 'primary';
    if (aq && isAqTarget) {
      const bws = (aq.bws_label || '').toLowerCase();
      if (bws && !bws.includes('no data')) {
        const wriNote = `WRI Aqueduct 4.0 basin aqid ${aq.aqid ?? '—'} (basin-level): BWS=${aq.bws_label}${
          aq.drr_label ? `, DRR=${aq.drr_label}` : ''
        }`;
        if (!ratings.drought) {
          if (bws.includes('high') && !bws.includes('low - medium')) ratings.drought = 'HIGH';
          else if (bws.includes('medium')) ratings.drought = 'MED';
          else if (bws.includes('low')) ratings.drought = 'LOW';
          setSrc('drought', 'WRI Aqueduct', wriNote);
        } else {
          const prev = base.geoSrc[`${id}-drought`]?.note || '';
          base.geoSrc[`${id}-drought`] = {
            src: base.geoSrc[`${id}-drought`]?.src || 'ThinkHazard!',
            note: [prev, wriNote].filter(Boolean).join(' | '),
          };
        }
      }
      imported.push(`WRI Aqueduct 4.0 basin aqid ${aq.aqid ?? '—'} findings`);
    }

    base.geoRatings[id] = ratings;
    imported.push(`Operating geography: ${entry.name}${thInd ? ' (+ ThinkHazard! ratings)' : ''}`);
  });

  // Pre-seed rationale notes from Tool 1 as editable starting context
  if (t1.rationale) {
    base.physRat = `[From Tool 1] ${t1.rationale}`;
    base.transRat = `[From Tool 1] ${t1.rationale}`;
    imported.push('Tool 1 classification rationale');
  }

  // Carry Tool 1 hazard summary text for transparency
  const hzNotes: string[] = [];
  if (t1.hazards.hFlood) hzNotes.push('Flooding');
  if (t1.hazards.hDrought) hzNotes.push('Drought / water stress');
  if (t1.hazards.hHeat) hzNotes.push('Extreme heat');
  if (t1.hazards.hCyclone) hzNotes.push('Cyclone');
  if (t1.hazards.hSLR) hzNotes.push('Sea-level rise / salinity');
  if (hzNotes.length > 0) {
    base.transferredHazardSummary = `Tool 1 C1.1 flagged: ${hzNotes.join(', ')}${
      t1.hazards.retrievedSource ? ` (Source: ${t1.hazards.retrievedSource})` : ''
    }`;
  }

  // Auto-carry initial category if CE
  if (t1Class === 'CE') {
    base.catFinal = 'A';
  }

  base.importedSummary = imported;
  return base;
}
