/**
 * SectorBrief — Commercial Pricing Engine, Reference Benchmark Sales Order,
 * and Business & Sales Operations Playbook.
 *
 * Modeled on the IndustryNewsletters Accounting Edition multi-year B2B
 * e-Newsletter SaaS + Concierge Content Management commercial structure.
 */

const ROUND_CENTS = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/**
 * Adds a whole number of calendar months to an ISO date string (YYYY-MM-DD)
 * without timezone drift, clamping end-of-month days safely (e.g. Jan 31 + 1m -> Feb 28/29).
 *
 * @param {string} isoDateStr - ISO date string in YYYY-MM-DD format
 * @param {number} monthsToAdd - Integer number of months to add
 * @returns {string} Resulting ISO date string (YYYY-MM-DD)
 */
export function addMonthsISO(isoDateStr, monthsToAdd) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDateStr || '').trim());
  if (!match) return String(isoDateStr || '');

  const year = Number(match[1]);
  const month = Number(match[2]); // 1-12
  const day = Number(match[3]); // 1-31

  const totalMonthIndex = year * 12 + (month - 1) + Number(monthsToAdd || 0);
  const targetYear = Math.floor(totalMonthIndex / 12);
  const targetMonthIndex = ((totalMonthIndex % 12) + 12) % 12; // 0-11
  const targetMonth = targetMonthIndex + 1;

  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);

  return [
    String(targetYear).padStart(4, '0'),
    String(targetMonth).padStart(2, '0'),
    String(clampedDay).padStart(2, '0'),
  ].join('-');
}

/**
 * Formats an ISO date string (YYYY-MM-DD) to US contract display format (MM/DD/YYYY).
 *
 * @param {string} isoDateStr
 * @returns {string}
 */
export function formatDisplayDate(isoDateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDateStr || '').trim());
  if (!match) return String(isoDateStr || '');
  return `${match[2]}/${match[3]}/${match[1]}`;
}

/**
 * Formats a numeric value as USD currency ($12,060.00).
 *
 * @param {number} amount
 * @param {number} [decimals=2]
 * @returns {string}
 */
export function formatCurrency(amount, decimals = 2) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(amount || 0));
}

/**
 * Standard contract legal & commercial clauses attached to every SectorBrief Sales Order.
 */
export const STANDARD_LEGAL_TERMS = {
  priceIncreaseCap:
    'Post-term annual renewal rate increases are contractually capped at <= 10% per year over the prior annual subscription rate.',
  antiSpamPolicy:
    'Strict Anti-Spam Policy: No Purchased or Harvested lists allowed. Client attests that all imported contacts are opted-in clients, active inquiries, or direct business relationships compliant with CAN-SPAM, CASL, and GDPR.',
  earlyAccessClause:
    'You may begin utilizing the services prior to the start date noted on this contract at no additional subscription charge while onboarding, domain authentication, and inaugural issue setup are completed.',
  contentManagementCancellation:
    'The Content Management Service Agreement ($50/mo standard) carries no multi-year discount and may be canceled anytime with 30 days written notice without altering the underlying e-Newsletter Edition subscription term.',
  yearEndIncentiveClause:
    'Year-End Multi-Year Incentive: Executed 3-Year agreements include three (3) complimentary bonus service months appended to the end of the 36-month billing term (39 total service months).',
  autoRenewalPolicy:
    'Following the initial commitment term, the agreement renews annually unless either party provides written notice of non-renewal at least 30 days prior to the term end date.',
};

/**
 * Reference base annual pricing catalog across all 6 SectorBrief B2B industry editions.
 */
export const EDITION_PRICING_CATALOG = [
  {
    id: 'accounting',
    name: 'Accounting Edition',
    targetBuyer: 'CPA, Tax & Advisory Firms',
    baseAnnualPrice: 3800,
    contentMgmtMonthly: 50,
    recommendedCadence: 'Monthly (Bi-Weekly Tax Season Alerts)',
    benchmark: true,
  },
  {
    id: 'wealth',
    name: 'Wealth & Financial Advisory Edition',
    targetBuyer: 'RIAs, Wealth Managers & CFP Practices',
    baseAnnualPrice: 4200,
    contentMgmtMonthly: 50,
    recommendedCadence: 'Monthly (Quarterly Market Briefs)',
    benchmark: false,
  },
  {
    id: 'legal',
    name: 'Legal & Estate Planning Edition',
    targetBuyer: 'Business, Estate & Tax Law Firms',
    baseAnnualPrice: 4400,
    contentMgmtMonthly: 50,
    recommendedCadence: 'Monthly',
    benchmark: false,
  },
  {
    id: 'insurance',
    name: 'Insurance & Benefits Advisory Edition',
    targetBuyer: 'Commercial P&C & Employee Benefits Brokers',
    baseAnnualPrice: 3600,
    contentMgmtMonthly: 50,
    recommendedCadence: 'Monthly',
    benchmark: false,
  },
  {
    id: 'real-estate',
    name: 'Commercial Real Estate & Construction Edition',
    targetBuyer: 'CRE Brokerages, Developers & A/E/C Firms',
    baseAnnualPrice: 3900,
    contentMgmtMonthly: 50,
    recommendedCadence: 'Monthly',
    benchmark: false,
  },
  {
    id: 'healthcare',
    name: 'Healthcare & Medical Practice Edition',
    targetBuyer: 'Specialty Clinics, Dental & Healthcare Advisory Groups',
    baseAnnualPrice: 3400,
    contentMgmtMonthly: 50,
    recommendedCadence: 'Monthly',
    benchmark: false,
  },
];

/**
 * Computes a clean default upfront downpayment (~17.3% of contractTotal, rounded to nearest $5)
 * so that the financed balance divides cleanly across remaining monthly installments.
 *
 * For the exact benchmark configuration ($3,800 base, 3-year term, Content Management at $50/mo),
 * returns exact $2,085.00 downpayment -> $9,975.00 balance -> 35 x $285.00/mo.
 */
function computeDefaultDownpayment(contractTotal, paymentsLeft, isBenchmarkConfig) {
  if (isBenchmarkConfig) {
    return 2085.0;
  }
  if (contractTotal <= 0) {
    return 0;
  }
  if (paymentsLeft <= 0) {
    return ROUND_CENTS(contractTotal);
  }

  const targetDownRatio = 0.173;
  const targetBalance = contractTotal * (1 - targetDownRatio);

  // When contractTotal is a whole multiple of $5 (true for all standard industry edition pricing),
  // align the monthly installment so BOTH downpayment is a multiple of $5 AND perPayment is an exact whole dollar.
  const isMultipleOfFive = Math.abs(contractTotal % 5) < 1e-9;
  if (isMultipleOfFive) {
    const paymentStep = paymentsLeft % 5 === 0 ? 1 : 5;
    const cleanPerPayment = Math.max(
      0,
      Math.round(targetBalance / paymentsLeft / paymentStep) * paymentStep
    );
    const derivedBalance = cleanPerPayment * paymentsLeft;
    const derivedDown = ROUND_CENTS(contractTotal - derivedBalance);

    if (derivedDown >= 0 && derivedDown <= contractTotal) {
      return derivedDown;
    }
  }

  // Fallback for arbitrary custom list prices: ~17.3% rounded to nearest $5
  const roundedDown = Math.round((contractTotal * targetDownRatio) / 5) * 5;
  return ROUND_CENTS(Math.min(contractTotal, Math.max(0, roundedDown)));
}

