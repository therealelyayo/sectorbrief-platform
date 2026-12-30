import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  FileSignature,
  Globe,
  HelpCircle,
  Layers,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext.jsx';
import { SEED_ARTICLES, ONTARGET_TEMPLATES } from '../data/industriesAndLibrary.js';
import { calculateSalesOrder, formatCurrency } from '../data/businessPlaybook.js';

export default function LandingView({ onNavigate }) {
  const {
    allIndustries,
    activeIndustry,
    activeIndustryId,
    setActiveIndustryId,
    createCustomIndustry,
  } = usePlatform();

  const [showNewVertical, setShowNewVertical] = useState(false);
  const [vName, setVName] = useState('');
  const [vTagline, setVTagline] = useState('');
  const [vPrice, setVPrice] = useState(3800);
  const [vConcierge, setVConcierge] = useState(50);
  const [vColor, setVColor] = useState('#0F5132');
  const [vCompliance, setVCompliance] = useState('Opt-In Verified Industry Briefing');
  const [vCats, setVCats] = useState(
    'Regulatory Updates, Client Strategy, Seasonal Deadlines, Case Studies, Executive Briefs, Referral Partner Insights'
  );
  const [vServices, setVServices] = useState('Core Advisory, Compliance Review, Annual Planning');
  const [savingVertical, setSavingVertical] = useState(false);

  const previewArticles = useMemo(() => {
    const matching = SEED_ARTICLES.filter((a) => a.industryId === activeIndustryId);
    return matching.length > 0 ? matching.slice(0, 3) : SEED_ARTICLES.slice(0, 3);
  }, [activeIndustryId]);

  const previewTemplatesCount = useMemo(() => {
    return ONTARGET_TEMPLATES.filter((t) => t.industryId === activeIndustryId).length || 6;
  }, [activeIndustryId]);

  const quote = useMemo(() => {
    return calculateSalesOrder({
      baseAnnualPrice: activeIndustry?.baseAnnualPrice || 3800,
      termYears: 3,
      includeContentManagement: true,
      contentMgmtMonthly: activeIndustry?.contentMgmtMonthly || 50,
      yearEndIncentive: true,
    });
  }, [activeIndustry]);

  async function handleCreateVertical(e) {
    e.preventDefault();
    if (!vName.trim()) return;
    setSavingVertical(true);
    try {
      const created = await createCustomIndustry({
        name: vName,
        tagline: vTagline,
        baseAnnualPrice: Number(vPrice) || 3800,
        contentMgmtMonthly: Number(vConcierge) || 50,
        accentColor: vColor,
        complianceBadge: vCompliance,
        categories: vCats
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        serviceOfferings: vServices
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      if (created) {
        setShowNewVertical(false);
        setVName('');
        setVTagline('');
      }
    } finally {
      setSavingVertical(false);
    }
  }

  const totalLibraryCategories = allIndustries.reduce(
    (sum, ind) => sum + (ind.categories?.length || 0),
    0
  );

  return (
    <main>
      {/* Editorial Hero */}
      <section className="hero-section">
        <div className="container hero-grid">
          <div>
            <div className="eyebrow">Multi-Industry Client Retention &amp; Editorial Platform</div>
            <h1 className="hero-headline">
              Authoritative Client Newsletters, Built for Every Advisory Industry.
            </h1>
            <p className="hero-lead">
              Launch and operate turnkey B2B e-newsletter editions across Accounting &amp; CPA, Legal, Wealth Advisory, Healthcare, Real Estate, Insurance, and custom verticals—complete with a {totalLibraryCategories}+ category content library, unlimited OnTarget emails, social engagement reporting, multi-year Sales Orders, and a $50/mo Concierge desk.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <button
                id="hero-cta-sales-order"
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => onNavigate('sales-order')}
              >
                <FileSignature size={16} />
                Configure Sales Order
                <ArrowRight size={15} />
              </button>
              <button
                id="hero-cta-admin-center"
                type="button"
                className="btn btn-secondary btn-lg"
                onClick={() => onNavigate('admin')}
              >
                <Building2 size={16} />
                Open Administrative Center
              </button>
              <button
                id="hero-cta-playbook"
                type="button"
                className="btn btn-ghost btn-lg"
                onClick={() => onNavigate('playbook')}
              >
                Business &amp; ARR Playbook
              </button>
            </div>
          </div>

          <figure className="hero-figure" style={{ margin: 0 }}>
            <img
              src="/images/hero-editorial.jpg"
              alt="Curated multi-industry advisory broadsheets for accounting, legal, and wealth firms"
            />
            <figcaption className="hero-caption">
              <span>{allIndustries.length} Live Vertical Editions · {totalLibraryCategories}+ Curated Categories</span>
              <span className="font-mono" style={{ color: 'var(--brand-emerald)', fontWeight: 600 }}>
                3-Yr TCV: {formatCurrency(quote.contractTotal, 0)}
              </span>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Multi-Industry Interactive Edition Explorer */}
      <section className="container" style={{ padding: '48px 24px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 16,
            marginBottom: 20,
          }}
        >
          <div>
            <div className="eyebrow">Multi-Industry Architecture From Day One</div>
            <h2 className="font-serif" style={{ fontSize: 38, marginTop: 6 }}>
              Inspect Any Vertical Edition Live
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: 15, color: 'var(--ink-secondary)', maxWidth: 660 }}>
              Switch editions below to inspect its category taxonomy, curated articles, compliance posture, and 3-year tiered contract economics—or add a brand-new custom industry vertical immediately.
            </p>
          </div>
          <button
            id="btn-add-custom-vertical"
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowNewVertical(true)}
          >
            <Plus size={15} />
            Add Custom Industry Edition
          </button>
        </div>

        {/* Edition Tabs */}
        <div className="edition-tabs" role="tablist" aria-label="Industry editions" style={{ marginBottom: 24 }}>
          {allIndustries.map((ind) => {
            const active = ind.id === activeIndustryId;
            return (
              <button
                key={ind.id}
                id={`edition-tab-${ind.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                className={`edition-tab ${active ? 'active' : ''}`}
                onClick={() => setActiveIndustryId(ind.id)}
              >
                <span className="edition-dot" style={{ background: ind.accentColor || '#0F5132' }} />
                <span>{ind.name}</span>
                <span style={{ opacity: 0.7, fontSize: 11.5 }} className="font-mono">
                  {ind.categories?.length || 0} cats
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Broadsheet Preview + Vertical Economics Side-by-Side */}
        <div className="split-aside">
          <div className="broadsheet">
            <div
              className="broadsheet-masthead"
              style={{ background: activeIndustry?.accentColor || '#0F5132' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.12em', opacity: 0.88 }}>
                  Live Edition Preview · {activeIndustry?.complianceBadge}
                </span>
                <span className="font-mono" style={{ fontSize: 11.5, opacity: 0.9 }}>
                  Bi-Weekly or Monthly
                </span>
              </div>
              <h3 className="font-serif" style={{ fontSize: 34, color: '#ffffff', marginTop: 8 }}>
                {activeIndustry?.name}
              </h3>
              <p style={{ margin: '6px 0 0', fontSize: 14, opacity: 0.92 }}>
                {activeIndustry?.tagline}
              </p>
            </div>

            <img
              src="/images/newsletter-banner.jpg"
              alt="Client newsletter editorial header"
              className="broadsheet-banner-img"
            />

            {previewArticles.map((art) => (
              <div key={art.id} className="broadsheet-article">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                      color: activeIndustry?.accentColor || 'var(--brand-emerald)',
                    }}
                  >
                    {art.category}
                  </span>
                  <span className="tag">{art.articleType}</span>
                  <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{art.readMinutes || 3} min read</span>
                </div>
                <h4 className="font-serif" style={{ fontSize: 25 }}>{art.title}</h4>
                <p style={{ margin: '8px 0 0', fontSize: 14.5, color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
                  {art.summary}
                </p>
              </div>
            ))}
          </div>

          {/* Vertical Specs & 3-Year Contract Snapshot */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="paper paper-padded">
              <div className="eyebrow">3-Year Stepped Contract Schedule</div>
              <h3 className="font-serif" style={{ fontSize: 28, marginTop: 6 }}>
                {activeIndustry?.shortName || activeIndustry?.name} Pricing
              </h3>
              <p style={{ margin: '6px 0 16px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                Structured for Day-1 cash-positive growth with stepped multi-year loyalty savings and a contractual ≤10%/yr renewal cap.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid var(--border-hairline)' }}>
                  <span>Year 1 (20% Multi-Year Discount)</span>
                  <strong className="font-mono">{formatCurrency(quote.year1Price, 0)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid var(--border-hairline)' }}>
                  <span>Year 2 (10% Multi-Year Discount)</span>
                  <strong className="font-mono">{formatCurrency(quote.year2Price, 0)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid var(--border-hairline)' }}>
                  <span>Year 3 (Standard Base Rate)</span>
                  <strong className="font-mono">{formatCurrency(quote.year3Price, 0)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid var(--border-hairline)' }}>
                  <span>Content Management Add-On (36 mos)</span>
                  <strong className="font-mono">{formatCurrency(quote.contentManagementTotal, 0)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0 4px', fontSize: 15.5 }}>
                  <strong>3-Year Contract Total</strong>
                  <strong className="font-mono" style={{ color: 'var(--brand-emerald)' }}>
                    {formatCurrency(quote.contractTotal)}
                  </strong>
                </div>
              </div>

              <div className="paper-subtle" style={{ padding: 12, marginTop: 12, fontSize: 13 }}>
                <div>
                  <strong>Downpayment:</strong> <span className="font-mono">{formatCurrency(quote.downpayment)}</span> ·{' '}
                  <strong>Balance:</strong> <span className="font-mono">{quote.paymentsLeft} × {formatCurrency(quote.perPayment)}/mo</span>
                </div>
                <div style={{ marginTop: 4, color: 'var(--brand-ochre)', fontWeight: 600 }}>
                  Year-End Incentive: +3 complimentary months (39 months total)
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
                <button
                  id="btn-vertical-create-order"
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onNavigate('sales-order')}
                >
                  <FileSignature size={15} />
                  Generate {activeIndustry?.shortName} Sales Order
                </button>
                <button
                  id="btn-vertical-open-library"
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onNavigate('admin')}
                >
                  Explore {activeIndustry?.categories?.length || 0} Categories &amp; {previewTemplatesCount} OnTarget Templates
                </button>
              </div>
            </div>

            <div className="paper paper-padded">
              <div className="eyebrow">Practice Service-Line Mapping</div>
              <p style={{ margin: '6px 0 12px', fontSize: 13, color: 'var(--ink-secondary)' }}>
                Concierge editors curate every issue strictly around each client firm&apos;s active service offerings:
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {(activeIndustry?.serviceOfferings || []).map((svc) => (
                  <span key={svc} className="tag">{svc}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Complete Feature Architecture */}
      <section style={{ borderTop: '1px solid var(--border-hairline)', background: 'var(--bg-surface)', padding: '52px 0' }}>
        <div className="container">
          <div style={{ maxWidth: 680, marginBottom: 30 }}>
            <div className="eyebrow">Everything Included in Every Industry Edition</div>
            <h2 className="font-serif" style={{ fontSize: 38, marginTop: 6 }}>
              One Unified Platform Across Sales, Delivery, Concierge &amp; Analytics
            </h2>
          </div>

          <div className="grid-3">
            {[
              {
                icon: Layers,
                title: '70+ Category Editable Library',
                copy: 'General, Target, and Trigger articles plus OnTarget templates—fully editable and reusable across client websites, blogs, and social channels.',
                action: () => onNavigate('admin'),
                actionLabel: 'Browse Library',
              },
              {
                icon: Globe,
                title: 'Unlimited Distribution & Member DB',
                copy: 'Unlimited newsletters, unlimited OnTarget emails, and unlimited client, prospect, and referral contacts segmented by Tags and Custom Fields.',
                action: () => onNavigate('admin'),
                actionLabel: 'Open Member DB',
              },
              {
                icon: Sparkles,
                title: '$50/mo Concierge Curation Desk',
                copy: 'Dedicated editorial review of every upcoming edition to match each firm’s exact service lines—cancel anytime, engineered for 92%+ client retention.',
                action: () => onNavigate('concierge'),
                actionLabel: 'Open Concierge Desk',
              },
              {
                icon: ShieldCheck,
                title: 'Reputation-First Opt-In & Forms',
                copy: 'Embeddable sign-up forms for firm websites, email signatures, and social bios backed by a strict no-purchased or harvested list policy.',
                action: () => onNavigate('admin'),
                actionLabel: 'Sign-Up Form Studio',
              },
              {
                icon: FileSignature,
                title: '3-Year Sales Orders & "I Agree"',
                copy: 'Stepped 20% / 10% / 0% pricing, upfront downpayment schedules, Year-End 3-free-month incentives, and instant digital acceptance into onboarding.',
                action: () => onNavigate('sales-order'),
                actionLabel: 'Build Sales Order',
              },
              {
                icon: HelpCircle,
                title: 'Unlimited Support & Onboarding',
                copy: 'White-glove newsletter brand design, CSV contact import assistance, domain authentication, platform training, and online help in the Admin Center.',
                action: () => onNavigate('playbook'),
                actionLabel: 'View Playbook & SOPs',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="paper-subtle" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <Icon size={20} color="var(--brand-emerald)" strokeWidth={1.8} />
                  <h3 className="font-serif" style={{ fontSize: 24 }}>{item.title}</h3>
                  <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                    {item.copy}
                  </p>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ alignSelf: 'flex-start', paddingLeft: 0, marginTop: 'auto', color: 'var(--brand-emerald)' }}
                    onClick={item.action}
                  >
                    {item.actionLabel} <ArrowRight size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Add Custom Industry Vertical Modal */}
      {showNewVertical ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create custom industry vertical">
          <div className="modal-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <div className="eyebrow">Multi-Industry Engine</div>
                <h3 className="font-serif" style={{ fontSize: 30, marginTop: 2 }}>Launch a New Industry Edition</h3>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowNewVertical(false)}>
                Close
              </button>
            </div>
            <form onSubmit={handleCreateVertical} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <label htmlFor="cv-name">Edition Name *</label>
                  <input
                    id="cv-name"
                    className="input"
                    required
                    value={vName}
                    onChange={(e) => setVName(e.target.value)}
                    placeholder="Architecture & Engineering Edition"
                  />
                </div>
                <div className="field">
                  <label htmlFor="cv-color">Masthead Accent Color</label>
                  <input
                    id="cv-color"
                    type="color"
                    className="input"
                    style={{ height: 40, padding: 4 }}
                    value={vColor}
                    onChange={(e) => setVColor(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="cv-tagline">Edition Positioning Tagline</label>
                <input
                  id="cv-tagline"
                  className="input"
                  value={vTagline}
                  onChange={(e) => setVTagline(e.target.value)}
                  placeholder="Client project insights, zoning alerts, and sustainability briefings for A/E/C principals."
                />
              </div>
              <div className="grid-3" style={{ gap: 10 }}>
                <div className="field">
                  <label htmlFor="cv-price">Base Annual Price ($)</label>
                  <input
                    id="cv-price"
                    type="number"
                    min="500"
                    className="input"
                    value={vPrice}
                    onChange={(e) => setVPrice(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="cv-concierge">Concierge Add-On ($/mo)</label>
                  <input
                    id="cv-concierge"
                    type="number"
                    min="0"
                    className="input"
                    value={vConcierge}
                    onChange={(e) => setVConcierge(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="cv-compliance">Compliance Standard</label>
                  <input
                    id="cv-compliance"
                    className="input"
                    value={vCompliance}
                    onChange={(e) => setVCompliance(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="cv-cats">Starter Content Categories (comma-separated)</label>
                <textarea
                  id="cv-cats"
                  className="textarea"
                  style={{ minHeight: 74 }}
                  value={vCats}
                  onChange={(e) => setVCats(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="cv-services">Firm Service Offerings (comma-separated)</label>
                <input
                  id="cv-services"
                  className="input"
                  value={vServices}
                  onChange={(e) => setVServices(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowNewVertical(false)}>
                  Cancel
                </button>
                <button id="btn-save-custom-vertical" type="submit" className="btn btn-primary" disabled={savingVertical}>
                  <Check size={15} />
                  {savingVertical ? 'Creating Edition...' : 'Publish Industry Edition'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </main>
  );
}
