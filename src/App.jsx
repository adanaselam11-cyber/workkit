import { useState, useEffect, useRef } from "react";

const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY;

const TOOLS = [
  {
    id: "meeting",
    icon: "◎",
    label: "Meeting → Actions",
    tagline: "Turn meeting notes into clear tasks instantly",
    placeholder: "Paste your meeting notes here...\n\nExample:\nWe discussed Q4 roadmap. John will handle the design by Friday. Sarah needs to review the budget. Team agreed to launch beta in November.",
    systemPrompt: `You are a professional meeting analyst. Extract action items from meeting notes.
Format your response EXACTLY like this, no extra text:

## Action Items

| # | Task | Owner | Deadline |
|---|------|-------|----------|
| 1 | Task description | Person name or "TBD" | Date or "TBD" |

## Key Decisions
- Decision 1
- Decision 2

## Next Meeting Agenda (suggested)
- Topic 1
- Topic 2

Be concise and professional.`,
  },
  {
    id: "jobdesc",
    icon: "◈",
    label: "Job Description Analyzer",
    tagline: "Know exactly how to tailor your CV for any role",
    placeholder: "Paste the job description here...\n\nExample:\nWe're looking for a Senior Product Manager with 5+ years experience in SaaS. Must have strong data analysis skills, experience with Agile methodologies, and excellent stakeholder management...",
    systemPrompt: `You are an expert career coach and recruiter. Analyze this job description.
Format your response EXACTLY like this:

## Must-Have Skills
- Skill 1 (highlight if critical)
- Skill 2

## Nice-to-Have Skills
- Skill 1
- Skill 2

## Red Flags / Watch Out
- Any concerns or unusual requirements

## CV Optimization Tips
1. Tip 1 - be specific
2. Tip 2 - be specific

## Keywords to Include in CV
keyword1, keyword2, keyword3, keyword4, keyword5

## Salary Range Estimate
$X - $Y (based on role, location signals, and seniority)

Be direct, practical, and honest.`,
  },
  {
    id: "email",
    icon: "◇",
    label: "Email Tone Checker",
    tagline: "Send emails that land exactly as intended",
    placeholder: "Paste your email draft here...\n\nExample:\nHi Tom,\n\nI noticed you missed the deadline again. This is becoming a pattern and it's affecting the whole team. Please make sure this doesn't happen again.\n\nRegards",
    systemPrompt: `You are an expert in professional communication. Analyze this email's tone and rewrite it.
Format your response EXACTLY like this:

## Tone Analysis
**Current tone:** [one word: Aggressive / Passive-aggressive / Too casual / Professional / Perfect]
**Risk level:** [High / Medium / Low] — [one sentence why]

## What Could Go Wrong
- Issue 1
- Issue 2

## Rewritten Version (Professional)
[Full rewritten email here]

## Alternative: More Direct Version
[If they want to keep it firm but professional]

## Quick Tips
- Tip 1
- Tip 2`,
  },
  {
    id: "sop",
    icon: "◉",
    label: "SOP Generator",
    tagline: "Document any process as a standard procedure instantly",
    placeholder: "Describe your process in plain language...\n\nExample:\nEvery Monday morning I check our analytics dashboard, export last week's data to Excel, create charts for key metrics, write a summary email and send it to the management team by 10am.",
    systemPrompt: `You are a business process documentation expert. Create a professional Standard Operating Procedure.
Format your response EXACTLY like this:

# Standard Operating Procedure
**Process Name:** [derive from input]
**Version:** 1.0
**Last Updated:** ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}

## Purpose
[One paragraph explaining why this process exists]

## Scope
Who this applies to and when

## Prerequisites
- [ ] Requirement 1
- [ ] Requirement 2

## Step-by-Step Instructions

### Phase 1: [Phase Name]
**Step 1:** [Action]
- Detail or note

**Step 2:** [Action]
- Detail or note

### Phase 2: [Phase Name]
**Step 3:** [Action]

## Quality Checks
- [ ] Checkpoint 1
- [ ] Checkpoint 2

## Troubleshooting
| Issue | Solution |
|-------|----------|
| Common problem | How to fix |

## Notes & Best Practices
- Note 1
- Note 2`,
  },
];

