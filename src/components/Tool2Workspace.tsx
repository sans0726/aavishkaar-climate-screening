import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { GeographyCombobox } from './GeographyCombobox';
import { SiteLocationInput } from './SiteLocationInput';
import { InlineDisclosure } from './InlineDisclosure';
import {
  HazardLookupResponse,
  lookupPhysicalHazards,
} from '../services/hazardLookup';
import { downloadCombinedClimatePdf } from '../utils/combinedPdfReport';
import type { LocationGeoMeta, ScreeningState } from '../utils/screeningLogic';
import {
  TOOL2_AC_NOTES,
  TOOL2_CAT_FULL_LABEL,
  TOOL2_CAT_LABEL,
  TOOL2_HAZARDS,
  TOOL2_JQ,
  TOOL2_OPP_DIMENSIONS,
  TOOL2_SECTORS,
  TOOL2_SECTOR_OPTIONS,
  TOOL2_T1_LABEL,
  TOOL2_THRESHOLDS,
  TOOL2_WTFULL,
  TOOL2_WTLABEL,
  Tool2AcType,
  Tool2CatCode,
  Tool2HazardKey,
  Tool2OppDimKey,
  Tool2QuestionItem,
  Tool2SectorKey,
  Tool2T1Class,
} from '../data/tool2Data';
import {
  Tool2AnswerVal,
  Tool2CtrlVal,
  Tool2HazardRating,
  Tool2OppVal,
  Tool2RatingAssessment,
  Tool2RiskLevel,
  Tool2State,
  assessPhys,
  assessTrans,
  auditQuestionBank,
  autoDeriveOppOv,
  buildEsddScopeText,
  collectTool2Gaps,
  computeTool2Flag,
  deriveCat,
  deriveNumericAnswer,
  emptyHazardRatings,
  formatGapsClipboardText,
  formatThinkHazardFullRating,
  generateTool2BCQ,
  getEffectiveCat,
  getPhysRating,
  getTransRating,
  hasEvidenceDetails,
  numRule,
  qText,
} from '../utils/tool2Logic';

interface Tool2WorkspaceProps {
  state: Tool2State;
  tool1State?: ScreeningState | null;
  tool1AssessmentId?: string | null;
  savedToast: boolean;
  onChange: (updater: (prev: Tool2State) => Tool2State) => void;
  onSave: () => void;
  onBackToTool1: () => void;
  onClearAll: () => void;
}

type Tool2TabIndex = 0 | 1 | 2 | 3 | 4;

const TAB_DEFS: Array<{ id: Tool2TabIndex; title: string; printTitle: string }> = [
  { id: 0, title: 'Physical Risk', printTitle: 'Physical Risk Screening' },
  { id: 1, title: 'Transition Risk', printTitle: 'Transition Risk Screening' },
  { id: 2, title: 'Climate Opportunity', printTitle: 'Climate Opportunity Identification' },
  { id: 3, title: 'Climate Category', printTitle: 'Climate Category with Climate Overlay' },
  { id: 4, title: 'IRC Climate Assessment', printTitle: 'IRC Climate Assessment — Output for IRC Document' },
];

const SRC_OPTIONS = ['', 'ThinkHazard!', 'WRI Aqueduct', 'Other (specify in notes)'];

const THINKHAZARD_CODE_LABELS: Record<string, string> = {
  FL: 'River flood',
  UF: 'Urban flood',
  CF: 'Coastal flood',
  CY: 'Cyclone',
  DG: 'Water scarcity',
  EH: 'Extreme heat',
  WF: 'Wildfire',
  LS: 'Landslide',
  EQ: 'Earthquake',
  TS: 'Tsunami',
  VA: 'Volcano',
};

interface GeoFetchEntry {
  status: 'idle' | 'loading' | 'loaded' | 'error';
  signature: string;
  data: HazardLookupResponse | null;
  error?: string;
}

function geoSignature(g: {
  name: string;
  siteLocation?: string;
  lat?: number | null;
  lng?: number | null;
  geoMeta?: LocationGeoMeta | null;
  siteGeoMeta?: LocationGeoMeta | null;
}): string {
  return [
    (g.name || '').trim().toLowerCase(),
    g.geoMeta?.placeId ?? '',
    g.geoMeta?.lat ?? '',
    g.geoMeta?.lng ?? '',
    (g.siteLocation || '').trim().toLowerCase(),
    g.siteGeoMeta?.placeId ?? '',
    g.siteGeoMeta?.lat ?? '',
    g.siteGeoMeta?.lng ?? '',
    g.lat ?? '',
    g.lng ?? '',
  ].join('|');
}

function mapThRatingShortToTool2(r?: string | null): Tool2HazardRating {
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
    case 'VL':
    case 'VLO':
    case 'VERY LOW':
      return 'LOW';
    default:
      return '';
  }
}

function pickHigherRating(a: Tool2HazardRating, b: Tool2HazardRating): Tool2HazardRating {
  const rank: Record<Tool2HazardRating, number> = { HIGH: 3, MED: 2, LOW: 1, NA: 0, UNK: 0, '': 0 };
  return (rank[b] || 0) > (rank[a] || 0) ? b : a;
}

