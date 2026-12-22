import React from 'react';
import {
  QUESTIONS_A,
  QUESTIONS_B,
  QUESTIONS_C1,
  QUESTIONS_C2,
  REG,
  REG_META,
} from '../data/screeningData';
import {
  ALL_Q,
  ClassCode,
  FLAG_TEXT,
  QSHORT,
  ScreeningState,
  formatMetricLine,
  getAutoFlag,
  getEffectiveClass,
  getHazardLabels,
  getNormalizedMetrics,
  getSuggestedLabel,
  getUnknownList,
  propItemsText,
  qLabel,
} from '../utils/screeningLogic';

interface PrintViewsProps {
  state: ScreeningState;
  printMode: 'summary' | 'full';
}

export const PrintViews: React.FC<PrintViewsProps> = ({ state, printMode }) => {
  const cls: ClassCode = getEffectiveClass(state);
  const gaps = getUnknownList(state);
  const effectiveFlag = state.manualFlag ? state.currentFlag : getAutoFlag(cls) || state.currentFlag;
  const flagLabel = effectiveFlag ? FLAG_TEXT[effectiveFlag] : '—';
  const hz = getHazardLabels(state.hazards);
  const propItems = propItemsText(state);
  const metricsList = getNormalizedMetrics(state)
    .map((m) => formatMetricLine(m))
    .filter(Boolean);
  const combinedLocation =
    [state.geography, state.siteLocation].filter((v) => v && v.trim()).join(' · ') ||
    state.hazards.hazardLoc;

  const summaryNames: Record<ClassCode, string> = {
    ce: '⛔ Climate-Excluded',
    cp: '✦ Climate-Positive',
    cs: '⚠ Climate-Sensitive',
    cpcs: '✦ Climate-Positive + ⚠ Climate-Sensitive',
    cn: '◇ Climate-Neutral',
    pending: 'Pending materiality confirmation — suggested: ' + getSuggestedLabel(state),
    inprog: 'Incomplete — questions unanswered',
    none: 'Not started',
  };

  const ansMap: Record<string, string> = { yes: 'Yes', no: 'No', unk: '?' };
  const shownQs = ALL_Q.filter(
    (q) => state.answers[q] === 'yes' || state.answers[q] === 'unk' || (state.notes[q] || '').trim()
  );
  const noList = ALL_Q.filter((q) => state.answers[q] === 'no' && !(state.notes[q] || '').trim()).map(qLabel);
  const blankList = ALL_Q.filter((q) => !state.answers[q]).map(qLabel);
  const matTxt = (m: ScreeningState['matB']) =>
    m === 'Y' ? 'Yes — material' : m === 'N' ? 'No — not material' : m === 'U' ? 'Not yet known' : '—';
  const confTxt =
    state.confirmed === 'Yes'
      ? 'Yes — proceed per flag'
      : state.confirmed === 'No'
      ? 'No — discuss before proceeding'
      : '—';
  const secName = (q: string) =>
    q[0] === 'A'
      ? 'A · Exclusion'
      : q[0] === 'B'
      ? 'B · Climate-positive'
      : ['C1', 'C2', 'C3', 'C4', 'C5'].includes(q)
      ? 'C · Physical'
      : 'C · Transition';

  if (printMode === 'summary') {
    return (
      <div id="printSummary" className="print-only">
        <div className="ps-head">
          <div>
            <div className="ps-title">Tool 1 — Climate Screening Record</div>
            <div className="ps-sub">Aavishkaar Capital · Stage 1 Screening · attach to the Screening Memo</div>
          </div>
          <div className="ps-date">{state.date}</div>
        </div>

        <table className="ps-kv">
          <tbody>
            <tr>
              <th>Company</th>
              <td>{state.company || '—'}</td>
              <th>Sector</th>
              <td>{state.sector || '—'}</td>
            </tr>
            <tr>
              <th>Primary Geography</th>
              <td>{state.geography || '—'}</td>
              <th>Plant / Site Location</th>
              <td>{state.siteLocation || '—'}</td>
            </tr>
            <tr>
              <th>EU supply-chain link</th>
              <td colSpan={3}>
                {({ Yes: 'Direct', Indirect: 'Indirect', No: 'None' } as Record<string, string>)[state.eu] || '—'}
              </td>
            </tr>
            <tr>
              <th>Business model</th>
              <td colSpan={3}>{state.bizmodel || '—'}</td>
            </tr>
          </tbody>
        </table>

        <div className={`ps-result ${cls}`}>
          <div>
            <span className="ps-lbl">Classification</span>
            <strong>{summaryNames[cls] || '—'}</strong>
            {gaps.length > 0 && !['none', 'inprog'].includes(cls) && (
              <span className="ps-prov"> provisional</span>
            )}
            {state.manualClass && <span className="ps-mut"> (manual override)</span>}
          </div>
          <div>
            <span className="ps-lbl">Flag</span>
            {flagLabel}
          </div>
        </div>

        <div className="ps-block">
          <span className="ps-lbl">Rationale</span>
          {state.rationale || '—'}
        </div>

        {(cls === 'cp' || cls === 'cpcs') && (
          <div className="ps-block">
            <span className="ps-lbl">Proposed climate-impact metric(s)</span>
            {metricsList.length > 0 ? (
              <ul style={{ margin: '4px 0 0 16px' }}>
                {metricsList.map((line, idx) => (
                  <li key={idx}>{line}</li>
                ))}
              </ul>
            ) : (
              '—'
            )}
          </div>
        )}

        {propItems.length > 0 && (
          <div className="ps-block ps-esc">
            <span className="ps-lbl">Proposed climate exclusion — escalated (pending policy approval)</span>
            {propItems.join('; ')}
          </div>
        )}

        <div className="ps-block">
          <span className="ps-lbl">Materiality checks</span>
          Climate-positive (B): {matTxt(state.matB)} · Risk exposure (C): {matTxt(state.matC)}
        </div>

        <div className="ps-h">Findings — questions answered Yes or &quot;?&quot;, or with notes</div>
        {shownQs.length > 0 ? (
          <table className="ps-tbl">
            <thead>
              <tr>
                <th style={{ width: 44 }}>Ref</th>
                <th style={{ width: '34%' }}>Question</th>
                <th style={{ width: 40 }}>Ans.</th>
                <th>Evidence / notes</th>
              </tr>
            </thead>
            <tbody>
              {shownQs.map((q) => (
                <tr key={q}>
                  <td className="ps-ref">{qLabel(q)}</td>
                  <td>
                    {QSHORT[q].charAt(0).toUpperCase() + QSHORT[q].slice(1)}
                    <div className="ps-sec">{secName(q)}</div>
                  </td>
                  <td className={`ps-ans ${state.answers[q] || ''}`}>{ansMap[state.answers[q]] || '—'}</td>
                  <td>
                    {(state.notes[q] || '').trim() || <span className="ps-mut">—</span>}
                    {q === 'C1' && hz.length > 0 && (
                      <div className="ps-mut">
                        Hazards: {hz.join(', ')}
                        {combinedLocation ? ' — ' + combinedLocation : ''}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="ps-mut">None.</p>
        )}

        <p className="ps-small">
          <strong>Answered No:</strong> {noList.length ? noList.join(', ') : 'none'}
          {blankList.length > 0 && (
            <>
              {' '}
              · <strong>Unanswered:</strong> {blankList.join(', ')}
            </>
          )}
        </p>

        {gaps.length > 0 && (
          <>
            <div className="ps-h">Information gaps — carry into Tool 2 / IRC</div>
            <ol className="ps-gaps">
              {gaps.map((g) => (
                <li key={g.ref}>
                  <strong>{g.ref}</strong> — {g.text}
                </li>
              ))}
            </ol>
          </>
        )}

        <div className="ps-h">Review and sign-off</div>
        <table className="ps-kv">
          <tbody>
            <tr>
              <th>Prepared by (Investment Team)</th>
              <td>{state.prepName || state.completedby || '—'}</td>
              <th>Date</th>
              <td>{state.prepDate || '—'}</td>
            </tr>
            <tr>
              <th>Reviewed by (Head – Impact &amp; ESG)</th>
              <td>{state.revName || '—'}</td>
              <th>Date</th>
              <td>{state.revDate || '—'}</td>
            </tr>
            <tr>
              <th>Classification confirmed</th>
              <td colSpan={3}>{confTxt}</td>
            </tr>
          </tbody>
        </table>

        <p className="ps-foot">
          Full question set, guidance and the Regulatory Reference Register (as of {REG_META.asOf}) are in Tool 1. Question references follow Tool 1 numbering.
        </p>
      </div>
    );
  }

  // Full tool print layout
  const renderFullQs = (title: string, qs: typeof QUESTIONS_A) => (
    <div className="pf-section">
      <h3>{title}</h3>
      <table className="ps-tbl">
        <thead>
          <tr>
            <th style={{ width: 44 }}>#</th>
            <th>Screening question</th>
            <th style={{ width: 52 }}>Ans.</th>
            <th style={{ width: '28%' }}>Evidence / notes</th>
          </tr>
        </thead>
        <tbody>
          {qs.map((q) => (
            <tr key={q.id}>
              <td className="ps-ref">{q.label}</td>
              <td>
                <div>{q.text}</div>
                <div className="ps-sec">{q.hint}</div>
              </td>
              <td className={`ps-ans ${state.answers[q.id] || ''}`}>
                {state.answers[q.id] ? ansMap[state.answers[q.id]] : '—'}
              </td>
              <td>
                {(state.notes[q.id] || '').trim() || '—'}
                {q.id === 'C1' && hz.length > 0 && (
                  <div className="ps-mut">
                    Hazards: {hz.join(', ')}
                    {combinedLocation ? ' — ' + combinedLocation : ''}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div id="printFull" className="print-only">
      <div className="ps-head">
        <div>
          <div className="ps-title">Tool 1 — Climate Screening (Full Tool)</div>
          <div className="ps-sub">Climate Change Framework · Part 2 Operational Manual · Stage 1 Screening</div>
        </div>
        <div className="ps-date">{state.date}</div>
      </div>

      <table className="ps-kv">
        <tbody>
          <tr>
            <th>Company</th>
            <td>{state.company || '—'}</td>
            <th>Sector</th>
            <td>{state.sector || '—'}</td>
          </tr>
          <tr>
            <th>Primary Geography</th>
            <td>{state.geography || '—'}</td>
            <th>Plant / Site Location</th>
            <td>{state.siteLocation || '—'}</td>
          </tr>
          <tr>
            <th>EU Supply Chain</th>
            <td colSpan={3}>{state.eu || '—'}</td>
          </tr>
          <tr>
            <th>Business Model</th>
            <td colSpan={3}>{state.bizmodel || '—'}</td>
          </tr>
        </tbody>
      </table>

      {renderFullQs('Section A — Exclusion Check (Gate 1)', QUESTIONS_A)}
      {renderFullQs('Section B — Climate-Positive Screen (Gate 2)', QUESTIONS_B)}
      <p className="ps-small"><strong>Section B Materiality:</strong> {matTxt(state.matB)}</p>
      {renderFullQs('Section C.1 — Physical Climate Risk (Gate 3)', QUESTIONS_C1)}
      {renderFullQs('Section C.2 — Transition Risk (Gate 3)', QUESTIONS_C2)}
      <p className="ps-small"><strong>Section C Materiality:</strong> {matTxt(state.matC)}</p>

      <div className="pf-section">
        <h3>Section D — Classification Decision &amp; Section E — Sign-Off</h3>
        <div className={`ps-result ${cls}`}>
          <div><span className="ps-lbl">Classification</span><strong>{summaryNames[cls]}</strong></div>
          <div><span className="ps-lbl">Flag</span>{flagLabel}</div>
        </div>
        <div className="ps-block"><span className="ps-lbl">Rationale</span>{state.rationale || '—'}</div>
        {(cls === 'cp' || cls === 'cpcs') && (
          <div className="ps-block">
            <span className="ps-lbl">Proposed Metric(s)</span>
            {metricsList.length > 0 ? metricsList.join('; ') : '—'}
          </div>
        )}
        <table className="ps-kv">
          <tbody>
            <tr>
              <th>Prepared by</th>
              <td>{state.prepName || state.completedby || '—'}</td>
              <th>Date</th>
              <td>{state.prepDate || '—'}</td>
            </tr>
            <tr>
              <th>Reviewed by</th>
              <td>{state.revName || '—'}</td>
              <th>Date</th>
              <td>{state.revDate || '—'}</td>
            </tr>
            <tr>
              <th>Confirmed</th>
              <td colSpan={3}>{confTxt}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="pf-section">
        <h3>Regulatory Reference Register (As of {REG_META.asOf})</h3>
        <table className="ps-tbl">
          <thead>
            <tr>
              <th style={{ width: 32 }}>ID</th>
              <th style={{ width: '24%' }}>Regulation</th>
              <th>Status</th>
              <th style={{ width: '24%' }}>Screening test</th>
            </tr>
          </thead>
          <tbody>
            {REG.map((r) => (
              <tr key={r.id}>
                <td className="ps-ref">{r.id}</td>
                <td><strong>{r.name}</strong></td>
                <td>{r.status}</td>
                <td>{r.test}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
