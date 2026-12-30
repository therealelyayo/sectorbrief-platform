import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-react';

export default function PublicSubscribePage({ slug, onBack }) {
  const [loading, setLoading] = useState(true);
  const [firm, setFirm] = useState(null);
  const [loadError, setLoadError] = useState('');

  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [company, setCompany] = useState('');
  const [sourceChannel, setSourceChannel] = useState('Website Sign-Up Form');
  const [consentAttested, setConsentAttested] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    fetch(`/api/public/firm/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (res.ok && data.firm) {
          setFirm(data.firm);
        } else {
          setLoadError(
            data.error ||
              'This newsletter sign-up form is not yet published. Sign in and create or seed a firm workspace first.'
          );
        }
      })
      .catch(() => {
        if (active) setLoadError('Unable to reach subscription service.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');
    setSubmittedMsg('');
    if (!consentAttested) {
      setSubmitError('Please confirm your direct opt-in consent to subscribe.');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch('/api/public/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firmId: firm?.id,
          firmSlug: slug,
          email,
          firstName,
          lastName,
          company,
          sourceChannel,
          consentAttested,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setSubmitError(data.error || 'Subscription failed.');
      } else {
        setSubmittedMsg(data.message || 'Subscribed successfully.');
        setEmail('');
        setFirstName('');
        setLastName('');
        setCompany('');
        setConsentAttested(false);
      }
    } catch {
      setSubmitError('Network error while submitting subscription.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container" style={{ maxWidth: 640, padding: '48px 20px 80px' }}>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onBack} style={{ marginBottom: 18 }}>
        <ArrowLeft size={14} />
        Back to SectorBrief
      </button>

      <div className="paper" style={{ overflow: 'hidden' }}>
        <div
          style={{
            padding: '28px 32px',
            background: firm?.accentColor || 'var(--brand-emerald)',
            color: '#ffffff',
          }}
        >
          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.12em', opacity: 0.85 }}>
            Official Client Newsletter Sign-Up
          </div>
          <h1 className="font-serif" style={{ fontSize: 34, color: '#ffffff', marginTop: 6 }}>
            {loading ? 'Loading newsletter form...' : firm?.signupHeading || 'Client Briefing Subscription'}
          </h1>
          {firm?.name ? (
            <p style={{ margin: '8px 0 0', fontSize: 14, opacity: 0.92 }}>
              Published by {firm.name} {firm.tagline ? `— ${firm.tagline}` : ''}
            </p>
          ) : null}
        </div>

        <div className="paper-padded">
          {loading ? (
            <p style={{ color: 'var(--ink-muted)' }}>Loading firm subscription details...</p>
          ) : loadError ? (
            <div className="banner banner-warning" role="alert">
              <span>{loadError}</span>
            </div>
          ) : submittedMsg ? (
            <div style={{ textAlign: 'center', padding: '18px 8px' }}>
              <CheckCircle2 size={42} color="var(--brand-emerald)" style={{ marginBottom: 10 }} />
              <h2 className="font-serif" style={{ fontSize: 28 }}>
                Subscription Confirmed
              </h2>
              <p style={{ color: 'var(--ink-secondary)', marginTop: 8 }}>{submittedMsg}</p>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ marginTop: 14 }}
                onClick={() => setSubmittedMsg('')}
              >
                Subscribe Another Colleague
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 14.5 }}>
                {firm?.signupDescription}
              </p>

              {submitError ? (
                <div className="banner banner-error" role="alert">
                  <span>{submitError}</span>
                </div>
              ) : null}

              <div className="grid-2">
                <div className="field">
                  <label htmlFor="sub-first-name">First Name</label>
                  <input
                    id="sub-first-name"
                    className="input"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Jordan"
                  />
                </div>
                <div className="field">
                  <label htmlFor="sub-last-name">Last Name</label>
                  <input
                    id="sub-last-name"
                    className="input"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Ellis"
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="sub-email">Work Email Address</label>
                <input
                  id="sub-email"
                  type="email"
                  className="input"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@company.com"
                />
              </div>

              <div className="grid-2">
                <div className="field">
                  <label htmlFor="sub-company">Company / Organization</label>
                  <input
                    id="sub-company"
                    className="input"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Ellis Manufacturing LLC"
                  />
                </div>
                <div className="field">
                  <label htmlFor="sub-channel">Where did you find us?</label>
                  <select
                    id="sub-channel"
                    className="select"
                    value={sourceChannel}
                    onChange={(e) => setSourceChannel(e.target.value)}
                  >
                    <option value="Website Sign-Up Form">Firm Website</option>
                    <option value="Email Signature">Partner Email Signature</option>
                    <option value="LinkedIn / Social">LinkedIn / Social Media</option>
                    <option value="Client Referral">Referral / Event</option>
                  </select>
                </div>
              </div>

              <label className="checkbox-row">
                <input
                  id="sub-consent"
                  type="checkbox"
                  checked={consentAttested}
                  onChange={(e) => setConsentAttested(e.target.checked)}
                />
                <span>
                  I opt in directly to receive newsletter briefings and OnTarget alerts from{' '}
                  <strong>{firm?.name}</strong>. I can unsubscribe in one click at any time.
                </span>
              </label>

              <button id="btn-submit-public-subscribe" type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
                {submitting ? 'Confirming Subscription...' : 'Subscribe to Client Briefings'}
              </button>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12,
                  color: 'var(--ink-muted)',
                  paddingTop: 6,
                  borderTop: '1px solid var(--border-hairline)',
                }}
              >
                <ShieldCheck size={15} color="var(--brand-emerald)" />
                <span>Reputation Protected: Direct opt-in only. Purchased or harvested lists are strictly prohibited.</span>
              </div>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
