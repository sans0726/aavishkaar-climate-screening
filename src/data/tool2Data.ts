// Tool 2 — Deal Categorisation (Sector-Wise, Short Form, v7)
// Source of truth: Draft_Tool2_Deal_Categorisation (1).html
// 100% of original questions, wording, examples, thresholds, methodology, and reporting requirements preserved verbatim.

export type Tool2SectorKey = 'agri' | 'textiles' | 'auto' | 'climatetech' | 'fi' | 'general';
export type Tool2Weight = 'H' | 'M' | 'L';
export type Tool2HazardKey = 'flood' | 'drought' | 'heat' | 'cyclone' | 'slr';
export type Tool2AcType = 'a' | 'c' | 'b';
export type Tool2T1Class = 'CP' | 'CS' | 'CP+CS' | 'CN' | 'CE';
export type Tool2CatCode = 'A' | 'Bp' | 'B' | 'C';
export type Tool2OppDimKey = 'rev' | 'cost' | 'jt';

export interface Tool2NumericConfig {
  label: string;
  unit: string;
  key: keyof typeof TOOL2_THRESHOLDS;
  op: '>=' | '>';
}

export interface Tool2QuestionItem {
  ref: string;
  q: string;
  why: string;
  how?: string;
  geo?: string;
  wt: Tool2Weight;
  num?: Tool2NumericConfig;
}

export interface Tool2OppQuestionItem {
  ref: string;
  q: string;
  why: string;
  how?: string;
  wt: Tool2Weight;
}

export interface Tool2SectorDef {
  key: Tool2SectorKey;
  label: string;
  scope: string;
  why: string;
  phys: Tool2QuestionItem[];
  trans: Tool2QuestionItem[];
  opp: Tool2OppQuestionItem[];
}

export const TOOL2_THRESHOLDS = {
  minorSiteShare: 10,     // % of revenue/assets/sourcing below which a location is "minor": its hazard is reduced one level
  hRequires: 2,           // number of HIGH-materiality triggers needed for a HIGH rating…
  hEvidencedSingle: true, // …or a single HIGH trigger marked as evidenced
  jStepUpMin: 2,          // number of Yes answers in J1–J3 needed to step the physical rating up one level
  fiBookHazard: 30,       // FI-C1  % of book in High/Very High hazard districts
  fiBookSector: 35,       // FI-C2  % of book in climate-sensitive end-sectors
  fiTop5: 40,             // FI-C7  top-5 district share of book
  fiIce: 25,              // FI-D4  ICE share of asset-finance book
  aemIntensityGap: 0,     // AEM-D4 % above CCTS target / EU benchmark
  aemIce: 25,             // AEM-D6 % revenue from ICE-specific components
  texBuyerConc: 40,       // TEX-D4 % revenue from top 1–2 climate-committed buyers
  jWorkforce: 20,         // J1     % of workforce climate-exposed
} as const;

export const TOOL2_WTLABEL: Record<Tool2Weight, 'HIGH' | 'MED' | 'LOW'> = {
  H: 'HIGH',
  M: 'MED',
  L: 'LOW',
};

export const TOOL2_WTFULL: Record<Tool2Weight, 'High' | 'Medium' | 'Low'> = {
  H: 'High',
  M: 'Medium',
  L: 'Low',
};

export const TOOL2_CAT_LABEL: Record<Tool2CatCode, string> = {
  A: 'A (Climate-Excluded)',
  Bp: 'B+',
  B: 'B',
  C: 'C',
};

export const TOOL2_CAT_FULL_LABEL: Record<Tool2CatCode, string> = {
  A: 'Category A (Climate-Excluded) — Stop / escalate',
  Bp: 'Category B+ — Enhanced ESDD (full)',
  B: 'Category B — Enhanced ESDD (targeted)',
  C: 'Category C — Standard ESDD (light-touch)',
};

export const TOOL2_T1_LABEL: Record<Tool2T1Class, string> = {
  CP: '✦ Climate-Positive',
  CS: '⚠ Climate-Sensitive',
  'CP+CS': '✦ Climate-Positive + ⚠ Climate-Sensitive',
  CN: '◇ Climate-Neutral',
  CE: '⛔ Climate-Excluded',
};

export const TOOL2_HAZARDS: Array<{ key: Tool2HazardKey; label: string; desc: string }> = [
  { key: 'flood', label: 'Flooding', desc: 'River flooding, flash floods, coastal inundation' },
  { key: 'drought', label: 'Drought/Water stress', desc: 'Rainfall deficit, groundwater depletion' },
  { key: 'heat', label: 'Extreme heat', desc: 'Heat waves, rising mean temperatures, heat stress' },
  { key: 'cyclone', label: 'Cyclone/Storm', desc: 'Tropical cyclones, severe storms, high winds' },
  { key: 'slr', label: 'Sea-level rise', desc: 'Coastal inundation, salinity intrusion' },
];

export const TOOL2_AC_NOTES: Record<Tool2HazardKey, Record<Tool2AcType, string>> = {
  flood: {
    a: 'Acute: business continuity, asset damage, supply chain disruption.',
    c: 'Chronic: increasing flood frequency and severity over investment horizon.',
    b: 'Both acute event risk and chronic pattern change.',
  },
  drought: {
    a: 'Acute: drought episodes affecting crop yields or water availability.',
    c: 'Chronic: long-term water stress trajectory affecting input costs.',
    b: 'Both acute drought episodes and chronic water stress.',
  },
  heat: {
    a: 'Acute: extreme heat events reducing workforce productivity and OHS risk.',
    c: 'Chronic: rising temperatures affecting energy costs and worker conditions.',
    b: 'Both acute heat events and chronic temperature trend.',
  },
  cyclone: {
    a: 'Acute: cyclone events causing asset damage and business interruption.',
    c: 'Chronic: increasing cyclone intensity over the investment horizon.',
    b: 'Both acute event risk and evolving intensity patterns.',
  },
  slr: {
    a: 'Acute: coastal flooding events amplified by sea-level rise.',
    c: 'Chronic: long-term sea-level rise affecting coastal assets and salinity intrusion.',
    b: 'Both acute coastal flood risk and chronic salinity/asset exposure.',
  },
};

export const TOOL2_JQ: Tool2QuestionItem[] = [
  {
    ref: 'J1',
    q: 'Are {thr}% or more of employees or contracted workers in climate-exposed locations or outdoor heat-exposed roles?',
    why: 'Garment manufacturing, agriculture, construction, outdoor processing.',
    how: 'Ask for headcount by site and by role type (indoor / outdoor / heat-exposed floor). Enter the exposed share — the tool sets Yes/No against the threshold.',
    wt: 'M',
    num: {
      label: 'Share of workforce climate-exposed',
      unit: '%',
      key: 'jWorkforce',
      op: '>=',
    },
  },
  {
    ref: 'J2',
    q: 'Does the supply chain depend on smallholder farmers or informal suppliers in climate-stressed geographies?',
    why: 'e.g. smallholder sourcing from flood-prone or drought-prone districts.',
    wt: 'M',
  },
  {
    ref: 'J3',
    q: 'Are women or informal workers disproportionately represented in the most climate-exposed roles or geographies?',
    why: 'Garment manufacturing, smallholder agriculture, informal processing — women are often over-represented in high-exposure roles.',
    wt: 'M',
  },
];

