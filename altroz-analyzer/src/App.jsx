import { useState, useEffect, useRef } from "react";

// ─── Colors ──────────────────────────────────────────────────────────────────
const C = {
  bg: "#0f1117",
  surface: "#1a1d27",
  border: "#2a2d3a",
  accent: "#5b8dee",
  accentSoft: "rgba(91,141,238,0.12)",
  red: "#ef4444",
  redSoft: "rgba(239,68,68,0.12)",
  amber: "#f59e0b",
  amberSoft: "rgba(245,158,11,0.12)",
  green: "#22c55e",
  greenSoft: "rgba(34,197,94,0.12)",
  blue: "#60a5fa",
  text: "#e2e8f0",
  textMuted: "#94a3b8",
  textDim: "#64748b",
};

// ─── Stat Card ───────────────────────────────────────────────────────────────
function StatCard({ label, value, color, bg, sub }) {
  return (
    <div style={{ background: bg, border: `1px solid ${color}40`, borderRadius: 12, padding: "16px 20px", flex: 1, minWidth: 120 }}>
      <div style={{ fontSize: 28, fontWeight: 700, color, fontFamily: "monospace" }}>{value}</div>
      <div style={{ fontSize: 12, color: C.text, fontWeight: 600, marginTop: 2 }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

// ─── Task Row ────────────────────────────────────────────────────────────────
function TaskRow({ task, type }) {
  const color = type === "past_due" ? C.red : type === "finishing" ? C.amber : C.green;
  const badge = type === "past_due"
    ? `Overdue`
    : type === "finishing"
      ? task.duf === 0 ? "Due today" : `Due in ${task.duf}d`
      : `Starts in ${task.dus}d`;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: `1px solid ${C.border}` }}>
      <span style={{ fontSize: 10, color: C.textDim, fontFamily: "monospace", minWidth: 32 }}>#{task.ID || "-"}</span>
      <span style={{ flex: 1, fontSize: 13, color: C.text, lineHeight: 1.4 }}>{task["Task Name"]}</span>
      <span style={{ fontSize: 11, color, background: `${color}18`, padding: "2px 8px", borderRadius: 20, whiteSpace: "nowrap", fontWeight: 600 }}>{badge}</span>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────
export default function AltrozAnalyzer() {
  const [tab, setTab] = useState("chat");
  const [projectData, setProjectData] =
    useState(null);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "👋 Altroz DOT Project AI Analyst ready. Upload the latest schedule and ask me about risks, delays, dependencies, critical activities, or priorities."
    }
  ]);
  // const [projectData, setProjectData] =
  //   useState(null);
  const [input, setInput] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);

  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);
  useEffect(() => {

    async function loadData() {

      try {

        const response =
          await fetch(
            "http://localhost:5000/project-data"
          );

        const data =
          await response.json();

        setProjectData(data);

      } catch (err) {

        console.error(err);

      }
    }

    loadData();

  }, []);

  const QUICK_PROMPTS = [
    "Which past-due tasks will block the most upcoming work?",
    "What are my top 5 risks in the next 30 days?",
    "Which shops are most delayed and why?",
    "Give me a priority action list for this week",
    "Which procurement activities are creating cascading delays?",
  ];
  async function uploadFile() {

    if (!file) {
      alert("Select an Excel file first");
      return;
    }

    const formData = new FormData();

    formData.append("file", file);

    try {

      const response = await fetch(
        "http://localhost:5000/upload",
        {
          method: "POST",
          body: formData
        }
      );

      const data = await response.json();

      alert(
        `Upload successful. ${data.count} rows loaded.`
      );
      window.location.reload();

    } catch (err) {

      alert("Upload failed");

    }
  }
  async function sendMessage(text) {
    const msg = text || input.trim();
    if (!msg || loading) return;
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: msg }]);
    setLoading(true);

    try {
      //Point directly to your local backend server port
      const response = await fetch("http://localhost:5000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          prompt: msg,
          history: messages.slice(-10)
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Server Error");
      }
      setMessages(prev => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: "assistant", content: `⚠️ Connection Error: Ensure backend server is running.` }]);
    } finally {
      setLoading(false);
    }
  }
  function renderMarkdown(text) {
    return text
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/_(.*?)_/g, "<em>$1</em>")
      .replace(/`(.*?)`/g, `<code style="background:${C.border};padding:1px 5px;border-radius:4px;font-family:monospace;font-size:12px">$1</code>`)
      .replace(/^• (.+)/gm, `<div style="display:flex;gap:8px;margin:3px 0"><span style="color:${C.accent}">•</span><span>$1</span></div>`)
      .replace(/^- (.+)/gm, `<div style="display:flex;gap:8px;margin:3px 0"><span style="color:${C.accent}">–</span><span>$1</span></div>`)
      .replace(/\n\n/g, "<br/><br/>")
      .replace(/\n/g, "<br/>");
  }

  const pd = projectData;

  if (!pd) {
    return (
      <div
        style={{
          background: "#0f1117",
          color: "white",
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center"
        }}
      >
        Loading project data...
      </div>
    );
  }

  return (
    <div style={{ background: C.bg, minHeight: "100vh", fontFamily: "'Inter', system-ui, sans-serif", color: C.text, display: "flex", flexDirection: "column" }}>
      {/* Header */}
      <div style={{ padding: "16px 24px", borderBottom: `1px solid ${C.border}`, background: C.surface, display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: C.green }} />
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, color: C.text }}>
            Altroz DOT · AI Project Analyzer
          </div>

          <div style={{ fontSize: 11, color: C.textMuted }}>
            Sanand PV Works · Tata Motors · As of Jun 09, 2026
          </div>

          <div style={{ fontSize: 11, color: C.textMuted, marginTop: 4 }}>
            Developed by{" "}
            <a
              href="https://www.linkedin.com/in/gurudutt-singhal-188b60289"
              target="_blank"
              rel="noreferrer"
              style={{ color: "#60a5fa", textDecoration: "none" }}
            >
              Gurudutt Singhal
            </a>
            {" | "}
            Project Manager{" "}
            <a
              href="https://www.linkedin.com/in/anushkajindal06"
              target="_blank"
              rel="noreferrer"
              style={{ color: "#60a5fa", textDecoration: "none" }}
            >
              Anushka Jindal
            </a>
          </div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
          {["chat", "dashboard"].map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ padding: "5px 14px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600, background: tab === t ? C.accent : "transparent", color: tab === t ? "#fff" : C.textMuted }}>
              {t === "chat" ? "💬 AI Chat" : "📊 Dashboard"}
            </button>
          ))}
        </div>
      </div>

      {tab === "dashboard" && (
        <div style={{ padding: 24, flex: 1, overflowY: "auto" }}>
          {/* Stats row */}
          <div style={{ display: "flex", gap: 12, marginBottom: 24 }}>
            <StatCard label="Total Tasks" value={pd.total_tasks} color={C.blue} bg={C.surface} sub="Across all shops" />
            <StatCard label="Past Due" value={pd.stats.past_due} color={C.red} bg={C.redSoft} sub="No completion marked" />
            <StatCard label="In Progress" value={pd.stats.in_progress} color={C.amber} bg={C.amberSoft} sub="Currently active" />
            <StatCard label="Upcoming" value={pd.stats.upcoming} color={C.green} bg={C.greenSoft} sub="Not yet started" />
          </div>

          {/* Risk indicator */}
          <div style={{ background: C.redSoft, border: `1px solid ${C.red}40`, borderRadius: 12, padding: 16, marginBottom: 20 }}>
            <div style={{ fontWeight: 700, color: C.red, marginBottom: 6, fontSize: 14 }}>⚠️ Critical: {pd.stats.past_due} Overdue Tasks Creating Cascade Risk</div>
            <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.7 }}>
              {pd.finishing_soon.filter(t => t.duf <= 1).length} activities are due <strong style={{ color: C.text }}>today or tomorrow</strong> and their successors start immediately after.
              Procurement chains (RFQ → PO → DAP → Manufacturing) across Press, Weld, BIW, and TCF are affected.
              Use the AI Chat tab to get specific cascading impact analysis.
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 20 }}>
            {/* Past Due */}
            <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 16 }}>
              <div style={{ fontWeight: 700, color: C.red, fontSize: 13, marginBottom: 12 }}>🔴 Past Due (Top 15)</div>
              {pd.past_due_tasks.slice(0, 15).map((t, index) => (
                <TaskRow
                  key={t.ID || index}
                  task={t}
                  type="past_due"
                />
              ))}
            </div>

            {/* Finishing Soon */}
            <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 16 }}>
              <div style={{ fontWeight: 700, color: C.amber, fontSize: 13, marginBottom: 12 }}>🟡 Finishing ≤21 Days</div>
              {pd.finishing_soon.slice(0, 15).map(t => <TaskRow key={t.id} task={t} type="finishing" />)}
            </div>

            {/* Starting Soon */}
            <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 16 }}>
              <div style={{ fontWeight: 700, color: C.green, fontSize: 13, marginBottom: 12 }}>🟢 Starting ≤14 Days</div>
              {pd.starting_soon.slice(0, 15).map(t => <TaskRow key={t.id} task={t} type="starting" />)}
            </div>
          </div>

          <div style={{ marginTop: 16, padding: "12px 16px", background: C.accentSoft, borderRadius: 10, fontSize: 12, color: C.textMuted }}>
            💡 <strong style={{ color: C.text }}>Sustainable use:</strong> Upload this file monthly as your plan updates. The AI Chat tab can answer any question about cascades, priorities, or shop-specific risks — just ask in plain language.
          </div>
        </div>
      )}

      {tab === "chat" && (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* Messages */}
          <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
            {messages.map((m, i) => (
              <div key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start", flexDirection: m.role === "user" ? "row-reverse" : "row" }}>
                <div style={{ width: 32, height: 32, borderRadius: "50%", background: m.role === "user" ? C.accent : C.surface, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>
                  {m.role === "user" ? "👤" : "🤖"}
                </div>
                <div style={{ maxWidth: "75%", background: m.role === "user" ? C.accentSoft : C.surface, border: `1px solid ${m.role === "user" ? C.accent + "40" : C.border}`, borderRadius: 12, padding: "12px 16px", fontSize: 13, lineHeight: 1.7, color: C.text }}>
                  <div dangerouslySetInnerHTML={{ __html: renderMarkdown(m.content) }} />
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <div style={{ width: 32, height: 32, borderRadius: "50%", background: C.surface, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>🤖</div>
                <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px 16px" }}>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    {[0, 1, 2].map(i => (
                      <div key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: C.accent, animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick prompts */}
          <div style={{ padding: "8px 24px", display: "flex", gap: 8, flexWrap: "wrap", borderTop: `1px solid ${C.border}` }}>
            {QUICK_PROMPTS.map((q, i) => (
              <button key={i} onClick={() => sendMessage(q)} disabled={loading} style={{ fontSize: 11, padding: "5px 12px", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 20, color: C.textMuted, cursor: "pointer", whiteSpace: "nowrap" }}>
                {q}
              </button>
            ))}
          </div>
          <div
            style={{
              padding: "10px 24px",
              borderTop: `1px solid ${C.border}`,
              display: "flex",
              gap: 10,
              alignItems: "center"
            }}
          >
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) =>
                setFile(e.target.files[0])
              }
            />

            <button
              onClick={uploadFile}
              style={{
                padding: "8px 16px",
                background: C.green,
                border: "none",
                borderRadius: 8,
                color: "white",
                cursor: "pointer"
              }}
            >
              Upload Schedule
            </button>
          </div>

          {/* Input */}
          <div style={{ padding: "12px 24px 16px", display: "flex", gap: 10 }}>
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage()}
              placeholder="Ask about risks, cascades, priorities, shop status..."
              disabled={loading}
              style={{ flex: 1, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: "10px 16px", color: C.text, fontSize: 13, outline: "none", fontFamily: "inherit" }}
            />
            <button
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              style={{ padding: "10px 20px", background: loading || !input.trim() ? C.border : C.accent, color: "#fff", border: "none", borderRadius: 10, cursor: loading || !input.trim() ? "default" : "pointer", fontWeight: 600, fontSize: 13 }}>
              Send
            </button>
          </div>
        </div>
      )}

      <style>{`@keyframes pulse { 0%,100%{opacity:0.3;transform:scale(0.8)} 50%{opacity:1;transform:scale(1)} }`}</style>
    </div>
  );
}