import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Filter,
  LayoutGrid,
  Layers,
  Lock,
  LogOut,
  Printer,
  RotateCcw,
  Save,
  Search,
  Sun,
  Moon,
  Trash2,
  X,
} from 'lucide-react';
import {
  QUESTIONS_A,
  QUESTIONS_B,
  QUESTIONS_C1,
  QUESTIONS_C2,
  QNOTE_KEY,
  REG_META,
  SECTOR_CARD,
} from './data/screeningData';
import {
  ALL_Q,
  AnswerVal,
  ClassCode,
  FLAG_TEXT,
  FlagVal,
  MatVal,
  QA,
  QB,
  QC,
  ScreeningState,
  buildClipboardSummary,
  computeAutoClass,
  draftRationale,
  formatRegDate,
  getAutoFlag,
  getEffectiveClass,
  getHazardApplyValues,
  getSuggestedLabel,
  getUnknownList,
  isRegOverdue,
  propItemsText,
  qLabel,
} from './utils/screeningLogic';
import {
  ILLUSTRATIVE_PREVIEW_RECORDS,
  SavedAssessment,
  createBlankState,
  deriveAssessmentStatus,
  formatLongDate,
  formatShortDate,
  loadSavedAssessments,
  needsReviewOrEscalation,
  persistSavedAssessments,
  shortClassCode,
  todayISO,
} from './utils/storage';
import { QuestionCard } from './components/QuestionCard';
import { MaterialityCard } from './components/MaterialityCard';
import {
  EligibleActivitiesContent,
  ExclusionReferenceContent,
  HazardGuideContent,
  RegulatoryRegisterContent,
  TransitionGuideContent,
} from './components/ReferenceViews';
import { PrintViews } from './components/PrintViews';
import { RegText } from './components/RegText';
import { supabase } from './lib/supabase';

type TopTab = 'overview' | 'assessments' | 'screening' | 'reviews' | 'library' | 'reports';
type ScreeningStep = 'deal' | 'gate1' | 'gate2' | 'gate3' | 'decision';
type RefTab = 'excl' | 'elig' | 'haz' | 'trans' | 'reg';

type DrawerState =
  | { open: false }
  | { open: true; type: 'excl' | 'elig' | 'haz' | 'trans' | 'reg'; target?: string };

type AppProps = {
  onLogout: () => void;
};

