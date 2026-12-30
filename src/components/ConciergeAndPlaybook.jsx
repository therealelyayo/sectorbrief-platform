import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Copy,
  FileSignature,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext.jsx';
import {
  BUSINESS_PLAYBOOK,
  calculateSalesOrder,
  formatCurrency,
} from '../data/businessPlaybook.js';
import LaunchKitSection from './LaunchKitSection.jsx';

const TASK_TYPE_META = {
  edition_curation: { label: 'Edition Curation', tagClass: 'tag tag-emerald' },
  onboarding_setup: { label: 'Onboarding Setup', tagClass: 'tag tag-ochre' },
  support_ticket: { label: 'Support Ticket', tagClass: 'tag' },
};

const TASK_STATUS_META = {
  queued: { label: 'Queued', tagClass: 'tag' },
  in_review: { label: 'In Review', tagClass: 'tag tag-ochre' },
  completed: { label: 'Completed', tagClass: 'tag tag-emerald' },
};

const EDITION_STATUS_META = {
  draft: { label: 'Draft', tagClass: 'tag' },
  in_concierge_review: { label: 'In Concierge Review', tagClass: 'tag tag-ochre' },
  approved: { label: 'Approved & Locked', tagClass: 'tag tag-emerald' },
  scheduled: { label: 'Scheduled', tagClass: 'tag tag-emerald' },
  sent: { label: 'Sent', tagClass: 'tag tag-emerald' },
};

/* ==========================================================================
   1. CONCIERGE DESK — Internal Editorial Curation & Unlimited Support Console
   ========================================================================== */

