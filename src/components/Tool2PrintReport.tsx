import React, { useMemo } from 'react';
import {
  TOOL2_CAT_FULL_LABEL,
  TOOL2_CAT_LABEL,
  TOOL2_HAZARDS,
  TOOL2_JQ,
  TOOL2_OPP_DIMENSIONS,
  TOOL2_SECTORS,
  TOOL2_T1_LABEL,
  TOOL2_WTFULL,
} from '../data/tool2Data';
import {
  Tool2State,
  assessPhys,
  assessTrans,
  buildEsddScopeText,
  collectTool2Gaps,
  computeTool2Flag,
  formatThinkHazardFullRating,
  generateTool2BCQ,
  geoDisplayName,
  getEffectiveCat,
  getPhysRating,
  getTransRating,
  emptyHazardRatings,
  qText,
} from '../utils/tool2Logic';

interface Tool2PrintReportProps {
  state: Tool2State;
}

const AC_LABEL: Record<string, string> = {
  a: 'Acute',
  c: 'Chronic',
  b: 'Both',
};

const CTRL_LABEL: Record<string, string> = {
  Y: 'Yes (adequate)',
  N: 'No',
  U: 'Unknown (?)',
  '': 'Not assessed',
};

const OPP_LABEL = (v: string | null) =>
  v === 'Y'
    ? 'Yes — potential material opportunity identified'
    : v === 'P'
    ? 'Possible — requires ESDD validation'
    : v === 'N'
    ? 'No material opportunity identified at this stage'
    : 'Not assessed';

const ANS_LABEL = (v?: string) =>
  v === 'Y' ? 'Yes' : v === 'N' ? 'No' : v === 'U' ? '?' : '—';

