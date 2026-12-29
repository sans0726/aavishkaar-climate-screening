import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  QUESTIONS_A,
  QUESTIONS_B,
  QUESTIONS_C1,
  QUESTIONS_C2,
} from '../data/screeningData';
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
  AnswerVal,
  ClassCode,
  ScreeningState,
  formatMetricLine,
  getEffectiveClass,
  getNormalizedMetrics,
} from './screeningLogic';
import {
  Tool2State,
  assessPhys,
  assessTrans,
  buildEsddScopeText,
  collectTool2Gaps,
  computeTool2Flag,
  emptyHazardRatings,
  formatThinkHazardFullRating,
  generateTool2BCQ,
  geoDisplayName,
  getEffectiveCat,
  getPhysRating,
  getTransRating,
  qText,
} from './tool2Logic';

const CRIMSON: [number, number, number] = [153, 27, 27];
const NAVY: [number, number, number] = [30, 41, 59];
const TEAL: [number, number, number] = [15, 118, 110];
const GREEN: [number, number, number] = [22, 101, 52];
const AMBER: [number, number, number] = [180, 83, 9];
const SLATE: [number, number, number] = [71, 85, 105];
const BORDER: [number, number, number] = [203, 213, 225];
const LIGHT_BG: [number, number, number] = [248, 250, 252];
const HEADER_BG: [number, number, number] = [241, 245, 249];
const INK: [number, number, number] = [15, 23, 42];
const MUTED: [number, number, number] = [100, 116, 139];

const CLASS_LABELS: Record<ClassCode, string> = {
  ce: 'Climate-Excluded (CE)',
  cp: 'Climate-Positive (CP)',
  cs: 'Climate-Sensitive (CS)',
  cpcs: 'Climate-Positive & Climate-Sensitive (CP+CS)',
  cn: 'Climate-Neutral (CN)',
  pending: 'Pending Review',
  inprog: 'In Progress',
  none: 'Not yet classified',
};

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

const valOrNA = (v?: string | null): string => {
  const s = (v || '').trim();
  return s ? s : 'Not entered';
};

const ansLabel = (v?: AnswerVal): string =>
  v === 'yes' ? 'Yes' : v === 'no' ? 'No' : v === 'unk' ? 'Unknown (?)' : 'Not answered';

const t2AnsLabel = (v?: string): string =>
  v === 'Y' ? 'Yes' : v === 'N' ? 'No' : v === 'U' ? 'Unknown (?)' : 'Not answered';

const matLabel = (v?: 'Y' | 'N' | 'U' | null): string =>
  v === 'Y' ? 'Yes — Material' : v === 'N' ? 'No — Not material' : v === 'U' ? 'Unknown (?)' : 'Not assessed';

const oppShortLabel = (v?: string | null): string =>
  v === 'Y'
    ? 'Yes — Material opportunity'
    : v === 'P'
    ? 'Possible — ESDD validation required'
    : v === 'N'
    ? 'No material opportunity'
    : 'Not assessed';

const sanitizeFilename = (s: string): string =>
  (s || 'Company')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'Company';

function getLastTableY(doc: jsPDF, fallback: number): number {
  const last = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  return typeof last?.finalY === 'number' ? last.finalY : fallback;
}

