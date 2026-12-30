# SectorBrief — Concierge Operations, 14-Day Onboarding & Anti-Spam Policy Manual

**Document Classification:** Customer Success, Editorial Production & Deliverability SOP  
**Onboarding SLA:** 14 Calendar Days (Early-Access Eligible — ~220 Minutes Total Internal Labor)  
**Concierge Capacity Standard:** 70–75 Active Firms per Concierge Account Manager (Zero Missed Sends)  
**Deliverability Mandate:** ≥ 98.5% Inbox Placement | < 0.50% Hard Bounce | < 0.08% FBL Complaints | Zero Purchased Lists

---

## 1. The 14-Day White-Glove Onboarding SOP

The moment a Sales Order is executed via `"I Agree"`, SectorBrief automatically logs a high-priority `onboarding_setup` ticket in `conciergeTasks`. Under our **Early-Access Onboarding Clause**, all 8 milestones execute immediately—often launching the firm's inaugural issue *before* their first recurring monthly installment is billed.

### 1.1 Master 8-Step Onboarding Timeline (Total Internal Labor: 220 Min / ~$275 Cost)

| Step | Milestone | Target Window | Primary Owner | Internal SLA | Concrete Deliverable |
| :---: | :--- | :---: | :--- | :---: | :--- |
| **1** | **Newsletter Brand Design** | Days 1–2 | Onboarding Designer | 45 min | Approved desktop + mobile branded HTML masthead, hex palette & partner sign-off |
| **2** | **SPF / DKIM / DMARC Domain Auth** | Days 2–4 | Deliverability Eng. + Client IT | 30 min | 100% cryptographic pass on sending subdomain (`brief.firmname.com`) |
| **3** | **Contact CSV Import & List Audit** | Days 3–5 | Onboarding Spec. + Champion | 35 min | Cleaned, deduplicated, provenance-attested subscriber database |
| **4** | **Sign-Up Form Placement** | Days 5–7 | Onboarding Spec. + Webmaster | 25 min | Live `/subscribe/:slug` page, website embed & partner email-signature link |
| **5** | **Service-Line Profile Intake** | Days 6–8 | Assigned Concierge AM | 30 min | Locked Editorial Matrix (included topics, explicit exclusions, cohort assignment) |
| **6** | **First Test Send & QA Audit** | Days 9–10 | Concierge AM + QA Seeds | 20 min | Verified rendering across Outlook/Gmail/iOS Dark Mode + spam score < 1.0 |
| **7** | **Admin Center Training** | Days 10–12 | Concierge AM | 20 min | Trained Firm Champion, role logins active & 1-page quick-reference PDF |
| **8** | **Go-Live Cadence Activation** | Days 12–14 | Concierge AM | 15 min | Inaugural issue dispatched, 24-hr telemetry clean & T+3 Day Recap delivered |

### 1.2 Detailed Step-by-Step Operational Gates

