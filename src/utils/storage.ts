import { SECTOR_CARD } from '../data/screeningData';
import { ClassCode, ProposedMetricItem, ScreeningState, computeAutoClass, getEffectiveClass, getUnknownList, propItemsText } from './screeningLogic';

export type AssessmentStatus = 'Draft' | 'In Progress' | 'Under Review' | 'Approved' | 'Escalated';

export interface SavedAssessment {
  id: string;
  updatedAt: string;
  isPreview?: boolean;
  status: AssessmentStatus;
  state: ScreeningState;
}

const STORAGE_KEY = 'aavishkaar_tool1_assessments_v1';

export const todayISO = (): string => new Date().toISOString().slice(0, 10);

export const createEmptyMetric = (): ProposedMetricItem => ({
  id: `metric-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  name: '',
});

export const createBlankState = (): ScreeningState => ({
  company: '',
  sector: '',
  geography: '',
  siteLocation: '',
  primaryGeoMeta: null,
  siteGeoMeta: null,
  sectorRef: '',
  bizmodel: '',
  eu: '',
  completedby: '',
  date: todayISO(),
  answers: {},
  notes: {},
  matB: null,
  matC: null,
  hazards: {
    hFlood: false,
    hDrought: false,
    hHeat: false,
    hCyclone: false,
    hSLR: false,
    hazardLoc: '',
  },
  manualClass: null,
  rationale: '',
  rationaleEdited: false,
  metric: '',
  metricbasis: '',
  metrics: [{ id: 'metric-1', name: '' }],
  currentFlag: null,
  manualFlag: false,
  prepName: '',
  prepDate: '',
  revName: '',
  revDate: '',
  confirmed: '',
});

export function normalizeScreeningState(raw: Partial<ScreeningState> | undefined): ScreeningState {
  const blank = createBlankState();
  if (!raw) return blank;

  let sector = raw.sector ?? '';
  let sectorRef = raw.sectorRef ?? '';
  if (!sector && sectorRef !== '' && SECTOR_CARD[Number(sectorRef)]) {
    sector = SECTOR_CARD[Number(sectorRef)].name;
  } else if (sector && sectorRef === '') {
    const idx = SECTOR_CARD.findIndex((s) => s.name.toLowerCase() === sector.trim().toLowerCase());
    if (idx >= 0) sectorRef = String(idx);
  }

  let metrics: ProposedMetricItem[];
  if (Array.isArray(raw.metrics) && raw.metrics.length > 0) {
    metrics = raw.metrics.map((m, idx) => ({
      id: m.id || `metric-${idx + 1}`,
      name: m.name || '',
    }));
  } else if (raw.metric && raw.metric.trim()) {
    metrics = [{ id: 'metric-1', name: raw.metric.trim() }];
  } else {
    metrics = [{ id: 'metric-1', name: '' }];
  }

  return {
    ...blank,
    ...raw,
    sector,
    sectorRef,
    siteLocation: raw.siteLocation ?? '',
    primaryGeoMeta: raw.primaryGeoMeta ?? null,
    siteGeoMeta: raw.siteGeoMeta ?? null,
    answers: raw.answers ? { ...raw.answers } : {},
    notes: raw.notes ? { ...raw.notes } : {},
    hazards: {
      ...blank.hazards,
      ...(raw.hazards || {}),
    },
    metrics,
  };
}

export const ILLUSTRATIVE_PREVIEW_RECORDS: SavedAssessment[] = [];

export function loadSavedAssessments(): SavedAssessment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      state: normalizeScreeningState(item.state),
    }));
  } catch {
    return [];
  }
}

export function persistSavedAssessments(items: SavedAssessment[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

export function deriveAssessmentStatus(state: ScreeningState): AssessmentStatus {
  const cls = getEffectiveClass(state);
  const prop = propItemsText(state);
  if (cls === 'ce' || prop.length > 0) return 'Escalated';
  if (state.confirmed === 'Yes' && state.revName.trim()) return 'Approved';
  if (!['none', 'inprog', 'pending'].includes(cls) && Object.keys(state.answers).length > 0) {
    return 'Under Review';
  }
  if (Object.keys(state.answers).length > 0) return 'In Progress';
  return 'Draft';
}

export function shortClassCode(cls: ClassCode): { label: string; tone: 'cp' | 'cs' | 'ce' | 'cn' | 'pending' } {
  switch (cls) {
    case 'ce':
      return { label: 'CE', tone: 'ce' };
    case 'cp':
      return { label: 'CP', tone: 'cp' };
    case 'cs':
      return { label: 'CS', tone: 'cs' };
    case 'cpcs':
      return { label: 'CP + CS', tone: 'cs' };
    case 'cn':
      return { label: 'CN', tone: 'cn' };
    default:
      return { label: 'Pending', tone: 'pending' };
  }
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatLongDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
}

export function needsReviewOrEscalation(state: ScreeningState): boolean {
  const cls = getEffectiveClass(state);
  const auto = computeAutoClass(state);
  return (
    cls === 'ce' ||
    auto === 'ce' ||
    propItemsText(state).length > 0 ||
    getUnknownList(state).length > 0 ||
    state.confirmed !== 'Yes'
  );
}