export const Tool2PrintReport: React.FC<Tool2PrintReportProps> = ({ state }) => {
  const sector = state.sectorKey ? TOOL2_SECTORS[state.sectorKey] : null;
  const pa = useMemo(() => assessPhys(state), [state]);
  const ta = useMemo(() => assessTrans(state), [state]);
  const physRating = getPhysRating(state);
  const transRating = getTransRating(state);
  const effectiveCat = getEffectiveCat(state);
  const flag = computeTool2Flag(effectiveCat, state.t1Class);
  const gaps = useMemo(() => collectTool2Gaps(state), [state]);
  const bcqList = useMemo(() => generateTool2BCQ(state), [state]);
  const esddInfo = useMemo(
    () => buildEsddScopeText(state, effectiveCat, gaps),
    [state, effectiveCat, gaps]
  );

  const physText = (state.ircPhysNote || state.physRat || '').trim();
  const transText = (state.ircTransNote || state.transRat || '').trim();
  const oppText = (state.ircOppNote || state.oppSum || '').trim();
  const catText = (state.ircCatNote || state.catRat || '').trim();

  const answeredPhys = (sector ? sector.phys : []).filter((it) => state.answers[it.ref]);
  const answeredJQ = TOOL2_JQ.filter((it) => state.answers[it.ref]);
  const answeredTrans = (sector ? sector.trans : []).filter((it) => state.answers[it.ref]);
  const answeredOpp = (sector ? sector.opp : []).filter((it) => state.qo[it.ref]);

  return (
    <div className="print-only t2-print-report">
      {/* Executive Header */}
      <div className="t2p-head">
        <div>
          <div className="t2p-brand">AAVISHKAAR CAPITAL · CLIMATE SCREENING PLATFORM</div>
          <h1 className="t2p-title">Tool 2 — Deal Categorization &amp; IRC Climate Assessment</h1>
          <div className="t2p-sub">
            {state.company || '[Company / Investee]'} ·{' '}
            {sector ? sector.label : state.tool1SectorLabel || '[Sector]'} ·{' '}
            {state.date || '—'}
          </div>
        </div>
        <div className="t2p-head-right">
          <div className="t2p-cat-badge">
            {effectiveCat ? `Category ${TOOL2_CAT_LABEL[effectiveCat]}` : 'Pending'}
          </div>
          <div className="t2p-flag-line">
            Flag: {flag || '—'} · Gaps: {gaps.length}
          </div>
        </div>
      </div>

      {/* Executive Summary Strip */}
      <table className="t2p-kpi-table">
        <tbody>
          <tr>
            <td>
              <div className="t2p-kpi-lbl">Tool 1 Classification</div>
              <div className="t2p-kpi-val">
                {state.t1Class ? TOOL2_T1_LABEL[state.t1Class] : 'Not set'}
              </div>
            </td>
            <td>
              <div className="t2p-kpi-lbl">Physical Risk</div>
              <div className="t2p-kpi-val">
                {physRating || '—'}
                {pa.unk > 0 && !state.physOv ? ' (prov.)' : ''}
              </div>
            </td>
            <td>
              <div className="t2p-kpi-lbl">Transition Risk</div>
              <div className="t2p-kpi-val">
                {transRating || '—'}
                {ta.unk > 0 && !state.transOv ? ' (prov.)' : ''}
              </div>
            </td>
            <td>
              <div className="t2p-kpi-lbl">Climate Opportunity</div>
              <div className="t2p-kpi-val">
                {state.oppOv === 'Y'
                  ? 'Yes'
                  : state.oppOv === 'P'
                  ? 'Possible'
                  : state.oppOv === 'N'
                  ? 'No'
                  : '—'}
              </div>
            </td>
            <td>
              <div className="t2p-kpi-lbl">Climate Category</div>
              <div className="t2p-kpi-val">
                {effectiveCat ? `Cat ${TOOL2_CAT_LABEL[effectiveCat]}` : '—'}
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Section 1 — Deal Overview & Operating Geographies */}
      <div className="t2p-section">
        <div className="t2p-sh t2p-sh--blk">Section 1 — Deal Overview &amp; Operating Geographies</div>
        <table className="t2p-kv">
          <tbody>
            <tr>
              <th>Company / Investee</th>
              <td>{state.company || '—'}</td>
              <th>Date of Assessment</th>
              <td>{state.date || '—'}</td>
            </tr>
            <tr>
              <th>Sector</th>
              <td>{sector ? sector.label : state.tool1SectorLabel || '—'}</td>
              <th>Tool 1 Classification</th>
              <td>{state.t1Class ? TOOL2_T1_LABEL[state.t1Class] : 'Not yet set'}</td>
            </tr>
          </tbody>
        </table>

        {state.geos.length > 0 && (
          <table className="t2p-table" style={{ marginTop: 6 }}>
            <thead>
              <tr>
                <th style={{ width: '6%' }}>#</th>
                <th style={{ width: '30%' }}>Primary Geography</th>
                <th style={{ width: '28%' }}>Specific Plant / Site Location</th>
                <th style={{ width: '18%' }}>Share of Business</th>
                <th style={{ width: '18%' }}>Adequate Controls</th>
              </tr>
            </thead>
            <tbody>
              {state.geos.map((g, idx) => (
                <tr key={g.id}>
                  <td>{idx + 1}</td>
                  <td>{g.name || '—'}</td>
                  <td>{g.siteLocation || '—'}</td>
                  <td>
                    {g.share !== '' ? `${g.share}% (${g.basis})` : 'Not entered'}
                  </td>
                  <td>{CTRL_LABEL[g.ctrl] || 'Not assessed'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Section 2 — Physical Climate Risk Summary */}
      <div className="t2p-section">
        <div className="t2p-sh t2p-sh--teal">Section 2 — Physical Climate Risk Summary</div>
        <table className="t2p-kv">
          <tbody>
            <tr>
              <th>Physical Risk Rating</th>
              <td colSpan={3}>
                <strong>{physRating || '—'}</strong>
                {state.physOv && pa.rating && state.physOv !== pa.rating
                  ? ` (Manual override from suggested ${pa.rating})`
                  : pa.rating
                  ? ' (Suggested rating)'
                  : ''}
              </td>
            </tr>
            <tr>
              <th>Key Hazards &amp; Exposure</th>
              <td colSpan={3} className="t2p-pre">
                {physText || '—'}
              </td>
            </tr>
          </tbody>
        </table>

        {state.geos.map((g, gi) => {
          const gRatings = state.geoRatings[g.id] || emptyHazardRatings();
          const hasAny = TOOL2_HAZARDS.some((h) => Boolean(gRatings[h.key]));
          if (!hasAny) return null;
          return (
            <div key={g.id} className="t2p-subblock">
              <div className="t2p-subhead">
                Location {gi + 1}: {geoDisplayName(g, state.geos)}
              </div>
              <table className="t2p-table">
                <thead>
                  <tr>
                    <th style={{ width: '20%' }}>Hazard</th>
                    <th style={{ width: '12%' }}>Rating</th>
                    <th style={{ width: '14%' }}>Characteristic</th>
                    <th style={{ width: '20%' }}>Source</th>
                    <th style={{ width: '34%' }}>Notes / Limitations</th>
                  </tr>
                </thead>
                <tbody>
                  {TOOL2_HAZARDS.map((hz) => {
                    const r = gRatings[hz.key];
                    const ac = state.geoAC[`${g.id}-${hz.key}`] || '';
                    const src = state.geoSrc[`${g.id}-${hz.key}`];
                    return (
                      <tr key={hz.key}>
                        <td>{hz.label}</td>
                        <td>
                          <strong>
                            {r === 'NA' ? 'N/A' : r === 'UNK' ? '?' : r || '—'}
                          </strong>
                        </td>
                        <td>{ac ? AC_LABEL[ac] || ac : '—'}</td>
                        <td>{src?.src || '—'}</td>
                        <td>{src?.note || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })}

        {(answeredPhys.length > 0 || answeredJQ.length > 0) && (
          <div className="t2p-subblock">
            <div className="t2p-subhead">Physical Risk &amp; Workforce Screening Responses</div>
            <table className="t2p-table">
              <thead>
                <tr>
                  <th style={{ width: '10%' }}>Ref</th>
                  <th style={{ width: '48%' }}>Question</th>
                  <th style={{ width: '10%' }}>Weight</th>
                  <th style={{ width: '8%' }}>Ans</th>
                  <th style={{ width: '24%' }}>Evidence / Note</th>
                </tr>
              </thead>
              <tbody>
                {[...answeredPhys, ...answeredJQ].map((it) => (
                  <tr key={it.ref}>
                    <td>{it.ref}</td>
                    <td>{qText(it)}</td>
                    <td>{TOOL2_WTFULL[it.wt]}</td>
                    <td>
                      <strong>{ANS_LABEL(state.answers[it.ref])}</strong>
                    </td>
                    <td className="t2p-pre">{(state.notes[it.ref] || '').trim() || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {state.transferredThinkHazard && state.transferredThinkHazard.categories.length > 0 && (
          <div className="t2p-subblock">
            <div className="t2p-subhead">
              ThinkHazard! Reference Snapshot ({state.transferredThinkHazard.matchedDistrict || 'Matched division'} · {state.transferredThinkHazard.geographicResolution})
            </div>
            <div className="t2p-chip-grid">
              {state.transferredThinkHazard.categories.map((cat) => (
                <div key={cat.key} className="t2p-chip">
                  <span>{cat.label}</span>
                  <strong>{formatThinkHazardFullRating(cat.rating)}</strong>
                </div>
              ))}
            </div>
          </div>
        )}

        {state.transferredAqueduct && state.transferredAqueduct.indicators.length > 0 && (
          <div className="t2p-subblock">
            <div className="t2p-subhead">
              WRI Aqueduct 4.0 Basin Reference (Basin ID {state.transferredAqueduct.aqid ?? '—'} · HydroBASINS Level 6)
            </div>
            <div className="t2p-chip-grid">
              {state.transferredAqueduct.indicators.map((ind) => (
                <div key={ind.key} className="t2p-chip">
                  <span>{ind.label}</span>
                  <strong>
                    {ind.labelText && !ind.labelText.toLowerCase().includes('no data')
                      ? ind.labelText
                      : 'Not available'}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Section 3 — Transition Risk Summary */}
      <div className="t2p-section">
        <div className="t2p-sh t2p-sh--navy">Section 3 — Transition Risk Summary</div>
        <table className="t2p-kv">
          <tbody>
            <tr>
              <th>Transition Risk Rating</th>
              <td colSpan={3}>
                <strong>{transRating || '—'}</strong>
                {state.transOv && ta.rating && state.transOv !== ta.rating
                  ? ` (Manual override from suggested ${ta.rating})`
                  : ta.rating
                  ? ' (Suggested rating)'
                  : ''}
              </td>
            </tr>
            <tr>
              <th>Key Regulatory / Market / Technology Risk</th>
              <td colSpan={3} className="t2p-pre">
                {transText || '—'}
              </td>
            </tr>
          </tbody>
        </table>

        {answeredTrans.length > 0 && (
          <div className="t2p-subblock">
            <div className="t2p-subhead">Transition Risk Screening Responses</div>
            <table className="t2p-table">
              <thead>
                <tr>
                  <th style={{ width: '10%' }}>Ref</th>
                  <th style={{ width: '48%' }}>Question</th>
                  <th style={{ width: '10%' }}>Weight</th>
                  <th style={{ width: '8%' }}>Ans</th>
                  <th style={{ width: '24%' }}>Evidence / Note</th>
                </tr>
              </thead>
              <tbody>
                {answeredTrans.map((it) => (
                  <tr key={it.ref}>
                    <td>{it.ref}</td>
                    <td>{qText(it)}</td>
                    <td>{TOOL2_WTFULL[it.wt]}</td>
                    <td>
                      <strong>{ANS_LABEL(state.answers[it.ref])}</strong>
                    </td>
                    <td className="t2p-pre">{(state.notes[it.ref] || '').trim() || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 4 — Climate Opportunity */}
      <div className="t2p-section">
        <div className="t2p-sh t2p-sh--green">Section 4 — Climate Opportunity</div>
        <table className="t2p-kv">
          <tbody>
            <tr>
              <th>Overall Opportunity</th>
              <td colSpan={3}>
                <strong>{OPP_LABEL(state.oppOv)}</strong>
              </td>
            </tr>
            {(state.cpMetric || state.cpBasis) && (
              <tr>
                <th>Proposed Climate Metric</th>
                <td>{state.cpMetric || '—'}</td>
                <th>Methodology Basis</th>
                <td>{state.cpBasis || '—'}</td>
              </tr>
            )}
            <tr>
              <th>Opportunity Description</th>
              <td colSpan={3} className="t2p-pre">
                {oppText || '—'}
              </td>
            </tr>
          </tbody>
        </table>

        <table className="t2p-table" style={{ marginTop: 6 }}>
          <thead>
            <tr>
              <th style={{ width: '26%' }}>Dimension</th>
              <th style={{ width: '14%' }}>Response</th>
              <th>Description / Notes</th>
            </tr>
          </thead>
          <tbody>
            {TOOL2_OPP_DIMENSIONS.map((dim) => (
              <tr key={dim.key}>
                <td>{dim.title}</td>
                <td>
                  <strong>
                    {state.oppState[dim.key] === 'Y'
                      ? 'Yes'
                      : state.oppState[dim.key] === 'P'
                      ? 'Possible'
                      : state.oppState[dim.key] === 'N'
                      ? 'No'
                      : '—'}
                  </strong>
                </td>
                <td className="t2p-pre">{(state.oppNotes[dim.key] || '').trim() || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {answeredOpp.length > 0 && (
          <div className="t2p-subblock">
            <div className="t2p-subhead">Sector Opportunity Screen</div>
            <table className="t2p-table">
              <thead>
                <tr>
                  <th style={{ width: '12%' }}>Ref</th>
                  <th style={{ width: '72%' }}>Prompt</th>
                  <th style={{ width: '16%' }}>Response</th>
                </tr>
              </thead>
              <tbody>
                {answeredOpp.map((it) => (
                  <tr key={it.ref}>
                    <td>{it.ref}</td>
                    <td>{it.q}</td>
                    <td>
                      <strong>
                        {state.qo[it.ref] === 'Y'
                          ? 'Yes'
                          : state.qo[it.ref] === 'P'
                          ? 'Possible'
                          : 'No'}
                      </strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 5 — Climate Category */}
      <div className="t2p-section">
        <div className="t2p-sh t2p-sh--grey">Section 5 — Climate Category</div>
        <table className="t2p-kv">
          <tbody>
            <tr>
              <th>Climate Category</th>
              <td colSpan={3}>
                <strong>
                  {effectiveCat ? TOOL2_CAT_FULL_LABEL[effectiveCat] : 'Not yet assigned'}
                </strong>
                {state.catManual ? ' (Manually confirmed/overridden)' : ''}
              </td>
            </tr>
            <tr>
              <th>Climate Overlay Rationale</th>
              <td colSpan={3} className="t2p-pre">
                {catText || '—'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Section 6 — Indicative ESDD Scope Implications */}
      <div className="t2p-section">
        <div className="t2p-sh t2p-sh--blk">Section 6 — Indicative ESDD Scope Implications</div>
        <div className="t2p-body">
          {esddInfo ? (
            <p className="t2p-p">
              <strong>{esddInfo.headline}</strong> {esddInfo.body}
              {esddInfo.gapNote && (
                <>
                  <br />
                  <strong>Information gaps:</strong> {esddInfo.gapNote}
                </>
              )}
            </p>
          ) : (
            <p className="t2p-p">
              Complete Climate Category (Tab 4) to populate indicative ESDD scope implications.
            </p>
          )}
          {state.esddNotes.trim() && (
            <p className="t2p-p t2p-pre" style={{ marginTop: 6 }}>
              <strong>Additional ESDD scope notes:</strong> {state.esddNotes}
            </p>
          )}
        </div>
      </div>

      {/* Section 7 — Information Gaps */}
      <div className="t2p-section">
        <div className="t2p-sh t2p-sh--amber">
          Section 7 — Information Gaps ({gaps.length})
        </div>
        {gaps.length === 0 ? (
          <div className="t2p-body">
            <p className="t2p-p">No information gaps recorded.</p>
          </div>
        ) : (
          <table className="t2p-table">
            <thead>
              <tr>
                <th style={{ width: '9%' }}>Ref</th>
                <th style={{ width: '16%' }}>Area</th>
                <th style={{ width: '40%' }}>Information Gap</th>
                <th style={{ width: '10%' }}>Mat.</th>
                <th style={{ width: '25%' }}>How It Will Be Closed</th>
              </tr>
            </thead>
            <tbody>
              {gaps.map((g) => (
                <tr key={g.key}>
                  <td>{g.ref}</td>
                  <td>{g.area}</td>
                  <td>{g.text}</td>
                  <td>
                    <strong>{g.mat}</strong>
                  </td>
                  <td>{state.gapNotes[g.key] || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Section 8 — Suggested Management Discussion Questions */}
      <div className="t2p-section">
        <div className="t2p-sh t2p-sh--teal">
          Section 8 — Suggested Management Discussion Questions
        </div>
        <ul className="t2p-bcq">
          {bcqList.map((b, i) => (
            <li key={i}>{b.text}</li>
          ))}
        </ul>
      </div>

      {/* Sign-off */}
      <div className="t2p-section">
        <div className="t2p-sh t2p-sh--teal">Sign-off</div>
        <table className="t2p-table">
          <thead>
            <tr>
              <th style={{ width: '40%' }}>Responsibility</th>
              <th style={{ width: '40%' }}>Name</th>
              <th style={{ width: '20%' }}>Date</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Prepared by — Investment Team</td>
              <td>{state.prepName || '—'}</td>
              <td>{state.prepDate || '—'}</td>
            </tr>
            <tr>
              <td>Reviewed by — Head, Impact &amp; ESG</td>
              <td>{state.revName || '—'}</td>
              <td>{state.revDate || '—'}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