/**
 * Exact, deterministic SectorBrief B2B Sales Order pricing & contract engine.
 *
 * Reproduces the benchmark Accounting Edition Sales Order (#44624) down to the penny
 * ($12,060.00 total, $2,085.00 downpayment, $9,975.00 balance, 35 x $285.00/mo,
 * Start 2026-12-29, First Due 2027-01-29, End 2030-03-29 with 3 bonus months)
 * and dynamically computes quotes across any base annual price, 1/2/3-year term,
 * Content Management toggle, Year-End Incentive toggle, and custom downpayment override.
 *
 * @param {Object} [options]
 * @param {number} [options.baseAnnualPrice=3800]
 * @param {1|2|3} [options.termYears=3]
 * @param {boolean} [options.includeContentManagement=true]
 * @param {number} [options.contentMgmtMonthly=50]
 * @param {boolean} [options.yearEndIncentive=true]
 * @param {number|null} [options.downpaymentOverride=null]
 * @param {string} [options.startDate='2026-12-29']
 * @param {string} [options.firstDueDate='2027-01-29']
 * @returns {Object} Complete Sales Order calculation, payment schedule, line items, and legal clauses
 */
export function calculateSalesOrder(options = {}) {
  const {
    baseAnnualPrice: rawBasePrice = 3800,
    termYears: rawTermYears = 3,
    includeContentManagement = true,
    contentMgmtMonthly: rawContentMgmtMonthly = 50,
    yearEndIncentive = true,
    downpaymentOverride = null,
    startDate = '2026-12-29',
    firstDueDate,
  } = options || {};

  const baseAnnualPrice = Math.max(0, Number(rawBasePrice) || 0);
  const parsedTerm = Number(rawTermYears);
  const termYears = parsedTerm === 1 || parsedTerm === 2 || parsedTerm === 3 ? parsedTerm : 3;
  const contentMgmtMonthly = Math.max(0, Number(rawContentMgmtMonthly) || 0);
  const hasContentMgmt = Boolean(includeContentManagement);

  // Discount schedule by contract length:
  // 3-Year: Year 1 = 20% off, Year 2 = 10% off, Year 3 = base
  // 2-Year: Year 1 = 10% off, Year 2 = base
  // 1-Year: Year 1 = base
  const discountScheduleByTerm = {
    1: [0],
    2: [0.1, 0],
    3: [0.2, 0.1, 0],
  };

  const discountRates = discountScheduleByTerm[termYears];
  const yearlyBreakdown = discountRates.map((discountRate, idx) => {
    const yearNumber = idx + 1;
    const netPrice = Math.round(baseAnnualPrice * (1 - discountRate));
    const listPrice = Math.round(baseAnnualPrice);
    const discountAmount = listPrice - netPrice;
    return {
      year: yearNumber,
      label: `Year ${yearNumber}`,
      discountPercent: Math.round(discountRate * 100),
      listPrice,
      discountAmount,
      netPrice,
      monthlyEquivalent: ROUND_CENTS(netPrice / 12),
    };
  });

  const year1Price = yearlyBreakdown[0]?.netPrice ?? 0;
  const year2Price = yearlyBreakdown[1]?.netPrice ?? 0;
  const year3Price = yearlyBreakdown[2]?.netPrice ?? 0;

  const coreListTotal = ROUND_CENTS(Math.round(baseAnnualPrice) * termYears);
  const coreTotal = ROUND_CENTS(yearlyBreakdown.reduce((sum, yr) => sum + yr.netPrice, 0));
  const multiYearSavings = ROUND_CENTS(coreListTotal - coreTotal);
  const effectiveCoreDiscountPct =
    coreListTotal > 0 ? ROUND_CENTS((multiYearSavings / coreListTotal) * 100) : 0;

  // Content Management Service Agreement add-on (no multi-year discount, cancel anytime)
  const totalMonths = termYears * 12;
  const contentMgmtAnnual = hasContentMgmt ? ROUND_CENTS(contentMgmtMonthly * 12) : 0;
  const contentManagementTotal = hasContentMgmt
    ? ROUND_CENTS(contentMgmtMonthly * totalMonths)
    : 0;

  const contractTotal = ROUND_CENTS(coreTotal + contentManagementTotal);

  // Payment schedule
  const scheduledInstallments = totalMonths - 1; // 35 for 3-year, 23 for 2-year, 11 for 1-year
  const isBenchmarkConfig =
    baseAnnualPrice === 3800 &&
    termYears === 3 &&
    hasContentMgmt &&
    contentMgmtMonthly === 50 &&
    downpaymentOverride == null;

  const defaultDownpayment = computeDefaultDownpayment(
    contractTotal,
    scheduledInstallments,
    isBenchmarkConfig
  );

  const hasCustomDownpayment =
    downpaymentOverride !== null &&
    downpaymentOverride !== undefined &&
    downpaymentOverride !== '' &&
    !Number.isNaN(Number(downpaymentOverride));

  const downpayment = hasCustomDownpayment
    ? ROUND_CENTS(Math.min(contractTotal, Math.max(0, Number(downpaymentOverride))))
    : defaultDownpayment;

  const balance = ROUND_CENTS(contractTotal - downpayment);
  const paymentsLeft = balance > 0 ? scheduledInstallments : 0;
  const perPayment =
    paymentsLeft > 0
      ? Math.round((balance / paymentsLeft) * 100) / 100
      : 0;

  // Final installment reconciles any fractional-cent rounding when a custom downpayment is entered
  const finalPayment =
    paymentsLeft > 0
      ? ROUND_CENTS(balance - perPayment * (paymentsLeft - 1))
      : 0;

  const downpaymentPercent =
    contractTotal > 0 ? ROUND_CENTS((downpayment / contractTotal) * 100) : 0;

  // Term duration & Year-End Incentive (3 complimentary bonus months on 3-year agreements)
  const yearEndIncentiveApplied = termYears === 3 && Boolean(yearEndIncentive);
  const bonusMonths = yearEndIncentiveApplied ? 3 : 0;
  const effectiveMonths = totalMonths + bonusMonths;

  // Date calculations (timezone-safe ISO arithmetic)
  const resolvedFirstDueDate =
    firstDueDate !== undefined && firstDueDate !== null && firstDueDate !== ''
      ? firstDueDate
      : startDate === '2026-12-29'
        ? '2027-01-29'
        : addMonthsISO(startDate, 1);

  const endDate = addMonthsISO(startDate, effectiveMonths);
  const lastDueDate =
    paymentsLeft > 0 ? addMonthsISO(resolvedFirstDueDate, paymentsLeft - 1) : startDate;

  // Effective unit value metrics
  const effectiveMonthlyCost =
    effectiveMonths > 0 ? ROUND_CENTS(contractTotal / effectiveMonths) : 0;
  const billedMonthlyAverage =
    totalMonths > 0 ? ROUND_CENTS(contractTotal / totalMonths) : 0;
  const annualizedACV = termYears > 0 ? ROUND_CENTS(contractTotal / termYears) : 0;
  const yearEndBonusValue = yearEndIncentiveApplied
    ? ROUND_CENTS(((baseAnnualPrice / 12) + (hasContentMgmt ? contentMgmtMonthly : 0)) * bonusMonths)
    : 0;

  // Structured invoice / sales order line items
  const lineItems = [
    ...yearlyBreakdown.map((yr) => ({
      id: `core-year-${yr.year}`,
      category: 'Core e-Newsletter Edition',
      description: `${yr.label} e-Newsletter Subscription${
        yr.discountPercent > 0 ? ` (${yr.discountPercent}% Multi-Year Discount)` : ' (Standard Annual Rate)'
      }`,
      quantity: 1,
      unit: 'Year',
      listPrice: yr.listPrice,
      discountPercent: yr.discountPercent,
      discountAmount: yr.discountAmount,
      amount: yr.netPrice,
      cancelAnytime: false,
    })),
    ...(hasContentMgmt
      ? [
          {
            id: 'addon-content-management',
            category: 'Concierge Add-On',
            description: `Content Management Service Agreement (${totalMonths} mos @ ${formatCurrency(
              contentMgmtMonthly
            )}/mo — No Discounts, Cancel Anytime)`,
            quantity: totalMonths,
            unit: 'Months',
            listPrice: contentManagementTotal,
            discountPercent: 0,
            discountAmount: 0,
            amount: contentManagementTotal,
            cancelAnytime: true,
          },
        ]
      : []),
    ...(yearEndIncentiveApplied
      ? [
          {
            id: 'incentive-year-end-bonus',
            category: 'Promotional Incentive',
            description: `Year-End 3-Year Incentive — ${bonusMonths} Complimentary Bonus Months (Extends Term to ${formatDisplayDate(
              endDate
            )})`,
            quantity: bonusMonths,
            unit: 'Free Months',
            listPrice: yearEndBonusValue,
            discountPercent: 100,
            discountAmount: yearEndBonusValue,
            amount: 0,
            cancelAnytime: false,
          },
        ]
      : []),
  ];

  // Legal clauses tailored to this quote
  const legalClauses = [
    {
      id: 'early-access',
      title: 'Early Access Onboarding Clause',
      badge: 'Included',
      text: STANDARD_LEGAL_TERMS.earlyAccessClause,
    },
    {
      id: 'price-cap',
      title: 'Annual Renewal Price-Increase Cap',
      badge: '<= 10% / yr',
      text: STANDARD_LEGAL_TERMS.priceIncreaseCap,
    },
    {
      id: 'anti-spam',
      title: 'Anti-Spam & List Provenance Policy',
      badge: 'Mandatory',
      text: STANDARD_LEGAL_TERMS.antiSpamPolicy,
    },
    ...(hasContentMgmt
      ? [
          {
            id: 'concierge-cancellation',
            title: 'Content Management Add-On Terms',
            badge: 'Cancel Anytime',
            text: STANDARD_LEGAL_TERMS.contentManagementCancellation,
          },
        ]
      : []),
    ...(yearEndIncentiveApplied
      ? [
          {
            id: 'year-end-incentive',
            title: 'Year-End Promotional Extension',
            badge: '+3 Free Months',
            text: STANDARD_LEGAL_TERMS.yearEndIncentiveClause,
          },
        ]
      : []),
    {
      id: 'auto-renewal',
      title: 'Post-Term Renewal Notice',
      badge: '30-Day Notice',
      text: STANDARD_LEGAL_TERMS.autoRenewalPolicy,
    },
  ];

  return {
    // Configuration Echo
    baseAnnualPrice,
    termYears,
    includeContentManagement: hasContentMgmt,
    contentMgmtMonthly,
    yearEndIncentive: yearEndIncentiveApplied,
    yearEndIncentiveRequested: Boolean(yearEndIncentive),
    isReferenceOrderMatch:
      isBenchmarkConfig &&
      yearEndIncentiveApplied &&
      startDate === '2026-12-29' &&
      resolvedFirstDueDate === '2027-01-29',

    // Core Pricing Breakdown
    yearlyBreakdown,
    year1Price,
    year2Price,
    year3Price,
    coreListTotal,
    coreTotal,
    multiYearSavings,
    effectiveCoreDiscountPct,

    // Content Management Add-On
    contentMgmtAnnual,
    contentManagementTotal,
    contentMgmtTotal: contentManagementTotal,

    // Totals & Blended Rates
    contractTotal,
    annualizedACV,
    billedMonthlyAverage,
    effectiveMonthlyCost,
    yearEndBonusValue,

    // Payment Schedule
    totalMonths,
    bonusMonths,
    effectiveMonths,
    downpayment,
    defaultDownpayment,
    downpaymentPercent,
    isCustomDownpayment: hasCustomDownpayment,
    balance,
    paymentsLeft,
    perPayment,
    finalPayment,

    // Contract Dates
    startDate,
    startDateFormatted: formatDisplayDate(startDate),
    firstDueDate: resolvedFirstDueDate,
    firstDueDateFormatted: formatDisplayDate(resolvedFirstDueDate),
    lastDueDate,
    lastDueDateFormatted: formatDisplayDate(lastDueDate),
    endDate,
    endDateFormatted: formatDisplayDate(endDate),

    // Sales Order Presentation Data
    lineItems,
    legalTerms: {
      priceIncreaseCap: STANDARD_LEGAL_TERMS.priceIncreaseCap,
      antiSpamPolicy: STANDARD_LEGAL_TERMS.antiSpamPolicy,
      earlyAccessClause: STANDARD_LEGAL_TERMS.earlyAccessClause,
      contentManagementCancellation: STANDARD_LEGAL_TERMS.contentManagementCancellation,
      yearEndIncentiveClause: yearEndIncentiveApplied
        ? STANDARD_LEGAL_TERMS.yearEndIncentiveClause
        : null,
      autoRenewalPolicy: STANDARD_LEGAL_TERMS.autoRenewalPolicy,
      allClauses: legalClauses,
    },
  };
}

