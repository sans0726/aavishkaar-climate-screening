export interface SectorCardItem {
  name: string;
  t2: string;
  excl: string[];
  pos: string[];
  note: string;
  qNotes: Record<string, string>;
}

export interface RegEntry {
  id: string;
  name: string;
  scope: string;
  status: string;
  test: string;
  src: [string, string][];
}

export interface HazardLocation {
  n: string;
  sub: string;
  url: string;
  r: 'H' | 'M' | 'L' | 'VL' | '—';
  u: 'H' | 'M' | 'L' | 'VL' | '—';
  co: 'H' | 'M' | 'L' | 'VL' | '—';
  cy: 'H' | 'M' | 'L' | 'VL' | '—';
  w: 'H' | 'M' | 'L' | 'VL' | '—';
  he: 'H' | 'M' | 'L' | 'VL' | '—';
}

export interface QuestionDef {
  id: string;
  label: string;
  section: 'A' | 'B' | 'C1' | 'C2';
  text: string;
  badge?: string;
  badgeType?: 'prop' | 'flag';
  hint: string;
  placeholder: string;
  refLinks?: { label: string; target: string; type: 'excl' | 'elig' | 'haz' | 'trans' }[];
}

export const SECTOR_CARD: SectorCardItem[] = [
  {
    name: 'Agriculture, Agri-processing & Food',
    t2: 'Agriculture, Agri-processing & Food',
    excl: [
      'Sourcing from land converted from natural forest after the EUDR cut-off date {R2}',
      'Peatland conversion, mangrove clearance for aquaculture ponds, or wetland drainage',
      'Unlicensed groundwater abstraction in a stressed block or catchment',
      'Open burning of crop residue or processing waste as a thermal fuel',
    ],
    pos: [
      'Smallholders supported to adopt climate-resilient practices — countable beneficiaries',
      'Post-harvest loss reduction through cold chain, drying or better aggregation',
      'Biomass, biogas or solar thermal displacing fossil fuel in processing heat',
      'Climate advisory, weather-indexed inputs or insurance linkage for supplier farmers',
    ],
    note: 'Usually decided by: whether the sourcing base is rainfed and concentrated in one agro-climatic zone, and whether any EUDR-scope commodity goes to the EU {R2}.',
    qNotes: {
      A3: 'Sourcing from land converted from natural forest after the EUDR cut-off date {R2}',
      B2: 'Biomass, biogas or solar thermal displacing fossil fuel in processing heat',
      B4: 'Post-harvest loss reduction through cold chain, drying or better aggregation',
      B5: 'Climate advisory, weather-indexed inputs or insurance linkage for supplier farmers',
      B6: 'Smallholders supported to adopt climate-resilient practices — countable beneficiaries',
    },
  },
  {
    name: 'Textiles, Apparel & Home Furnishings',
    t2: 'Textiles, Apparel & Footwear',
    excl: [
      'Captive coal- or lignite-fired boiler / CPP as a primary thermal source',
      'Open burning of rags, waste or plastic for thermal energy',
      'Untreated effluent discharge in a water-stressed or CETP-non-compliant zone',
      'New or expanding coal-linked thermal capacity in the use of proceeds',
    ],
    pos: [
      'Rooftop / open-access solar or a signed renewable PPA covering material load',
      'Heat and condensate recovery in dyeing and finishing',
      'Process water recycling (RO/ZLD) or below-cluster-average water intensity',
      'Recycled fibre, organic cotton, or low-liquor / waterless dyeing lines',
    ],
    note: 'Usually decided by: water security at the wet-processing site, and whether a named buyer has already asked for emissions data in writing. Also check whether the unit is a notified CCTS obligated entity — textiles is now a covered sector {R4}.',
    qNotes: {
      A2: 'Captive coal- or lignite-fired boiler / CPP as a primary thermal source',
      B2: 'Rooftop / open-access solar or a signed renewable PPA covering material load',
      B4: 'Process water recycling (RO/ZLD) or below-cluster-average water intensity',
    },
  },
  {
    name: 'Auto Components, Engineering & Metals',
    t2: 'Auto Components, Engineering & Metals',
    excl: [
      'Captive coal-fired power, coal-fired kiln, or coke-fired cupola',
      'Fixed-chimney or unconverted brick kilns in the asset base',
      'New or expanding coal-linked capacity in the use of proceeds',
      'High-GWP refrigerants or SF6 subject to phase-down {R9}',
    ],
    pos: [
      'Secondary / recycled metal rather than primary production',
      'Powertrain-agnostic components, or supply into renewables, grid, rail or EV',
      'Waste heat recovery, induction melting, or blended cementitious materials',
      'Renewable electricity or open-access covering a material share of load',
    ],
    note: 'Usually decided by: share of revenue from ICE-specific parts, and whether any EU-bound product falls in CBAM scope by CN code {R1}.',
    qNotes: {
      A2: 'Captive coal-fired power, coal-fired kiln, or coke-fired cupola',
      B1: 'Powertrain-agnostic components, or supply into renewables, grid, rail or EV',
      B2: 'Renewable electricity or open-access covering a material share of load',
      B4: 'Waste heat recovery, induction melting, or blended cementitious materials',
    },
  },
  {
    name: 'Renewables, EV, Recycling & Climate Tech',
    t2: 'Renewables, EV, Recycling & Climate Tech',
    excl: [
      'Residual fossil linkage — diesel hybrid, fossil-derived hydrogen, coal-linked offtake',
      'Informal labour, open burning or uncontrolled emissions in recycling operations',
      'Land conversion, deforestation or contested acquisition for generation sites',
      'Attributes already sold (carbon credits, RECs) that would double-count the metric',
    ],
    pos: [
      'Avoided-emissions metric with a documented methodology and a credible counterfactual',
      'Metric measurable from systems already running — meters, tonnes, km displaced',
      'Recurring revenue (O&M, energy-as-a-service, long-term processing contracts)',
      'Just Transition dimension — formalising informal recyclers, redeploying workers',
    ],
    note: 'Usually decided by: whether the climate claim survives a counterfactual test, and whether demand holds without subsidy.',
    qNotes: {
      A2: 'Residual fossil linkage — diesel hybrid, fossil-derived hydrogen, coal-linked offtake',
      A3: 'Land conversion, deforestation or contested acquisition for generation sites',
      B1: 'Avoided-emissions metric with a documented methodology and a credible counterfactual',
      B6: 'Just Transition dimension — formalising informal recyclers, redeploying workers',
    },
  },
  {
    name: 'Chemicals & Specialty Chemicals',
    t2: 'General / Other',
    excl: [
      'Coal or petcoke as a primary thermal fuel',
      'Manufacture or handling of high-GWP fluorinated gases subject to phase-down {R9}',
      'Fossil-derived product line with no substitution pathway',
      'Effluent or solvent discharge in a water-stressed zone',
    ],
    pos: [
      'Solvent recovery, by-product valorisation or closed-loop process water',
      'Green chemistry, bio-based feedstock, or products enabling customer abatement',
      'Renewable electricity or renewable thermal at material share',
      'Process intensification or catalyst improvement cutting energy per tonne',
    ],
    note: 'Usually decided by: CCTS obligated-entity status {R4}, and whether any CBAM-scope good (fertiliser, hydrogen) goes to the EU {R1}.',
    qNotes: {
      A2: 'Coal or petcoke as a primary thermal fuel',
      B1: 'Green chemistry, bio-based feedstock, or products enabling customer abatement',
      B2: 'Renewable electricity or renewable thermal at material share',
      B4: 'Process intensification or catalyst improvement cutting energy per tonne',
    },
  },
  {
    name: 'Pharmaceuticals, API & Medical Devices',
    t2: 'General / Other',
    excl: [
      'Coal- or petcoke-fired boilers for process steam',
      'Unpermitted solvent incineration or effluent discharge in a stressed zone',
      'High-GWP refrigerants in cold storage subject to phase-down {R9}',
      'Operations in a groundwater block where purified-water supply is not secured',
    ],
    pos: [
      'Solvent recovery and reuse at scale',
      'Renewable electricity or PPA against a continuous cleanroom / HVAC load',
      'Green-chemistry route optimisation cutting process mass intensity',
      'Products reducing cold-chain dependence or healthcare-system emissions',
    ],
    note: 'Usually decided by: flood exposure at a regulated facility, because recovery is set by requalification time, not repair time.',
    qNotes: {
      A2: 'Coal- or petcoke-fired boilers for process steam',
      B1: 'Products reducing cold-chain dependence or healthcare-system emissions',
      B2: 'Renewable electricity or PPA against a continuous cleanroom / HVAC load',
      B4: 'Green-chemistry route optimisation cutting process mass intensity',
    },
  },
  {
    name: 'Leather, Footwear & Accessories',
    t2: 'Textiles, Apparel & Footwear (footwear and accessories) or General / Other (tanning)',
    excl: [
      'Discharge to a non-compliant CETP, or operating under a closure or consent restriction',
      'Coal or waste-derived fuel for boilers and drying',
      'Cattle hide from supply chains that cannot evidence deforestation-free origin {R2} (leather may leave EUDR scope — check status)',
      'Unlicensed abstraction in an over-exploited or stressed catchment',
    ],
    pos: [
      'ZLD, water recycling, or materially low water intensity per hide',
      'Chrome recovery, or chrome-free / vegetable tanning',
      'Renewable electricity or thermal at material share',
      'Recycled, bio-based or lower-impact material lines with buyer demand',
    ],
    note: 'Usually decided by: water availability in the cluster, and whether hide origin can be traced at all.',
    qNotes: {
      A2: 'Coal or waste-derived fuel for boilers and drying',
      A3: 'Cattle hide from supply chains that cannot evidence deforestation-free origin {R2} (leather may leave EUDR scope — check status)',
      B2: 'Renewable electricity or thermal at material share',
      B4: 'Chrome recovery, or chrome-free / vegetable tanning',
    },
  },
  {
    name: 'Electronics, Electricals & Solar Manufacturing',
    t2: 'Renewables, EV, Recycling & Climate Tech (solar, EV, battery manufacture) or General / Other',
    excl: [
      'Informal or uncontrolled e-waste processing',
      'SF6 used in switchgear manufacture or testing {R9}',
      'Captive coal-fired generation',
      'Hazardous process discharge without permitted treatment',
    ],
    pos: [
      'Manufacture of solar, EV, battery, grid or energy-efficiency equipment',
      'Products improving end-use efficiency against a credible baseline',
      'Renewable electricity at material share, with attribute certificates',
      'Take-back, refurbishment or material recovery in the business model',
    ],
    note: 'Usually decided by: whether the product portfolio faces substitution, and whether customers have asked for renewable-electricity commitments.',
    qNotes: {
      A2: 'Captive coal-fired generation',
      B1: 'Manufacture of solar, EV, battery, grid or energy-efficiency equipment',
      B2: 'Renewable electricity at material share, with attribute certificates',
      B4: 'Take-back, refurbishment or material recovery in the business model',
    },
  },
  {
    name: 'Logistics, Cold Chain & Warehousing',
    t2: 'General / Other',
    excl: [
      'Fleet materially below current national emission norms, or operating where vehicle-age restrictions are announced {R10}',
      'Refrigerants scheduled for phase-out or phase-down (HCFCs such as R22, high-GWP HFCs) in cold storage {R9}',
      'Primary service to fossil-fuel extraction or coal haulage',
      'Uncontrolled emissions from unmaintained generator fleets',
    ],
    pos: [
      'EV or sustainable-biofuel vehicles with a stated transition plan (CNG/LNG vehicles are fossil — not Climate-Positive)',
      'Rooftop solar or green-building certification across the warehouse estate',
      'Modal shift to rail or coastal shipping, or materially improved load factors',
      'Measurable food-loss reduction through cold chain',
    ],
    note: 'Usually decided by: fleet and refrigeration asset age, because both carry residual-value risk over the tenor.',
    qNotes: {
      A2: 'Primary service to fossil-fuel extraction or coal haulage',
      B2: 'Rooftop solar or green-building certification across the warehouse estate',
      B3: 'EV or sustainable-biofuel vehicles with a stated transition plan (CNG/LNG vehicles are fossil — not Climate-Positive)',
      B4: 'Modal shift to rail or coastal shipping, or materially improved load factors',
      B5: 'Measurable food-loss reduction through cold chain',
    },
  },
  {
    name: 'Financial Intermediaries & NBFCs',
    t2: 'Financial Intermediaries',
    excl: [
      'Lending book with substantial exposure to excluded activities — more than 10% of the underlying portfolio (Fund list) — including coal and other KfW-excluded fossil activities',
      "No exclusion-list screening applied at the intermediary's own underwriting stage",
      'Concentration in a single climate-vulnerable geography or collateral class',
      'Financing of assets facing near-term regulatory obsolescence',
    ],
    pos: [
      'Dedicated green, climate or resilience lending lines with defined use of proceeds',
      'Lending that funds adaptation for climate-exposed borrowers',
      'Portfolio-level climate risk screening already embedded in credit policy',
      'Products serving smallholders or MSMEs in climate-exposed livelihoods',
    ],
    note: 'This sector needs a portfolio-level lens (the loan book), not a site-based one. At IRC, use the Financial Intermediaries tab in Tool 2.',
    qNotes: {
      A2: 'Lending book with material exposure to excluded activities (coal, deforestation-linked)',
      B1: 'Dedicated green, climate or resilience lending lines with defined use of proceeds',
      B5: 'Lending that funds adaptation for climate-exposed borrowers',
      B6: 'Products serving smallholders or MSMEs in climate-exposed livelihoods',
    },
  },
  {
    name: 'General / Other — no sector tab',
    t2: 'General / Other',
    excl: [
      'Check the applicable exclusion lists (including KfW) in full',
      'Any captive fossil generation or new fossil-linked capacity in the use of proceeds',
      'Any land conversion, deforestation or high-carbon-stock impact',
      'Any discharge or abstraction in a stressed catchment',
    ],
    pos: [
      'Renewable energy or energy efficiency with a measurable avoided-emissions figure',
      'Resource efficiency — water, materials, waste — against a documented baseline',
      'Resilience or adaptation contribution with countable beneficiaries',
      "Products or services enabling a customer's emissions reduction",
    ],
    note: 'Record the sector in the assessor note and flag at IRC that no sector tab exists, so the ESDD scope is set from first principles.',
    qNotes: {
      A2: 'Any captive fossil generation or new fossil-linked capacity in the use of proceeds',
      A3: 'Any land conversion, deforestation or high-carbon-stock impact',
      B1: "Products or services enabling a customer's emissions reduction",
      B2: 'Renewable energy or energy efficiency with a measurable avoided-emissions figure',
      B4: 'Resource efficiency — water, materials, waste — against a documented baseline',
      B5: 'Resilience or adaptation contribution with countable beneficiaries',
    },
  },
];

