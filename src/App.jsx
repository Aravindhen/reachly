import { useState, useEffect } from "react";
import "./App.css";

function App() {
  const [active, setActive] = useState("Dashboard");
  const [leads, setLeads] = useState(() => {
  const savedLeads = localStorage.getItem("reachlyLeads");
  return savedLeads ? JSON.parse(savedLeads) : [];
});
  const [campaigns, setCampaigns] = useState(() => {
  const savedCampaigns = localStorage.getItem("reachlyCampaigns");
  return savedCampaigns ? JSON.parse(savedCampaigns) : [];
});
useEffect(() => {
  localStorage.setItem("reachlyCampaigns", JSON.stringify(campaigns));
}, [campaigns]);
useEffect(() => {
  localStorage.setItem("reachlyLeads", JSON.stringify(leads));
}, [leads]);
  const [campaignFilter, setCampaignFilter] = useState("All");
  const [selectedLeads, setSelectedLeads] = useState({});
  const [expandedCampaigns, setExpandedCampaigns] = useState({});
  const [campaignEmails, setCampaignEmails] = useState({});
const [generatingCampaign, setGeneratingCampaign] = useState(false);
const [showCampaignForm, setShowCampaignForm] = useState(false);

const [campaignForm, setCampaignForm] = useState({
  name: "",
  description: ""
});
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    company: ""
  });

  // AI Email Generator state
  const [emailForm, setEmailForm] = useState({
    name: "",
    company: "",
    role: "",
    product: "",
    tone: "Professional"
  });

  const [generatedEmail, setGeneratedEmail] = useState("");
  const [generating, setGenerating] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [copied, setCopied] = useState(false);

  const menu = [
    "Dashboard",
    "Leads",
    "Campaigns",
    "Email Generator",
    "Analytics",
    "Settings"
  ];

  function addLead(e) {
    e.preventDefault();

    if (!form.name.trim() || !form.email.trim()) return;

    setLeads([
      ...leads,
      { ...form, id: Date.now() }
    ]);

    setForm({ name: "", email: "", company: "" });
    setShowForm(false);
  }
  function addCampaign(e) {
  e.preventDefault();

  if (!campaignForm.name.trim()) return;

  setCampaigns([
    ...campaigns,
    {
      id: Date.now(),
      name: campaignForm.name,
      description: campaignForm.description,
      status: "Draft"
    }
  ]);

  setCampaignForm({ name: "", description: "" });
  setShowCampaignForm(false);
}