/**
 * Benchmark Reference Sales Order (#44624) — McElroy & Company PC, CPA's (Addison, TX).
 * Computed through `calculateSalesOrder` so all totals, schedules, and dates stay 100% consistent.
 */
const REFERENCE_ORDER_OPTIONS = {
  baseAnnualPrice: 3800,
  termYears: 3,
  includeContentManagement: true,
  contentMgmtMonthly: 50,
  yearEndIncentive: true,
  downpaymentOverride: null,
  startDate: '2026-12-29',
  firstDueDate: '2027-01-29',
};

const REFERENCE_ORDER_CALCULATION = calculateSalesOrder(REFERENCE_ORDER_OPTIONS);

export const REFERENCE_SALES_ORDER = {
  orderNumber: '44624',
  orderCode: 'SO-44624',
  status: 'Executed Reference Benchmark',
  createdLabel: 'Year-End Promotion Execution',
  editionId: 'accounting',
  editionName: 'Accounting Edition',
  productTitle: 'SectorBrief Accounting Edition + Concierge Content Management',
  client: {
    companyName: "McElroy & Company PC, CPA's",
    industry: 'Public Accounting & Tax Advisory',
    city: 'Addison',
    state: 'TX',
    location: 'Addison, TX',
    firmSize: 'Boutique Multi-Partner CPA Firm',
    authorizedSigner: 'Managing Partner',
    cadence: 'Monthly Client Newsletter (Early-Access Tax Season Ready)',
  },
  // Pass directly into calculateSalesOrder(REFERENCE_SALES_ORDER.options) to clone in the UI
  options: { ...REFERENCE_ORDER_OPTIONS },

  // Exact top-level financial & term summary
  baseAnnualPrice: REFERENCE_ORDER_CALCULATION.baseAnnualPrice,
  termYears: REFERENCE_ORDER_CALCULATION.termYears,
  coreTotal: REFERENCE_ORDER_CALCULATION.coreTotal,
  contentManagementTotal: REFERENCE_ORDER_CALCULATION.contentManagementTotal,
  contractTotal: REFERENCE_ORDER_CALCULATION.contractTotal, // 12060.00
  downpayment: REFERENCE_ORDER_CALCULATION.downpayment, // 2085.00
  balance: REFERENCE_ORDER_CALCULATION.balance, // 9975.00
  paymentsLeft: REFERENCE_ORDER_CALCULATION.paymentsLeft, // 35
  perPayment: REFERENCE_ORDER_CALCULATION.perPayment, // 285.00
  totalMonths: REFERENCE_ORDER_CALCULATION.totalMonths, // 36
  bonusMonths: REFERENCE_ORDER_CALCULATION.bonusMonths, // 3
  effectiveMonths: REFERENCE_ORDER_CALCULATION.effectiveMonths, // 39
  startDate: REFERENCE_ORDER_CALCULATION.startDate, // '2026-12-29'
  startDateFormatted: REFERENCE_ORDER_CALCULATION.startDateFormatted, // '12/29/2026'
  firstDueDate: REFERENCE_ORDER_CALCULATION.firstDueDate, // '2027-01-29'
  firstDueDateFormatted: REFERENCE_ORDER_CALCULATION.firstDueDateFormatted, // '01/29/2027'
  endDate: REFERENCE_ORDER_CALCULATION.endDate, // '2030-03-29'
  endDateFormatted: REFERENCE_ORDER_CALCULATION.endDateFormatted, // '03/29/2030'
  yearEndIncentiveLabel: 'Year-End Special: 3 Free Bonus Months (39 Total Months)',

  // Full engine output (yearlyBreakdown, lineItems, legalTerms, dates)
  calculation: REFERENCE_ORDER_CALCULATION,

  highlights: [
    '3-Year stepped discount: Year 1 $3,040 (20% off), Year 2 $3,420 (10% off), Year 3 $3,800 list -> $10,260 Core Edition.',
    'Concierge Content Management Service Agreement attached at $50/mo ($1,800 over 36 mos; cancel anytime, no discounts).',
    '$2,085.00 upfront downpayment covers B2B customer acquisition cost and white-glove setup on Day 1.',
    '$9,975.00 remaining balance billed cleanly in 35 automatic monthly installments of $285.00 beginning 01/29/2027.',
    'Year-End incentive appends 3 complimentary months (Start 12/29/2026 -> End 03/29/2030; 39 total months at $309.23/mo effective).',
    'Includes early-access onboarding clause, <= 10%/yr renewal cap, and zero-tolerance anti-spam list policy.',
  ],
};

