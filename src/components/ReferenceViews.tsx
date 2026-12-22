import React, { useEffect, useState } from 'react';
import { ExternalLink, Check, AlertTriangle, Search } from 'lucide-react';
import {
  ELIGIBLE_ACTIVITIES,
  HAZ_LOC,
  REG,
  REG_META,
  TRANS_SECTOR_TABLE,
  TRANS_WHEN_YES,
  TRANS_WORKED_EXAMPLES,
} from '../data/screeningData';
import { formatRegDate, isRegOverdue } from '../utils/screeningLogic';
import { RegText } from './RegText';

export const ExclusionReferenceContent: React.FC<{ activeAnchor?: string }> = ({
  activeAnchor,
}) => {
  const [tab, setTab] = useState<'all' | 'fund' | 'kfw' | 'cata'>('all');

  useEffect(() => {
    if (activeAnchor === 'fund' || activeAnchor === 'kfw' || activeAnchor === 'cata') {
      setTab(activeAnchor);
    } else {
      setTab('all');
    }
  }, [activeAnchor]);

  return (
    <div className="ref-content">
      <div className="ref-banner ref-banner--red">
        <p>
          <strong>Sources:</strong> GSCSF ESG Management Policy &amp; Framework, Annexures II and III · KfW Group Exclusion List, Version 2 (14 Dec 2023)
        </p>
        <p className="ref-intro">
          Check the deal against both lists. A &quot;Yes&quot; to any item means Climate-Excluded / decline at screening. The source documents govern — this panel is a working summary.
        </p>
      </div>

      <div className="subtabs">
        <button type="button" className={`subtab ${tab === 'all' ? 'active' : ''}`} onClick={() => setTab('all')}>All Sections</button>
        <button type="button" className={`subtab ${tab === 'fund' ? 'active' : ''}`} onClick={() => setTab('fund')}>1. Fund Exclusion List</button>
        <button type="button" className={`subtab ${tab === 'kfw' ? 'active' : ''}`} onClick={() => setTab('kfw')}>2. KfW Exclusion List</button>
        <button type="button" className={`subtab ${tab === 'cata' ? 'active' : ''}`} onClick={() => setTab('cata')}>3. Category A</button>
      </div>

      {(tab === 'all' || tab === 'fund') && (
        <div className={`ref-section-card ${activeAnchor === 'fund' ? 'ref-highlight' : ''}`} id="ex-fund">
          <h5>
            1. Fund General Exclusion List <span className="src">(ESG Management Policy, Annexure II)</span> → A1 (HCV item → A2)
          </h5>
          <p>The Fund will not invest in the following businesses or activities:</p>
          <ol className="ex-list">
            <li>
              Production of, or trade in, any product or activity illegal under applicable local or national law, or subject to internationally agreed phase-outs or bans, such as certain:
              <ul>
                <li>hazardous chemicals, PCBs and specific hazardous pharmaceuticals, pesticides/herbicides and wastes (Stockholm, Rotterdam and Basel Conventions; WHO pesticide classes Ia and Ib);</li>
                <li>ozone-depleting substances (Montreal Protocol);</li>
                <li>endangered or protected wildlife or wildlife products (CITES);</li>
                <li>unsustainable fishing methods, e.g. blast fishing and drift-net fishing with nets over 2.5 km.</li>
              </ul>
            </li>
            <li>Production of, or trade in, arms (weapons, munitions or nuclear products primarily for military purposes).</li>
            <li>Destruction of High Conservation Value areas — elimination or severe diminution of an area&apos;s integrity through major, long-term change in land or water use, or habitat modification such that the area loses its role.</li>
            <li>Production of, use of, or trade in unbonded asbestos fibres.</li>
            <li>Production of, or trade in, radioactive materials.</li>
            <li>Production or activities involving harmful or exploitative forced labour or harmful child labour.</li>
            <li>Pornography and/or prostitution.</li>
            <li>Racist and/or anti-democratic media.</li>
            <li>
              Businesses where any of the following is a <strong>substantial</strong> portion: alcoholic beverages (excluding beer and wine); tobacco; gambling, casinos and equivalent.{' '}
              <em>Substantial = more than 10% of consolidated balance sheet or earnings; for financial institutions, more than 10% of the underlying portfolio.</em>
            </li>
          </ol>
        </div>
      )}

      {(tab === 'all' || tab === 'kfw') && (
        <div className={`ref-section-card ${activeAnchor === 'kfw' ? 'ref-highlight' : ''}`} id="ex-kfw">
          <h5>
            2. KfW Group Exclusion List <span className="src">(Version 2, 14 Dec 2023)</span> → A1 (item 2 → A2)
          </h5>
          <p>KfW does not finance new projects or purposes in these areas:</p>
          <ol className="ex-list">
            <li>Production or trade in any product or activity subject to national or international phase-out or prohibition regulations.</li>
            <li>Investments that could be associated with the destruction or significant impairment of areas particularly worthy of protection.</li>
            <li>Production or trade in controversial weapons or critical components (nuclear weapons and radioactive ammunition, biological and chemical weapons, etc.).</li>
            <li>Production or trade in radioactive material (except procurement of medical equipment and similar where the radioactive source is insignificant).</li>
            <li>Production or trade in unbound asbestos (not the purchase or use of cement linings with bound asbestos).</li>
            <li>Destructive fishing methods, or drift-net fishing in the marine environment with nets over 2.5 km.</li>
            <li>Nuclear power plants (apart from measures that reduce environmental hazards of existing assets).</li>
            <li>
              <strong>Coal:</strong> prospection, exploration and mining of coal; production of gas by carbonisation of coal; transport and storage infrastructure essentially used for coal; power plants, heating stations and cogeneration facilities fired with coal, and associated stub lines.
            </li>
            <li>
              <strong>Oil:</strong> prospection, exploration and extraction of oil (upstream); transport and storage infrastructure for crude oil; oil terminals and oil harbours; refineries (limited exceptions for biofuel and certain material-use refineries).
            </li>
            <li>
              <strong>Natural gas:</strong> prospection, exploration and extraction (upstream); new construction of gas grids and pipelines and pipe-laying vessels; LNG liquefaction terminals; production of grey hydrogen (steam reforming of fossil fuels without CCS).
            </li>
          </ol>
          <p className="ex-note">
            <strong>Supplementary requirements (not exclusions):</strong> large agricultural or forestry enterprises producing palm oil or wood outside the EU/OECD must comply with RSPO or FSC certification or equivalent; large dams (15 m or higher) follow World Commission on Dams recommendations. Emission-reduction measures at existing fossil assets may be financed where they do not extend upstream operations or add more than 10% capacity — confirm with Head – Impact &amp; ESG.
          </p>
          <p className="ex-note">
            <a
              href="https://www.kfw.de/PDF/Download-Center/Konzernthemen/Nachhaltigkeit/Ausschlussliste_EN.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="ext-link"
            >
              KfW Group Exclusion List (PDF) <ExternalLink size={12} />
            </a>{' '}
            — check for a newer version before relying on this summary.
          </p>
        </div>
      )}

      {(tab === 'all' || tab === 'cata') && (
        <div className={`ref-section-card ${activeAnchor === 'cata' ? 'ref-highlight' : ''}`} id="ex-cata">
          <h5>
            3. Category A — decline at screening <span className="src">(ESG Management Policy, Annexure III)</span> → A2
          </h5>
          <p>
            <strong>Definition:</strong> the project is likely to have significant adverse environmental impacts that are sensitive, diverse or unprecedented. An impact is &quot;sensitive&quot; if it may be irreversible (e.g. loss of a major natural habitat), affect vulnerable groups or ethnic minorities, involve involuntary displacement and resettlement, or affect significant cultural heritage sites. A full EIA is required. Typically triggers extensive application of IFC Performance Standards 5, 6, 7 and/or 8.
          </p>
          <div className="ex-cols">
            <div className="ex-col-box">
              <strong>Large-scale primary production</strong>
              <ul>
                <li>Plantation crop production</li>
                <li>Forestry</li>
                <li>Aquaculture</li>
                <li>Animal production</li>
              </ul>
            </div>
            <div className="ex-col-box">
              <strong>Socially critical</strong>
              <ul>
                <li>Large groups of low-skilled labour</li>
                <li>Impacts on indigenous or tribal populations (land take, loss of access to resources)</li>
                <li>Areas of archaeological or cultural significance</li>
                <li>Physical or economic resettlement now or in the last 5 years</li>
                <li>Retrenchment of more than 10% of the workforce (or more than 50 workers)</li>
                <li>Transboundary impacts (e.g. downstream water access)</li>
              </ul>
            </div>
            <div className="ex-col-box">
              <strong>Environmentally critical</strong>
              <ul>
                <li>In or bordering ecologically sensitive or protected areas</li>
                <li>Large-scale conversion of natural habitats</li>
                <li>Large-scale land reclamation</li>
                <li>Heavy impact on ecosystem services (groundwater, timber, land)</li>
                <li>Negative long-term impacts on the human environment (air, water, noise, odour)</li>
              </ul>
            </div>
          </div>
          <p className="ex-note">
            Examples are illustrative — scale, location, sensitivity and magnitude decide the category case by case. For financial intermediaries, the equivalent is FI-1: substantial exposure to activities with significant, diverse, irreversible or unprecedented E&amp;S impacts.
          </p>
        </div>
      )}
    </div>
  );
};