export const QNOTE_KEY: Record<string, string> = { A1: 'A2', A2: 'A3' };

export const REG_META = {
  asOf: '2026-09-23',
  nextReview: '2027-03-31',
  owner: 'Head – Impact & ESG',
};

export const REG: RegEntry[] = [
  {
    id: 'R1',
    name: 'EU Carbon Border Adjustment Mechanism (CBAM)',
    scope: 'Imports into the EU of iron & steel, aluminium, cement, fertilisers, hydrogen and electricity (by CN code).',
    status: 'Definitive period from 1 Jan 2026. Importers bringing in 50 t or less a year are exempt. CBAM certificate sales start 1 Feb 2027; first annual declaration and surrender by 30 Sep 2027.',
    test: 'Does any product exported (directly or via a customer) to the EU fall in CBAM scope by CN code? Has an EU importer asked for embedded-emissions data?',
    src: [['ICAP, Oct 2025', 'https://icapcarbonaction.com/en/news/eu-adopts-simplifications-cbam-rules-ahead-compliance-phase-starting-2026']],
  },
  {
    id: 'R2',
    name: 'EU Deforestation Regulation (EUDR)',
    scope: 'Cattle, cocoa, coffee, oil palm, rubber, soya, wood and listed derived products placed on or exported from the EU market. Deforestation cut-off date: 31 Dec 2020.',
    status: 'Applies from 30 Dec 2026 (large and medium operators) and 30 Jun 2027 (micro and small), after the Dec 2025 amendment. May 2026 Commission review: minor simplifications; a draft delegated act proposes removing cattle hides, skins and leather from scope (not yet adopted).',
    test: 'Does the company export, directly or indirectly, any in-scope commodity to the EU? Can it provide plot-level geolocation for that sourcing?',
    src: [
      ['Council of the EU, 18 Dec 2025', 'https://www.consilium.europa.eu/en/press/press-releases/2025/12/18/deforestation-council-signs-off-targeted-revision-to-simplify-and-postpone-the-regulation/'],
      ['Global ELR, May 2026', 'https://www.globalelr.com/2026/05/european-commission-releases-new-eu-deforestation-regulation-measures/'],
    ],
  },
  {
    id: 'R3',
    name: 'EU Corporate Sustainability Due Diligence Directive (CSDDD)',
    scope: 'After Omnibus I (published Feb 2026): EU companies with more than 5,000 employees and EUR 1.5bn turnover (non-EU: EUR 1.5bn EU turnover).',
    status: 'Transposition by 26 Jul 2028; compliance from 26 Jul 2029. The climate transition-plan obligation has been removed.',
    test: 'Indirect only: is a major EU buyer in scope and likely to cascade supply-chain due-diligence requirements? Investees are not directly in scope.',
    src: [['Clifford Chance, Feb 2026', 'https://www.cliffordchance.com/insights/resources/blogs/business-and-human-rights-insights/2026/02/omnibus-i-the-european-union-concludes-csddd-and-csrd-reforms.html']],
  },
  {
    id: 'R4',
    name: 'India Carbon Credit Trading Scheme (CCTS)',
    scope: 'Notified obligated entities with GHG emission-intensity targets (baseline FY2023-24) for FY2025-26 and FY2026-27.',
    status: 'Targets notified Oct 2025 (aluminium, cement, chlor-alkali, pulp & paper) and Jan 2026 (petroleum refining, petrochemicals, textiles, secondary aluminium). Iron & steel and fertiliser pending as of Mar 2026. First compliance deadline 31 Jul 2026.',
    test: 'Is the company, or a key supplier, a notified obligated entity? If so, is its emissions intensity above its target?',
    src: [['ICAP, Mar 2026', 'https://icapcarbonaction.com/en/news/compliance-obligations-under-indias-carbon-credit-trading-scheme-enter-force-seven-sectors']],
  },
  {
    id: 'R5',
    name: 'India Nationally Determined Contribution (NDC)',
    scope: 'Economy-wide targets that drive sector policy (power, EV, industry).',
    status: '2035 NDC approved Mar 2026: cut the emissions intensity of GDP by 47% from 2005 levels by 2035; 60% non-fossil installed power capacity by 2035; 3.5–4.0 GtCO2e forest carbon sink. (Previous 2030 targets: 45% and 50%.)',
    test: 'Does NDC-linked sector policy (e.g. EV, renewable purchase obligations, energy-efficiency norms) change the business model or costs over the investment horizon?',
    src: [['PIB, 25 Mar 2026', 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2245209&reg=3&lang=1']],
  },
  {
    id: 'R6',
    name: 'Kenya Nationally Determined Contribution (NDC)',
    scope: 'Economy-wide target that drives sector policy.',
    status: '2035 NDC submitted 30 Apr 2025: 35% below business-as-usual by 2035, largely conditional on international support. (Previous NDC: 32% below BAU by 2030.)',
    test: 'Does NDC-linked policy (energy, transport, agriculture) affect the business model or costs over the investment horizon?',
    src: [['Climate Action Tracker', 'https://climateactiontracker.org/countries/kenya/2035-ndc/']],
  },
  {
    id: 'R7',
    name: 'Reserve Bank of India — climate rules for regulated entities',
    scope: 'Banks and NBFCs (applicability varies by instrument).',
    status: 'Climate Finance and Management of Climate Change Risks Directions, 2025 issued 28 Nov 2025 (green-deposit framework; banks and deposit-taking NBFCs). Disclosure framework on climate-related financial risks issued in draft Feb 2024 — confirm whether final and whether it applies to the investee.',
    test: 'For a financial-intermediary investee: which RBI climate requirements apply now, and is the FI ready?',
    src: [
      ['RBI draft disclosure framework, Feb 2024', 'https://www.rbi.org.in/Scripts/bs_viewcontent.aspx?Id=4393'],
      ['NBFC Directions 2025 (summary)', 'https://taxguru.in/rbi/rbi-non-banking-financial-companies-climate-finance-management-climate-change-risks-directions-2025.html'],
    ],
  },
  {
    id: 'R8',
    name: 'Bangladesh Bank — sustainable finance and ESRM',
    scope: 'Banks and financial institutions in Bangladesh, and their borrowers.',
    status: 'Guidelines on Environmental & Social Risk Management (ESRM), June 2022; Sustainable Finance Policy for Banks and FIs (a revision has been in draft) — confirm the current version.',
    test: 'For a Bangladeshi FI or a borrower of one: which ESRM and sustainable-finance requirements apply?',
    src: [
      ['Bangladesh Bank ESRM Guidelines, Jun 2022', 'https://www.bb.org.bd/mediaroom/circulars/gbcrd/jun262022sfd03e.pdf'],
      ['Bangladesh Bank guidelines list', 'https://www.bb.org.bd/en/index.php/about/guidelist'],
    ],
  },
  {
    id: 'R9',
    name: 'Refrigerant and F-gas phase-downs (Montreal Protocol / Kigali Amendment; EU F-gas Regulation)',
    scope: 'HCFCs (e.g. R22) and high-GWP HFCs in refrigeration and cooling; SF6 in switchgear.',
    status: 'National phase-out / phase-down schedules apply (India is in the Kigali group that freezes HFC use in 2028). SF6 restrictions apply for EU markets under the F-gas Regulation. Owner to confirm the national schedule for each investee country.',
    test: 'Does the asset base rely on refrigerants or gases on a phase-out schedule within the investment horizon?',
    src: [],
  },
  {
    id: 'R10',
    name: 'Vehicle emission norms and end-of-life vehicle rules',
    scope: 'Commercial vehicle fleets (logistics, cold chain, asset finance).',
    status: 'India: Bharat Stage VI in force since 1 Apr 2020; some cities restrict older diesel vehicles (e.g. Delhi NCR). Other countries: confirm the national norm.',
    test: 'Is a material share of the fleet below the current national norm, or exposed to announced age or fuel restrictions within the tenor?',
    src: [],
  },
];

export const HAZ_LOC: HazardLocation[] = [
  { n: 'Tiruppur (use Coimbatore)', sub: 'Tamil Nadu, India · ThinkHazard! uses older boundaries: Tiruppur falls under Coimbatore', url: 'https://thinkhazard.org/en/report/17867-india-tamil-nadu-coimbatore', r: 'L', u: 'L', co: '—', cy: 'H', w: 'M', he: 'H' },
  { n: 'Ludhiana', sub: 'Punjab, India', url: 'https://thinkhazard.org/en/report/17830-india-punjab-ludhiana', r: 'H', u: 'M', co: '—', cy: 'VL', w: 'H', he: 'H' },
  { n: 'Patna', sub: 'Bihar, India', url: 'https://thinkhazard.org/en/report/17619-india-bihar-patna', r: 'H', u: 'H', co: '—', cy: 'L', w: 'H', he: 'H' },
  { n: 'Muzaffarpur', sub: 'Bihar, India · North Bihar flood belt', url: 'https://thinkhazard.org/en/report/17613-india-bihar-muzaffarpur', r: 'H', u: 'M', co: '—', cy: 'VL', w: 'H', he: 'H' },
  { n: 'Surat', sub: 'Gujarat, India', url: 'https://thinkhazard.org/en/report/17649-india-gujarat-surat', r: 'M', u: 'L', co: 'H', cy: 'H', w: 'M', he: 'H' },
  { n: 'Pune', sub: 'Maharashtra, India', url: 'https://thinkhazard.org/en/report/17776-india-maharashtra-pune', r: 'L', u: 'L', co: '—', cy: 'H', w: 'M', he: 'H' },
  { n: 'Nashik', sub: 'Maharashtra, India', url: 'https://thinkhazard.org/en/report/17773-india-maharashtra-nashik', r: 'L', u: 'L', co: '—', cy: 'H', w: 'M', he: 'H' },
  { n: 'Kancheepuram (Chennai auto belt)', sub: 'Tamil Nadu, India', url: 'https://thinkhazard.org/en/report/70244-india-tamil-nadu-kancheepuram', r: 'H', u: 'L', co: 'H', cy: 'H', w: 'H', he: 'H' },
  { n: 'Gurgaon / Gurugram', sub: 'Haryana, India', url: 'https://thinkhazard.org/en/report/17657-india-haryana-gurgaon', r: 'M', u: 'L', co: '—', cy: 'VL', w: 'H', he: 'H' },
  { n: 'Chittagong', sub: 'Chittagong, Bangladesh', url: 'https://thinkhazard.org/en/report/5770-bangladesh-chittagong-chittagong', r: 'H', u: 'H', co: 'H', cy: 'H', w: 'M', he: 'H' },
  { n: 'Dhaka', sub: 'Dhaka, Bangladesh', url: 'https://thinkhazard.org/en/report/5778-bangladesh-dhaka-dhaka', r: 'M', u: 'H', co: 'H', cy: 'H', w: 'M', he: 'H' },
  { n: 'Gazipur', sub: 'Dhaka, Bangladesh', url: 'https://thinkhazard.org/en/report/5780-bangladesh-dhaka-gazipur', r: 'M', u: 'M', co: '—', cy: 'H', w: 'M', he: 'H' },
  { n: 'Nairobi', sub: 'Nairobi, Kenya', url: 'https://thinkhazard.org/en/report/51360-kenya-nairobi-nairobi', r: 'L', u: 'L', co: '—', cy: 'VL', w: 'M', he: 'VL' },
  { n: 'Kiambu', sub: 'Central, Kenya', url: 'https://thinkhazard.org/en/report/51333-kenya-central-kiambu', r: 'VL', u: 'VL', co: '—', cy: 'VL', w: 'M', he: 'VL' },
  { n: "Murang'a", sub: 'Central, Kenya · Also High for landslide', url: 'https://thinkhazard.org/en/report/51336-kenya-central-muranga', r: 'L', u: 'L', co: '—', cy: '—', w: 'M', he: 'L' },
  { n: 'Mombasa', sub: 'Coast, Kenya', url: 'https://thinkhazard.org/en/report/51344-kenya-coast-mombasa', r: 'H', u: 'L', co: 'M', cy: '—', w: 'L', he: 'M' },
];

export const QUESTIONS_A: QuestionDef[] = [
  {
    id: 'A1',
    label: 'A1',
    section: 'A',
    text: "Does any item on the Fund's General Exclusion List or the KfW Exclusion List apply?",
    hint: 'Covers: illegal products or those under international phase-outs (hazardous chemicals, PCBs, WHO Ia/Ib pesticides, ozone-depleting substances, CITES wildlife); arms and controversial weapons; radioactive materials; unbonded asbestos; destructive fishing; forced or harmful child labour; pornography or prostitution; racist or anti-democratic media; alcohol (excl. beer and wine), tobacco or gambling above 10% of the business; nuclear power plants; coal, oil and natural-gas activities (mining/upstream, coal-fired power or heat, refineries, oil terminals, new gas grids, LNG terminals, grey hydrogen). For a financial intermediary, answer Yes where an item exceeds 10% of the underlying portfolio. If Yes, name the item in the notes.',
    placeholder: 'If Yes: which item and source (e.g. KfW 8 — coal-fired captive power)…',
    refLinks: [
      { label: 'Fund list', target: 'fund', type: 'excl' },
      { label: 'KfW list', target: 'kfw', type: 'excl' },
    ],
  },
  {
    id: 'A2',
    label: 'A2',
    section: 'A',
    text: 'Is this a Category A project — including destruction of High Conservation Value or protected areas — that must be declined at screening?',
    hint: 'Category A: likely significant adverse impacts that are sensitive, diverse or unprecedented (e.g. irreversible habitat loss, involuntary resettlement, impacts on indigenous peoples or cultural heritage); typically extensive application of IFC PS 5, 6, 7 and/or 8.',
    placeholder: 'If Yes: the Category A trigger (e.g. resettlement, HCV area)…',
    refLinks: [
      { label: 'Category A examples', target: 'cata', type: 'excl' },
      { label: 'Fund list — HCV', target: 'fund', type: 'excl' },
      { label: 'KfW item 2', target: 'kfw', type: 'excl' },
    ],
  },
  {
    id: 'A3',
    label: 'A3',
    section: 'A',
    text: 'Does a proposed climate exclusion apply?',
    badge: 'Pending policy approval — Yes flags for escalation, it does not exclude',
    badgeType: 'prop',
    hint: 'E1 — use of proceeds for new or expanded coal-, lignite- or petcoke-fired capacity (captive power, process boilers, kilns); E2 — thermal coal trading or logistics above 10% of revenue; E3 — sourcing linked to deforestation or conversion of natural ecosystems after 31 Dec 2020 (palm oil, soy, cattle, cocoa, coffee, rubber, timber) {R2}; E4 — peatland drainage or extraction, or mangrove clearance. If Yes, name E1–E4 in the notes.',
    placeholder: 'If Yes: which of E1–E4 and why…',
  },
];

export const QUESTIONS_B: QuestionDef[] = [
  {
    id: 'B1',
    label: 'B1',
    section: 'B',
    text: 'Does the business provide products or services that directly reduce GHG emissions?',
    hint: 'e.g. EV components, battery management systems, green hydrogen, carbon capture',
    placeholder: 'Notes…',
    refLinks: [{ label: 'What qualifies', target: 'B1', type: 'elig' }],
  },
  {
    id: 'B2',
    label: 'B2',
    section: 'B',
    text: 'Does the business enable renewable energy generation, integration, or adoption?',
    hint: 'e.g. solar equipment, grid integration, energy storage, clean cooking',
    placeholder: 'Notes…',
    refLinks: [{ label: 'What qualifies', target: 'B2', type: 'elig' }],
  },
  {
    id: 'B3',
    label: 'B3',
    section: 'B',
    text: 'Does the business enable electrification or transition to lower-carbon technologies?',
    hint: 'e.g. EV charging infrastructure, electric motor components, fuel-switching equipment',
    placeholder: 'Notes…',
    refLinks: [{ label: 'What qualifies', target: 'B3', type: 'elig' }],
  },
  {
    id: 'B4',
    label: 'B4',
    section: 'B',
    text: 'Does the business improve energy or resource efficiency, or provide recycling or circular economy solutions with a clear climate benefit?',
    hint: 'e.g. industrial energy efficiency services, waste-to-resource processing, recycling businesses',
    placeholder: 'Notes…',
    refLinks: [{ label: 'What qualifies', target: 'B4', type: 'elig' }],
  },
  {
    id: 'B5',
    label: 'B5',
    section: 'B',
    text: 'Does the business enhance climate adaptation or resilience for operations, supply chains, or communities?',
    hint: 'e.g. flood-resilient infrastructure, climate-resilient seed varieties, disaster-risk services',
    placeholder: 'Notes…',
    refLinks: [{ label: 'What qualifies', target: 'B5', type: 'elig' }],
  },
  {
    id: 'B6',
    label: 'B6',
    section: 'B',
    text: 'Does the business enable climate-smart agriculture or climate-resilient livelihoods?',
    hint: 'e.g. agri-input platforms with climate-smart practices, smallholder advisory, drought-tolerant crop value chains',
    placeholder: 'Notes…',
    refLinks: [{ label: 'What qualifies', target: 'B6', type: 'elig' }],
  },
];

export const QUESTIONS_C1: QuestionDef[] = [
  {
    id: 'C1',
    label: 'C1.1',
    section: 'C1',
    text: 'Are material operations or assets located in areas exposed to physical climate hazards?',
    hint: 'Answer Yes where a material site is rated High (or Medium for a hazard the business is sensitive to).',
    placeholder: 'Notes…',
    refLinks: [{ label: 'Hazard lookup guide and pre-filled ratings', target: 'haz', type: 'haz' }],
  },
  {
    id: 'C2',
    label: 'C1.2',
    section: 'C1',
    text: 'Does the business depend materially on climate-sensitive agricultural or natural-resource inputs?',
    hint: 'e.g. cotton, macadamia, fresh produce, water-intensive raw materials from climate-vulnerable source regions',
    placeholder: 'Notes…',
  },
  {
    id: 'C3',
    label: 'C1.3',
    section: 'C1',
    text: 'Does the supply chain extend into climate-vulnerable geographies?',
    hint: 'e.g. smallholder sourcing from Bihar/Assam flood zones, Kenya Central Highlands drought zone, Bangladesh delta',
    placeholder: 'Notes…',
  },
  {
    id: 'C4',
    label: 'C1.4',
    section: 'C1',
    text: 'Is a significant share of the workforce employed in climate-exposed locations or in outdoor/physically demanding roles subject to extreme heat?',
    hint: 'Flag where 20% or more of the workforce is in a High-hazard geography or in outdoor / heat-exposed roles (same threshold as Tool 2, J1)',
    placeholder: 'Notes…',
  },
  {
    id: 'C5',
    label: 'C1.5',
    section: 'C1',
    text: 'Are women or informal workers disproportionately represented in climate-exposed roles?',
    badge: '[Just Transition]',
    badgeType: 'flag',
    hint: 'Sectors to flag: garment manufacturing (Bangladesh, Kenya, Egypt), smallholder agriculture, informal food processing',
    placeholder: 'Notes…',
  },
];

export const QUESTIONS_C2: QuestionDef[] = [
  {
    id: 'C6',
    label: 'C2.1',
    section: 'C2',
    text: 'Is the business in a sector undergoing active low-carbon technology transition?',
    hint: 'Key flag: ICE-to-EV transition for automotive component manufacturers in India',
    placeholder: 'Notes…',
    refLinks: [{ label: 'Transition guide', target: 'C2.1', type: 'trans' }],
  },
  {
    id: 'C7',
    label: 'C2.2',
    section: 'C2',
    text: 'Does the business depend materially on fossil fuels or carbon-intensive energy in its operations?',
    hint: 'e.g. diesel generators, coal-fired boilers, heavy grid electricity dependency in coal-intensive grids',
    placeholder: 'Notes…',
    refLinks: [{ label: 'Transition guide', target: 'C2.2', type: 'trans' }],
  },
  {
    id: 'C8',
    label: 'C2.3',
    section: 'C2',
    text: 'Could climate-related regulation materially affect the business model or operating costs over the investment horizon?',
    hint: 'e.g. domestic carbon markets {R4}, import-market rules {R1} {R2}, NDC-linked sector policy {R5} {R6}, central-bank climate and ESRM rules {R7} {R8}. Specific thresholds and dates sit in the Regulatory Reference Register — check the current status there, not in this hint.',
    placeholder: 'Notes…',
    refLinks: [{ label: 'Transition guide', target: 'C2.3', type: 'trans' }],
  },
  {
    id: 'C9',
    label: 'C2.4',
    section: 'C2',
    text: 'Does the business sell directly or indirectly into EU supply chains, or supply customers imposing climate performance requirements?',
    badge: '[Priority flag]',
    badgeType: 'flag',
    hint: 'e.g. brand or buyer requests for supplier GHG data, science-based targets or a decarbonisation roadmap; EU importers requesting embedded-emissions data {R1}; supply-chain due diligence cascaded by EU buyers {R3}',
    placeholder: 'Notes…',
    refLinks: [{ label: 'Transition guide', target: 'C2.4', type: 'trans' }],
  },
  {
    id: 'C10',
    label: 'C2.5',
    section: 'C2',
    text: 'Is the business exposed to technology substitution risk arising from the low-carbon transition?',
    hint: 'e.g. ICE components facing EV displacement, fossil-fuel-dependent processes facing renewable substitution',
    placeholder: 'Notes…',
    refLinks: [{ label: 'Transition guide', target: 'C2.5', type: 'trans' }],
  },
];

export const ELIGIBLE_ACTIVITIES = [
  {
    id: 'B1',
    title: 'Products or services that directly reduce GHG emissions',
    cat: 'MDB category: Low-carbon technologies; Transport; Energy efficiency (end-use)',
    yes: [
      'Manufacture of EVs or EV-specific components (traction motors, batteries, battery management systems, power electronics, charging hardware)',
      'Components for renewable generation, storage or grid (e.g. solar mounting, inverters, transformers for RE evacuation)',
      'Energy-efficient equipment in the top efficiency tier (e.g. BEE 5-star appliances, IE3/IE4 motors) where it is the main product',
      'Low-GWP cooling and refrigeration products replacing high-GWP alternatives',
      'Powertrain-agnostic parts — only the share of sales going to EV, renewable or grid customers counts',
    ],
    no: [
      'ICE-specific components, even if lighter or "more efficient"',
      '"Hybrid-ready" or "EV-ready" claims without current EV sales',
      'Carbon-capture or "green" claims with no measurable emissions difference against a conventional product',
      'Buying carbon credits or offsets to call a product "carbon neutral"',
    ],
  },
  {
    id: 'B2',
    title: 'Renewable energy generation, integration or adoption',
    cat: 'MDB category: Renewable energy',
    yes: [
      'Developing, operating or manufacturing equipment for solar, wind, small hydro, geothermal, biogas, or biomass from residues and waste',
      'Own operations: rooftop / open-access solar or a renewable PPA already supplying at least 20% of electricity use',
      'Own operations: biomass (from residues), biogas or solar thermal already supplying at least 20% of process heat, displacing coal, oil or gas',
      'Storage and grid integration of renewables (batteries, smart grid, mini-grids)',
      'Electric or biogas clean cooking solutions',
    ],
    no: [
      'Buying RECs, I-RECs or green-power certificates alone',
      '"Renewable share" that is only the national grid mix',
      'Planned or pledged solar not yet installed or contracted',
      'Biomass from non-certified forest wood, or crops grown for fuel on land cleared for it',
      'Diesel-solar hybrids where diesel remains the main source',
    ],
  },
  {
    id: 'B3',
    title: 'Electrification or transition to lower-carbon technology',
    cat: 'MDB category: Transport; Lower-carbon and efficient energy; Energy efficiency',
    yes: [
      'EV charging infrastructure; electric public transport, e-mobility services or EV fleets',
      'Electrification of fossil-fuelled processes (electric boilers, heat pumps, induction furnaces) as a product or service',
      'Fuel switching from coal or diesel to electricity, sustainable biomass or green hydrogen',
      'Green hydrogen produced by electrolysis on renewable power',
    ],
    no: [
      'CNG, LNG or LPG vehicles or fleets — fossil fuel; they may reduce transition risk but are not Climate-Positive',
      'Coal-to-gas switching',
      'Grey or blue hydrogen',
      'Electrification that relies on new captive coal power',
    ],
  },
  {
    id: 'B4',
    title: 'Energy or resource efficiency, recycling and circular economy',
    cat: 'MDB category: Energy efficiency; Waste and wastewater; Non-energy GHG reductions',
    yes: [
      'Energy-efficiency services (ESCOs, audits with implementation) or retrofits documented by an energy audit to cut energy use by at least 15% against a baseline',
      'Formal, licensed recycling or material recovery (plastics, metals, e-waste, textiles); secondary metals replacing primary production',
      'Waste-to-resource: composting, anaerobic digestion, methane capture from wastewater or landfill',
      'Water recycling or zero-liquid-discharge in water-stressed locations (also counts as adaptation)',
      'Post-harvest or cold-chain loss reduction with measured loss data (see also B6)',
    ],
    no: [
      'Routine maintenance or like-for-like equipment replacement',
      'Efficiency upgrades at coal-fired or fossil-extraction assets',
      'Informal or unsafe recycling, open burning, or incineration without energy recovery',
      '"Sustainable packaging" or "eco" claims without lifecycle or material data',
    ],
  },
  {
    id: 'B5',
    title: 'Climate adaptation and resilience for others (customers, supply chains, communities)',
    cat: 'MDB category: MDB adaptation methodology — all three steps must be shown',
    yes: [
      'Flood-, heat- or cyclone-resilient infrastructure, buildings or materials sold to customers',
      'Climate-risk information, early-warning or weather-advisory services',
      'Weather-index or parametric insurance, or finance tied to climate-risk reduction',
      'Water-efficient irrigation (drip, sprinkler) or water supply in water-stressed areas',
      'Cooling or cold chain that protects heat-vulnerable people, food or medicines',
    ],
    no: [
      "Resilience of the company's own sites only — good risk management, recorded in Section C, not a climate-positive business model",
      'General insurance, finance or infrastructure with no link to a documented climate vulnerability',
      'Activity in a location where no climate vulnerability has been established',
    ],
  },
  {
    id: 'B6',
    title: 'Climate-smart agriculture and climate-resilient livelihoods',
    cat: 'MDB category: Agriculture, forestry, land use and fisheries; adaptation',
    yes: [
      'Advisory or input businesses that measurably shift farmers to climate-smart practice — drip / micro-irrigation, heat- or drought-tolerant varieties, conservation agriculture, efficient fertiliser use, agroforestry — with countable beneficiaries',
      'Post-harvest loss reduction: drying, storage, aggregation, cold chain',
      'Weather-index insurance or climate advisory linked to smallholders in a documented climate-vulnerable geography',
      'Certified sustainable forestry (FSC or equivalent) and restoration of degraded land',
    ],
    no: [
      'Generic distribution of fertiliser, pesticide or seed with no climate-smart practice attached',
      'Farm credit or sourcing from smallholders with no resilience component',
      '"Organic" or "natural" labels alone',
      'Any expansion onto converted natural land (see A2 and A3)',
    ],
  },
];

export const MAT_B_EXAMPLES = [
  { sit: 'Auto-parts maker: 35% of revenue from EV traction-motor components', j: 'Material', m: true, why: 'Above 20% of revenue from an eligible B1 activity' },
  { sit: 'Same maker, EV pilot line at 3% of revenue with a plan to reach 20% by 2028', j: 'Incidental', m: false, why: 'Not material today — record as an opportunity for IRC' },
  { sit: 'Textile mill: rooftop solar and a renewable PPA supplying 30% of electricity', j: 'Material', m: true, why: 'Meets the 20%-of-load test for own operations (B2)' },
  { sit: 'Garment exporter: 50 kW solar on the office roof, about 2% of load', j: 'Incidental', m: false, why: 'Token installation; not part of the business model' },
  { sit: 'Agri platform: 60% of registered farmers use climate-smart advisory, with tracked adoption', j: 'Material', m: true, why: 'Core service with countable beneficiaries (B6)' },
  { sit: 'Food processor: organic product line at 5% of revenue', j: 'Incidental', m: false, why: 'Small share — and "organic" alone is not an eligible activity' },
  { sit: 'PET recycler: recycling is the whole business', j: 'Material', m: true, why: 'Core product line (B4)' },
  { sit: 'Engineering firm: one energy-efficiency retrofit in its own plant, no audited saving', j: 'Incidental', m: false, why: 'Not a business line, and no audited saving of 15% or more' },
];

export const MAT_C_EXAMPLES = [
  { sit: 'Dyeing unit: the only production site, borewell-dependent, district rated High for water scarcity', j: 'Material', m: true, why: 'Single site holding 100% of production; the business cannot readily replace it' },
  { sit: 'Distributor: one small depot (5% of throughput) in a High coastal-flood zone; main warehouses Low', j: 'Not material', m: false, why: 'Minor site — note it, but it does not drive the classification' },
  { sit: 'Garment factory: 70% of workers on non-air-cooled floors; district rated High for extreme heat', j: 'Material', m: true, why: 'Workforce exposure well above 20% (C1.4)' },
  { sit: 'IT services firm: office-based staff in a district rated High for extreme heat', j: 'Not material', m: false, why: 'Hazard present, but little sensitivity — indoor, air-conditioned work' },
  { sit: 'Auto-component maker: 60% of revenue from ICE-specific parts; key OEM customers shifting to EV within the investment horizon', j: 'Material', m: true, why: 'Transition exposure on most of revenue (C2.1, C2.5)' },
  { sit: 'Exporter: one EU buyer at 8% of revenue has asked for GHG data', j: 'Not material', m: false, why: 'Below 20% — monitor. It becomes material if EU buyers asking for climate data make up about 20% or more of revenue' },
  { sit: 'Agri-processor: 80% of produce from one rain-fed district rated High for water scarcity', j: 'Material', m: true, why: 'Concentrated, climate-sensitive sourcing (C1.2, C1.3)' },
  { sit: 'Manufacturer: diesel generator used under 2% of operating hours; grid for the rest', j: 'Not material', m: false, why: 'Small fossil dependence. By contrast, a coal boiler as the only process-heat source would be material (C2.2)' },
];

export const TRANS_WHEN_YES = [
  { q: 'C2.1', title: 'Sector in low-carbon technology transition', when: 'The core product or service sits in a sector that is actively shifting within the investment horizon — e.g. ICE auto parts, diesel equipment, cement, steel, aluminium, fertiliser, fossil-fuel services — and customers are already moving.', src: 'Sector table below; news on key customers’ EV or decarbonisation plans' },
  { q: 'C2.2', title: 'Dependence on fossil fuels or carbon-intensive energy', when: 'Coal, petcoke or furnace oil is the main process-heat source; or diesel supplies about 20% or more of power; or fossil energy is more than about 10% of operating costs.', src: 'Pollution-control-board consent orders (boiler fuel type); rating rationale; sector norms' },
  { q: 'C2.3', title: 'Climate-related regulation', when: 'A register item is likely to apply to this company within the horizon: CCTS notified sector {R4}, CBAM-scope goods exported to the EU {R1}, EUDR commodity to the EU {R2}, refrigerant phase-down {R9}, vehicle norms {R10}, central-bank rules for FIs {R7} {R8}. The test is likely application, not whether the rule exists.', src: 'Regulatory Reference Register; CBAM product (CN) code list; EUDR commodity annex; notified CCTS sectors' },
  { q: 'C2.4', title: 'EU or climate-committed buyer requirements', when: 'About 20% or more of revenue goes to EU buyers or brands with published climate targets that ask suppliers for data; or any buyer has already made climate data or targets a condition of orders.', src: 'Open Supply Hub and brands’ published supplier lists; SBTi Target Dashboard (does the buyer have a science-based target?); rating rationale for customer concentration', sbtiUrl: 'https://sciencebasedtargets.org/target-dashboard' },
  { q: 'C2.5', title: 'Technology substitution', when: 'About 20% or more of revenue comes from products likely to be displaced within the horizon — ICE-specific parts, diesel gensets, inefficient appliances or lighting, coal-related equipment.', src: 'Revenue by product (CIM, rating rationale); sector table below' },
];

export const TRANS_SECTOR_TABLE = [
  { canonical: 'Agriculture, Agri-processing & Food', sector: 'Agriculture, agri-processing & food', level: 'Medium', cls: 'M', drivers: 'EUDR for in-scope commodities to the EU {R2}; buyer carbon-footprint requests; fertiliser and fuel costs; inputs from CCTS sectors {R4}. High if EUDR commodities go to the EU.', qs: 'C2.3, C2.4', t2: 'Agriculture tab: AGR-D1, D2, D3, D4, D7, D10' },
  { canonical: 'Textiles, Apparel & Home Furnishings', sector: 'Textiles, apparel & home furnishings', level: 'Med–High', cls: 'MH', drivers: 'Brand decarbonisation and supplier-data requests; textiles now a CCTS sector {R4}; coal or petcoke boilers in wet processing.', qs: 'C2.2, C2.3, C2.4', t2: 'Textiles tab: TEX-D1, D2, D3, D4, D5, D10' },
  { canonical: 'Auto Components, Engineering & Metals', sector: 'Auto components, engineering & metals', level: 'High', cls: 'H', drivers: 'EV shift for ICE-specific parts (Low for powertrain-agnostic parts); CBAM on EU-bound steel and aluminium {R1}; CCTS aluminium, steel {R4}.', qs: 'C2.1, C2.3, C2.5', t2: 'Auto tab: AEM-D1, D2, D3, D4, D6, D7, D11' },
  { canonical: 'Renewables, EV, Recycling & Climate Tech', sector: 'Renewables, EV, recycling & climate tech', level: 'Low', cls: 'L', drivers: 'Low transition risk — the business benefits. Watch policy and subsidy dependence and technology-cost deflation instead.', qs: 'C2.3, C2.5 (policy, cost)', t2: 'Climate-tech tab: CLT-D1, D2, D3, D6, D7, D9' },
  { canonical: 'Chemicals & Specialty Chemicals', sector: 'Chemicals & specialty chemicals', level: 'Med–High', cls: 'MH', drivers: 'CCTS petrochemicals and chlor-alkali {R4}; CBAM fertiliser and hydrogen {R1}; fossil feedstock; F-gas phase-down {R9}.', qs: 'C2.1, C2.2, C2.3', t2: 'General tab: GEN-D1 to D5' },
  { canonical: 'Pharmaceuticals, API & Medical Devices', sector: 'Pharmaceuticals, API & medical devices', level: 'Low–Med', cls: 'LM', drivers: 'Energy and solvent costs; refrigerants {R9}; multinational customers’ supplier requirements.', qs: 'C2.2, C2.4', t2: 'General tab: GEN-D1, D4' },
  { canonical: 'Leather, Footwear & Accessories', sector: 'Leather, footwear & accessories', level: 'Medium', cls: 'M', drivers: 'EUDR for cattle hide (leather may leave scope) {R2}; brand requirements; coal or waste-fuel boilers.', qs: 'C2.2, C2.3, C2.4', t2: 'Textiles tab (footwear) or General tab' },
  { canonical: 'Electronics, Electricals & Solar Manufacturing', sector: 'Electronics, electricals & solar manufacturing', level: 'Low–Med', cls: 'LM', drivers: 'Substitution of inefficient products; SF6 {R9}; customer renewable-electricity requests.', qs: 'C2.4, C2.5', t2: 'Climate-tech tab: CLT-D2, D3, or General tab: GEN-D3' },
  { canonical: 'Logistics, Cold Chain & Warehousing', sector: 'Logistics, cold chain & warehousing', level: 'Medium', cls: 'M', drivers: 'Fleet emission norms and age limits {R10}; fuel costs; refrigerant phase-out {R9}; customers’ Scope 3 targets.', qs: 'C2.2, C2.3, C2.5', t2: 'General tab: GEN-D3, D4' },
  { canonical: 'Financial Intermediaries & NBFCs', sector: 'Financial intermediaries & NBFCs', level: 'Low–Med', cls: 'LM', drivers: 'Through the loan book: carbon-intensive borrowers, ICE asset finance; central-bank climate rules {R7} {R8}.', qs: 'C2.1, C2.3', t2: 'FI tab: FI-D1 to D6' },
  { canonical: 'General / Other — no sector tab', sector: 'Services, software & other', level: 'Low', cls: 'L', drivers: 'Mostly client requirements for supplier climate data.', qs: 'C2.4', t2: 'General tab: GEN-D1' },
];

export const TRANS_WORKED_EXAMPLES = [
  { sectors: ['Auto Components, Engineering & Metals'], sit: 'Auto-parts maker: 60% of revenue from ICE-specific parts; main OEM customers moving to EV within the 5-year tenor', ans: 'Yes', m: true, qs: 'C2.1, C2.5' },
  { sectors: ['Auto Components, Engineering & Metals'], sit: 'Auto-parts maker: 60% of revenue from powertrain-agnostic parts (brakes, chassis, seating)', ans: 'No', m: false, qs: 'C2.5 — not displaced by EVs' },
  { sectors: ['Textiles, Apparel & Home Furnishings'], sit: 'Textile mill: coal boiler is the only process-heat source; unit is in a CCTS-notified sector', ans: 'Yes', m: true, qs: 'C2.2, C2.3' },
  { sectors: ['Textiles, Apparel & Home Furnishings'], sit: 'Garment exporter: 45% of revenue from an EU brand with a science-based target that has asked for supplier Scope 1–2 data', ans: 'Yes', m: true, qs: 'C2.4' },
  { sectors: ['Textiles, Apparel & Home Furnishings'], sit: 'Garment maker: sells only to domestic retailers, grid-powered, no buyer requests', ans: 'No', m: false, qs: 'C2.2–C2.4' },
  { sectors: ['Auto Components, Engineering & Metals'], sit: 'Steel fabricator: 25% of output exported to the EU under CBAM-scope product codes', ans: 'Yes', m: true, qs: 'C2.3 {R1}' },
  { sectors: ['Agriculture, Agri-processing & Food'], sit: 'Agri-processor: exports coffee to the EU (in EUDR scope)', ans: 'Yes', m: true, qs: 'C2.3 {R2} — until plot-level traceability is shown' },
  { sectors: ['Agriculture, Agri-processing & Food'], sit: 'Cashew exporter to the EU (not an EUDR commodity), grid-powered', ans: 'No', m: false, qs: 'C2.3' },
  { sectors: ['Financial Intermediaries & NBFCs'], sit: 'NBFC: 30% of the book is ICE two-wheeler loans', ans: 'Yes', m: true, qs: 'C2.1 (above the 25% FI-D4 threshold in Tool 2)' },
];