function formatCoords(lat?: number | null, lng?: number | null): string {
  if (lat == null || lng == null || Number.isNaN(lat) || Number.isNaN(lng)) {
    return 'Not available';
  }
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

export interface CombinedPdfOptions {
  tool1: ScreeningState | null;
  tool2: Tool2State;
  tool1AssessmentId?: string | null;
}

export function buildCombinedClimatePdf({
  tool1,
  tool2,
  tool1AssessmentId,
}: CombinedPdfOptions): { doc: jsPDF; filename: string; pageCount: number } {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210
  const pageH = doc.internal.pageSize.getHeight(); // 297
  const marginX = 14;
  const contentW = pageW - marginX * 2;
  const generatedOn = new Date().toISOString().slice(0, 10);

  const companyName = tool2.company || tool1?.company || 'Unnamed Company';
  const sector = tool2.sectorKey ? TOOL2_SECTORS[tool2.sectorKey] : null;
  const sectorDisplay = sector?.label || tool2.tool1SectorLabel || tool1?.sector || 'Not entered';
  const assessDate = tool2.date || tool1?.date || generatedOn;
  const linkedId = tool2.tool1AssessmentId || tool1AssessmentId || 'Not linked';

  // Compute Tool 1 & Tool 2 outcomes
  const t1ClassCode = tool1 ? getEffectiveClass(tool1) : null;
  const t1ClassLabel = t1ClassCode ? CLASS_LABELS[t1ClassCode] : 'Tool 1 record not linked';
  const t1GapsCount = tool1
    ? Object.values(tool1.answers || {}).filter((v) => v === 'unk').length
    : 0;

  const pa = assessPhys(tool2);
  const ta = assessTrans(tool2);
  const physRating = getPhysRating(tool2);
  const transRating = getTransRating(tool2);
  const effectiveCat = getEffectiveCat(tool2);
  const t2Flag = computeTool2Flag(effectiveCat, tool2.t1Class);
  const t2Gaps = collectTool2Gaps(tool2);
  const bcqList = generateTool2BCQ(tool2);
  const esddInfo = buildEsddScopeText(tool2, effectiveCat, t2Gaps);

  let y = 20;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 18) {
      doc.addPage();
      y = 20;
    }
  };

  const drawPartBanner = (partLabel: string, title: string, color: [number, number, number]) => {
    doc.addPage();
    y = 22;
    doc.setFillColor(...color);
    doc.roundedRect(marginX, y, contentW, 18, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(partLabel.toUpperCase(), marginX + 5, y + 6.5);
    doc.setFontSize(14);
    doc.text(title, marginX + 5, y + 13.5);
    doc.setTextColor(...INK);
    y += 24;
  };

  const drawSectionHeading = (title: string, accent: [number, number, number] = NAVY) => {
    ensureSpace(12);
    doc.setFillColor(...accent);
    doc.rect(marginX, y, 2.5, 5.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    doc.text(title, marginX + 4.5, y + 4.3);
    y += 7.5;
  };

  const tableBaseOpts = {
    margin: { left: marginX, right: marginX, top: 18, bottom: 16 },
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      cellPadding: 2.3,
      textColor: INK,
      lineColor: BORDER,
      lineWidth: 0.2,
      overflow: 'linebreak' as const,
      valign: 'top' as const,
    },
    headStyles: {
      fillColor: HEADER_BG,
      textColor: NAVY,
      fontStyle: 'bold' as const,
      fontSize: 7.5,
      lineColor: BORDER,
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: [252, 253, 254] as [number, number, number],
    },
  };

  // ═══════════════════════════════════════════════════════════
  // COVER PAGE (PAGE 1)
  // ═══════════════════════════════════════════════════════════
  doc.setFillColor(...CRIMSON);
  doc.rect(0, 0, pageW, 6, 'F');

  doc.setFillColor(...NAVY);
  doc.rect(0, 6, pageW, 56, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('AAVISHKAAR CAPITAL  ·  CLIMATE SCREENING PLATFORM', marginX, 24);

  doc.setFontSize(22);
  doc.text('Combined Climate', marginX, 39);
  doc.text('Assessment Report', marginX, 49);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(226, 232, 240);
  doc.text(
    'Tool 1: Climate Screening   |   Tool 2: Deal Categorization & IRC Assessment',
    marginX,
    57
  );

  // Deal Metadata Card
  y = 76;
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(marginX, y, contentW, 44, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text('INVESTEE / COMPANY', marginX + 6, y + 8);
  doc.setFontSize(15);
  doc.setTextColor(...INK);
  doc.text(companyName, marginX + 6, y + 15.5, { maxWidth: contentW - 12 });

  const metaCols = [
    ['SECTOR', sectorDisplay],
    ['ASSESSMENT DATE', assessDate],
    ['PRIMARY GEOGRAPHY', valOrNA(tool1?.geography || tool2.geos[0]?.name)],
    ['LINKED TOOL 1 RECORD ID', linkedId],
  ];
  doc.setFontSize(7);
  metaCols.forEach(([lbl, val], i) => {
    const colX = marginX + 6 + (i % 2) * ((contentW - 12) / 2);
    const rowY = y + 23.5 + Math.floor(i / 2) * 10;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...MUTED);
    doc.text(lbl, colX, rowY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...INK);
    doc.text(val, colX, rowY + 4.3, { maxWidth: (contentW - 20) / 2 });
    doc.setFontSize(7);
  });

  // Executive Summary Boxes (Tool 1 & Tool 2 side by side)
  y = 132;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text('Executive Summary', marginX, y);
  y += 5;

  const boxW = (contentW - 6) / 2;
  // Tool 1 Summary Box
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...TEAL);
  doc.setLineWidth(0.5);
  doc.roundedRect(marginX, y, boxW, 56, 2, 2, 'FD');
  doc.setFillColor(...TEAL);
  doc.rect(marginX, y, boxW, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('PART 1 — TOOL 1: CLIMATE SCREENING', marginX + 4, y + 5.5);

  const t1Rows = [
    ['Classification', t1ClassLabel],
    ['Flag', tool1?.currentFlag ? tool1.currentFlag.toUpperCase() : 'Not set'],
    ['Gate 2 Materiality (B)', matLabel(tool1?.matB)],
    ['Gate 3 Materiality (C)', matLabel(tool1?.matC)],
    ['Unknown Items (?)', tool1 ? String(t1GapsCount) : 'Not available'],
  ];
  let by = y + 14;
  t1Rows.forEach(([k, v]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(k, marginX + 4, by);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    doc.setTextColor(...INK);
    doc.text(v, marginX + 4, by + 3.8, { maxWidth: boxW - 8 });
    by += 8.2;
  });

  // Tool 2 Summary Box
  const box2X = marginX + boxW + 6;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...CRIMSON);
  doc.roundedRect(box2X, y, boxW, 56, 2, 2, 'FD');
  doc.setFillColor(...CRIMSON);
  doc.rect(box2X, y, boxW, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('PART 2 — TOOL 2: DEAL CATEGORIZATION', box2X + 4, y + 5.5);

  const t2Rows = [
    ['Climate Category', effectiveCat ? `Category ${TOOL2_CAT_LABEL[effectiveCat]}` : 'Not assigned'],
    ['Physical Risk Rating', physRating || 'Not assessed'],
    ['Transition Risk Rating', transRating || 'Not assessed'],
    ['Climate Opportunity', oppShortLabel(tool2.oppOv)],
    ['Flag / Info Gaps', `${t2Flag || '—'}  ·  ${t2Gaps.length} gap(s)`],
  ];
  by = y + 14;
  t2Rows.forEach(([k, v]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(k, box2X + 4, by);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    doc.setTextColor(...INK);
    doc.text(v, box2X + 4, by + 3.8, { maxWidth: boxW - 8 });
    by += 8.2;
  });

  // Contents Block
  y = 204;
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.line(marginX, y, pageW - marginX, y);
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...INK);
  doc.text('Report Contents', marginX, y);
  y += 6;
  const tocItems = [
    'Part 1 — Tool 1: Climate Screening',
    '   1.1  Deal Information & Geography',
    '   1.2  Gate 1 — Exclusion Check (A1–A3)',
    '   1.3  Gate 2 — Climate-Positive Screen (B1–B6)',
    '   1.4  Gate 3 — Physical & Transition Risk (C1.1–C1.5, C2.1–C2.5)',
    '   1.5  Gate 4 — Final Classification, Rationale & Metrics',
    '   1.6  Tool 1 Review & Sign-Off',
    'Part 2 — Tool 2: Deal Categorization & IRC Climate Assessment',
    '   2.1  Overview & Operating Geographies',
    '   2.2  Physical Climate Risk Assessment & Hazard Matrices',
    '   2.3  Transition Risk Assessment',
    '   2.4  Climate Opportunity Identification',
    '   2.5  Final Climate Category & Indicative ESDD Scope',
    '   2.6  Information Gaps Register',
    '   2.7  Suggested Management Discussion Questions',
    '   2.8  Tool 2 Sign-Off',
  ];
  doc.setFontSize(8.3);
  tocItems.forEach((line) => {
    const isPart = line.startsWith('Part ');
    doc.setFont('helvetica', isPart ? 'bold' : 'normal');
    doc.setTextColor(...(isPart ? NAVY : SLATE));
    doc.text(line, marginX + 2, y);
    y += isPart ? 5.2 : 4.2;
  });

  // Cover Footer
  doc.setDrawColor(...BORDER);
  doc.line(marginX, pageH - 22, pageW - marginX, pageH - 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text(`Generated on ${generatedOn}  ·  Confidential — For Internal Investment Committee / IRC Use`, marginX, pageH - 16);
  doc.text('Aavishkaar Capital', pageW - marginX, pageH - 16, { align: 'right' });

  // ═══════════════════════════════════════════════════════════
  // PART 1 — TOOL 1: CLIMATE SCREENING
  // ═══════════════════════════════════════════════════════════
  drawPartBanner('Part 1', 'Tool 1 — Climate Screening', TEAL);

  if (!tool1) {
    drawSectionHeading('Linked Tool 1 Record Status', AMBER);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text(
      'No linked Tool 1 saved screening record was found for this assessment. Tool 2 summary metadata transferred from Tool 1 is included in Part 2 below.',
      marginX,
      y + 2,
      { maxWidth: contentW }
    );
    y += 14;
  } else {
    // 1.1 Deal Information
    drawSectionHeading('1.1  Deal Information & Geography', TEAL);
    autoTable(doc, {
      ...tableBaseOpts,
      startY: y,
      body: [
        ['Company / Investee', valOrNA(tool1.company), 'Assessment Date', valOrNA(tool1.date)],
        ['Sector', valOrNA(tool1.sector), 'Sector Reference', valOrNA(tool1.sectorRef)],
        [
          'Primary Geography',
          `${valOrNA(tool1.geography)}\nCoords: ${formatCoords(tool1.primaryGeoMeta?.lat, tool1.primaryGeoMeta?.lng)}`,
          'Specific Plant / Site Location',
          `${valOrNA(tool1.siteLocation)}\nCoords: ${formatCoords(tool1.siteGeoMeta?.lat, tool1.siteGeoMeta?.lng)}`,
        ],
        ['EU Market Exposure', valOrNA(tool1.eu), 'Completed By', valOrNA(tool1.completedby)],
        [{ content: 'Business Model Summary', styles: { fontStyle: 'bold' } }, { content: valOrNA(tool1.bizmodel), colSpan: 3 }],
      ],
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: HEADER_BG, cellWidth: 34 },
        1: { cellWidth: 57 },
        2: { fontStyle: 'bold', fillColor: HEADER_BG, cellWidth: 34 },
        3: { cellWidth: 57 },
      },
    });
    y = getLastTableY(doc, y) + 6;

    // Helper for Tool 1 question tables
    const renderT1Questions = (
      heading: string,
      qs: typeof QUESTIONS_A,
      accent: [number, number, number]
    ) => {
      drawSectionHeading(heading, accent);
      autoTable(doc, {
        ...tableBaseOpts,
        startY: y,
        head: [['Ref', 'Screening Question', 'Answer', 'Evidence / Notes']],
        body: qs.map((q) => [
          q.label,
          q.text,
          ansLabel(tool1.answers?.[q.id]),
          valOrNA(tool1.notes?.[q.id]),
        ]),
        columnStyles: {
          0: { cellWidth: 16, fontStyle: 'bold' },
          1: { cellWidth: 88 },
          2: { cellWidth: 24, fontStyle: 'bold' },
          3: { cellWidth: 54 },
        },
      });
      y = getLastTableY(doc, y) + 6;
    };

    // 1.2 Gate 1
    renderT1Questions('1.2  Gate 1 — Exclusion Check (A1–A3)', QUESTIONS_A, CRIMSON);

    // 1.3 Gate 2
    renderT1Questions('1.3  Gate 2 — Climate-Positive Screen (B1–B6)', QUESTIONS_B, GREEN);
    autoTable(doc, {
      ...tableBaseOpts,
      startY: y - 3,
      body: [['Gate 2 Materiality Assessment (B)', matLabel(tool1.matB)]],
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: HEADER_BG, cellWidth: 68 },
        1: { cellWidth: contentW - 68 },
      },
    });
    y = getLastTableY(doc, y) + 6;

    // 1.4 Gate 3
    renderT1Questions('1.4  Gate 3 — Physical Climate Risk (C1.1–C1.5)', QUESTIONS_C1, NAVY);
    const hzFlags = [
      ['Flooding', tool1.hazards?.hFlood ? 'Selected' : 'Not selected'],
      ['Drought / water stress', tool1.hazards?.hDrought ? 'Selected' : 'Not selected'],
      ['Extreme heat', tool1.hazards?.hHeat ? 'Selected' : 'Not selected'],
      ['Cyclone', tool1.hazards?.hCyclone ? 'Selected' : 'Not selected'],
      ['Sea-level rise / salinity', tool1.hazards?.hSLR ? 'Selected' : 'Not selected'],
      ['Source', valOrNA(tool1.hazards?.retrievedSource)],
    ];
    autoTable(doc, {
      ...tableBaseOpts,
      startY: y - 3,
      head: [['C1.1 Hazard Checklist Item', 'Status']],
      body: hzFlags,
      columnStyles: {
        0: { cellWidth: 68, fontStyle: 'bold' },
        1: { cellWidth: contentW - 68 },
      },
    });
    y = getLastTableY(doc, y) + 6;

    renderT1Questions('1.4b  Gate 3 — Transition Risk (C2.1–C2.5)', QUESTIONS_C2, NAVY);
    autoTable(doc, {
      ...tableBaseOpts,
      startY: y - 3,
      body: [['Gate 3 Materiality Assessment (C)', matLabel(tool1.matC)]],
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: HEADER_BG, cellWidth: 68 },
        1: { cellWidth: contentW - 68 },
      },
    });
    y = getLastTableY(doc, y) + 6;

    // 1.5 Gate 4 Decision, Rationale & Metrics
    drawSectionHeading('1.5  Gate 4 — Final Classification, Rationale & Metrics', TEAL);
    const metricsList = getNormalizedMetrics(tool1)
      .map((m) => formatMetricLine(m))
      .filter(Boolean);
    autoTable(doc, {
      ...tableBaseOpts,
      startY: y,
      body: [
        [
          'Final Classification',
          `${t1ClassLabel}${tool1.manualClass ? ' (Manual override)' : ''}`,
          'Flag Status',
          tool1.currentFlag ? tool1.currentFlag.toUpperCase() : 'Not set',
        ],
        [
          'Classification Rationale',
          { content: valOrNA(tool1.rationale), colSpan: 3 },
        ],
        [
          'Proposed Climate Metrics (D.3)',
          {
            content: metricsList.length > 0 ? metricsList.join('\n') : 'No metrics entered',
            colSpan: 3,
          },
        ],
        [
          'Metric Methodology Basis',
          { content: valOrNA(tool1.metricbasis), colSpan: 3 },
        ],
      ],
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: HEADER_BG, cellWidth: 44 },
        1: { cellWidth: 58 },
        2: { fontStyle: 'bold', fillColor: HEADER_BG, cellWidth: 30 },
        3: { cellWidth: 50 },
      },
    });
    y = getLastTableY(doc, y) + 6;

    // 1.6 Tool 1 Sign-Off
    drawSectionHeading('1.6  Tool 1 Review & Sign-Off', TEAL);
    autoTable(doc, {
      ...tableBaseOpts,
      startY: y,
      head: [['Responsibility', 'Name', 'Date']],
      body: [
        ['Prepared by — Investment Team', valOrNA(tool1.prepName || tool1.completedby), valOrNA(tool1.prepDate || tool1.date)],
        ['Reviewed by — Head, Impact & ESG', valOrNA(tool1.revName), valOrNA(tool1.revDate)],
        ['Classification Confirmed?', valOrNA(tool1.confirmed), '—'],
      ],
      columnStyles: {
        0: { cellWidth: 74, fontStyle: 'bold' },
        1: { cellWidth: 74 },
        2: { cellWidth: 34 },
      },
    });
    y = getLastTableY(doc, y) + 4;
  }

  // ═══════════════════════════════════════════════════════════
  // PART 2 — TOOL 2: DEAL CATEGORIZATION & IRC ASSESSMENT
  // ═══════════════════════════════════════════════════════════
  drawPartBanner('Part 2', 'Tool 2 — Deal Categorization & IRC Assessment', CRIMSON);

  // 2.1 Overview & Operating Geographies
  drawSectionHeading('2.1  Deal Overview & Operating Geographies', NAVY);
  autoTable(doc, {
    ...tableBaseOpts,
    startY: y,
    body: [
      ['Company / Investee', valOrNA(tool2.company), 'Assessment Date', valOrNA(tool2.date)],
      [
        'Tool 2 Sector',
        sectorDisplay,
        'Tool 1 Classification Link',
        tool2.t1Class ? TOOL2_T1_LABEL[tool2.t1Class] : 'Not set',
      ],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: HEADER_BG, cellWidth: 36 },
      1: { cellWidth: 55 },
      2: { fontStyle: 'bold', fillColor: HEADER_BG, cellWidth: 42 },
      3: { cellWidth: 49 },
    },
  });
  y = getLastTableY(doc, y) + 4;

  autoTable(doc, {
    ...tableBaseOpts,
    startY: y,
    head: [['#', 'Primary Geography', 'Specific Plant / Site Location', 'Coordinates', 'Share', 'Controls']],
    body:
      tool2.geos.length > 0
        ? tool2.geos.map((g, idx) => {
            const lat = g.siteGeoMeta?.lat ?? g.geoMeta?.lat ?? g.lat;
            const lng = g.siteGeoMeta?.lng ?? g.geoMeta?.lng ?? g.lng;
            return [
              String(idx + 1),
              valOrNA(g.name),
              valOrNA(g.siteLocation),
              formatCoords(lat, lng),
              g.share !== '' ? `${g.share}% (${g.basis})` : 'Not entered',
              CTRL_LABEL[g.ctrl] || 'Not assessed',
            ];
          })
        : [['—', 'No operating geographies recorded', '—', '—', '—', '—']],
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 44 },
      2: { cellWidth: 44 },
      3: { cellWidth: 30 },
      4: { cellWidth: 28 },
      5: { cellWidth: 28 },
    },
  });
  y = getLastTableY(doc, y) + 6;

  // 2.2 Physical Risk Assessment
  drawSectionHeading('2.2  Physical Climate Risk Assessment', TEAL);
  const physNote = (tool2.ircPhysNote || tool2.physRat || '').trim();
  autoTable(doc, {
    ...tableBaseOpts,
    startY: y,
    body: [
      [
        'Physical Risk Rating',
        `${physRating || 'Not assessed'}${
          tool2.physOv && pa.rating && tool2.physOv !== pa.rating
            ? ` (Manual override from ${pa.rating})`
            : pa.rating
            ? ' (Suggested rating)'
            : ''
        }`,
      ],
      ['Rationale & Key Hazards', physNote || 'Not entered'],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: HEADER_BG, cellWidth: 46 },
      1: { cellWidth: contentW - 46 },
    },
  });
  y = getLastTableY(doc, y) + 4;

  // Location-by-location Hazard Matrices
  tool2.geos.forEach((g, gi) => {
    const gRatings = tool2.geoRatings[g.id] || emptyHazardRatings();
    drawSectionHeading(
      `Location ${gi + 1} Hazard Matrix — ${geoDisplayName(g, tool2.geos)}`,
      TEAL
    );
    autoTable(doc, {
      ...tableBaseOpts,
      startY: y,
      head: [['Hazard', 'Rating', 'Characteristic', 'Source', 'Notes / Limitations']],
      body: TOOL2_HAZARDS.map((hz) => {
        const r = gRatings[hz.key];
        const ac = tool2.geoAC[`${g.id}-${hz.key}`] || '';
        const src = tool2.geoSrc[`${g.id}-${hz.key}`];
        return [
          hz.label,
          r === 'NA' ? 'N/A' : r === 'UNK' ? 'Unknown (?)' : r || 'Not assessed',
          ac ? AC_LABEL[ac] || ac : '—',
          src?.src || 'Not recorded',
          src?.note || '—',
        ];
      }),
      columnStyles: {
        0: { cellWidth: 34, fontStyle: 'bold' },
        1: { cellWidth: 24, fontStyle: 'bold' },
        2: { cellWidth: 24 },
        3: { cellWidth: 32 },
        4: { cellWidth: 68 },
      },
    });
    y = getLastTableY(doc, y) + 4;
  });

  // Reference snapshots (ThinkHazard! + WRI Aqueduct 4.0)
  if (tool2.transferredThinkHazard?.categories.length) {
    drawSectionHeading(
      `ThinkHazard! Reference (${tool2.transferredThinkHazard.matchedDistrict || 'Matched'} · ${tool2.transferredThinkHazard.geographicResolution})`,
      SLATE
    );
    autoTable(doc, {
      ...tableBaseOpts,
      startY: y,
      head: [['Hazard Category', 'Rating', 'Source']],
      body: tool2.transferredThinkHazard.categories.map((c) => [
        c.label,
        formatThinkHazardFullRating(c.rating),
        c.source || 'ThinkHazard! (GFDRR)',
      ]),
      columnStyles: {
        0: { cellWidth: 72, fontStyle: 'bold' },
        1: { cellWidth: 36, fontStyle: 'bold' },
        2: { cellWidth: 74 },
      },
    });
    y = getLastTableY(doc, y) + 4;
  }

  if (tool2.transferredAqueduct?.indicators.length) {
    drawSectionHeading(
      `WRI Aqueduct 4.0 Basin Reference (Basin ID ${tool2.transferredAqueduct.aqid ?? '—'} · HydroBASINS Level 6)`,
      SLATE
    );
    autoTable(doc, {
      ...tableBaseOpts,
      startY: y,
      head: [['Water-Risk Indicator', 'Category / Rating', 'Score']],
      body: tool2.transferredAqueduct.indicators.map((ind) => {
        const hasVal = ind.labelText && !ind.labelText.toLowerCase().includes('no data');
        return [
          ind.label,
          hasVal ? ind.labelText! : 'Not available',
          ind.score != null ? ind.score.toFixed(2) : '—',
        ];
      }),
      columnStyles: {
        0: { cellWidth: 76, fontStyle: 'bold' },
        1: { cellWidth: 76 },
        2: { cellWidth: 30 },
      },
    });
    y = getLastTableY(doc, y) + 4;
  }

  // Sector Physical + J1-J3 Screening Questions
  const t2PhysQs = sector ? sector.phys : [];
  if (t2PhysQs.length > 0 || TOOL2_JQ.length > 0) {
    drawSectionHeading('Physical Risk & Workforce / Gender Screening Questions', TEAL);
    autoTable(doc, {
      ...tableBaseOpts,
      startY: y,
      head: [['Ref', 'Screening Prompt', 'Weight', 'Answer', 'Evidence / Note']],
      body: [...t2PhysQs, ...TOOL2_JQ].map((it) => [
        it.ref,
        qText(it),
        TOOL2_WTFULL[it.wt],
        t2AnsLabel(tool2.answers[it.ref]),
        valOrNA(tool2.notes[it.ref]),
      ]),
      columnStyles: {
        0: { cellWidth: 16, fontStyle: 'bold' },
        1: { cellWidth: 80 },
        2: { cellWidth: 18 },
        3: { cellWidth: 22, fontStyle: 'bold' },
        4: { cellWidth: 46 },
      },
    });
    y = getLastTableY(doc, y) + 6;
  }

  // 2.3 Transition Risk Assessment
  drawSectionHeading('2.3  Transition Risk Assessment', NAVY);
  const transNote = (tool2.ircTransNote || tool2.transRat || '').trim();
  autoTable(doc, {
    ...tableBaseOpts,
    startY: y,
    body: [
      [
        'Transition Risk Rating',
        `${transRating || 'Not assessed'}${
          tool2.transOv && ta.rating && tool2.transOv !== ta.rating
            ? ` (Manual override from ${ta.rating})`
            : ta.rating
            ? ' (Suggested rating)'
            : ''
        }`,
      ],
      ['Key Regulatory / Market / Technology Driver', transNote || 'Not entered'],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: HEADER_BG, cellWidth: 46 },
      1: { cellWidth: contentW - 46 },
    },
  });
  y = getLastTableY(doc, y) + 4;

  const t2TransQs = sector ? sector.trans : [];
  if (t2TransQs.length > 0) {
    autoTable(doc, {
      ...tableBaseOpts,
      startY: y,
      head: [['Ref', 'Screening Prompt', 'Weight', 'Answer', 'Evidence / Note']],
      body: t2TransQs.map((it) => [
        it.ref,
        qText(it),
        TOOL2_WTFULL[it.wt],
        t2AnsLabel(tool2.answers[it.ref]),
        valOrNA(tool2.notes[it.ref]),
      ]),
      columnStyles: {
        0: { cellWidth: 16, fontStyle: 'bold' },
        1: { cellWidth: 80 },
        2: { cellWidth: 18 },
        3: { cellWidth: 22, fontStyle: 'bold' },
        4: { cellWidth: 46 },
      },
    });
    y = getLastTableY(doc, y) + 6;
  }

  // 2.4 Climate Opportunity
  drawSectionHeading('2.4  Climate Opportunity Identification', GREEN);
  const oppNote = (tool2.ircOppNote || tool2.oppSum || '').trim();
  autoTable(doc, {
    ...tableBaseOpts,
    startY: y,
    body: [
      ['Overall Opportunity', oppShortLabel(tool2.oppOv)],
      ['Proposed Metric (CP)', valOrNA(tool2.cpMetric)],
      ['Methodology Basis', valOrNA(tool2.cpBasis)],
      ['Opportunity Summary', oppNote || 'Not entered'],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: HEADER_BG, cellWidth: 46 },
      1: { cellWidth: contentW - 46 },
    },
  });
  y = getLastTableY(doc, y) + 4;

  autoTable(doc, {
    ...tableBaseOpts,
    startY: y,
    head: [['Dimension', 'Response', 'Description / Notes']],
    body: TOOL2_OPP_DIMENSIONS.map((dim) => [
      dim.title,
      tool2.oppState[dim.key] === 'Y'
        ? 'Yes'
        : tool2.oppState[dim.key] === 'P'
        ? 'Possible'
        : tool2.oppState[dim.key] === 'N'
        ? 'No'
        : 'Not assessed',
      valOrNA(tool2.oppNotes[dim.key]),
    ]),
    columnStyles: {
      0: { cellWidth: 46, fontStyle: 'bold' },
      1: { cellWidth: 26, fontStyle: 'bold' },
      2: { cellWidth: 110 },
    },
  });
  y = getLastTableY(doc, y) + 4;

  if (sector && sector.opp.length > 0) {
    autoTable(doc, {
      ...tableBaseOpts,
      startY: y,
      head: [['Ref', 'Sector Opportunity Prompt', 'Response']],
      body: sector.opp.map((it) => [
        it.ref,
        it.q,
        tool2.qo[it.ref] === 'Y'
          ? 'Yes'
          : tool2.qo[it.ref] === 'P'
          ? 'Possible'
          : tool2.qo[it.ref] === 'N'
          ? 'No'
          : 'Not answered',
      ]),
      columnStyles: {
        0: { cellWidth: 18, fontStyle: 'bold' },
        1: { cellWidth: 136 },
        2: { cellWidth: 28, fontStyle: 'bold' },
      },
    });
    y = getLastTableY(doc, y) + 6;
  }

  // 2.5 Climate Category & ESDD Scope
  drawSectionHeading('2.5  Final Climate Category & Indicative ESDD Scope', CRIMSON);
  const catNote = (tool2.ircCatNote || tool2.catRat || '').trim();
  autoTable(doc, {
    ...tableBaseOpts,
    startY: y,
    body: [
      [
        'Climate Category',
        `${effectiveCat ? TOOL2_CAT_FULL_LABEL[effectiveCat] : 'Not assigned'}${
          tool2.catManual ? ' (Manually confirmed/overridden)' : ''
        }`,
      ],
      ['Overlay Rationale', catNote || 'Not entered'],
      [
        'Indicative ESDD Scope',
        esddInfo
          ? `${esddInfo.headline} ${esddInfo.body}${esddInfo.gapNote ? `\n${esddInfo.gapNote}` : ''}`
          : 'Complete Climate Category to populate indicative ESDD scope implications.',
      ],
      ['Additional ESDD Notes', valOrNA(tool2.esddNotes)],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: HEADER_BG, cellWidth: 46 },
      1: { cellWidth: contentW - 46 },
    },
  });
  y = getLastTableY(doc, y) + 6;

  // 2.6 Information Gaps
  drawSectionHeading(`2.6  Information Gaps Register (${t2Gaps.length})`, AMBER);
  autoTable(doc, {
    ...tableBaseOpts,
    startY: y,
    head: [['Ref', 'Area', 'Information Gap', 'Mat.', 'How It Will Be Closed']],
    body:
      t2Gaps.length > 0
        ? t2Gaps.map((g) => [
            g.ref,
            g.area,
            g.text,
            g.mat,
            valOrNA(tool2.gapNotes[g.key]),
          ])
        : [['—', '—', 'No information gaps recorded.', '—', '—']],
    columnStyles: {
      0: { cellWidth: 16, fontStyle: 'bold' },
      1: { cellWidth: 28 },
      2: { cellWidth: 74 },
      3: { cellWidth: 16, fontStyle: 'bold' },
      4: { cellWidth: 48 },
    },
  });
  y = getLastTableY(doc, y) + 6;

  // 2.7 Suggested Management Discussion Questions
  drawSectionHeading('2.7  Suggested Management Discussion Questions', TEAL);
  autoTable(doc, {
    ...tableBaseOpts,
    startY: y,
    head: [['#', 'Discussion Question']],
    body: bcqList.map((b, i) => [String(i + 1), b.text]),
    columnStyles: {
      0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: contentW - 10 },
    },
  });
  y = getLastTableY(doc, y) + 6;

  // 2.8 Tool 2 Sign-Off
  drawSectionHeading('2.8  Tool 2 Sign-Off', TEAL);
  autoTable(doc, {
    ...tableBaseOpts,
    startY: y,
    head: [['Responsibility', 'Name', 'Date']],
    body: [
      ['Prepared by — Investment Team', valOrNA(tool2.prepName), valOrNA(tool2.prepDate)],
      ['Reviewed by — Head, Impact & ESG', valOrNA(tool2.revName), valOrNA(tool2.revDate)],
    ],
    columnStyles: {
      0: { cellWidth: 74, fontStyle: 'bold' },
      1: { cellWidth: 74 },
      2: { cellWidth: 34 },
    },
  });

  // ═══════════════════════════════════════════════════════════
  // RUNNING HEADERS & PAGE NUMBERS (Page X of Y) ON CONTENT PAGES
  // ═══════════════════════════════════════════════════════════
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    // Running header
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.2);
    doc.line(marginX, 11.5, pageW - marginX, 11.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...SLATE);
    doc.text('Aavishkaar Capital  ·  Combined Climate Assessment Report', marginX, 9.5);
    doc.setFont('helvetica', 'normal');
    doc.text(companyName, pageW - marginX, 9.5, { align: 'right', maxWidth: 80 });

    // Running footer
    doc.line(marginX, pageH - 11.5, pageW - marginX, pageH - 11.5);
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED);
    doc.text(`Generated ${generatedOn}  ·  Tool 1 + Tool 2 Combined Report`, marginX, pageH - 7.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`Page ${p} of ${totalPages}`, pageW - marginX, pageH - 7.5, { align: 'right' });
  }

  const filename = `Aavishkaar_Climate_Report_${sanitizeFilename(companyName)}_${assessDate}.pdf`;
  return { doc, filename, pageCount: totalPages };
}

export function downloadCombinedClimatePdf(opts: CombinedPdfOptions): {
  filename: string;
  pageCount: number;
} {
  const { doc, filename, pageCount } = buildCombinedClimatePdf(opts);
  doc.save(filename);
  return { filename, pageCount };
}