- **Step 1 (Days 1–2 — Brand Design):** Capture SVG/PNG logo, primary/secondary brand hex codes, partner headshot/credentials, and consultation CTA destination (Calendly, phone, or `mailto:`). Compile inside SectorBrief's inline HTML template and obtain 1-click written sign-off from Managing Partner or Champion.
- **Step 2 (Days 2–4 — Domain Authentication):** Provision dedicated sending subdomain (`brief.firmname.com`), issue the copy-paste IT DNS Handoff email (Section 2 below), verify propagation via `dig`, and confirm `Reply-To` delivers directly to a monitored firm mailbox (never `noreply@`).
- **Step 3 (Days 3–5 — Contact Import & Anti-Spam Audit):** Export active clients, warm prospects, and COI referral partners (attorneys, bankers, wealth advisors) from Practice CS, CCH Axcess, Karbon, Clio, or Wealthbox. Collect signed **List Provenance Attestation**, normalize `firstName`/`lastName`/`company`, segment `client` vs. `prospect` vs. `referral_partner`, and quarantine syntax/MX/disposable/role (`info@`, `admin@`) addresses.
- **Step 4 (Days 5–7 — Sign-Up Form Placement):** Activate SectorBrief's hosted subscribe page (`/subscribe/{{firmSlug}}`) backed by `POST /api/public/subscribe` (which enforces `consentAttested: true` server-side). Add footer/resources embed to the firm website and supply every partner a 1-line email signature link: *"Subscribe to our Monthly Client Advisory Briefing →"*.
- **Step 5 (Days 6–8 — Service-Line Profile Intake):** Conduct a crisp 20-minute intake call locking: (a) core services to highlight (e.g., S-Corp Tax, CAS, Real Estate Cost Seg), (b) **strict topic exclusions** (e.g., exclude International Tax or Nonprofit 990 if firm doesn't serve those niches), (c) seasonal firm announcements/closures, and (d) Cohort assignment (**A, B, C, or D**).
- **Step 6 (Days 9–10 — First Test Send):** Send inaugural issue to internal partners + QA seed accounts (Microsoft 365/Outlook Windows, Gmail Web/App, Apple Mail Light & Dark Mode). Verify fallback merge tags (`"Valued Client"` when first name blank), all CTA URLs, physical street address, and RFC 8058 1-click unsubscribe.
- **Step 7 (Days 10–12 — Admin Center Training):** 20-minute screen-share showing Firm Champion how to view upcoming proofs, request 1-click article swaps, upload new clients, trigger OnTarget deadline reminders, and read the post-send Partner Engagement Digest.
- **Step 8 (Days 12–14 — Go-Live Activation):** Release inaugural issue during optimal B2B local window (Tue–Thu, 7:30–9:00 AM). Monitor bounces/complaints for 24 hours, send the **T+3 Day Inaugural Performance Recap**, and book a 30-day check-in.

---

## 2. Copy-Paste IT DNS Handoff Email (SPF / DKIM / DMARC Setup)

*Forward this exact template to the client firm's Champion so they can pass it verbatim to their external MSP, IT administrator, or domain registrar manager.*

---

**Subject:** `Quick DNS Request (5 Mins): Email Authentication for {{FirmName}}'s Client Newsletter`

> Hi `[IT Provider / MSP Contact Name]`,
>
> We are launching **{{FirmName}}**'s new monthly client advisory newsletter through **SectorBrief** and need to add a few standard DNS records on a dedicated subdomain (**`brief.{{firm-domain.com}}`**) so our client briefings authenticate cleanly under SPF, DKIM, and DMARC without touching our primary corporate Microsoft 365 / Google Workspace mail flow.
>
> Please add the following records to **`{{firm-domain.com}}`** DNS (TTL: `3600` or Auto; if using Cloudflare, please set Proxy Status to **DNS Only / Grey Cloud**):
>
> | Record Type | Host / Name | Value / Target | Purpose |
> | :---: | :--- | :--- | :--- |
> | **TXT** | `brief` | `v=spf1 include:_spf.sectorbrief-mail.com ~all` | Authorizes newsletter sending subdomain (SPF) |
> | **CNAME** *(or TXT)* | `sb1._domainkey.brief` | `sb1.dkim.sectorbrief-mail.com` *(or provider DKIM key)* | 2048-bit cryptographic DKIM signature #1 |
> | **CNAME** *(or TXT)* | `sb2._domainkey.brief` | `sb2.dkim.sectorbrief-mail.com` *(or Resend/ESP DKIM #2)* | 2048-bit cryptographic DKIM signature #2 |
> | **CNAME** | `bounces.brief` | `feedback.sectorbrief-mail.com` | Custom Return-Path for strict SPF alignment |
> | **CNAME** | `links.brief` | `track.sectorbrief-mail.com` | Branded click/open tracking subdomain |
> | **TXT** | `_dmarc.brief` | `v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc@sectorbrief.com; adkim=r; aspf=r;` | Enforces DMARC alignment & telemetry reporting |
>
> *(Note: If our root domain already has a DMARC policy at `_dmarc.{{firm-domain.com}}`, adding `_dmarc.brief` safely governs the newsletter subdomain independently. If your team uses Resend or custom SMTP relay credentials, SectorBrief's Deliverability Engineer will paste the exact provider-generated DKIM host values into the table above prior to sending.)*
>
> **Important Notes for IT:**
> - **Zero impact on daily firm email:** Do **not** alter our root MX records or primary `@{{firm-domain.com}}` SPF record.
> - **Reply-To routing:** Client replies will route directly to **`{{ReplyToMailbox}}`** (`e.g., partner@firmname.com`).
> - Once published, simply reply "Done" and SectorBrief's onboarding team will run automated verification (`SPF=pass`, `DKIM=pass`, `DMARC=pass`).
>
> Thank you!  
> `[Managing Partner / Office Manager Name]`  
> `{{FirmName}}`  
> *CC: SectorBrief Deliverability Onboarding (`onboarding@sectorbrief.com`)*

### Quick Verification Commands for SectorBrief Deliverability Engineer
```bash
# Confirm SPF, DKIM, Return-Path, and DMARC propagation
dig TXT brief.firmname.com +short
dig CNAME sb1._domainkey.brief.firmname.com +short
dig TXT _dmarc.brief.firmname.com +short
```

---

## 3. The 4-Cohort Weekly Concierge Curation Schedule (70–75 Firms / AM)

### 3.1 Why 4-Cohort Load Balancing Enables Zero Missed Sends

If 75 CPA firms all send on the 1st of the month, a single Concierge Account Manager faces an impossible production wall—and quality collapses. SectorBrief solves this structurally by distributing every Concierge Manager's book evenly across **four staggered weekly cohorts (A, B, C, D)** of **18–19 firms per week**:

| Send Cohort | Active Accounts / AM | Editorial Curation Window | Proof Released to Firm Champion | 48-Hr Silent-Approve Cutoff | Live Dispatch Window (Local Time) | Partner Digest Delivered |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- |
| **Cohort A** | **18 Firms** | Prior Week Mon–Wed | Prior Week **Thu 10:00 AM** | Week 1 **Mon 10:00 AM** | Week 1 **Tue–Thu 7:30–9:00 AM** | Week 1 Fri / Week 2 Mon |
| **Cohort B** | **19 Firms** | Week 1 Mon–Wed | Week 1 **Thu 10:00 AM** | Week 2 **Mon 10:00 AM** | Week 2 **Tue–Thu 7:30–9:00 AM** | Week 2 Fri / Week 3 Mon |
| **Cohort C** | **19 Firms** | Week 2 Mon–Wed | Week 2 **Thu 10:00 AM** | Week 3 **Mon 10:00 AM** | Week 3 **Tue–Thu 7:30–9:00 AM** | Week 3 Fri / Week 4 Mon |
| **Cohort D** | **18 Firms** | Week 3 Mon–Wed | Week 3 **Thu 10:00 AM** | Week 4 **Mon 10:00 AM** | Week 4 **Tue–Thu 7:30–9:00 AM** | Week 4 Fri / Next Wk Mon |
| **Total** | **74 Firms** | Steady ~18–19/wk | Zero End-of-Month Crush | 100% On-Time Lock | Optimal B2B Inbox Windows | Warm Lead Follow-Up |

- **Bi-Weekly / Tax-Alert Overlay:** Firms electing Bi-Weekly sends (or seasonal Q1 Tax Alerts) map cleanly onto alternating **Cohort A+C** (Weeks 1 & 3) or **Cohort B+D** (Weeks 2 & 4) using a streamlined 2-article Executive Brief format (~12 minutes curation time), preserving the 70–75 firm capacity ceiling without burnout.

### 3.2 Per-Issue 22-Minute Concierge Production Budget (6-Step SOP)

| Step | Timing | Production Phase | Owner | Time Budget | Mandatory Quality Gate |
| :---: | :---: | :--- | :--- | :---: | :--- |
| **1** | **T-10 Bus. Days** | Vertical Master Editorial Release | Managing Editor & Writers | 0 min (AM) | 12–15 compliance-checked articles published per vertical; dates verified |
| **2** | **T-7 Bus. Days** | Service-Line Profile Matching & Curation | Concierge AM | **8 min** | Zero excluded-topic leakage; ≥ 1 high-margin advisory cross-sell piece |
| **3** | **T-5 Bus. Days** | Branded Layout Assembly & Preflight QA | Concierge AM | **6 min** | 100% live links resolved; spam score < 1.0; Outlook/mobile dark-mode pass |
| **4** | **T-3 Bus. Days** | Client Approval Proof (48-Hr Silent-Approve) | Concierge AM → Champion | **3 min** | 1-click "Approve Now" or "Swap Article / Add Note" delivered Thu 10 AM |
| **5** | **T-1 Bus. Day** | Deliverability & Suppression Hygiene Gate | Platform + Concierge AM | **2 min** | Hard bounces/unsubscribes stripped; SPF/DKIM/DMARC 100% green |
| **6** | **Send → T+3** | Staggered Dispatch & Engagement Digest | Automated ESP + AM | **3 min** | Flag any bounce > 1.5% or open drop > 10 pts; deliver hot-clicker digest |
| **Total** | — | **Full Monthly Issue Production Cycle** | **Concierge AM** | **22 min / firm** | **27.5 hrs/mo core curation across 75 firms** *(leaves 130+ FTE hrs/mo for onboarding, custom swaps, bi-weekly alerts & retention calls)* |

### 3.3 The 48-Hour Silent-Approve Workflow (Copy-Paste Proof Email)

**Why It Matters:** During February–April tax season, CPA partners *cannot* be chased across 4 follow-up emails for approval. Every client agrees at onboarding to the **48-Hour Silent-Approve Rule**—retaining 100% veto power while guaranteeing zero missed sends.

**Subject:** `[Proof Ready — Auto-Sends {{SendDate}}] {{FirmName}} {{Month}} Client Advisory Briefing`

> Hi {{ChampionFirstName}},
>
> Your **{{Month}} Client Advisory Briefing** for **{{FirmName}}** is curated, QA-tested, and ready for your quick glance!
>
> **Selected Articles (Matched to Your Service-Line Profile):**
> 1. *{{Article1Title}}* — `[Service Line Tag]`
> 2. *{{Article2Title}}* — `[Advisory Cross-Sell CTA]`
> 3. *{{Article3Title}}* — `[Target Industry Niche]`
> 4. *{{Article4Title}}* — `[Timely Deadline / Trigger]`
>
> **Preview Your Full Branded Issue:** `[1-Click Preview Link]`
>
> **Action Options (Zero Hassle):**
> - **Looks Great (1 Click — or Do Nothing):** Click `[Approve Now]` or simply ignore this email if you're swamped—your issue will **automatically lock on {{CutoffDate}} at 10:00 AM** and deploy to **{{ActiveRecipientCount}} opted-in contacts** on **{{SendDate}} at {{SendTime}}**.
> - **Want an Article Swap or Firm Note?** Just hit reply before {{CutoffDate}} at 10:00 AM (e.g., *"Swap #3 for Real Estate Cost Seg and add our office holiday closure note"*) and I'll handle it within 2 hours.
>
> Best,  
> {{ConciergeName}}  
> Dedicated Concierge Manager | SectorBrief

---

## 4. Zero-Tolerance Anti-Spam & List Provenance Audit Policy

> **Core Contractual Rule:** ***"No Purchased or Harvested lists allowed — zero exceptions."***  
> Embedded in every SectorBrief Sales Order, enforced in Firestore `antiSpamAttested` flags, and verified programmatically on `POST /api/public/subscribe` (`consentAttested === true`).

### 4.1 Permitted vs. Strictly Prohibited Contact Sources

| Permitted Sources (100% Compliant) | Strictly Prohibited Sources (Zero Tolerance) |
| :--- | :--- |
| Current and former active firm clients | Purchased, rented, or brokered B2B lead lists (ZoomInfo/Apollo/D&B bulk dumps) |
| Prospective clients who requested a consultation or proposal | Scraped or harvested directory/LinkedIn/website email exports |
| Centers of Influence (attorneys, bankers, brokers) with direct firm relationship | Trade-show attendee lists without explicit newsletter opt-in |
| Explicit website sign-ups (`/subscribe/:slug`) & webinar registrants with logged consent | Cold prospecting lists or third-party "partner co-registration" dumps |

### 4.2 Mandatory List Provenance Audit Gate (> 1,000 Contacts or First Import)

Before any bulk upload exceeding **1,000 contacts** (or any inaugural onboarding import) is unlocked for live dispatch, the Onboarding Specialist executes a 4-point audit:
1. **Signed Attestation Verification:** Confirm `antiSpamAttested: true` on the firm record and capture CSV origin (e.g., *CCH Axcess client export*, *Clio matter contacts*, *QuickBooks Online customer export*).
2. **Domain Distribution & Role-Address Scan:** Flag red-flag patterns typical of purchased data (>15% role addresses like `info@`, `sales@`, `admin@`; unusually high catch-all or defunct domains; zero personal Gmail/iCloud overlap on individual tax client lists).
3. **Syntax, MX & Hygiene Scrub:** Run automated email verification; permanently quarantine invalid syntax, dead MX domains, disposable providers, and known spam-trap/honeypot patterns prior to first send.
4. **Jurisdictional Consent Tagging:** Apply explicit opt-in timestamping and existing-business-relationship expiry tracking for **CASL (Canada)** and **GDPR (EU/UK)** subscriber segments.

### 4.3 Automated Real-Time Suppression & Statutory Footer Locks

- **Hard Bounces (`5xx`):** Permanently suppressed instantaneously after 1st failure.
- **Soft Bounces (`4xx`):** Automatically suppressed after 3 consecutive failed issue deliveries.
- **Spam Complaints (FBL):** Instantaneous permanent suppression + automated alert to Deliverability Engineer.
- **12-Month Unengaged Sunset Rule:** Contacts with zero opens and zero clicks across 12 consecutive monthly issues are automatically queued for a 1-click *"Keep receiving our briefings?"* re-permission email; non-responders are cleanly suppressed to protect domain reputation.
- **System-Locked Compliance Footer & RFC 8058 Headers:** Every HTML edition compiled by SectorBrief enforces a non-removable compliance footer displaying legal firm name, valid physical street address, accurate authenticated `From` / `Reply-To`, prominent visible Unsubscribe link, AND `List-Unsubscribe` + `List-Unsubscribe-Post: List-Unsubscribe=One-Click` headers (honored in **0 hours**, exceeding CAN-SPAM's 10-day rule and meeting 2024+ Google/Yahoo bulk-sender mandates).

### 4.4 Deliverability KPI Scorecard & 3-Tier Enforcement Escalation

| Deliverability Telemetry Metric | Healthy Target | Warning / Auto-Pause Threshold |
| :--- | :---: | :---: |
| **Primary Inbox Placement Rate** | **≥ 98.5%** | < 95.0% |
| **Hard Bounce Rate per Send** | **< 0.50%** | ≥ 1.50% |
| **Spam Complaint Rate (FBL)** | **< 0.08%** | ≥ 0.20% *(Google/Yahoo hard cap: 0.30%)* |
| **SPF / DKIM / DMARC Alignment** | **100% Pass** | Any alignment failure blocks batch send |
| **RFC 8058 One-Click Unsubscribe** | **100% Enforced** | Non-negotiable system lock |
| **Target B2B Client Open Rate** | **38% – 48%** | < 25% triggers subject & list hygiene audit |

#### 3-Tier Escalation Protocol
- **Tier 1 — Hygiene Alert** *(Bounce 1.5%–3.0% OR Complaint 0.15%–0.25%):* Next cohort send auto-pauses; Deliverability Engineer runs list re-verification with Firm Champion before unlocking dispatch.
- **Tier 2 — Mandatory Re-Permission** *(Bounce > 3.0% OR Complaint > 0.25%):* Account shifts to quarantine IP pool; firm must audit recent CSV source and execute opt-in re-confirmation for unverified segments.
- **Tier 3 — Compliance Termination** *(Confirmed upload of purchased, rented, or harvested list):* Immediate permanent suspension of sending privileges per the Sales Order Anti-Spam Policy to protect platform-wide deliverability across all client firms.