export const EligibleActivitiesContent: React.FC<{ highlightId?: string }> = ({ highlightId }) => {
  const isSpecificQ = Boolean(highlightId && /^B[1-6]$/.test(highlightId));
  const [selectedQ, setSelectedQ] = useState<string>(isSpecificQ ? highlightId! : 'all');

  useEffect(() => {
    if (highlightId && /^B[1-6]$/.test(highlightId)) {
      setSelectedQ(highlightId);
    } else {
      setSelectedQ('all');
    }
  }, [highlightId]);

  const visibleItems =
    selectedQ === 'all'
      ? ELIGIBLE_ACTIVITIES
      : ELIGIBLE_ACTIVITIES.filter((item) => item.id === selectedQ);

  const showAdaptationTest =
    selectedQ === 'all' || selectedQ === 'B5' || selectedQ === 'B6';

  return (
    <div className="ref-content">
      <div className="ref-banner ref-banner--green">
        <p>
          <strong>Climate-Positive eligible activities ({selectedQ === 'all' ? 'B1–B6' : selectedQ})</strong> · MDB Common Principles (2023) &amp; Joint Adaptation Methodology (2022)
        </p>
      </div>

      {/* Compact 3-gate rule */}
      <div className="el-tests el-tests--compact">
        <div className="el-test-card">
          <span className="el-n">1</span>
          <div>
            <strong>Eligible activity:</strong> Listed below (mitigation against a conventional alternative, or MDB 3-step adaptation test for B5–B6).
          </div>
        </div>
        <div className="el-test-card">
          <span className="el-n">2</span>
          <div>
            <strong>Material:</strong> ~20%+ of revenue/capex, or the core product line.
          </div>
        </div>
        <div className="el-test-card">
          <span className="el-n">3</span>
          <div>
            <strong>Real today:</strong> Installed, contracted, or earning revenue. Plans/pledges do not count.
          </div>
        </div>
      </div>

      {/* General "Never Climate-Positive on their own" retained as a separate compact guidance section */}
      <div className="info-callout info-callout--red info-callout--compact">
        <p>
          <strong>Never Climate-Positive on their own:</strong> buying carbon credits, offsets or renewable-energy certificates; any fossil-fuel activity (including efficiency upgrades at coal assets and gas-based alternatives); ESG policies, targets or labels without an operating activity behind them.
        </p>
      </div>

      {showAdaptationTest && (
        <div className="info-callout info-callout--teal info-callout--compact">
          <p>
            <strong>MDB three-step adaptation test (B5, B6):</strong> (1) documented climate vulnerability in the location/value chain; (2) stated intent to reduce it; (3) direct link between the activity and that vulnerability. All three are required.
          </p>
        </div>
      )}

      <div className="ref-filter-bar">
        <div className="subtabs" style={{ margin: 0 }}>
          <button
            type="button"
            className={`subtab ${selectedQ === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedQ('all')}
          >
            All (B1–B6)
          </button>
          {ELIGIBLE_ACTIVITIES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`subtab ${selectedQ === item.id ? 'active' : ''}`}
              onClick={() => setSelectedQ(item.id)}
            >
              {item.id}
            </button>
          ))}
        </div>
      </div>

      <div className="el-cards-list">
        {visibleItems.map((item) => (
          <div
            key={item.id}
            id={`el-${item.id}`}
            className={`el-guide-card ${highlightId === item.id ? 'is-focused' : ''}`}
          >
            <div className="el-guide-head">
              <span className="el-ref-badge">{item.id}</span>
              <div>
                <h5>{item.title}</h5>
                <div className="el-cat">{item.cat}</div>
              </div>
            </div>

            <div className="el-guide-cols">
              <div className="el-guide-col el-guide-col--yes">
                <div className="el-col-label">Qualifies (examples &amp; minimum conditions)</div>
                <ul className="el-yes">
                  {item.yes.map((y, i) => (
                    <li key={i}>{y}</li>
                  ))}
                </ul>
              </div>
              <div className="el-guide-col el-guide-col--no">
                <div className="el-col-label">Does not qualify</div>
                <ul className="el-no">
                  {item.no.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="ex-note">
        The 20% (renewables share, materiality) and 15% (energy saving) thresholds are Aavishkaar screening thresholds consistent with the materiality check; they are not MDB figures. Calibrate them in the pilot. Sources:{' '}
        <a
          href="https://idbinvest.org/en/publications/mdb-common-principles-climate-mitigation-finance-tracking-2023"
          target="_blank"
          rel="noopener noreferrer"
          className="ext-link"
        >
          MDB Common Principles for Climate Mitigation Finance Tracking, 2023 <ExternalLink size={11} />
        </a>
        ;{' '}
        <a
          href="https://thedocs.worldbank.org/en/doc/20cd787e947dbf44598741469538a4ab-0020012022/original/20220242-mdbs-joint-methodology-climate-change-adaptation-finance-en.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="ext-link"
        >
          Joint MDB Methodology for Tracking Climate Change Adaptation Finance, 2022 <ExternalLink size={11} />
        </a>
        .
      </p>
    </div>
  );
};

const HazBadge: React.FC<{ val: 'H' | 'M' | 'L' | 'VL' | '—' }> = ({ val }) => {
  const map: Record<string, { label: string; cls: string }> = {
    H: { label: 'High', cls: 'hz-H' },
    M: { label: 'Med', cls: 'hz-M' },
    L: { label: 'Low', cls: 'hz-L' },
    VL: { label: 'V.low', cls: 'hz-VL' },
    '—': { label: 'No data', cls: 'hz-nd' },
  };
  const item = map[val];
  return <span className={`hz-pill ${item.cls}`}>{item.label}</span>;
};

export const HazardGuideContent: React.FC<{ onApplyHazard: (idx: number) => void }> = ({
  onApplyHazard,
}) => {
  const [appliedIdx, setAppliedIdx] = useState<number | null>(null);
  const [filter, setFilter] = useState('');

  const handleApply = (idx: number) => {
    onApplyHazard(idx);
    setAppliedIdx(idx);
    setTimeout(() => setAppliedIdx((curr) => (curr === idx ? null : curr)), 1600);
  };

  const filtered = HAZ_LOC.map((loc, idx) => ({ loc, idx })).filter(
    ({ loc }) =>
      !filter.trim() ||
      loc.n.toLowerCase().includes(filter.toLowerCase()) ||
      loc.sub.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="ref-content">
      <div className="hz-steps">
        <div className="hz-step-card">
          <h6>ThinkHazard! — flood, cyclone, water scarcity, heat</h6>
          <ol>
            <li>
              Go to{' '}
              <a href="https://thinkhazard.org" target="_blank" rel="noopener noreferrer">
                thinkhazard.org
              </a>{' '}
              and type the <strong>district</strong> (not the city or street) in the search box. If the district is new, use the parent district it was carved from.
            </li>
            <li>
              Open the report. Each hazard shows a level: High, Medium, Low or Very low. Click a hazard to see what the level means and the recommended actions.
            </li>
            <li>
              Record six climate hazards: river flood, urban flood, coastal flood, cyclone, water scarcity, extreme heat. Ignore earthquake, volcano and tsunami here (not climate). Wildfire is rated High almost everywhere at this resolution — note it only where the site is next to forest or grassland.
            </li>
            <li>Copy the report link into the C1.1 notes as evidence.</li>
          </ol>
        </div>

        <div className="hz-step-card">
          <h6>WRI Aqueduct — water stress in more detail</h6>
          <ol>
            <li>
              Open the{' '}
              <a
                href="https://www.wri.org/applications/aqueduct/water-risk-atlas"
                target="_blank"
                rel="noopener noreferrer"
              >
                Aqueduct Water Risk Atlas
              </a>{' '}
              and search for the site address or town.
            </li>
            <li>
              Select <strong>Baseline water stress</strong> (then, if relevant, riverine flood risk and drought risk).
            </li>
            <li>
              Read the category at the site: Low, Low–medium, Medium–high, High or Extremely high.
            </li>
            <li>
              Use Aqueduct for water-intensive sites (wet processing, food, beverages, chemicals, agriculture) — it is finer-grained than ThinkHazard!&apos;s water-scarcity rating.
            </li>
          </ol>
        </div>
      </div>

      <div className="hz-rule">
        <strong>When to answer C1.1 &quot;Yes&quot; (exposed):</strong> a <strong>material</strong> site — roughly 20% or more of production, assets, revenue or workforce, or a site the business cannot readily replace — is rated <strong>High</strong> for a hazard, or <strong>Medium</strong> for a hazard the business is especially sensitive to (e.g. water scarcity for a dyeing unit; heat for outdoor or non-cooled work). Aqueduct <strong>High</strong> or <strong>Extremely high</strong> baseline water stress counts as High. Low and Very low: answer No. Minor sites: note them, but they don&apos;t make the answer Yes.
      </div>

      <p className="hz-warn">
        <strong>Why materiality matters here:</strong> ThinkHazard! rates <em>extreme heat</em> High for every Indian and Bangladeshi location below, and cyclone High for much of western and southern India. A High rating alone therefore says little — ask whether the site and activity are actually sensitive to that hazard.
      </p>

      <div className="search-bar-inline">
        <Search size={14} />
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter pre-filled locations by district, state, or country..."
        />
      </div>

      <div className="table-scroll">
        <table className="ref-table hz-table">
          <thead>
            <tr>
              <th style={{ width: '28%', textAlign: 'left' }}>Location (district)</th>
              <th>River flood</th>
              <th>Urban flood</th>
              <th>Coastal flood</th>
              <th>Cyclone</th>
              <th>Water scarcity</th>
              <th>Extreme heat</th>
              <th style={{ width: 78 }}></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(({ loc, idx }) => (
              <tr key={loc.n}>
                <td>
                  <a href={loc.url} target="_blank" rel="noopener noreferrer" className="hz-loc-link">
                    <strong>{loc.n}</strong>
                  </a>
                  <div className="hz-sub">{loc.sub}</div>
                </td>
                <td className="hz-td"><HazBadge val={loc.r} /></td>
                <td className="hz-td"><HazBadge val={loc.u} /></td>
                <td className="hz-td"><HazBadge val={loc.co} /></td>
                <td className="hz-td"><HazBadge val={loc.cy} /></td>
                <td className="hz-td"><HazBadge val={loc.w} /></td>
                <td className="hz-td"><HazBadge val={loc.he} /></td>
                <td className="hz-td">
                  <button
                    type="button"
                    className={`hz-apply-btn ${appliedIdx === idx ? 'applied' : ''}`}
                    onClick={() => handleApply(idx)}
                    title="Tick the High-rated hazards in C1.1 and add this location"
                  >
                    {appliedIdx === idx ? (
                      <>
                        <Check size={12} /> Added
                      </>
                    ) : (
                      'Apply'
                    )}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="ex-note">
        Ratings retrieved from ThinkHazard! (GFDRR) on 23 Sep 2026; district boundaries follow ThinkHazard!&apos;s administrative data. ThinkHazard! is a screening tool — Tool 2 and the ESDD use site-level data. Re-check ratings when the Regulatory Reference Register is reviewed, and add locations as new deals come in (the list sits in the tool&apos;s <code>HAZ_LOC</code> data). &quot;Apply&quot; ticks the High-rated hazards in C1.1 and adds the location — you still decide the C1.1 answer.
      </p>
    </div>
  );
};

export const TransitionGuideContent: React.FC<{
  onOpenReg: (id: string) => void;
  activeQuestion?: string;
  selectedSector?: string;
  isScreeningContext?: boolean;
}> = ({ onOpenReg, activeQuestion, selectedSector = '', isScreeningContext = false }) => {
  const [tab, setTab] = useState<'all' | 'when' | 'sector' | 'examples'>('all');
  const isSpecificQ = Boolean(activeQuestion && /^C2\.[1-5]$/.test(activeQuestion));
  const [questionFilter, setQuestionFilter] = useState<string>(isSpecificQ ? activeQuestion! : 'all');

  useEffect(() => {
    if (activeQuestion && /^C2\.[1-5]$/.test(activeQuestion)) {
      setQuestionFilter(activeQuestion);
    } else {
      setQuestionFilter('all');
    }
  }, [activeQuestion]);

  const trimmedSector = selectedSector.trim();
  const normalizedSector = trimmedSector.toLowerCase();

  const matchedSectorRow = normalizedSector
    ? TRANS_SECTOR_TABLE.find(
        (row) =>
          row.canonical.toLowerCase() === normalizedSector ||
          row.sector.toLowerCase() === normalizedSector
      ) || null
    : null;

  const isCustomUnmatchedSector = Boolean(trimmedSector) && !matchedSectorRow;

  const visibleWhenRows =
    questionFilter === 'all'
      ? TRANS_WHEN_YES
      : TRANS_WHEN_YES.filter((row) => row.q === questionFilter);

  const visibleSectorRows = matchedSectorRow
    ? [matchedSectorRow]
    : !trimmedSector && !isScreeningContext
    ? TRANS_SECTOR_TABLE
    : [];

  const visibleExamples = matchedSectorRow
    ? TRANS_WORKED_EXAMPLES.filter((ex) =>
        ex.sectors.some((s) => s.toLowerCase() === matchedSectorRow.canonical.toLowerCase())
      )
    : !trimmedSector && !isScreeningContext
    ? TRANS_WORKED_EXAMPLES
    : [];

  return (
    <div className="ref-content">
      <div className="tr-intro">
        <strong>Horizon:</strong> judge each question over the loan tenor (debt) or the expected hold period (equity, typically 5–7 years). <strong>Materiality:</strong> the 20% guides below match the materiality check; a smaller share can count if it cannot be replaced (a sole buyer, a sole product line).
      </div>

      <div className="subtabs">
        <button type="button" className={`subtab ${tab === 'all' ? 'active' : ''}`} onClick={() => setTab('all')}>All</button>
        <button type="button" className={`subtab ${tab === 'when' ? 'active' : ''}`} onClick={() => setTab('when')}>1. When to answer Yes</button>
        <button type="button" className={`subtab ${tab === 'sector' ? 'active' : ''}`} onClick={() => setTab('sector')}>2. Typical exposure by sector</button>
        <button type="button" className={`subtab ${tab === 'examples' ? 'active' : ''}`} onClick={() => setTab('examples')}>3. Worked examples</button>
      </div>

      {(tab === 'all' || tab === 'when') && (
        <div className="ref-section-block">
          <div className="tr-section-head">
            <h5 className="tr-h5">1. When to answer Yes</h5>
            <div className="subtabs" style={{ margin: 0 }}>
              <button
                type="button"
                className={`subtab ${questionFilter === 'all' ? 'active' : ''}`}
                onClick={() => setQuestionFilter('all')}
              >
                All (C2.1–C2.5)
              </button>
              {TRANS_WHEN_YES.map((r) => (
                <button
                  key={r.q}
                  type="button"
                  className={`subtab ${questionFilter === r.q ? 'active' : ''}`}
                  onClick={() => setQuestionFilter(r.q)}
                >
                  {r.q}
                </button>
              ))}
            </div>
          </div>

          <div className="table-scroll">
            <table className="ref-table tr-table">
              <thead>
                <tr>
                  <th style={{ width: 52 }}>Q</th>
                  <th style={{ width: '20%' }}>Question</th>
                  <th>Answer Yes when…</th>
                  <th style={{ width: '28%' }}>Where to check (desk)</th>
                </tr>
              </thead>
              <tbody>
                {visibleWhenRows.map((row) => (
                  <tr key={row.q}>
                    <td className="tr-ref">{row.q}</td>
                    <td><strong>{row.title}</strong></td>
                    <td><RegText text={row.when} onOpenReg={onOpenReg} /></td>
                    <td className="tr-src">
                      {row.sbtiUrl ? (
                        <>
                          Open Supply Hub and brands’ published supplier lists;{' '}
                          <a href={row.sbtiUrl} target="_blank" rel="noopener noreferrer">
                            SBTi Target Dashboard
                          </a>{' '}
                          (does the buyer have a science-based target?); rating rationale for customer concentration
                        </>
                      ) : (
                        row.src
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(tab === 'all' || tab === 'sector') && (
        <div className="ref-section-block">
          <h5 className="tr-h5">
            2. Typical exposure by sector
            {matchedSectorRow && (
              <span className="tr-filter-pill">Filtered to: {matchedSectorRow.canonical}</span>
            )}
          </h5>

          {isCustomUnmatchedSector ? (
            <div className="info-callout info-callout--amber">
              <p>
                <strong>Custom sector (&quot;{trimmedSector}&quot;):</strong> No predefined Transition Risk sector reference exists for this custom sector. Assess C2.1–C2.5 from first principles based on the company&apos;s fuel mix, regulatory exposure, EU/buyer requirements, and technology substitution risk.
              </p>
            </div>
          ) : visibleSectorRows.length === 0 ? (
            <div className="info-callout info-callout--teal">
              <p>
                No sector is selected in <strong>Basic Information</strong> yet. Select or enter a sector in Basic Information to view its sector-specific typical exposure.
              </p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="ref-table tr-table">
                <thead>
                  <tr>
                    <th style={{ width: '20%' }}>Sector (Tool 1)</th>
                    <th style={{ width: 88 }}>Typical exposure</th>
                    <th>Main drivers</th>
                    <th style={{ width: 96 }}>Tool 1 questions</th>
                    <th style={{ width: '22%' }}>Follow-up at IRC (Tool 2)</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleSectorRows.map((row) => (
                    <tr key={row.sector}>
                      <td><strong>{row.sector}</strong></td>
                      <td className="hz-td">
                        <span className={`tr-pill tr-${row.cls}`}>{row.level}</span>
                      </td>
                      <td><RegText text={row.drivers} onOpenReg={onOpenReg} /></td>
                      <td className="tr-q">{row.qs}</td>
                      <td className="tr-t2">{row.t2}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="ex-note">
            &quot;Typical exposure&quot; is a starting view for the sector, not the answer for the company — the company&apos;s own facts decide C2.1–C2.5.
          </p>
        </div>
      )}

      {(tab === 'all' || tab === 'examples') && (
        <div className="ref-section-block">
          <h5 className="tr-h5">
            3. Worked examples
            {matchedSectorRow && (
              <span className="tr-filter-pill">Relevant to: {matchedSectorRow.canonical}</span>
            )}
          </h5>

          {isCustomUnmatchedSector ? (
            <div className="info-callout info-callout--amber">
              <p>
                No sector-specific worked examples are available for custom sector <strong>&quot;{trimmedSector}&quot;</strong>.
              </p>
            </div>
          ) : !trimmedSector && isScreeningContext ? (
            <div className="info-callout info-callout--teal">
              <p>
                Select a sector in <strong>Basic Information</strong> to view worked examples relevant to your deal.
              </p>
            </div>
          ) : visibleExamples.length === 0 ? (
            <div className="info-callout info-callout--teal">
              <p>
                No sector-specific worked examples are listed for <strong>{matchedSectorRow?.canonical || trimmedSector}</strong>. Refer to the &quot;When to answer Yes&quot; criteria and sector drivers above.
              </p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="ref-table">
                <thead>
                  <tr>
                    <th>Situation</th>
                    <th style={{ width: 70 }}>Answer</th>
                    <th style={{ width: '34%' }}>Question(s)</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleExamples.map((ex, idx) => (
                    <tr key={idx}>
                      <td>{ex.sit}</td>
                      <td className={`judgement-cell ${ex.m ? 'is-mat' : 'is-inc'}`}>{ex.ans}</td>
                      <td><RegText text={ex.qs} onOpenReg={onOpenReg} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const RegulatoryRegisterContent: React.FC<{ highlightId?: string | null }> = ({
  highlightId,
}) => {
  useEffect(() => {
    if (!highlightId) return;
    const row = document.getElementById(`reg-${highlightId}`);
    if (row) {
      setTimeout(() => row.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    }
  }, [highlightId]);

  const overdue = isRegOverdue();
  return (
    <div className="ref-content">
      <div className="reg-meta-bar">
        <span>As of <strong>{formatRegDate(REG_META.asOf)}</strong></span>
        <span>·</span>
        <span>Owner: <strong>{REG_META.owner}</strong></span>
        <span>·</span>
        <span>Next review: <strong>{formatRegDate(REG_META.nextReview)}</strong></span>
      </div>

      {overdue && (
        <div className="alert-card alert-card--red">
          <AlertTriangle size={18} />
          <div>
            <h4>Register overdue for review</h4>
            <p>
              The six-monthly review date has passed. Confirm the status of any regulation you rely on with the register owner before finalising this screen.
            </p>
          </div>
        </div>
      )}

      <p className="reg-intro-text">
        Specific thresholds, dates and scope for the regulations referenced in the questions and sector notes (marked{' '}
        <span className="reg-chip reg-chip--static">R#</span>). Questions stay generic; the detail lives here so it can be updated in one place. Treat this as a starting point — confirm the status at the time of screening, especially for items marked &quot;confirm&quot;.
      </p>

      <div className="table-scroll">
        <table className="ref-table reg-table">
          <thead>
            <tr>
              <th style={{ width: 46 }}>ID</th>
              <th style={{ width: '22%' }}>Regulation and scope</th>
              <th>Status (as of register date)</th>
              <th style={{ width: '22%' }}>Screening test</th>
              <th style={{ width: '15%' }}>Source</th>
            </tr>
          </thead>
          <tbody>
            {REG.map((r) => (
              <tr key={r.id} id={`reg-${r.id}`} className={highlightId === r.id ? 'row-hl' : ''}>
                <td className="rid">{r.id}</td>
                <td>
                  <strong>{r.name}</strong>
                  <div className="rsc">{r.scope}</div>
                </td>
                <td>{r.status}</td>
                <td>{r.test}</td>
                <td>
                  {r.src.length ? (
                    <div className="reg-sources">
                      {r.src.map(([label, url]) => (
                        <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="ext-link">
                          {label} <ExternalLink size={11} />
                        </a>
                      ))}
                    </div>
                  ) : (
                    <em>Owner to add</em>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