export function App({ onLogout }: AppProps) {
  const [topTab, setTopTab] = useState<TopTab>('overview');
  const [step, setStep] = useState<ScreeningStep>('deal');
  const [viewMode, setViewMode] = useState<'guided' | 'all'>('guided');
  const [refTab, setRefTab] = useState<RefTab>('excl');

  // Keep the user's light/dark preference between visits.
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const savedTheme = window.localStorage.getItem('climate-screening-theme');
    return savedTheme === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem('climate-screening-theme', theme);
  }, [theme]);

  const [savedList, setSavedList] = useState<SavedAssessment[]>(() => loadSavedAssessments());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [state, setState] = useState<ScreeningState>(createBlankState);
  const [savedToast, setSavedToast] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState('Investment Team');
  const [profileEmail, setProfileEmail] = useState('');

  useEffect(() => {
    let mounted = true;
    const loadProfile = async () => {
      const { data, error } = await supabase.auth.getUser();
      if (!mounted || error || !data.user) return;
      const user = data.user;
      const fullName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split('@')[0] ||
        'Investment Team';
      setProfileName(fullName);
      setProfileEmail(user.email || '');
    };
    void loadProfile();
    return () => {
      mounted = false;
    };
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [showFilterMenu, setShowFilterMenu] = useState(false);

  const [drawer, setDrawer] = useState<DrawerState>({ open: false });
  const [copied, setCopied] = useState(false);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [printMode, setPrintMode] = useState<'summary' | 'full'>('summary');

  const autoCls = computeAutoClass(state);
  const cls = getEffectiveClass(state);
  const gaps = getUnknownList(state);
  const excluded = cls === 'ce' && !state.manualClass;
  const effectiveFlag: FlagVal = state.manualFlag
    ? state.currentFlag
    : getAutoFlag(cls) || state.currentFlag;

  const selectedSector =
    state.sectorRef !== '' ? SECTOR_CARD[Number(state.sectorRef)] || null : null;

  useEffect(() => {
    if (state.rationaleEdited) return;
    const nextRat = ['none', 'inprog', 'pending'].includes(cls)
      ? ''
      : draftRationale(state, cls);
    if (nextRat !== state.rationale) {
      setState((prev) => ({ ...prev, rationale: nextRat }));
    }
  }, [
    cls,
    state.answers,
    state.notes,
    state.matB,
    state.matC,
    state.hazards,
    state.metric,
    state.metricbasis,
    state.rationaleEdited,
  ]);

  const setField = <K extends keyof ScreeningState>(key: K, val: ScreeningState[K]) => {
    setState((prev) => ({ ...prev, [key]: val }));
  };

  const handleAnswer = (qid: string, val: AnswerVal) => {
    setState((prev) => ({
      ...prev,
      answers: { ...prev.answers, [qid]: val },
    }));
  };

  const handleNote = (qid: string, val: string) => {
    setState((prev) => ({
      ...prev,
      notes: { ...prev.notes, [qid]: val },
    }));
  };

  const handleHazardChange = (patch: Partial<ScreeningState['hazards']>) => {
    setState((prev) => ({
      ...prev,
      hazards: { ...prev.hazards, ...patch },
    }));
  };

  const handleApplyHazardLoc = (idx: number) => {
    const patch = getHazardApplyValues(idx);
    if (!patch) return;
    setState((prev) => {
      const existingLoc = prev.hazards.hazardLoc;
      const locName = patch.hazardLoc || '';
      const mergedLoc = existingLoc.split(/;\s*/).includes(locName)
        ? existingLoc
        : existingLoc
        ? `${existingLoc}; ${locName}`
        : locName;
      return {
        ...prev,
        hazards: {
          ...prev.hazards,
          hFlood: prev.hazards.hFlood || Boolean(patch.hFlood),
          hDrought: prev.hazards.hDrought || Boolean(patch.hDrought),
          hHeat: prev.hazards.hHeat || Boolean(patch.hHeat),
          hCyclone: prev.hazards.hCyclone || Boolean(patch.hCyclone),
          hSLR: prev.hazards.hSLR || Boolean(patch.hSLR),
          hazardLoc: mergedLoc,
        },
      };
    });
  };

  const saveCurrentAssessment = () => {
    const id = activeId && !activeId.startsWith('preview-') ? activeId : `deal-${Date.now()}`;
    const record: SavedAssessment = {
      id,
      updatedAt: todayISO(),
      status: deriveAssessmentStatus(state),
      state: { ...state },
    };
    const exists = savedList.some((x) => x.id === id);
    const updated = exists
      ? savedList.map((x) => (x.id === id ? record : x))
      : [record, ...savedList];
    setSavedList(updated);
    setActiveId(id);
    persistSavedAssessments(updated);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  const startNewScreening = (targetStep: ScreeningStep = 'deal') => {
    setActiveId(null);
    setState(createBlankState());
    setViewMode('guided');
    setStep(targetStep);
    setTopTab('screening');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAssessment = (item: SavedAssessment, targetStep: ScreeningStep = 'deal') => {
    setActiveId(item.id);
    setState({ ...item.state });
    setViewMode('guided');
    setStep(targetStep);
    setTopTab('screening');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteAssessment = (id: string) => {
    if (!window.confirm('Remove this saved screening record from portfolio storage?')) return;
    const updated = savedList.filter((x) => x.id !== id);
    setSavedList(updated);
    persistSavedAssessments(updated);
    if (activeId === id) setActiveId(null);
  };

  const openRegDrawer = (id: string) => setDrawer({ open: true, type: 'reg', target: id });
  const openRefDrawer = (type: 'excl' | 'elig' | 'haz' | 'trans', target: string) =>
    setDrawer({ open: true, type, target });

  const jumpToQuestion = (qid: string) => {
    const targetStep: ScreeningStep = QA.includes(qid)
      ? 'gate1'
      : QB.includes(qid)
      ? 'gate2'
      : 'gate3';
    setTopTab('screening');
    if (viewMode === 'guided') setStep(targetStep);
    setFlashId(qid);
    setTimeout(() => {
      const el = document.getElementById(
        qid === 'matB' || qid === 'matC' ? qid : `q-card-${qid}`
      );
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 70);
    setTimeout(() => setFlashId(null), 1700);
  };

  const jumpToMat = (sec: 'B' | 'C') => {
    setTopTab('screening');
    if (viewMode === 'guided') setStep(sec === 'B' ? 'gate2' : 'gate3');
    const id = `mat${sec}`;
    setFlashId(id);
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 70);
    setTimeout(() => setFlashId(null), 1700);
  };

  const autoCheckState = (c: ClassCode) => ({
    ce: c === 'ce',
    cp: c === 'cp' || c === 'cpcs',
    cs: c === 'cs' || c === 'cpcs',
    cn: c === 'cn',
  });
  const activeChecks = state.manualClass
    ? autoCheckState(state.manualClass)
    : autoCheckState(autoCls);

  const toggleClassCheckbox = (code: 'ce' | 'cp' | 'cs' | 'cn') => {
    const next = { ...activeChecks, [code]: !activeChecks[code] };
    if (code === 'ce' && next.ce) {
      next.cp = false;
      next.cs = false;
      next.cn = false;
    } else if (code === 'cn' && next.cn) {
      next.cp = false;
      next.cs = false;
      next.ce = false;
    } else if ((code === 'cp' || code === 'cs') && (next.cp || next.cs)) {
      next.cn = false;
      next.ce = false;
    }

    let derived: ClassCode | null = null;
    if (next.ce) derived = 'ce';
    else if (next.cp && next.cs) derived = 'cpcs';
    else if (next.cp) derived = 'cp';
    else if (next.cs) derived = 'cs';
    else if (next.cn) derived = 'cn';
    setField('manualClass', derived);
  };

  const handleCopySummary = () => {
    const text = buildClipboardSummary(state);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        },
        () => fallbackCopy(text)
      );
    } else {
      fallbackCopy(text);
    }
  };

  const fallbackCopy = (text: string) => {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      alert(text);
    }
    ta.remove();
  };

  const handlePrint = (mode: 'summary' | 'full') => {
    setPrintMode(mode);
    setTimeout(() => window.print(), 60);
  };

  const handleClearAll = () => {
    if (!window.confirm('Clear all answers and start over?')) return;
    setState((prev) => ({
      ...createBlankState(),
      prepName: prev.prepName,
      revName: prev.revName,
    }));
  };

  const aCount = QA.filter((q) => state.answers[q]).length;
  const bCount = QB.filter((q) => state.answers[q]).length;
  const cCount = QC.filter((q) => state.answers[q]).length;
  const totalAnswered = aCount + bCount + cCount;
  const bYes = QB.some((q) => state.answers[q] === 'yes');
  const cYes = QC.some((q) => state.answers[q] === 'yes');
  const exclUnk = QA.some((q) => state.answers[q] === 'unk');
  const propItems = propItemsText(state);
  const showMetricField =
    cls === 'cp' ||
    cls === 'cpcs' ||
    state.manualClass === 'cp' ||
    (cls === 'pending' && bYes);
  const missingCount = ALL_Q.filter((q) => !state.answers[q]).length;
  const firstUnanswered = ALL_Q.find((q) => !state.answers[q]);

  const bannerConfig: Record<ClassCode, { tone: string; badge: string; desc: string }> = {
    none: {
      tone: 'neutral',
      badge: 'No classification yet',
      desc: 'Answer the questions below to determine the climate sector classification.',
    },
    inprog: {
      tone: 'neutral',
      badge: 'In progress…',
      desc: 'Continue answering questions to complete the classification.',
    },
    ce: {
      tone: 'ce',
      badge: '⛔ CLIMATE-EXCLUDED',
      desc: 'Exclusion trigger identified. Stop and notify Head — Impact & ESG immediately.',
    },
    cp: {
      tone: 'cp',
      badge: '✦ CLIMATE-POSITIVE',
      desc: 'Material climate contribution confirmed. Identify carbon-avoided metric. Complete Section C.',
    },
    cs: {
      tone: 'cs',
      badge: '⚠ CLIMATE-SENSITIVE',
      desc: 'Material physical or transition risk exposure identified. Enhanced ESDD scope required.',
    },
    cpcs: {
      tone: 'cp',
      badge: '✦ CLIMATE-POSITIVE + ⚠ CLIMATE-SENSITIVE',
      desc: 'Climate-positive with material physical or transition risk exposure. Both classifications apply.',
    },
    cn: {
      tone: 'cn',
      badge: '◇ CLIMATE-NEUTRAL',
      desc: 'No material climate findings identified. Light-touch climate ESDD module applies.',
    },
    pending: {
      tone: 'cs',
      badge: `Suggested: ${getSuggestedLabel(state)}`,
      desc: 'Confirm materiality in the Section B and/or C check before the classification is set.',
    },
  };
  const currentBanner = bannerConfig[cls];

  const getSectorQNote = (qid: string) => {
    if (!selectedSector) return undefined;
    return selectedSector.qNotes[QNOTE_KEY[qid] || qid];
  };

  // Portfolio display rows (saved assessments, or illustrative preview when empty)
  const showingPreviews = savedList.length === 0;
  const displayRecords = showingPreviews ? ILLUSTRATIVE_PREVIEW_RECORDS : savedList;
  const filteredRecords = displayRecords.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.state.company.toLowerCase().includes(q) ||
      item.state.sector.toLowerCase().includes(q) ||
      item.state.geography.toLowerCase().includes(q);
    const code = shortClassCode(getEffectiveClass(item.state)).label;
    const matchesClass = classFilter === 'ALL' || code === classFilter;
    return matchesSearch && matchesClass;
  });

  // Portfolio metrics (computed only from real stored records; "—" when none stored)
  const pendingReviewCount = savedList.filter((r) => r.status === 'Under Review').length;
  const escalationCount = savedList.filter(
    (r) => getEffectiveClass(r.state) === 'ce' || propItemsText(r.state).length > 0
  ).length;
  const gapCount = savedList.reduce((sum, r) => sum + getUnknownList(r.state).length, 0);

  const stepOrder: ScreeningStep[] = ['deal', 'gate1', 'gate2', 'gate3', 'decision'];
  const stepIdx = stepOrder.indexOf(step);

  // ── Screening Stage Cards ──────────────────────────────────────────
  const renderDealSection = () => (
    <section className="ed-card">
      <div className="ed-card-head ed-card-head--teal">
        <span className="ed-step-pill">i</span>
        <div>
          <h3>Basic Information</h3>
          <p>Complete before starting the classification screens.</p>
        </div>
      </div>
      <div className="ed-card-body">
        <div className="form-grid">
          <div className="field-group field-group--full">
            <label htmlFor="company">Company / Investee</label>
            <input
              id="company"
              type="text"
              value={state.company}
              placeholder="Name of investee company"
              onChange={(e) => setField('company', e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="sector">Sector / Sub-sector</label>
            <input
              id="sector"
              type="text"
              value={state.sector}
              placeholder="e.g. Textiles, EV components, MFI"
              onChange={(e) => setField('sector', e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="geography">Primary Geography</label>
            <input
              id="geography"
              type="text"
              value={state.geography}
              placeholder="e.g. Bangladesh (Chittagong), India (Bihar)"
              onChange={(e) => setField('geography', e.target.value)}
            />
          </div>

          <div className="field-group field-group--full">
            <label htmlFor="sectorRef">Sector Reference (optional)</label>
            <select
              id="sectorRef"
              value={state.sectorRef}
              onChange={(e) => setField('sectorRef', e.target.value)}
            >
              <option value="">
                Select a sector — read-only prompts appear in Gate 1 and Gate 2 below; does not affect Tool 1
              </option>
              {SECTOR_CARD.map((s, idx) => (
                <option key={s.name} value={String(idx)}>
                  {s.name}
                </option>
              ))}
            </select>
            {selectedSector && (
              <div className="t2-banner">
                <strong>At IRC, use Tool 2 sector tab:</strong> {selectedSector.t2}
              </div>
            )}
          </div>

          <div className="field-group field-group--full">
            <label htmlFor="bizmodel">Business Model / Key Products &amp; Services</label>
            <textarea
              id="bizmodel"
              rows={3}
              value={state.bizmodel}
              placeholder="Brief description of what the business does and how it generates revenue"
              onChange={(e) => setField('bizmodel', e.target.value)}
            />
          </div>

          <div className="field-group">
            <label>EU Supply Chain Linkage</label>
            <div className="segmented-pills">
              {[
                { val: 'Yes', label: 'Direct', cls: 'sel-yes' },
                { val: 'Indirect', label: 'Indirect', cls: 'sel-ind' },
                { val: 'No', label: 'None', cls: 'sel-no' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  className={`seg-pill ${state.eu === opt.val ? opt.cls : ''}`}
                  onClick={() => setField('eu', opt.val)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="completedby">Completed by</label>
            <input
              id="completedby"
              type="text"
              value={state.completedby}
              placeholder="Name, designation"
              onChange={(e) => setField('completedby', e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="date">Date</label>
            <input
              id="date"
              type="date"
              value={state.date}
              onChange={(e) => setField('date', e.target.value)}
            />
          </div>
        </div>
      </div>
    </section>
  );

  const renderGate1Section = () => (
    <section className="ed-card">
      <div className="ed-card-head ed-card-head--red">
        <span className="ed-step-pill">A</span>
        <div>
          <h3>Exclusion Check — Gate 1</h3>
          <p>Complete first. If any answer is Yes, the investment is Climate-Excluded. Stop immediately.</p>
        </div>
      </div>
      <div className="ed-card-body">
        <div className="callout-row">
          <div className="info-callout info-callout--amber">
            <h4>Decision hierarchy</h4>
            <p>
              Apply sections in order: A → B → C → D. The exclusion check is the first gate. If any exclusion applies, do not complete the remaining sections.
            </p>
          </div>
          <div className="info-callout info-callout--red-outline">
            <h4>Exclusion Reference — Fund and KfW lists, Category A</h4>
            <p>
              Sources: GSCSF ESG Management Policy &amp; Framework, Annexures II and III · KfW Group Exclusion List, Version 2 (14 Dec 2023)
            </p>
            <button
              type="button"
              className="callout-action-btn callout-action-btn--red"
              onClick={() => openRefDrawer('excl', 'all')}
            >
              <BookOpen size={14} />
              Open Exclusion Reference
            </button>
          </div>
        </div>

        {selectedSector && (
          <div className="sector-ref-card sector-ref-card--red">
            <h4>
              Sector reference — exclusion triggers to check for <span>{selectedSector.name}</span>
            </h4>
            <ul>
              {selectedSector.excl.map((t, i) => (
                <li key={i}>
                  <RegText text={t} onOpenReg={openRegDrawer} />
                </li>
              ))}
            </ul>
            <p className="sector-ref-note">
              <RegText text={selectedSector.note} onOpenReg={openRegDrawer} />
            </p>
            <p className="sector-ref-foot">
              Reference only — does not answer A1–A2 for you. Apply judgement and record the outcome above.
            </p>
          </div>
        )}

        <div className="questions-stack">
          {QUESTIONS_A.map((q) => (
            <QuestionCard
              key={q.id}
              question={q}
              answer={state.answers[q.id]}
              note={state.notes[q.id] || ''}
              sectorName={selectedSector?.name}
              sectorNote={getSectorQNote(q.id)}
              isGateA
              isProp={q.id === 'A3'}
              highlighted={flashId === q.id}
              onAnswer={handleAnswer}
              onNoteChange={handleNote}
              onOpenReg={openRegDrawer}
              onOpenRef={openRefDrawer}
            />
          ))}
        </div>

        <div className="info-callout info-callout--red">
          <h4>Exclusion decision rule</h4>
          <ul>
            <li>If Yes to A1 or A2 → CLIMATE-EXCLUDED. Stop. Do not complete Sections B, C, or D. Name the exclusion item or Category A trigger in the notes.</li>
            <li>If Yes to A3 → not excluded; escalate to Head — Impact &amp; ESG and continue the screen.</li>
            <li>Notify Head — Impact &amp; ESG immediately. Document rationale in Section D.</li>
            <li>If No to all → proceed to Section B.</li>
          </ul>
        </div>

        {(state.answers.A1 === 'yes' || state.answers.A2 === 'yes') && (
          <div className="stop-card">
            <AlertOctagon size={30} />
            <h3>STOP — DO NOT PROCEED</h3>
            <p>
              An exclusion trigger has been identified. Classify as <strong>CLIMATE-EXCLUDED</strong>. Document the rationale in Section D and notify Head — Impact &amp; ESG immediately.
            </p>
          </div>
        )}

        {propItems.length > 0 && (
          <div className="info-callout info-callout--amber">
            <h4>Proposed climate exclusion flagged — escalate</h4>
            <p>Recorded: {propItems.join('; ')}</p>
            <p style={{ marginTop: 6 }}>
              These exclusions are pending policy approval, so the deal is not automatically excluded. Discuss with Head — Impact &amp; ESG before the Screening Memo is finalised and record the outcome in the notes.
            </p>
          </div>
        )}

        {exclUnk && (
          <div className="info-callout info-callout--amber">
            <h4>Exclusion check incomplete</h4>
            <p>
              An exclusion question (A1–A3) is answered &quot;?&quot;. You may continue the screen, but the exclusion question must be resolved with Head — Impact &amp; ESG before the deal goes to IRC.
            </p>
          </div>
        )}
      </div>
    </section>
  );

  const renderGate2Section = () => (
    <section className={`ed-card ${excluded ? 'ed-card--locked' : ''}`}>
      <div className="ed-card-head ed-card-head--green">
        <span className="ed-step-pill">B</span>
        <div>
          <h3>Climate-Positive Screen — Gate 2</h3>
          <p>Does the business directly contribute to climate mitigation, resource efficiency, or climate resilience?</p>
        </div>
        {excluded && (
          <span className="locked-pill">
            <Lock size={13} /> Locked (Gate 1 Excluded)
          </span>
        )}
      </div>
      <div className="ed-card-body">
        <p className="lead-italic">
          A business should be considered Climate-Positive where its products, services, or operations directly contribute to climate mitigation, resource efficiency, or climate resilience — and where this activity is material to the business model, not incidental.
        </p>

        <div className="ref-trigger-bar ref-trigger-bar--green">
          <div>
            <strong>Climate-Positive eligible activities (B1–B6)</strong>
            <span>Aligned to the MDB Common Principles for Climate Mitigation Finance Tracking (2023) and the MDB Joint Methodology for Adaptation Finance (2022)</span>
          </div>
          <button
            type="button"
            className="callout-action-btn callout-action-btn--green"
            onClick={() => openRefDrawer('elig', 'all')}
          >
            <BookOpen size={14} />
            View Eligible Activities Guide
          </button>
        </div>

        {selectedSector && (
          <div className="sector-ref-card sector-ref-card--green">
            <h4>
              Sector reference — climate-positive tests for <span>{selectedSector.name}</span>
            </h4>
            <ul>
              {selectedSector.pos.map((t, i) => (
                <li key={i}>
                  <RegText text={t} onOpenReg={openRegDrawer} />
                </li>
              ))}
            </ul>
            <p className="sector-ref-note">
              <RegText text={selectedSector.note} onOpenReg={openRegDrawer} />
            </p>
            <p className="sector-ref-foot">
              Reference only — does not answer B1–B6 for you. Apply judgement and record the outcome above.
            </p>
          </div>
        )}

        <div className="questions-stack">
          {QUESTIONS_B.map((q) => (
            <QuestionCard
              key={q.id}
              question={q}
              answer={state.answers[q.id]}
              note={state.notes[q.id] || ''}
              sectorName={selectedSector?.name}
              sectorNote={getSectorQNote(q.id)}
              highlighted={flashId === q.id}
              onAnswer={handleAnswer}
              onNoteChange={handleNote}
              onOpenReg={openRegDrawer}
              onOpenRef={openRefDrawer}
            />
          ))}
        </div>

        {bYes && (
          <MaterialityCard
            section="B"
            value={state.matB}
            highlighted={flashId === 'matB'}
            onChange={(val: Exclude<MatVal, null>) => setField('matB', val)}
          />
        )}

        <div className="two-col-rules">
          <div className="info-callout info-callout--green">
            <h4>Climate-Positive decision rule</h4>
            <p>
              Classify as <strong>Climate-Positive</strong> where Yes to one or more questions B1–B6 for an activity on the eligible list, AND the activity forms a material part of the business model — not incidental or peripheral — AND it is operating today. Answer Yes only for activities on the list; record anything borderline in the notes and discuss with Head — Impact &amp; ESG.
            </p>
            <p style={{ marginTop: 8 }}>
              If classified Climate-Positive: identify the carbon-avoided or climate impact metric basis in Section D. Complete Section C regardless — Climate-Positive does not exempt the deal from physical and transition risk screening.
            </p>
            <p style={{ marginTop: 8, fontStyle: 'italic', color: 'var(--muted)' }}>
              Typical examples: EV components, cold-chain loss reduction, solar integration in processing, climate-smart agri-advisory.
            </p>
          </div>

          <div className="info-callout info-callout--teal">
            <h4>Climate-Positive validation guidance</h4>
            <p>
              Climate-Positive may arise where a manufacturer has integrated renewable energy or carbon reduction into operations. Validate that the contribution is integral, not aspirational — and for supply-chain-linked investees, consider whether the climate benefit extends through the value chain.
            </p>
            <p style={{ marginTop: 8 }}>
              Climate-Positive sectors (EV, green hydrogen, recycling) are a strategic theme — flag prominently in the Screening Memo. Distinguish clearly: an EV component manufacturer is Climate-Positive; an ICE component manufacturer is Climate-Sensitive due to transition risk.
            </p>
          </div>
        </div>
      </div>
    </section>
  );

  const renderGate3Section = () => (
    <section className={`ed-card ${excluded ? 'ed-card--locked' : ''}`}>
      <div className="ed-card-head ed-card-head--amber">
        <span className="ed-step-pill">C</span>
        <div>
          <h3>Physical and Transition Risk Screen — Gate 3</h3>
          <p>Complete for ALL deals, including those already classified Climate-Positive.</p>
        </div>
        {excluded && (
          <span className="locked-pill">
            <Lock size={13} /> Locked (Gate 1 Excluded)
          </span>
        )}
      </div>
      <div className="ed-card-body">
        <div className="sub-section-head">
          <span>C.1</span> Physical Climate Risk
        </div>
        <p className="lead-italic">
          Assess whether the business has material exposure to physical climate hazards — directly in its operations or assets, or indirectly through its supply chain or workforce.
        </p>

        <div className="ref-trigger-bar ref-trigger-bar--amber">
          <div>
            <strong>Hazard lookup guide and pre-filled ratings</strong>
            <span>ThinkHazard! and WRI Aqueduct · how to check a location, what counts as &quot;exposed&quot;, and ratings for common locations</span>
          </div>
          <button
            type="button"
            className="callout-action-btn callout-action-btn--amber"
            onClick={() => openRefDrawer('haz', 'all')}
          >
            <BookOpen size={14} />
            Open Hazard Lookup Guide
          </button>
        </div>

        <div className="questions-stack">
          {QUESTIONS_C1.map((q) => (
            <QuestionCard
              key={q.id}
              question={q}
              answer={state.answers[q.id]}
              note={state.notes[q.id] || ''}
              hazards={state.hazards}
              hazardVisible={
                state.answers.C1 === 'yes' ||
                state.hazards.hFlood ||
                state.hazards.hDrought ||
                state.hazards.hHeat ||
                state.hazards.hCyclone ||
                state.hazards.hSLR ||
                Boolean(state.hazards.hazardLoc)
              }
              highlighted={flashId === q.id}
              onAnswer={handleAnswer}
              onNoteChange={handleNote}
              onOpenReg={openRegDrawer}
              onOpenRef={openRefDrawer}
              onHazardChange={handleHazardChange}
            />
          ))}
        </div>

        <div className="sub-section-head" style={{ marginTop: 28 }}>
          <span>C.2</span> Transition Risk
        </div>
        <p className="lead-italic">
          Assess whether the business has material exposure to regulatory, market, or technology risks from the shift to a low-carbon economy.
        </p>

        <div className="ref-trigger-bar ref-trigger-bar--purple">
          <div>
            <strong>Transition risk guide (C2.1–C2.5)</strong>
            <span>When to answer Yes, where to check, typical exposure by sector, and the Tool 2 questions that follow at IRC</span>
          </div>
          <button
            type="button"
            className="callout-action-btn callout-action-btn--purple"
            onClick={() => openRefDrawer('trans', 'all')}
          >
            <BookOpen size={14} />
            Open Transition Risk Guide
          </button>
        </div>

        <div className="questions-stack">
          {QUESTIONS_C2.map((q) => (
            <QuestionCard
              key={q.id}
              question={q}
              answer={state.answers[q.id]}
              note={state.notes[q.id] || ''}
              highlighted={flashId === q.id}
              onAnswer={handleAnswer}
              onNoteChange={handleNote}
              onOpenReg={openRegDrawer}
              onOpenRef={openRefDrawer}
            />
          ))}
        </div>

        {cYes && (
          <MaterialityCard
            section="C"
            value={state.matC}
            highlighted={flashId === 'matC'}
            onChange={(val: Exclude<MatVal, null>) => setField('matC', val)}
          />
        )}

        <div className="info-callout info-callout--amber">
          <h4>Climate-Sensitive decision rule</h4>
          <p>
            Classify as <strong>Climate-Sensitive</strong> where Yes to one or more questions in C.1 or C.2, AND the exposure is assessed as material — i.e. it could meaningfully affect the business model, assets, revenue, or workforce over the investment horizon.
          </p>
          <p style={{ marginTop: 8, fontStyle: 'italic', color: 'var(--muted)' }}>
            A deal may be both Climate-Positive and Climate-Sensitive. Both classifications are recorded in Section D where this applies.
          </p>
        </div>
      </div>
    </section>
  );

  const renderDecisionSection = () => {
    const classNamesMap: Record<string, string> = {
      ce: 'Climate-Excluded',
      cp: 'Climate-Positive',
      cs: 'Climate-Sensitive',
      cpcs: 'Climate-Positive + Climate-Sensitive',
      cn: 'Climate-Neutral',
    };

    return (
      <div className="decision-stack">
        <section className="ed-card">
          <div className="ed-card-head ed-card-head--navy">
            <span className="ed-step-pill">D</span>
            <div>
              <h3>Classification Decision — Gate 4</h3>
              <p>
                Record the classification, rationale, and action triggers. Climate-Neutral is the residual where no material findings arise in A, B, or C.
              </p>
            </div>
          </div>
          <div className="ed-card-body">
            <h4 className="block-heading">D.1 Classification hierarchy — apply in order</h4>
            <div className="table-scroll" style={{ marginBottom: 22 }}>
              <table className="class-matrix">
                <thead>
                  <tr>
                    <th style={{ width: 200 }}>Classification</th>
                    <th style={{ width: 64, textAlign: 'center' }}>Gate</th>
                    <th style={{ width: 220 }}>Basis</th>
                    <th>Action triggered</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className={`matrix-ce ${cls === 'ce' ? 'is-active' : ''}`}>
                    <td className="m-cls">⛔ CLIMATE-EXCLUDED</td>
                    <td className="m-gate">A</td>
                    <td>Exclusion List trigger or Category A project</td>
                    <td>
                      <strong className="t-ce">STOP — do not proceed.</strong>
                      <small>Document rationale. Notify Head — Impact &amp; ESG immediately.</small>
                    </td>
                  </tr>
                  <tr className={`matrix-cp ${cls === 'cp' ? 'is-active' : ''}`}>
                    <td className="m-cls">✦ CLIMATE-POSITIVE</td>
                    <td className="m-gate">B</td>
                    <td>Material climate contribution confirmed (B1–B6)</td>
                    <td>
                      <strong className="t-cp">Proceed. Identify carbon-avoided / climate impact metric.</strong>
                      <small>Flag in Screening Memo. Develop metric at IRC. Complete Section C.</small>
                    </td>
                  </tr>
                  <tr className={`matrix-cs ${cls === 'cs' ? 'is-active' : ''}`}>
                    <td className="m-cls">⚠ CLIMATE-SENSITIVE</td>
                    <td className="m-gate">C</td>
                    <td>Material physical or transition risk exposure (C.1 or C.2)</td>
                    <td>
                      <strong className="t-cs">Proceed with enhanced climate assessment.</strong>
                      <small>Flag key risks in Screening Memo. Risk ratings inform ESDD scope at IC1.</small>
                    </td>
                  </tr>
                  <tr className={`matrix-cs ${cls === 'cpcs' ? 'is-active' : ''}`}>
                    <td className="m-cls">✦ CLIMATE-POSITIVE + ⚠ CLIMATE-SENSITIVE</td>
                    <td className="m-gate">B + C</td>
                    <td>Material climate contribution (B1–B6) AND material physical or transition risk exposure (C.1 or C.2)</td>
                    <td>
                      <strong className="t-cs">Record both the climate contribution and the material climate-risk exposure.</strong>
                      <small>Complete D.2 and D.3. Flag both dimensions in the Screening Memo; risk ratings inform ESDD scope at IC1.</small>
                    </td>
                  </tr>
                  <tr className={`matrix-cn ${cls === 'cn' ? 'is-active' : ''}`}>
                    <td className="m-cls">◇ CLIMATE-NEUTRAL</td>
                    <td className="m-gate">Residual</td>
                    <td>No material findings in A, B, or C</td>
                    <td>
                      <strong className="t-cn">Proceed with light-touch climate assessment.</strong>
                      <small>Document rationale. ESDD climate module still applies at light-touch level.</small>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h4 className="block-heading">D.2 Final classification and rationale</h4>
            <div className="field-group" style={{ marginBottom: 16 }}>
              <label>Confirmed classification — tick all that apply</label>
              <div className="class-check-grid">
                {[
                  { key: 'ce' as const, label: '⛔ Climate-Excluded' },
                  { key: 'cp' as const, label: '✦ Climate-Positive' },
                  { key: 'cs' as const, label: '⚠ Climate-Sensitive' },
                  { key: 'cn' as const, label: '◇ Climate-Neutral' },
                ].map((item) => (
                  <label
                    key={item.key}
                    className={`class-tile class-tile--${item.key} ${
                      activeChecks[item.key] ? 'checked' : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={activeChecks[item.key]}
                      onChange={() => toggleClassCheckbox(item.key)}
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
              <p className="field-hint-italic">
                Climate-Positive and Climate-Sensitive may both be selected where a deal has a material climate contribution AND material physical or transition risk exposure.
              </p>

              <div
                className={`status-callout ${
                  state.manualClass
                    ? 'status-callout--man'
                    : autoCls === 'pending' || autoCls === 'inprog' || autoCls === 'none'
                    ? 'status-callout--wait'
                    : 'status-callout--ok'
                }`}
              >
                {state.manualClass ? (
                  <>
                    {state.manualClass === autoCls ? (
                      <>
                        <strong>Manual selection</strong> — matches the automatic result.
                      </>
                    ) : (
                      <>
                        <strong>Manual override</strong> — the automatic result is{' '}
                        {classNamesMap[autoCls] || 'not yet reached'}. Record the reason in the rationale.
                      </>
                    )}{' '}
                    <button
                      type="button"
                      className="inline-link-btn"
                      onClick={() => setField('manualClass', null)}
                    >
                      Reset to automatic
                    </button>
                  </>
                ) : autoCls === 'pending' ? (
                  <>
                    <strong>Waiting for a materiality check.</strong> Suggested: {getSuggestedLabel(state)}. Answer{' '}
                    {bYes && state.matB !== 'Y' && state.matB !== 'N' && (
                      <button type="button" className="inline-link-btn" onClick={() => jumpToMat('B')}>
                        Section B materiality check
                      </button>
                    )}
                    {bYes && state.matB !== 'Y' && state.matB !== 'N' && cYes && state.matC !== 'Y' && state.matC !== 'N' && ' and '}
                    {cYes && state.matC !== 'Y' && state.matC !== 'N' && (
                      <button type="button" className="inline-link-btn" onClick={() => jumpToMat('C')}>
                        Section C materiality check
                      </button>
                    )}{' '}
                    to set the classification.
                  </>
                ) : autoCls === 'inprog' || autoCls === 'none' ? (
                  <>
                    <strong>{missingCount} question(s) still unanswered.</strong> The classification fills in automatically when every question has an answer (Yes, No or &quot;?&quot;).{' '}
                    {firstUnanswered && (
                      <button
                        type="button"
                        className="inline-link-btn"
                        onClick={() => jumpToQuestion(firstUnanswered)}
                      >
                        Go to {qLabel(firstUnanswered)}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <strong>Set automatically</strong> from your answers
                    {gaps.length > 0 ? ' — provisional until the information gaps are resolved' : ''}. Tick the boxes yourself only if you need to override.
                  </>
                )}
              </div>
            </div>

            <div className="field-group" style={{ marginBottom: 18 }}>
              <label htmlFor="rationale">
                Classification rationale (2–3 sentences) — principal climate drivers identified
              </label>
              <textarea
                id="rationale"
                rows={4}
                value={state.rationale}
                placeholder="Drafted automatically once a classification is reached — then edit to add company-specific evidence."
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    rationale: e.target.value,
                    rationaleEdited: true,
                  }))
                }
              />
              <div className="rat-bar">
                <span>
                  {state.rationaleEdited
                    ? 'Edited by you — automatic updates paused.'
                    : 'Auto-drafted from your answers. Edit freely — your edits are kept.'}
                </span>
                <button
                  type="button"
                  className="inline-link-btn"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      rationaleEdited: false,
                      rationale: ['none', 'inprog', 'pending'].includes(cls)
                        ? ''
                        : draftRationale(prev, cls),
                    }))
                  }
                >
                  <RotateCcw size={12} /> Redraft from answers
                </button>
              </div>
            </div>

            {showMetricField && (
              <div className="metric-block">
                <h4 className="block-heading">
                  D.3 Carbon-avoided / climate impact metric [Climate-Positive only]
                </h4>
                <div className="info-callout info-callout--teal">
                  <h4>Box 1 — Illustrative carbon-avoided or climate-impact metrics</h4>
                  <p>
                    Examples include estimated tonnes of GHG emissions avoided annually through a resource- or energy-efficiency measure (e.g., a solar rooftop installation, efficient boiler or motor replacement, or reduced diesel-generator use); reduction in water or energy intensity per unit of output; or the number of smallholder farmers or suppliers supported to adopt climate-resilient or low-carbon practices. The specific metric and methodology shall be confirmed and validated during ESDD (see Stage 3).
                  </p>
                </div>
                <div className="form-grid" style={{ marginTop: 12 }}>
                  <div className="field-group">
                    <label htmlFor="metric">Proposed metric</label>
                    <input
                      id="metric"
                      type="text"
                      value={state.metric}
                      placeholder="e.g. tonnes of GHG emissions avoided per year"
                      onChange={(e) => setField('metric', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="metricbasis">Basis / calculation approach</label>
                    <input
                      id="metricbasis"
                      type="text"
                      value={state.metricbasis}
                      placeholder="Brief note on methodology — to be confirmed at ESDD"
                      onChange={(e) => setField('metricbasis', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {gaps.length > 0 && (
              <div className="info-callout info-callout--amber" style={{ marginBottom: 18 }}>
                <h4>Information gaps — carry into Tool 2 and the IRC memo</h4>
                <p>
                  These questions were answered &quot;?&quot;. The classification is provisional until they are resolved. Tool 2 records them again as &quot;?&quot; answers so they flow into the IC1 brief and ESDD ToR.
                </p>
                <ul>
                  {gaps.map((g) => (
                    <li key={g.ref}>
                      <button
                        type="button"
                        className="inline-link-btn"
                        onClick={() => jumpToQuestion(g.qid)}
                      >
                        {g.ref}
                      </button>{' '}
                      — {g.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="field-group">
              <label>
                D.4 Overall climate flag — for Screening Memo{' '}
                <span style={{ fontWeight: 400, textTransform: 'none', color: 'var(--muted)' }}>
                  (auto-set from classification; override if needed)
                </span>
              </label>
              <div className="flag-grid">
                {(['green', 'amber', 'red'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`flag-pill flag-pill--${f} ${effectiveFlag === f ? 'active' : ''}`}
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        currentFlag: f,
                        manualFlag: true,
                      }))
                    }
                  >
                    {FLAG_TEXT[f]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="ed-card">
          <div className="ed-card-head ed-card-head--teal">
            <span className="ed-step-pill">E</span>
            <div>
              <h3>Review and Sign-Off</h3>
              <p>
                The completed tool shall be attached to the Screening Memo and reviewed by Head — Impact &amp; ESG before IRC.
              </p>
            </div>
          </div>
          <div className="ed-card-body">
            <div className="signoff-cards">
              <div className="signoff-card">
                <div className="signoff-role">Prepared by — Investment Team</div>
                <div className="signoff-inputs">
                  <div className="field-group">
                    <label htmlFor="prepName">Name</label>
                    <input
                      id="prepName"
                      type="text"
                      value={state.prepName}
                      placeholder="Name and designation"
                      onChange={(e) => setField('prepName', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="prepDate">Date</label>
                    <input
                      id="prepDate"
                      type="date"
                      value={state.prepDate}
                      onChange={(e) => setField('prepDate', e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="signoff-card">
                <div className="signoff-role">Reviewed by — Head, Impact &amp; ESG</div>
                <div className="signoff-inputs">
                  <div className="field-group">
                    <label htmlFor="revName">Name</label>
                    <input
                      id="revName"
                      type="text"
                      value={state.revName}
                      placeholder="Name and designation"
                      onChange={(e) => setField('revName', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="revDate">Date</label>
                    <input
                      id="revDate"
                      type="date"
                      value={state.revDate}
                      onChange={(e) => setField('revDate', e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="signoff-card">
                <div className="signoff-role">Classification confirmed</div>
                <div className="segmented-pills" style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className={`seg-pill ${state.confirmed === 'Yes' ? 'sel-yes' : ''}`}
                    onClick={() => setField('confirmed', 'Yes')}
                  >
                    ✓ Yes — proceed per D.4
                  </button>
                  <button
                    type="button"
                    className={`seg-pill ${state.confirmed === 'No' ? 'sel-no' : ''}`}
                    onClick={() => setField('confirmed', 'No')}
                  >
                    ✗ No — discuss before proceeding
                  </button>
                </div>
              </div>
            </div>

            <div className="info-callout info-callout--navy" style={{ marginTop: 18 }}>
              <h4>Escalation requirement</h4>
              <p>
                Discuss with Head — Impact &amp; ESG before proceeding to IRC where (a) the classification is Climate-Sensitive and an exposure appears severe — for example a core site in a High-hazard zone, or a buyer or regulatory requirement the company cannot currently meet; (b) A3 (proposed climate exclusion) is answered Yes, or A1, A2 or A3 is answered &quot;?&quot;; or (c) the classification is provisional because of unknown answers. Any Climate-Excluded classification triggers immediate escalation.
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  };

  // ── Page Views ─────────────────────────────────────────────────────
  const renderOverviewTab = () => (
    <div className="page-container">
      <div className="page-hero">
        <div>
          <div className="page-breadcrumb">WORKSPACE / OVERVIEW</div>
          <h1 className="page-title">Portfolio Overview</h1>
          <p className="page-subtitle">
            Monitor climate screening activities, assessments and review progress.
          </p>
          <div className="page-meta-line">
            <span className="status-dot" />
            <span>{formatLongDate(todayISO())}</span>
            <span>·</span>
            <span>All Aavishkaar funds</span>
            <span>·</span>
            <span>Investment Team</span>
            <span>·</span>
            <span>~20 minutes per deal</span>
          </div>
        </div>
        <button type="button" className="btn-crimson" onClick={() => startNewScreening('deal')}>
          + New Screening
        </button>
      </div>

      <div className="section-heading-row">
        <div>
          <h2>Portfolio at a glance</h2>
          <p>An overview of climate screening activities across the portfolio.</p>
        </div>
        <span className="dot-label">• PLATFORM OVERVIEW</span>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Assessments</div>
          <div className="kpi-val">{savedList.length > 0 ? savedList.length : '—'}</div>
          <div className="kpi-sub">Stored portfolio records</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pending Reviews</div>
          <div className="kpi-val">{savedList.length > 0 ? pendingReviewCount : '—'}</div>
          <div className="kpi-sub">Awaiting ESG review</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Open Escalations</div>
          <div className="kpi-val">{savedList.length > 0 ? escalationCount : '—'}</div>
          <div className="kpi-sub">Requires attention</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Information Gaps</div>
          <div className="kpi-val">{savedList.length > 0 ? gapCount : '—'}</div>
          <div className="kpi-sub">Unresolved screening items</div>
        </div>
      </div>

      <div className="overview-split">
        <div className="ed-card">
          <div className="table-card-head">
            <div>
              <h3>Recent assessments</h3>
              <p>Latest activity across climate screenings.</p>
            </div>
            <button
              type="button"
              className="link-arrow"
              onClick={() => setTopTab('assessments')}
            >
              View all <ArrowRight size={14} />
            </button>
          </div>

          <div className="table-toolbar">
            <div className="search-input-wrap">
              <Search size={15} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search company, sector or location..."
              />
            </div>
            <div className="filter-wrap">
              <button
                type="button"
                className="btn-filter"
                onClick={() => setShowFilterMenu((s) => !s)}
              >
                <Filter size={14} /> Filter {classFilter !== 'ALL' ? `(${classFilter})` : ''}
              </button>
              {showFilterMenu && (
                <div className="filter-popover">
                  {['ALL', 'CP', 'CS', 'CP + CS', 'CE', 'CN', 'Pending'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={classFilter === opt ? 'active' : ''}
                      onClick={() => {
                        setClassFilter(opt);
                        setShowFilterMenu(false);
                      }}
                    >
                      {opt === 'ALL' ? 'All classifications' : opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="table-scroll">
            <table className="clean-table">
              <thead>
                <tr>
                  <th>COMPANY / INVESTEE</th>
                  <th>SECTOR</th>
                  <th>CLASSIFICATION</th>
                  <th>STATUS</th>
                  <th>LAST UPDATED</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.slice(0, 6).map((item) => {
                  const badge = shortClassCode(getEffectiveClass(item.state));
                  return (
                    <tr
                      key={item.id}
                      className="clickable-row"
                      onClick={() => openAssessment(item, 'deal')}
                    >
                      <td>
                        <div className="td-company">{item.state.company || 'Untitled deal'}</div>
                        <div className="td-geo">{item.state.geography || '—'}</div>
                      </td>
                      <td>{item.state.sector || '—'}</td>
                      <td>
                        <span className={`pill-cls pill-cls--${badge.tone}`}>{badge.label}</span>
                      </td>
                      <td>
                        <span
                          className={`pill-status pill-status--${item.status
                            .toLowerCase()
                            .replace(/\s+/g, '-')}`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="td-date">{formatShortDate(item.updatedAt)}</td>
                    </tr>
                  );
                })}
                {filteredRecords.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>
                      No matching assessments.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="table-card-foot">
            <span>
              {showingPreviews
                ? 'Illustrative preview data · Not actual portfolio records'
                : 'Stored locally in browser portfolio records'}
            </span>
            <span>{filteredRecords.length} records</span>
          </div>
        </div>

        <div className="overview-right">
          <div className="ed-card workflow-card">
            <h3>Screening workflow</h3>
            <p className="workflow-sub">Four-stage decision process</p>

            <div className="workflow-steps">
              <button
                type="button"
                className="workflow-step-btn"
                onClick={() => {
                  setViewMode('guided');
                  setStep('deal');
                  setTopTab('screening');
                }}
              >
                <span className="wf-num">01</span>
                <span>
                  <strong>Deal Information</strong>
                  <small>Company and investment details</small>
                </span>
              </button>

              <button
                type="button"
                className="workflow-step-btn"
                onClick={() => {
                  setViewMode('guided');
                  setStep('gate1');
                  setTopTab('screening');
                }}
              >
                <span className="wf-num">02</span>
                <span>
                  <strong>Exclusion Check</strong>
                  <small>Fund and policy eligibility</small>
                </span>
              </button>

              <button
                type="button"
                className="workflow-step-btn"
                onClick={() => {
                  setViewMode('guided');
                  setStep('gate2');
                  setTopTab('screening');
                }}
              >
                <span className="wf-num">03</span>
                <span>
                  <strong>Climate Assessment</strong>
                  <small>Positive, physical and transition</small>
                </span>
              </button>

              <button
                type="button"
                className="workflow-step-btn"
                onClick={() => {
                  setViewMode('guided');
                  setStep('decision');
                  setTopTab('screening');
                }}
              >
                <span className="wf-num">04</span>
                <span>
                  <strong>Decision &amp; Sign-off</strong>
                  <small>Classification and approval</small>
                </span>
              </button>
            </div>
          </div>

          <div className="pine-card" onClick={() => setTopTab('library')}>
            <ArrowUpRight size={18} className="pine-icon" />
            <h3>Climate reference library</h3>
            <p>Explore eligibility criteria, risk guidance and regulatory references.</p>
            <button type="button" className="pine-link">
              Explore library <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderAssessmentsTab = () => (
    <div className="page-container">
      <div className="page-hero">
        <div>
          <div className="page-breadcrumb">WORKSPACE / ASSESSMENTS</div>
          <h1 className="page-title">Climate Assessments</h1>
          <p className="page-subtitle">
            Browse, resume, or manage Stage 1 climate screening records across all Aavishkaar funds.
          </p>
        </div>
        <button type="button" className="btn-crimson" onClick={() => startNewScreening('deal')}>
          + New Screening
        </button>
      </div>

      <div className="ed-card">
        <div className="table-toolbar" style={{ padding: '16px 20px' }}>
          <div className="search-input-wrap">
            <Search size={15} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search company, sector or location..."
            />
          </div>
          <div className="subtabs" style={{ margin: 0 }}>
            {['ALL', 'CP', 'CS', 'CP + CS', 'CE', 'CN', 'Pending'].map((opt) => (
              <button
                key={opt}
                type="button"
                className={`subtab ${classFilter === opt ? 'active' : ''}`}
                onClick={() => setClassFilter(opt)}
              >
                {opt === 'ALL' ? 'All' : opt}
              </button>
            ))}
          </div>
        </div>

        <div className="table-scroll">
          <table className="clean-table">
            <thead>
              <tr>
                <th>COMPANY / INVESTEE</th>
                <th>SECTOR</th>
                <th>CLASSIFICATION</th>
                <th>STATUS</th>
                <th>ANSWERED</th>
                <th>LAST UPDATED</th>
                <th style={{ textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.map((item) => {
                const badge = shortClassCode(getEffectiveClass(item.state));
                const ansCount = ALL_Q.filter((q) => item.state.answers[q]).length;
                return (
                  <tr key={item.id}>
                    <td>
                      <div className="td-company">{item.state.company || 'Untitled deal'}</div>
                      <div className="td-geo">{item.state.geography || '—'}</div>
                    </td>
                    <td>{item.state.sector || '—'}</td>
                    <td>
                      <span className={`pill-cls pill-cls--${badge.tone}`}>{badge.label}</span>
                    </td>
                    <td>
                      <span
                        className={`pill-status pill-status--${item.status
                          .toLowerCase()
                          .replace(/\s+/g, '-')}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td>{ansCount}/{ALL_Q.length}</td>
                    <td className="td-date">{formatShortDate(item.updatedAt)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() => openAssessment(item, 'deal')}
                        >
                          Open
                        </button>
                        {!item.isPreview && (
                          <button
                            type="button"
                            className="btn-sm btn-sm--danger"
                            onClick={() => deleteAssessment(item.id)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="table-card-foot">
          <span>
            {showingPreviews
              ? 'Illustrative preview data · Click Open to load a preview or + New Screening to create your own record'
              : `${savedList.length} saved record(s)`}
          </span>
        </div>
      </div>
    </div>
  );

  const renderScreeningTab = () => (
    <div className="page-container">
      <div className="page-hero">
        <div>
          <div className="page-breadcrumb">WORKSPACE / TOOL 1 · STAGE 1 SCREENING</div>
          <h1 className="page-title">Tool 1 — Climate Screening</h1>
          <p className="page-subtitle">
            Classify the proposed investment before completing the Screening Memo. Apply the four gates (Sections A–D) in order. Answer &quot;?&quot; when you cannot confirm — it is recorded as an information gap, not a risk.
          </p>
          <div className="page-meta-line">
            <span className="status-dot" />
            <span>Applies to: All Aavishkaar funds</span>
            <span>·</span>
            <span>Lead owner: Investment Team</span>
            <span>·</span>
            <span>Time budget: ~20 minutes per deal</span>
            <span>·</span>
            <button
              type="button"
              className="inline-link-btn"
              onClick={() => openRegDrawer('R1')}
            >
              Regulatory register: As of {formatRegDate(REG_META.asOf)}
            </button>
          </div>
        </div>

        <div className="hero-actions">
          <button type="button" className="btn-crimson" onClick={saveCurrentAssessment}>
            <Save size={15} />
            {savedToast ? '✓ Saved' : 'Save Assessment'}
          </button>
          <button type="button" className="btn-secondary-light" onClick={handleClearAll}>
            <Trash2 size={14} />
            Clear all
          </button>
        </div>
      </div>

      {/* Live Classification Strip */}
      <div className={`live-strip live-strip--${currentBanner.tone}`}>
        <div className="live-strip-left">
          <span className="live-strip-badge">{currentBanner.badge}</span>
          <span className="live-strip-desc">
            {currentBanner.desc}
            {gaps.length > 0 && !['none', 'inprog', 'ce'].includes(cls) && (
              <>
                {' '}
                <strong>
                  Provisional — {gaps.length} unknown answer(s); see the information gaps in Section D.
                </strong>
              </>
            )}
          </span>
        </div>
        <div className="live-strip-right">
          {state.company && <span className="deal-pill">{state.company}</span>}
          <span className="count-pill">{totalAnswered}/{ALL_Q.length} answered</span>
        </div>
      </div>

      {/* Stepper Bar */}
      <div className="stepper-bar">
        <div className="stepper-pills">
          {[
            { id: 'deal' as const, num: '01', label: 'Deal Information', count: state.company ? '✓' : 'i' },
            { id: 'gate1' as const, num: '02', label: 'Exclusion Check (A)', count: `${aCount}/${QA.length}` },
            { id: 'gate2' as const, num: '03', label: 'Climate-Positive (B)', count: excluded ? 'Locked' : `${bCount}/${QB.length}` },
            { id: 'gate3' as const, num: '04', label: 'Physical & Transition (C)', count: excluded ? 'Locked' : `${cCount}/${QC.length}` },
            { id: 'decision' as const, num: '05', label: 'Decision & Sign-Off (D–E)', count: !['none', 'inprog', 'pending'].includes(cls) ? '✓' : 'D–E' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              className={`step-tab ${viewMode === 'guided' && step === s.id ? 'active' : ''}`}
              onClick={() => {
                setViewMode('guided');
                setStep(s.id);
              }}
            >
              <span className="step-num">{s.num}</span>
              <span className="step-label">{s.label}</span>
              <span className="step-count">{s.count}</span>
            </button>
          ))}
        </div>

        <div className="view-toggle">
          <button
            type="button"
            className={viewMode === 'guided' ? 'active' : ''}
            onClick={() => setViewMode('guided')}
          >
            <Layers size={13} /> Guided
          </button>
          <button
            type="button"
            className={viewMode === 'all' ? 'active' : ''}
            onClick={() => setViewMode('all')}
          >
            <LayoutGrid size={13} /> All Sections
          </button>
        </div>
      </div>

      {viewMode === 'all' ? (
        <div className="all-sections-stack">
          {renderDealSection()}
          {renderGate1Section()}
          {renderGate2Section()}
          {renderGate3Section()}
          {renderDecisionSection()}
        </div>
      ) : (
        <>
          {step === 'deal' && renderDealSection()}
          {step === 'gate1' && renderGate1Section()}
          {step === 'gate2' && renderGate2Section()}
          {step === 'gate3' && renderGate3Section()}
          {step === 'decision' && renderDecisionSection()}

          <div className="step-footer-nav">
            <button
              type="button"
              className="btn-secondary-light"
              disabled={stepIdx <= 0}
              onClick={() => {
                if (stepIdx > 0) {
                  setStep(stepOrder[stepIdx - 1]);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
            >
              <ChevronLeft size={16} /> Previous Stage
            </button>

            {stepIdx < stepOrder.length - 1 ? (
              <button
                type="button"
                className="btn-crimson"
                onClick={() => {
                  setStep(stepOrder[stepIdx + 1]);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                Next Stage <ChevronRight size={16} />
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn-secondary-light" onClick={saveCurrentAssessment}>
                  <Save size={15} /> {savedToast ? '✓ Saved' : 'Save Assessment'}
                </button>
                <button type="button" className="btn-crimson" onClick={() => handlePrint('summary')}>
                  <Printer size={15} /> Print Summary Record (1–2p)
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  const renderReviewsTab = () => {
    const queue = displayRecords.filter((r) => needsReviewOrEscalation(r.state));
    return (
      <div className="page-container">
        <div className="page-hero">
          <div>
            <div className="page-breadcrumb">WORKSPACE / REVIEWS</div>
            <h1 className="page-title">ESG Review &amp; Escalation Queue</h1>
            <p className="page-subtitle">
              Assessments awaiting Head — Impact &amp; ESG confirmation, unresolved &quot;?&quot; information gaps, or exclusion escalations.
            </p>
          </div>
        </div>

        <div className="ed-card">
          <div className="table-scroll">
            <table className="clean-table">
              <thead>
                <tr>
                  <th>COMPANY / INVESTEE</th>
                  <th>CLASSIFICATION</th>
                  <th>ESCALATION / REVIEW TRIGGERS</th>
                  <th>STATUS</th>
                  <th style={{ textAlign: 'right' }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((item) => {
                  const effCls = getEffectiveClass(item.state);
                  const badge = shortClassCode(effCls);
                  const itemGaps = getUnknownList(item.state);
                  const itemProp = propItemsText(item.state);
                  const reasons: string[] = [];
                  if (effCls === 'ce') reasons.push('Climate-Excluded trigger (Gate 1)');
                  if (itemProp.length) reasons.push('Proposed climate exclusion A3 flagged');
                  if (itemGaps.length) reasons.push(`${itemGaps.length} unknown answer(s)`);
                  if (item.state.confirmed !== 'Yes') reasons.push('Awaiting sign-off confirmation');
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="td-company">{item.state.company || 'Untitled deal'}</div>
                        <div className="td-geo">{item.state.sector} · {item.state.geography}</div>
                      </td>
                      <td>
                        <span className={`pill-cls pill-cls--${badge.tone}`}>{badge.label}</span>
                      </td>
                      <td style={{ fontSize: 12.5 }}>{reasons.join(' · ')}</td>
                      <td>
                        <span
                          className={`pill-status pill-status--${item.status
                            .toLowerCase()
                            .replace(/\s+/g, '-')}`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() => openAssessment(item, 'decision')}
                        >
                          Review in Gate 4
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderLibraryTab = () => (
    <div className="page-container">
      <div className="page-hero">
        <div>
          <div className="page-breadcrumb">WORKSPACE / REFERENCE LIBRARY</div>
          <h1 className="page-title">Climate Reference Library</h1>
          <p className="page-subtitle">
            Exclusion lists, MDB Climate-Positive eligibility criteria, hazard lookup ratings, transition risk guidance, and the Regulatory Reference Register.
          </p>
        </div>
      </div>

      <div className="subtabs" style={{ marginBottom: 18 }}>
        {[
          { id: 'excl' as const, label: 'Exclusion Lists & Category A' },
          { id: 'elig' as const, label: 'Climate-Positive Activities (B1–B6)' },
          { id: 'haz' as const, label: 'Hazard Lookup Guide (C.1)' },
          { id: 'trans' as const, label: 'Transition Risk Guide (C.2)' },
          { id: 'reg' as const, label: `Regulatory Register (R1–R10)${isRegOverdue() ? ' · Overdue' : ''}` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`subtab ${refTab === t.id ? 'active' : ''}`}
            onClick={() => setRefTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="ed-card">
        <div className="ed-card-body">
          {refTab === 'excl' && <ExclusionReferenceContent />}
          {refTab === 'elig' && <EligibleActivitiesContent />}
          {refTab === 'haz' && (
            <HazardGuideContent
              onApplyHazard={(idx) => {
                handleApplyHazardLoc(idx);
              }}
            />
          )}
          {refTab === 'trans' && <TransitionGuideContent onOpenReg={openRegDrawer} />}
          {refTab === 'reg' && <RegulatoryRegisterContent />}
        </div>
      </div>
    </div>
  );

  const renderReportsTab = () => (
    <div className="page-container">
      <div className="page-hero">
        <div>
          <div className="page-breadcrumb">WORKSPACE / REPORTS</div>
          <h1 className="page-title">Screening Memo &amp; Print Reports</h1>
          <p className="page-subtitle">
            Generate the 1–2 page Screening Record or full Tool 1 output for the active assessment.
          </p>
        </div>
        <div className="hero-actions">
          <button type="button" className="btn-secondary-light" onClick={handleCopySummary}>
            <Copy size={14} />
            {copied ? '✓ Copied' : 'Copy summary for Screening Memo'}
          </button>
          <button type="button" className="btn-crimson" onClick={() => handlePrint('summary')}>
            <Printer size={14} />
            Print summary record (1–2 pages)
          </button>
          <button type="button" className="btn-secondary-light" onClick={() => handlePrint('full')}>
            <FileText size={14} />
            Print full tool
          </button>
        </div>
      </div>

      <div className="ed-card">
        <div className="ed-card-body">
          <h4 className="block-heading">Active Screening Summary Preview</h4>
          <pre className="summary-preview">{buildClipboardSummary(state)}</pre>
        </div>
      </div>
    </div>
  );

  const drawerTitle = drawer.open
    ? {
        excl: 'Exclusion Reference — Fund and KfW lists, Category A',
        elig: 'Climate-Positive eligible activities (B1–B6)',
        haz: 'Hazard lookup guide and pre-filled ratings',
        trans: 'Transition risk guide (C2.1–C2.5)',
        reg: 'Regulatory Reference Register',
      }[drawer.type]
    : '';

  return (
    <>
      <div className="platform-shell no-print">
        {/* Clean White 2-Tier Navbar matching reference UI */}
        <header className="top-nav-shell">
          <div className="top-nav-row1">
          <button
  type="button"
  className="brand-btn"
  onClick={() => setTopTab('overview')}
  aria-label="Go to overview"
>
  <img
  src={
    theme === 'dark'
      ? '/aavishkaar-capital-logo-white.png'
      : '/aavishkaar-capital-logo.png'
  }
  alt="Aavishkaar Capital"
  className="brand-logo-image"
/>
  <span className="brand-titles">
    <small>CLIMATE SCREENING PLATFORM</small>
  </span>
</button>

            <div className="top-nav-right">
              <span className="tool-badge-pill">TOOL 1 · STAGE 1</span>
              <button
                type="button"
                className="icon-btn theme-toggle-btn"
                title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                aria-pressed={theme === 'dark'}
                onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
              >
                {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              </button>
              <button
                type="button"
                className="icon-btn"
                title="Logout"
                aria-label="Logout"
                onClick={onLogout}
              >
                <LogOut size={16} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="Regulatory Reference Register"
                onClick={() => openRegDrawer('R1')}
              >
                <BookOpen size={16} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="Print summary record (1–2 pages)"
                onClick={() => handlePrint('summary')}
              >
                <Printer size={16} />
              </button>
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="avatar-pill"
                  title="Open profile"
                  aria-label="Open profile menu"
                  aria-expanded={profileOpen}
                  onClick={() => setProfileOpen((open) => !open)}
                  style={{ cursor: 'pointer', border: 0, font: 'inherit' }}
                >
                  {profileName.trim().charAt(0).toUpperCase() || 'S'}
                </button>
                {profileOpen && (
                  <div
                    role="menu"
                    aria-label="Profile menu"
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 12px)',
                      right: 0,
                      zIndex: 1000,
                      width: 250,
                      padding: 16,
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      background: 'var(--white)',
                      color: 'var(--blk)',
                      boxShadow: '0 12px 32px rgba(0, 0, 0, 0.14)',
                    }}
                  >
                    <div style={{ fontWeight: 700, marginBottom: 5 }}>{profileName}</div>
                    <div style={{ color: 'var(--muted)', fontSize: 12, overflowWrap: 'anywhere' }}>
                      {profileEmail || 'Signed-in account'}
                    </div>
                    <div style={{ height: 1, background: 'var(--border)', margin: '14px 0' }} />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                        padding: '9px 4px',
                        border: 0,
                        background: 'transparent',
                        color: 'var(--blk)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        font: 'inherit',
                      }}
                    >
                      <LogOut size={16} />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <nav className="top-nav-tabs" aria-label="Primary navigation">
            <button
              type="button"
              className={`top-tab ${topTab === 'overview' ? 'active' : ''}`}
              onClick={() => setTopTab('overview')}
            >
              Overview
            </button>
            <button
              type="button"
              className={`top-tab ${topTab === 'assessments' ? 'active' : ''}`}
              onClick={() => setTopTab('assessments')}
            >
              Assessments
            </button>
            <button
              type="button"
              className={`top-tab ${topTab === 'screening' ? 'active' : ''}`}
              onClick={() => setTopTab('screening')}
            >
              + New Screening
            </button>
            <button
              type="button"
              className={`top-tab ${topTab === 'reviews' ? 'active' : ''}`}
              onClick={() => setTopTab('reviews')}
            >
              Reviews
            </button>
            <button
              type="button"
              className={`top-tab ${topTab === 'library' ? 'active' : ''}`}
              onClick={() => setTopTab('library')}
            >
              Reference Library
            </button>
            <button
              type="button"
              className={`top-tab ${topTab === 'reports' ? 'active' : ''}`}
              onClick={() => setTopTab('reports')}
            >
              Reports
            </button>
          </nav>
        </header>

        <main className="platform-main">
          {topTab === 'overview' && renderOverviewTab()}
          {topTab === 'assessments' && renderAssessmentsTab()}
          {topTab === 'screening' && renderScreeningTab()}
          {topTab === 'reviews' && renderReviewsTab()}
          {topTab === 'library' && renderLibraryTab()}
          {topTab === 'reports' && renderReportsTab()}
        </main>

        <footer className="platform-footer">
          <span>AAVISHKAAR CAPITAL · CLIMATE SCREENING PLATFORM</span>
          <span>TOOL 1 · CLIMATE CHANGE FRAMEWORK</span>
        </footer>
      </div>

      {/* Reference Slide-Over Drawer */}
      {drawer.open && (
        <div className="drawer-backdrop no-print" onClick={() => setDrawer({ open: false })}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <h3>{drawerTitle}</h3>
              <button
                type="button"
                className="drawer-close"
                aria-label="Close reference panel"
                onClick={() => setDrawer({ open: false })}
              >
                <X size={20} />
              </button>
            </div>
            <div className="drawer-body">
              {drawer.type === 'excl' && <ExclusionReferenceContent activeAnchor={drawer.target} />}
              {drawer.type === 'elig' && <EligibleActivitiesContent highlightId={drawer.target} />}
              {drawer.type === 'haz' && <HazardGuideContent onApplyHazard={handleApplyHazardLoc} />}
              {drawer.type === 'trans' && <TransitionGuideContent onOpenReg={openRegDrawer} />}
              {drawer.type === 'reg' && <RegulatoryRegisterContent highlightId={drawer.target} />}
            </div>
          </div>
        </div>
      )}

      <PrintViews state={state} printMode={printMode} />
    </>
  );
}

export default App;