export function ConciergeDesk({ onNavigate }) {
  const {
    user,
    firms,
    activeFirm,
    allIndustries,
    newsletters,
    conciergeTasks,
    updateNewsletter,
    saveConciergeTask,
    updateConciergeTask,
  } = usePlatform();

  // Editions review state
  const [editionFilter, setEditionFilter] = useState('pending');
  const [notesDraftById, setNotesDraftById] = useState({});
  const [approvingId, setApprovingId] = useState(null);

  // Task queue state
  const [taskFilter, setTaskFilter] = useState('all');
  const [advancingTaskId, setAdvancingTaskId] = useState(null);
  const [newTaskFirmId, setNewTaskFirmId] = useState('');
  const [newTaskType, setNewTaskType] = useState('edition_curation');
  const [newTaskPriority, setNewTaskPriority] = useState('normal');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskEditor, setNewTaskEditor] = useState('Editorial Concierge Desk');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [creatingTask, setCreatingTask] = useState(false);

  // Interactive local state for 8-step white-glove onboarding walkthrough
  const [checkedOnboardingItems, setCheckedOnboardingItems] = useState({});
  const [queueingStepId, setQueueingStepId] = useState(null);

  useEffect(() => {
    if (!newTaskFirmId && firms.length > 0) {
      setNewTaskFirmId(firms[0].id);
    }
  }, [firms, newTaskFirmId]);

  const pendingEditions = useMemo(
    () => newsletters.filter((n) => n.status === 'in_concierge_review'),
    [newsletters]
  );

  const visibleEditions = useMemo(() => {
    if (editionFilter === 'pending') return pendingEditions;
    return newsletters;
  }, [editionFilter, pendingEditions, newsletters]);

  const openTasks = useMemo(
    () => conciergeTasks.filter((t) => t.status !== 'completed'),
    [conciergeTasks]
  );

  const filteredTasks = useMemo(() => {
    if (taskFilter === 'all') return conciergeTasks;
    return conciergeTasks.filter((t) => t.taskType === taskFilter);
  }, [conciergeTasks, taskFilter]);

  const onboardingSteps = BUSINESS_PLAYBOOK.onboardingSteps || [];
  const totalChecklistItems = useMemo(
    () => onboardingSteps.reduce((sum, s) => sum + (s.checklistItems?.length || 0), 0),
    [onboardingSteps]
  );
  const checkedChecklistCount = useMemo(
    () => Object.values(checkedOnboardingItems).filter(Boolean).length,
    [checkedOnboardingItems]
  );

  const getEditionNotesValue = (edition) => {
    if (Object.prototype.hasOwnProperty.call(notesDraftById, edition.id)) {
      return notesDraftById[edition.id];
    }
    return edition.conciergeNotes || '';
  };

  const handleApproveEdition = async (edition) => {
    setApprovingId(edition.id);
    try {
      const notes = getEditionNotesValue(edition);
      await updateNewsletter(edition.id, {
        status: 'approved',
        conciergeNotes: notes,
      });
    } finally {
      setApprovingId(null);
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setCreatingTask(true);
    try {
      const matchedFirm =
        firms.find((f) => f.id === newTaskFirmId) ||
        activeFirm || { id: '', name: 'Client Firm', industryId: 'accounting' };
      const created = await saveConciergeTask({
        firmId: matchedFirm.id || '',
        firmName: matchedFirm.name || 'Client Firm',
        industryId: matchedFirm.industryId || 'accounting',
        taskType: newTaskType,
        priority: newTaskPriority,
        title: newTaskTitle.trim(),
        assignedEditor: newTaskEditor.trim() || 'Editorial Concierge Desk',
        description: newTaskDescription.trim(),
        status: 'queued',
      });
      if (created) {
        setNewTaskTitle('');
        setNewTaskDescription('');
      }
    } finally {
      setCreatingTask(false);
    }
  };

  const handleAdvanceTask = async (task, nextStatus) => {
    setAdvancingTaskId(task.id);
    try {
      await updateConciergeTask(task.id, { status: nextStatus });
    } finally {
      setAdvancingTaskId(null);
    }
  };

  const toggleOnboardingItem = (stepId, idx) => {
    const key = `${stepId}::${idx}`;
    setCheckedOnboardingItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleQueueOnboardingStep = async (step) => {
    setQueueingStepId(step.id);
    try {
      const targetFirm = firms.find((f) => f.id === newTaskFirmId) || activeFirm;
      await saveConciergeTask({
        firmId: targetFirm?.id || '',
        firmName: targetFirm?.name || 'New Client Firm',
        industryId: targetFirm?.industryId || 'accounting',
        taskType: 'onboarding_setup',
        priority: step.stepNumber <= 3 ? 'high' : 'normal',
        title: `Onboarding Step ${step.stepNumber}: ${step.title} (${step.targetWindow})`,
        description: `Deliverable: ${step.deliverable}. ${step.description}`,
        assignedEditor: step.owner,
        notes: `Checklist: ${step.checklistItems.join(' | ')}`,
        status: 'queued',
      });
    } finally {
      setQueueingStepId(null);
    }
  };

  const conciergeEnrolledCount = firms.filter((f) => f.contentManagementActive).length;

  return (
    <main className="container" style={{ padding: '36px 24px 64px' }}>
      {/* Editorial Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 18,
          marginBottom: 24,
          paddingBottom: 20,
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        <div style={{ maxWidth: 740 }}>
          <div className="eyebrow">Editorial Concierge &amp; Unlimited Support</div>
          <h1 className="font-serif" style={{ fontSize: 'clamp(32px, 4vw, 44px)', marginTop: 6 }}>
            Concierge Desk &amp; Client Operations
          </h1>
          <p style={{ margin: '10px 0 0', color: 'var(--ink-secondary)', fontSize: 15 }}>
            Deliver the $50/mo Content Management Service Agreement with precision—curate upcoming client editions
            against each firm&apos;s active service lines, run white-glove 14-day onboarding, and resolve unlimited
            partner support requests cleanly.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {onNavigate ? (
            <>
              <button
                id="btn-concierge-to-admin"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onNavigate('admin')}
              >
                <Building2 size={14} />
                Administrative Center
              </button>
              <button
                id="btn-concierge-to-playbook"
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onNavigate('playbook')}
              >
                <BookOpen size={14} />
                Cohort SOP &amp; Playbook
              </button>
            </>
          ) : null}
        </div>
      </div>

      {/* Top KPI Strip */}
      <section className="kpi-strip" aria-label="Concierge Operations Metrics" style={{ marginBottom: 28 }}>
        <div className="kpi-cell">
          <div className="kpi-label">Active Client Firms</div>
          <div className="kpi-value">{firms.length}</div>
          <div className="kpi-note">
            {conciergeEnrolledCount} enrolled in $50/mo Concierge
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Editions Awaiting Curation</div>
          <div className="kpi-value" style={{ color: pendingEditions.length > 0 ? 'var(--brand-ochre)' : undefined }}>
            {pendingEditions.length}
          </div>
          <div className="kpi-note">
            {newsletters.length} total newsletter editions tracked
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Open Concierge &amp; Support Tasks</div>
          <div className="kpi-value">{openTasks.length}</div>
          <div className="kpi-note">
            {conciergeTasks.length - openTasks.length} completed tasks archived
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Target Capacity</div>
          <div className="kpi-value" style={{ color: 'var(--brand-emerald)' }}>70–75</div>
          <div className="kpi-note">firms / Manager &middot; ~22 min curation/mo</div>
        </div>
      </section>

      {/* Section 1: Editions Pending Concierge Review */}
      <section className="paper paper-padded" style={{ marginBottom: 28 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 14,
            marginBottom: 18,
          }}
        >
          <div>
            <div className="eyebrow">Content Management Service Agreement ($50/mo)</div>
            <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>
              Editions Pending Concierge Review
            </h2>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              id="concierge-editions-tab-pending"
              type="button"
              className={`edition-tab ${editionFilter === 'pending' ? 'active' : ''}`}
              onClick={() => setEditionFilter('pending')}
            >
              Pending Review ({pendingEditions.length})
            </button>
            <button
              id="concierge-editions-tab-all"
              type="button"
              className={`edition-tab ${editionFilter === 'all' ? 'active' : ''}`}
              onClick={() => setEditionFilter('all')}
            >
              All Editions ({newsletters.length})
            </button>
          </div>
        </div>

        {visibleEditions.length === 0 ? (
          <div
            className="paper-subtle"
            style={{ padding: '26px 22px', textAlign: 'center', color: 'var(--ink-secondary)' }}
          >
            <Sparkles size={22} color="var(--brand-emerald)" style={{ marginBottom: 8 }} />
            <div style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
              {editionFilter === 'pending' && newsletters.length > 0
                ? 'All queued editions have been reviewed and approved.'
                : 'No newsletter editions waiting in the curation desk yet.'}
            </div>
            <p style={{ margin: '6px auto 16px', maxWidth: 520, fontSize: 13.5 }}>
              {editionFilter === 'pending' && newsletters.length > 0
                ? 'Switch to "All Editions" to inspect or update curation notes on any scheduled, approved, or sent newsletter.'
                : 'Build a newsletter edition inside the Administrative Center and route it to Concierge Review to curate articles against firm service lines.'}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
              {editionFilter === 'pending' && newsletters.length > 0 ? (
                <button
                  id="btn-show-all-editions-empty"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditionFilter('all')}
                >
                  View All {newsletters.length} Editions
                </button>
              ) : null}
              {onNavigate ? (
                <button
                  id="btn-draft-edition-in-admin"
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onNavigate('admin')}
                >
                  Open Newsletter Builder
                  <ArrowRight size={14} />
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            {visibleEditions.map((edition) => {
              const matchedFirm =
                firms.find((f) => f.id === edition.firmId) ||
                (activeFirm?.id === edition.firmId ? activeFirm : null) ||
                activeFirm;
              const matchedIndustry = allIndustries.find(
                (ind) => ind.id === (edition.industryId || matchedFirm?.industryId)
              );
              const offerings =
                (matchedFirm?.serviceOfferings && matchedFirm.serviceOfferings.length > 0
                  ? matchedFirm.serviceOfferings
                  : matchedIndustry?.serviceOfferings) || [];
              const statusMeta = EDITION_STATUS_META[edition.status] || {
                label: edition.status || 'Draft',
                tagClass: 'tag',
              };
              const isApproving = approvingId === edition.id;

              return (
                <article
                  key={edition.id}
                  style={{
                    border:
                      edition.status === 'in_concierge_review'
                        ? '1px solid hsl(38, 60%, 78%)'
                        : '1px solid var(--border-hairline)',
                    borderRadius: 'var(--radius-md)',
                    padding: 20,
                    background:
                      edition.status === 'in_concierge_review' ? 'var(--bg-canvas)' : 'var(--bg-surface)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                        <span className={statusMeta.tagClass}>{statusMeta.label}</span>
                        <span className="tag">{matchedIndustry?.name || edition.industryId}</span>
                        <span className="font-mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                          {edition.cadence || 'bi-weekly'} &middot;{' '}
                          {edition.scheduledFor ? `Scheduled: ${edition.scheduledFor.replace('T', ' ')}` : 'Schedule TBD'}
                        </span>
                      </div>
                      <h3 style={{ fontSize: 18, marginTop: 8 }}>{edition.title}</h3>
                      {edition.subjectLine ? (
                        <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 3 }}>
                          <strong>Subject:</strong> {edition.subjectLine}
                        </div>
                      ) : null}
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-primary)' }}>
                        {matchedFirm?.name || 'Client Firm'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                        {(edition.articleIds || []).length} curated articles
                        {edition.recipientCount ? ` · ${edition.recipientCount} recipients` : ''}
                      </div>
                    </div>
                  </div>

                  {/* Firm Service Offerings Matrix */}
                  <div
                    style={{
                      marginTop: 14,
                      padding: '10px 14px',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-hairline)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.07em',
                        color: 'var(--ink-muted)',
                        marginBottom: 8,
                      }}
                    >
                      Active Firm Service Offerings (Verify Curation Fit)
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {offerings.length > 0 ? (
                        offerings.map((svc) => (
                          <span key={svc} className="tag tag-emerald">
                            {svc}
                          </span>
                        ))
                      ) : (
                        <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                          General {matchedIndustry?.shortName || 'Advisory'} editorial coverage
                        </span>
                      )}
                    </div>
                    {edition.bannerHeadline ? (
                      <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                        <strong>Promotional Banner:</strong> {edition.bannerHeadline}
                      </div>
                    ) : null}
                  </div>

                  {/* Concierge Curation Notes & Approval Action */}
                  <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
                    <div className="field">
                      <label htmlFor={`concierge-edition-notes-${edition.id}`}>
                        Concierge Curation Notes &amp; QA Sign-Off
                      </label>
                      <textarea
                        id={`concierge-edition-notes-${edition.id}`}
                        className="textarea"
                        style={{ minHeight: 74 }}
                        value={getEditionNotesValue(edition)}
                        onChange={(e) =>
                          setNotesDraftById((prev) => ({ ...prev, [edition.id]: e.target.value }))
                        }
                        placeholder="Record article swaps, service-line alignment checks, and Outlook/mobile preflight QA notes..."
                      />
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
                      <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        48-hour silent-approve workflow guarantees zero missed cohort sends.
                      </span>
                      <button
                        id={`btn-approve-edition-${edition.id}`}
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={isApproving}
                        onClick={() => handleApproveEdition(edition)}
                      >
                        <CheckCircle2 size={14} />
                        {isApproving
                          ? 'Updating Edition...'
                          : edition.status === 'approved'
                            ? 'Save Notes & Keep Approved'
                            : 'Approve & Lock for Scheduled Send'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Concierge Curation, Onboarding & Unlimited Support Queue */}
      <section style={{ marginBottom: 28 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 14,
            marginBottom: 16,
          }}
        >
          <div>
            <div className="eyebrow">Agency Operations Queue</div>
            <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>
              Concierge Curation, Onboarding &amp; Unlimited Support Queue
            </h2>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {[
              { id: 'all', label: 'All Tasks', count: conciergeTasks.length },
              {
                id: 'edition_curation',
                label: 'Edition Curation',
                count: conciergeTasks.filter((t) => t.taskType === 'edition_curation').length,
              },
              {
                id: 'onboarding_setup',
                label: 'Onboarding Setup',
                count: conciergeTasks.filter((t) => t.taskType === 'onboarding_setup').length,
              },
              {
                id: 'support_ticket',
                label: 'Support Tickets',
                count: conciergeTasks.filter((t) => t.taskType === 'support_ticket').length,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                id={`concierge-task-filter-${tab.id}`}
                type="button"
                className={`edition-tab ${taskFilter === tab.id ? 'active' : ''}`}
                onClick={() => setTaskFilter(tab.id)}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </div>

        <div className="split-aside">
          {/* Left: Filterable Task Queue */}
          <div className="paper paper-padded">
            {filteredTasks.length === 0 ? (
              <div
                className="paper-subtle"
                style={{ padding: '26px 20px', textAlign: 'center', color: 'var(--ink-secondary)' }}
              >
                <ClipboardCheck size={22} color="var(--ink-muted)" style={{ marginBottom: 8 }} />
                <div style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                  No tasks in this queue filter
                </div>
                <p style={{ margin: '6px auto 0', maxWidth: 420, fontSize: 13.5 }}>
                  Create a curation, onboarding, or unlimited support ticket using the form on the right, or queue any
                  step directly from the 8-Step Onboarding Checklist below.
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 14 }}>
                {filteredTasks.map((task) => {
                  const typeMeta = TASK_TYPE_META[task.taskType] || {
                    label: task.taskType || 'Task',
                    tagClass: 'tag',
                  };
                  const statusMeta = TASK_STATUS_META[task.status] || {
                    label: task.status || 'Queued',
                    tagClass: 'tag',
                  };
                  const isBusy = advancingTaskId === task.id;

                  return (
                    <div
                      key={task.id}
                      style={{
                        padding: 16,
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-hairline)',
                        background:
                          task.status === 'completed' ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                        opacity: task.status === 'completed' ? 0.85 : 1,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 10,
                        }}
                      >
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                          <span className={statusMeta.tagClass}>{statusMeta.label}</span>
                          <span className={typeMeta.tagClass}>{typeMeta.label}</span>
                          {task.priority === 'high' ? (
                            <span className="tag tag-danger">High Priority</span>
                          ) : null}
                        </div>

                        <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                          {task.assignedEditor || 'Editorial Concierge Desk'}
                        </div>
                      </div>

                      <h3 style={{ fontSize: 15.5, marginTop: 10 }}>{task.title}</h3>

                      <div style={{ fontSize: 12.5, color: 'var(--brand-emerald)', fontWeight: 600, marginTop: 3 }}>
                        {task.firmName || 'Client Firm'}
                        {task.industryId ? ` · ${task.industryId}` : ''}
                      </div>

                      {task.description ? (
                        <p style={{ margin: '8px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                          {task.description}
                        </p>
                      ) : null}

                      {task.notes ? (
                        <div
                          style={{
                            marginTop: 8,
                            padding: '8px 10px',
                            background: 'var(--bg-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            fontSize: 12,
                            color: 'var(--ink-secondary)',
                          }}
                        >
                          <strong>Notes:</strong> {task.notes}
                        </div>
                      ) : null}

                      <div
                        style={{
                          marginTop: 12,
                          paddingTop: 10,
                          borderTop: '1px solid var(--border-hairline)',
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 10,
                        }}
                      >
                        <span className="font-mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          {task.createdAt ? `Logged ${new Date(task.createdAt).toLocaleDateString()}` : 'Active task'}
                        </span>

                        <div style={{ display: 'flex', gap: 8 }}>
                          {task.status === 'queued' ? (
                            <button
                              id={`btn-advance-task-${task.id}`}
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={isBusy}
                              onClick={() => handleAdvanceTask(task, 'in_review')}
                            >
                              Start Review
                              <ArrowRight size={13} />
                            </button>
                          ) : null}

                          {task.status === 'in_review' ? (
                            <button
                              id={`btn-advance-task-${task.id}`}
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={isBusy}
                              onClick={() => handleAdvanceTask(task, 'completed')}
                            >
                              <CheckCircle2 size={13} />
                              Mark Completed
                            </button>
                          ) : null}

                          {task.status === 'completed' ? (
                            <button
                              id={`btn-reopen-task-${task.id}`}
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={isBusy}
                              onClick={() => handleAdvanceTask(task, 'queued')}
                            >
                              Reopen to Queue
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: New Concierge / Support Task Form */}
          <aside className="paper paper-padded">
            <h3 style={{ fontSize: 16.5, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Plus size={17} color="var(--brand-emerald)" />
              New Concierge / Support Task
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--ink-secondary)' }}>
              Log an article swap, domain setup request, or unlimited phone/email/chat support ticket.
            </p>

            <form onSubmit={handleCreateTask} style={{ display: 'grid', gap: 13 }}>
              <div className="field">
                <label htmlFor="concierge-new-firm">Client Firm</label>
                {firms.length > 0 ? (
                  <select
                    id="concierge-new-firm"
                    className="select"
                    value={newTaskFirmId}
                    onChange={(e) => setNewTaskFirmId(e.target.value)}
                  >
                    {firms.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="concierge-new-firm"
                    type="text"
                    className="input"
                    value={activeFirm?.name || 'Client Firm'}
                    readOnly
                  />
                )}
              </div>

              <div className="grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <label htmlFor="concierge-new-type">Task Category</label>
                  <select
                    id="concierge-new-type"
                    className="select"
                    value={newTaskType}
                    onChange={(e) => setNewTaskType(e.target.value)}
                  >
                    <option value="edition_curation">Edition Curation</option>
                    <option value="onboarding_setup">Onboarding Setup</option>
                    <option value="support_ticket">Support Ticket</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="concierge-new-priority">Priority</label>
                  <select
                    id="concierge-new-priority"
                    className="select"
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value)}
                  >
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label htmlFor="concierge-new-title">Task Title</label>
                <input
                  id="concierge-new-title"
                  type="text"
                  className="input"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="e.g. Swap tax credit feature & add Q2 deadline banner"
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="concierge-new-editor">Assigned Specialist</label>
                <input
                  id="concierge-new-editor"
                  type="text"
                  className="input"
                  value={newTaskEditor}
                  onChange={(e) => setNewTaskEditor(e.target.value)}
                  placeholder="Editorial Concierge Desk"
                />
              </div>

              <div className="field">
                <label htmlFor="concierge-new-description">Details &amp; Action Notes</label>
                <textarea
                  id="concierge-new-description"
                  className="textarea"
                  style={{ minHeight: 88 }}
                  value={newTaskDescription}
                  onChange={(e) => setNewTaskDescription(e.target.value)}
                  placeholder="Include firm request details, target send date, or compliance checks..."
                />
              </div>

              <button
                id="btn-submit-concierge-task"
                type="submit"
                className="btn btn-primary"
                disabled={creatingTask}
                style={{ width: '100%' }}
              >
                <Plus size={15} />
                {creatingTask ? 'Adding Task...' : 'Add Task to Queue'}
              </button>

              {!user ? (
                <div style={{ fontSize: 12, color: 'var(--ink-muted)', textAlign: 'center' }}>
                  Creating or advancing tasks prompts Google Sign-In so updates are saved to your account.
                </div>
              ) : null}
            </form>
          </aside>
        </div>
      </section>

      {/* Section 3: Interactive 8-Step White-Glove Onboarding Checklist */}
      <section className="paper paper-padded">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 16,
            marginBottom: 16,
          }}
        >
          <div>
            <div className="eyebrow">Days 1–14 White-Glove Launch SLA</div>
            <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>
              Interactive 8-Step White-Glove Onboarding Checklist
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
              Walk through every setup deliverable with new firms under the Early-Access Onboarding clause, or push
              any milestone straight into the live Concierge Queue with one click.
            </p>
          </div>

          <div style={{ minWidth: 230 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
              <span style={{ fontWeight: 600 }}>Walkthrough Progress</span>
              <span className="font-mono" style={{ color: 'var(--brand-emerald)', fontWeight: 700 }}>
                {checkedChecklistCount}/{totalChecklistItems} items
              </span>
            </div>
            <div className="bar-track">
              <div
                className="bar-fill"
                style={{
                  width: `${totalChecklistItems > 0 ? Math.round((checkedChecklistCount / totalChecklistItems) * 100) : 0}%`,
                }}
              />
            </div>
          </div>
        </div>

        <div className="grid-2">
          {onboardingSteps.map((step) => {
            const items = step.checklistItems || [];
            const doneCount = items.filter((_, idx) => checkedOnboardingItems[`${step.id}::${idx}`]).length;
            const stepComplete = items.length > 0 && doneCount === items.length;

            return (
              <div
                key={step.id}
                style={{
                  border: stepComplete
                    ? '1px solid hsl(150, 36%, 72%)'
                    : '1px solid var(--border-hairline)',
                  borderRadius: 'var(--radius-md)',
                  padding: 18,
                  background: stepComplete ? 'var(--brand-emerald-soft)' : 'var(--bg-surface)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        className="font-mono"
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: 3,
                          background: 'var(--ink-primary)',
                          color: '#ffffff',
                        }}
                      >
                        STEP {String(step.stepNumber).padStart(2, '0')}
                      </span>
                      <span className="tag tag-ochre">{step.targetWindow}</span>
                      {step.earlyAccessEligible ? (
                        <span className="tag tag-emerald">Early Access</span>
                      ) : null}
                    </div>
                    <span className="font-mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      ~{step.estimatedMinutes} min
                    </span>
                  </div>

                  <h3 style={{ fontSize: 16.5, marginTop: 10 }}>{step.title}</h3>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                    Owner: <strong style={{ color: 'var(--ink-secondary)' }}>{step.owner}</strong>
                  </div>

                  <div
                    style={{
                      marginTop: 10,
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-hairline)',
                      fontSize: 12.5,
                    }}
                  >
                    <strong>Deliverable:</strong> {step.deliverable}
                  </div>

                  <p style={{ margin: '10px 0 12px', fontSize: 13, color: 'var(--ink-secondary)' }}>
                    {step.description}
                  </p>

                  <div style={{ display: 'grid', gap: 8 }}>
                    {items.map((itemText, idx) => {
                      const checked = Boolean(checkedOnboardingItems[`${step.id}::${idx}`]);
                      return (
                        <label
                          key={itemText}
                          className="checkbox-row"
                          htmlFor={`onboarding-check-${step.id}-${idx}`}
                          style={{
                            fontSize: 12.5,
                            textDecoration: checked ? 'line-through' : 'none',
                            color: checked ? 'var(--ink-muted)' : 'var(--ink-secondary)',
                          }}
                        >
                          <input
                            id={`onboarding-check-${step.id}-${idx}`}
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleOnboardingItem(step.id, idx)}
                          />
                          <span>{itemText}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div
                  style={{
                    paddingTop: 12,
                    borderTop: '1px solid var(--border-hairline)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <span className="font-mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    {doneCount}/{items.length} checked
                  </span>
                  <button
                    id={`btn-queue-onboarding-step-${step.id}`}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={queueingStepId === step.id}
                    onClick={() => handleQueueOnboardingStep(step)}
                  >
                    <Plus size={13} />
                    {queueingStepId === step.id ? 'Queueing...' : 'Create Onboarding Task in Queue'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}

/* ==========================================================================
   2. BUSINESS PLAYBOOK VIEW — Executive Business-in-a-Box Command Center
   ========================================================================== */

export function BusinessPlaybookView({ onNavigate }) {
  const { showToast } = usePlatform();

  // Interactive Multi-Industry ARR & Cash-Flow Simulator state
  const [activeFirms, setActiveFirms] = useState(50);
  const [avgAnnualPrice, setAvgAnnualPrice] = useState(3800);
  const [attachRate, setAttachRate] = useState(85);

  // Sales Scripts & Objection Rebuttals state
  const scripts = BUSINESS_PLAYBOOK.salesScripts || [];
  const [activeScriptId, setActiveScriptId] = useState(scripts[0]?.id || 'cold-outbound-email');
  const [selectedSubjectIdx, setSelectedSubjectIdx] = useState(0);
  const [copiedKey, setCopiedKey] = useState('');
  const [openRebuttals, setOpenRebuttals] = useState({ 'obj-no-time': true });

  const sim = useMemo(() => {
    const attachedFirms = Math.round(activeFirms * (attachRate / 100));
    const coreOnlyFirms = Math.max(0, activeFirms - attachedFirms);

    const orderWithConcierge = calculateSalesOrder({
      baseAnnualPrice: avgAnnualPrice,
      termYears: 3,
      includeContentManagement: true,
      contentMgmtMonthly: 50,
      yearEndIncentive: true,
    });
    const orderCoreOnly = calculateSalesOrder({
      baseAnnualPrice: avgAnnualPrice,
      termYears: 3,
      includeContentManagement: false,
      contentMgmtMonthly: 50,
      yearEndIncentive: true,
    });

    const upfrontCashCollected =
      attachedFirms * orderWithConcierge.downpayment +
      coreOnlyFirms * orderCoreOnly.downpayment;
    const threeYearTCV =
      attachedFirms * orderWithConcierge.contractTotal +
      coreOnlyFirms * orderCoreOnly.contractTotal;
    const arr = threeYearTCV / 3;
    const mrr = arr / 12;

    // Blended Gross Profit (~74% at 100% attach: 88% Core SaaS + $600 rev / $635 labor on Concierge)
    const coreAnnualRev = (activeFirms * orderCoreOnly.coreTotal) / 3;
    const conciergeAnnualRev = attachedFirms * 600;
    const annualGrossProfit = Math.round(coreAnnualRev * 0.88 + attachedFirms * (600 - 635));
    const blendedMarginPct = arr > 0 ? Math.round((annualGrossProfit / arr) * 1000) / 10 : 74.0;
    const conciergeManagersNeeded = Math.max(1, Math.ceil(attachedFirms / 72));

    return {
      attachedFirms,
      coreOnlyFirms,
      upfrontCashCollected,
      arr,
      mrr,
      threeYearTCV,
      coreAnnualRev,
      conciergeAnnualRev,
      annualGrossProfit,
      blendedMarginPct,
      conciergeManagersNeeded,
    };
  }, [activeFirms, avgAnnualPrice, attachRate]);

  const activeScript = useMemo(
    () => scripts.find((s) => s.id === activeScriptId) || scripts[0],
    [scripts, activeScriptId]
  );

  const handleCopyText = async (key, text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(`Copied ${label} to clipboard.`);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? '' : prev));
      }, 2200);
    } catch {
      showToast('Clipboard access unavailable in this browser context.');
    }
  };

  const toggleRebuttal = (id) => {
    setOpenRebuttals((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allRebuttalsList =
    scripts.find((s) => s.id === 'objection-rebuttals')?.rebuttals || [];
  const allExpanded =
    allRebuttalsList.length > 0 && allRebuttalsList.every((r) => openRebuttals[r.id]);

  const toggleAllRebuttals = () => {
    if (allExpanded) {
      setOpenRebuttals({});
    } else {
      const next = {};
      allRebuttalsList.forEach((r) => {
        next[r.id] = true;
      });
      setOpenRebuttals(next);
    }
  };

  const cashMetrics = BUSINESS_PLAYBOOK.unitEconomics.cashCollectionAndCAC;
  const grossMargins = BUSINESS_PLAYBOOK.unitEconomics.grossMargins;
  const milestones = BUSINESS_PLAYBOOK.unitEconomics.arrMilestones;
  const sop = BUSINESS_PLAYBOOK.conciergeSOP;
  const compliance = BUSINESS_PLAYBOOK.compliancePolicy;

  return (
    <main className="container" style={{ padding: '36px 24px 64px' }}>
      <style>{`
        .playbook-range {
          width: 100%;
          accent-color: var(--brand-emerald);
          cursor: pointer;
        }
        .sim-outputs-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          border: 1px solid var(--border-hairline);
          border-radius: var(--radius-md);
          background: var(--bg-canvas);
          overflow: hidden;
        }
        .sim-output-cell {
          padding: 16px 18px;
          border-right: 1px solid var(--border-hairline);
        }
        .sim-output-cell:last-child {
          border-right: none;
        }
        @media (max-width: 1040px) {
          .sim-outputs-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .sim-output-cell {
            border-bottom: 1px solid var(--border-hairline);
          }
        }
        @media (max-width: 640px) {
          .sim-outputs-grid {
            grid-template-columns: 1fr;
          }
          .sim-output-cell {
            border-right: none;
          }
        }
      `}</style>

      {/* Editorial Header */}
      <div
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
        <div style={{ maxWidth: 760 }}>
          <div className="eyebrow">Executive Business-in-a-Box Command Center</div>
          <h1 className="font-serif" style={{ fontSize: 'clamp(32px, 4vw, 46px)', marginTop: 6 }}>
            SectorBrief Growth &amp; Operations Playbook
          </h1>
          <p style={{ margin: '10px 0 0', color: 'var(--ink-secondary)', fontSize: 15 }}>
            {BUSINESS_PLAYBOOK.brand.businessModelSummary}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {onNavigate ? (
            <>
              <button
                id="btn-playbook-to-sales-order"
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onNavigate('sales-order')}
              >
                <FileSignature size={14} />
                Open Sales Order Engine
              </button>
              <button
                id="btn-playbook-to-concierge"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onNavigate('concierge')}
              >
                <Sparkles size={14} />
                Open Concierge Desk
              </button>
            </>
          ) : null}
        </div>
      </div>

      {/* Section 1: Interactive Multi-Industry ARR & Cash-Flow Simulator */}
      <section className="paper paper-padded" style={{ marginBottom: 28 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 20,
          }}
        >
          <div>
            <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sliders size={13} />
              Interactive Unit Economics Model
            </div>
            <h2 className="font-serif" style={{ fontSize: 30, marginTop: 4 }}>
              Multi-Industry ARR &amp; Cash-Flow Simulator
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: 'var(--ink-muted)', marginRight: 4 }}>Quick scale:</span>
            {[10, 50, 250, 500].map((preset) => (
              <button
                key={preset}
                id={`sim-preset-${preset}`}
                type="button"
                className={`btn btn-sm ${activeFirms === preset ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveFirms(preset)}
              >
                {preset} Firms
              </button>
            ))}
          </div>
        </div>

        {/* 3 Interactive Range Sliders */}
        <div className="grid-3" style={{ marginBottom: 22 }}>
          <div className="paper-subtle" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
              <label htmlFor="sim-slider-firms" style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                Active Client Firms
              </label>
              <span className="font-mono" style={{ fontSize: 20, fontWeight: 700, color: 'var(--brand-emerald)' }}>
                {activeFirms}
              </span>
            </div>
            <input
              id="sim-slider-firms"
              type="range"
              className="playbook-range"
              min={10}
              max={500}
              step={5}
              value={activeFirms}
              onChange={(e) => setActiveFirms(Number(e.target.value))}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 4 }}>
              <span>10 firms</span>
              <span>250 firms</span>
              <span>500 firms</span>
            </div>
          </div>

          <div className="paper-subtle" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
              <label htmlFor="sim-slider-price" style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                Avg Edition Annual List Price
              </label>
              <span className="font-mono" style={{ fontSize: 20, fontWeight: 700, color: 'var(--brand-emerald)' }}>
                {formatCurrency(avgAnnualPrice, 0)}
              </span>
            </div>
            <input
              id="sim-slider-price"
              type="range"
              className="playbook-range"
              min={3400}
              max={4400}
              step={50}
              value={avgAnnualPrice}
              onChange={(e) => setAvgAnnualPrice(Number(e.target.value))}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 4 }}>
              <span>$3,400 (Health)</span>
              <span>$3,800 (CPA)</span>
              <span>$4,400 (Legal)</span>
            </div>
          </div>

          <div className="paper-subtle" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
              <label htmlFor="sim-slider-attach" style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                $50/mo Concierge Attach Rate
              </label>
              <span className="font-mono" style={{ fontSize: 20, fontWeight: 700, color: 'var(--brand-emerald)' }}>
                {attachRate}%
              </span>
            </div>
            <input
              id="sim-slider-attach"
              type="range"
              className="playbook-range"
              min={40}
              max={100}
              step={5}
              value={attachRate}
              onChange={(e) => setAttachRate(Number(e.target.value))}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 4 }}>
              <span>40%</span>
              <span>{sim.attachedFirms} Concierge firms</span>
              <span>100%</span>
            </div>
          </div>
        </div>

        {/* Live Output Metrics */}
        <div className="sim-outputs-grid" role="region" aria-label="Simulated Revenue & Capacity Outputs">
          <div className="sim-output-cell">
            <div className="kpi-label">Year-1 Upfront Downpayment</div>
            <div className="kpi-value" style={{ fontSize: 28, color: 'var(--brand-ochre)' }}>
              {formatCurrency(sim.upfrontCashCollected, 0)}
            </div>
            <div className="kpi-note">~17.3% Day-1 cash collected</div>
          </div>

          <div className="sim-output-cell">
            <div className="kpi-label">Annual Recurring Revenue</div>
            <div className="kpi-value" style={{ fontSize: 28, color: 'var(--brand-emerald)' }}>
              {formatCurrency(sim.arr, 0)}
            </div>
            <div className="kpi-note">{formatCurrency(sim.mrr, 0)} / mo MRR</div>
          </div>

          <div className="sim-output-cell">
            <div className="kpi-label">3-Year Contracted Backlog</div>
            <div className="kpi-value" style={{ fontSize: 28 }}>
              {formatCurrency(sim.threeYearTCV, 0)}
            </div>
            <div className="kpi-note">Stepped 3-yr TCV locked</div>
          </div>

          <div className="sim-output-cell">
            <div className="kpi-label">Annual Gross Profit</div>
            <div className="kpi-value" style={{ fontSize: 28 }}>
              {formatCurrency(sim.annualGrossProfit, 0)}
            </div>
            <div className="kpi-note">~{sim.blendedMarginPct}% blended margin</div>
          </div>

          <div className="sim-output-cell">
            <div className="kpi-label">Concierge Managers Needed</div>
            <div className="kpi-value" style={{ fontSize: 28 }}>
              {sim.conciergeManagersNeeded}
            </div>
            <div className="kpi-note">
              {sim.attachedFirms} attached &divide; 72 firms/FTE
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: ARR Scaling Milestones & Day-1 Cash-Positive CAC Payback */}
      <section style={{ display: 'grid', gap: 24, marginBottom: 28 }}>
        {/* Day-1 Cash-Positive CAC Payback Card */}
        <div className="paper paper-padded">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
            <div style={{ maxWidth: 680 }}>
              <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <TrendingUp size={13} />
                Negative Working Capital Acquisition Engine
              </div>
              <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>
                {cashMetrics.paybackHeadline}
              </h2>
              <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--ink-secondary)' }}>
                {cashMetrics.narrative}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <span className="tag tag-emerald">CAC Payback: {cashMetrics.cacPaybackMonths} Months</span>
              <span className="tag tag-ochre">LTV : CAC = {grossMargins.ltvToCacRatio}x</span>
              <span className="tag">Blended Margin: {grossMargins.blendedGrossMarginPct}%</span>
            </div>
          </div>

          <div className="grid-4" style={{ marginTop: 18 }}>
            <div className="paper-subtle" style={{ padding: 14 }}>
              <div className="kpi-label">Day-1 Downpayment</div>
              <div className="font-mono" style={{ fontSize: 22, fontWeight: 700, color: 'var(--brand-emerald)', marginTop: 6 }}>
                +{formatCurrency(cashMetrics.upfrontDownpayment)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                {cashMetrics.downpaymentSharePct}% of $12,060 TCV
              </div>
            </div>

            <div className="paper-subtle" style={{ padding: 14 }}>
              <div className="kpi-label">Blended B2B CAC</div>
              <div className="font-mono" style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink-primary)', marginTop: 6 }}>
                &minus;{formatCurrency(cashMetrics.blendedFullyLoadedCAC, 0)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                Outbound, associations &amp; referrals
              </div>
            </div>

            <div className="paper-subtle" style={{ padding: 14 }}>
              <div className="kpi-label">White-Glove Setup COGS</div>
              <div className="font-mono" style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink-primary)', marginTop: 6 }}>
                &minus;{formatCurrency(cashMetrics.whiteGloveOnboardingCost, 0)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                Brand design, DNS &amp; list hygiene
              </div>
            </div>

            <div
              style={{
                padding: 14,
                borderRadius: 'var(--radius-md)',
                background: 'var(--brand-emerald-soft)',
                border: '1px solid hsl(150, 36%, 76%)',
              }}
            >
              <div className="kpi-label" style={{ color: 'var(--brand-emerald)' }}>Day-1 Net Cash Surplus</div>
              <div className="font-mono" style={{ fontSize: 22, fontWeight: 700, color: 'var(--brand-emerald)', marginTop: 6 }}>
                +{formatCurrency(cashMetrics.day1NetCashAfterCACAndSetup, 0)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--brand-emerald)', marginTop: 2 }}>
                Before 35 &times; {formatCurrency(cashMetrics.monthlyInstallment)}/mo begins
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 14,
              padding: '12px 14px',
              background: 'var(--bg-subtle)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-hairline)',
              fontSize: 13,
              color: 'var(--ink-secondary)',
            }}
          >
            <strong style={{ color: 'var(--ink-primary)' }}>Concierge Retention Moat:</strong>{' '}
            {grossMargins.conciergeStrategicRole} (Est. Lifetime: <strong>{grossMargins.estimatedLifetimeYears} yrs</strong>{' '}
            &middot; Gross Profit LTV: <strong className="font-mono">{formatCurrency(grossMargins.blendedGrossProfitLTV, 0)}</strong>)
          </div>
        </div>

        {/* ARR Scaling Milestones Table */}
        <div className="paper paper-padded">
          <div style={{ marginBottom: 16 }}>
            <div className="eyebrow">Multi-Vertical Expansion Benchmarks</div>
            <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>
              ARR Scaling Milestones (10 &rarr; 500 Client Firms)
            </h2>
          </div>

          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Firms</th>
                  <th>Stage &amp; Vertical Mix</th>
                  <th>ARR</th>
                  <th>MRR</th>
                  <th>3-Yr TCV Backlog</th>
                  <th>Upfront Cash</th>
                  <th>Gross Profit (74%)</th>
                  <th>Concierge FTEs</th>
                  <th>Operational Focus</th>
                </tr>
              </thead>
              <tbody>
                {milestones.map((m) => {
                  const isHighlighted = activeFirms === m.firms;
                  return (
                    <tr
                      key={m.firms}
                      style={{
                        background: isHighlighted ? 'var(--brand-emerald-soft)' : undefined,
                      }}
                    >
                      <td className="font-mono" style={{ fontWeight: 700, fontSize: 15 }}>
                        {m.firms}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>{m.stage}</div>
                        <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{m.verticalLabel}</div>
                      </td>
                      <td className="font-mono" style={{ fontWeight: 700, color: 'var(--brand-emerald)', whiteSpace: 'nowrap' }}>
                        {formatCurrency(m.arr, 0)}
                      </td>
                      <td className="font-mono" style={{ whiteSpace: 'nowrap' }}>
                        {formatCurrency(m.mrr, 0)}
                      </td>
                      <td className="font-mono" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {formatCurrency(m.threeYearTCVBacklog, 0)}
                      </td>
                      <td className="font-mono" style={{ color: 'var(--brand-ochre)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {formatCurrency(m.upfrontCashCollected, 0)}
                      </td>
                      <td className="font-mono" style={{ whiteSpace: 'nowrap' }}>
                        {formatCurrency(m.annualGrossProfit, 0)}
                      </td>
                      <td className="font-mono" style={{ textAlign: 'center' }}>
                        {m.conciergeFTEs}
                      </td>
                      <td style={{ fontSize: 12.5, color: 'var(--ink-secondary)', minWidth: 230 }}>
                        {m.focus}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 3: B2B Sales Scripts & Objection Rebuttals */}
      <section className="paper paper-padded" style={{ marginBottom: 28 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 14,
            marginBottom: 18,
          }}
        >
          <div>
            <div className="eyebrow">Go-To-Market Sales Execution</div>
            <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>
              B2B Sales Scripts &amp; Objection Rebuttals
            </h2>
          </div>

          <div className="edition-tabs" role="tablist" aria-label="Sales Playbook Scripts">
            {scripts.map((s) => (
              <button
                key={s.id}
                id={`playbook-script-tab-${s.id}`}
                type="button"
                role="tab"
                aria-selected={activeScriptId === s.id}
                className={`edition-tab ${activeScriptId === s.id ? 'active' : ''}`}
                onClick={() => setActiveScriptId(s.id)}
              >
                <span className="font-mono" style={{ opacity: 0.7 }}>0{s.number}</span>
                {s.id === 'cold-outbound-email'
                  ? 'Managing Partner Cold Email'
                  : s.id === 'demo-discovery-flow'
                    ? '15-Min Discovery Flow'
                    : s.id === 'year-end-closing-script'
                      ? 'Year-End 3-Year Close'
                      : '5 Objection Rebuttals'}
              </button>
            ))}
          </div>
        </div>

        {activeScript ? (
          <div>
            {/* Script Metadata Header */}
            <div
              className="paper-subtle"
              style={{
                padding: '14px 16px',
                marginBottom: 18,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div>
                <h3 style={{ fontSize: 18 }}>{activeScript.title}</h3>
                <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 4 }}>
                  <strong>Audience:</strong> {activeScript.targetAudience} &middot;{' '}
                  <strong>Goal:</strong> {activeScript.goal}
                </div>
              </div>
              {activeScript.expectedBenchmark ? (
                <span className="tag tag-emerald">{activeScript.expectedBenchmark}</span>
              ) : null}
            </div>

            {/* Script 1: Cold Outbound Email */}
            {activeScript.id === 'cold-outbound-email' ? (
              <div style={{ display: 'grid', gap: 18 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)', marginBottom: 8 }}>
                    Tested Subject Line Variants
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {(activeScript.subjectLines || []).map((subj, idx) => (
                      <button
                        key={subj}
                        id={`btn-select-subject-${idx}`}
                        type="button"
                        className={`edition-tab ${selectedSubjectIdx === idx ? 'active' : ''}`}
                        onClick={() => setSelectedSubjectIdx(idx)}
                        style={{ fontSize: 12.5 }}
                      >
                        Option {idx + 1}: {subj}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    border: '1px solid var(--border-strong)',
                    borderRadius: 'var(--radius-md)',
                    overflow: 'hidden',
                    background: 'var(--bg-surface)',
                  }}
                >
                  <div
                    style={{
                      padding: '10px 16px',
                      background: 'var(--bg-subtle)',
                      borderBottom: '1px solid var(--border-hairline)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div style={{ fontSize: 13 }}>
                      <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>Subject: </span>
                      <strong>{activeScript.subjectLines?.[selectedSubjectIdx]}</strong>
                    </div>
                    <button
                      id="btn-copy-cold-email"
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        handleCopyText(
                          'cold-email',
                          `Subject: ${activeScript.subjectLines?.[selectedSubjectIdx] || ''}\n\n${activeScript.scriptBody}`,
                          'Managing Partner Cold Email'
                        )
                      }
                    >
                      {copiedKey === 'cold-email' ? <Check size={14} /> : <Copy size={14} />}
                      {copiedKey === 'cold-email' ? 'Copied!' : 'Copy Script'}
                    </button>
                  </div>

                  <pre
                    style={{
                      margin: 0,
                      padding: 20,
                      whiteSpace: 'pre-wrap',
                      fontFamily: 'var(--font-sans)',
                      fontSize: 14,
                      lineHeight: 1.68,
                      color: 'var(--ink-primary)',
                    }}
                  >
                    {activeScript.scriptBody}
                  </pre>
                </div>

                <div className="grid-2">
                  {(activeScript.followUpCadence || []).map((fup, idx) => (
                    <div key={fup.day} className="paper-subtle" style={{ padding: 16 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span className="tag tag-ochre">{fup.day}</span>
                        <button
                          id={`btn-copy-followup-${idx}`}
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleCopyText(`followup-${idx}`, fup.copy, fup.day)}
                        >
                          {copiedKey === `followup-${idx}` ? <Check size={13} /> : <Copy size={13} />}
                          {copiedKey === `followup-${idx}` ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>{fup.copy}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Script 2: 15-Minute Demo Discovery Flow */}
            {activeScript.id === 'demo-discovery-flow' ? (
              <div style={{ display: 'grid', gap: 14 }}>
                {(activeScript.stages || []).map((stage, idx) => (
                  <div
                    key={stage.window}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '130px minmax(0, 1fr)',
                      gap: 16,
                      padding: 16,
                      border: '1px solid var(--border-hairline)',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--bg-surface)',
                    }}
                  >
                    <div>
                      <div
                        className="font-mono"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          fontSize: 12.5,
                          fontWeight: 700,
                          color: 'var(--brand-emerald)',
                          background: 'var(--brand-emerald-soft)',
                          padding: '4px 8px',
                          borderRadius: 'var(--radius-sm)',
                        }}
                      >
                        <Clock size={12} />
                        {stage.window}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 6 }}>
                        Stage {idx + 1} of {activeScript.stages.length}
                      </div>
                    </div>

                    <div>
                      <h4 style={{ fontSize: 15.5, marginBottom: 8 }}>{stage.phase}</h4>
                      <ul
                        style={{
                          margin: 0,
                          paddingLeft: 18,
                          display: 'grid',
                          gap: 6,
                          fontSize: 13.5,
                          color: 'var(--ink-secondary)',
                        }}
                      >
                        {stage.talkingPoints.map((pt) => (
                          <li key={pt}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Script 3: Year-End 3-Year Closing Script */}
            {activeScript.id === 'year-end-closing-script' ? (
              <div className="split-aside">
                <div
                  style={{
                    border: '1px solid var(--border-strong)',
                    borderRadius: 'var(--radius-md)',
                    overflow: 'hidden',
                    background: 'var(--bg-surface)',
                  }}
                >
                  <div
                    style={{
                      padding: '10px 16px',
                      background: 'var(--bg-subtle)',
                      borderBottom: '1px solid var(--border-hairline)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <strong style={{ fontSize: 13 }}>Verbatim Closing Talk Track</strong>
                    <button
                      id="btn-copy-closing-script"
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        handleCopyText('closing-script', activeScript.scriptBody, 'Year-End 3-Year Closing Script')
                      }
                    >
                      {copiedKey === 'closing-script' ? <Check size={14} /> : <Copy size={14} />}
                      {copiedKey === 'closing-script' ? 'Copied!' : 'Copy Script'}
                    </button>
                  </div>
                  <pre
                    style={{
                      margin: 0,
                      padding: 20,
                      whiteSpace: 'pre-wrap',
                      fontFamily: 'var(--font-sans)',
                      fontSize: 14,
                      lineHeight: 1.68,
                      color: 'var(--ink-primary)',
                    }}
                  >
                    {activeScript.scriptBody}
                  </pre>
                </div>

                <div className="paper-subtle" style={{ padding: 18, display: 'grid', gap: 12 }}>
                  <h4 style={{ fontSize: 15 }}>Key Deal Anchors to Emphasize</h4>
                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: 18,
                      display: 'grid',
                      gap: 8,
                      fontSize: 13,
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    {(activeScript.keyDealAnchors || []).map((anchor) => (
                      <li key={anchor}>{anchor}</li>
                    ))}
                  </ul>
                  {onNavigate ? (
                    <button
                      id="btn-script-open-sales-order"
                      type="button"
                      className="btn btn-ochre btn-sm"
                      style={{ marginTop: 6 }}
                      onClick={() => onNavigate('sales-order')}
                    >
                      <FileSignature size={14} />
                      Configure #44624 Sales Order Live
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* Script 4: 5 Common B2B Objection Rebuttals */}
            {activeScript.id === 'objection-rebuttals' ? (
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    id="btn-toggle-all-rebuttals"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={toggleAllRebuttals}
                  >
                    {allExpanded ? 'Collapse All' : 'Expand All 5 Rebuttals'}
                  </button>
                </div>

                {(activeScript.rebuttals || []).map((item, idx) => {
                  const isOpen = Boolean(openRebuttals[item.id]);
                  return (
                    <div
                      key={item.id}
                      style={{
                        border: '1px solid var(--border-hairline)',
                        borderRadius: 'var(--radius-md)',
                        overflow: 'hidden',
                        background: 'var(--bg-surface)',
                      }}
                    >
                      <button
                        id={`btn-toggle-rebuttal-${item.id}`}
                        type="button"
                        onClick={() => toggleRebuttal(item.id)}
                        aria-expanded={isOpen}
                        style={{
                          width: '100%',
                          padding: '14px 18px',
                          background: isOpen ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                          border: 'none',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                          textAlign: 'left',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className="tag tag-ochre font-mono">0{idx + 1}</span>
                          <strong style={{ fontSize: 14.5, color: 'var(--ink-primary)' }}>
                            &ldquo;{item.objection}&rdquo;
                          </strong>
                        </div>
                        {isOpen ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                      </button>

                      {isOpen ? (
                        <div style={{ padding: '16px 18px', borderTop: '1px solid var(--border-hairline)' }}>
                          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.65, color: 'var(--ink-primary)' }}>
                            {item.rebuttal}
                          </p>
                          <div
                            style={{
                              marginTop: 12,
                              display: 'flex',
                              flexWrap: 'wrap',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 10,
                            }}
                          >
                            <span className="tag tag-emerald">Proof Point: {item.proofPoint}</span>
                            <button
                              id={`btn-copy-rebuttal-${item.id}`}
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => handleCopyText(item.id, item.rebuttal, 'Rebuttal')}
                            >
                              {copiedKey === item.id ? <Check size={13} /> : <Copy size={13} />}
                              {copiedKey === item.id ? 'Copied' : 'Copy Rebuttal'}
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Section 4: Concierge 70-Firm Weekly Cohort SOP */}
      <section className="paper paper-padded" style={{ marginBottom: 28 }}>
        <div style={{ marginBottom: 18 }}>
          <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <CalendarClock size={13} />
            Zero-Miss Production Architecture
          </div>
          <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>
            Concierge 70-Firm Weekly Cohort SOP
          </h2>
          <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--ink-secondary)', maxWidth: 820 }}>
            <strong>Capacity Target:</strong> {sop.capacityTarget}. {sop.zeroMissArchitecture}
          </p>
        </div>

        {/* Cohort A-D Schedule */}
        <div className="grid-4" style={{ marginBottom: 18 }}>
          {(sop.cohortSchedule || []).map((c) => (
            <div key={c.cohort} className="paper-subtle" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 15, color: 'var(--brand-emerald)' }}>{c.cohort}</strong>
                <span className="tag font-mono">{c.targetAccounts} firms</span>
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-primary)', marginTop: 10 }}>
                {c.sendWindow}
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 6 }}>
                48-Hr Proof Release: <strong style={{ color: 'var(--ink-secondary)' }}>{c.proofRelease}</strong>
              </div>
            </div>
          ))}
        </div>

        <div
          className="banner banner-info"
          style={{ marginBottom: 20, alignItems: 'flex-start', flexDirection: 'column', gap: 4 }}
        >
          <div style={{ fontWeight: 700, fontSize: 13 }}>
            Labor Budget &amp; Bi-Weekly Cadence Overlay
          </div>
          <div style={{ fontSize: 13 }}>
            {sop.laborBudgetPerClientMonthly} {sop.biWeeklyCadenceOverlay}
          </div>
        </div>

        {/* 6-Stage T-10 to T+3 Workflow */}
        <div className="grid-2">
          {(sop.workflowSteps || []).map((wf) => (
            <div
              key={wf.step}
              style={{
                border: '1px solid var(--border-hairline)',
                borderRadius: 'var(--radius-md)',
                padding: 18,
                background: 'var(--bg-surface)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="font-mono"
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 3,
                        background: 'var(--brand-emerald)',
                        color: '#ffffff',
                      }}
                    >
                      STAGE 0{wf.step}
                    </span>
                    <span className="tag tag-ochre font-mono">{wf.timing}</span>
                  </div>
                  <span className="font-mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    {wf.slaMinutes > 0 ? `${wf.slaMinutes} min / firm` : 'Editorial Release'}
                  </span>
                </div>

                <h3 style={{ fontSize: 16, marginTop: 10 }}>{wf.phase}</h3>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                  Owner: <strong style={{ color: 'var(--ink-secondary)' }}>{wf.owner}</strong>
                </div>

                <p style={{ margin: '10px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                  {wf.description}
                </p>
              </div>

              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-hairline)',
                  fontSize: 12,
                  color: 'var(--ink-secondary)',
                }}
              >
                <strong style={{ color: 'var(--brand-emerald)' }}>Quality Gate:</strong> {wf.qualityGate}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 5: Anti-Spam & Deliverability Compliance Standards */}
      <section className="paper paper-padded">
        <div style={{ marginBottom: 18 }}>
          <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={13} />
            Sender Reputation &amp; Statutory Governance
          </div>
          <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>
            {compliance.title}
          </h2>
          <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--ink-secondary)', maxWidth: 840 }}>
            {compliance.summary}
          </p>
        </div>

        {/* Zero-Tolerance Policy Callout */}
        <div className="banner banner-error" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldAlert size={18} style={{ flexShrink: 0 }} />
            <div>
              <strong>Contractual Core Rule:</strong> {compliance.coreRule}
            </div>
          </div>
          <span className="tag tag-danger">Mandatory Policy</span>
        </div>

        {/* 4 Enforcement Pillars */}
        <div className="grid-2" style={{ marginBottom: 24 }}>
          {(compliance.pillars || []).map((pillar) => (
            <div
              key={pillar.id}
              style={{
                border: '1px solid var(--border-hairline)',
                borderRadius: 'var(--radius-md)',
                padding: 18,
                background: 'var(--bg-surface)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <h3 style={{ fontSize: 15.5 }}>{pillar.title}</h3>
                <span className={pillar.id === 'no-purchased-lists' ? 'tag tag-danger' : 'tag tag-emerald'}>
                  {pillar.badge}
                </span>
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-primary)', marginTop: 8 }}>
                {pillar.requirement}
              </div>
              <ul
                style={{
                  margin: '10px 0 0',
                  paddingLeft: 18,
                  display: 'grid',
                  gap: 6,
                  fontSize: 13,
                  color: 'var(--ink-secondary)',
                }}
              >
                {pillar.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Deliverability Benchmarks Table */}
        <h3 style={{ fontSize: 17, marginBottom: 12 }}>Deliverability &amp; Authentication Benchmarks</h3>
        <div className="data-table-wrap" style={{ border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-sm)', marginBottom: 22 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Deliverability Metric</th>
                <th>Production Target</th>
                <th>Warning / Pause Threshold</th>
              </tr>
            </thead>
            <tbody>
              {(compliance.deliverabilityBenchmarks || []).map((row) => (
                <tr key={row.metric}>
                  <td style={{ fontWeight: 600 }}>{row.metric}</td>
                  <td>
                    <span className="tag tag-emerald font-mono">{row.target}</span>
                  </td>
                  <td style={{ color: 'var(--ink-secondary)', fontSize: 13 }}>{row.warningThreshold}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 3-Tier Enforcement Escalation */}
        <h3 style={{ fontSize: 17, marginBottom: 12 }}>Enforcement Escalation Protocol</h3>
        <div className="grid-3">
          {(compliance.enforcementEscalation || []).map((tier, idx) => (
            <div
              key={tier.tier}
              className="paper-subtle"
              style={{
                padding: 16,
                borderColor: idx === 2 ? 'hsl(0, 56%, 82%)' : undefined,
                background: idx === 2 ? 'var(--status-danger-bg)' : undefined,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14, color: idx === 2 ? 'var(--status-danger)' : 'var(--ink-primary)' }}>
                <AlertTriangle size={14} />
                {tier.tier}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 8 }}>
                <strong>Trigger:</strong> {tier.trigger}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-primary)', marginTop: 6 }}>
                <strong>Action:</strong> {tier.action}
              </div>
            </div>
          ))}
        </div>
      </section>

      <LaunchKitSection />
    </main>
  );
}