export const TOOL2_OPP_DIMENSIONS: Array<{
  key: Tool2OppDimKey;
  title: string;
  headerTone: 'r' | 'c' | 'j';
  question: string;
  examples: string;
  placeholder: string;
}> = [
  {
    key: 'rev',
    title: 'Dimension 1 — Revenue / Market Opportunity',
    headerTone: 'r',
    question:
      'Does the investee generate, or have a clear pathway to generate, revenue from climate-positive products, services, or market segments?',
    examples:
      'Portfolio examples: Jumps Tronics (HVAC valves for EV tractors); businesses in green hydrogen, battery management, recycling (equity pipeline); cold-chain carbon reduction (INI Farms)',
    placeholder: 'Revenue stream, market segment, or climate-positive business model dimension…',
  },
  {
    key: 'cost',
    title: 'Dimension 2 — Cost and Efficiency Opportunity',
    headerTone: 'c',
    question:
      'Does the investee have a credible pathway to reduce operating costs through renewable energy, energy efficiency, or resource optimisation over the investment horizon?',
    examples:
      'Portfolio examples: Privamnuts (solar 40%→80% — direct cost reduction); Balaji EPZ (9.2% solar increase — grid cost offset); INI Farms (sea-route pomegranate export — air freight cost and carbon reduction)',
    placeholder: 'Renewable energy pathway, efficiency initiative, or resource optimisation…',
  },
  {
    key: 'jt',
    title: 'Dimension 3 — Just Transition Opportunity',
    headerTone: 'j',
    question:
      'Does the investment create or protect livelihoods for workers, smallholder farmers, women, or underserved communities in a way that supports the low-carbon transition?',
    examples:
      'Portfolio examples: Hela (68% female workforce in sustainable manufacturing); Privamnuts (10,000 smallholder macadamia farmers — climate-resilient livelihood); AgroStar/INI Farms (13,381 smallholder farmers with climate-smart agronomy advisory)',
    placeholder: 'Workforce dimension, smallholder exposure, gender inclusion in climate action…',
  },
];

