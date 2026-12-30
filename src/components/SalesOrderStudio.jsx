import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  FileSignature,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext.jsx';
import {
  addMonthsISO,
  calculateSalesOrder,
  formatCurrency,
  formatDisplayDate,
  REFERENCE_SALES_ORDER,
  STANDARD_LEGAL_TERMS,
} from '../data/businessPlaybook.js';

const INCLUDED_PLATFORM_FEATURES = [
  'Unlimited branded e-Newsletters, OnTarget targeted emails, and verified subscriber members',
  'Automated bi-weekly or monthly delivery on your preferred firm schedule',
  '70+ industry-vetted editorial content categories across General, Target, and Trigger topics',
  'Custom firm articles, partner announcements, and website-linked promotional banners',
  'Embeddable & hosted client sign-up form with timestamped opt-in consent logging',
  'Comprehensive online open, click, and client article engagement reporting',
  'Full Administrative Center with built-in online help and partner quick-start guides',
  'Member segmentation via Tags & Custom Fields for targeted OnTarget outreach',
  'Social Sharing (LinkedIn, Facebook, X) paired with the Social Engagement Report',
  'Unlimited phone, email, chat, and white-glove setup support',
];

function getReferenceFormState() {
  return {
    industryId: REFERENCE_SALES_ORDER.editionId || 'accounting',
    baseAnnualPrice: REFERENCE_SALES_ORDER.baseAnnualPrice || 3800,
    contentMgmtMonthly: REFERENCE_SALES_ORDER.options.contentMgmtMonthly || 50,
    termYears: REFERENCE_SALES_ORDER.termYears || 3,
    clientName: REFERENCE_SALES_ORDER.client.companyName,
    clientAddress: '5002 Morris Ave, Addison, TX 75001',
    orderNumber: REFERENCE_SALES_ORDER.orderNumber,
    startDate: REFERENCE_SALES_ORDER.startDate,
    firstDueDate: REFERENCE_SALES_ORDER.firstDueDate,
    salesRepName: 'Laurie Friedman',
    salesRepPhone: '(240) 356-1023',
    salesRepEmail: 'Lfriedman@sectorbrief.io',
    includeContentManagement: true,
    yearEndIncentive: true,
    downpaymentOverride: '',
  };
}

function getStatusTagClass(status) {
  if (status === 'active') return 'tag tag-emerald';
  if (status === 'sent') return 'tag tag-ochre';
  return 'tag';
}

function formatStatusLabel(status) {
  if (status === 'active') return 'Active · Executed';
  if (status === 'sent') return 'Sent · Awaiting Signature';
  return status ? String(status).replace(/_/g, ' ') : 'Draft';
}

