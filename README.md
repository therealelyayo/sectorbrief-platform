# SectorBrief — Multi-Industry Client Newsletter SaaS & Concierge Platform

**SectorBrief** is a turnkey multi-industry B2B client newsletter platform, content library, OnTarget email campaign engine, social engagement reporter, multi-year Sales Order & billing system, and Concierge Content Management operations suite built for professional service firms.

- **Live Custom URL:** https://sectorbrief-app.cloud.run
- **Cloud Run Default URL:** https://sectorbrief-pxeqvrxyha-ue.a.run.app

## Core Capabilities

1. **Multi-Industry Architecture (Day-One Vertical Catalog + Custom Vertical Builder)**
   - **6 Pre-Built Editions:** Accounting & CPA (**72 categories** across General, Target, Trigger & OnTarget Templates), Legal, Wealth & Financial Advisory, Healthcare & Dental, Commercial & Residential Real Estate, and Insurance & Employee Benefits (**180 categories**, **36 publication-ready articles**, **18 OnTarget email templates**).
   - **Custom Vertical Engine:** Launch additional industry editions directly in the app with custom pricing, compliance badges, category taxonomies, and service offerings.

2. **Multi-Year Sales Order, Digital `"I Agree"` Acceptance & Stripe Billing**
   - Reproduces the benchmark 3-year Accounting Edition agreement (`$12,060.00` total: Year 1 `$3,040` [20% off], Year 2 `$3,420` [10% off], Year 3 `$3,800`, `$50/mo` cancel-anytime Content Management add-on [`$1,800`], `$2,085.00` upfront downpayment + `35 × $285.00/mo`, Year-End +3 complimentary bonus months, `<= 10%/yr` renewal cap, strict no-purchased-list policy, and early-access clause).
   - Authenticated `"I Agree"` execution (`POST /api/orders/:orderId/accept`) locks the order as `active` and automatically queues a White-Glove Onboarding task in the Concierge Desk.
   - Stripe Checkout & signed webhook endpoints (`POST /api/billing/create-checkout`, `POST /api/billing/webhook`) work in **Sandbox Invoice Mode** immediately and switch automatically to **Live Stripe Checkout** when `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are mounted.

3. **Multi-Tenant Administrative Center**
   - **Branded Newsletter Builder & Scheduler:** Bi-weekly, monthly, or custom delivery cadence, custom website-linked banners, responsive email HTML compilation, and Website/Blog Markdown export.
   - **Editable 70+ Category Content Library:** Personalize any article or author custom firm articles/banners.
   - **Unlimited Member Database & Sign-Up Form Studio:** Tags, Custom Fields, CSV bulk import with mandatory anti-spam attestation, copyable iframe/email-signature embed snippets, and live hosted `/subscribe/:slug` forms with atomic global slug uniqueness (`/firmSlugs/{slug}`).
   - **Unlimited OnTarget Emails & Live Dispatch Engine:** Segmented ad-hoc broadcasts with merge tags, RFC 8058 signed one-click unsubscribe (`/api/public/unsubscribe`), Resend REST API + SMTP (`nodemailer`) support, and server-owned `deliveryLogs` audit receipts.
   - **Social Sharing & Engagement Report:** Multi-platform scheduling (LinkedIn, Facebook, X) with per-article, per-platform click reporting.
   - **Firm Brand Customizer & SPF/DKIM/DMARC DNS Pack Generator.**

4. **Concierge Desk, Business Playbook & Launch Kit**
   - Internal editorial review queue for the `$50/mo` Content Management add-on, onboarding & unlimited support task tracker, and interactive 8-step white-glove onboarding checklist.
   - Interactive multi-industry ARR & Day-1 cash-flow simulator, Managing Partner sales scripts, objection rebuttals, 70-firm weekly cohort SOPs, and full go-to-market playbooks in [`launch-kit/`](./launch-kit/).

## Local Development

```bash
bun install
npm run build
npm start
```

Server listens on `PORT` (default `8080`).

## Production Integrations (Environment Variables)

Mount secrets via Secret Manager (never commit `.env` files):
- `STRIPE_SECRET_KEY` — Enables live Stripe Checkout for downpayments + monthly installments
- `STRIPE_WEBHOOK_SECRET` — Verifies Stripe `checkout.session.completed` webhooks at `/api/billing/webhook`
- `RESEND_API_KEY` — Enables live email delivery via Resend API (takes precedence over SMTP)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE` — Enables live SMTP delivery via Nodemailer
- `EMAIL_FROM` — Authenticated sender address (e.g. `briefings@yourdomain.com`)
- `UNSUBSCRIBE_HMAC_SECRET` — Signing secret for RFC 8058 one-click unsubscribe links

See [`launch-kit/05-production-integrations-and-scaling.md`](./launch-kit/05-production-integrations-and-scaling.md) for complete setup instructions.