export const TOOL2_SECTORS: Record<Tool2SectorKey, Tool2SectorDef> = {
  agri: {
    key: 'agri',
    label: 'Agriculture, Agri-processing & Food',
    scope:
      "Primary aggregation, FPOs, grain/pulse/oilseed processing, dairy, poultry, aquaculture, fruit & vegetable processing, packaged foods. India clusters and the African book (Nigeria, Cote d'Ivoire, Kenya, Tanzania, Madagascar, Uganda).",
    why: 'The largest single sector block. The only sector where physical climate risk sits in the revenue line rather than the asset base, and one of the most exposed to deforestation-linked import requirements (e.g. EUDR) from late 2026.',
    phys: [
      {
        ref: 'AGR-C1',
        q: 'Are processing/storage assets or the sourcing catchment in a High/Very High flood zone?',
        why: 'Flooding in the catchment destroys the season even when the plant stays dry.',
        how: 'Look up each processing site and the main sourcing districts on ThinkHazard! (thinkhazard.org). Answer Yes if any is rated High or Very High for river/urban flood.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AGR-C2',
        q: 'Is the primary sourcing geography rainfed, or dependent on a stressed aquifer?',
        why: 'A deficient season cuts volume and raises input cost at the same time.',
        how: "Ask management what share of sourced volume is irrigated vs rainfed, and check the sourcing district's groundwater category (CGWB, or local equivalent for the African book). Yes if rainfed share is material or the aquifer is over-exploited/stressed.",
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AGR-C4',
        q: 'Are the crops sourced heat-sensitive at a critical growth stage?',
        why: 'Terminal heat, yield decline or mortality changes procurement volume assumptions.',
        how: 'Identify the 2-3 largest sourced crops/species and check whether heat at flowering, fruiting or growth stage is a known agronomic risk for them (e.g. wheat terminal heat, poultry mortality, shrimp disease load). A documented case in the last 3-5 years is sufficient evidence for Yes.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AGR-C5',
        q: 'Are coastal sourcing, aquaculture or port-linked assets cyclone-exposed?',
        why: 'Acute total-loss risk, notably in Madagascar and the Indian east coast.',
        geo: 'All',
        wt: 'H',
        how: 'Map sourcing/processing/export locations against ThinkHazard! cyclone exposure. Yes if any material site or catchment is rated High or Very High.',
      },
      {
        ref: 'AGR-C7',
        q: 'Is the sourcing base geographically concentrated in a single agro-climatic zone?',
        why: 'Concentration is the one variable the company can actually manage.',
        how: 'Ask for the sourcing volume split by district/region. Yes if more than roughly 60-70% of volume comes from one agro-climatic zone with no active diversification plan.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AGR-C9',
        q: 'Is the site dependent on diesel generation because grid supply is unreliable, and has that dependence been costed at current fuel prices?',
        why: 'A major Scope 1 source, a large opex line and the clearest solar-plus-storage opportunity where it applies.',
        how: 'Ask for average diesel generator run-hours per month and the current diesel cost per litre. Yes if diesel covers a material share of power needs (a rough rule of thumb: more than 10-15% of running hours).',
        geo: 'Africa',
        wt: 'H',
      },
      {
        ref: 'AGR-C11',
        q: 'Are smallholder or informal suppliers, or women in the supply base, disproportionately exposed to the identified hazards?',
        why: "Required by the Manual's vulnerable-groups provision; smallholder default cascades directly into procurement.",
        how: 'Ask what share of sourcing volume comes from smallholders/informal suppliers and whether women make up a significant share of that base. Yes if either group is material and also exposed to the hazards flagged above.',
        geo: 'All',
        wt: 'M',
      },
    ],
    trans: [
      {
        ref: 'AGR-D1',
        q: 'Does the company export, directly or indirectly, any commodity subject to import-market deforestation, traceability or legality requirements?',
        why: "e.g. the EU's EUDR from late 2026, which demands plot-level geolocation evidence.",
        how: "Check the actual EU EUDR annex (or destination-market equivalent) against the company's product list — do not assume; several common agri exports (e.g. cashew, most spices) are not in scope. Yes only if a sourced/exported commodity is actually listed.",
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AGR-D2',
        q: 'Is the company unable to provide plot-level geolocation for its sourcing base?',
        why: 'The practical EUDR test; aggregators buying through mandis usually cannot do this.',
        how: 'Ask to see a sample geolocation record for 5-10 supplying plots. Yes (a gap) if the company cannot produce polygon/point data for its sourcing base today. Answer No if it can, or if no EUDR-scope commodity is exported (AGR-D1 = No).',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AGR-D3',
        q: 'Are there buyer or certification requirements on carbon footprint per unit of product?',
        why: 'Growing fastest in dairy, aquaculture and coffee.',
        how: "Ask for the actual buyer specification document, not a verbal statement that buyers 'care about sustainability'. Yes only if a written per-unit carbon requirement exists.",
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'AGR-D4',
        q: 'Is the company a CCTS obligated entity, or buying material inputs from one (e.g. fertiliser, packaging)?',
        why: 'Fertiliser and petrochemical-linked packaging inputs already carry a carbon cost that transmits to the farm gate.',
        how: "Check whether the company itself is on India's CCTS obligated-sector list, and separately ask what share of input cost is fertiliser/agrochemical/plastic packaging. Yes if either applies.",
        geo: 'India',
        wt: 'M',
      },
      {
        ref: 'AGR-D6',
        q: 'Is the business exposed to fuel subsidy removal, devaluation or export levy change?',
        why: 'Moves faster and bites harder than climate regulation in the African book.',
        how: 'Ask finance/management whether a recent (last 12-24 months) subsidy, currency or levy change has already moved the cost base, and whether further changes are anticipated. Yes if the company flags this as a live risk.',
        geo: 'Africa',
        wt: 'H',
      },
      {
        ref: 'AGR-D7',
        q: 'Is the company exposed to fertiliser/agrochemical cost volatility from carbon pricing?',
        why: 'Fertilisers are in CBAM scope; input cost transmits to the farm gate.',
        how: 'Ask what share of cost of goods is fertiliser/agrochemical, and whether the supplier has flagged any carbon-related price pass-through. Yes if the share is material (a reasonable threshold is above 10% of input cost).',
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'AGR-D10',
        q: 'Any climate- or sustainability-related buyer rejection or audit failure in 24 months?',
        why: 'Direct evidence beats a policy review.',
        how: 'Ask for correspondence (rejection letter, audit report, non-conformance notice) rather than a verbal summary. Yes only if there is a documented instance in the last 24 months.',
        geo: 'All',
        wt: 'H',
      },
    ],
    opp: [
      {
        ref: 'AGR-E1',
        q: 'Is there a costed opportunity to extend cold chain or cut post-harvest loss?',
        why: 'The highest-value opportunity — margin and emissions improve together.',
        how: 'Ask if a cold-chain/storage feasibility estimate exists (capex, payback, loss-reduction %). Mark Yes if a costed proposal exists, Possible if the opportunity is evident but uncosted.',
        wt: 'H',
      },
      {
        ref: 'AGR-E3',
        q: 'Is there a costed solar-plus-storage opportunity to displace diesel generation?',
        why: 'Usually the single largest cost and emissions lever where diesel runs the plant.',
        how: 'Ask for actual generator run-hours (not nameplate capacity) and whether a solar/storage quote or feasibility study exists. Mark Yes if costed, Possible if diesel dependence is confirmed but no study exists yet.',
        wt: 'H',
      },
      {
        ref: 'AGR-E4',
        q: 'Is there a market for certified climate-resilient or deforestation-verified produce?',
        why: 'EUDR readiness is becoming a commercial differentiator, not just a cost.',
        how: 'Ask whether any buyer has indicated a price premium or preferential offtake for certified/traceable produce, and whether the company has evidence (an enquiry, LOI or existing premium contract).',
        wt: 'H',
      },
      {
        ref: 'AGR-E5',
        q: 'Could traceability infrastructure built for EUDR compliance also serve buyer carbon and quality requirements?',
        why: 'One system, several compliance demands — a strong case for financing the build rather than treating it as sunk cost.',
        how: 'Ask whether any traceability/geolocation system is planned or in progress, and whether it could double up for carbon or quality reporting. Mark Possible if plausible but not yet scoped.',
        wt: 'M',
      },
    ],
  },
  textiles: {
    key: 'textiles',
    label: 'Textiles, Apparel & Footwear',
    scope:
      'Spinning, weaving, knitting, wet processing, garmenting, made-ups, footwear and leather goods. India clusters (Tiruppur, Coimbatore, Surat, Ludhiana, Panipat) and Kenya EPZs, Ethiopia, Madagascar.',
    why: 'A KfW priority sector and a core sourcing block. Wet processing is water- and energy-intensive, buyers are the most advanced on supplier climate demands, and textiles became a mandatory carbon-pricing obligated sector in India in January 2026.',
    phys: [
      {
        ref: 'TEX-C1',
        q: 'Are wet-processing units, warehouses or stores in a High/Very High flood zone?',
        why: 'Hits fixed plant and finished-goods inventory at peak value.',
        how: 'Check each site on ThinkHazard!. Yes if any wet-processing unit, warehouse or store is rated High or Very High for flood.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'TEX-C2',
        q: 'Is the site in a CGWB over-exploited block, or dependent on tanker water?',
        why: 'Water is the binding constraint on capacity in an over-exploited block.',
        how: "Look up the site's block/taluk in the latest CGWB groundwater assessment. Ask management separately whether tanker water is used for any part of the year. Yes if either applies.",
        geo: 'India',
        wt: 'H',
      },
      {
        ref: 'TEX-C3',
        q: 'Is process water NOT secured by permit through the dry season, or has supply been curtailed in the last two dry seasons?',
        why: 'Kenyan EPZ supply is allocation-dependent and competes with municipal demand.',
        how: 'Ask to see the water permit/allocation and any curtailment record for the last two dry seasons. Yes (risk) if supply is not permit-secured for dry-season demand or has been curtailed. No if a valid permit/allocation covers dry-season demand and there has been no curtailment.',
        geo: 'Africa',
        wt: 'H',
      },
      {
        ref: 'TEX-C4',
        q: 'Do garmenting or pressing floors lack mechanical ventilation, evaporative cooling or a documented heat-stress protocol?',
        why: 'Heat-stressed floors show documented productivity loss and elevated absenteeism, and it is increasingly a buyer social-compliance audit item.',
        how: 'Ask whether the site has mechanical ventilation/cooling and a written heat-stress protocol. Yes if neither is in place on garmenting/pressing floors.',
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'TEX-C7',
        q: 'Is raw cotton sourced from a single climate-vulnerable region with no alternative?',
        why: 'A failed season moves input cost and availability together.',
        how: 'Ask for the sourcing-region split for the main natural fibre input. Yes if concentrated in one rainfall-sensitive growing region with no back-up source identified.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'TEX-C8',
        q: 'Is the site dependent on diesel generation during grid outages, and is it costed?',
        why: 'Changes both the Scope 1 profile and the cost base.',
        how: 'Ask for generator run-hours per month and diesel cost per litre. Yes if diesel covers a material share of power needs.',
        geo: 'Africa',
        wt: 'M',
      },
      {
        ref: 'TEX-C10',
        q: 'Is a material share of the workforce migrant labour housed in employer-provided accommodation exposed to heat or flood?',
        why: "Relevant to the Manual's vulnerable-groups requirement and a live buyer social-audit trigger.",
        how: 'Ask what share of the workforce is migrant/housed on-site, and check whether that housing sits in a flagged flood or heat-exposed area. Yes if the share is material and the housing is exposed.',
        geo: 'All',
        wt: 'M',
      },
    ],
    trans: [
      {
        ref: 'TEX-D1',
        q: 'Is the company subject to a mandatory domestic carbon-pricing or emissions-trading scheme, or above the designated threshold that would bring it into scope?',
        why: "India's CCTS covers textiles from January 2026; a missed target means buying certificates — a direct cash cost.",
        how: "Check the company's energy consumption against the CCTS designated-consumer threshold for textiles, or ask finance whether it has already been notified as an obligated entity. Yes if obligated or close to the threshold.",
        geo: 'India',
        wt: 'H',
      },
      {
        ref: 'TEX-D2',
        q: 'Has any buyer required supplier-level GHG data or a decarbonisation roadmap?',
        why: 'The buyer contract, not regulation, is the binding instrument here.',
        how: 'Ask for the actual buyer communication (email, scorecard, contract clause) rather than a general statement. Yes only if a written requirement exists.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'TEX-D3',
        q: 'Is the company enrolled in, or being pushed toward, a buyer-mandated sustainability data platform?',
        why: 'e.g. Higg FEM/FSLM, CDP Supply Chain, Worldly, SLCP or ZDHC; non-enrolment increasingly removes a supplier from the approved vendor list.',
        how: 'Ask which platform(s) the company is registered on and check the verification level (self-reported vs third-party verified), not just registration status.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'TEX-D4',
        q: 'Do one or two climate-committed buyers account for {thr}% or more of revenue?',
        why: "Turns a single buyer's climate policy into an existential revenue risk.",
        how: "Ask for revenue share by buyer and each buyer's contract tenor/notice period. Enter the combined share of the one or two largest buyers with published climate commitments — the tool sets Yes/No against the threshold.",
        geo: 'All',
        wt: 'H',
        num: {
          label: 'Revenue share of top 1–2 climate-committed buyers',
          unit: '%',
          key: 'texBuyerConc',
          op: '>=',
        },
      },
      {
        ref: 'TEX-D5',
        q: 'Does the company depend on grid electricity in a state with rising renewable purchase obligations, cross-subsidy surcharge or open-access restrictions?',
        why: 'Determines whether a solar or open-access decarbonisation route is economic at all.',
        how: 'Ask which state(s) the company draws grid power from and whether open-access/solar has been evaluated and found infeasible due to surcharge or restriction.',
        geo: 'India',
        wt: 'M',
      },
      {
        ref: 'TEX-D9',
        q: 'Is the company dependent on preferential market access (AGOA, EU EBA or GSP) whose renewal is uncertain?',
        why: 'Not a climate risk itself, but sits in the same buyer-relationship channel and can dominate the African apparel book.',
        how: 'Ask what share of export revenue relies on a preferential-access scheme and whether the company has a contingency if that access lapses or is renegotiated.',
        geo: 'Africa',
        wt: 'H',
      },
      {
        ref: 'TEX-D10',
        q: 'Has the company lost, or been warned of losing, any order on emissions grounds?',
        why: 'The single most predictive transition-risk question in this sector.',
        how: "Ask for a documented near-miss (email, scorecard downgrade, delisting warning) rather than management's impression. Yes only if there is a record.",
        geo: 'All',
        wt: 'H',
      },
    ],
    opp: [
      {
        ref: 'TEX-E1',
        q: 'Is there an identified, costed rooftop-solar or open-access opportunity?',
        why: 'Usually the highest-return climate action available to a textile SME.',
        how: 'Ask for a quote, feasibility study or payback estimate (MW, capex, payback). Mark Yes if costed, Possible if the site is suitable but unquoted.',
        wt: 'H',
      },
      {
        ref: 'TEX-E2',
        q: 'Is there a measurable energy- or water-efficiency gap against cluster benchmarks that a defined capex would close?',
        why: 'Converts a risk line into a value-creation line, and can justify a TA-funded audit.',
        how: 'Ask whether an energy/water audit has been done, and if so, what capex was identified. Mark Possible if no audit exists but the gap is evident from consumption figures.',
        wt: 'M',
      },
      {
        ref: 'TEX-E3',
        q: 'Could a verified low-carbon or recycled-content line open a price premium?',
        why: 'Revenue rather than cost — validate with real buyer demand.',
        how: 'Ask for evidence of buyer interest — an enquiry, indicative order or premium already being paid — not just management aspiration.',
        wt: 'M',
      },
      {
        ref: 'TEX-E4',
        q: 'Would supplier-level GHG accounting capability itself win or protect business?',
        why: 'For many investees the opportunity is measurement, not abatement.',
        how: "Ask whether the company has ever been unable to respond to a buyer's data request. Yes/Possible if this capability gap is currently limiting or risking business.",
        wt: 'H',
      },
    ],
  },
  auto: {
    key: 'auto',
    label: 'Auto Components, Engineering & Metals',
    scope:
      'Castings, forgings, machining, precision engineering, automotive electricals/EV components, secondary steel and aluminium. India clusters: Pune-Chakan, Chennai-Oragadam, Gurugram-Manesar, Rajkot, Ludhiana.',
    why: 'A KfW priority sector and the block carrying live, priced carbon cost. Border-carbon-adjustment and domestic carbon-pricing obligations for aluminium/cement are already active — transition risk here is quantifiable in rupees per tonne.',
    phys: [
      {
        ref: 'AEM-C1',
        q: 'Are plants, raw-material yards or finished stock in a High/Very High flood zone?',
        why: 'Machine tools are effectively total losses on immersion.',
        how: 'Check each site (and outdoor yards/stockpiles) on ThinkHazard!. Yes if rated High or Very High for flood.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AEM-C2',
        q: 'Is cooling, quenching or process water insecure — the plant is in a water-stressed district, or production has been curtailed for water reasons?',
        why: 'A binary failure mode — Chennai 2019 stopped auto plants outright.',
        how: "Check the plant's district groundwater/water-stress classification and ask whether production has ever been curtailed for water reasons. Yes (risk) if the district is stressed or curtailment has occurred. No if the district is not stressed and supply has never been curtailed.",
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AEM-C3',
        q: 'Do foundry/forging/rolling floors lack heat-stress controls, and does heat cut efficiency?',
        why: 'Occupational risk plus a measurable summer-quarter output penalty.',
        how: 'Ask whether heat-stress controls (ventilation, shift adjustment, hydration protocol) exist, and whether output data shows a summer-quarter dip. Yes if controls are absent.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AEM-C4',
        q: 'Cyclone or storm: is the plant or its export port exposed, and are stockyards, conveyors or pipe racks wind-rated?',
        why: 'Bulk handling infrastructure is wind-vulnerable and expensive to reinstate.',
        how: 'Check the plant/port on ThinkHazard! for cyclone exposure and ask whether outdoor handling infrastructure has a wind-rating certificate.',
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'AEM-C6',
        q: 'Does the company operate on JIT/JIS terms with OEM line-stoppage penalties?',
        why: 'Converts a modest physical hazard into a severe financial consequence.',
        how: 'Ask for the penalty clause in the OEM contract and quantify the daily/hourly cost of a line stoppage attributable to the company.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AEM-C7',
        q: 'Are critical tier-2 suppliers or a sole-source input in a high-hazard location?',
        why: "Concentration one tier down is invisible in the company's own risk register.",
        how: 'Ask for the tier-2 supplier list for critical/sole-source inputs and check their locations against ThinkHazard!. Yes if any critical tier-2 site is high-hazard with no alternate source.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AEM-C8',
        q: 'Is the operation dependent on diesel generation because grid supply is unreliable, and has that been costed at current fuel prices?',
        why: 'For an energy-intensive metals or engineering operation this dominates both the cost base and Scope 1.',
        how: 'Ask for generator run-hours per month and current diesel cost per litre. Yes if diesel covers a material share of power needs.',
        geo: 'Africa',
        wt: 'H',
      },
    ],
    trans: [
      {
        ref: 'AEM-D1',
        q: 'Does the company export products (iron, steel, aluminium, cement etc.) subject to a border carbon-adjustment mechanism in a destination market?',
        why: "e.g. the EU's CBAM, in its definitive phase since Jan 2026 with a real penalty per tonne.",
        how: "Check the company's export product list by CN/HS code against the CBAM scope list — do not assume from the product name alone; simple components can fall in scope by code.",
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AEM-D2',
        q: 'Is the company unable to produce verified installation-level embedded-emissions data to the EU CBAM methodology?',
        why: 'A supplier who cannot supply verified data is pushed onto punitive default values and can be priced out.',
        how: 'Ask to see a sample CBAM Communication Template output, or whether a verifier has been engaged. Yes (a gap) if no such capability exists yet. Answer No if the company has the capability, or if it has no CBAM-scope exports (AEM-D1 = No).',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AEM-D3',
        q: 'Is the company subject to a mandatory domestic carbon-pricing or emissions-trading scheme?',
        why: "India's CCTS has obligated aluminium and cement since October 2025.",
        how: "Check whether the company's product/sector is on the current CCTS obligated-sector list and, if so, its baseline year and target status.",
        geo: 'India',
        wt: 'H',
      },
      {
        ref: 'AEM-D4',
        q: "Is the company's emissions intensity above the applicable CCTS target or EU benchmark?",
        why: 'The gap, not the absolute number, determines both the CCTS liability and the CBAM cost.',
        how: "Ask for the company's per-tonne emissions intensity and compare against the published CCTS target or EU benchmark. Enter the gap as a percentage (e.g. +12 if 12% above the target). Any positive gap sets Yes.",
        geo: 'All',
        wt: 'H',
        num: {
          label: 'Emissions-intensity gap vs CCTS target / EU benchmark (+ above, − below)',
          unit: '%',
          key: 'aemIntensityGap',
          op: '>',
        },
      },
      {
        ref: 'AEM-D6',
        q: 'Does {thr}% or more of revenue come from ICE-specific components?',
        why: 'The narrow question for a debt investment: does the ICE revenue outlast the loan?',
        how: 'Ask for revenue split by ICE-specific vs EV-agnostic/EV components. Enter the ICE-specific share — the tool sets Yes/No against the threshold. Record the contract horizon for the ICE share in the evidence box and compare it with the loan tenor or hold period.',
        geo: 'All',
        wt: 'H',
        num: {
          label: 'Share of revenue from ICE-specific components',
          unit: '%',
          key: 'aemIce',
          op: '>=',
        },
      },
      {
        ref: 'AEM-D7',
        q: 'Does the company lack a committed EV or powertrain-agnostic product transition (no committed capex and no signed customer commitment)?',
        why: 'Distinguishes a company managing the transition from one hoping it slows.',
        how: 'Ask for the capex plan and any customer LOI/contract for EV or platform-agnostic products. Yes (risk) if there is only intent, or nothing. No if there is a committed capex plan or a signed customer commitment, or if the company has no ICE-specific revenue (see AEM-D6).',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'AEM-D11',
        q: 'Has the company lost EU volume, lost vendor approval, or received CBAM-related data requests from importers?',
        why: 'The most direct evidence available, and CBAM data requests are already circulating.',
        how: "Ask for correspondence evidencing a lost order, vendor delisting, or an importer's CBAM data request. Yes only if documented.",
        geo: 'All',
        wt: 'H',
      },
    ],
    opp: [
      {
        ref: 'AEM-E1',
        q: 'Is there a costed opportunity in waste heat recovery or furnace efficiency?',
        why: 'Reduces CCTS liability, CBAM cost and energy cost together.',
        how: 'Ask whether a waste-heat or furnace-efficiency study exists with a capex/payback estimate. Mark Possible if the opportunity is evident but uncosted.',
        wt: 'H',
      },
      {
        ref: 'AEM-E2',
        q: 'Is there scope to increase recycled input or reduce clinker factor?',
        why: 'The largest single lever on emissions intensity in this sector.',
        how: 'Ask for the current recycled-content/clinker-factor percentage and whether a target or roadmap to increase/reduce it exists.',
        wt: 'H',
      },
      {
        ref: 'AEM-E4',
        q: 'Could verified low-carbon credentials win share or a premium in green-building and export markets?',
        why: 'Emissions data capability is becoming a qualification criterion in OEM vendor scorecards, and green-steel/low-clinker premiums are emerging.',
        how: 'Ask whether any customer has indicated a premium or preference for verified low-carbon product, and whether the company could credibly supply the data.',
        wt: 'H',
      },
      {
        ref: 'AEM-E5',
        q: 'Is there a credible route to diversify into EV or renewable supply chains?',
        why: "The structural answer to the sector's central risk.",
        how: 'Assess credibility on tooling, metallurgy and existing customer access — not stated intent. Ask for a concrete plan or pilot order.',
        wt: 'H',
      },
    ],
  },
  climatetech: {
    key: 'climatetech',
    label: 'Renewables, EV, Recycling & Climate Tech',
    scope:
      'Solar/wind EPC and O&M, distributed solar, battery storage, EV manufacture and charging, green hydrogen, waste/recycling, climate-smart agri services.',
    why: "The Manual's climate-positive block and a principal growth area for equity capital. The discipline runs the opposite way to other sectors: the contribution is assumed, so the work is validating the metric and confirming risk was assessed at all.",
    phys: [
      {
        ref: 'CLT-C1',
        q: 'Are generation assets, recycling facilities or warehouses in a High/Very High flood zone?',
        why: 'Ground-mount solar and recycling yards are both commonly exposed.',
        how: 'Check each site on ThinkHazard!. Yes if rated High or Very High for flood.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'CLT-C3',
        q: 'Does high temperature reduce PV yield, battery life or equipment performance?',
        why: 'If the model used standard test conditions, the revenue line is optimistic.',
        how: 'Ask whether the generation/performance model derates for local ambient temperature, or uses standard test conditions (25°C). Yes (a flag) if it does not derate.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'CLT-C4',
        q: "Are assets NOT certified as wind-rated for the site's design wind speed, including cyclone frequency?",
        why: 'Solar structures and turbines have failed in Indian cyclones.',
        how: "Ask for the structural wind-rating certificate and compare against the site's cyclone-hazard classification on ThinkHazard!. Yes (risk) if there is no certificate or the rating is below the site's design class. No if certified at or above it.",
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'CLT-C6',
        q: 'Is the generation forecast based only on historic resource averages, without adjustment for climate projections?',
        why: 'Using a historic resource series is the core modelling error in this sector.',
        how: 'Ask what resource dataset (solar irradiance / wind speed / hydrology) underpins the generation forecast. Yes (risk) if only historic averages are used. No if the forecast has been stress-tested against climate projections.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'CLT-C7',
        q: 'Is the offtaker or counterparty itself climate-exposed in a way that threatens payment?',
        why: 'The transmission channel that actually reaches debt service.',
        how: 'Identify the offtaker (DISCOM, corporate, aggregator) and check whether its own operations or finances are exposed to a climate hazard or transition pressure that could affect payment.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'CLT-C2',
        q: 'Is water supply insecure where the technology depends on it (hydro generation, panel washing, electrolysis for green hydrogen)?',
        why: 'Water-dependent climate-tech processes are exposed to the same drought/stress risk as any other water user.',
        how: 'Ask what water source is used, whether it has a permit/allocation, and whether supply has ever been curtailed. Yes (risk) if there is no secure permit/allocation or supply has been curtailed. No if supply is permit-secured and has never been curtailed, or the technology does not depend on water.',
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'CLT-C8',
        q: 'Is the grid interconnection or evacuation infrastructure itself climate-exposed (flood, storm)?',
        why: 'A storm-damaged substation or transmission line halts revenue even if the generation asset itself is undamaged.',
        how: 'Check the interconnection substation/transmission route location on ThinkHazard! and ask whether an outage of this kind has occurred before.',
        geo: 'All',
        wt: 'M',
      },
    ],
    trans: [
      {
        ref: 'CLT-D1',
        q: 'Is the business model dependent on subsidy, tariff or policy support?',
        why: 'Policy reversal, not tightening, is the dominant risk in a climate-positive business.',
        how: 'Ask what share of revenue or margin depends on a specific subsidy, feed-in tariff, incentive or policy mechanism, and how the model performs if it is withdrawn.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'CLT-D2',
        q: 'Is there exposure to technology cost deflation that could strand assets or inventory?',
        why: 'Module, cell and battery prices fall fast.',
        how: "Ask how much finished-goods or component inventory is held, and how quickly the underlying technology's cost curve is falling — a proxy for stranding risk.",
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'CLT-D3',
        q: 'Is there dependence on imported components or critical minerals under trade constraint?',
        why: "The sector's structural exposure, and policy moves quickly on both sides.",
        how: 'Ask what share of key inputs (cells, wafers, battery minerals) is imported, from where, and whether any import restriction or tariff already applies.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'CLT-D4',
        q: 'Is there an offtaker credit or tenor gap — a weak or unrated offtaker with a poor payment record, or a PPA/contract tenor shorter than the debt tenor?',
        why: 'Where climate-sector risk becomes credit risk for the lender.',
        how: "Ask for the offtaker's credit rating (or payment track record if unrated) and compare the PPA/contract tenor against the loan tenor. Yes (risk) if credit quality is weak or the contract ends before the loan. No if the offtaker is creditworthy and the tenor covers the loan.",
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'CLT-D6',
        q: 'Is the business exposed to grid curtailment, or delayed/denied interconnection, that could impair revenue?',
        why: "A live and growing operational risk for renewables in India and parts of Africa, independent of the asset's own performance.",
        how: 'Ask whether curtailment has occurred in the past 12 months and what share of potential generation it affected, and whether interconnection approval for any pipeline asset is pending or delayed.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'CLT-D7',
        q: 'Is a material share of revenue dependent on carbon credits, RECs or similar tradable instruments whose price or methodology could change?',
        why: 'Credit/REC prices and methodologies are policy-sensitive and can move quickly.',
        how: 'Ask what share of revenue or project economics depends on credit/REC sales, and whether the underlying methodology has faced recent revision risk.',
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'CLT-D9',
        q: 'Has any policy change in the last 24 months already affected the business model?',
        why: 'The best available evidence of policy sensitivity.',
        how: 'Ask for a specific example — a tariff order, subsidy change or regulatory ruling — and how it affected revenue or costs.',
        geo: 'All',
        wt: 'H',
      },
    ],
    opp: [
      {
        ref: 'CLT-E1',
        q: 'Is the addressable market growing on fundamentals rather than on subsidy alone?',
        why: 'Separates a durable climate business from a policy-arbitrage one.',
        how: 'Ask management to explain demand drivers independent of the current subsidy/incentive, and check if unsubsidised comparables exist in the market.',
        wt: 'H',
      },
      {
        ref: 'CLT-E2',
        q: 'Is there a route to recurring revenue (O&M, energy-as-a-service, long contracts)?',
        why: 'What makes a climate-positive business financeable with debt at all.',
        how: 'Ask what share of revenue is contracted/recurring versus one-off project revenue, and the average contract length.',
        wt: 'H',
      },
      {
        ref: 'CLT-E3',
        q: 'Could the validated climate metric unlock concessional or blended finance?',
        why: 'Directly relevant to the KfW TA facility and refinancing.',
        how: 'Ask whether the company has already accessed, or applied for, any concessional/blended facility, and what climate metric was used to qualify.',
        wt: 'H',
      },
      {
        ref: 'CLT-E4',
        q: 'Could the business extend into adjacent climate-positive services (storage, EV charging, demand response) to diversify revenue?',
        why: 'Revenue diversification reduces the concentration risk flagged in the transition screen.',
        how: 'Ask whether any adjacent-service pilot, plan or partnership already exists, even at an early stage.',
        wt: 'M',
      },
    ],
  },
  fi: {
    key: 'fi',
    label: 'Financial Intermediaries',
    scope:
      'NBFC-MFIs, NBFCs and other on-lending intermediaries receiving debt or equity capital for further on-lending, factoring or asset finance.',
    why: "The largest equity block by value, assessed on a portfolio basis rather than the site-based lens used elsewhere. The unit of analysis is the FI's own loan book, not a single operating site.",
    phys: [
      {
        ref: 'FI-C1',
        q: 'Is {thr}% or more of the loan book in flood- or drought-prone (High/Very High) districts?',
        why: 'The FI equivalent of a single exposed site.',
        how: 'Ask the FI for its branch/borrower district list and check the top districts by book share against ThinkHazard!. Enter the percentage of book in High/Very High districts — the tool sets Yes/No against the threshold.',
        geo: 'All',
        wt: 'H',
        num: {
          label: 'Share of loan book in High/Very High hazard districts',
          unit: '%',
          key: 'fiBookHazard',
          op: '>=',
        },
      },
      {
        ref: 'FI-C2',
        q: 'Is {thr}% or more of the book in climate-sensitive end-sectors (rain-fed agriculture, informal MSME)?',
        why: 'Sector concentration compounds geographic concentration.',
        how: 'Ask for the book split by end-borrower sector. Enter the combined share of rain-fed agriculture, informal MSME and similarly exposed sectors — the tool sets Yes/No against the threshold.',
        geo: 'All',
        wt: 'H',
        num: {
          label: 'Share of book in climate-sensitive end-sectors',
          unit: '%',
          key: 'fiBookSector',
          op: '>=',
        },
      },
      {
        ref: 'FI-C3',
        q: 'Does the FI lack tracking of borrower-level climate shocks as a driver of PAR or NPA?',
        why: 'If the FI cannot attribute stress to a climate event, neither can the Investment Team.',
        how: "Ask to see the FI's PAR/NPA reporting and whether it tags any stress event as climate/weather-related. Yes (a gap) if no such tagging exists. No if climate/weather-related stress is tagged and reported.",
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'FI-C5',
        q: 'Has a climate event in the last 24 months caused a measurable PAR spike?',
        why: 'The best available evidence of physical climate sensitivity.',
        how: 'Ask for PAR trend data around a known regional climate event (flood, drought, cyclone) in the last 24 months and whether a spike coincided with it.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'FI-C7',
        q: 'Do the top-5 districts hold {thr}% or more of the book, and share the same hazard profile?',
        why: 'Correlated risk turns a climate event into a portfolio event.',
        how: 'Ask for geographic concentration by district/state. Enter the top-5 district share — the tool sets Yes/No against the threshold. Override to No if those districts do NOT share a common hazard profile, and note why.',
        geo: 'All',
        wt: 'H',
        num: {
          label: 'Top-5 district share of book',
          unit: '%',
          key: 'fiTop5',
          op: '>=',
        },
      },
      {
        ref: 'FI-C4',
        q: "Does the FI's own operations (branches, data centres, collection points) sit in high-hazard districts that could disrupt servicing?",
        why: 'A branch network knocked out by flood or storm disrupts collections and disbursement independent of borrower-level risk.',
        how: "Check the FI's branch location list against ThinkHazard! for the districts carrying the largest branch count or loan volume.",
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'FI-C6',
        q: 'Is collateral (vehicles, machinery, warehouse stock financed) itself climate-exposed in a way that could impair recovery value?',
        why: 'Physical risk to collateral directly affects loss-given-default, independent of borrower cash flow.',
        how: 'Ask what share of the book is asset-backed and whether that collateral (vehicles, equipment, inventory) is typically stored/used in flood- or storm-exposed locations.',
        geo: 'All',
        wt: 'H',
      },
    ],
    trans: [
      {
        ref: 'FI-D1',
        q: "Is the FI, or a material share of its borrowers, in scope of RBI's climate disclosure framework?",
        why: 'A regulatory disclosure obligation is a transition risk to the facility itself.',
        how: "Check the FI's asset size/classification against the current RBI climate-related disclosure applicability threshold, and ask whether it has already been notified.",
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'FI-D2',
        q: 'Does the book carry exposure to carbon-intensive borrowers whose assets could be stranded?',
        why: 'These exposures sit inside FI books more often than the label suggests.',
        how: 'Ask for the book split by borrower industry and flag any carbon-intensive sectors (e.g. diesel-dependent transport, coal-linked activity, high-emission manufacturing).',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'FI-D3',
        q: 'Is climate or E&S risk absent from credit appraisal at origination (assessed only after the fact at portfolio level, or not at all)?',
        why: 'A policy embedded at origination catches risk before it is booked; portfolio-level review only catches it after.',
        how: 'Ask to see the credit appraisal checklist/policy. Yes (risk) if there is no climate or E&S screening step at loan origination. No if such a step is embedded and applied.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'FI-D4',
        q: 'Is {thr}% or more of the asset-finance book tied to ICE vehicles exposed to EV-transition policy?',
        why: 'Direct exposure to subsidy and policy volatility, on the collateral side.',
        how: 'Ask for the vehicle-finance book split between ICE and EV. Enter the ICE share — the tool sets Yes/No against the threshold. Note any state/national EV policy change that has already affected resale values.',
        geo: 'All',
        wt: 'M',
        num: {
          label: 'ICE share of asset-finance book',
          unit: '%',
          key: 'fiIce',
          op: '>=',
        },
      },
      {
        ref: 'FI-D5',
        q: "Is the FI's own funding base exposed to climate-linked conditions (e.g. green-bond covenants, DFI climate covenants) it may struggle to meet?",
        why: 'A covenant the FI cannot meet on its own funding lines is itself a transition/compliance risk that reaches this facility.',
        how: "Ask for a list of the FI's other funding lines and whether any carry climate-related covenants or reporting conditions, and its track record of compliance with them.",
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'FI-D6',
        q: 'Does the FI face cascading E&S/climate due-diligence requirements from other DFI lenders?',
        why: 'Best harmonised rather than layered — check what it already reports elsewhere.',
        how: 'Ask which other DFIs/lenders the FI reports to on E&S/climate, and request a copy of the most recent report to avoid duplicating data collection.',
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'FI-D9',
        q: 'Has any policy change in 24 months (lending norms, rate caps) already affected the book?',
        why: "The best evidence of the FI's policy sensitivity.",
        how: 'Ask for a specific example of a regulatory or policy change in the last 24 months and its measured effect on the book (volume, margin or asset quality).',
        geo: 'All',
        wt: 'H',
      },
    ],
    opp: [
      {
        ref: 'FI-E1',
        q: 'Is there a route to scale a dedicated green-lending line using TA support?',
        why: "Multiplies this investment's climate-positive reach through the FI channel.",
        how: 'Ask whether the FI already has, or is designing, a green/climate-linked loan product, and what TA (product design, staff training, MIS) would help it scale.',
        wt: 'H',
      },
      {
        ref: 'FI-E2',
        q: 'Could climate/concentration data captured through this engagement unlock blended refinancing for the FI?',
        why: 'A validated portfolio profile has financing value beyond this facility.',
        how: 'Ask whether the FI has approached, or been approached by, any blended-finance or climate-linked refinancing provider, and what data they required.',
        wt: 'H',
      },
      {
        ref: 'FI-E3',
        q: 'Is there an opportunity to build borrower-level climate resilience (e.g. weather-indexed insurance)?',
        why: 'Positions the FI as a resilience channel, not only a lending channel.',
        how: 'Ask whether the FI currently bundles or refers any weather-indexed or climate-related insurance product to borrowers, and whether there is appetite to add one.',
        wt: 'M',
      },
      {
        ref: 'FI-E4',
        q: 'Could the FI build or license a borrower-level climate risk-screening tool to price and manage its own book better?',
        why: "Improves the FI's own risk pricing and reduces the correlated-risk exposure flagged in the physical screen.",
        how: 'Ask whether the FI currently has any tool or process to screen borrower-level climate exposure at origination, and what would be needed to add one.',
        wt: 'M',
      },
    ],
  },
  general: {
    key: 'general',
    label: 'General / Other - no sector tab',
    scope:
      'Any deal outside the five named sector tabs: services, healthcare, education, consumer, logistics, chemicals, pharma, electronics, leather, and anything new.',
    why: 'The generic Tool 2 question set. Use it where no sector tab fits, and flag at IRC that the ESDD climate scope must be set from first principles.',
    phys: [
      {
        ref: 'GEN-C1',
        q: 'Are material assets in a High/Very High flood zone on ThinkHazard!?',
        why: 'Check each operating district and record the rating.',
        how: 'Look up each operating site on ThinkHazard! (thinkhazard.org). Yes if any material asset sits in a district rated High or Very High for flood.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'GEN-C2',
        q: 'Is water supply for operations insecure — the operating district is water-stressed and the operation is a material water user?',
        why: 'Materiality depends on water intensity, not just the hazard rating.',
        how: "Check the operating district's water-stress classification and ask how water-intensive the operation actually is. Yes (risk) if the district is stressed and the operation is a material water user. No otherwise.",
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'GEN-C3',
        q: 'Does extreme heat affect workforce, process, cooling load or asset performance?',
        why: 'Cooling load and occupational exposure are the two channels that apply almost everywhere.',
        how: 'Ask whether the site has air-conditioning/cooling dependency or outdoor/manual work exposed to heat, and whether any heat-related disruption has occurred before.',
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'GEN-C4',
        q: 'Are assets, logistics routes or ports storm-exposed?',
        why: 'Disruption of the route often matters more than damage to the asset.',
        how: 'Check the site and its main logistics route/nearest port on ThinkHazard! for cyclone/storm exposure.',
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'GEN-C6',
        q: 'Is there geographic or single-supplier concentration a climate event could sever?',
        why: 'The most transferable physical-risk question across sectors.',
        how: 'Ask for the site/supplier concentration profile — is there a single site, supplier or logistics route with no back-up that a climate event could take out?',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'GEN-C7',
        q: 'For a financial intermediary wrongly routed here: is the book concentrated in a vulnerable geography or sector?',
        why: 'If this is an FI deal, use the Financial Intermediaries sector tab instead.',
        how: 'If the deal is a financial intermediary, stop and switch to the FI sector tab, which has the correct question set. Otherwise mark N/A.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'GEN-C8',
        q: 'Is business-interruption cover missing, or does it exclude or sub-limit flood and named-storm perils?',
        why: 'A standard check, frequently excluded or sub-limited in practice.',
        how: 'Ask to see the actual BI policy wording (not the broker summary). Yes (risk) if there is no BI cover, or flood/named-storm perils are excluded or materially sub-limited. No if both perils are explicitly covered.',
        geo: 'All',
        wt: 'M',
      },
    ],
    trans: [
      {
        ref: 'GEN-D1',
        q: 'Have customers or buyers issued emissions data, target or platform requirements?',
        why: 'The binding instrument for most investees is the buyer contract, not regulation.',
        how: 'Ask for the written buyer requirement (email, scorecard, contract clause), not a general statement.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'GEN-D2',
        q: 'Is the company exposed to any dated climate regulation in its markets?',
        why: 'Record which instrument, with its date, not a general statement.',
        how: "Identify the specific regulation (name and date) that applies, rather than a generic 'yes, regulation is tightening' answer.",
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'GEN-D3',
        q: 'Is there technology-substitution risk in the product or asset base within the tenor?',
        why: 'The transition question that most often reaches debt service.',
        how: 'Ask whether a foreseeable technology shift (e.g. fuel switch, process change, product substitution) could affect the asset base within the loan tenor.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'GEN-D4',
        q: 'Is the business exposed to energy, fuel or carbon-cost pass-through?',
        why: 'Quantify as a share of cost base rather than yes/no.',
        how: 'Ask what share of the cost base is energy/fuel/carbon-linked, and whether any recent price movement has already been passed through or absorbed.',
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'GEN-D5',
        q: 'Is revenue dependent on subsidy or policy that climate or energy policy could alter?',
        why: 'Policy-driven revenue is policy-exposed revenue.',
        how: 'Ask what share of revenue depends on a specific subsidy, incentive or policy mechanism, and how the business performs without it.',
        geo: 'All',
        wt: 'M',
      },
      {
        ref: 'GEN-D6',
        q: 'Has the company lost business, or been warned, on climate grounds in 24 months?',
        why: 'The evidence test, and it applies in every sector.',
        how: 'Ask for documented evidence — a lost order, warning letter or audit failure — rather than a verbal recollection.',
        geo: 'All',
        wt: 'H',
      },
      {
        ref: 'GEN-D7',
        q: 'Does the company have no GHG reduction target or net-zero commitment?',
        why: 'An early governance signal of how seriously the company is managing transition risk, and relevant to Section F (GHG data & climate governance readiness).',
        how: 'Ask whether any target has been publicly stated or board-approved, even informally, and whether it is tracked. Yes (a gap) if there is none. No if a stated or board-approved target exists and is tracked.',
        geo: 'All',
        wt: 'M',
      },
    ],
    opp: [
      {
        ref: 'GEN-E1',
        q: 'Is there a costed energy- or resource-efficiency opportunity not yet executed?',
        why: 'Usually the first place to look, and the easiest to finance.',
        how: 'Ask whether an energy/resource audit exists with a costed recommendation, and mark Possible if the opportunity is evident but uncosted.',
        wt: 'H',
      },
      {
        ref: 'GEN-E2',
        q: 'Is there an unexecuted renewable or on-site generation opportunity?',
        why: 'Quantify capacity, capex, payback and the avoided-emissions figure.',
        how: 'Ask for a quote or feasibility estimate (capacity, capex, payback). Mark Possible if the site is suitable but unquoted.',
        wt: 'H',
      },
      {
        ref: 'GEN-E3',
        q: 'Could climate capability protect or win revenue with existing customers?',
        why: 'For many investees the opportunity is measurement capability rather than abatement.',
        how: 'Ask whether any customer has asked for climate/emissions data the company currently cannot supply, and whether building that capability could protect the relationship.',
        wt: 'M',
      },
      {
        ref: 'GEN-E4',
        q: 'Is there a climate-related product, service or market expansion with demand evidence?',
        why: 'Validate with a customer enquiry or order, not a pipeline slide.',
        how: 'Ask for a specific enquiry, order or signed pilot — not a general statement of market opportunity.',
        wt: 'M',
      },
    ],
  },
};