export default function SalesOrderStudio({ onNavigate }) {
  const {
    user,
    allIndustries,
    activeFirm,
    salesOrders,
    billingEvents,
    integrationsStatus,
    createSalesOrder,
    acceptSalesOrder,
    createOrderCheckout,
    showToast,
  } = usePlatform();

  const [form, setForm] = useState(() => getReferenceFormState());
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [savingOrder, setSavingOrder] = useState(false);

  // Digital "I Agree" acceptance state
  const [acceptedBy, setAcceptedBy] = useState('');
  const [agreementPhrase, setAgreementPhrase] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState('');
  const [acceptSuccess, setAcceptSuccess] = useState(null);

  // Billing checkout state
  const [billingEmail, setBillingEmail] = useState('');
  const [billingBusy, setBillingBusy] = useState(false);
  const [billingReceipt, setBillingReceipt] = useState(null);
  const [billingError, setBillingError] = useState('');

  const selectedIndustry = useMemo(() => {
    return (
      allIndustries.find((ind) => ind.id === form.industryId) ||
      allIndustries[0] || {
        id: 'accounting',
        name: 'Accounting Edition',
        shortName: 'Accounting',
        baseAnnualPrice: 3800,
        contentMgmtMonthly: 50,
        accentColor: '#0F5132',
        complianceBadge: 'Opt-In Verified Publishing',
      }
    );
  }, [allIndustries, form.industryId]);

  const selectedSavedOrder = useMemo(() => {
    if (!selectedOrderId) return null;
    return salesOrders.find((o) => o.id === selectedOrderId) || null;
  }, [salesOrders, selectedOrderId]);

  const calc = useMemo(() => {
    const parsedOverride =
      form.downpaymentOverride !== '' && form.downpaymentOverride !== null
        ? Number(form.downpaymentOverride)
        : null;
    return calculateSalesOrder({
      baseAnnualPrice: form.baseAnnualPrice,
      termYears: form.termYears,
      includeContentManagement: form.includeContentManagement,
      contentMgmtMonthly: form.contentMgmtMonthly,
      yearEndIncentive: form.yearEndIncentive,
      downpaymentOverride:
        parsedOverride !== null && !Number.isNaN(parsedOverride) ? parsedOverride : null,
      startDate: form.startDate,
      firstDueDate: form.firstDueDate,
    });
  }, [form]);

  const editionLineTitle = useMemo(() => {
    const baseName = selectedIndustry?.name || 'Accounting Edition';
    const yearUnit = calc.termYears === 1 ? 'year' : 'years';
    return `${baseName} - ${calc.termYears} ${yearUnit}`;
  }, [selectedIndustry, calc.termYears]);

  const updateField = (key, value) => {
    setSelectedOrderId(null);
    setAcceptSuccess(null);
    setAcceptError('');
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleIndustryChange = (nextIndustryId) => {
    const matched = allIndustries.find((ind) => ind.id === nextIndustryId);
    setSelectedOrderId(null);
    setAcceptSuccess(null);
    setAcceptError('');
    setForm((prev) => ({
      ...prev,
      industryId: nextIndustryId,
      baseAnnualPrice: matched ? Number(matched.baseAnnualPrice) || 3800 : prev.baseAnnualPrice,
      contentMgmtMonthly: matched ? Number(matched.contentMgmtMonthly) || 50 : 50,
    }));
  };

  const handleStartDateChange = (nextStart) => {
    setSelectedOrderId(null);
    setAcceptSuccess(null);
    setAcceptError('');
    setForm((prev) => ({
      ...prev,
      startDate: nextStart,
      firstDueDate: nextStart ? addMonthsISO(nextStart, 1) : prev.firstDueDate,
    }));
  };

  const handleLoadBenchmark = () => {
    setForm(getReferenceFormState());
    setSelectedOrderId(null);
    setAcceptError('');
    setAcceptSuccess(null);
    setAcceptedBy('');
    setAgreementPhrase('');
    showToast('Loaded Reference Benchmark Sales Order #44624 ($12,060.00 / 3-Year Accounting Edition).');
  };

  const handleLoadSavedOrder = (order) => {
    const matchedInd = allIndustries.find((ind) => ind.id === order.industryId);
    const inferredBase =
      order.year3Price ||
      (order.termYears === 2 ? order.year2Price : order.year1Price) ||
      matchedInd?.baseAnnualPrice ||
      3800;
    const cmMonthly =
      order.includeContentManagement && order.termYears
        ? Math.round((Number(order.contentMgmtTotal) || 0) / (Number(order.termYears) * 12)) || 50
        : matchedInd?.contentMgmtMonthly || 50;

    const baselineCalc = calculateSalesOrder({
      baseAnnualPrice: inferredBase,
      termYears: order.termYears || 3,
      includeContentManagement: Boolean(order.includeContentManagement),
      contentMgmtMonthly: cmMonthly,
      yearEndIncentive: Boolean(order.yearEndIncentive),
      downpaymentOverride: null,
      startDate: order.startDate || '2026-12-29',
      firstDueDate: order.firstDueDate || '2027-01-29',
    });

    const hasCustomDown =
      Math.abs((Number(order.downpayment) || 0) - baselineCalc.defaultDownpayment) > 0.01;

    setForm({
      industryId: order.industryId || 'accounting',
      baseAnnualPrice: inferredBase,
      contentMgmtMonthly: cmMonthly,
      termYears: Number(order.termYears) || 3,
      clientName: order.clientName || '',
      clientAddress: order.clientAddress || '',
      orderNumber: order.orderNumber || '',
      startDate: order.startDate || '2026-12-29',
      firstDueDate: order.firstDueDate || '2027-01-29',
      salesRepName: order.salesRepName || 'Laurie Friedman',
      salesRepPhone: order.salesRepPhone || '(240) 356-1023',
      salesRepEmail: order.salesRepEmail || 'Lfriedman@sectorbrief.io',
      includeContentManagement: Boolean(order.includeContentManagement),
      yearEndIncentive: Boolean(order.yearEndIncentive),
      downpaymentOverride: hasCustomDown ? String(order.downpayment) : '',
    });
    setSelectedOrderId(order.id);
    setAcceptedBy(order.acceptedBy || '');
    setAgreementPhrase('');
    setAcceptError('');
    setAcceptSuccess(
      order.status === 'active'
        ? {
            orderNumber: order.orderNumber,
            acceptedBy: order.acceptedBy,
            acceptedAt: order.acceptedAt,
          }
        : null
    );

    const docEl = document.getElementById('sales-order-document-anchor');
    if (docEl) {
      docEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const buildOrderPayload = () => ({
    orderNumber: form.orderNumber.trim() || String(Math.floor(45000 + Math.random() * 50000)),
    firmId: activeFirm?.id || '',
    clientName: form.clientName.trim() || 'Client Firm',
    clientAddress: form.clientAddress.trim(),
    industryId: selectedIndustry.id,
    editionLabel: editionLineTitle,
    termYears: calc.termYears,
    year1Price: calc.year1Price,
    year2Price: calc.year2Price,
    year3Price: calc.year3Price,
    coreTotal: calc.coreTotal,
    includeContentManagement: calc.includeContentManagement,
    contentMgmtTotal: calc.contentManagementTotal,
    contractTotal: calc.contractTotal,
    downpayment: calc.downpayment,
    balance: calc.balance,
    billingFrequency: 'Monthly',
    paymentsLeft: calc.paymentsLeft,
    perPayment: calc.perPayment,
    startDate: calc.startDate,
    endDate: calc.endDate,
    firstDueDate: calc.firstDueDate,
    yearEndIncentive: calc.yearEndIncentive,
    bonusMonths: calc.bonusMonths,
    salesRepName: form.salesRepName.trim(),
    salesRepEmail: form.salesRepEmail.trim(),
    salesRepPhone: form.salesRepPhone.trim(),
  });

  const handleSaveOrder = async () => {
    setAcceptError('');
    if (!form.clientName.trim()) {
      setAcceptError('Please enter a Client Bill-To Name before saving the Sales Order.');
      return null;
    }
    setSavingOrder(true);
    try {
      const saved = await createSalesOrder(buildOrderPayload());
      if (saved?.id) {
        setSelectedOrderId(saved.id);
        return saved;
      }
      return null;
    } catch (err) {
      setAcceptError(err?.message || 'Unable to save Sales Order right now.');
      return null;
    } finally {
      setSavingOrder(false);
    }
  };

  const handleStartBillingCheckout = async () => {
    setBillingError('');
    setBillingReceipt(null);
    setBillingBusy(true);
    try {
      let targetOrderId = selectedSavedOrder?.id || null;
      if (!targetOrderId) {
        const created = await handleSaveOrder();
        if (!created?.id) return;
        targetOrderId = created.id;
      }
      const result = await createOrderCheckout(targetOrderId, billingEmail.trim() || user?.email || '');
      if (result) {
        setBillingReceipt(result);
      }
    } catch (err) {
      setBillingError(err?.message || 'Unable to start billing checkout.');
    } finally {
      setBillingBusy(false);
    }
  };

  const handleAcceptAgreement = async (e) => {
    e.preventDefault();
    setAcceptError('');
    setAcceptSuccess(null);

    const trimmedSigner = acceptedBy.trim();
    const trimmedPhrase = agreementPhrase.trim();

    if (!trimmedSigner) {
      setAcceptError('Please enter the Authorized Signer Name before executing this agreement.');
      return;
    }
    if (trimmedPhrase !== 'I Agree') {
      setAcceptError('Please type "I Agree" exactly (matching case) to confirm acceptance of this Sales Order.');
      return;
    }

    setAccepting(true);
    try {
      let targetOrderId = selectedOrderId;
      let targetOrderNumber = selectedSavedOrder?.orderNumber || form.orderNumber;

      if (!targetOrderId) {
        if (!form.clientName.trim()) {
          setAcceptError('Please enter a Client Bill-To Name before executing.');
          setAccepting(false);
          return;
        }
        const saved = await createSalesOrder(buildOrderPayload());
        if (!saved?.id) {
          setAccepting(false);
          return;
        }
        targetOrderId = saved.id;
        targetOrderNumber = saved.orderNumber;
        setSelectedOrderId(saved.id);
      }

      const result = await acceptSalesOrder(targetOrderId, {
        agreementPhrase: trimmedPhrase,
        acceptedBy: trimmedSigner,
      });

      if (result) {
        setAcceptSuccess({
          orderNumber: targetOrderNumber,
          acceptedBy: result.acceptedBy || trimmedSigner,
          acceptedAt: result.acceptedAt || new Date().toISOString(),
        });
        setAgreementPhrase('');
      }
    } catch (err) {
      setAcceptError(err?.message || 'Could not record agreement acceptance.');
    } finally {
      setAccepting(false);
    }
  };

  const isSelectedExecuted = selectedSavedOrder?.status === 'active';

  return (
    <main className="container" style={{ padding: '36px 24px 64px' }}>
      <style>{`
        .so-studio-grid {
          display: grid;
          grid-template-columns: 380px minmax(0, 1fr);
          gap: 24px;
          align-items: start;
        }
        .so-term-group {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
        }
        .so-term-btn {
          padding: 10px 8px;
          border: 1px solid var(--border-strong);
          border-radius: var(--radius-sm);
          background: var(--bg-surface);
          text-align: center;
          transition: all var(--transition-fast);
        }
        .so-term-btn:hover {
          background: var(--bg-subtle);
        }
        .so-term-btn.active {
          background: var(--brand-emerald-soft);
          border-color: var(--brand-emerald);
          color: var(--brand-emerald);
        }
        @media (max-width: 1080px) {
          .so-studio-grid {
            grid-template-columns: 1fr;
          }
        }
        @media print {
          .top-nav,
          .so-no-print,
          footer {
            display: none !important;
          }
          .so-studio-grid {
            display: block !important;
          }
          .sales-order-doc {
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
          }
        }
      `}</style>

      {/* Top Editorial Header */}
      <div
        className="so-no-print"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 18,
          marginBottom: 28,
          paddingBottom: 22,
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        <div style={{ maxWidth: 720 }}>
          <div className="eyebrow">Commercial Contract &amp; Pricing Engine</div>
          <h1 className="font-serif" style={{ fontSize: 'clamp(32px, 4vw, 44px)', marginTop: 6 }}>
            Multi-Industry Sales Order &amp; Agreement Engine
          </h1>
          <p style={{ margin: '10px 0 0', color: 'var(--ink-secondary)', fontSize: 15 }}>
            Configure multi-year stepped newsletter agreements across any vertical edition, toggle the $50/mo
            Concierge Content Management add-on, print executive PDFs, and record binding digital &ldquo;I Agree&rdquo;
            acceptance directly into your onboarding queue.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            id="btn-load-reference-benchmark"
            type="button"
            className="btn btn-ochre"
            onClick={handleLoadBenchmark}
          >
            <RotateCcw size={15} />
            Load Reference Benchmark (#44624 — McElroy &amp; Company PC, CPAs)
          </button>
        </div>
      </div>

      {/* Main Two-Column Configurator + Live Sales Order */}
      <div className="so-studio-grid">
        {/* Left Configurator Panel */}
        <aside className="paper paper-padded so-no-print" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <h2 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileSignature size={17} color="var(--brand-emerald)" />
              Agreement Configurator
            </h2>
            {selectedSavedOrder ? (
              <span className={getStatusTagClass(selectedSavedOrder.status)}>
                #{selectedSavedOrder.orderNumber}
              </span>
            ) : (
              <span className="tag">Live Quote</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="so-industry-edition">Industry Edition</label>
            <select
              id="so-industry-edition"
              className="select"
              value={form.industryId}
              onChange={(e) => handleIndustryChange(e.target.value)}
            >
              {allIndustries.map((ind) => (
                <option key={ind.id} value={ind.id}>
                  {ind.name} — {formatCurrency(ind.baseAnnualPrice, 0)}/yr
                </option>
              ))}
            </select>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', display: 'flex', justifyContent: 'space-between' }}>
              <span>List Rate: {formatCurrency(form.baseAnnualPrice, 0)}/yr</span>
              <span>Concierge: {formatCurrency(form.contentMgmtMonthly, 0)}/mo</span>
            </div>
          </div>

          <div className="field">
            <label>Contract Term</label>
            <div className="so-term-group" role="group" aria-label="Contract Term">
              {[
                { yrs: 1, sub: 'Full List' },
                { yrs: 2, sub: '10% Y1' },
                { yrs: 3, sub: '20% / 10%' },
              ].map((opt) => (
                <button
                  key={opt.yrs}
                  id={`so-term-${opt.yrs}`}
                  type="button"
                  className={`so-term-btn ${form.termYears === opt.yrs ? 'active' : ''}`}
                  onClick={() => updateField('termYears', opt.yrs)}
                >
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                    {opt.yrs} {opt.yrs === 1 ? 'Year' : 'Years'}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 2 }}>{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="divider" style={{ margin: '4px 0' }} />

          <div className="field">
            <label htmlFor="so-client-name">Client Bill-To Name</label>
            <input
              id="so-client-name"
              type="text"
              className="input"
              value={form.clientName}
              onChange={(e) => updateField('clientName', e.target.value)}
              placeholder="e.g. McElroy & Company PC, CPA's"
            />
          </div>

          <div className="field">
            <label htmlFor="so-client-address">Street / City / State / Zip Address</label>
            <input
              id="so-client-address"
              type="text"
              className="input"
              value={form.clientAddress}
              onChange={(e) => updateField('clientAddress', e.target.value)}
              placeholder="5002 Morris Ave, Addison, TX 75001"
            />
          </div>

          <div className="grid-2" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="so-order-number">Sales Order #</label>
              <input
                id="so-order-number"
                type="text"
                className="input font-mono"
                value={form.orderNumber}
                onChange={(e) => updateField('orderNumber', e.target.value)}
                placeholder="44624"
              />
            </div>
            <div className="field">
              <label htmlFor="so-downpayment-override">Downpayment Override</label>
              <input
                id="so-downpayment-override"
                type="number"
                min="0"
                step="0.01"
                className="input font-mono"
                value={form.downpaymentOverride}
                onChange={(e) => updateField('downpaymentOverride', e.target.value)}
                placeholder={formatCurrency(calc.defaultDownpayment)}
              />
            </div>
          </div>

          {form.downpaymentOverride !== '' ? (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--ink-secondary)' }}>
              <span>Default calculated: {formatCurrency(calc.defaultDownpayment)}</span>
              <button
                id="btn-reset-downpayment"
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 8px', fontSize: 12 }}
                onClick={() => updateField('downpaymentOverride', '')}
              >
                Reset to Default
              </button>
            </div>
          ) : null}

          <div className="grid-2" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="so-start-date">Start Date</label>
              <input
                id="so-start-date"
                type="date"
                className="input"
                value={form.startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="so-first-due-date">First Due Date</label>
              <input
                id="so-first-due-date"
                type="date"
                className="input"
                value={form.firstDueDate}
                onChange={(e) => updateField('firstDueDate', e.target.value)}
              />
            </div>
          </div>

          <div className="divider" style={{ margin: '4px 0' }} />

          <div className="field">
            <label htmlFor="so-rep-name">Sales Rep Name</label>
            <input
              id="so-rep-name"
              type="text"
              className="input"
              value={form.salesRepName}
              onChange={(e) => updateField('salesRepName', e.target.value)}
              placeholder="Laurie Friedman"
            />
          </div>

          <div className="grid-2" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="so-rep-phone">Sales Phone #</label>
              <input
                id="so-rep-phone"
                type="text"
                className="input"
                value={form.salesRepPhone}
                onChange={(e) => updateField('salesRepPhone', e.target.value)}
                placeholder="(240) 356-1023"
              />
            </div>
            <div className="field">
              <label htmlFor="so-rep-email">Sales Email</label>
              <input
                id="so-rep-email"
                type="email"
                className="input"
                value={form.salesRepEmail}
                onChange={(e) => updateField('salesRepEmail', e.target.value)}
                placeholder="Lfriedman@sectorbrief.io"
              />
            </div>
          </div>

          <div className="divider" style={{ margin: '4px 0' }} />

          {/* Commercial Toggles */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label className="checkbox-row" htmlFor="so-toggle-content-mgmt">
              <input
                id="so-toggle-content-mgmt"
                type="checkbox"
                checked={form.includeContentManagement}
                onChange={(e) => updateField('includeContentManagement', e.target.checked)}
              />
              <span>
                <strong style={{ color: 'var(--ink-primary)' }}>
                  Content Management Service Agreement
                </strong>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                  {formatCurrency(form.contentMgmtMonthly, 0)}/mo ({formatCurrency(form.contentMgmtMonthly * form.termYears * 12)} over {form.termYears * 12} mos) — cancel anytime, no discounts.
                </div>
              </span>
            </label>

            <label
              className="checkbox-row"
              htmlFor="so-toggle-year-end"
              style={{ opacity: form.termYears === 3 ? 1 : 0.65 }}
            >
              <input
                id="so-toggle-year-end"
                type="checkbox"
                checked={form.yearEndIncentive}
                onChange={(e) => updateField('yearEndIncentive', e.target.checked)}
                disabled={form.termYears !== 3}
              />
              <span>
                <strong style={{ color: 'var(--ink-primary)' }}>
                  Year-End Incentive (+3 complimentary bonus months)
                </strong>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                  {form.termYears === 3
                    ? `Extends 3-year term to 39 total months (${calc.endDateFormatted}).`
                    : 'Available exclusively on 3-Year agreements.'}
                </div>
              </span>
            </label>
          </div>

          <div className="divider" style={{ margin: '4px 0' }} />

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              id="btn-save-sales-order"
              type="button"
              className="btn btn-primary"
              onClick={handleSaveOrder}
              disabled={savingOrder}
              style={{ width: '100%' }}
            >
              <Save size={15} />
              {savingOrder ? 'Saving Sales Order...' : 'Save Sales Order'}
            </button>

            <button
              id="btn-print-sales-order"
              type="button"
              className="btn btn-secondary"
              onClick={() => window.print()}
              style={{ width: '100%' }}
            >
              <Printer size={15} />
              Print / Save PDF
            </button>

            {!user ? (
              <div style={{ fontSize: 12, color: 'var(--ink-muted)', textAlign: 'center' }}>
                Saving or accepting an agreement will prompt Google Sign-In so your contract is securely archived.
              </div>
            ) : null}
          </div>
        </aside>

        {/* Right Formal Sales Order Document */}
        <section id="sales-order-document-anchor" className="sales-order-doc" aria-label="Formal Sales Order Document">
          {/* Document Letterhead */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: 20,
              paddingBottom: 20,
              borderBottom: '2px solid var(--ink-primary)',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="brand-monogram" aria-hidden="true">S</span>
                <div>
                  <div className="font-serif" style={{ fontSize: 28, lineHeight: 1 }}>
                    SectorBrief
                  </div>
                  <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--ink-muted)', marginTop: 2 }}>
                    Multi-Industry Client Briefings &amp; Advisory Publishing
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 12, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                411 Walnut St #9124, Green Cove Springs, FL 32043 &middot; 240-408-4002
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div className="font-serif" style={{ fontSize: 34, lineHeight: 1, color: 'var(--ink-primary)' }}>
                Sales Order
              </div>
              <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'auto auto', gap: '4px 16px', fontSize: 13, justifyContent: 'end' }}>
                <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>Order Date:</span>
                <span className="font-mono" style={{ fontWeight: 600 }}>{calc.startDateFormatted}</span>
                <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>Sales Order #:</span>
                <span className="font-mono" style={{ fontWeight: 700 }}>{form.orderNumber || 'DRAFT'}</span>
              </div>
              <div style={{ marginTop: 10 }}>
                <span className={getStatusTagClass(selectedSavedOrder?.status || 'draft')}>
                  {selectedSavedOrder ? formatStatusLabel(selectedSavedOrder.status) : 'Live Proposal Preview'}
                </span>
              </div>
            </div>
          </div>

          {/* Bill To Block */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: 16,
              marginTop: 18,
              padding: '14px 16px',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-hairline)',
              borderRadius: 'var(--radius-sm)',
            }}
          >
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-muted)' }}>
                Bill To
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink-primary)', marginTop: 4 }}>
                {form.clientName || 'Client Firm Name'}
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                {form.clientAddress || 'Street, City, State, Zip'}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-muted)' }}>
                Licensed Edition
              </div>
              <div style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13.5 }}>
                <span
                  className="edition-dot"
                  style={{ background: selectedIndustry?.accentColor || 'var(--brand-emerald)' }}
                />
                {selectedIndustry?.name}
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                {calc.effectiveMonths} total service months ({calc.totalMonths} billed{calc.bonusMonths ? ` + ${calc.bonusMonths} bonus` : ''})
              </div>
            </div>
          </div>

          {/* 6-Column Executive Summary Grid */}
          <div className="sales-order-grid" role="region" aria-label="Contract Financial & Term Summary">
            {/* Row 1 */}
            <div className="sales-order-cell">
              <div className="sales-order-cell-label">Contract Total</div>
              <div className="sales-order-cell-val" style={{ color: 'var(--brand-emerald)', fontSize: 15 }}>
                {formatCurrency(calc.contractTotal)}
              </div>
            </div>
            <div className="sales-order-cell">
              <div className="sales-order-cell-label">Downpayment</div>
              <div className="sales-order-cell-val">{formatCurrency(calc.downpayment)}</div>
            </div>
            <div className="sales-order-cell">
              <div className="sales-order-cell-label">Balance</div>
              <div className="sales-order-cell-val">{formatCurrency(calc.balance)}</div>
            </div>
            <div className="sales-order-cell">
              <div className="sales-order-cell-label">Billing Frequency</div>
              <div className="sales-order-cell-val">Monthly</div>
            </div>
            <div className="sales-order-cell">
              <div className="sales-order-cell-label">Payments Left</div>
              <div className="sales-order-cell-val">{calc.paymentsLeft}</div>
            </div>
            <div className="sales-order-cell">
              <div className="sales-order-cell-label">Per Payment</div>
              <div className="sales-order-cell-val">{formatCurrency(calc.perPayment)}</div>
            </div>

            {/* Row 2 */}
            <div className="sales-order-cell">
              <div className="sales-order-cell-label">1st Due Date</div>
              <div className="sales-order-cell-val">{calc.firstDueDateFormatted}</div>
            </div>
            <div className="sales-order-cell">
              <div className="sales-order-cell-label">Sales Rep</div>
              <div className="sales-order-cell-val" style={{ fontFamily: 'var(--font-sans)', fontSize: 13 }}>
                {form.salesRepName || '—'}
              </div>
            </div>
            <div className="sales-order-cell">
              <div className="sales-order-cell-label">Sales Phone #</div>
              <div className="sales-order-cell-val" style={{ fontSize: 12.5 }}>
                {form.salesRepPhone || '—'}
              </div>
            </div>
            <div className="sales-order-cell">
              <div className="sales-order-cell-label">Sales Email</div>
              <div
                className="sales-order-cell-val"
                style={{ fontFamily: 'var(--font-sans)', fontSize: 11.5, wordBreak: 'break-word' }}
              >
                {form.salesRepEmail || '—'}
              </div>
            </div>
            <div className="sales-order-cell">
              <div className="sales-order-cell-label">Start Date</div>
              <div className="sales-order-cell-val">{calc.startDateFormatted}</div>
            </div>
            <div className="sales-order-cell">
              <div className="sales-order-cell-label">End Date</div>
              <div className="sales-order-cell-val">{calc.endDateFormatted}</div>
            </div>
          </div>

          {/* Itemized Agreement Table */}
          <div className="data-table-wrap" style={{ border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-sm)' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '21%' }}>Item</th>
                  <th style={{ width: '11%' }}>Billing</th>
                  <th style={{ width: '8%' }}>Qty</th>
                  <th>Agreement Description &amp; Included Platform Scope</th>
                  <th style={{ textAlign: 'right', width: '14%' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {/* Line 1: Core Edition */}
                <tr>
                  <td>
                    <div style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>{editionLineTitle}</div>
                    <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 4 }}>
                      {calc.effectiveCoreDiscountPct > 0
                        ? `Saves ${formatCurrency(calc.multiYearSavings)} (${calc.effectiveCoreDiscountPct}% avg multi-year discount)`
                        : 'Standard 1-Year Annual Rate'}
                    </div>
                  </td>
                  <td>Monthly</td>
                  <td className="font-mono">{calc.totalMonths}</td>
                  <td>
                    <div
                      style={{
                        padding: '8px 10px',
                        background: 'var(--bg-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        marginBottom: 10,
                        fontSize: 12.5,
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '6px 14px',
                      }}
                    >
                      {calc.yearlyBreakdown.map((yr) => (
                        <span key={yr.year}>
                          <strong>{yr.label}:</strong>{' '}
                          <span className="font-mono">{formatCurrency(yr.netPrice)}</span>
                          {yr.discountPercent > 0 ? (
                            <span style={{ color: 'var(--brand-emerald)', marginLeft: 4 }}>
                              ({yr.discountPercent}% off)
                            </span>
                          ) : (
                            <span style={{ color: 'var(--ink-muted)', marginLeft: 4 }}>(list)</span>
                          )}
                        </span>
                      ))}
                    </div>

                    <ul
                      style={{
                        margin: 0,
                        paddingLeft: 18,
                        display: 'grid',
                        gap: 4,
                        fontSize: 12.5,
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      {INCLUDED_PLATFORM_FEATURES.map((feat) => (
                        <li key={feat}>{feat}</li>
                      ))}
                    </ul>

                    <div
                      style={{
                        marginTop: 10,
                        paddingTop: 8,
                        borderTop: '1px dashed var(--border-hairline)',
                        fontSize: 12,
                        color: 'var(--ink-secondary)',
                        display: 'grid',
                        gap: 4,
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--status-danger)' }}>Strict Anti-Spam Policy:</strong>{' '}
                        No Purchased or Harvested lists allowed. All contacts must be verified opt-in clients,
                        inquiries, or direct business relationships.
                      </div>
                      <div>
                        <strong style={{ color: 'var(--ink-primary)' }}>Renewal Rate Protection:</strong>{' '}
                        Post-term annual price increases are contractually capped at &le;10%/yr.
                      </div>
                    </div>
                  </td>
                  <td className="font-mono" style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {formatCurrency(calc.coreTotal)}
                  </td>
                </tr>

                {/* Line 2: Content Management Service Agreement */}
                {calc.includeContentManagement ? (
                  <tr>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
                        Content Management Service Agreement
                      </div>
                      <span className="tag tag-emerald" style={{ marginTop: 6 }}>
                        Cancel Anytime
                      </span>
                    </td>
                    <td>Monthly</td>
                    <td className="font-mono">{calc.totalMonths}</td>
                    <td style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                      Dedicated Editorial Concierge review of each scheduled newsletter edition prior to dispatch,
                      including proactive article curation tailored to your firm&apos;s active service offerings and
                      topic exclusions. Billed at{' '}
                      <strong className="font-mono">{formatCurrency(calc.contentMgmtMonthly)}/mo</strong> (no multi-year
                      discounts; cancel anytime without modifying the core subscription).
                    </td>
                    <td className="font-mono" style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {formatCurrency(calc.contentManagementTotal)}
                    </td>
                  </tr>
                ) : null}

                {/* Line 3: Year-End Incentive */}
                {calc.yearEndIncentive ? (
                  <tr style={{ background: 'var(--brand-emerald-soft)' }}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--brand-emerald)' }}>
                        Year-End Incentive Bonus
                      </div>
                      <span className="tag tag-emerald" style={{ marginTop: 6 }}>
                        +3 Free Months
                      </span>
                    </td>
                    <td>Bonus</td>
                    <td className="font-mono">+{calc.bonusMonths}</td>
                    <td style={{ fontSize: 13, color: 'var(--ink-primary)' }}>
                      <strong>Three (3) additional months added to the end of this contract at no additional cost</strong>{' '}
                      (extends service period through <span className="font-mono">{calc.endDateFormatted}</span> — 39
                      total months at{' '}
                      <span className="font-mono">{formatCurrency(calc.effectiveMonthlyCost)}/mo</span> effective).
                      <div style={{ marginTop: 6, fontStyle: 'italic', color: 'var(--brand-emerald)' }}>
                        Early-Access Clause: &ldquo;You may begin utilizing the services prior to the start date noted on
                        this contract.&rdquo;
                      </div>
                    </td>
                    <td className="font-mono" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--brand-emerald)', whiteSpace: 'nowrap' }}>
                      $0.00
                    </td>
                  </tr>
                ) : null}

                {/* Total Footer Row */}
                <tr style={{ background: 'var(--bg-subtle)' }}>
                  <td colSpan={4} style={{ textAlign: 'right', fontWeight: 700, fontSize: 14.5 }}>
                    Total Agreement Investment ({calc.effectiveMonths} total service months)
                  </td>
                  <td
                    className="font-mono"
                    style={{
                      textAlign: 'right',
                      fontWeight: 700,
                      fontSize: 17,
                      color: 'var(--brand-emerald)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {formatCurrency(calc.contractTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Early-Access & Compliance Fine Print */}
          <div
            style={{
              marginTop: 16,
              padding: '12px 14px',
              background: 'var(--bg-subtle)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-hairline)',
              fontSize: 12,
              color: 'var(--ink-secondary)',
              display: 'grid',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--ink-primary)' }}>
              <ShieldCheck size={14} color="var(--brand-emerald)" />
              Key Commercial &amp; Compliance Provisions
            </div>
            <div>
              <strong>Early Access:</strong> {STANDARD_LEGAL_TERMS.earlyAccessClause}
            </div>
            <div>
              <strong>Renewal Terms:</strong> {STANDARD_LEGAL_TERMS.autoRenewalPolicy}{' '}
              {STANDARD_LEGAL_TERMS.priceIncreaseCap}
            </div>
          </div>

          {/* Digital "I Agree" Acceptance Box */}
          <div
            className="so-no-print"
            style={{
              marginTop: 22,
              padding: 20,
              borderRadius: 'var(--radius-md)',
              border: isSelectedExecuted
                ? '1px solid hsl(150, 36%, 72%)'
                : '1px solid var(--border-strong)',
              background: isSelectedExecuted ? 'var(--brand-emerald-soft)' : 'var(--bg-canvas)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <h3 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileCheck2 size={18} color="var(--brand-emerald)" />
                Digital &ldquo;I Agree&rdquo; Contract Acceptance
              </h3>
              {selectedSavedOrder ? (
                <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  Bound to Saved Sales Order <strong className="font-mono">#{selectedSavedOrder.orderNumber}</strong>
                </span>
              ) : (
                <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  Saves &amp; executes this Sales Order immediately
                </span>
              )}
            </div>

            {acceptError ? (
              <div className="banner banner-error" style={{ marginBottom: 14 }} role="alert">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <AlertCircle size={16} />
                  <span>{acceptError}</span>
                </div>
              </div>
            ) : null}

            {isSelectedExecuted || acceptSuccess ? (
              <div className="banner banner-info" style={{ flexWrap: 'wrap' }} role="status">
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      Sales Order #{acceptSuccess?.orderNumber || selectedSavedOrder?.orderNumber} Executed (&ldquo;I Agree&rdquo;)
                    </div>
                    <div style={{ fontSize: 13, marginTop: 3 }}>
                      Accepted by{' '}
                      <strong>{acceptSuccess?.acceptedBy || selectedSavedOrder?.acceptedBy}</strong>
                      {(acceptSuccess?.acceptedAt || selectedSavedOrder?.acceptedAt) ? (
                        <>
                          {' '}on{' '}
                          <span className="font-mono">
                            {new Date(acceptSuccess?.acceptedAt || selectedSavedOrder?.acceptedAt).toLocaleString()}
                          </span>
                        </>
                      ) : null}
                      . Status is now <strong>Active</strong> and a high-priority White-Glove Onboarding task has been
                      queued in the Concierge Desk.
                    </div>
                  </div>
                </div>
                {onNavigate ? (
                  <button
                    id="btn-go-concierge-after-accept"
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onNavigate('concierge')}
                  >
                    <Sparkles size={14} />
                    Open Concierge Desk
                    <ArrowRight size={14} />
                  </button>
                ) : null}
              </div>
            ) : (
              <form onSubmit={handleAcceptAgreement} style={{ display: 'grid', gap: 14 }}>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
                  By typing <strong>I Agree</strong> below and submitting, the authorized representative confirms
                  acceptance of the terms, payment schedule ({formatCurrency(calc.downpayment)} downpayment +{' '}
                  {calc.paymentsLeft} &times; {formatCurrency(calc.perPayment)}/mo), and SectorBrief&apos;s strict
                  opt-in anti-spam list policy.
                </p>

                <div className="grid-2" style={{ gap: 14 }}>
                  <div className="field">
                    <label htmlFor="so-signer-name">Authorized Signer Name</label>
                    <input
                      id="so-signer-name"
                      type="text"
                      className="input"
                      value={acceptedBy}
                      onChange={(e) => setAcceptedBy(e.target.value)}
                      placeholder="e.g. Robert McElroy, Managing Partner"
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="so-agreement-phrase">
                      Confirmation Phrase (Type <span className="font-mono">I Agree</span>)
                    </label>
                    <input
                      id="so-agreement-phrase"
                      type="text"
                      className="input font-mono"
                      value={agreementPhrase}
                      onChange={(e) => setAgreementPhrase(e.target.value)}
                      placeholder="I Agree"
                      required
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    Recording acceptance flips the order to Active and automatically queues White-Glove Onboarding.
                  </span>
                  <button
                    id="btn-accept-sales-order"
                    type="submit"
                    className="btn btn-primary"
                    disabled={accepting}
                  >
                    <CheckCircle2 size={15} />
                    {accepting ? 'Recording Acceptance...' : 'Accept Agreement & Queue Onboarding'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Stripe Downpayment & Monthly Billing Checkout Panel */}
          <div
            className="so-no-print"
            style={{
              marginTop: 18,
              padding: 20,
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-strong)',
              background: 'var(--bg-surface)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <h3 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <CreditCard size={18} color="var(--brand-emerald)" />
                Downpayment &amp; Monthly Installment Billing
              </h3>
              <span className={`tag ${integrationsStatus?.stripe?.configured ? 'tag-emerald' : 'tag-ochre'}`}>
                {integrationsStatus?.stripe?.configured ? 'Live Stripe Checkout' : 'Sandbox Invoice Checkout'}
              </span>
            </div>

            <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
              Collect the <strong>{formatCurrency(calc.downpayment)}</strong> upfront downpayment today and establish the{' '}
              <strong>
                {calc.paymentsLeft} &times; {formatCurrency(calc.perPayment)}/mo
              </strong>{' '}
              recurring schedule starting {formatDisplayDate(calc.firstDueDate)}.
            </p>

            {billingError ? (
              <div className="banner banner-error" role="alert" style={{ marginBottom: 12 }}>
                <span>{billingError}</span>
              </div>
            ) : null}

            {billingReceipt ? (
              <div className="banner banner-info" role="status" style={{ marginBottom: 12 }}>
                <span>
                  {billingReceipt.mode === 'live'
                    ? `Stripe Checkout session ${billingReceipt.sessionId} opened in a new tab.`
                    : billingReceipt.message}
                </span>
              </div>
            ) : null}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
              <div className="field" style={{ flex: '1 1 240px' }}>
                <label htmlFor="so-billing-email">Client Billing Contact Email</label>
                <input
                  id="so-billing-email"
                  type="email"
                  className="input"
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  placeholder="billing@clientfirm.com"
                />
              </div>
              <button
                id="btn-collect-downpayment-checkout"
                type="button"
                className="btn btn-primary"
                disabled={billingBusy}
                onClick={handleStartBillingCheckout}
              >
                <CreditCard size={15} />
                {billingBusy
                  ? 'Initializing Checkout...'
                  : integrationsStatus?.stripe?.configured
                    ? `Launch Stripe Checkout (${formatCurrency(calc.downpayment)})`
                    : `Collect Downpayment Invoice (${formatCurrency(calc.downpayment)})`}
              </button>
            </div>

            {billingEvents.length > 0 ? (
              <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-hairline)', fontSize: 12.5 }}>
                <strong>Recent Billing Receipts ({billingEvents.length}):</strong>{' '}
                {billingEvents.slice(0, 3).map((ev) => (
                  <span key={ev.id} className="tag" style={{ marginLeft: 6 }}>
                    {ev.invoiceNumber} · {formatCurrency(ev.downpaymentAmount)} ({String(ev.status).replace(/_/g, ' ')})
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      </div>

      {/* Saved Sales Orders Ledger */}
      <section className="paper paper-padded so-no-print" style={{ marginTop: 28 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div>
            <div className="eyebrow">Contract Ledger</div>
            <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>
              Saved Sales Orders
            </h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="tag">
              {salesOrders.length} {salesOrders.length === 1 ? 'Order' : 'Orders'}
            </span>
            <span className="tag tag-emerald">
              {salesOrders.filter((o) => o.status === 'active').length} Active
            </span>
          </div>
        </div>

        {salesOrders.length === 0 ? (
          <div
            className="paper-subtle"
            style={{
              padding: '28px 24px',
              textAlign: 'center',
              color: 'var(--ink-secondary)',
            }}
          >
            <Building2 size={24} color="var(--ink-muted)" style={{ marginBottom: 8 }} />
            <div style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
              No saved Sales Orders yet
            </div>
            <p style={{ margin: '6px auto 16px', maxWidth: 480, fontSize: 13.5 }}>
              Configure a quote above—or load the #44624 McElroy &amp; Company benchmark—and click{' '}
              <strong>Save Sales Order</strong> to archive it here and enable digital &ldquo;I Agree&rdquo; acceptance.
            </p>
            <button
              id="btn-save-from-empty-ledger"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleSaveOrder}
              disabled={savingOrder}
            >
              <Save size={14} />
              Save Current Sales Order
            </button>
          </div>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Client Firm</th>
                  <th>Edition</th>
                  <th>Term</th>
                  <th>Contract Total</th>
                  <th>Downpayment</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {salesOrders.map((order) => {
                  const isCurrent = selectedOrderId === order.id;
                  return (
                    <tr
                      key={order.id}
                      style={{
                        background: isCurrent ? 'var(--brand-emerald-soft)' : undefined,
                      }}
                    >
                      <td className="font-mono" style={{ fontWeight: 700 }}>
                        #{order.orderNumber}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                          {order.clientName}
                        </div>
                        {order.clientAddress ? (
                          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{order.clientAddress}</div>
                        ) : null}
                      </td>
                      <td>
                        <div>{order.editionLabel || order.industryId}</div>
                        {order.includeContentManagement ? (
                          <div style={{ fontSize: 11.5, color: 'var(--brand-emerald)' }}>
                            + Concierge Content Mgmt
                          </div>
                        ) : null}
                      </td>
                      <td className="font-mono" style={{ whiteSpace: 'nowrap' }}>
                        {order.termYears} yr{order.termYears === 1 ? '' : 's'}
                        {order.bonusMonths ? ` (+${order.bonusMonths}m)` : ''}
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          {formatDisplayDate(order.startDate)} &rarr; {formatDisplayDate(order.endDate)}
                        </div>
                      </td>
                      <td className="font-mono" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {formatCurrency(order.contractTotal)}
                      </td>
                      <td className="font-mono" style={{ whiteSpace: 'nowrap' }}>
                        {formatCurrency(order.downpayment)}
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          {order.paymentsLeft} &times; {formatCurrency(order.perPayment)}
                        </div>
                      </td>
                      <td>
                        <span className={getStatusTagClass(order.status)}>
                          {formatStatusLabel(order.status)}
                        </span>
                        {order.acceptedBy ? (
                          <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 4 }}>
                            Signed: {order.acceptedBy}
                          </div>
                        ) : null}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button
                          id={`btn-select-order-${order.id}`}
                          type="button"
                          className={`btn btn-sm ${order.status === 'active' ? 'btn-secondary' : 'btn-primary'}`}
                          onClick={() => handleLoadSavedOrder(order)}
                        >
                          {order.status === 'active' ? 'View Executed' : 'Review & Accept'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
