
import { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";

const API = "https://reachly-backend-8qix.onrender.com";

const readLocal = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

const makeId = () =>
  globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

const emptyProfile = {
  name: "",
  title: "",
  company: "",
  email: "",
};

const emptyLead = {
  name: "",
  email: "",
  company: "",
  role: "",
  status: "New",
  priority: "Medium",
  notes: "",
  followUpDate: "",
};

const emptyCampaign = {
  name: "",
  description: "",
};

const emptyEmail = {
  name: "",
  email: "",
  company: "",
  role: "",
  product: "",
  tone: "Professional",
};

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || data.message || "Something went wrong.");
  }

  return data;
}

// Handles commas, quoted fields, escaped quotes and line breaks in CSV files.
function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some((value) => value !== "")) rows.push(row);

  if (rows.length < 2) return [];

  const headers = rows[0].map((header) =>
    header.trim().toLowerCase().replace(/\s+/g, "")
  );

  return rows.slice(1).map((values) => {
    const record = {};
    headers.forEach((header, index) => {
      record[header] = values[index] || "";
    });
    return record;
  });
}

function App() {
  const [active, setActive] = useState("Dashboard");
  const [leads, setLeads] = useState(() => readLocal("reachlyLeads", []));
  const [campaigns, setCampaigns] = useState(() =>
    readLocal("reachlyCampaigns", [])
  );
  const [senderProfile, setSenderProfile] = useState(() =>
    readLocal("reachlySenderProfile", emptyProfile)
  );
  const [selectedPlan, setSelectedPlan] = useState(() =>
    readLocal("reachlyPlan", "Free")
  );
  const [selectedLeads, setSelectedLeads] = useState(() =>
    readLocal("reachlySelectedLeads", {})
  );
  const [campaignEmails, setCampaignEmails] = useState(() =>
    readLocal("reachlyCampaignEmails", {})
  );

  const [followUps, setFollowUps] = useState([]);
  const [analytics, setAnalytics] = useState({
    totalSent: 0,
    replies: 0,
    recentEmails: [],
  });

  const [campaignFilter, setCampaignFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [showCampaignForm, setShowCampaignForm] = useState(false);
  const [leadForm, setLeadForm] = useState(emptyLead);
  const [campaignForm, setCampaignForm] = useState(emptyCampaign);
  const [emailForm, setEmailForm] = useState(emptyEmail);
  const [followUpForm, setFollowUpForm] = useState({
    to: "",
    subject: "",
    body: "",
    scheduledAt: "",
  });

  const [generatedEmail, setGeneratedEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [message, setMessage] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generatingCampaign, setGeneratingCampaign] = useState("");
  const [sendingEmail, setSendingEmail] = useState("");
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [expandedCampaigns, setExpandedCampaigns] = useState({});
  const [editingEmail, setEditingEmail] = useState({});
  const fileInputRef = useRef(null);

  const menu = [
    { name: "Dashboard", icon: "◫" },
    { name: "Leads", icon: "♙" },
    { name: "Campaigns", icon: "▤" },
    { name: "Email Generator", icon: "✧" },
    { name: "Follow-ups", icon: "↗" },
    { name: "Analytics", icon: "▥" },
    { name: "Sender Profile", icon: "◎" },
    { name: "Plans", icon: "◇" },
  ];

  useEffect(() => {
    localStorage.setItem("reachlyLeads", JSON.stringify(leads));
  }, [leads]);

  useEffect(() => {
    localStorage.setItem("reachlyCampaigns", JSON.stringify(campaigns));
  }, [campaigns]);

  useEffect(() => {
    localStorage.setItem(
      "reachlySenderProfile",
      JSON.stringify(senderProfile)
    );
  }, [senderProfile]);

  useEffect(() => {
    localStorage.setItem("reachlyPlan", JSON.stringify(selectedPlan));
  }, [selectedPlan]);

  useEffect(() => {
    localStorage.setItem(
      "reachlySelectedLeads",
      JSON.stringify(selectedLeads)
    );
  }, [selectedLeads]);

  useEffect(() => {
    localStorage.setItem(
      "reachlyCampaignEmails",
      JSON.stringify(campaignEmails)
    );
  }, [campaignEmails]);

  async function loadAnalytics() {
    setLoadingAnalytics(true);
    try {
      const data = await apiRequest("/api/analytics");
      setAnalytics({
        totalSent: data.totalSent || 0,
        replies: data.replies || 0,
        recentEmails: data.recentEmails || [],
      });
    } catch (error) {
      console.error("Analytics:", error.message);
    } finally {
      setLoadingAnalytics(false);
    }
  }

  async function loadFollowUps() {
    try {
      const data = await apiRequest("/api/follow-ups");
      setFollowUps(Array.isArray(data) ? data : data.followUps || []);
    } catch (error) {
      console.error("Follow-ups:", error.message);
    }
  }

  useEffect(() => {
    loadAnalytics();
    loadFollowUps();
  }, []);

  const filteredLeads = useMemo(() => {
    const term = search.toLowerCase().trim();
    if (!term) return leads;

    return leads.filter((lead) =>
      [lead.name, lead.email, lead.company, lead.role]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [leads, search]);

  const filteredCampaigns = campaigns.filter(
    (campaign) =>
      campaignFilter === "All" || campaign.status === campaignFilter
  );

  const selectedCount = Object.values(selectedLeads).reduce(
    (total, ids) => total + (Array.isArray(ids) ? ids.length : 0),
    0
  );

  const replyRate =
    analytics.totalSent > 0
      ? Math.round((analytics.replies / analytics.totalSent) * 100)
      : 0;

  function notify(text) {
    setMessage(text);
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(() => setMessage(""), 3500);
  }

  function updateLead(id, updates) {
    setLeads((current) =>
      current.map((lead) =>
        lead.id === id ? { ...lead, ...updates } : lead
      )
    );
  }

  function addLead(event) {
    event.preventDefault();

    if (!leadForm.name.trim() || !leadForm.email.trim()) {
      notify("Please enter the lead's name and email.");
      return;
    }

    const duplicate = leads.some(
      (lead) => lead.email.toLowerCase() === leadForm.email.toLowerCase()
    );

    if (duplicate) {
      notify("A lead with this email already exists.");
      return;
    }

    setLeads((current) => [
      { ...leadForm, id: makeId(), createdAt: new Date().toISOString() },
      ...current,
    ]);
    setLeadForm(emptyLead);
    setShowLeadForm(false);
    notify("Lead added successfully.");
  }

  function deleteLead(id) {
    if (!window.confirm("Delete this lead?")) return;

    setLeads((current) => current.filter((lead) => lead.id !== id));

    setSelectedLeads((current) => {
      const next = {};
      Object.entries(current).forEach(([campaignId, ids]) => {
        next[campaignId] = (ids || []).filter((leadId) => leadId !== id);
      });
      return next;
    });

    notify("Lead deleted.");
  }

  async function importCSV(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const records = parseCSV(text);

      if (!records.length) {
        notify("The CSV file appears to be empty.");
        return;
      }

      const headers = Object.keys(records[0]);
      if (!headers.includes("name") || !headers.includes("email")) {
        notify("Your CSV needs columns named name and email.");
        return;
      }

      const existing = new Set(
        leads.map((lead) => lead.email.toLowerCase())
      );
      let imported = 0;
      let skipped = 0;

      const newLeads = [];

      records.forEach((record) => {
        const name = record.name?.trim();
        const email = record.email?.trim().toLowerCase();

        if (!name || !email || !email.includes("@")) {
          skipped += 1;
          return;
        }

        if (existing.has(email)) {
          skipped += 1;
          return;
        }

        existing.add(email);
        imported += 1;

        newLeads.push({
          ...emptyLead,
          id: makeId(),
          name,
          email,
          company: record.company || "",
          role: record.role || "",
          notes: record.notes || "",
          createdAt: new Date().toISOString(),
        });
      });

      if (newLeads.length) {
        setLeads((current) => [...newLeads, ...current]);
      }

      notify(`Imported ${imported} leads. Skipped ${skipped} rows.`);
    } catch {
      notify("Couldn't read that CSV file.");
    } finally {
      event.target.value = "";
    }
  }

  function addCampaign(event) {
    event.preventDefault();

    if (!campaignForm.name.trim()) {
      notify("Enter a campaign name.");
      return;
    }

    const campaign = {
      ...campaignForm,
      id: makeId(),
      status: "Draft",
      createdAt: new Date().toISOString(),
    };

    setCampaigns((current) => [campaign, ...current]);
    setCampaignForm(emptyCampaign);
    setShowCampaignForm(false);
    notify("Campaign created.");
  }

  function deleteCampaign(id) {
    if (!window.confirm("Delete this campaign?")) return;

    setCampaigns((current) =>
      current.filter((campaign) => campaign.id !== id)
    );

    setSelectedLeads((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });

    setCampaignEmails((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });

    notify("Campaign deleted.");
  }

  function toggleCampaignLead(campaignId, leadId) {
    setSelectedLeads((current) => {
      const ids = current[campaignId] || [];
      const nextIds = ids.includes(leadId)
        ? ids.filter((id) => id !== leadId)
        : [...ids, leadId];

      return { ...current, [campaignId]: nextIds };
    });
  }

  function updateCampaignStatus(id, status) {
    setCampaigns((current) =>
      current.map((campaign) =>
        campaign.id === id ? { ...campaign, status } : campaign
      )
    );
  }

  function connectGmail() {
    window.open(`${API}/auth/google`, "_blank", "noopener,noreferrer");
  }

  async function generateEmail(event) {
    event?.preventDefault();
    setGenerating(true);
    setEmailError("");
    setGeneratedEmail("");

    try {
      const data = await apiRequest("/api/generate-email", {
        method: "POST",
        body: JSON.stringify({ ...emailForm, senderProfile }),
      });

      const result = data.email || data.generatedEmail || data.text || "";
      if (!result) throw new Error("The AI returned an empty email.");

      setGeneratedEmail(result);
      notify("Your email has been generated.");
    } catch (error) {
      setEmailError(error.message);
    } finally {
      setGenerating(false);
    }
  }

  async function generateCampaignEmails(campaign) {
    const ids = selectedLeads[campaign.id] || [];
    const chosenLeads = leads.filter((lead) => ids.includes(lead.id));

    if (!chosenLeads.length) {
      notify("Select at least one lead for this campaign.");
      return;
    }

    setGeneratingCampaign(campaign.id);
    setEmailError("");

    const saved = [...(campaignEmails[campaign.id] || [])];

    try {
      for (const lead of chosenLeads) {
        const existing = saved.some(
          (item) => item.leadId === lead.id
        );
        if (existing) continue;

        const data = await apiRequest("/api/generate-email", {
          method: "POST",
          body: JSON.stringify({
            name: lead.name,
            email: lead.email,
            company: lead.company,
            role: lead.role,
            product: campaign.description || "our product",
            tone: "Professional",
            senderProfile,
          }),
        });

        const content =
          data.email || data.generatedEmail || data.text || "";

        if (content) {
          saved.push({
            id: makeId(),
            leadId: lead.id,
            name: lead.name,
            email: lead.email,
            content,
            sent: false,
          });

          setCampaignEmails((current) => ({
            ...current,
            [campaign.id]: [...saved],
          }));
        }
      }

      setCampaignEmails((current) => ({
        ...current,
        [campaign.id]: saved,
      }));
      setExpandedCampaigns((current) => ({
        ...current,
        [campaign.id]: true,
      }));
      notify("Campaign emails are ready.");
    } catch (error) {
      setEmailError(error.message);
      notify("Some campaign emails could not be generated.");
    } finally {
      setGeneratingCampaign("");
    }
  }

  async function sendEmail(to, content, campaignId, emailId) {
    if (!to || !content) {
      notify("The email address or email content is missing.");
      return;
    }

    const subjectMatch = content.match(/^Subject:\s*(.+)$/im);
    const subject = subjectMatch
      ? subjectMatch[1].trim()
      : "A quick introduction";
    const body = content
      .replace(/^Subject:\s*.+\r?\n?/im, "")
      .trim();

    setSendingEmail(emailId || to);

    try {
      await apiRequest("/api/send-email", {
        method: "POST",
        body: JSON.stringify({ to, subject, body }),
      });

      if (campaignId) {
        setCampaignEmails((current) => ({
          ...current,
          [campaignId]: (current[campaignId] || []).map((item) =>
            item.id === emailId ? { ...item, sent: true } : item
          ),
        }));
      }

      await loadAnalytics();
      notify(`Email sent to ${to}.`);
    } catch (error) {
      notify(`Email not sent: ${error.message}`);
    } finally {
      setSendingEmail("");
    }
  }

  async function copyEmail(content) {
    try {
      await navigator.clipboard.writeText(content);
      notify("Email copied to clipboard.");
    } catch {
      notify("Couldn't copy automatically. Select and copy the text.");
    }
  }

  async function scheduleFollowUp(event) {
    event.preventDefault();

    if (!followUpForm.to || !followUpForm.scheduledAt) {
      notify("Enter an email address and scheduled date.");
      return;
    }

    setFollowUpLoading(true);

    try {
      await apiRequest("/api/follow-ups", {
        method: "POST",
        body: JSON.stringify(followUpForm),
      });

      setFollowUpForm({
        to: "",
        subject: "",
        body: "",
        scheduledAt: "",
      });
      await loadFollowUps();
      notify("Follow-up scheduled.");
    } catch (error) {
      notify(`Couldn't schedule follow-up: ${error.message}`);
    } finally {
      setFollowUpLoading(false);
    }
  }

  async function cancelFollowUp(id) {
    if (!window.confirm("Cancel this follow-up?")) return;

    try {
      await apiRequest(`/api/follow-ups/${id}`, { method: "DELETE" });
      await loadFollowUps();
      notify("Follow-up cancelled.");
    } catch (error) {
      notify(error.message);
    }
  }

  async function markReply(id) {
    try {
      await apiRequest(`/api/emails/${id}/reply`, { method: "PATCH" });
      await loadAnalytics();
      notify("Reply marked.");
    } catch (error) {
      notify(`Couldn't update reply: ${error.message}`);
    }
  }

  function saveProfile(event) {
    event.preventDefault();
    notify("Sender profile saved.");
  }

  const pageTitle = {
    Dashboard: "Dashboard",
    Leads: "Lead management",
    Campaigns: "Campaigns",
    "Email Generator": "AI email generator",
    "Follow-ups": "Follow-up schedule",
    Analytics: "Performance analytics",
    "Sender Profile": "Sender profile",
    Plans: "Plans & billing",
  }[active];

  function Metric({ label, value, detail, icon }) {
    return (
      <div className="metric-card">
        <div className="metric-top">
          <span className="metric-label">{label}</span>
          <span className="metric-icon">{icon}</span>
        </div>
        <div className="metric-value">{value}</div>
        <div className="metric-detail">{detail}</div>
      </div>
    );
  }

  function PageHeading({ title, description, action }) {
    return (
      <div className="page-heading">
        <div>
          <div className="eyebrow">REACHLY WORKSPACE</div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {action && <div className="heading-action">{action}</div>}
      </div>
    );
  }

  function renderDashboard() {
    return (
      <>
        <PageHeading
          title="Welcome to Reachly"
          description="Your outreach workspace at a glance."
          action={
            <button
              className="button button-primary"
              onClick={() => setActive("Email Generator")}
            >
              <span>✧</span> Create an email
            </button>
          }
        />

        <div className="metrics-grid">
          <Metric
            label="Total leads"
            value={leads.length}
            detail="Contacts in your workspace"
            icon="♙"
          />
          <Metric
            label="Emails sent"
            value={analytics.totalSent}
            detail="Sent through Gmail"
            icon="↗"
          />
          <Metric
            label="Replies"
            value={analytics.replies}
            detail="Replies marked by you"
            icon="✉"
          />
          <Metric
            label="Reply rate"
            value={`${replyRate}%`}
            detail="Based on sent emails"
            icon="％"
          />
        </div>

        <div className="dashboard-grid">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Recent activity</h2>
                <p>Your latest sent emails</p>
              </div>
              <button
                className="text-button"
                onClick={() => setActive("Analytics")}
              >
                View analytics →
              </button>
            </div>

            {analytics.recentEmails.length ? (
              <div className="activity-list">
                {analytics.recentEmails.slice(0, 6).map((email, index) => (
                  <div className="activity-row" key={email.id || index}>
                    <div className="avatar">
                      {(email.to || "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="activity-main">
                      <strong>{email.to || "Unknown recipient"}</strong>
                      <span>{email.subject || "No subject"}</span>
                    </div>
                    <span
                      className={`status-pill ${
                        email.replied ? "status-green" : "status-blue"
                      }`}
                    >
                      {email.replied ? "Replied" : "Sent"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-icon">✉</div>
                <strong>No email activity yet</strong>
                <p>Generate your first email to get started.</p>
                <button
                  className="button button-secondary"
                  onClick={() => setActive("Email Generator")}
                >
                  Open email generator
                </button>
              </div>
            )}
          </section>

          <section className="panel quick-panel">
            <div className="panel-heading">
              <div>
                <h2>Quick actions</h2>
                <p>Pick up where you left off</p>
              </div>
            </div>
            <button
              className="quick-action"
              onClick={() => setActive("Leads")}
            >
              <span className="quick-icon">♙</span>
              <span><strong>Add leads</strong><small>Build your contact list</small></span>
              <span className="quick-arrow">→</span>
            </button>
            <button
              className="quick-action"
              onClick={() => setActive("Campaigns")}
            >
              <span className="quick-icon">▤</span>
              <span><strong>Create campaign</strong><small>Organize your outreach</small></span>
              <span className="quick-arrow">→</span>
            </button>
            <button
              className="quick-action"
              onClick={() => setActive("Follow-ups")}
            >
              <span className="quick-icon">↗</span>
              <span><strong>Schedule follow-up</strong><small>Stay on top of conversations</small></span>
              <span className="quick-arrow">→</span>
            </button>
            <div className="plan-note">
              <span className="plan-note-icon">◇</span>
              <div>
                <strong>{selectedPlan} plan</strong>
                <p>Manage your current plan and options.</p>
                <button
                  className="text-button"
                  onClick={() => setActive("Plans")}
                >
                  Explore plans →
                </button>
              </div>
            </div>
          </section>
        </div>
      </>
    );
  }

  function renderLeads() {
    return (
      <>
        <PageHeading
          title="Your leads"
          description="Manage contacts and keep your prospect list organized."
          action={
            <>
              <button
                className="button button-secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                ↑ Import CSV
              </button>
              <button
                className="button button-primary"
                onClick={() => setShowLeadForm(true)}
              >
                + Add lead
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                hidden
                onChange={importCSV}
              />
            </>
          }
        />

        <section className="panel">
          <div className="toolbar">
            <div className="search-box">
              <span>⌕</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search leads by name, email or company..."
              />
            </div>
            <span className="muted-count">{filteredLeads.length} leads</span>
          </div>

          {showLeadForm && (
            <form className="form-card" onSubmit={addLead}>
              <div className="form-title">
                <h3>Add a new lead</h3>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setShowLeadForm(false)}
                >
                  ×
                </button>
              </div>
              <div className="form-grid">
                <Field label="Full name" required>
                  <input
                    required
                    value={leadForm.name}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, name: e.target.value })
                    }
                    placeholder="e.g. Alex Morgan"
                  />
                </Field>
                <Field label="Email address" required>
                  <input
                    required
                    type="email"
                    value={leadForm.email}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, email: e.target.value })
                    }
                    placeholder="alex@company.com"
                  />
                </Field>
                <Field label="Company">
                  <input
                    value={leadForm.company}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, company: e.target.value })
                    }
                    placeholder="Company name"
                  />
                </Field>
                <Field label="Job role">
                  <input
                    value={leadForm.role}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, role: e.target.value })
                    }
                    placeholder="Marketing Manager"
                  />
                </Field>
                <Field label="Status">
                  <select
                    value={leadForm.status}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, status: e.target.value })
                    }
                  >
                    <option>New</option>
                    <option>Contacted</option>
                    <option>Interested</option>
                    <option>Not interested</option>
                  </select>
                </Field>
                <Field label="Priority">
                  <select
                    value={leadForm.priority}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, priority: e.target.value })
                    }
                  >
                    <option>Low</option>
                    <option>Medium</option>
                    <option>High</option>
                  </select>
                </Field>
                <Field label="Follow-up date">
                  <input
                    type="date"
                    value={leadForm.followUpDate}
                    onChange={(e) =>
                      setLeadForm({
                        ...leadForm,
                        followUpDate: e.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Notes">
                  <input
                    value={leadForm.notes}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, notes: e.target.value })
                    }
                    placeholder="Useful context about this lead"
                  />
                </Field>
              </div>
              <div className="form-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setShowLeadForm(false)}
                >
                  Cancel
                </button>
                <button className="button button-primary" type="submit">
                  Save lead
                </button>
              </div>
            </form>
          )}

          {filteredLeads.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Contact</th>
                    <th>Company / role</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th>Follow-up</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLeads.map((lead) => (
                    <tr key={lead.id}>
                      <td>
                        <div className="contact-cell">
                          <div className="avatar">
                            {lead.name?.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <strong>{lead.name}</strong>
                            <span>{lead.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{lead.company || "—"}</strong>
                        <span className="cell-subtitle">{lead.role || ""}</span>
                      </td>
                      <td>
                        <select
                          className="table-select"
                          value={lead.status || "New"}
                          onChange={(e) =>
                            updateLead(lead.id, { status: e.target.value })
                          }
                        >
                          <option>New</option>
                          <option>Contacted</option>
                          <option>Interested</option>
                          <option>Not interested</option>
                        </select>
                      </td>
                      <td>
                        <select
                          className="table-select"
                          value={lead.priority || "Medium"}
                          onChange={(e) =>
                            updateLead(lead.id, { priority: e.target.value })
                          }
                        >
                          <option>Low</option>
                          <option>Medium</option>
                          <option>High</option>
                        </select>
                      </td>
                      <td>
                        <input
                          className="date-input"
                          type="date"
                          value={lead.followUpDate || ""}
                          onChange={(e) =>
                            updateLead(lead.id, {
                              followUpDate: e.target.value,
                            })
                          }
                        />
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            className="small-action"
                            title="Edit notes"
                            onClick={() => {
                              const notes = window.prompt(
                                "Update notes:",
                                lead.notes || ""
                              );
                              if (notes !== null) updateLead(lead.id, { notes });
                            }}
                          >
                            Notes
                          </button>
                          <button
                            className="small-action danger-text"
                            onClick={() => deleteLead(lead.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">♙</div>
              <strong>{search ? "No matching leads" : "No leads added yet"}</strong>
              <p>Add contacts manually or import a CSV file.</p>
              {!search && (
                <button
                  className="button button-primary"
                  onClick={() => setShowLeadForm(true)}
                >
                  Add your first lead
                </button>
              )}
            </div>
          )}
        </section>
        <p className="helper-text">
          CSV format: required columns <code>name</code> and <code>email</code>.
          Optional columns: <code>company</code>, <code>role</code> and <code>notes</code>.
          Duplicate email addresses are skipped.
        </p>
      </>
    );
  }

  function renderCampaigns() {
    return (
      <>
        <PageHeading
          title="Campaigns"
          description="Group leads, generate personalized emails and manage outreach."
          action={
            <button
              className="button button-primary"
              onClick={() => setShowCampaignForm(true)}
            >
              + New campaign
            </button>
          }
        />

        {showCampaignForm && (
          <form className="panel form-card campaign-form" onSubmit={addCampaign}>
            <div className="form-title">
              <h3>Create a campaign</h3>
              <button
                type="button"
                className="icon-button"
                onClick={() => setShowCampaignForm(false)}
              >
                ×
              </button>
            </div>
            <div className="form-grid">
              <Field label="Campaign name" required>
                <input
                  required
                  value={campaignForm.name}
                  onChange={(e) =>
                    setCampaignForm({ ...campaignForm, name: e.target.value })
                  }
                  placeholder="e.g. SaaS founders outreach"
                />
              </Field>
              <Field label="What are you offering?">
                <input
                  value={campaignForm.description}
                  onChange={(e) =>
                    setCampaignForm({
                      ...campaignForm,
                      description: e.target.value,
                    })
                  }
                  placeholder="Briefly describe your product or service"
                />
              </Field>
            </div>
            <div className="form-actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setShowCampaignForm(false)}
              >
                Cancel
              </button>
              <button type="submit" className="button button-primary">
                Create campaign
              </button>
            </div>
          </form>
        )}

        <div className="filter-row">
          {["All", "Draft", "Active", "Completed"].map((filter) => (
            <button
              key={filter}
              className={`filter-chip ${
                campaignFilter === filter ? "filter-active" : ""
              }`}
              onClick={() => setCampaignFilter(filter)}
            >
              {filter}
            </button>
          ))}
        </div>

        {filteredCampaigns.length ? (
          <div className="campaign-grid">
            {filteredCampaigns.map((campaign) => {
              const ids = selectedLeads[campaign.id] || [];
              const emails = campaignEmails[campaign.id] || [];
              const isExpanded = !!expandedCampaigns[campaign.id];

              return (
                <section className="panel campaign-card" key={campaign.id}>
                  <div className="campaign-card-top">
                    <div className="campaign-symbol">▤</div>
                    <select
                      className="status-select"
                      value={campaign.status || "Draft"}
                      onChange={(e) =>
                        updateCampaignStatus(campaign.id, e.target.value)
                      }
                    >
                      <option>Draft</option>
                      <option>Active</option>
                      <option>Completed</option>
                    </select>
                  </div>
                  <h3>{campaign.name}</h3>
                  <p className="campaign-description">
                    {campaign.description || "No campaign description added."}
                  </p>
                  <div className="campaign-stats">
                    <span><strong>{ids.length}</strong> selected leads</span>
                    <span><strong>{emails.length}</strong> generated emails</span>
                  </div>

                  <button
                    className="button button-secondary full-button"
                    onClick={() =>
                      setExpandedCampaigns((current) => ({
                        ...current,
                        [campaign.id]: !current[campaign.id],
                      }))
                    }
                  >
                    {isExpanded ? "Hide campaign details" : "Manage campaign"}
                  </button>

                  {isExpanded && (
                    <div className="campaign-details">
                      <div className="section-label">SELECT LEADS</div>
                      {leads.length ? (
                        <div className="lead-picker">
                          {leads.map((lead) => (
                            <label className="lead-option" key={lead.id}>
                              <input
                                type="checkbox"
                                checked={ids.includes(lead.id)}
                                onChange={() =>
                                  toggleCampaignLead(campaign.id, lead.id)
                                }
                              />
                              <span>
                                <strong>{lead.name}</strong>
                                <small>{lead.email}</small>
                              </span>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <p className="muted-text">
                          Add leads before creating campaign emails.
                        </p>
                      )}

                      <button
                        className="button button-primary full-button"
                        disabled={!ids.length || generatingCampaign === campaign.id}
                        onClick={() => generateCampaignEmails(campaign)}
                      >
                        {generatingCampaign === campaign.id
                          ? "Generating emails..."
                          : `✧ Generate emails for ${ids.length} leads`}
                      </button>

                      {emails.length > 0 && (
                        <div className="generated-list">
                          <div className="section-label">GENERATED EMAILS</div>
                          {emails.map((item) => (
                            <div className="generated-item" key={item.id}>
                              <div className="generated-item-heading">
                                <div>
                                  <strong>{item.name}</strong>
                                  <small>{item.email}</small>
                                </div>
                                <span
                                  className={`status-pill ${
                                    item.sent ? "status-green" : "status-blue"
                                  }`}
                                >
                                  {item.sent ? "Sent" : "Draft"}
                                </span>
                              </div>

                              <textarea
                                className="email-preview-input"
                                value={item.content}
                                onChange={(e) =>
                                  setCampaignEmails((current) => ({
                                    ...current,
                                    [campaign.id]: (current[campaign.id] || []).map(
                                      (email) =>
                                        email.id === item.id
                                          ? { ...email, content: e.target.value }
                                          : email
                                    ),
                                  }))
                                }
                                rows={7}
                              />

                              <div className="inline-actions">
                                <button
                                  className="button button-secondary button-small"
                                  onClick={() => copyEmail(item.content)}
                                >
                                  Copy
                                </button>
                                <button
                                  className="button button-primary button-small"
                                  disabled={item.sent || sendingEmail === item.id}
                                  onClick={() =>
                                    sendEmail(
                                      item.email,
                                      item.content,
                                      campaign.id,
                                      item.id
                                    )
                                  }
                                >
                                  {item.sent
                                    ? "Already sent"
                                    : sendingEmail === item.id
                                      ? "Sending..."
                                      : "Send with Gmail"}
                                </button>
                                <button
                                  className="text-button danger-text"
                                  onClick={() =>
                                    setFollowUpForm((current) => ({
                                      ...current,
                                      to: item.email,
                                      subject: `Following up: ${campaign.name}`,
                                    })) || setActive("Follow-ups")
                                  }
                                >
                                  Follow up
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="campaign-footer">
                    <span className="muted-text">
                      Created {new Date(campaign.createdAt || Date.now()).toLocaleDateString()}
                    </span>
                    <button
                      className="text-button danger-text"
                      onClick={() => deleteCampaign(campaign.id)}
                    >
                      Delete campaign
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="panel empty-state">
            <div className="empty-icon">▤</div>
            <strong>No campaigns here</strong>
            <p>Create a campaign to organize your outreach.</p>
            <button
              className="button button-primary"
              onClick={() => setShowCampaignForm(true)}
            >
              Create campaign
            </button>
          </div>
        )}
        {emailError && <p className="error-message">{emailError}</p>}
      </>
    );
  }

  function renderEmailGenerator() {
    return (
      <>
        <PageHeading
          title="AI email generator"
          description="Create a personalized cold email for your next conversation."
        />
        <div className="generator-layout">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Recipient details</h2>
                <p>Give the AI a little context about your prospect.</p>
              </div>
              <span className="ai-tag">✧ AI POWERED</span>
            </div>
            <form onSubmit={generateEmail}>
              <div className="form-grid single-column">
                <Field label="Select an existing lead">
  <select
    value={emailForm.email}
    onChange={(e) => {
      const selectedLead = leads.find(
        (lead) => lead.email === e.target.value
      );

      if (selectedLead) {
        setEmailForm((current) => ({
          ...current,
          name: selectedLead.name || "",
          email: selectedLead.email || "",
          company: selectedLead.company || "",
          role: selectedLead.role || "",
        }));
      }
    }}
  >
    <option value="">Choose a saved lead...</option>
    {leads.map((lead, index) => (
      <option key={lead.id || lead.email || index} value={lead.email}>
        {lead.name} — {lead.company || "No company"}
      </option>
    ))}
  </select>
</Field>
                <Field label="Recipient name" required>
                  <input
                    required
                    value={emailForm.name}
                    onChange={(e) =>
                      setEmailForm({ ...emailForm, name: e.target.value })
                    }
                    placeholder="Alex Morgan"
                  />
                </Field>
                <Field label="Recipient email">
                  <input
                    type="email"
                    value={emailForm.email}
                    onChange={(e) =>
                      setEmailForm({ ...emailForm, email: e.target.value })
                    }
                    placeholder="alex@company.com"
                  />
                </Field>
                <Field label="Company">
                  <input
                    value={emailForm.company}
                    onChange={(e) =>
                      setEmailForm({ ...emailForm, company: e.target.value })
                    }
                    placeholder="Company name"
                  />
                </Field>
                <Field label="Job role">
                  <input
                    value={emailForm.role}
                    onChange={(e) =>
                      setEmailForm({ ...emailForm, role: e.target.value })
                    }
                    placeholder="Founder, Marketing Director..."
                  />
                </Field>
                <Field label="What are you offering?" required>
                  <textarea
                    required
                    rows={3}
                    value={emailForm.product}
                    onChange={(e) =>
                      setEmailForm({ ...emailForm, product: e.target.value })
                    }
                    placeholder="Describe your product or service and its value..."
                  />
                </Field>
                <Field label="Email tone">
                  <select
                    value={emailForm.tone}
                    onChange={(e) =>
                      setEmailForm({ ...emailForm, tone: e.target.value })
                    }
                  >
                    <option>Professional</option>
                    <option>Friendly</option>
                    <option>Confident</option>
                    <option>Casual</option>
                    <option>Persuasive</option>
                  </select>
                </Field>
              </div>
              <button
                type="submit"
                className="button button-primary full-button generate-button"
                disabled={generating}
              >
                {generating ? "✧ Writing your email..." : "✧ Generate email"}
              </button>
            </form>
            {emailError && <p className="error-message">{emailError}</p>}
          </section>

          <section className="panel result-panel">
            <div className="panel-heading">
              <div>
                <h2>Your email</h2>
                <p>Review and edit the generated draft before sending.</p>
              </div>
              <span className="draft-tag">DRAFT</span>
            </div>

            {generatedEmail ? (
              <>
                <textarea
                  className="generated-editor"
                  value={generatedEmail}
                  onChange={(e) => setGeneratedEmail(e.target.value)}
                  rows={18}
                />
                <div className="result-actions">
                  <button
                    className="button button-secondary"
                    onClick={() => copyEmail(generatedEmail)}
                  >
                    Copy email
                  </button>
                  <button
                    className="button button-primary"
                    disabled={!emailForm.email || !!sendingEmail}
                    onClick={() =>
                      sendEmail(emailForm.email, generatedEmail, null, emailForm.email)
                    }
                  >
                    {sendingEmail ? "Sending..." : "Send with Gmail"}
                  </button>
                </div>
                {!emailForm.email && (
                  <p className="helper-text">
                    Add a recipient email address to enable sending.
                  </p>
                )}
              </>
            ) : (
              <div className="empty-state generator-empty">
                <div className="empty-icon">✧</div>
                <strong>Your draft will appear here</strong>
                <p>Complete the recipient details and generate an email.</p>
              </div>
            )}
          </section>
        </div>
      </>
    );
  }

  function renderFollowUps() {
    return (
      <>
        <PageHeading
          title="Follow-ups"
          description="Schedule reminders and keep conversations moving."
        />
        <div className="dashboard-grid followup-grid">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Schedule a follow-up</h2>
                <p>Reachly's backend must be running for scheduled emails to send.</p>
              </div>
            </div>
            <form onSubmit={scheduleFollowUp}>
              <div className="form-grid single-column">
                <Field label="Recipient email" required>
                  <input
                    required
                    type="email"
                    value={followUpForm.to}
                    onChange={(e) =>
                      setFollowUpForm({ ...followUpForm, to: e.target.value })
                    }
                    placeholder="alex@company.com"
                  />
                </Field>
                <Field label="Subject">
                  <input
                    value={followUpForm.subject}
                    onChange={(e) =>
                      setFollowUpForm({
                        ...followUpForm,
                        subject: e.target.value,
                      })
                    }
                    placeholder="Following up on my previous email"
                  />
                </Field>
                <Field label="Email message">
                  <textarea
                    rows={5}
                    value={followUpForm.body}
                    onChange={(e) =>
                      setFollowUpForm({ ...followUpForm, body: e.target.value })
                    }
                    placeholder="Write your follow-up message..."
                  />
                </Field>
                <Field label="Send date and time" required>
                  <input
                    required
                    type="datetime-local"
                    value={followUpForm.scheduledAt}
                    onChange={(e) =>
                      setFollowUpForm({
                        ...followUpForm,
                        scheduledAt: e.target.value,
                      })
                    }
                  />
                </Field>
              </div>
              <button
                className="button button-primary full-button"
                type="submit"
                disabled={followUpLoading}
              >
                {followUpLoading ? "Scheduling..." : "Schedule follow-up"}
              </button>
            </form>
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Scheduled follow-ups</h2>
                <p>{followUps.length} items</p>
              </div>
              <button className="text-button" onClick={loadFollowUps}>
                ↻ Refresh
              </button>
            </div>
            {followUps.length ? (
              <div className="activity-list">
                {followUps.map((item) => (
                  <div className="followup-item" key={item.id}>
                    <div className="followup-date-icon">◷</div>
                    <div className="activity-main">
                      <strong>{item.to}</strong>
                      <span>{item.subject || "Follow-up email"}</span>
                      <small>
                        {item.scheduledAt
                          ? new Date(item.scheduledAt).toLocaleString()
                          : "Date not available"}
                      </small>
                      <span className="status-pill status-blue">
                        {item.status || "Scheduled"}
                      </span>
                    </div>
                    {item.status !== "sent" && (
                      <button
                        className="small-action danger-text"
                        onClick={() => cancelFollowUp(item.id)}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state compact-empty">
                <div className="empty-icon">◷</div>
                <strong>No follow-ups scheduled</strong>
                <p>Your scheduled messages will appear here.</p>
              </div>
            )}
          </section>
        </div>
      </>
    );
  }

  function renderAnalytics() {
    return (
      <>
        <PageHeading
          title="Analytics"
          description="Understand your outreach activity and engagement."
          action={
            <button className="button button-secondary" onClick={loadAnalytics}>
              ↻ Refresh data
            </button>
          }
        />

        <div className="metrics-grid">
          <Metric
            label="Emails sent"
            value={analytics.totalSent}
            detail="Total recorded sends"
            icon="↗"
          />
          <Metric
            label="Replies"
            value={analytics.replies}
            detail="Manually marked replies"
            icon="✉"
          />
          <Metric
            label="Reply rate"
            value={`${replyRate}%`}
            detail="Replies divided by sends"
            icon="％"
          />
          <Metric
            label="Total leads"
            value={leads.length}
            detail="Contacts saved"
            icon="♙"
          />
        </div>

        <section className="panel analytics-panel">
          <div className="panel-heading">
            <div>
              <h2>Email activity</h2>
              <p>Recent emails recorded by Reachly.</p>
            </div>
            {loadingAnalytics && <span className="muted-text">Refreshing...</span>}
          </div>

          {analytics.recentEmails.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Recipient</th>
                    <th>Subject</th>
                    <th>Date sent</th>
                    <th>Reply status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.recentEmails.map((email, index) => (
                    <tr key={email.id || index}>
                      <td><strong>{email.to}</strong></td>
                      <td>{email.subject || "—"}</td>
                      <td>
                        {email.sentAt
                          ? new Date(email.sentAt).toLocaleString()
                          : "—"}
                      </td>
                      <td>
                        <span
                          className={`status-pill ${
                            email.replied ? "status-green" : "status-blue"
                          }`}
                        >
                          {email.replied ? "Replied" : "No reply marked"}
                        </span>
                      </td>
                      <td>
                        {!email.replied && email.id && (
                          <button
                            className="small-action"
                            onClick={() => markReply(email.id)}
                          >
                            Mark replied
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">▥</div>
              <strong>No analytics data yet</strong>
              <p>Send emails through Reachly to start recording activity.</p>
            </div>
          )}
        </section>
        <p className="helper-text">
          Reply status is updated manually. This version does not automatically
          read your inbox or track email opens.
        </p>
      </>
    );
  }

  function renderProfile() {
    return (
      <>
        <PageHeading
          title="Sender profile"
          description="Add your details so AI-generated emails can sound like you."
        />
        <section className="panel profile-panel">
          <div className="panel-heading">
            <div>
              <h2>Your information</h2>
              <p>These details can be used to personalize your email sign-off.</p>
            </div>
          </div>
          <form onSubmit={saveProfile}>
            <div className="form-grid">
              <Field label="Your name">
                <input
                  value={senderProfile.name}
                  onChange={(e) =>
                    setSenderProfile({ ...senderProfile, name: e.target.value })
                  }
                  placeholder="Your full name"
                />
              </Field>
              <Field label="Your job title">
                <input
                  value={senderProfile.title}
                  onChange={(e) =>
                    setSenderProfile({ ...senderProfile, title: e.target.value })
                  }
                  placeholder="Founder, Sales Manager..."
                />
              </Field>
              <Field label="Company">
                <input
                  value={senderProfile.company}
                  onChange={(e) =>
                    setSenderProfile({
                      ...senderProfile,
                      company: e.target.value,
                    })
                  }
                  placeholder="Your company"
                />
              </Field>
              <Field label="Email address">
                <input
                  type="email"
                  value={senderProfile.email}
                  onChange={(e) =>
                    setSenderProfile({
                      ...senderProfile,
                      email: e.target.value,
                    })
                  }
                  placeholder="you@company.com"
                />
              </Field>
            </div>
            <div className="form-actions profile-actions">
              <button className="button button-primary" type="submit">
                Save profile
              </button>
            </div>
          </form>
          <div className="gmail-connect">
            <div>
              <strong>Connect Gmail</strong>
              <p>Authorize Reachly to send emails through your Gmail account.</p>
            </div>
            <button className="button button-secondary" onClick={connectGmail}>
              Connect Gmail ↗
            </button>
          </div>
        </section>
      </>
    );
  }

  function renderPlans() {
    const plans = [
      {
        name: "Free",
        price: "₹0",
        description: "Explore Reachly and get started.",
        features: ["Lead management", "AI email generation", "Gmail connection"],
      },
      {
        name: "Pro",
        price: "Coming soon",
        description: "For growing outreach workflows.",
        features: ["Everything in Free", "Advanced campaign tools", "More usage"],
      },
      {
        name: "Business",
        price: "Coming soon",
        description: "For teams managing outreach at scale.",
        features: ["Everything in Pro", "Team workflows", "Advanced reporting"],
      },
    ];

    return (
      <>
        <PageHeading
          title="Plans & billing"
          description="Choose the plan that fits your outreach workflow."
        />
        <div className="plan-grid">
          {plans.map((plan) => (
            <section
              className={`panel plan-card ${
                selectedPlan === plan.name ? "selected-plan" : ""
              }`}
              key={plan.name}
            >
              {selectedPlan === plan.name && (
                <span className="current-plan-label">CURRENT PLAN</span>
              )}
              <h2>{plan.name}</h2>
              <div className="plan-price">{plan.price}</div>
              <p>{plan.description}</p>
              <div className="plan-features">
                {plan.features.map((feature) => (
                  <div key={feature}><span>✓</span>{feature}</div>
                ))}
              </div>
              <button
                className={`button full-button ${
                  plan.name === selectedPlan
                    ? "button-secondary"
                    : "button-primary"
                }`}
                disabled={plan.name !== "Free"}
                onClick={() => setSelectedPlan(plan.name)}
              >
                {plan.name === selectedPlan
                  ? "Current plan"
                  : plan.name === "Free"
                    ? "Select plan"
                    : "Coming soon"}
              </button>
            </section>
          ))}
        </div>
        <p className="helper-text">
          Paid plans are display placeholders in this version. No payment
          processing is connected.
        </p>
      </>
    );
  }

  function renderPage() {
    switch (active) {
      case "Dashboard":
        return renderDashboard();
      case "Leads":
        return renderLeads();
      case "Campaigns":
        return renderCampaigns();
      case "Email Generator":
        return renderEmailGenerator();
      case "Follow-ups":
        return renderFollowUps();
      case "Analytics":
        return renderAnalytics();
      case "Sender Profile":
        return renderProfile();
      case "Plans":
        return renderPlans();
      default:
        return renderDashboard();
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">R</div>
          <div>
            <strong>Reachly</strong>
            <span>OUTREACH WORKSPACE</span>
          </div>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="sidebar-nav">
          {menu.map((item) => (
            <button
              key={item.name}
              className={`nav-item ${active === item.name ? "nav-active" : ""}`}
              onClick={() => {
                setActive(item.name);
                setSearch("");
              }}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.name}</span>
              {active === item.name && <span className="nav-indicator" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-icon">?</div>
            <strong>Need a hand?</strong>
            <p>Keep building better conversations.</p>
            <span>Reachly workspace</span>
          </div>
          <div className="sidebar-user">
            <div className="user-avatar">
              {(senderProfile.name || "R").charAt(0).toUpperCase()}
            </div>
            <div className="user-info">
              <strong>{senderProfile.name || "Your workspace"}</strong>
              <span>{senderProfile.company || `${selectedPlan} plan`}</span>
            </div>
            <button
              className="user-menu-button"
              title="Sender profile"
              onClick={() => setActive("Sender Profile")}
            >
              ⋯
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{active}</strong>
          </div>
          <div className="topbar-right">
            <span className="connection-indicator">
              <i /> Local workspace
            </span>
            <button
              className="topbar-profile"
              onClick={() => setActive("Sender Profile")}
              title="Open sender profile"
            >
              {(senderProfile.name || "R").charAt(0).toUpperCase()}
            </button>
          </div>
        </header>

        <div className="content-area">
          {renderPage()}
          <footer className="app-footer">
            <span>© {new Date().getFullYear()} Reachly</span>
            <span>Built for meaningful outreach.</span>
          </footer>
        </div>
      </main>

      {message && (
        <div className="toast-message" role="status">
          <span>✓</span>{message}
        </div>
      )}
    </div>
  );
}

function Field({ label, required, children }) {
  return (
    <label className="field">
      <span>
        {label}
        {required && <b> *</b>}
      </span>
      {children}
    </label>
  );
}

export default App;