export const TOOL2_SECTOR_OPTIONS: Array<{ key: Tool2SectorKey; label: string }> = [
  { key: 'agri', label: 'Agriculture, Agri-processing & Food' },
  { key: 'textiles', label: 'Textiles, Apparel & Footwear' },
  { key: 'auto', label: 'Auto Components, Engineering & Metals' },
  { key: 'climatetech', label: 'Renewables, EV, Recycling & Climate Tech' },
  { key: 'fi', label: 'Financial Intermediaries' },
  { key: 'general', label: 'General / Other - no sector tab' },
];

export function mapTool1SectorToTool2Key(sectorName: string, _sectorRef?: string): Tool2SectorKey {
  const s = (sectorName || '').toLowerCase();
  if (!s) return 'general';
  if (/agri|food|dairy|poultry|aqua|grain|pulse|oilseed|fpo|farm|crop|cold.?chain/.test(s)) return 'agri';
  if (/textile|apparel|garment|footwear|leather|spinning|weaving|knitting/.test(s)) return 'textiles';
  if (/auto|engineer|metal|steel|alumin|casting|forging|cement|machin/.test(s)) return 'auto';
  if (/renew|solar|wind|ev\b|electric vehicle|battery|recycl|hydrogen|climate.?tech|waste|clean.?energy/.test(s)) {
    return 'climatetech';
  }
  if (/financial|nbfc|mfi|microfinance|bank|lending|factoring|intermediar|fintech/.test(s)) return 'fi';
  return 'general';
}