const FREE_LIMIT = 3;

function parseMarkdown(text) {
  return text
    .replace(/^### (.+)$/gm, '<h4 style="font-size:0.85rem;font-weight:700;color:#1a1a2e;margin:1.2rem 0 0.4rem;letter-spacing:0.05em;text-transform:uppercase;">$1</h4>')
    .replace(/^## (.+)$/gm, '<h3 style="font-size:0.95rem;font-weight:700;color:#0d1b2a;margin:1.4rem 0 0.5rem;border-bottom:1px solid #e8e8e8;padding-bottom:0.3rem;">$1</h3>')
    .replace(/^# (.+)$/gm, '<h2 style="font-size:1.1rem;font-weight:800;color:#0d1b2a;margin:0 0 1rem;">$1</h2>')
    .replace(/\*\*(.+?)\*\*/g, '<strong style="font-weight:700;color:#0d1b2a;">$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^\| (.+) \|$/gm, (match) => {
      const cells = match.split('|').filter(c => c.trim());
      const isHeader = cells.some(c => c.trim() === '---' || c.trim() === '----');
      if (isHeader) return '';
      return `<tr>${cells.map(c => `<td style="padding:0.4rem 0.8rem;border:1px solid #e8e8e8;font-size:0.82rem;">${c.trim()}</td>`).join('')}</tr>`;
    })
    .replace(/(<tr>.*?<\/tr>)/gs, (match) => `<table style="width:100%;border-collapse:collapse;margin:0.8rem 0;">${match}</table>`)
    .replace(/^- \[ \] (.+)$/gm, '<div style="display:flex;align-items:center;gap:0.5rem;margin:0.25rem 0;"><span style="width:14px;height:14px;border:2px solid #888;border-radius:3px;display:inline-block;flex-shrink:0;"></span><span style="font-size:0.83rem;">$1</span></div>')
    .replace(/^- (.+)$/gm, '<div style="display:flex;gap:0.5rem;margin:0.2rem 0;"><span style="color:#c9a84c;font-size:0.7rem;margin-top:0.3rem;">▸</span><span style="font-size:0.83rem;">$1</span></div>')
    .replace(/^\d+\. (.+)$/gm, '<div style="display:flex;gap:0.5rem;margin:0.2rem 0;font-size:0.83rem;">$1</div>')
    .replace(/\n\n/g, '<br/>')
    .replace(/\n/g, '<br/>');
}

export default function WorkKit() {
  const [activeTool, setActiveTool] = useState(TOOLS[0]);
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [usageCount, setUsageCount] = useState(0);
  const [showPaywall, setShowPaywall] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [error, setError] = useState("");
  const outputRef = useRef(null);

  useEffect(() => {
    const saved = parseInt(localStorage.getItem("wk_usage") || "0");
    setUsageCount(saved);
  }, []);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [streamText]);

  const handleRun = async () => {
    if (!input.trim()) return;
    if (usageCount >= FREE_LIMIT) {
      setShowPaywall(true);
      return;
    }

    setLoading(true);
    setOutput("");
    setStreamText("");
    setError("");

    const newCount = usageCount + 1;
    setUsageCount(newCount);
    localStorage.setItem("wk_usage", newCount.toString());

    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          max_tokens: 1000,
          messages: [
            { role: "system", content: activeTool.systemPrompt },
            { role: "user", content: input },
          ],
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData?.error?.message || `API error: ${response.status}`);
      }

      const data = await response.json();
      const result = data.choices?.[0]?.message?.content || "No response received.";

      // Simulate streaming effect
      let i = 0;
      const interval = setInterval(() => {
        if (i <= result.length) {
          setStreamText(result.slice(0, i));
          i += 10;
        } else {
          clearInterval(interval);
          setOutput(result);
          setStreamText("");
        }
      }, 8);

    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      setUsageCount(usageCount); // refund usage on error
      localStorage.setItem("wk_usage", usageCount.toString());
    }

    setLoading(false);
  };

  const remaining = Math.max(0, FREE_LIMIT - usageCount);
  const displayText = streamText || output;

  return (
    <div style={{
      fontFamily: "'Georgia', 'Times New Roman', serif",
      minHeight: "100vh",
      background: "#f5f3ef",
      color: "#0d1b2a",
    }}>
      {/* Top bar */}
      <div style={{
        background: "#0d1b2a",
        color: "#f5f3ef",
        padding: "0 2rem",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        height: "52px",
        borderBottom: "3px solid #c9a84c",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <span style={{ fontSize: "1.1rem", fontWeight: "800", letterSpacing: "0.12em", textTransform: "uppercase" }}>WorkKit</span>
          <span style={{ fontSize: "0.65rem", letterSpacing: "0.2em", color: "#c9a84c", textTransform: "uppercase", marginTop: "2px" }}>Pro</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "1.5rem", fontSize: "0.75rem", letterSpacing: "0.08em" }}>
          <span style={{ color: remaining > 0 ? "#7ec8a4" : "#e07070" }}>
            {remaining > 0 ? `${remaining} free uses remaining` : "Free tier exhausted"}
          </span>
          <button
            onClick={() => setShowPaywall(true)}
            style={{
              background: "#c9a84c",
              color: "#0d1b2a",
              border: "none",
              padding: "0.35rem 1rem",
              fontSize: "0.72rem",
              fontWeight: "700",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            Upgrade →
          </button>
        </div>
      </div>

      {/* Hero */}
      <div style={{
        background: "#0d1b2a",
        color: "#f5f3ef",
        padding: "3rem 2rem 2.5rem",
        textAlign: "center",
        borderBottom: "1px solid #1e2d3d",
      }}>
        <div style={{ fontSize: "0.7rem", letterSpacing: "0.3em", color: "#c9a84c", textTransform: "uppercase", marginBottom: "0.75rem" }}>
          AI-Powered Productivity Suite
        </div>
        <h1 style={{
          fontSize: "clamp(1.8rem, 4vw, 2.8rem)",
          fontWeight: "800",
          margin: "0 0 0.75rem",
          lineHeight: "1.15",
          letterSpacing: "-0.02em",
        }}>
          Four tools.<br />
          <span style={{ color: "#c9a84c" }}>One workflow.</span>
        </h1>
        <p style={{ fontSize: "0.9rem", color: "#8899aa", maxWidth: "420px", margin: "0 auto", lineHeight: "1.6" }}>
          Stop context-switching between apps. Every productivity task you repeat, automated in seconds.
        </p>
      </div>

      {/* Tool selector */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(4, 1fr)",
        borderBottom: "2px solid #0d1b2a",
        background: "#eae8e3",
      }}>
        {TOOLS.map(tool => (
          <button
            key={tool.id}
            onClick={() => { setActiveTool(tool); setInput(""); setOutput(""); setStreamText(""); setError(""); }}
            style={{
              padding: "1.1rem 0.75rem",
              border: "none",
              borderRight: "1px solid #d0cdc7",
              background: activeTool.id === tool.id ? "#0d1b2a" : "transparent",
              color: activeTool.id === tool.id ? "#f5f3ef" : "#4a4a4a",
              cursor: "pointer",
              textAlign: "center",
              transition: "all 0.15s",
              fontFamily: "inherit",
            }}
          >
            <div style={{ fontSize: "1.3rem", marginBottom: "0.3rem", color: activeTool.id === tool.id ? "#c9a84c" : "#888" }}>
              {tool.icon}
            </div>
            <div style={{ fontSize: "0.72rem", fontWeight: "700", letterSpacing: "0.05em", textTransform: "uppercase" }}>
              {tool.label}
            </div>
          </button>
        ))}
      </div>

      {/* Main workspace */}
      <div style={{
        maxWidth: "1100px",
        margin: "0 auto",
        padding: "2rem",
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "1.5rem",
        alignItems: "start",
      }}>
        {/* Input panel */}
        <div style={{ background: "#fff", border: "1px solid #d8d5cf", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
          <div style={{
            padding: "0.9rem 1.2rem",
            borderBottom: "1px solid #e8e5df",
          }}>
            <span style={{ fontSize: "0.75rem", fontWeight: "700", letterSpacing: "0.1em", textTransform: "uppercase", color: "#0d1b2a" }}>
              {activeTool.icon} {activeTool.label}
            </span>
            <div style={{ fontSize: "0.72rem", color: "#888", marginTop: "0.1rem" }}>{activeTool.tagline}</div>
          </div>
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={activeTool.placeholder}
            style={{
              width: "100%",
              minHeight: "280px",
              padding: "1.2rem",
              border: "none",
              outline: "none",
              resize: "vertical",
              fontFamily: "'Georgia', serif",
              fontSize: "0.83rem",
              lineHeight: "1.7",
              color: "#2a2a2a",
              background: "transparent",
              boxSizing: "border-box",
            }}
          />
          <div style={{
            padding: "0.9rem 1.2rem",
            borderTop: "1px solid #e8e5df",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}>
            <span style={{ fontSize: "0.7rem", color: "#aaa" }}>
              {input.length} characters
            </span>
            <button
              onClick={handleRun}
              disabled={loading || !input.trim()}
              style={{
                background: loading || !input.trim() ? "#ccc" : "#0d1b2a",
                color: "#f5f3ef",
                border: "none",
                padding: "0.6rem 1.5rem",
                fontSize: "0.75rem",
                fontWeight: "700",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                cursor: loading || !input.trim() ? "not-allowed" : "pointer",
                fontFamily: "inherit",
                transition: "background 0.15s",
              }}
            >
              {loading ? "Processing..." : "Analyze →"}
            </button>
          </div>
        </div>

        {/* Output panel */}
        <div style={{
          background: "#fff",
          border: "1px solid #d8d5cf",
          boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          minHeight: "380px",
          display: "flex",
          flexDirection: "column",
        }}>
          <div style={{
            padding: "0.9rem 1.2rem",
            borderBottom: "1px solid #e8e5df",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}>
            <span style={{ fontSize: "0.75rem", fontWeight: "700", letterSpacing: "0.1em", textTransform: "uppercase", color: "#0d1b2a" }}>
              Result
            </span>
            {output && (
              <button
                onClick={() => navigator.clipboard.writeText(output)}
                style={{
                  background: "none",
                  border: "1px solid #ccc",
                  padding: "0.25rem 0.7rem",
                  fontSize: "0.68rem",
                  letterSpacing: "0.08em",
                  cursor: "pointer",
                  color: "#666",
                  fontFamily: "inherit",
                  textTransform: "uppercase",
                }}
              >
                Copy
              </button>
            )}
          </div>
          <div ref={outputRef} style={{ flex: 1, padding: "1.2rem", overflowY: "auto", maxHeight: "400px" }}>
            {loading && !displayText && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "200px", gap: "1rem" }}>
                <div style={{
                  width: "32px", height: "32px",
                  border: "2px solid #e8e5df",
                  borderTop: "2px solid #0d1b2a",
                  borderRadius: "50%",
                  animation: "spin 0.8s linear infinite",
                }} />
                <span style={{ fontSize: "0.75rem", color: "#aaa", letterSpacing: "0.1em" }}>Analyzing...</span>
              </div>
            )}
            {error && (
              <div style={{
                background: "#fff5f5",
                border: "1px solid #ffcccc",
                padding: "1rem",
                fontSize: "0.8rem",
                color: "#cc3333",
                lineHeight: "1.5",
              }}>
                ⚠️ {error}
              </div>
            )}
            {displayText && !error && (
              <div
                style={{ fontSize: "0.83rem", lineHeight: "1.7", color: "#2a2a2a" }}
                dangerouslySetInnerHTML={{ __html: parseMarkdown(displayText) }}
              />
            )}
            {!loading && !displayText && !error && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "200px", gap: "0.5rem", color: "#bbb" }}>
                <span style={{ fontSize: "2rem" }}>{activeTool.icon}</span>
                <span style={{ fontSize: "0.75rem", letterSpacing: "0.1em" }}>Results appear here</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Usage strip */}
      <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "0 2rem 3rem" }}>
        <div style={{
          background: "#0d1b2a",
          padding: "0.8rem 1.5rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            {[...Array(FREE_LIMIT)].map((_, i) => (
              <div key={i} style={{
                width: "28px", height: "6px",
                background: i < usageCount ? "#c9a84c" : "#2a3f50",
                transition: "background 0.3s",
              }} />
            ))}
            <span style={{ fontSize: "0.7rem", color: "#8899aa", marginLeft: "0.75rem", letterSpacing: "0.08em" }}>
              {usageCount}/{FREE_LIMIT} free uses
            </span>
          </div>
          <span
            style={{ fontSize: "0.7rem", color: "#c9a84c", letterSpacing: "0.1em", cursor: "pointer" }}
            onClick={() => setShowPaywall(true)}
          >
            UPGRADE FOR UNLIMITED ACCESS →
          </span>
        </div>
      </div>

      {/* Paywall modal */}
      {showPaywall && (
        <div
          style={{
            position: "fixed", inset: 0,
            background: "rgba(13, 27, 42, 0.85)",
            display: "flex", alignItems: "center", justifyContent: "center",
            zIndex: 100,
            padding: "1rem",
          }}
          onClick={() => setShowPaywall(false)}
        >
          <div
            style={{ background: "#fff", maxWidth: "480px", width: "100%", padding: "2.5rem", position: "relative" }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ fontSize: "0.65rem", letterSpacing: "0.3em", color: "#c9a84c", textTransform: "uppercase", marginBottom: "0.5rem" }}>
              WorkKit Pro
            </div>
            <h2 style={{ fontSize: "1.6rem", fontWeight: "800", margin: "0 0 0.5rem", lineHeight: "1.2" }}>
              Unlimited access.<br />Professional results.
            </h2>
            <p style={{ fontSize: "0.83rem", color: "#666", lineHeight: "1.6", margin: "0 0 1.8rem" }}>
              You've used your 3 free analyses. Upgrade to Pro for unlimited access to all 4 tools, priority processing, and export features.
            </p>
            <div style={{
              background: "#f5f3ef",
              padding: "1.5rem",
              marginBottom: "1.5rem",
              borderLeft: "3px solid #c9a84c",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "1rem" }}>
                <span style={{ fontWeight: "800", fontSize: "1.1rem" }}>Pro Plan</span>
                <span style={{ fontSize: "1.4rem", fontWeight: "800" }}>$9<span style={{ fontSize: "0.8rem", fontWeight: "400", color: "#888" }}>/month</span></span>
              </div>
              {["Unlimited analyses", "All 4 tools", "Export to PDF & Markdown", "Priority AI processing", "Email support"].map(f => (
                <div key={f} style={{ display: "flex", gap: "0.5rem", marginBottom: "0.35rem", fontSize: "0.8rem" }}>
                  <span style={{ color: "#c9a84c" }}>✓</span> {f}
                </div>
              ))}
            </div>
            <a
              href="https://your-lemon-squeezy-link.lemonsqueezy.com"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "block",
                width: "100%",
                background: "#0d1b2a",
                color: "#f5f3ef",
                border: "none",
                padding: "0.9rem",
                fontSize: "0.8rem",
                fontWeight: "700",
                letterSpacing: "0.15em",
                textTransform: "uppercase",
                cursor: "pointer",
                fontFamily: "inherit",
                marginBottom: "0.75rem",
                textAlign: "center",
                textDecoration: "none",
              }}
            >
              Get Pro Access — $9/month
            </a>
            <div style={{ textAlign: "center", fontSize: "0.7rem", color: "#aaa" }}>
              Powered by Lemon Squeezy · Cancel anytime
            </div>
            <button
              onClick={() => setShowPaywall(false)}
              style={{
                position: "absolute", top: "1rem", right: "1rem",
                background: "none", border: "none", cursor: "pointer",
                fontSize: "1.2rem", color: "#aaa",
              }}
            >✕</button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (max-width: 700px) {
          .main-grid { grid-template-columns: 1fr !important; }
          .tool-tabs { grid-template-columns: repeat(2, 1fr) !important; }
        }
      `}</style>
    </div>
  );
}
