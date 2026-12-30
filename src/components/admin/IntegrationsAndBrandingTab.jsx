import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  Globe,
  Mail,
  Palette,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.jsx';
import { formatCurrency } from '../../data/businessPlaybook.js';

const PRESET_SWATCHES = [
  { label: 'Forest Emerald', hex: '#0F5132' },
  { label: 'Navy Counsel', hex: '#1E3A5F' },
  { label: 'Private Wealth', hex: '#1B4332' },
  { label: 'Clinical Teal', hex: '#115E59' },
  { label: 'Brick Realty', hex: '#7C2D12' },
  { label: 'Executive Indigo', hex: '#312E81' },
];

export default function IntegrationsAndBrandingTab({ firm, activeIndustry }) {
  const {
    user,
    integrationsStatus,
    billingEvents,
    deliveryLogs,
    updateFirm,
    dispatchEmail,
    showToast,
  } = usePlatform();

  const [brandName, setBrandName] = useState(firm?.name || '');
  const [tagline, setTagline] = useState(firm?.tagline || '');
  const [accentColor, setAccentColor] = useState(firm?.accentColor || activeIndustry?.accentColor || '#0F5132');
  const [websiteUrl, setWebsiteUrl] = useState(firm?.websiteUrl || '');
  const [phone, setPhone] = useState(firm?.phone || '');
  const [address, setAddress] = useState(firm?.address || '');
  const [signupHeading, setSignupHeading] = useState(firm?.signupHeading || '');
  const [signupDescription, setSignupDescription] = useState(firm?.signupDescription || '');
  const [savingBrand, setSavingBrand] = useState(false);

  // Live Email Dispatch Tester
  const [testEmail, setTestEmail] = useState('');
  const [dispatchSubject, setDispatchSubject] = useState(
    `${firm?.name || 'SectorBrief'} — Client Briefing Dispatch Verification`
  );
  const [dispatchBody, setDispatchBody] = useState(
    'Hello {{first_name}},\n\nHere is your curated executive briefing from {{firm_name}}. Every issue is delivered strictly to verified opt-in clients and referral partners with instant one-click unsubscribe protection.\n\nWarm regards,\n{{firm_name}}'
  );
  const [dispatching, setDispatching] = useState(false);
  const [dispatchResult, setDispatchResult] = useState(null);
  const [copiedDns, setCopiedDns] = useState(false);

  const sendingDomain = useMemo(() => {
    try {
      const u = new URL(websiteUrl || firm?.websiteUrl || 'https://yourfirm.com');
      return u.hostname.replace(/^www\./, '');
    } catch {
      return 'yourfirm.com';
    }
  }, [websiteUrl, firm]);

  const dnsRecords = useMemo(
    () => [
      { type: 'TXT', host: '@', value: 'v=spf1 include:_spf.sectorbrief.io include:amazonses.com ~all', purpose: 'SPF Sender Authorization' },
      { type: 'CNAME', host: `sb1._domainkey.${sendingDomain}`, value: 'dkim1.mail.sectorbrief.io', purpose: '2048-bit DKIM Key 1' },
      { type: 'CNAME', host: `sb2._domainkey.${sendingDomain}`, value: 'dkim2.mail.sectorbrief.io', purpose: '2048-bit DKIM Key 2' },
      { type: 'TXT', host: `_dmarc.${sendingDomain}`, value: `v=DMARC1; p=quarantine; rua=mailto:dmarc@${sendingDomain}; adkim=s; aspf=s`, purpose: 'DMARC Alignment Policy' },
    ],
    [sendingDomain]
  );

  async function handleSaveBranding(e) {
    e.preventDefault();
    if (!firm?.id || String(firm.id).startsWith('sample-') || String(firm.id).startsWith('firm-')) {
      showToast('Create or load a firm workspace first to save custom branding.');
      return;
    }
    setSavingBrand(true);
    try {
      await updateFirm(firm.id, {
        name: brandName.trim() || firm.name,
        tagline,
        accentColor,
        websiteUrl,
        phone,
        address,
        signupHeading,
        signupDescription,
      });
    } finally {
      setSavingBrand(false);
    }
  }

  async function handleDispatch(e) {
    e.preventDefault();
    setDispatching(true);
    setDispatchResult(null);
    try {
      const res = await dispatchEmail({
        kind: 'newsletter',
        firmId: firm?.id && !String(firm.id).startsWith('firm-') ? firm.id : 'default-firm',
        subject: dispatchSubject,
        textBody: dispatchBody,
        testRecipientEmail: testEmail.trim(),
      });
      if (res) setDispatchResult(res);
    } catch (err) {
      showToast(err?.message || 'Dispatch failed.');
    } finally {
      setDispatching(false);
    }
  }

  function copyDnsPack() {
    const text = dnsRecords.map((r) => `${r.type}\t${r.host}\t${r.value}\t# ${r.purpose}`).join('\n');
    navigator.clipboard?.writeText(text);
    setCopiedDns(true);
    showToast('SPF / DKIM / DMARC records copied for your IT team.');
    window.setTimeout(() => setCopiedDns(false), 2000);
  }

  const stripeLive = integrationsStatus?.stripe?.configured;
  const emailProvider = integrationsStatus?.email?.provider || 'sandbox';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Integration Status Strip */}
      <div className="grid-2">
        <div className="paper paper-padded">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CreditCard size={18} color="var(--brand-emerald)" />
              <h3 className="font-serif" style={{ fontSize: 24 }}>Stripe Payments &amp; Subscriptions</h3>
            </div>
            <span className={`tag ${stripeLive ? 'tag-emerald' : 'tag-ochre'}`}>
              {stripeLive ? 'Live Stripe Connected' : 'Sandbox Invoice Mode'}
            </span>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            Supports upfront downpayments ($2,085.00 benchmark) plus automatic monthly installment schedules (35 &times; $285.00/mo) and signed Stripe webhooks (<code className="font-mono">/api/billing/webhook</code>).
          </p>
          <div className="paper-subtle" style={{ padding: 12, fontSize: 12.5 }}>
            <div>
              <strong>Status:</strong>{' '}
              {stripeLive
                ? 'Live Stripe Checkout active. New Sales Orders redirect to hosted Stripe payment links.'
                : 'Recording sandbox invoices and receipts immediately. To enable live card/ACH collection, mount STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in your server secrets.'}
            </div>
          </div>
        </div>

        <div className="paper paper-padded">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Mail size={18} color="var(--brand-emerald)" />
              <h3 className="font-serif" style={{ fontSize: 24 }}>Email Dispatch &amp; Deliverability</h3>
            </div>
            <span className={`tag ${emailProvider !== 'sandbox' ? 'tag-emerald' : 'tag-ochre'}`}>
              {emailProvider === 'resend'
                ? 'Resend API Live'
                : emailProvider === 'smtp'
                  ? 'SMTP Live'
                  : 'Preflight & Sandbox Mode'}
            </span>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            Enforces verified opt-in filtering (<code className="font-mono">consentAttested == true</code>), RFC 8058 signed one-click unsubscribe headers (<code className="font-mono">/api/public/unsubscribe</code>), and CAN-SPAM footers on every send.
          </p>
          <div className="paper-subtle" style={{ padding: 12, fontSize: 12.5 }}>
            <div>
              <strong>Sender:</strong> <code className="font-mono">{integrationsStatus?.email?.fromAddress || 'briefings@sectorbrief.io'}</code>
              {' · '}
              {emailProvider === 'sandbox'
                ? 'Set RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS to switch from Preflight to live inbox delivery.'
                : 'Live inbox transmission active.'}
            </div>
          </div>
        </div>
      </div>

      {/* Brand Customizer + Email Dispatch Runner */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="paper paper-padded">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <Palette size={18} color="var(--brand-emerald)" />
            <h2 className="font-serif" style={{ fontSize: 28 }}>Firm Brand &amp; Masthead Customizer</h2>
          </div>
          <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            Customize your newsletter masthead palette, firm tagline, physical compliance address, and hosted sign-up form copy.
          </p>

          <form onSubmit={handleSaveBranding} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label htmlFor="brand-firm-name">Firm Masthead Name</label>
              <input
                id="brand-firm-name"
                className="input"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="McElroy & Company PC, CPAs"
              />
            </div>
            <div className="field">
              <label htmlFor="brand-tagline">Editorial Tagline</label>
              <input
                id="brand-tagline"
                className="input"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Proactive Tax Strategy & Client Advisory Briefings"
              />
            </div>
            <div className="field">
              <label htmlFor="brand-color-picker">Masthead Accent Color</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <input
                  id="brand-color-picker"
                  type="color"
                  className="input"
                  style={{ width: 54, height: 38, padding: 3 }}
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                />
                {PRESET_SWATCHES.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    className="tag"
                    style={{
                      cursor: 'pointer',
                      borderColor: accentColor === s.hex ? s.hex : undefined,
                      background: accentColor === s.hex ? 'var(--bg-surface)' : undefined,
                    }}
                    onClick={() => setAccentColor(s.hex)}
                  >
                    <span className="edition-dot" style={{ background: s.hex }} />
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="brand-website">Firm Website URL</label>
                <input
                  id="brand-website"
                  className="input"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://mcelroycpa.com"
                />
              </div>
              <div className="field">
                <label htmlFor="brand-phone">Firm Phone</label>
                <input
                  id="brand-phone"
                  className="input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(972) 555-0148"
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="brand-address">CAN-SPAM Physical Mailing Address</label>
              <input
                id="brand-address"
                className="input"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="5002 Morris Ave, Addison TX 75001"
              />
            </div>
            <div className="field">
              <label htmlFor="brand-signup-heading">Hosted Sign-Up Form Heading</label>
              <input
                id="brand-signup-heading"
                className="input"
                value={signupHeading}
                onChange={(e) => setSignupHeading(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="brand-signup-desc">Hosted Sign-Up Form Description</label>
              <textarea
                id="brand-signup-desc"
                className="textarea"
                style={{ minHeight: 70 }}
                value={signupDescription}
                onChange={(e) => setSignupDescription(e.target.value)}
              />
            </div>
            <button id="btn-save-firm-branding" type="submit" className="btn btn-primary" disabled={savingBrand}>
              <Check size={15} />
              {savingBrand ? 'Saving Brand Identity...' : 'Save Firm Brand Settings'}
            </button>
          </form>
        </div>

        {/* Live Email Dispatch Console + SPF/DKIM/DMARC Pack */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="paper paper-padded">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Send size={17} color="var(--brand-emerald)" />
              <h2 className="font-serif" style={{ fontSize: 28 }}>Dispatch &amp; Preflight Console</h2>
            </div>
            <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
              Send a live proof to a single test inbox or dispatch to all verified opt-in subscribers in this firm workspace.
            </p>
            <form onSubmit={handleDispatch} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field">
                <label htmlFor="dispatch-test-email">Single Test Recipient (leave blank to target all opt-in contacts)</label>
                <input
                  id="dispatch-test-email"
                  type="email"
                  className="input"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="partner@yourfirm.com"
                />
              </div>
              <div className="field">
                <label htmlFor="dispatch-subject">Subject Line</label>
                <input
                  id="dispatch-subject"
                  className="input"
                  required
                  value={dispatchSubject}
                  onChange={(e) => setDispatchSubject(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="dispatch-body">Message Text (supports {'{{first_name}}'}, {'{{company}}'}, {'{{firm_name}}'})</label>
                <textarea
                  id="dispatch-body"
                  className="textarea"
                  style={{ minHeight: 110 }}
                  value={dispatchBody}
                  onChange={(e) => setDispatchBody(e.target.value)}
                />
              </div>
              <button id="btn-run-email-dispatch" type="submit" className="btn btn-primary" disabled={dispatching}>
                <Send size={14} />
                {dispatching ? 'Dispatching...' : testEmail.trim() ? 'Send Test Proof' : 'Dispatch to Opt-In Subscribers'}
              </button>
            </form>

            {dispatchResult ? (
              <div className="banner banner-info" style={{ marginTop: 14 }}>
                <span>{dispatchResult.message}</span>
              </div>
            ) : null}
          </div>

          {/* SPF / DKIM / DMARC DNS Authentication Generator */}
          <div className="paper paper-padded">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Globe size={17} color="var(--brand-emerald)" />
                <h3 className="font-serif" style={{ fontSize: 22 }}>
                  Domain Auth DNS Pack ({sendingDomain})
                </h3>
              </div>
              <button id="btn-copy-dns-pack" type="button" className="btn btn-secondary btn-sm" onClick={copyDnsPack}>
                {copiedDns ? <Check size={13} /> : <Copy size={13} />}
                {copiedDns ? 'Copied' : 'Copy DNS'}
              </button>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Host</th>
                    <th>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {dnsRecords.map((r) => (
                    <tr key={`${r.type}-${r.host}`}>
                      <td><span className="tag">{r.type}</span></td>
                      <td className="font-mono" style={{ fontSize: 11.5 }}>{r.host}</td>
                      <td className="font-mono" style={{ fontSize: 11.5, wordBreak: 'break-all' }}>{r.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Audit Ledgers: Delivery Logs + Billing Events */}
      <div className="grid-2">
        <div className="paper paper-padded">
          <h3 className="font-serif" style={{ fontSize: 24, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={17} color="var(--brand-emerald)" />
            Email Delivery Audit Log ({deliveryLogs.length})
          </h3>
          {deliveryLogs.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-muted)' }}>
              {user
                ? 'Run a test proof or campaign dispatch above to record an immutable delivery receipt.'
                : 'Sign in with Google and run a dispatch to view verified delivery audit logs.'}
            </p>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Provider</th>
                    <th>Sent / Suppressed</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveryLogs.slice(0, 8).map((log) => (
                    <tr key={log.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{log.subject}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{log.sampleRecipient || log.firmName}</div>
                      </td>
                      <td><span className="tag">{log.provider}</span></td>
                      <td className="font-mono">{log.recipientCount} / {log.suppressedCount}</td>
                      <td><span className="tag tag-emerald">{String(log.status).replace(/_/g, ' ')}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="paper paper-padded">
          <h3 className="font-serif" style={{ fontSize: 24, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
            <CreditCard size={17} color="var(--brand-emerald)" />
            Billing &amp; Checkout Receipts ({billingEvents.length})
          </h3>
          {billingEvents.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-muted)' }}>
              No billing checkouts recorded yet. Collect a downpayment from the Sales Orders screen to see receipts here.
            </p>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice / Order</th>
                    <th>Downpayment</th>
                    <th>Monthly Plan</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {billingEvents.slice(0, 8).map((ev) => (
                    <tr key={ev.id}>
                      <td>
                        <div style={{ fontWeight: 600 }} className="font-mono">{ev.invoiceNumber}</div>
                        <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{ev.clientName} (SO #{ev.orderNumber})</div>
                      </td>
                      <td className="font-mono">{formatCurrency(ev.downpaymentAmount)}</td>
                      <td className="font-mono">{ev.paymentsLeft} × {formatCurrency(ev.recurringAmount)}</td>
                      <td>
                        <span className={`tag ${ev.mode === 'live' ? 'tag-emerald' : 'tag-ochre'}`}>
                          {String(ev.status).replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