function deleteCampaign(id) {
  setCampaigns(campaigns.filter((campaign) => campaign.id !== id));
}

  function deleteLead(id) {
    setLeads(leads.filter((lead) => lead.id !== id));
  }

  const filteredLeads = leads.filter((lead) =>
    `${lead.name} ${lead.email} ${lead.company}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  async function generateEmail(e) {
    e.preventDefault();
    setGenerating(true);
    setEmailError("");
    setGeneratedEmail("");
    setCopied(false);

    try {
      const response = await fetch(
        "http://localhost:5000/api/generate-email",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(emailForm)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Email generation failed.");
      }

      setGeneratedEmail(data.email);
    } catch (error) {
      setEmailError(
        error.message || "Could not connect to the AI server."
      );
    } finally {
      setGenerating(false);
    }
  }
  async function generateCampaignEmails(campaign) {
  const selectedIds = selectedLeads[campaign.id] || [];

  const campaignLeads = leads.filter(lead =>
    selectedIds.includes(lead.id)
  );

  if (campaignLeads.length === 0) {
    alert("Please select at least one lead first.");
    return;
  }

  const product = campaign.description || emailForm.product;

  if (!product) {
    alert("Please enter your product or service in Email Generator first.");
    return;
  }

  setGeneratingCampaign(true);

  try {
    const results = await Promise.all(
      campaignLeads.map(async lead => {
        const response = await fetch(
          "http://localhost:5000/api/generate-email",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              name: lead.name,
              company: lead.company || "Not specified",
              role: "",
              product,
              tone: emailForm.tone || "Professional"
            })
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Email generation failed.");
        }

        return {
          leadId: lead.id,
          name: lead.name,
          email: lead.email,
          content: data.email
        };
      })
    );

    setCampaignEmails({
      ...campaignEmails,
      [campaign.id]: results
    });

    alert("Campaign emails generated successfully!");
  } catch (error) {
    alert(error.message);
  } finally {
    setGeneratingCampaign(false);
  }
}

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(generatedEmail);
      setCopied(true);
    } catch {
      setEmailError("Could not copy the email. Please select and copy it manually.");
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <h2 className="logo">✉ Reachly<span>.</span></h2>
        <p className="menu-label">WORKSPACE</p>

        {menu.map((item) => (
          <button
            key={item}
            className={`nav-item ${active === item ? "selected" : ""}`}
            onClick={() => setActive(item)}
          >
            {item === "Dashboard" ? "⌂" :
             item === "Leads" ? "♙" :
             item === "Campaigns" ? "✉" :
             item === "Email Generator" ? "✧" :
             item === "Analytics" ? "▥" : "⚙"}
            <span>{item}</span>
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="profile">
            <div className="avatar">R</div>
            <div><b>My Workspace</b><small>Free Plan</small></div>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <span>Workspace / {active}</span>
          <div className="top-right">
            <span className="status">● All systems operational</span>
            <div className="avatar">R</div>
          </div>
        </header>

        <section className="content">

          {active === "Dashboard" && (
            <>
              <div className="welcome">
                <div>
                  <p className="eyebrow">YOUR OUTREACH OVERVIEW</p>
                  <h1>Welcome to Reachly 👋</h1>
                  <p className="subheading">
                    Manage your outreach and grow your business.
                  </p>
                </div>
                <button className="primary" onClick={() => {
                  setActive("Leads");
                  setShowForm(true);
                }}>
                  + Add New Lead
                </button>
              </div>

              <div className="stats">
                <div className="stat-card">
                  <p>Total Leads</p>
                  <h2>{leads.length}</h2>
                  <small>Your lead database</small>
                </div>
                <div className="stat-card">
                  <p>Emails Sent</p>
                  <h2>0</h2>
                  <small>Outreach activity</small>
                </div>
                <div className="stat-card">
                  <p>Open Rate</p>
                  <h2>0%</h2>
                  <small>Email engagement</small>
                </div>
                <div className="stat-card">
                  <p>Replies</p>
                  <h2>0</h2>
                  <small>Conversations started</small>
                </div>
              </div>

              <div className="grid-layout">
                <div className="panel">
                  <h3>Recent Leads</h3>
                  <p>Your latest prospects</p>
                  {leads.slice(-3).reverse().map((lead) => (
                    <div className="campaign" key={lead.id}>
                      <div className="avatar">{lead.name[0].toUpperCase()}</div>
                      <div className="campaign-info">
                        <b>{lead.name}</b>
                        <small>{lead.email}</small>
                      </div>
                    </div>
                  ))}
                  {leads.length === 0 && <p>No leads added yet.</p>}
                  <button className="text-button" onClick={() => setActive("Leads")}>
                    View all leads →
                  </button>
                </div>

                <div className="panel quick-panel">
                  <h3>Quick Actions</h3>
                  <p>What would you like to do today?</p>
                  <button onClick={() => setActive("Leads")}>
                    ♙ <span><b>Manage Leads</b><small>Organize your prospects</small></span> →
                  </button>
                  <button onClick={() => setActive("Email Generator")}>
                    ✧ <span><b>Generate an Email</b><small>Write personalized emails</small></span> →
                  </button>
                  <button onClick={() => setActive("Campaigns")}>
                    ✉ <span><b>Create Campaign</b><small>Start a new outreach</small></span> →
                  </button>
                </div>
              </div>
            </>
          )}

          {active === "Leads" && (
            <>
              <div className="welcome">
                <div>
                  <p className="eyebrow">PROSPECT MANAGEMENT</p>
                  <h1>My Leads</h1>
                  <p className="subheading">
                    Manage and organize your potential customers.
                  </p>
                </div>
                <button className="primary" onClick={() => setShowForm(true)}>
                  + Add New Lead
                </button>
              </div>

              <div className="panel">
                <div className="lead-toolbar">
                  <h3>All Leads ({leads.length})</h3>
                  <input
                    className="search-input"
                    placeholder="Search leads..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <div className="table-scroll">
                  <table className="leads-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Company</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLeads.map((lead) => (
                        <tr key={lead.id}>
                          <td>{lead.name}</td>
                          <td>{lead.email}</td>
                          <td>{lead.company || "—"}</td>
                          <td>
                            <button
                              className="delete-button"
                              onClick={() => deleteLead(lead.id)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {filteredLeads.length === 0 && (
                    <p className="empty-message">
                      {leads.length === 0
                        ? "No leads yet. Click Add New Lead to get started."
                        : "No matching leads found."}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {active === "Email Generator" && (
            <>
              <div className="welcome">
                <div>
                  <p className="eyebrow">AI-POWERED OUTREACH</p>
                  <h1>Email Generator ✨</h1>
                  <p className="subheading">
                    Create personalized cold emails with AI.
                  </p>
                </div>
              </div>

              <div className="panel">
                <h3>Tell us about your prospect</h3>
                <p>Fill in the details to generate your email.</p>

                <form onSubmit={generateEmail}>
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "18px",
                    marginTop: "22px"
                  }}>
                    <div>
                      <label>Prospect Name *</label>
                      <input
                        required
                        placeholder="e.g. John Smith"
                        value={emailForm.name}
                        onChange={(e) => setEmailForm({
                          ...emailForm, name: e.target.value
                        })}
                        style={fieldStyle}
                      />
                    </div>

                    <div>
                      <label>Company Name *</label>
                      <input
                        required
                        placeholder="e.g. Acme Technologies"
                        value={emailForm.company}
                        onChange={(e) => setEmailForm({
                          ...emailForm, company: e.target.value
                        })}
                        style={fieldStyle}
                      />
                    </div>

                    <div>
                      <label>Job Role</label>
                      <input
                        placeholder="e.g. Marketing Manager"
                        value={emailForm.role}
                        onChange={(e) => setEmailForm({
                          ...emailForm, role: e.target.value
                        })}
                        style={fieldStyle}
                      />
                    </div>

                    <div>
                      <label>Your Product / Service *</label>
                      <input
                        required
                        placeholder="What are you offering?"
                        value={emailForm.product}
                        onChange={(e) => setEmailForm({
                          ...emailForm, product: e.target.value
                        })}
                        style={fieldStyle}
                      />
                    </div>

                    <div>
                      <label>Email Tone</label>
                      <select
                        value={emailForm.tone}
                        onChange={(e) => setEmailForm({
                          ...emailForm, tone: e.target.value
                        })}
                        style={fieldStyle}
                      >
                        <option>Professional</option>
                        <option>Friendly</option>
                        <option>Persuasive</option>
                        <option>Casual</option>
                        <option>Formal</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="primary"
                    disabled={generating}
                    style={{ marginTop: "24px" }}
                  >
                    {generating ? "✨ Generating..." : "✨ Generate AI Email"}
                  </button>
                </form>

                {emailError && (
                  <p style={{ color: "#dc2626", marginTop: "18px" }}>
                    {emailError}
                  </p>
                )}

                {generatedEmail && (
                  <div style={{
                    marginTop: "28px",
                    padding: "20px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "12px"
                  }}>
                    <h3>Your AI-Generated Email</h3>
                    <pre style={{
                      whiteSpace: "pre-wrap",
                      fontFamily: "inherit",
                      lineHeight: "1.7",
                      marginTop: "15px"
                    }}>
                      {generatedEmail}
                    </pre>
                    <button
                      type="button"
                      className="primary"
                      onClick={copyEmail}
                      style={{ marginTop: "15px" }}
                    >
                      {copied ? "✓ Copied!" : "Copy Email"}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {active === "Campaigns" && (
  <>
    <div className="welcome">
      <div>
        <p className="eyebrow">OUTREACH MANAGEMENT</p>
        <h1>My Campaigns</h1>
        <p className="subheading">
          Create and manage your email campaigns.
        </p>
      </div>

      <button
        className="primary"
        onClick={() => setShowCampaignForm(true)}
      >
        + Create Campaign
      </button>
    </div>

    <div className="stats">
      <div className="stat-card">
        <p>Total Campaigns</p>
        <h2>{campaigns.length}</h2>
      </div>
      <div className="stat-card">
        <p>Drafts</p>
        <h2>{campaigns.filter(c => c.status === "Draft").length}</h2>
      </div>
    </div>

    <div className="panel">
      <h3>All Campaigns</h3>
      <div className="campaign-filters">
  {["All", "Draft", "Active", "Completed"].map(status => (
    <button
      key={status}
      className={campaignFilter === status ? "primary" : ""}
      onClick={() => setCampaignFilter(status)}
    >
      {status}
    </button>
  ))}
</div>
      {campaigns
  .filter(campaign =>
    campaignFilter === "All" || campaign.status === campaignFilter
  )
  .map(campaign => (
  <div key={campaign.id} className="panel">
    <h3>{campaign.name}</h3>

    <p>Select leads for this campaign:</p>

    {leads.length === 0 ? (
      <p>No leads available. Add leads first.</p>
    ) : (
      leads.map(lead => (
        <label key={lead.id} style={{ display: "block", margin: "10px 0" }}>
          <input
            type="checkbox"
            checked={(selectedLeads[campaign.id] || []).includes(lead.id)}
            onChange={(e) => {
              const current = selectedLeads[campaign.id] || [];

              setSelectedLeads({
                ...selectedLeads,
                [campaign.id]: e.target.checked
                  ? [...current, lead.id]
                  : current.filter(id => id !== lead.id)
              });
            }}
          />
          {" "}{lead.name} — {lead.email}
        </label>
      ))
    )}

    <p>
      Selected leads: {(selectedLeads[campaign.id] || []).length}
    </p>
    <button
  onClick={() =>
    setExpandedCampaigns({
      ...expandedCampaigns,
      [campaign.id]: !expandedCampaigns[campaign.id]
    })
  }
>
  {expandedCampaigns[campaign.id]
    ? "Hide Selected Leads"
    : "View Selected Leads"}
</button>

{expandedCampaigns[campaign.id] && (
  <div>
    {(selectedLeads[campaign.id] || []).length === 0 ? (
      <p>No leads selected yet.</p>
    ) : (
      leads
        .filter(lead =>
          (selectedLeads[campaign.id] || []).includes(lead.id)
        )
        .map(lead => (
          <p key={lead.id}>
            {lead.name} — {lead.email}
          </p>
        ))
    )}
    <button
  className="primary"
  onClick={() => generateCampaignEmails(campaign)}
  disabled={generatingCampaign}
>
  {generatingCampaign
    ? "Generating Emails..."
    : "Generate Campaign Emails"}
</button>

{(campaignEmails[campaign.id] || []).map(email => (
  <div key={email.leadId} className="panel">
    <h4>{email.name} — {email.email}</h4>
    <textarea
  rows="8"
  value={email.content}
  onChange={(e) => {
    setCampaignEmails({
      ...campaignEmails,
      [campaign.id]: campaignEmails[campaign.id].map(item =>
        item.leadId === email.leadId
          ? { ...item, content: e.target.value }
          : item
      )
    });
  }}
/>
<button
  onClick={() => {
    navigator.clipboard.writeText(email.content);
    alert("Email copied successfully!");
  }}
>
  Copy Email
</button>
  </div>
))}
  </div>
)}
  </div>
))}

      {campaigns.length === 0 && (
        <p>No campaigns yet. Create your first campaign!</p>
      )}

      {campaigns.map(campaign => (
        <div className="campaign" key={campaign.id}>
          <div className="campaign-icon">✉</div>
          <div className="campaign-info">
            <b>{campaign.name}</b>
            <small>{campaign.description || "No description"}</small>
            <label>
  Status:
  <select
    value={campaign.status}
    onChange={(e) => {
      setCampaigns(
        campaigns.map(c =>
          c.id === campaign.id
            ? { ...c, status: e.target.value }
            : c
        )
      );
    }}
  >
    <option value="Draft">Draft</option>
    <option value="Active">Active</option>
    <option value="Completed">Completed</option>
  </select>
</label>
          </div>
          <button
            className="delete-button"
            onClick={() => deleteCampaign(campaign.id)}
          >
            Delete
          </button>
        </div>
      ))}
    </div>
  </>
          )}
          {active !== "Dashboard" &&
           active !== "Leads" &&
           active !== "Email Generator" &&
           active !== "Campaigns" && (
            <div className="panel placeholder">
              <div className="campaign-icon">✧</div>
              <h2>{active}</h2>
              <p>We're building this feature next!</p>
            </div>
          )}
        </section>
      </main>

      {showCampaignForm && (
  <div className="modal-backdrop">
    <form className="modal" onSubmit={addCampaign}>
      <h2>Create a Campaign</h2>
      <p>Set up your new outreach campaign.</p>

      <label>Campaign Name *</label>
      <input
        required
        placeholder="e.g. December Outreach"
        value={campaignForm.name}
        onChange={(e) =>
          setCampaignForm({ ...campaignForm, name: e.target.value })
        }
      />

      <label>Description</label>
      <input
        placeholder="Describe your campaign"
        value={campaignForm.description}
        onChange={(e) =>
          setCampaignForm({ ...campaignForm, description: e.target.value })
        }
      />

      <div className="modal-actions">
        <button
          type="button"
          onClick={() => setShowCampaignForm(false)}
        >
          Cancel
        </button>

        <button type="submit" className="primary">
          Create Campaign
        </button>
      </div>
    </form>
  </div>
)}
      {showForm && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={addLead}>
            <h2>Add a New Lead</h2>
            <p>Enter your prospect's information.</p>

            <label>Name *</label>
            <input
              required
              placeholder="John Smith"
              value={form.name}
              onChange={(e) => setForm({...form, name: e.target.value})}
            />

            <label>Email *</label>
            <input
              required
              type="email"
              placeholder="john@company.com"
              value={form.email}
              onChange={(e) => setForm({...form, email: e.target.value})}
            />

            <label>Company</label>
            <input
              placeholder="Company name"
              value={form.company}
              onChange={(e) => setForm({...form, company: e.target.value})}
            />

            <div className="modal-actions">
              <button type="button" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button type="submit" className="primary">
                Save Lead
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

const fieldStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  marginTop: "8px",
  border: "1px solid #d1d5db",
  borderRadius: "8px",
  fontSize: "14px",
  background: "white"
};

export default App;