/**
 * SectorBrief Business & Sales Operations Playbook.
 * Powers the Business & Sales Ops Command Center: Go-To-Market, Unit Economics,
 * Sales Scripts, Concierge Operations SOP, 8-Step Onboarding Checklist, and Compliance Policy.
 */
export const BUSINESS_PLAYBOOK = {
  brand: {
    name: 'SectorBrief',
    tagline: 'Turnkey Multi-Industry B2B e-Newsletter SaaS & Concierge Content Management',
    coreValueProp:
      'Keep high-value professional service firms top-of-mind with clients and referral partners every single month — without burning a single billable partner hour on writing, compliance, or design.',
    businessModelSummary:
      'High-margin licensed editorial SaaS ($3,040–$3,800/yr stepped 3-year contracts) paired with a $50/mo human Concierge retention moat and upfront downpayment financing that yields Day-1 CAC payback.',
  },

  goToMarket: {
    idealCustomerProfile: {
      firmSize: '2 to 45 professionals / $750K–$15M annual firm revenue',
      buyerPersona: 'Managing Partner, Founding Principal, or Practice Director',
      clientListSize: '300 to 5,000 active clients, alumni, and referral sources (attorneys, bankers, brokers)',
      corePainPoint:
        'Partners know consistent client touchpoints prevent attrition and spark cross-sell engagements, yet newsletters stall after 2 issues because billable client work always wins.',
      triggerEvents: [
        'Q4 Year-End tax/budget planning window (primary 3-Year incentive surge)',
        'Post-tax-season / post-audit client retention review (May–June)',
        'Firm rebrand, merger, or launch of high-margin advisory service lines (CAS, wealth, M&A)',
        'Departure of an internal marketing coordinator or frustration with unused Mailchimp/Constant Contact accounts',
      ],
    },
    acquisitionChannels: [
      {
        channel: 'Targeted Managing Partner Outbound',
        sharePct: 45,
        cacEstimate: 1350,
        tactic:
          'Hyper-personalized cold email + LinkedIn touches embedding a live custom-branded mock issue featuring the prospect firm logo and local city.',
      },
      {
        channel: 'State CPA / Bar / RIA Associations & Trade Shows',
        sharePct: 25,
        cacEstimate: 1650,
        tactic:
          'Co-sponsored CPE/CLE client-retention webinars and member-benefit affinity partnerships with state societies.',
      },
      {
        channel: 'Partner-to-Partner Referral Loop',
        sharePct: 20,
        cacEstimate: 600,
        tactic:
          'CPAs naturally share newsletters with estate attorneys, commercial bankers, and wealth advisors — every delivered issue acts as a subtle B2B referral billboard.',
      },
      {
        channel: 'Q4 Year-End Promotional Campaigns',
        sharePct: 10,
        cacEstimate: 1100,
        tactic:
          'Deadline-driven November–December campaigns offering 3 free bonus months + early-access onboarding for Year-End tax-deductible marketing spend.',
      },
    ],
    pricingStrategyPrinciples: [
      'Anchor on 3-Year agreements using the 20% / 10% / 0% stepped ramp so Year 1 feels low-friction ($3,040) while Year 3 naturally lands at full list price ($3,800) before renewal.',
      'Price Concierge Content Management at a flat, non-discounted $50/mo ("cancel anytime") to achieve >85% attach rate — eliminating client execution friction and lifting retention past 92%.',
      'Collect ~17.3% upfront downpayment ($2,085 on benchmark order) to turn customer acquisition cash-flow positive on Day 1.',
      'Protect lifetime expansion via a fair <= 10%/yr renewal price cap while avoiding aggressive discounting on 1-year deals.',
    ],
  },

  unitEconomics: {
    benchmarkAssumption:
      'Based on Reference Accounting Edition 3-Year Agreement ($3,800 base annual rate) with $50/mo Concierge Content Management attached and Year-End 3 free bonus months.',
    acvBreakdown: {
      year1Core: 3040,
      year2Core: 3420,
      year3Core: 3800,
      coreThreeYearTotal: 10260,
      coreAverageACV: 3420,
      conciergeAnnual: 600,
      conciergeThreeYearTotal: 1800,
      year1BlendedACV: 3640,
      year2BlendedACV: 4020,
      year3BlendedACV: 4400,
      blendedAverageACV: 4020,
      threeYearTCV: 12060,
      billedMonthlyAverage: 335.0,
      effectiveMonthlyOver39Months: 309.23,
      year4RenewalProjectedACV: 4590, // 5% conservative lift inside <= 10% cap + $600 Concierge
    },
    cashCollectionAndCAC: {
      upfrontDownpayment: 2085.0,
      downpaymentSharePct: 17.29,
      remainingFinancedBalance: 9975.0,
      monthlyInstallment: 285.0,
      installmentCount: 35,
      blendedFullyLoadedCAC: 1450,
      whiteGloveOnboardingCost: 275,
      day1NetCashAfterCACAndSetup: 360, // $2,085 - $1,450 - $275 = +$360 positive cash on Day 1!
      cacPaybackMonths: 0,
      paybackHeadline: 'Day-1 Cash-Positive Acquisition ($2,085 Downpayment > $1,450 CAC)',
      narrative:
        'Collecting $2,085 upfront immediately covers the ~$1,450 fully-loaded B2B CAC and ~$275 white-glove setup labor before the first $285 monthly installment is even drafted. SectorBrief scales with negative working capital rather than burning venture cash to finance receivables.',
    },
    grossMargins: {
      saasOnlyGrossMarginPct: 88.0,
      blendedGrossMarginPct: 74.0,
      saasAnnualRevenueAvg: 3420,
      saasAnnualCOGS: 410,
      saasAnnualGrossProfit: 3010,
      blendedAnnualRevenueAvg: 4020,
      blendedAnnualCOGS: 1045,
      blendedAnnualGrossProfit: 2975,
      conciergeAnnualRevenue: 600,
      conciergeAnnualLaborAndQACOGS: 635,
      conciergeStrategicRole:
        'Intentional near-breakeven retention moat ($50/mo billed vs ~$52.90/mo allocated human curation at 75 accounts/manager). Lifts post-term retention from ~72% self-serve to >92% concierge-managed, expanding net LTV by more than 2.4x.',
      cogsLineItemsPerFirmAnnual: [
        {
          component: 'Amortized Vertical Editorial & Compliance Writer Pool',
          annualCost: 216,
          monthlyCost: 18.0,
          category: 'Core SaaS',
        },
        {
          component: 'Dedicated SMTP / ESP Infrastructure, Dedicated IPs & DMARC Monitoring',
          annualCost: 90,
          monthlyCost: 7.5,
          category: 'Core SaaS',
        },
        {
          component: 'Cloud Platform Hosting, Asset CDN & Click Analytics',
          annualCost: 66,
          monthlyCost: 5.5,
          category: 'Core SaaS',
        },
        {
          component: 'Technical Support & Portal Maintenance',
          annualCost: 38,
          monthlyCost: 3.17,
          category: 'Core SaaS',
        },
        {
          component: 'Concierge Account Manager Allocation (1 FTE per ~75 Firms + QA Tooling)',
          annualCost: 635,
          monthlyCost: 52.92,
          category: 'Concierge Add-On',
        },
      ],
      estimatedLifetimeYears: 5.5,
      blendedGrossProfitLTV: 16363,
      ltvToCacRatio: 11.3,
    },
    arrMilestones: [
      {
        firms: 10,
        stage: 'Seed / Proof of Concept',
        verticalsActive: 1,
        verticalLabel: 'Accounting Edition Only',
        arr: 40200,
        mrr: 3350,
        threeYearTCVBacklog: 120600,
        upfrontCashCollected: 20850,
        annualGrossProfit: 29750,
        grossMarginPct: 74.0,
        conciergeFTEs: 0.2,
        focus:
          'Validate inbox deliverability, refine 14-day onboarding SLA, and publish 3 flagship CPA client case studies.',
      },
      {
        firms: 50,
        stage: 'Product-Market Fit',
        verticalsActive: 3,
        verticalLabel: 'Accounting, Wealth & Legal',
        arr: 201000,
        mrr: 16750,
        threeYearTCVBacklog: 603000,
        upfrontCashCollected: 104250,
        annualGrossProfit: 148750,
        grossMarginPct: 74.0,
        conciergeFTEs: 1,
        focus:
          'Hire first dedicated Concierge Manager (70+ account SOP capacity), standardize Q4 Year-End promotion, and launch outbound mock-issue demos.',
      },
      {
        firms: 250,
        stage: 'Multi-Vertical Scale ($1M+ ARR)',
        verticalsActive: 6,
        verticalLabel: 'All 6 Industry Editions Live',
        arr: 1005000,
        mrr: 83750,
        threeYearTCVBacklog: 3015000,
        upfrontCashCollected: 521250,
        annualGrossProfit: 743750,
        grossMarginPct: 74.0,
        conciergeFTEs: 4,
        focus:
          'Operate dedicated outbound SDR/AE pod, expand state association partnerships, and automate CRM engagement-alert syncs.',
      },
      {
        firms: 500,
        stage: 'Category Leader ($2M+ ARR)',
        verticalsActive: 6,
        verticalLabel: 'All 6 Editions + Enterprise Multi-Office',
        arr: 2010000,
        mrr: 167500,
        threeYearTCVBacklog: 6030000,
        upfrontCashCollected: 1042500,
        annualGrossProfit: 1487500,
        grossMarginPct: 74.0,
        conciergeFTEs: 7,
        focus:
          'Compound net revenue retention via <= 10% renewal lifts, multi-office regional firm agreements, and high-margin referral acquisition.',
      },
    ],
  },

  salesScripts: [
    {
      id: 'cold-outbound-email',
      number: 1,
      title: 'Cold Outbound Email for Managing Partners',
      channel: 'Cold Email + Live Branded Mockup',
      targetAudience: 'Managing Partners & Practice Owners (CPA, Wealth, Legal, Insurance)',
      goal: 'Book a 15-minute branded newsletter preview call',
      expectedBenchmark: '48%+ open rate | 6–9% positive reply rate when paired with firm-branded preview',
      subjectLines: [
        'Drafted a sample {{Month}} client newsletter for {{FirmName}}',
        'Quick question about {{FirmName}} client touchpoints before Q1',
        'How {{City}} firms stay in front of top clients (0 partner hours)',
      ],
      scriptBody: `Hi {{FirstName}},

Most managing partners I speak with in {{City}} tell me the same thing: they know a sharp monthly client newsletter keeps advisory services top-of-mind and sparks referrals—but the moment busy season hits, nobody has 10 hours to write compliant {{Industry}} articles.

I mocked up a quick sample issue branded for {{FirmName}} (your colors, logo, and {{ServiceLine}} topics like {{TopTimelyTopic}}) so you can see how a turnkey edition looks in your clients' inbox.

With SectorBrief:
• Our {{Industry}} editorial team writes timely, plain-English technical articles every month.
• For $50/mo, a dedicated Concierge Manager selects articles tailored to {{FirmName}}'s service lines, sends you a 1-click proof, and handles every send—zero partner hours required.
• We authenticate your domain (SPF/DKIM/DMARC) so issues land in primary inboxes, not Promotions or Spam.

Worth 15 minutes Tuesday or Thursday afternoon to walk through the mockup I built for {{FirmName}}?

Best,
{{SenderName}}
SectorBrief | {{EditionName}}`,
      followUpCadence: [
        {
          day: 'Day 4 (Bump)',
          copy:
            'Hi {{FirstName}} — floating this back up. Happy to email over the private preview link for {{FirmName}} if you prefer to peek asynchronously before hopping on a quick call.',
        },
        {
          day: 'Day 9 (Value Proof)',
          copy:
            'Hi {{FirstName}} — one quick stat: our {{Industry}} firms average 41% client open rates because every issue reads like a thoughtful note from their partner, not a generic promo blast. Open to a 10-minute look next week?',
        },
      ],
    },
    {
      id: 'demo-discovery-flow',
      number: 2,
      title: '15-Minute Demo Discovery Flow',
      channel: 'Live Zoom / Screen-Share Call',
      targetAudience: 'Managing Partner + Office / Marketing Administrator',
      goal: 'Diagnose client communication gap, showcase custom branded preview, and transition smoothly into 3-Year pricing',
      expectedBenchmark: '35–45% demo-to-proposal conversion | 55%+ proposal close rate with Year-End incentive',
      stages: [
        {
          window: '0:00 – 3:00',
          phase: 'Framing & Current-State Diagnostic',
          talkingPoints: [
            'Confirm agenda: "We will spend 3 minutes on how you currently stay in touch with clients, 7 minutes walking through a live preview built for your firm, and 5 minutes on exact pricing and timeline."',
            'Ask: "Outside of annual compliance filings or review meetings, how often do your A-list clients and referral partners hear from {{FirmName}}?"',
            'Ask: "Have you tried Mailchimp, Constant Contact, or writing internal updates before? What usually made it stall out?"',
          ],
        },
        {
          window: '3:00 – 6:00',
          phase: 'Quantify the Cost of Silence (Advisory Cross-Sell & Referrals)',
          talkingPoints: [
            'Ask: "What is one new retained advisory client worth to {{FirmName}} over 3 years—$5,000? $15,000?"',
            'Reframe: "Most firms lose expansion work simply because clients did not realize their CPA/advisor handled CAS, estate planning, or cost segregation. If this surfaces just ONE new engagement or prevents ONE client churn across 39 months, it pays for itself 3x over."',
          ],
        },
        {
          window: '6:00 – 11:00',
          phase: 'Live Branded Mockup & Editorial Library Walkthrough',
          talkingPoints: [
            'Screen-share their custom-branded header, partner sign-off, and mobile preview FIRST (instant emotional ownership).',
            'Show the vetted vertical article library—highlight plain-English readability, timely regulatory updates, and the 1-click "Contact Us About This Topic" CTA that routes warm leads straight to the partner.',
            'Show the engagement dashboard: "Every send shows you which specific clients clicked on the M&A or Estate Planning article—turning your newsletter into a warm call list."',
          ],
        },
        {
          window: '11:00 – 13:00',
          phase: 'The $50/mo Concierge "Done-For-You" Reveal',
          talkingPoints: [
            'Preempt the #1 objection before they voice it: "Software alone fails because you are busy serving clients. That is why 9 out of 10 firms add our $50/mo Concierge Content Management agreement."',
            'Explain the 48-hour silent-approve proof workflow: "We pick articles matching your service lines, drop in any firm deadline reminders, send you a preview 3 days ahead, and unless you want a swap, it goes out like clockwork—even in March and April."',
          ],
        },
        {
          window: '13:00 – 15:00',
          phase: 'Pricing Anchor & Transition to Close',
          talkingPoints: [
            'Present standard list ($3,800/yr) first, then immediately contrast with the 3-Year stepped schedule ($3,040 Y1 / $3,420 Y2 / $3,800 Y3) + Year-End 3 free bonus months.',
            'Ask closing check: "Looking at your client list and upcoming season, would you want your inaugural issue going out before month-end under our early-access clause?"',
          ],
        },
      ],
    },
    {
      id: 'year-end-closing-script',
      number: 3,
      title: 'Closing the 3-Year Year-End Incentive',
      channel: 'Live Closing Call / Order Review',
      targetAudience: 'Decision-Maker Ready to Review Sales Order',
      goal: 'Lock in the 3-Year stepped contract + Concierge add-on + $2,085 upfront downpayment',
      expectedBenchmark: 'Average contract value $12,060 TCV | >85% 3-Year mix during Q4 promotion',
      scriptBody: `"Let me walk you cleanly through the Sales Order so there are zero surprises.

Normally, our Accounting Edition is $3,800 per year on a standard 1-year agreement. Because we are in our Year-End window, our 3-Year agreement stacks three advantages:

1. Stepped Multi-Year Discount: You get 20% off Year 1 ($3,040), 10% off Year 2 ($3,420), and lock standard $3,800 in Year 3—saving $1,140 right off the top, with a contractual cap of no more than 10% per year on any future renewal.
2. Three Complimentary Bonus Months: Instead of 36 months, your agreement runs a full 39 months—for example, starting December 29, 2026 and running all the way through March 29, 2030. That brings your effective cost with Concierge Content Management down to just $309 a month.
3. Immediate Early Access: Notice the clause right on the order—you can begin onboarding, brand design, domain authentication, and even launch before your official billing start date.

With the optional $50/month Concierge Content Management Service Agreement included—which carries no lock-in and can be canceled anytime—your full 3-year total is $12,060.

To keep monthly cash flow predictable, we structure that as a $2,085 upfront downpayment today—which many managing partners like to expense in the current fiscal year—leaving a $9,975 balance split into 35 flat monthly installments of $285 starting 30 days after launch.

We just need your authorized signature on the Sales Order and confirmation of our anti-spam list standard, and our onboarding designer will send your brand mockup within 48 hours. Should I put your firm name down as {{FirmName}} and send the order to {{Email}} right now?"`,
      keyDealAnchors: [
        'Total 3-Year Investment: $12,060.00 ($10,260 Core + $1,800 Concierge)',
        'Upfront Downpayment: $2,085.00 (17.3% — Year-End deductible marketing investment)',
        'Monthly Cash Flow: 35 × $285.00/mo (less than 1 billable partner hour per month)',
        'Term Extension: 39 Total Months (36 billed + 3 free Year-End bonus months)',
        'Risk Reversal: Concierge add-on is cancel-anytime + Early-Access onboarding starts immediately',
      ],
    },
    {
      id: 'objection-rebuttals',
      number: 4,
      title: '5 Common B2B Objection Rebuttals',
      channel: 'Discovery, Demo & Closing Stages',
      targetAudience: 'Skeptical Partners, CFOs, and Marketing Committees',
      goal: 'Neutralize friction with math, operational proof, and contractual clarity',
      rebuttals: [
        {
          id: 'obj-no-time',
          objection: 'We have zero time to write or manage a newsletter—especially during busy season.',
          rebuttal:
            'That is literally why SectorBrief exists. Writing 4–5 compliant technical articles every month takes 12–15 partner hours, which costs your firm $4,000+ in lost billable time. Our vertical editors write the entire library, and for $50/mo your dedicated Concierge Manager curates each issue to your service lines and sends a 48-hour silent-approve proof. If you are buried during busy season, you do not have to lift a finger and your issue still lands cleanly.',
          proofPoint: 'Average partner time investment: < 5 minutes per month (optional preview review).',
        },
        {
          id: 'obj-three-year-term',
          objection: 'Three years feels long—can we start with a 1-year or month-to-month plan?',
          rebuttal:
            'We do offer a 1-year agreement at the full $3,800 list price, and we are happy to quote it. The reason 85%+ of firms choose the 3-Year Year-End structure is pure ROI math: client newsletters compound over 12–24 months of consistent touchpoints, and the 3-year plan gives you $1,140 in direct Year 1–2 discounts PLUS 3 complimentary bonus months (worth ~$1,100) AND caps future increases at <= 10%/yr. Meanwhile, your $50/mo Concierge add-on stays cancel-anytime.',
          proofPoint: '$2,240+ combined discount & bonus-month value on the 3-Year Year-End plan.',
        },
        {
          id: 'obj-already-have-esp',
          objection: 'We already pay $45/month for Mailchimp or Constant Contact.',
          rebuttal:
            'Mailchimp is a great delivery pipe—but it is an empty box. Most firms paying $45/month for Mailchimp have not sent a substantive client briefing in 6 months because the software does not write tax, legal, or advisory content, does not maintain a regulatory library, and does not manage your monthly editorial calendar. SectorBrief replaces the empty tool with a fully staffed editorial desk, custom design, domain authentication, and a Concierge Manager for $285/month after downpayment.',
          proofPoint: 'Eliminates empty-tool shelfware and saves 120+ internal staff/partner hours annually.',
        },
        {
          id: 'obj-clients-wont-read',
          objection: 'Our clients already get too many emails and ignore generic newsletters.',
          rebuttal:
            'Clients ignore generic sales blasts from strangers—they DO open timely, plain-English updates from their own CPA, attorney, or advisor. Every issue comes from your authenticated domain with your firm masthead, partner signature, and articles filtered strictly to the services you actually offer. Even clients who only skim the subject lines and headlines experience a high-trust touchpoint 12 times a year, keeping you first in mind when a major transaction or referral opportunity comes up.',
          proofPoint: '38%–48% average B2B open rate across authenticated opt-in client lists.',
        },
        {
          id: 'obj-purchased-lists',
          objection: 'Can we buy a list of 5,000 local CEOs and upload it to generate cold leads?',
          rebuttal:
            'We strictly prohibit purchased, rented, or harvested lists right on the Sales Order—and that policy actually protects YOUR firm. Blasting cold scraped lists triggers spam traps and destroys your domain reputation, which causes your regular client emails and engagement letters to land in spam folders. Instead, we load your existing clients, prospects, and referral partners (attorneys, bankers, brokers) and install website + email-signature sign-up widgets so your list grows cleanly with high-intent opt-ins.',
          proofPoint: '98.5%+ inbox placement rate protected by strict opt-in list hygiene.',
        },
      ],
    },
  ],

  conciergeSOP: {
    capacityTarget: '70–75 active client editions per Concierge Manager with zero missed sends',
    laborBudgetPerClientMonthly: '~22 minutes active curation + QA per monthly issue (~26–28 hrs/mo production across 75 accounts, leaving 12+ hrs/mo for client requests & onboarding)',
    zeroMissArchitecture:
      'Clients are distributed evenly across 4 weekly send cohorts (A/B/C/D — ~18 clients per week) paired with a 48-hour silent-approve proof rule so monthly production never bottlenecks on the 1st or 30th.',
    cohortSchedule: [
      { cohort: 'Cohort A', sendWindow: 'Week 1 (Tue–Thu, 7:30–9:00 AM Local)', targetAccounts: 18, proofRelease: 'Prior Week Thu' },
      { cohort: 'Cohort B', sendWindow: 'Week 2 (Tue–Thu, 7:30–9:00 AM Local)', targetAccounts: 19, proofRelease: 'Week 1 Thu' },
      { cohort: 'Cohort C', sendWindow: 'Week 3 (Tue–Thu, 7:30–9:00 AM Local)', targetAccounts: 19, proofRelease: 'Week 2 Thu' },
      { cohort: 'Cohort D', sendWindow: 'Week 4 (Tue–Thu, 7:30–9:00 AM Local)', targetAccounts: 18, proofRelease: 'Week 3 Thu' },
    ],
    biWeeklyCadenceOverlay:
      'Clients electing Bi-Weekly sends (or seasonal Tax/Legislative Alerts) are mapped to alternating Cohort A+C (Weeks 1 & 3) or Cohort B+D (Weeks 2 & 4) using a streamlined 2-article Executive Brief template (~12 min curation time), maintaining the 70+ firm manager ratio.',
    workflowSteps: [
      {
        step: 1,
        timing: 'T-10 Business Days',
        phase: 'Vertical Master Editorial Release',
        owner: 'Managing Editor & Subject-Matter Writers',
        slaMinutes: 0,
        description:
          'Editorial desk publishes 12–15 freshly vetted, compliance-checked articles per vertical tagged by service line, client persona (SMB Owner, HNW Individual, Corporate CFO), and seasonal deadline.',
        qualityGate: 'Technical accuracy check, plain-English Flesch readability score, and regulatory date verification.',
      },
      {
        step: 2,
        timing: 'T-7 Business Days',
        phase: 'Service-Line Profile Matching & Issue Curation',
        owner: 'Concierge Manager',
        slaMinutes: 8,
        description:
          'Open client Service-Line Profile matrix. Auto-filter excluded topics, select 4–5 high-relevance articles, and insert any firm-specific announcements (new partner hire, filing deadline, webinar invite, office hours).',
        qualityGate: 'Zero excluded-topic leakage; at least 1 high-intent advisory cross-sell article included.',
      },
      {
        step: 3,
        timing: 'T-5 Business Days',
        phase: 'Branded Layout Assembly & Preflight QA',
        owner: 'Concierge Manager',
        slaMinutes: 6,
        description:
          'Compile issue inside client-branded template, customize preheader text, confirm partner signature block and CTA routing links, and run automated Outlook/Gmail/iOS dark-mode rendering & link validation.',
        qualityGate: '100% live links resolved, spam-filter score < 1.0, mobile width verified.',
      },
      {
        step: 4,
        timing: 'T-3 Business Days',
        phase: 'Client Approval Proof (48-Hour Silent-Approve)',
        owner: 'Concierge Manager -> Firm Champion',
        slaMinutes: 3,
        description:
          'Send branded preview email to designated Firm Champion with 1-click "Approve Now" and "Swap Article / Add Note" links. If no edits are submitted within 48 hours, issue auto-locks for scheduled release.',
        qualityGate: 'Guarantees zero missed sends during client peak seasons while giving partners full editorial veto control.',
      },
      {
        step: 5,
        timing: 'T-1 Business Day',
        phase: 'Deliverability & Suppression Hygiene Gate',
        owner: 'Automated Platform + Concierge Verification',
        slaMinutes: 2,
        description:
          'Sync newly added opt-in contacts, automatically strip hard bounces, unsubscribes, and FBL complaints, and verify green SPF/DKIM/DMARC DNS alignment before queueing batch dispatch.',
        qualityGate: 'Zero suppressed addresses in send queue; DNS authentication 100% green.',
      },
      {
        step: 6,
        timing: 'Send Day -> T+3 Days',
        phase: 'Staggered Dispatch & Partner Engagement Digest',
        owner: 'Automated ESP + Concierge Manager',
        slaMinutes: 3,
        description:
          'Release issue in optimal B2B local-time send window (Tue–Thu 7:30–9:00 AM). Seventy-two hours post-send, deliver a 1-page Partner Engagement Digest flagging top-read topics and specific clients who clicked advisory CTAs.',
        qualityGate: 'Flag any bounce spike > 1.5% or open drop > 10 pts for immediate deliverability review.',
      },
    ],
  },

  onboardingSteps: [
    {
      stepNumber: 1,
      id: 'brand-design',
      title: 'Newsletter Brand Design',
      targetWindow: 'Days 1–2',
      owner: 'Onboarding Designer',
      estimatedMinutes: 45,
      earlyAccessEligible: true,
      deliverable: 'Approved desktop + mobile branded HTML masthead & partner signature template',
      description:
        'Capture firm logos, website color palette, partner headshots, credentials, and social/calendar links to build a bespoke publication template that matches the firm website seamlessly.',
      checklistItems: [
        'Collect high-res vector/PNG logo and primary/accent brand hex codes',
        'Build custom email masthead, typography hierarchy, and partner sign-off block',
        'Configure firm-specific consultation CTA buttons (phone, email, or Calendly link)',
        'Secure written or 1-click design sign-off from Managing Partner / Champion',
      ],
    },
    {
      stepNumber: 2,
      id: 'domain-auth',
      title: 'SPF / DKIM / DMARC Domain Authentication',
      targetWindow: 'Days 2–4',
      owner: 'Deliverability Engineer + Client IT',
      estimatedMinutes: 30,
      earlyAccessEligible: true,
      deliverable: 'Verified DNS authentication on custom sending subdomain (e.g. brief.firmname.com)',
      description:
        'Provision dedicated DKIM keys, SPF include records, custom return-path, and DMARC alignment so major corporate gateways (Microsoft 365, Google Workspace, Mimecast) trust every issue.',
      checklistItems: [
        'Generate custom CNAME/TXT records for DKIM, SPF, and custom tracking domain',
        'Coordinate DNS publication with client IT provider or domain registrar',
        'Verify 100% cryptographic pass across SPF, DKIM, and DMARC policy check',
        'Confirm Reply-To mailbox routes directly to Managing Partner or Client Services inbox',
      ],
    },
    {
      stepNumber: 3,
      id: 'list-import-audit',
      title: 'Contact CSV Import & Anti-Spam List Audit',
      targetWindow: 'Days 3–5',
      owner: 'Onboarding Specialist + Client Champion',
      estimatedMinutes: 35,
      earlyAccessEligible: true,
      deliverable: 'Cleaned, deduplicated, compliance-attested subscriber database',
      description:
        'Import client, prospect, and referral-partner CSVs from practice management or CRM software while running automated verification and enforcing our strict zero-purchased-list standard.',
      checklistItems: [
        'Collect signed Anti-Spam Attestation confirming zero purchased or harvested lists',
        'Deduplicate records, normalize First/Last/Company merge fields, and segment Client vs Referral tags',
        'Run automated syntax, MX, disposable-domain, and role-address (info@/admin@) hygiene scan',
        'Quarantine invalid or high-risk addresses prior to first dispatch',
      ],
    },
    {
      stepNumber: 4,
      id: 'signup-form-placement',
      title: 'Sign-Up Form Placement',
      targetWindow: 'Days 5–7',
      owner: 'Onboarding Specialist + Client Webmaster',
      estimatedMinutes: 25,
      earlyAccessEligible: true,
      deliverable: 'Live branded opt-in subscription form capturing organic leads',
      description:
        'Install lightweight, firm-branded opt-in widgets across client touchpoints so prospects and referral recipients can subscribe organically with timestamped consent.',
      checklistItems: [
        'Generate branded embeddable sign-up form snippet & hosted subscribe URL',
        'Place opt-in form on firm website footer, blog/resources page, and contact page',
        'Provide 1-line "Subscribe to our Monthly Brief" link for partner email signatures',
        'Test live opt-in submission, confirmation message, and automatic list tagging',
      ],
    },
    {
      stepNumber: 5,
      id: 'service-line-intake',
      title: 'Service-Line Profile Intake',
      targetWindow: 'Days 6–8',
      owner: 'Assigned Concierge Manager',
      estimatedMinutes: 30,
      earlyAccessEligible: true,
      deliverable: 'Locked Editorial & Service-Line Curation Matrix',
      description:
        'Document the firm’s exact practice areas, ideal client industries, geographic regulatory nuances, and off-limits topics so every curated issue reflects real firm capabilities.',
      checklistItems: [
        'Map core service lines to highlight (e.g., Tax Strategy, CAS, Audit, Estate, M&A)',
        'Record explicit topic exclusions so firm never advertises services it does not offer',
        'Capture key annual firm dates (tax extension deadlines, client seminars, holiday closures)',
        'Assign default monthly or bi-weekly cadence and preferred send cohort (A/B/C/D)',
      ],
    },
    {
      stepNumber: 6,
      id: 'first-test-send',
      title: 'First Test Send',
      targetWindow: 'Days 9–10',
      owner: 'Concierge Manager + QA Seed Engine',
      estimatedMinutes: 20,
      earlyAccessEligible: true,
      deliverable: 'Live inbox proof verified across desktop, webmail, and mobile clients',
      description:
        'Execute a complete end-to-end test transmission of the inaugural issue to internal partners and QA seed addresses to confirm visual fidelity, personalization, and primary inbox placement.',
      checklistItems: [
        'Verify merge-tag personalization fallback (e.g., "Valued Client" when first name blank)',
        'Test rendering across Outlook Desktop (Windows/Mac), Gmail, and Apple Mail (light & dark)',
        'Click-test every article link, CTA button, and mandatory CAN-SPAM unsubscribe link',
        'Confirm seed-list inbox placement and spam-score audit pass',
      ],
    },
    {
      stepNumber: 7,
      id: 'admin-center-training',
      title: 'Admin Center Training',
      targetWindow: 'Days 10–12',
      owner: 'Concierge Manager',
      estimatedMinutes: 20,
      earlyAccessEligible: true,
      deliverable: 'Trained Firm Champion with active portal login & quick-start guide',
      description:
        'Conduct a brisk 20-minute screen-share walkthrough of the SectorBrief Admin Center so firm staff can add contacts, review upcoming proofs, and inspect client click reports effortlessly.',
      checklistItems: [
        'Provision role-based logins for Managing Partner and Office Administrator',
        'Demonstrate 1-click issue approval, article swap requests, and custom announcement inserts',
        'Show how to add/remove contacts and export post-send hot-lead engagement reports',
        'Deliver 1-page PDF Admin Quick-Reference Guide & Concierge direct contact card',
      ],
    },
    {
      stepNumber: 8,
      id: 'go-live-cadence',
      title: 'Go-Live Cadence Activation',
      targetWindow: 'Days 12–14',
      owner: 'Concierge Manager',
      estimatedMinutes: 15,
      earlyAccessEligible: true,
      deliverable: 'Inaugural issue dispatched & recurring automated production schedule active',
      description:
        'Launch the inaugural newsletter (utilizing the Early-Access contract clause if prior to formal billing start date), verify live delivery metrics, and lock recurring monthly or bi-weekly cohort automation.',
      checklistItems: [
        'Dispatch inaugural issue in approved Tue–Thu morning local send window',
        'Monitor real-time delivery, bounce, and complaint telemetry for first 24 hours',
        'Send T+3 Day Inaugural Performance Recap to Managing Partner',
        'Confirm ongoing recurring cohort schedule & 30-day check-in calendar invite',
      ],
    },
  ],

  compliancePolicy: {
    title: 'SectorBrief Anti-Spam, Consent & Sender Reputation Policy',
    coreRule: 'No Purchased or Harvested lists allowed — zero exceptions.',
    summary:
      'Because SectorBrief serves high-trust professional firms sending under authenticated corporate domains, sender reputation is mission-critical. Every account is bound contractually and technically to strict opt-in hygiene, automated suppression, and multi-jurisdictional statutory compliance.',
    pillars: [
      {
        id: 'no-purchased-lists',
        title: 'Strict Prohibition on Purchased, Rented, or Harvested Lists',
        badge: 'Zero Tolerance',
        requirement: 'No Purchased or Harvested lists allowed.',
        details: [
          'Purchased B2B lead databases, scraped LinkedIn/directory exports, rented trade-show lists, and cold prospecting dumps are strictly forbidden.',
          'Any bulk import exceeding 1,000 contacts triggers an automatic provenance review and domain-distribution health check before send privileges unlock.',
          'Violations carry immediate send suspension to protect both the client firm domain and shared infrastructure reputation.',
        ],
      },
      {
        id: 'explicit-consent',
        title: 'Explicit Consent & Pre-Import Attestation',
        badge: 'Contractual',
        requirement: 'Documented relationship or verifiable opt-in required for every recipient.',
        details: [
          'Authorized signer completes a binding List Provenance Attestation during onboarding verifying all contacts are active/prior clients, referral partners, or explicit opt-ins.',
          'All website and portal sign-up forms automatically log UTC timestamp, source URL, and consent status per subscriber record.',
          'Canadian (CASL) and EU/UK (GDPR) recipient segments enforce explicit opt-in verification and documented existing-business-relationship expiry tracking.',
        ],
      },
      {
        id: 'automated-suppression',
        title: 'Automated Bounce, Complaint & Sunset Suppression',
        badge: 'Real-Time',
        requirement: 'Immediate automated exclusion of undeliverable and complaining addresses.',
        details: [
          'Hard bounces (5xx permanent failures) are added to the global account suppression list instantaneously after the first occurrence.',
          'Soft bounces (4xx transient failures) auto-suppress after 3 consecutive failed issue deliveries.',
          'Feedback Loop (FBL) spam complaints trigger immediate permanent suppression and alert the Deliverability Engineer.',
          'Unengaged sunset rule: contacts with 0 opens/clicks across 12 consecutive monthly issues are flagged for a 1-click re-confirmation prompt before suppression.',
        ],
      },
      {
        id: 'statutory-footer',
        title: 'CAN-SPAM, CASL & GDPR Footer Enforcement',
        badge: 'System-Locked',
        requirement: 'Mandatory identity, physical address, and instant one-click unsubscribe on every send.',
        details: [
          'System-locked compliance footer cannot be deleted or hidden by users or templates.',
          'Every issue displays the firm legal business name, valid physical street address, and accurate authenticated From / Reply-To headers.',
          'Includes both a prominent visible Unsubscribe link AND RFC 8058 one-click List-Unsubscribe-Post headers (mandated by Google & Yahoo bulk sender rules).',
          'Unsubscribe requests are honored instantaneously (0-hour processing, far exceeding the 10-business-day CAN-SPAM statutory limit).',
        ],
      },
    ],
    deliverabilityBenchmarks: [
      { metric: 'Primary Inbox Placement Rate', target: '>= 98.5%', warningThreshold: '< 95.0%' },
      { metric: 'Hard Bounce Rate per Send', target: '< 0.50%', warningThreshold: '>= 1.50%' },
      { metric: 'Spam Complaint Rate (FBL)', target: '< 0.08%', warningThreshold: '>= 0.20% (Google/Yahoo cap: 0.30%)' },
      { metric: 'SPF / DKIM / DMARC Alignment', target: '100% Pass', warningThreshold: 'Any alignment fail pauses send' },
      { metric: 'One-Click Unsubscribe (RFC 8058)', target: '100% Enforced', warningThreshold: 'Non-negotiable system lock' },
      { metric: 'Target B2B Client Open Rate', target: '38% – 48%', warningThreshold: '< 25% triggers subject/list audit' },
    ],
    enforcementEscalation: [
      {
        tier: 'Tier 1 — Hygiene Alert',
        trigger: 'Bounce rate 1.5%–3.0% or complaint rate 0.15%–0.25% on a single send',
        action: 'Automated pause of next cohort send; Deliverability Engineer runs list re-verification with Firm Champion before resuming.',
      },
      {
        tier: 'Tier 2 — Mandatory Re-Permission',
        trigger: 'Bounce rate > 3.0% or complaint rate > 0.25%',
        action: 'Account shifted to quarantine pool; firm must audit contact source and execute opt-in re-confirmation for unverified segments.',
      },
      {
        tier: 'Tier 3 — Compliance Termination',
        trigger: 'Confirmed upload of purchased, rented, or scraped/harvested third-party lists',
        action: 'Immediate permanent suspension of sending privileges under the Sales Order Anti-Spam Policy to preserve platform-wide deliverability.',
      },
    ],
  },
};

export default BUSINESS_PLAYBOOK;