export const Tool2Workspace: React.FC<Tool2WorkspaceProps> = ({
  state,
  tool1State = null,
  tool1AssessmentId = null,
  savedToast,
  onChange,
  onSave,
  onBackToTool1,
  onClearAll,
}) => {
  const [activeTab, setActiveTab] = useState<Tool2TabIndex>(0);
  const [copiedGaps, setCopiedGaps] = useState(false);
  const [pdfToast, setPdfToast] = useState(false);
  const [showPhysMeth, setShowPhysMeth] = useState(false);
  const [showTransMeth, setShowTransMeth] = useState(false);
  const [geoFetch, setGeoFetch] = useState<Record<number, GeoFetchEntry>>({});
  const inFlightSigsRef = useRef<Record<number, string>>({});

  const sector = state.sectorKey ? TOOL2_SECTORS[state.sectorKey] : null;
  const pa = useMemo(() => assessPhys(state), [state]);
  const ta = useMemo(() => assessTrans(state), [state]);
  const physRating = getPhysRating(state);
  const transRating = getTransRating(state);
  const effectiveCat = getEffectiveCat(state);
  const flag = computeTool2Flag(effectiveCat, state.t1Class);
  const gaps = useMemo(() => collectTool2Gaps(state), [state]);
  const bcqList = useMemo(() => generateTool2BCQ(state), [state]);
  const qaFlags = useMemo(() => auditQuestionBank(), []);
  const esddInfo = useMemo(
    () => buildEsddScopeText(state, effectiveCat, gaps),
    [state, effectiveCat, gaps]
  );

  // Independently apply a location's own fetched ThinkHazard!/WRI data to blank rating slots only
  const applyLocationHazardData = useCallback(
    (gid: number, locName: string, data: HazardLookupResponse, overwrite = false) => {
      const thInd = data.indicators;
      const aq = data.aqueduct?.status === 'available' ? data.aqueduct : null;
      if (!thInd && !aq) return;

      onChange((prev) => {
        const curRatings = { ...(prev.geoRatings[gid] || emptyHazardRatings()) };
        const nextSrc = { ...prev.geoSrc };
        let changed = false;

        const setIfAllowed = (hk: Tool2HazardKey, val: Tool2HazardRating, srcName: string, note: string) => {
          if (!val) return;
          if (!overwrite && curRatings[hk]) return;
          if (curRatings[hk] !== val || !nextSrc[`${gid}-${hk}`]?.src) {
            curRatings[hk] = val;
            nextSrc[`${gid}-${hk}`] = { src: srcName, note };
            changed = true;
          }
        };

        const distNote = `ThinkHazard! ADM2 match: ${data.matchedDistrict || locName}`;
        if (thInd) {
          const fl = pickHigherRating(
            mapThRatingShortToTool2(thInd.riverFlood),
            mapThRatingShortToTool2(thInd.urbanFlood)
          );
          setIfAllowed('flood', fl, 'ThinkHazard!', distNote);
          setIfAllowed('drought', mapThRatingShortToTool2(thInd.waterScarcity), 'ThinkHazard!', distNote);
          setIfAllowed('heat', mapThRatingShortToTool2(thInd.extremeHeat), 'ThinkHazard!', distNote);
          setIfAllowed('cyclone', mapThRatingShortToTool2(thInd.cyclone), 'ThinkHazard!', distNote);
          setIfAllowed('slr', mapThRatingShortToTool2(thInd.coastalFlood), 'ThinkHazard!', distNote);
        }

        if (aq) {
          const bws = (aq.bws_label || '').toLowerCase();
          if (bws && !bws.includes('no data')) {
            const wriNote = `WRI Aqueduct 4.0 basin aqid ${aq.aqid ?? '—'} (basin-level): BWS=${aq.bws_label}${
              aq.drr_label ? `, DRR=${aq.drr_label}` : ''
            }`;
            if (!curRatings.drought || (overwrite && !thInd?.waterScarcity)) {
              const drRating: Tool2HazardRating =
                bws.includes('high') && !bws.includes('low - medium')
                  ? 'HIGH'
                  : bws.includes('medium')
                  ? 'MED'
                  : bws.includes('low')
                  ? 'LOW'
                  : '';
              if (drRating) {
                setIfAllowed('drought', drRating, 'WRI Aqueduct', wriNote);
              }
            } else {
              const prevEntry = nextSrc[`${gid}-drought`];
              if (prevEntry && !prevEntry.note.includes(`aqid ${aq.aqid ?? ''}`)) {
                nextSrc[`${gid}-drought`] = {
                  src: prevEntry.src || 'ThinkHazard!',
                  note: [prevEntry.note, wriNote].filter(Boolean).join(' | '),
                };
                changed = true;
              }
            }
          }
        }

        if (!changed) return prev;
        return {
          ...prev,
          geoRatings: { ...prev.geoRatings, [gid]: curRatings },
          geoSrc: nextSrc,
        };
      });
    },
    [onChange]
  );

  // Independent climate-data fetch for a single Tool 2 geography row (never shares coords across rows)
  const fetchGeoHazards = useCallback(
    async (
      g: {
        id: number;
        name: string;
        siteLocation?: string;
        lat?: number | null;
        lng?: number | null;
        geoMeta?: LocationGeoMeta | null;
        siteGeoMeta?: LocationGeoMeta | null;
        role?: 'primary' | 'site' | 'additional';
      },
      force = false
    ) => {
      const name = (g.name || '').trim();
      const site = (g.siteLocation || '').trim();
      if (!name && !site) return;
      const sig = geoSignature(g);
      if (!force && inFlightSigsRef.current[g.id] === sig) return;
      inFlightSigsRef.current[g.id] = sig;

      setGeoFetch((prev) => ({
        ...prev,
        [g.id]: { status: 'loading', signature: sig, data: prev[g.id]?.data ?? null },
      }));

      // Build row-specific metadata using ONLY this row's own Primary Geography & Site Location
      const primaryMeta: LocationGeoMeta | null =
        g.geoMeta
          ? g.geoMeta
          : !site && g.lat != null && g.lng != null
          ? {
              displayName: name,
              placeId: `tool2:${g.id}:primary`,
              lat: g.lat,
              lng: g.lng,
              country: 'India',
              provider: 'india-lgd',
              resolution: 'district',
              attribution: 'Location coordinates',
            }
          : null;

      const siteMeta: LocationGeoMeta | null =
        g.siteGeoMeta
          ? g.siteGeoMeta
          : site && g.lat != null && g.lng != null
          ? {
              displayName: site,
              placeId: `tool2:${g.id}:site`,
              lat: g.lat,
              lng: g.lng,
              country: 'India',
              provider: 'india-lgd',
              resolution: 'site',
              attribution: 'Site coordinates',
            }
          : null;

      try {
        const res = await lookupPhysicalHazards(name, site || undefined, primaryMeta, siteMeta);
        // Guard against stale async completion if row was edited/removed mid-flight
        if (inFlightSigsRef.current[g.id] !== sig) return;
        setGeoFetch((prev) => ({
          ...prev,
          [g.id]: { status: 'loaded', signature: sig, data: res },
        }));
        applyLocationHazardData(g.id, [name, site].filter(Boolean).join(' · '), res, false);
      } catch (err) {
        if (inFlightSigsRef.current[g.id] !== sig) return;
        setGeoFetch((prev) => ({
          ...prev,
          [g.id]: {
            status: 'error',
            signature: sig,
            data: null,
            error: err instanceof Error ? err.message : 'Unable to retrieve climate hazard data.',
          },
        }));
      }
    },
    [applyLocationHazardData]
  );

  // Auto-fetch independently for every geography row whose signature hasn't been fetched yet
  useEffect(() => {
    state.geos.forEach((g) => {
      if (!(g.name || '').trim() && !(g.siteLocation || '').trim()) return;
      const sig = geoSignature(g);
      const existing = geoFetch[g.id];
      if (existing?.signature === sig && (existing.status === 'loading' || existing.status === 'loaded' || existing.status === 'error')) {
        return;
      }
      if (inFlightSigsRef.current[g.id] === sig) return;
      void fetchGeoHazards(g, false);
    });
  }, [state.geos, geoFetch, fetchGeoHazards]);

  const handleDownloadPdf = () => {
    // Sync empty IRC notes from the tab rationales so the PDF reflects the latest entries
    const mergedTool2: Tool2State = {
      ...state,
      ircPhysNote: state.ircPhysNote || state.physRat,
      ircTransNote: state.ircTransNote || state.transRat,
      ircOppNote: state.ircOppNote || state.oppSum,
      ircCatNote: state.ircCatNote || state.catRat,
    };
    onChange((prev) => ({
      ...prev,
      ircPhysNote: prev.ircPhysNote || prev.physRat,
      ircTransNote: prev.ircTransNote || prev.transRat,
      ircOppNote: prev.ircOppNote || prev.oppSum,
      ircCatNote: prev.ircCatNote || prev.catRat,
    }));
    downloadCombinedClimatePdf({
      tool1: tool1State,
      tool2: mergedTool2,
      tool1AssessmentId: tool1AssessmentId || mergedTool2.tool1AssessmentId,
    });
    setPdfToast(true);
    setTimeout(() => setPdfToast(false), 2200);
  };

  const handlePrintTool2 = () => {
    // Sync empty IRC notes from the tab rationales before opening print preview
    onChange((prev) => ({
      ...prev,
      ircPhysNote: prev.ircPhysNote || prev.physRat,
      ircTransNote: prev.ircTransNote || prev.transRat,
      ircOppNote: prev.ircOppNote || prev.oppSum,
      ircCatNote: prev.ircCatNote || prev.catRat,
    }));
    setTimeout(() => window.print(), 60);
  };

  const switchTab = (idx: Tool2TabIndex) => {
    if (idx === 4) {
      // Auto-sync IRC textareas when empty, mirroring original populateIRC()
      onChange((prev) => ({
        ...prev,
        ircPhysNote: prev.ircPhysNote || prev.physRat,
        ircTransNote: prev.ircTransNote || prev.transRat,
        ircOppNote: prev.ircOppNote || prev.oppSum,
        ircCatNote: prev.ircCatNote || prev.catRat,
      }));
    }
    setActiveTab(idx);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setAnswer = (ref: string, val: Tool2AnswerVal) => {
    onChange((prev) => ({
      ...prev,
      answers: { ...prev.answers, [ref]: val },
    }));
  };

  const setNumeric = (it: Tool2QuestionItem, rawVal: string) => {
    const derived = deriveNumericAnswer(it, rawVal);
    onChange((prev) => ({
      ...prev,
      num: { ...prev.num, [it.ref]: rawVal },
      answers: derived ? { ...prev.answers, [it.ref]: derived } : prev.answers,
    }));
  };

  const addGeo = () => {
    onChange((prev) => {
      const id = prev.geoCounter + 1;
      return {
        ...prev,
        geoCounter: id,
        geos: [
          ...prev.geos,
          {
            id,
            name: '',
            siteLocation: '',
            share: '',
            basis: 'Revenue',
            ctrl: '',
            role: 'additional',
            geoMeta: null,
            siteGeoMeta: null,
          },
        ],
        geoRatings: { ...prev.geoRatings, [id]: emptyHazardRatings() },
      };
    });
  };

  const removeGeo = (id: number) => {
    delete inFlightSigsRef.current[id];
    setGeoFetch((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    onChange((prev) => {
      const nextRatings = { ...prev.geoRatings };
      delete nextRatings[id];
      return {
        ...prev,
        geos: prev.geos.filter((g) => g.id !== id),
        geoRatings: nextRatings,
      };
    });
  };

  const updateGeo = (
    id: number,
    patch: Partial<{
      name: string;
      siteLocation: string;
      share: string;
      basis: 'Revenue' | 'Assets' | 'Sourcing' | 'Workforce';
      ctrl: Tool2CtrlVal;
      lat: number | null;
      lng: number | null;
      geoMeta: LocationGeoMeta | null;
      siteGeoMeta: LocationGeoMeta | null;
    }>
  ) => {
    onChange((prev) => ({
      ...prev,
      geos: prev.geos.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }));
  };

  const setHazardRating = (gid: number, hkey: Tool2HazardKey, rating: Tool2HazardRating) => {
    onChange((prev) => ({
      ...prev,
      geoRatings: {
        ...prev.geoRatings,
        [gid]: {
          ...(prev.geoRatings[gid] || emptyHazardRatings()),
          [hkey]: rating,
        },
      },
    }));
  };

  const setHazardAC = (gid: number, hkey: Tool2HazardKey, type: Tool2AcType) => {
    onChange((prev) => ({
      ...prev,
      geoAC: { ...prev.geoAC, [`${gid}-${hkey}`]: type },
    }));
  };

  const setHazardSrc = (gid: number, hkey: Tool2HazardKey, field: 'src' | 'note', val: string) => {
    const key = `${gid}-${hkey}`;
    onChange((prev) => ({
      ...prev,
      geoSrc: {
        ...prev.geoSrc,
        [key]: {
          src: prev.geoSrc[key]?.src || '',
          note: prev.geoSrc[key]?.note || '',
          [field]: val,
        },
      },
    }));
  };

  const setOppDim = (dim: Tool2OppDimKey, val: Tool2OppVal) => {
    onChange((prev) => {
      const nextOpp = { ...prev.oppState, [dim]: val };
      const nextOppOv = prev.oppOvManual ? prev.oppOv : autoDeriveOppOv(nextOpp);
      return { ...prev, oppState: nextOpp, oppOv: nextOppOv };
    });
  };

  const setQO = (ref: string, val: 'Y' | 'P' | 'N') => {
    onChange((prev) => {
      const nextOppOv = prev.oppOvManual ? prev.oppOv : autoDeriveOppOv(prev.oppState);
      return { ...prev, qo: { ...prev.qo, [ref]: val }, oppOv: nextOppOv };
    });
  };

  const copyGaps = () => {
    const txt = formatGapsClipboardText(state, gaps);
    const done = () => {
      setCopiedGaps(true);
      setTimeout(() => setCopiedGaps(false), 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, () => {
        window.prompt('Copy climate information gaps:', txt);
      });
    } else {
      window.prompt('Copy climate information gaps:', txt);
    }
  };

  const renderExplainList = (a: Tool2RatingAssessment, kind: 'phys' | 'trans') => {
    if (!a.rating && !a.trig.length && !a.unk) return null;
    const H = a.trig.filter((t) => t.level === 3);
    const M = a.trig.filter((t) => t.level === 2);
    return (
      <ul className="t2-expl">
        <li>
          <strong>HIGH-materiality triggers ({H.length}):</strong>{' '}
          {H.length
            ? H.map((t, i) => (
                <React.Fragment key={`${t.label}-${i}`}>
                  {i > 0 && '; '}
                  {t.label}{' '}
                  {t.evidenced && <span className="t2-evt">details noted</span>}
                </React.Fragment>
              ))
            : 'none'}
        </li>
        <li>
          <strong>MEDIUM-materiality triggers ({M.length}):</strong>{' '}
          {M.length
            ? M.map((t, i) => (
                <React.Fragment key={`${t.label}-${i}`}>
                  {i > 0 && '; '}
                  {t.label}{' '}
                  {t.evidenced && <span className="t2-evt">details noted</span>}
                </React.Fragment>
              ))
            : 'none'}
        </li>
        {H.length === 1 && !H[0].evidenced && (
          <li>
            A single HIGH trigger without evidence details gives MEDIUM. Enter supporting evidence / reference details
            {kind === 'phys' ? ' (for a location hazard, record the source and the site share)' : ''}
            , or identify a second HIGH trigger. Entered text is not independently verified evidence.
          </li>
        )}
        {a.adj.map((x, i) => (
          <li key={`adj-${i}`}>Adjusted: {x}</li>
        ))}
        {kind === 'phys' && a.stepped && (
          <li>
            Stepped up one level: {a.jYes.join(', ')} answered Yes (workforce, supply-chain or gender exposure).
          </li>
        )}
        {kind === 'phys' && !a.stepped && a.jYes.length > 0 && (
          <li>
            {a.jYes.join(', ')} answered Yes — below the step-up threshold of {TOOL2_THRESHOLDS.jStepUpMin}; consider it in the rationale or override.
          </li>
        )}
        {a.unk > 0 && (
          <li>
            <span className="t2-prov">
              Provisional: {a.unk} material unknown(s) — see Information Gaps (IRC Section 7).
            </span>
          </li>
        )}
      </ul>
    );
  };

  const renderQuestionTable = (
    items: Tool2QuestionItem[],
    tone: 'navy' | 'red',
    showWeight = true
  ) => {
    if (!items.length) {
      return (
        <p className="t2-empty-hint">
          No sector selected — select one in the header above.
        </p>
      );
    }
    return (
      <div className="table-scroll">
        <table className={`t2-qt t2-qt--${tone}`}>
          <thead>
            <tr>
              <th style={{ width: 72, textAlign: 'center' }}>Ref</th>
              <th>
                Screening prompt{' '}
                <span className="t2-th-sub">— Yes always means risk present</span>
              </th>
              {showWeight && (
                <th style={{ width: 82, textAlign: 'center' }}>Materiality</th>
              )}
              <th style={{ width: 46, textAlign: 'center' }}>Yes</th>
              <th style={{ width: 46, textAlign: 'center' }}>No</th>
              <th style={{ width: 46, textAlign: 'center' }} title="Unknown / information gap">
                ?
              </th>
              <th style={{ width: 190 }}>Evidence</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => {
              const cur = state.answers[it.ref] || '';
              const derived = it.num ? deriveNumericAnswer(it, state.num[it.ref] || '') : null;
              const isNumOverride = Boolean(derived && cur && cur !== derived);
              return (
                <tr
                  key={it.ref}
                  className={cur === 'Y' ? 't2-row-yes' : cur === 'U' ? 't2-row-unk' : ''}
                >
                  <td className="t2-qn">{it.ref}</td>
                  <td className="t2-qtx">
                    <div>{qText(it)}</div>
                    <InlineDisclosure label="How to answer?" openLabel="Hide guidance" tone="teal">
                      <div className="t2-why">
                        {it.why}
                        {it.geo && it.geo !== 'All' && <strong> [{it.geo}]</strong>}
                      </div>
                      {it.how && (
                        <div className="t2-how">
                          <strong>How to answer: </strong>
                          {it.how}
                        </div>
                      )}
                    </InlineDisclosure>
                    {it.num && (
                      <div className="t2-numrow">
                        <label htmlFor={`t2-num-${it.ref}`}>{it.num.label}</label>
                        <input
                          id={`t2-num-${it.ref}`}
                          type="number"
                          step="any"
                          value={state.num[it.ref] || ''}
                          onChange={(e) => setNumeric(it, e.target.value)}
                        />
                        <span className="t2-nu">{it.num.unit}</span>
                        <span className="t2-nrule">{numRule(it)}</span>
                        {derived && (
                          <span
                            className={`t2-nder ${
                              isNumOverride ? 'ov' : derived === 'Y' ? 'dy' : 'dn'
                            }`}
                          >
                            {isNumOverride
                              ? 'Manual override — explain in evidence'
                              : `→ ${derived === 'Y' ? 'Yes' : 'No'}`}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  {showWeight && (
                    <td style={{ textAlign: 'center', padding: '7px 6px' }}>
                      <span className={`t2-bd t2-bd--${TOOL2_WTLABEL[it.wt]}`}>
                        {TOOL2_WTFULL[it.wt]}
                      </span>
                    </td>
                  )}
                  <td className="t2-yn">
                    <button
                      type="button"
                      className={`t2-yb y ${cur === 'Y' ? 's' : ''}`}
                      title="Yes — risk present"
                      onClick={() => setAnswer(it.ref, 'Y')}
                    >
                      Y
                    </button>
                  </td>
                  <td className="t2-yn">
                    <button
                      type="button"
                      className={`t2-yb n ${cur === 'N' ? 's' : ''}`}
                      title="No — risk not present"
                      onClick={() => setAnswer(it.ref, 'N')}
                    >
                      N
                    </button>
                  </td>
                  <td className="t2-yn">
                    <button
                      type="button"
                      className={`t2-yb u ${cur === 'U' ? 's' : ''}`}
                      title="Unknown — record as an information gap"
                      onClick={() => setAnswer(it.ref, 'U')}
                    >
                      ?
                    </button>
                  </td>
                  <td className="t2-qe">
                    {cur === 'Y' ? (
                      <>
                        <textarea
                          value={state.notes[it.ref] || ''}
                          placeholder="Evidence / assessor note… (required for HIGH triggers)"
                          onChange={(e) =>
                            onChange((prev) => ({
                              ...prev,
                              notes: { ...prev.notes, [it.ref]: e.target.value },
                            }))
                          }
                        />
                        {it.wt === 'H' && !hasEvidenceDetails(state, it.ref) && (
                          <div className="t2-ev-req">
                            Add evidence details / reference (entered text is not independently verified).
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="t2-ev-hidden">
                        {(state.notes[it.ref] || '').trim()
                          ? 'Saved note retained'
                          : '—'}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const suggestedCat = deriveCat(physRating, transRating, state.t1Class === 'CE');

  return (
    <div className="page-container t2-root">
      {/* Header / Context */}
      <div className="page-hero t2-hero">
        <div>
          <div className="page-breadcrumb">
            WORKSPACE / TOOL 2 · STAGE 2 DEAL CATEGORIZATION
          </div>
          <h1 className="page-title">Tool 2 — Deal Categorization</h1>
          <p className="page-subtitle">
            Sector-Wise Screening (Short Form) · v7 · Yes always means risk present · &quot;?&quot; records an information gap
          </p>
        </div>
        <div className="hero-actions">
          <button type="button" className="btn-secondary-light" onClick={onBackToTool1}>
            <ArrowLeft size={14} /> Back to Tool 1
          </button>
          <button type="button" className="btn-secondary-light" onClick={handleDownloadPdf}>
            <Download size={14} /> {pdfToast ? 'PDF Downloaded' : 'Download PDF'}
          </button>
          <button type="button" className="btn-secondary-light" onClick={handlePrintTool2}>
            <Printer size={14} /> Print
          </button>
          <button type="button" className="btn-crimson" onClick={onSave}>
            <Save size={15} /> {savedToast ? '✓ Saved' : 'Save Progress'}
          </button>
          <button type="button" className="btn-secondary-light" onClick={onClearAll}>
            <Trash2 size={14} /> Clear all
          </button>
        </div>
      </div>

      {/* Deal Header Strip (auto-filled from Tool 1, editable) */}
      <div className="t2-header-strip">
        <div className="field-group">
          <label htmlFor="t2-co">Company</label>
          <input
            id="t2-co"
            type="text"
            value={state.company}
            placeholder="Investee name"
            onChange={(e) => onChange((prev) => ({ ...prev, company: e.target.value }))}
          />
        </div>
        <div className="field-group">
          <label htmlFor="t2-sec">Sector</label>
          <select
            id="t2-sec"
            value={state.sectorKey}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                sectorKey: e.target.value as Tool2SectorKey | '',
              }))
            }
          >
            <option value="">Select…</option>
            {TOOL2_SECTOR_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field-group">
          <label htmlFor="t2-date">Date</label>
          <input
            id="t2-date"
            type="date"
            value={state.date}
            onChange={(e) => onChange((prev) => ({ ...prev, date: e.target.value }))}
          />
        </div>
        <div className="field-group t2-t1-badges-wrap">
          <label>From Tool 1</label>
          <div className="t2-t1-pills">
            {(['CP', 'CS', 'CP+CS', 'CN', 'CE'] as Tool2T1Class[]).map((c) => (
              <button
                key={c}
                type="button"
                className={`t2-t1-pill ${state.t1Class === c ? 'sel' : ''}`}
                onClick={() => onChange((prev) => ({ ...prev, t1Class: c }))}
              >
                {c === 'CP'
                  ? '✦ Climate-Positive'
                  : c === 'CS'
                  ? '⚠ Climate-Sensitive'
                  : c === 'CP+CS'
                  ? '✦ + ⚠ Both'
                  : c === 'CN'
                  ? '◇ Climate-Neutral'
                  : '⛔ Climate-Excluded'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {qaFlags.length > 0 && (
        <div className="info-callout info-callout--amber" style={{ marginBottom: 14 }}>
          <h4>Question-bank check — for the tool owner</h4>
          <p>{qaFlags.join(' · ')}</p>
        </div>
      )}

      {/* Stepper Bar (5 Tabs) */}
      <div className="stepper-bar t2-stepper-bar">
        <div className="stepper-pills">
          {TAB_DEFS.map((t, i) => (
            <button
              key={t.id}
              type="button"
              className={`step-tab ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => switchTab(t.id)}
            >
              <span className="step-num">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="step-label">{t.title}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ══════════════════ TAB 1: PHYSICAL RISK ══════════════════ */}
      {activeTab === 0 && (
        <div className="t2-tab-panel" data-title="Physical Risk Screening">
          <section className="ed-card">
            <div className="ed-card-head ed-card-head--teal">
              <span className="ed-step-pill">1</span>
              <div>
                <h3>Step 1 — Operating Geographies</h3>
                <p>
                  Add all operating, supply-chain and major workforce locations. Enter each location&apos;s share of the business and whether adequate adaptation controls are in place — both adjust how much its hazards count.
                </p>
              </div>
            </div>
            <div className="ed-card-body">
              {state.geos.map((g, idx) => {
                const displayCoords =
                  g.siteGeoMeta?.lat != null && g.siteGeoMeta?.lng != null
                    ? { lat: g.siteGeoMeta.lat, lng: g.siteGeoMeta.lng, label: 'Site' }
                    : g.geoMeta?.lat != null && g.geoMeta?.lng != null
                    ? { lat: g.geoMeta.lat, lng: g.geoMeta.lng, label: 'Primary' }
                    : g.lat != null && g.lng != null
                    ? { lat: g.lat, lng: g.lng, label: 'Saved' }
                    : null;
                return (
                  <div key={g.id} className="t2-geo-entry">
                    <div className="t2-geo-entry-head">
                      <div className="t2-geo-entry-title">
                        <strong>Location {idx + 1}</strong>
                        {g.fromTool1 && <span className="t2-mini-tag">From Tool 1</span>}
                        {!g.fromTool1 && g.role === 'additional' && (
                          <span className="t2-mini-tag t2-mini-tag--site">Added</span>
                        )}
                        {displayCoords && (
                          <small className="t2-geo-coords">
                            {displayCoords.label} coords: {displayCoords.lat.toFixed(4)}, {displayCoords.lng.toFixed(4)}
                          </small>
                        )}
                      </div>
                      <button
                        type="button"
                        className="t2-geo-rm"
                        title="Remove location"
                        aria-label={`Remove Location ${idx + 1}`}
                        onClick={() => removeGeo(g.id)}
                      >
                        <X size={13} />
                      </button>
                    </div>

                    <div className="t2-geo-entry-grid">
                      <div className="t2-geo-combo-cell">
                        <label htmlFor={`t2-geo-${g.id}`} className="t2-geo-sublabel">
                          Primary Geography (City / District)
                        </label>
                        <GeographyCombobox
                          id={`t2-geo-${g.id}`}
                          value={g.name}
                          geoMeta={g.geoMeta ?? null}
                          onChange={(nextName, nextMeta) => {
                            const nextLat = g.siteGeoMeta?.lat ?? nextMeta?.lat ?? null;
                            const nextLng = g.siteGeoMeta?.lng ?? nextMeta?.lng ?? null;
                            updateGeo(g.id, {
                              name: nextName,
                              geoMeta: nextMeta ?? null,
                              lat: nextLat,
                              lng: nextLng,
                            });
                          }}
                        />
                      </div>

                      <div className="t2-geo-combo-cell">
                        <label htmlFor={`t2-site-${g.id}`} className="t2-geo-sublabel">
                          Specific Plant / Site Location
                        </label>
                        <SiteLocationInput
                          id={`t2-site-${g.id}`}
                          value={g.siteLocation || ''}
                          siteMeta={g.siteGeoMeta ?? null}
                          primaryGeography={g.name}
                          onChange={(nextSite, nextSiteMeta) => {
                            const nextLat = nextSiteMeta?.lat ?? g.geoMeta?.lat ?? null;
                            const nextLng = nextSiteMeta?.lng ?? g.geoMeta?.lng ?? null;
                            updateGeo(g.id, {
                              siteLocation: nextSite,
                              siteGeoMeta: nextSiteMeta ?? null,
                              lat: nextLat,
                              lng: nextLng,
                            });
                          }}
                        />
                      </div>

                      <div className="t2-geo-entry-meta">
                        <label className="t2-geo-sublabel">Share of business</label>
                        <div className="t2-gshare">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            value={g.share}
                            placeholder="%"
                            onChange={(e) => updateGeo(g.id, { share: e.target.value })}
                          />
                          <select
                            value={g.basis}
                            onChange={(e) =>
                              updateGeo(g.id, {
                                basis: e.target.value as 'Revenue' | 'Assets' | 'Sourcing' | 'Workforce',
                              })
                            }
                          >
                            {(['Revenue', 'Assets', 'Sourcing', 'Workforce'] as const).map((b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="t2-geo-entry-meta">
                        <label className="t2-geo-sublabel">Adequate controls?</label>
                        <div className="t2-gctrl">
                          {(
                            [
                              ['Y', 'Yes', 'Adequate adaptation controls in place and seen (e.g. raised plinth, flood barriers, water storage/recycling, heat protocols, BI cover)'],
                              ['N', 'No', 'No adequate controls'],
                              ['U', '?', 'Unknown — record as an information gap'],
                            ] as const
                          ).map(([val, lbl, tip]) => (
                            <button
                              key={val}
                              type="button"
                              title={tip}
                              className={`t2-gcb ${val} ${g.ctrl === val ? 's' : ''}`}
                              onClick={() => updateGeo(g.id, { ctrl: val })}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              <button type="button" className="t2-add-geo" onClick={addGeo}>
                <Plus size={13} /> Add Location
              </button>
            </div>
          </section>

          <section className="ed-card">
            <div className="ed-card-head ed-card-head--navy">
              <span className="ed-step-pill">2</span>
              <div>
                <h3>Step 2 — Hazard Ratings from ThinkHazard!</h3>
                <p>
                  Enter the rating shown for each hazard, or &quot;?&quot; if it cannot be determined. Recording the source marks a HIGH rating as evidenced.
                </p>
              </div>
            </div>
            <div className="ed-card-body">
              <div className="t2-source-hint">
                <span>
                  Tool 2 independently fetches{' '}
                  <a href="https://thinkhazard.org" target="_blank" rel="noopener noreferrer">
                    ThinkHazard! <ExternalLink size={11} />
                  </a>{' '}
                  and{' '}
                  <a href="https://www.wri.org/aqueduct" target="_blank" rel="noopener noreferrer">
                    WRI Aqueduct <ExternalLink size={11} />
                  </a>{' '}
                  for <strong>each location separately</strong> using that location&apos;s own geography and coordinates. Expand &quot;View indicator details&quot; on any location below to inspect all retrieved ratings. Manual overrides are always preserved.
                </span>
              </div>

              {state.geos.length === 0 ? (
                <p className="t2-empty-hint">Add geographies in Step 1 first.</p>
              ) : (
                state.geos.map((g, gi) => {
                  const gRatings = state.geoRatings[g.id] || emptyHazardRatings();
                  const shareTxt = g.share !== '' ? `${g.share}% of ${g.basis.toLowerCase()}` : 'share not entered';
                  const ctrlTxt =
                    g.ctrl === 'Y'
                      ? 'controls in place'
                      : g.ctrl === 'N'
                      ? 'no adequate controls'
                      : g.ctrl === 'U'
                      ? 'controls unknown'
                      : 'controls not assessed';
                  const entry = geoFetch[g.id];
                  const lookup = entry?.data ?? null;
                  const thCategories = (lookup?.thinkHazardAll11 || [])
                    .map((c) => {
                      const anyC = c as unknown as {
                        code?: string;
                        name?: string;
                        key?: string;
                        label?: string;
                        rating?: string;
                      };
                      const code = anyC.code || anyC.key || '';
                      const label = anyC.name || anyC.label || THINKHAZARD_CODE_LABELS[code] || '';
                      return { code, label, rating: anyC.rating || '—' };
                    })
                    .filter((c) => Boolean(c.code && c.label));
                  const aq = lookup?.aqueduct?.status === 'available' ? lookup.aqueduct : null;
                  const aqIndicators = aq
                    ? [
                        { key: 'bws', label: 'Baseline Water Stress', score: aq.bws_score ?? null, labelText: aq.bws_label ?? null },
                        { key: 'bwd', label: 'Baseline Water Depletion', score: aq.bwd_score ?? null, labelText: aq.bwd_label ?? null },
                        { key: 'iav', label: 'Interannual Variability', score: aq.iav_score ?? null, labelText: aq.iav_label ?? null },
                        { key: 'sev', label: 'Seasonal Variability', score: aq.sev_score ?? null, labelText: aq.sev_label ?? null },
                        { key: 'gtd', label: 'Groundwater Table Decline', score: aq.gtd_score ?? null, labelText: aq.gtd_label ?? null },
                        { key: 'rfr', label: 'Riverine Flood Risk', score: aq.rfr_score ?? null, labelText: aq.rfr_label ?? null },
                        { key: 'cfr', label: 'Coastal Flood Risk', score: aq.cfr_score ?? null, labelText: aq.cfr_label ?? null },
                        { key: 'drr', label: 'Drought Risk', score: aq.drr_score ?? null, labelText: aq.drr_label ?? null },
                      ]
                    : [];

                  return (
                    <div key={g.id} className="t2-haz-block">
                      <div className="t2-haz-title">
                        <div className="t2-haz-title-main">
                          <strong>
                            {[g.name?.trim(), g.siteLocation?.trim()].filter(Boolean).join(' · ') ||
                              `Location ${gi + 1}`}
                          </strong>
                          {g.fromTool1 && <span className="t2-mini-tag">From Tool 1</span>}
                          {!g.fromTool1 && g.role === 'additional' && (
                            <span className="t2-mini-tag t2-mini-tag--site">Added</span>
                          )}
                          <span>
                            · {shareTxt} · {ctrlTxt}
                          </span>
                        </div>
                        <div className="t2-haz-fetch-actions">
                          {entry?.status === 'loading' && (
                            <span className="t2-fetch-pill t2-fetch-pill--loading">
                              <Loader2 size={11} className="t2-spin" /> Fetching…
                            </span>
                          )}
                          {entry?.status === 'error' && (
                            <span className="t2-fetch-pill t2-fetch-pill--err">
                              Fetch error
                            </span>
                          )}
                          {entry?.status === 'loaded' && lookup && (
                            <span className="t2-fetch-pill">
                              TH: {lookup.matchedDistrict ? lookup.matchedDistrict.split(',')[0] : 'Not available'}
                              {' · '}
                              WRI: {aq ? `Basin ${aq.aqid ?? '—'}` : 'Not available'}
                            </span>
                          )}
                          <button
                            type="button"
                            className="t2-mini-btn"
                            disabled={(!(g.name || '').trim() && !(g.siteLocation || '').trim()) || entry?.status === 'loading'}
                            onClick={() => void fetchGeoHazards(g, true)}
                            title="Re-fetch ThinkHazard! and WRI Aqueduct data independently for this location"
                          >
                            <RefreshCw size={11} /> Refresh
                          </button>
                          {lookup && (
                            <button
                              type="button"
                              className="t2-mini-btn"
                              onClick={() =>
                                applyLocationHazardData(
                                  g.id,
                                  [g.name?.trim(), g.siteLocation?.trim()].filter(Boolean).join(' · '),
                                  lookup,
                                  true
                                )
                              }
                              title="Re-apply fetched source ratings to this location's table"
                            >
                              Apply source ratings
                            </button>
                          )}
                        </div>
                      </div>

                      {entry?.status === 'error' && (
                        <div className="t2-fetch-err-note">
                          Could not retrieve climate data for {g.name}: {entry.error}
                        </div>
                      )}

                      {lookup && (
                        <InlineDisclosure
                          label="View indicator details"
                          openLabel="Hide indicator details"
                          tone="navy"
                          className="t2-loc-disc"
                        >
                          <div className="t2-ref-grid t2-ref-grid--compact">
                            <div className="t2-ref-card">
                              <div className="t2-ref-card-head">
                                <strong>ThinkHazard! (GFDRR)</strong>
                                <span className="t2-ref-res">
                                  {lookup.matchedDistrict ? lookup.geographicResolution : 'Not available'}
                                </span>
                              </div>
                              {thCategories.length > 0 ? (
                                <>
                                  <div className="t2-ref-meta">
                                    Matched: <strong>{lookup.matchedDistrict || '—'}</strong>
                                    {lookup.thinkHazardLastUpdated && lookup.thinkHazardLastUpdated !== '—'
                                      ? ` · Updated ${lookup.thinkHazardLastUpdated}`
                                      : ''}
                                    {lookup.reportUrl && (
                                      <>
                                        {' · '}
                                        <a href={lookup.reportUrl} target="_blank" rel="noopener noreferrer">
                                          Report <ExternalLink size={10} />
                                        </a>
                                      </>
                                    )}
                                  </div>
                                  <div className="t2-ref-compact-rows">
                                    {thCategories.map((cat) => {
                                      const full = formatThinkHazardFullRating(cat.rating);
                                      const badgeCls =
                                        full === 'High'
                                          ? 'HIGH'
                                          : full === 'Medium'
                                          ? 'MED'
                                          : full === 'Low' || full === 'Very Low'
                                          ? 'LOW'
                                          : 'NONE';
                                      return (
                                        <div key={cat.code} className="t2-ref-crow">
                                          <span className="t2-ref-lbl">{cat.label}</span>
                                          <span className={`t2-bd t2-bd--${badgeCls}`}>{full}</span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </>
                              ) : (
                                <p className="t2-ref-empty">
                                  Not available for this location. Verify directly on ThinkHazard! and record findings below.
                                </p>
                              )}
                            </div>

                            <div className="t2-ref-card">
                              <div className="t2-ref-card-head">
                                <strong>WRI Aqueduct 4.0</strong>
                                <span className="t2-ref-res">
                                  {aq ? 'Basin-level estimate' : 'Not available'}
                                </span>
                              </div>
                              {aq ? (
                                <>
                                  <div className="t2-ref-meta">
                                    Basin ID: <strong>{aq.aqid ?? aq.string_id ?? '—'}</strong>
                                    {aq.name_1 ? ` · ${aq.name_1}` : ''}
                                    {aq.area_km2 != null ? ` · ${Math.round(aq.area_km2).toLocaleString()} km²` : ''}
                                    {aq.last_updated ? ` · Updated ${aq.last_updated}` : ''}
                                  </div>
                                  <div className="t2-ref-compact-rows">
                                    {aqIndicators.map((ind) => {
                                      const hasLabel =
                                        ind.labelText &&
                                        !ind.labelText.toLowerCase().includes('no data');
                                      const display = hasLabel ? ind.labelText! : 'Not available';
                                      const lower = display.toLowerCase();
                                      const badgeCls = !hasLabel
                                        ? 'NONE'
                                        : lower.includes('extremely high') ||
                                          (lower.includes('high') && !lower.includes('low - medium'))
                                        ? 'HIGH'
                                        : lower.includes('medium')
                                        ? 'MED'
                                        : 'LOW';
                                      return (
                                        <div key={ind.key} className="t2-ref-crow">
                                          <span className="t2-ref-lbl">
                                            {ind.label}
                                            {ind.score != null && (
                                              <small className="t2-ref-score"> ({ind.score.toFixed(2)})</small>
                                            )}
                                          </span>
                                          <span className={`t2-bd t2-bd--${badgeCls}`}>{display}</span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                  <div className="t2-ref-foot">
                                    Basin-level estimate (HydroBASINS Level 6) — not site-specific. Source: WRI Aqueduct 4.0 (CC BY 4.0).
                                  </div>
                                </>
                              ) : (
                                <p className="t2-ref-empty">
                                  {lookup.aqueductMessage || 'Not available for this location. Ensure valid site coordinates are selected.'}
                                </p>
                              )}
                            </div>
                          </div>
                        </InlineDisclosure>
                      )}
                      <div className="table-scroll">
                        <table className="t2-ht">
                          <thead>
                            <tr>
                              <th style={{ width: 155 }}>Hazard</th>
                              <th>Description</th>
                              <th style={{ width: 245, textAlign: 'center' }}>
                                Rating (HIGH / MED / LOW / N/A / ?)
                              </th>
                              <th style={{ width: 205 }}>Source / reference</th>
                            </tr>
                          </thead>
                          <tbody>
                            {TOOL2_HAZARDS.map((hz) => {
                              const curR = gRatings[hz.key] || '';
                              const curA = state.geoAC[`${g.id}-${hz.key}`] || '';
                              const srcEntry = state.geoSrc[`${g.id}-${hz.key}`] || { src: '', note: '' };
                              return (
                                <React.Fragment key={hz.key}>
                                  <tr>
                                    <td className="t2-hn">{hz.label}</td>
                                    <td className="t2-hd">{hz.desc}</td>
                                    <td>
                                      <div className="t2-rbs">
                                        {(['HIGH', 'MED', 'LOW', 'NA', 'UNK'] as Tool2HazardRating[]).map((r) => (
                                          <button
                                            key={r}
                                            type="button"
                                            className={`t2-rb ${r} ${curR === r ? 's' : ''}`}
                                            title={r === 'UNK' ? 'Unknown — record as an information gap' : ''}
                                            onClick={() => setHazardRating(g.id, hz.key, r)}
                                          >
                                            {r === 'NA' ? 'N/A' : r === 'UNK' ? '?' : r}
                                          </button>
                                        ))}
                                      </div>
                                    </td>
                                    <td className="t2-src-cell">
                                      <select
                                        value={srcEntry.src}
                                        onChange={(e) => setHazardSrc(g.id, hz.key, 'src', e.target.value)}
                                      >
                                        {SRC_OPTIONS.map((o) => (
                                          <option key={o || 'empty'} value={o}>
                                            {o === '' ? 'Select source…' : o}
                                          </option>
                                        ))}
                                      </select>
                                      <input
                                        type="text"
                                        value={srcEntry.note}
                                        placeholder="Limitations / notes (optional)"
                                        onChange={(e) => setHazardSrc(g.id, hz.key, 'note', e.target.value)}
                                      />
                                    </td>
                                  </tr>
                                  {(curR === 'HIGH' || curR === 'MED') && (
                                    <tr className="t2-ac-sub">
                                      <td colSpan={4}>
                                        <div className="t2-ac-wrap">
                                          <span className="t2-ac-lbl">Risk characteristic:</span>
                                          <div>
                                            <div className="t2-act">
                                              {(
                                                [
                                                  ['a', 'Acute'],
                                                  ['c', 'Chronic'],
                                                  ['b', 'Both'],
                                                ] as const
                                              ).map(([val, lbl]) => (
                                                <button
                                                  key={val}
                                                  type="button"
                                                  className={`t2-acb ${val} ${curA === val ? 's' : ''}`}
                                                  onClick={() => setHazardAC(g.id, hz.key, val)}
                                                >
                                                  {lbl}
                                                </button>
                                              ))}
                                            </div>
                                            <p className="t2-ac-note">
                                              {curA
                                                ? TOOL2_AC_NOTES[hz.key][curA]
                                                : 'Select the risk characteristic (this classifies the hazard — it is not itself a risk rating).'}
                                            </p>
                                          </div>
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                </React.Fragment>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="ed-card">
            <div className="ed-card-head ed-card-head--navy">
              <span className="ed-step-pill">III</span>
              <div>
                <h3>
                  {sector
                    ? `Step 3 — ${sector.label} Physical Risk Screen`
                    : 'Step 3 — Sector-Specific Physical Risk Screen'}
                </h3>
                <p>
                  {sector
                    ? 'Sector-specific hazard exposure questions. Drives the Physical Risk Rating together with Step 2.'
                    : 'Select a sector in the header to load the sector-specific physical risk questions.'}
                </p>
              </div>
            </div>
            <div className="ed-card-body">
              {sector && (
                <div className="info-callout info-callout--navy" style={{ marginBottom: 14 }}>
                  <h4>{sector.label}</h4>
                  <p>
                    <strong>Scope: </strong>
                    {sector.scope}
                  </p>
                  <p style={{ marginTop: 6 }}>
                    <strong>Why this sector: </strong>
                    {sector.why}
                  </p>
                </div>
              )}
              {renderQuestionTable(sector ? sector.phys : [], 'navy', true)}
            </div>
          </section>

          <section className="ed-card">
            <div className="ed-card-head ed-card-head--navy">
              <span className="ed-step-pill">IIIb</span>
              <div>
                <h3>Workforce, Supply Chain and Gender Exposure</h3>
                <p>
                  Applies across all sectors. Two or more &quot;Yes&quot; answers step the suggested Physical Risk Rating up by one level (see Step 4).
                </p>
              </div>
            </div>
            <div className="ed-card-body">{renderQuestionTable(TOOL2_JQ, 'navy', false)}</div>
          </section>

          <section className="ed-card">
            <div className="ed-card-head ed-card-head--teal">
              <span className="ed-step-pill">IV</span>
              <div>
                <h3>Step 4 — Physical Risk Rating</h3>
                <p>Auto-suggested from Steps 1–3. Confirm or override.</p>
              </div>
            </div>
            <div className="ed-card-body">
              <div className="phys-accordion" style={{ marginTop: 0, marginBottom: 14 }}>
                <button
                  type="button"
                  className="phys-accordion-trigger"
                  onClick={() => setShowPhysMeth((v) => !v)}
                >
                  <span className="phys-accordion-title">
                    {showPhysMeth ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    <strong>Methodology — Risk Rating Based on Materiality of Sector-Specific Triggers</strong>
                  </span>
                  <span className="phys-accordion-action">{showPhysMeth ? 'Hide' : 'Show'}</span>
                </button>
                {showPhysMeth && (
                  <div className="phys-accordion-body" style={{ paddingTop: 10 }}>
                    <p style={{ fontSize: 12.5, lineHeight: 1.55 }}>
                      Each location hazard (Step 2) and each sector &quot;Yes&quot; (Step 3) is a trigger at its materiality level. Location hazards are first adjusted for <strong>exposure × vulnerability</strong>: one level lower where the site is minor (below {TOOL2_THRESHOLDS.minorSiteShare}% of revenue, assets or sourcing) and one level lower where adequate adaptation controls are in place.
                    </p>
                    <ul style={{ fontSize: 12.5, lineHeight: 1.55, paddingLeft: 18, marginTop: 6 }}>
                      <li><strong>HIGH</strong> — {TOOL2_THRESHOLDS.hRequires} or more HIGH triggers, or one HIGH trigger with evidence details provided (entered text is not independently verified; for a location hazard: a source is recorded and the site&apos;s share of the business is entered).</li>
                      <li><strong>MEDIUM</strong> — one unevidenced HIGH trigger, or any MEDIUM trigger.</li>
                      <li><strong>LOW</strong> — questions answered and no HIGH or MEDIUM trigger.</li>
                      <li><strong>Step-up</strong> — {TOOL2_THRESHOLDS.jStepUpMin} or more &quot;Yes&quot; answers in J1–J3 raise the rating one level (vulnerable-groups provision).</li>
                      <li><strong>&quot;?&quot; answers</strong> are not triggers. They are listed as information gaps and mark the rating provisional.</li>
                    </ul>
                    <p style={{ fontSize: 12.5, marginTop: 6 }}>
                      The Investment Team may override the suggested rating where justified; record the reason in the rationale box.
                    </p>
                  </div>
                )}
              </div>

              <div className={`t2-rp ${physRating || 'NONE'}`}>
                <div className="t2-rp-big">{physRating || '—'}</div>
                <div>
                  <div className="t2-rp-lbl">Suggested physical risk rating</div>
                  <div className="t2-rp-t">
                    {physRating === 'HIGH'
                      ? 'HIGH physical climate risk'
                      : physRating === 'MED'
                      ? 'MEDIUM physical climate risk'
                      : physRating === 'LOW'
                      ? 'LOW physical climate risk'
                      : 'Enter hazard ratings to compute'}
                  </div>
                  <div className="t2-rp-a">
                    {physRating === 'HIGH'
                      ? 'Full physical climate risk assessment in ESDD. Findings at IC2.'
                      : physRating === 'MED'
                      ? 'Physical climate risk section in ESDD. Proportionate depth.'
                      : physRating === 'LOW'
                      ? 'Light-touch physical risk confirmation in ESDD.'
                      : ''}
                  </div>
                </div>
              </div>

              {renderExplainList(pa, 'phys')}

              <div className="field-group" style={{ marginTop: 12 }}>
                <label>Confirmed rating — override if needed</label>
                <div className="t2-tg">
                  {(
                    [
                      ['HIGH', 'HIGH', 'sH'],
                      ['MED', 'MEDIUM', 'sM'],
                      ['LOW', 'LOW', 'sL'],
                      [null, 'Use suggested', 'sU'],
                    ] as const
                  ).map(([val, lbl, cls]) => (
                    <button
                      key={lbl}
                      type="button"
                      className={`t2-tb ${state.physOv === val ? cls : ''}`}
                      onClick={() => onChange((prev) => ({ ...prev, physOv: val }))}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group" style={{ marginTop: 12 }}>
                <label htmlFor="t2-physRat">Rationale and key hazards</label>
                <textarea
                  id="t2-physRat"
                  rows={3}
                  value={state.physRat}
                  placeholder="Primary hazard drivers, geography, supply chain / workforce exposure…"
                  onChange={(e) => onChange((prev) => ({ ...prev, physRat: e.target.value }))}
                />
                {state.physOv && state.physOv !== pa.rating && !state.physRat.trim() && (
                  <p className="t2-ovwarn">
                    Override from {pa.rating || '—'} to {state.physOv}: record the reason above.
                  </p>
                )}
              </div>
            </div>
          </section>

          <div className="t2-nav">
            <button type="button" className="btn-secondary-light" onClick={onBackToTool1}>
              <ArrowLeft size={14} /> Back to Tool 1
            </button>
            <button type="button" className="btn-crimson" onClick={() => switchTab(1)}>
              Next: Transition Risk →
            </button>
          </div>
        </div>
      )}

      {/* ══════════════════ TAB 2: TRANSITION RISK ══════════════════ */}
      {activeTab === 1 && (
        <div className="t2-tab-panel" data-title="Transition Risk Screening">
          <section className="ed-card">
            <div className="ed-card-head ed-card-head--red">
              <span className="ed-step-pill">I</span>
              <div>
                <h3>
                  {sector
                    ? `${sector.label} Transition Risk Screen`
                    : 'Sector-Specific Transition Risk Screen'}
                </h3>
                <p>
                  {sector
                    ? 'Sector-specific regulatory, market and technology transition questions. Drives the Transition Risk Rating.'
                    : 'Select a sector in the header to load the sector-specific transition risk questions.'}
                </p>
              </div>
            </div>
            <div className="ed-card-body">
              {sector && (
                <div className="info-callout info-callout--navy" style={{ marginBottom: 14 }}>
                  <h4>{sector.label}</h4>
                  <p>
                    <strong>Scope: </strong>
                    {sector.scope}
                  </p>
                  <p style={{ marginTop: 6 }}>
                    <strong>Why this sector: </strong>
                    {sector.why}
                  </p>
                </div>
              )}
              {renderQuestionTable(sector ? sector.trans : [], 'red', true)}
            </div>
          </section>

          <section className="ed-card">
            <div className="ed-card-head ed-card-head--teal">
              <span className="ed-step-pill">II</span>
              <div>
                <h3>Transition Risk Rating</h3>
                <p>Auto-suggested from Lenses 1–3. Confirm or override.</p>
              </div>
            </div>
            <div className="ed-card-body">
              <div className="phys-accordion" style={{ marginTop: 0, marginBottom: 14 }}>
                <button
                  type="button"
                  className="phys-accordion-trigger"
                  onClick={() => setShowTransMeth((v) => !v)}
                >
                  <span className="phys-accordion-title">
                    {showTransMeth ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    <strong>Methodology — Risk Rating Based on Materiality of Sector-Specific Triggers</strong>
                  </span>
                  <span className="phys-accordion-action">{showTransMeth ? 'Hide' : 'Show'}</span>
                </button>
                {showTransMeth && (
                  <div className="phys-accordion-body" style={{ paddingTop: 10 }}>
                    <p style={{ fontSize: 12.5, lineHeight: 1.55 }}>
                      Each &quot;Yes&quot; above is a trigger at its materiality level. <strong>HIGH</strong> needs {TOOL2_THRESHOLDS.hRequires} or more HIGH triggers, or one HIGH trigger with evidence details provided (entered text is not independently verified). <strong>MEDIUM</strong> is one HIGH trigger without evidence details or any MEDIUM trigger. <strong>LOW</strong> applies once questions are answered with no HIGH or MEDIUM trigger. &quot;?&quot; answers are recorded as information gaps and mark the rating provisional. The Investment Team may override the suggested rating where justified; record the reason below.
                    </p>
                  </div>
                )}
              </div>

              <div className={`t2-rp ${transRating || 'NONE'}`}>
                <div className="t2-rp-big">{transRating || '—'}</div>
                <div>
                  <div className="t2-rp-lbl">Suggested transition risk rating</div>
                  <div className="t2-rp-t">
                    {transRating === 'HIGH'
                      ? 'HIGH transition risk'
                      : transRating === 'MED'
                      ? 'MEDIUM transition risk'
                      : transRating === 'LOW'
                      ? 'LOW transition risk'
                      : 'Answer questions above to compute'}
                  </div>
                  <div className="t2-rp-a">
                    {transRating === 'HIGH'
                      ? 'Full transition risk assessment in ESDD. Regulatory horizon scan 3–5 years. Findings at IC2.'
                      : transRating === 'MED'
                      ? 'Transition risk section in ESDD. Proportionate depth.'
                      : transRating === 'LOW'
                      ? 'Light-touch transition risk confirmation in ESDD.'
                      : ''}
                  </div>
                </div>
              </div>

              {renderExplainList(ta, 'trans')}

              <div className="field-group" style={{ marginTop: 12 }}>
                <label>Confirmed rating — override if needed</label>
                <div className="t2-tg">
                  {(
                    [
                      ['HIGH', 'HIGH', 'sH'],
                      ['MED', 'MEDIUM', 'sM'],
                      ['LOW', 'LOW', 'sL'],
                      [null, 'Use suggested', 'sU'],
                    ] as const
                  ).map(([val, lbl, cls]) => (
                    <button
                      key={lbl}
                      type="button"
                      className={`t2-tb ${state.transOv === val ? cls : ''}`}
                      onClick={() => onChange((prev) => ({ ...prev, transOv: val }))}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group" style={{ marginTop: 12 }}>
                <label htmlFor="t2-transRat">Key regulatory trigger and rationale</label>
                <textarea
                  id="t2-transRat"
                  rows={3}
                  value={state.transRat}
                  placeholder="Primary regulatory framework, market or technology risk driver…"
                  onChange={(e) => onChange((prev) => ({ ...prev, transRat: e.target.value }))}
                />
                {state.transOv && state.transOv !== ta.rating && !state.transRat.trim() && (
                  <p className="t2-ovwarn">
                    Override from {ta.rating || '—'} to {state.transOv}: record the reason above.
                  </p>
                )}
              </div>
            </div>
          </section>

          <div className="t2-nav">
            <button type="button" className="btn-secondary-light" onClick={() => switchTab(0)}>
              ← Back
            </button>
            <button type="button" className="btn-crimson" onClick={() => switchTab(2)}>
              Next: Climate Opportunity →
            </button>
          </div>
        </div>
      )}

      {/* ══════════════════ TAB 3: CLIMATE OPPORTUNITY ══════════════════ */}
      {activeTab === 2 && (
        <div className="t2-tab-panel" data-title="Climate Opportunity Identification">
          <div className="info-callout info-callout--teal" style={{ marginBottom: 14 }}>
            <h4>Purpose</h4>
            <p>
              Identify whether the investee presents material climate-related upsides across three dimensions: revenue/market opportunity, cost and efficiency opportunity, and Just Transition opportunity.
            </p>
          </div>

          <section className="ed-card">
            <div className="ed-card-head ed-card-head--teal">
              <span className="ed-step-pill">I</span>
              <div>
                <h3>
                  {sector ? `${sector.label} Opportunity Screen` : 'Sector Opportunity Screen'}
                </h3>
                <p>
                  {sector
                    ? 'Sector-specific revenue, cost and resilience opportunity questions. Feeds the opportunity summary below.'
                    : 'Select a sector in the header to load sector-specific opportunity questions.'}
                </p>
              </div>
            </div>
            <div className="ed-card-body">
              {sector && (
                <div className="info-callout info-callout--navy" style={{ marginBottom: 14 }}>
                  <h4>{sector.label}</h4>
                  <p>
                    <strong>Scope: </strong>
                    {sector.scope}
                  </p>
                  <p style={{ marginTop: 6 }}>
                    <strong>Why this sector: </strong>
                    {sector.why}
                  </p>
                </div>
              )}

              {sector ? (
                <div className="table-scroll">
                  <table className="t2-qt t2-qt--teal">
                    <thead>
                      <tr>
                        <th style={{ width: 72, textAlign: 'center' }}>Ref</th>
                        <th>Screening prompt</th>
                        <th style={{ width: 220 }}>Response</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sector.opp.map((it) => {
                        const cur = state.qo[it.ref] || '';
                        return (
                          <tr key={it.ref}>
                            <td className="t2-qn">{it.ref}</td>
                            <td className="t2-qtx">
                              <div>{it.q}</div>
                              <InlineDisclosure label="How to answer?" openLabel="Hide guidance" tone="teal">
                                <div className="t2-why">{it.why}</div>
                                {it.how && (
                                  <div className="t2-how">
                                    <strong>How to answer: </strong>
                                    {it.how}
                                  </div>
                                )}
                              </InlineDisclosure>
                            </td>
                            <td style={{ padding: '6px 8px' }}>
                              <div className="t2-oyn">
                                {(['Y', 'P', 'N'] as const).map((v) => (
                                  <button
                                    key={v}
                                    type="button"
                                    className={`t2-ob ${v} ${cur === v ? 's' : ''}`}
                                    onClick={() => setQO(it.ref, v)}
                                  >
                                    {v === 'Y' ? 'Yes' : v === 'P' ? 'Possible' : 'No'}
                                  </button>
                                ))}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="t2-empty-hint">
                  No sector selected — select one in the header above.
                </p>
              )}
            </div>
          </section>

          <div className="t2-opp-stack">
            {TOOL2_OPP_DIMENSIONS.map((dim) => {
              const cur = state.oppState[dim.key];
              return (
                <div key={dim.key} className="t2-oc">
                  <div className={`t2-oh t2-oh--${dim.headerTone}`}>{dim.title}</div>
                  <div className="t2-obdy">
                    <p className="t2-oq">{dim.question}</p>
                    <InlineDisclosure label="View example" openLabel="Hide example" tone="neutral">
                      <p className="t2-oex">{dim.examples}</p>
                    </InlineDisclosure>
                    <div className="t2-oyn">
                      <button
                        type="button"
                        className={`t2-ob Y ${cur === 'Y' ? 's' : ''}`}
                        onClick={() => setOppDim(dim.key, 'Y')}
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        className={`t2-ob P ${cur === 'P' ? 's' : ''}`}
                        onClick={() => setOppDim(dim.key, 'P')}
                      >
                        Possible — ESDD validation required
                      </button>
                      <button
                        type="button"
                        className={`t2-ob N ${cur === 'N' ? 's' : ''}`}
                        onClick={() => setOppDim(dim.key, 'N')}
                      >
                        No
                      </button>
                    </div>
                    <div className="field-group">
                      <label>Description</label>
                      <textarea
                        rows={2}
                        value={state.oppNotes[dim.key]}
                        placeholder={dim.placeholder}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            oppNotes: { ...prev.oppNotes, [dim.key]: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <section className="ed-card">
            <div className="ed-card-head ed-card-head--green">
              <span className="ed-step-pill">↓</span>
              <div>
                <h3>Climate Opportunity Summary</h3>
                <p>Overall opportunity assessment carried into the IRC Climate Assessment.</p>
              </div>
            </div>
            <div className="ed-card-body">
              <div className="field-group">
                <label>Overall climate opportunity</label>
                <div className="t2-tg">
                  {(
                    [
                      ['Y', 'Yes — potential material opportunity identified', 'sY'],
                      ['P', '~ Possible — requires ESDD validation', 'sP'],
                      ['N', '✗ No material opportunity identified at this stage', 'sN'],
                    ] as const
                  ).map(([val, lbl, cls]) => (
                    <button
                      key={val}
                      type="button"
                      className={`t2-tb ${state.oppOv === val ? cls : ''}`}
                      onClick={() =>
                        onChange((prev) => ({ ...prev, oppOv: val, oppOvManual: true }))
                      }
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <p className="field-hint-italic">
                  Auto-set from dimension answers. Override if needed.
                </p>
              </div>

              {(state.t1Class === 'CP' || state.t1Class === 'CP+CS') && (
                <div className="form-grid" style={{ marginTop: 12 }}>
                  <div className="field-group">
                    <label htmlFor="t2-cpMetric">
                      Proposed metric [if Climate-Positive]
                    </label>
                    <input
                      id="t2-cpMetric"
                      type="text"
                      value={state.cpMetric}
                      placeholder="e.g. tCO₂e avoided per year"
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, cpMetric: e.target.value }))
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="t2-cpBasis">Methodology basis</label>
                    <input
                      id="t2-cpBasis"
                      type="text"
                      value={state.cpBasis}
                      placeholder="See Appendix C GHG Estimation Workbook"
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, cpBasis: e.target.value }))
                      }
                    />
                  </div>
                </div>
              )}

              <div className="field-group" style={{ marginTop: 12 }}>
                <label htmlFor="t2-oppSum">Summary for IRC (2–3 sentences)</label>
                <textarea
                  id="t2-oppSum"
                  rows={2}
                  value={state.oppSum}
                  placeholder="Revenue / cost / Just Transition opportunity…"
                  onChange={(e) => onChange((prev) => ({ ...prev, oppSum: e.target.value }))}
                />
              </div>
            </div>
          </section>

          <div className="t2-nav">
            <button type="button" className="btn-secondary-light" onClick={() => switchTab(1)}>
              ← Back
            </button>
            <button type="button" className="btn-crimson" onClick={() => switchTab(3)}>
              Next: Climate Category →
            </button>
          </div>
        </div>
      )}

      {/* ══════════════════ TAB 4: CLIMATE CATEGORY ══════════════════ */}
      {activeTab === 3 && (
        <div className="t2-tab-panel" data-title="Climate Category with Climate Overlay">
          <section className="ed-card">
            <div className="ed-card-head ed-card-head--navy">
              <span className="ed-step-pill">1</span>
              <div>
                <h3>Climate Category — A (Climate-Excluded) / B+ / B / C</h3>
                <p>
                  The category is derived from the Tool 1 exclusion outcome and the physical and transition risk ratings. Confirm or override.
                </p>
              </div>
            </div>
            <div className="ed-card-body">
              <div className="table-scroll" style={{ marginBottom: 14 }}>
                <table className="t2-et">
                  <thead>
                    <tr>
                      <th style={{ width: 170 }}>Category</th>
                      <th>Trigger</th>
                      <th>Climate action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="rA">
                      <td>
                        <span className="t2-bd t2-bd--A">A (Climate-Excluded)</span>
                      </td>
                      <td>
                        Climate-Excluded at Tool 1 (Fund/KfW exclusion list or climate-related exclusion trigger)
                      </td>
                      <td>
                        Stop / escalate. Do not proceed unless the applicable fund process permits further consideration.
                      </td>
                    </tr>
                    <tr className="rBp">
                      <td>
                        <span className="t2-bd t2-bd--Bp">B+</span>
                      </td>
                      <td>
                        Physical HIGH and Transition HIGH; or Physical HIGH and Transition MEDIUM; or Physical MEDIUM and Transition HIGH
                      </td>
                      <td>
                        Enhanced climate ESDD scope — full climate assessment (see Stage 3, ESDD climate scope by climate materiality).
                      </td>
                    </tr>
                    <tr className="rB">
                      <td>
                        <span className="t2-bd t2-bd--B">B</span>
                      </td>
                      <td>
                        Physical HIGH and Transition LOW; or Physical LOW and Transition HIGH; or Physical MEDIUM and Transition MEDIUM or LOW
                      </td>
                      <td>
                        Enhanced climate ESDD scope — targeted climate assessment (see Stage 3, ESDD climate scope by climate materiality).
                      </td>
                    </tr>
                    <tr className="rC">
                      <td>
                        <span className="t2-bd t2-bd--C">C</span>
                      </td>
                      <td>Physical LOW and Transition LOW or MEDIUM</td>
                      <td>Standard ESDD with a light-touch climate module.</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="info-callout info-callout--amber" style={{ marginBottom: 14 }}>
                <h4>Note — Climate-Positive deals</h4>
                <p>
                  A Climate-Positive classification at Tool 1 does not, by itself, elevate the category above C. Where a Climate-Positive deal does not independently trigger Category B+ or B on physical or transition risk, it is categorised C and a light-touch climate ESDD module is conducted, focused on validating the climate-positive classification and the proposed carbon-avoided or climate-impact metric identified at screening. Where a Climate-Positive deal is also categorised B+ or B, the enhanced ESDD scope for that category applies, and the climate-positive metric is validated within that wider scope.
                </p>
              </div>

              <div className="info-callout info-callout--navy" style={{ marginBottom: 14 }}>
                <h4>Suggested category</h4>
                {suggestedCat ? (
                  <p>
                    Based on{' '}
                    {state.t1Class === 'CE'
                      ? 'Climate-Excluded from Tool 1'
                      : `Physical: ${physRating || '—'}, Transition: ${transRating || '—'}`}
                    , suggested category is <strong>Category {TOOL2_CAT_LABEL[suggestedCat]}</strong>.
                  </p>
                ) : (
                  <p style={{ fontStyle: 'italic' }}>
                    Complete Physical Risk (Tab 1) and Transition Risk (Tab 2) to receive a suggested category.
                  </p>
                )}
              </div>

              <div className="field-group">
                <label>Confirmed climate category</label>
                <div className="t2-tg">
                  {(
                    [
                      ['A', 'A — Climate-Excluded', 'sA'],
                      ['Bp', 'B+ — Enhanced ESDD (full)', 'sBp'],
                      ['B', 'B — Enhanced ESDD (targeted)', 'sB'],
                      ['C', 'C — Standard ESDD', 'sC'],
                    ] as Array<[Tool2CatCode, string, string]>
                  ).map(([val, lbl, cls]) => (
                    <button
                      key={val}
                      type="button"
                      className={`t2-tb ${effectiveCat === val ? cls : ''}`}
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          catFinal: val,
                          catManual: true,
                        }))
                      }
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <p className="field-hint-italic">
                  Auto-set from the Tool 1 exclusion outcome and the physical and transition risk ratings. Override if your assessment differs.
                </p>
              </div>

              <div className="field-group" style={{ marginTop: 12 }}>
                <label htmlFor="t2-catRat">Climate category rationale</label>
                <textarea
                  id="t2-catRat"
                  rows={2}
                  value={state.catRat}
                  placeholder="Explain how the exclusion outcome and physical/transition risk ratings drove the climate category assignment…"
                  onChange={(e) => onChange((prev) => ({ ...prev, catRat: e.target.value }))}
                />
              </div>

              {effectiveCat === 'A' && (
                <div className="stop-card" style={{ marginTop: 14 }}>
                  <AlertOctagon size={28} />
                  <h3>⛔ STOP — CATEGORY A (CLIMATE-EXCLUDED)</h3>
                  <p>
                    Category A assigned. Do not proceed unless the applicable fund process permits further consideration. Notify Head — Impact &amp; ESG and document rationale in the IRC Climate Assessment.
                  </p>
                </div>
              )}
            </div>
          </section>

          <div className="t2-nav">
            <button type="button" className="btn-secondary-light" onClick={() => switchTab(2)}>
              ← Back
            </button>
            <button type="button" className="btn-crimson" onClick={() => switchTab(4)}>
              Next: IRC Climate Assessment →
            </button>
          </div>
        </div>
      )}

      {/* ══════════════════ TAB 5: IRC CLIMATE ASSESSMENT ══════════════════ */}
      {activeTab === 4 && (
        <div className="t2-tab-panel" data-title="IRC Climate Assessment — Output for IRC Document">
          <div className="info-callout info-callout--teal" style={{ marginBottom: 14 }}>
            <h4>How to use this section</h4>
            <p>
              All fields are auto-populated from Tabs 1–4. Review and edit as needed. Print or save as PDF to attach to the IRC document as the standardised Climate Assessment section.
            </p>
          </div>

          <div className="t2-irc-section">
            <div className="t2-irc-sh t2-irc-sh--blk">Section 1 — Deal Overview</div>
            <div>
              <div className="t2-irc-row">
                <div className="t2-irc-lbl">Company / Investee</div>
                <div className="t2-irc-val">{state.company || '—'}</div>
              </div>
              <div className="t2-irc-row">
                <div className="t2-irc-lbl">Sector</div>
                <div className="t2-irc-val">
                  {sector ? sector.label : state.tool1SectorLabel || '—'}
                </div>
              </div>
              <div className="t2-irc-row">
                <div className="t2-irc-lbl">Climate Sector Classification (Tool 1)</div>
                <div className="t2-irc-val">
                  {state.t1Class ? (
                    <span className={`t2-bd t2-bd--${state.t1Class === 'CP+CS' ? 'CS' : state.t1Class}`}>
                      {TOOL2_T1_LABEL[state.t1Class]}
                    </span>
                  ) : (
                    <span className="t2-bd t2-bd--NONE">Not yet set</span>
                  )}
                </div>
              </div>
              <div className="t2-irc-row">
                <div className="t2-irc-lbl">Date of assessment</div>
                <div className="t2-irc-val">{state.date || '—'}</div>
              </div>
            </div>
          </div>

          <div className="t2-irc-section">
            <div className="t2-irc-sh t2-irc-sh--teal">Section 2 — Physical Climate Risk Summary</div>
            <div>
              <div className="t2-irc-row">
                <div className="t2-irc-lbl">Physical risk rating</div>
                <div className="t2-irc-val">
                  {physRating ? (
                    <span className={`t2-bd t2-bd--${physRating}`}>{physRating}</span>
                  ) : (
                    <span className="t2-bd t2-bd--NONE">—</span>
                  )}
                </div>
              </div>
              <div className="t2-irc-row">
                <div className="t2-irc-lbl">Key hazards and exposure</div>
                <div className="t2-irc-val">
                  <textarea
                    rows={2}
                    value={state.ircPhysNote}
                    placeholder="Key hazards, geographies, supply chain / workforce exposure…"
                    onChange={(e) =>
                      onChange((prev) => ({ ...prev, ircPhysNote: e.target.value }))
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="t2-irc-section">
            <div className="t2-irc-sh t2-irc-sh--navy">Section 3 — Transition Risk Summary</div>
            <div>
              <div className="t2-irc-row">
                <div className="t2-irc-lbl">Transition risk rating</div>
                <div className="t2-irc-val">
                  {transRating ? (
                    <span className={`t2-bd t2-bd--${transRating}`}>{transRating}</span>
                  ) : (
                    <span className="t2-bd t2-bd--NONE">—</span>
                  )}
                </div>
              </div>
              <div className="t2-irc-row">
                <div className="t2-irc-lbl">Key regulatory / market / technology risk</div>
                <div className="t2-irc-val">
                  <textarea
                    rows={2}
                    value={state.ircTransNote}
                    placeholder="Primary transition risk driver…"
                    onChange={(e) =>
                      onChange((prev) => ({ ...prev, ircTransNote: e.target.value }))
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="t2-irc-section">
            <div className="t2-irc-sh t2-irc-sh--green">Section 4 — Climate Opportunity</div>
            <div>
              <div className="t2-irc-row">
                <div className="t2-irc-lbl">Overall opportunity</div>
                <div className="t2-irc-val">
                  {state.oppOv ? (
                    <span
                      className={`t2-bd t2-bd--${
                        state.oppOv === 'Y' ? 'CP' : state.oppOv === 'P' ? 'MED' : 'CN'
                      }`}
                    >
                      {state.oppOv === 'Y'
                        ? 'Yes — potential material opportunity identified'
                        : state.oppOv === 'P'
                        ? '~ Possible — requires ESDD validation'
                        : '✗ No material opportunity identified at this stage'}
                    </span>
                  ) : (
                    <span className="t2-bd t2-bd--NONE">—</span>
                  )}
                </div>
              </div>
              <div className="t2-irc-row">
                <div className="t2-irc-lbl">Opportunity description</div>
                <div className="t2-irc-val">
                  <textarea
                    rows={2}
                    value={state.ircOppNote}
                    placeholder="Revenue / cost / Just Transition opportunity…"
                    onChange={(e) =>
                      onChange((prev) => ({ ...prev, ircOppNote: e.target.value }))
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="t2-irc-section">
            <div className="t2-irc-sh t2-irc-sh--grey">Section 5 — Climate Category</div>
            <div>
              <div className="t2-irc-row">
                <div className="t2-irc-lbl">Climate Category</div>
                <div className="t2-irc-val">
                  {effectiveCat ? (
                    <span className={`t2-bd t2-bd--${effectiveCat}`}>
                      {TOOL2_CAT_FULL_LABEL[effectiveCat]}
                    </span>
                  ) : (
                    <span className="t2-bd t2-bd--NONE">—</span>
                  )}
                </div>
              </div>
              <div className="t2-irc-row">
                <div className="t2-irc-lbl">Climate overlay rationale</div>
                <div className="t2-irc-val">
                  <textarea
                    rows={2}
                    value={state.ircCatNote}
                    placeholder="How the climate overlay was applied…"
                    onChange={(e) =>
                      onChange((prev) => ({ ...prev, ircCatNote: e.target.value }))
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="t2-irc-section">
            <div className="t2-irc-sh t2-irc-sh--blk">
              Section 6 — Indicative ESDD Scope Implications
            </div>
            <div className="t2-irc-body">
              {esddInfo ? (
                <p style={{ fontSize: 13, lineHeight: 1.6, marginBottom: 10 }}>
                  <strong>{esddInfo.headline}</strong> {esddInfo.body}
                  {esddInfo.gapNote && (
                    <>
                      <br />
                      <strong>Information gaps:</strong> {esddInfo.gapNote}
                    </>
                  )}
                </p>
              ) : (
                <p className="t2-empty-hint" style={{ marginBottom: 10 }}>
                  Complete Climate Category (Tab 4) to populate indicative ESDD scope implications.
                </p>
              )}
              <div className="field-group">
                <label htmlFor="t2-esddNotes">Additional ESDD scope notes</label>
                <textarea
                  id="t2-esddNotes"
                  rows={2}
                  value={state.esddNotes}
                  placeholder="Any specific areas requiring deeper assessment at ESDD stage…"
                  onChange={(e) => onChange((prev) => ({ ...prev, esddNotes: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div className="t2-irc-section">
            <div className="t2-irc-sh t2-irc-sh--amber">
              Section 7 — Information Gaps (carry to IC1 brief, Area 3, and the ESDD ToR)
            </div>
            <div className="t2-irc-body">
              <p className="field-hint-italic" style={{ marginBottom: 10 }}>
                Auto-collected from every &quot;?&quot; answer, unrated location hazard, unconfirmed site share or controls, and HIGH/MEDIUM hazard ratings without a recorded source. Add how each gap will be closed. Copy the list into the IC1 brief and the ESDD ToR.
              </p>
              {gaps.length === 0 ? (
                <p className="t2-empty-hint">
                  No information gaps recorded. Answer &quot;?&quot; on any question, location hazard or control you cannot confirm and it will appear here.
                </p>
              ) : (
                <div className="table-scroll">
                  <table className="t2-gt">
                    <thead>
                      <tr>
                        <th style={{ width: 68 }}>Ref</th>
                        <th style={{ width: 120 }}>Area</th>
                        <th>Information gap</th>
                        <th style={{ width: 78 }}>Materiality</th>
                        <th style={{ width: 220 }}>How it will be closed (who / when)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gaps.map((g) => (
                        <tr key={g.key}>
                          <td>{g.ref}</td>
                          <td>{g.area}</td>
                          <td>{g.text}</td>
                          <td>
                            <span
                              className={`t2-bd t2-bd--${
                                g.mat === 'High' ? 'HIGH' : g.mat === 'Medium' ? 'MED' : 'LOW'
                              }`}
                            >
                              {g.mat}
                            </span>
                          </td>
                          <td>
                            <input
                              type="text"
                              value={state.gapNotes[g.key] || ''}
                              placeholder="e.g. Company to provide / ESDD to assess"
                              onChange={(e) =>
                                onChange((prev) => ({
                                  ...prev,
                                  gapNotes: { ...prev.gapNotes, [g.key]: e.target.value },
                                }))
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <button
                type="button"
                className="btn-secondary-light no-print"
                style={{ marginTop: 10 }}
                onClick={copyGaps}
              >
                {copiedGaps ? <Check size={14} /> : <Copy size={14} />}
                {copiedGaps ? 'Copied' : 'Copy gaps as text'}
              </button>
            </div>
          </div>

          <div className="t2-irc-section">
            <div className="t2-irc-sh t2-irc-sh--teal">
              Section 8 — Suggested Management Discussion Questions
            </div>
            <div className="t2-irc-body">
              <p className="field-hint-italic" style={{ marginBottom: 10 }}>
                Auto-generated from physical risk, transition risk, and Just Transition exposure, for discussion with the Investment Team ahead of IRC. These are suggested prompts, not a mandatory checklist. Record responses and supporting evidence where material to the climate assessment.
              </p>
              <div className="t2-bcq-list">
                {bcqList.map((b, i) => (
                  <div key={i} className={`t2-bcq ${b.cls}`}>
                    {b.text}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="t2-irc-section">
            <div className="t2-irc-sh t2-irc-sh--teal">Sign-off</div>
            <div className="table-scroll">
              <table className="t2-sot">
                <thead>
                  <tr>
                    <th>Responsibility</th>
                    <th>Name</th>
                    <th style={{ width: 160 }}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Prepared by — Investment Team</td>
                    <td>
                      <input
                        type="text"
                        value={state.prepName}
                        placeholder="Name and designation"
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, prepName: e.target.value }))
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="date"
                        value={state.prepDate}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, prepDate: e.target.value }))
                        }
                      />
                    </td>
                  </tr>
                  <tr>
                    <td>Reviewed by — Head, Impact &amp; ESG</td>
                    <td>
                      <input
                        type="text"
                        value={state.revName}
                        placeholder="Name and designation"
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, revName: e.target.value }))
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="date"
                        value={state.revDate}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, revDate: e.target.value }))
                        }
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="t2-nav no-print">
            <button type="button" className="btn-secondary-light" onClick={() => switchTab(3)}>
              ← Back
            </button>
            <button type="button" className="btn-secondary-light" onClick={onSave}>
              <Save size={14} /> {savedToast ? '✓ Saved' : 'Save Progress'}
            </button>
            <button
              type="button"
              className="btn-crimson"
              onClick={handleDownloadPdf}
            >
              <Download size={14} /> {pdfToast ? 'PDF Downloaded' : 'Download PDF Report'}
            </button>
            <button
              type="button"
              className="btn-secondary-light"
              onClick={handlePrintTool2}
            >
              <Printer size={14} /> Print Preview
            </button>
            <button type="button" className="btn-secondary-light" onClick={onClearAll}>
              Clear all
            </button>
          </div>
        </div>
      )}

      {/* Persistent Summary Bar */}
      <div className="t2-sbar no-print">
        <div className="t2-sb-i">
          <span className="t2-sb-lbl">Tool 1</span>
          <span
            className={`t2-bd t2-bd--${
              state.t1Class ? (state.t1Class === 'CP+CS' ? 'CS' : state.t1Class) : 'NONE'
            }`}
          >
            {state.t1Class || '—'}
          </span>
        </div>
        <div className="t2-sb-i">
          <span className="t2-sb-lbl">Physical</span>
          <span className={`t2-bd t2-bd--${physRating || 'NONE'}`}>
            {physRating || '—'}
          </span>
          {pa.unk > 0 && !state.physOv && <span className="t2-sb-prov">prov.</span>}
        </div>
        <div className="t2-sb-i">
          <span className="t2-sb-lbl">Transition</span>
          <span className={`t2-bd t2-bd--${transRating || 'NONE'}`}>
            {transRating || '—'}
          </span>
          {ta.unk > 0 && !state.transOv && <span className="t2-sb-prov">prov.</span>}
        </div>
        <div className="t2-sb-i">
          <span className="t2-sb-lbl">Opportunity</span>
          <span
            className={`t2-bd t2-bd--${
              state.oppOv === 'Y' ? 'CP' : state.oppOv === 'P' ? 'MED' : state.oppOv === 'N' ? 'CN' : 'NONE'
            }`}
          >
            {state.oppOv === 'Y' ? 'Yes' : state.oppOv === 'P' ? 'Possible' : state.oppOv === 'N' ? 'No' : '—'}
          </span>
        </div>
        <div className="t2-sb-i">
          <span className="t2-sb-lbl">Climate Cat</span>
          <span className={`t2-bd t2-bd--${effectiveCat || 'NONE'}`}>
            {effectiveCat ? `Cat ${TOOL2_CAT_LABEL[effectiveCat]}` : '—'}
          </span>
        </div>
        <div className="t2-sb-i">
          <span className="t2-sb-lbl">Info gaps</span>
          <strong>{gaps.length}</strong>
        </div>
        <div className="t2-sb-flag">
          <span
            className={`t2-dot ${
              flag === 'GREEN' ? 'dg' : flag === 'AMBER' ? 'da' : flag === 'RED' ? 'dr' : 'dn'
            }`}
          />
          <span>{flag ? `Flag: ${flag}` : 'Flag: —'}</span>
        </div>
      </div>
    </div>
  );
};
