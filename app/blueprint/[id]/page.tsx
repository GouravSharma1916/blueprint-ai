"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

type Confidence = "High" | "Medium" | "Low";
type Complexity = "Low" | "Medium" | "High";
type ChannelType = "Inbound" | "Outbound" | "Community" | "Paid" | "Partnership";
type EffortLevel = "Low" | "Medium" | "High";
type RiskCategory = "Market" | "Execution" | "Assumption";
type Severity = "Critical" | "High" | "Medium";

interface BlueprintScore { value: number; confidence: Confidence; reason: string; }

interface TopRisk {
  title: string;
  category: RiskCategory;
  severity: Severity;
  detail: string;
  whatWouldProveThisWrong: string;
}
interface HiddenAssumption { assumption: string; ifWrong: string; }
interface RiskProfile { headline: string; topRisks: TopRisk[]; hiddenAssumptions: HiddenAssumption[]; }

interface BuildEstimateItem { feature: string; soloTime: string; complexity: Complexity; note: string; }
interface BuildEstimate {
  soloTimeline: string; teamTimeline: string; confidence: Confidence; summary: string;
  breakdown: BuildEstimateItem[]; hiddenComplexity: string; fastestPath: string; recommendedStack: string[];
}
interface GtmPlaybookStep { step: number; action: string; who: string; where: string; what: string; signal: string; }
interface GtmChannel { name: string; type: ChannelType; description: string; timeToFirstResult: string; effort: EffortLevel; }
interface GtmStrategy {
  pricingModel: { recommendation: string; model: string; reasoning: string; };
  first100Playbook: GtmPlaybookStep[];
  fastestChannel: { channel: string; why: string; };
  channels: GtmChannel[];
  northStarMetric: { metric: string; target: string; why: string; };
  gtmRisks: string[];
}
interface BlueprintSection { number: number; title: string; content: string; }
interface ResearchSource {
  title: string;
  url: string;
  category: "Competitor" | "Market size" | "Reddit" | "Past failure";
}
interface Blueprint {
  score: BlueprintScore;
  riskProfile?: RiskProfile;
  buildEstimate?: BuildEstimate;
  gtmStrategy?: GtmStrategy;
  researchSources?: ResearchSource[];
  sections: BlueprintSection[];
}

const SECTION_META: Record<number, { accent?: string }> = {
  8:{accent:"risk"},11:{accent:"founder"},
};

// ── Linkify: turns any raw http(s) URL inside a string into a real clickable <a> ──
function linkify(text: string): React.ReactNode {
  if (!text) return text;
  const urlRegex = /(https?:\/\/[^\s)]+)/g;
  if (!urlRegex.test(text)) return text;
  const parts = text.split(urlRegex);
  return parts.map((part, i) => {
    if (/^https?:\/\//.test(part)) {
      let href = part;
      let trailing = "";
      const trailingMatch = href.match(/([.),\]]+)$/);
      if (trailingMatch) {
        trailing = trailingMatch[1];
        href = href.slice(0, -trailing.length);
      }
      let label = href;
      try { label = new URL(href).hostname; } catch { /* keep raw href as label */ }
      return (
        <span key={i}>
          <a href={href} target="_blank" rel="noopener noreferrer" className="inline-link">
            {label}
          </a>
          {trailing}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function renderContent(content: string, accent?: string) {
  if (accent === "founder") {
    const doNotMatch = content.match(/([\s\S]*?)(Do Not Build This If[:\s]*)([\s\S]*)/i);
    if (doNotMatch) {
      const before = doNotMatch[1].trim();
      const doNotLines = doNotMatch[3].trim().split("\n").filter(Boolean);
      return (
        <>
          {before && <p className="section-para" style={{ marginBottom: "16px" }}>{linkify(before)}</p>}
          <div className="do-not-box">
            <p className="do-not-label">Do Not Build This If...</p>
            <ul className="do-not-list">{doNotLines.map((l, i) => <li key={i}>{linkify(l.replace(/^[-•*\d.]\s*/, ""))}</li>)}</ul>
          </div>
        </>
      );
    }
    return <div className="founder-quote">{linkify(content)}</div>;
  }
  const lines = content.split("\n").filter(Boolean);
  const isList = lines.length > 1 && lines.every((l) => /^[-•*\d]/.test(l.trim()));
  if (isList) return <ul className="section-list">{lines.map((l, i) => <li key={i}>{linkify(l.replace(/^[-•*\d.]\s*/, ""))}</li>)}</ul>;
  return <>{lines.map((l, i) => <p key={i} className="section-para">{linkify(l)}</p>)}</>;
}

function RiskProfileCard({ risk }: { risk: RiskProfile }) {
  const severityColors: Record<Severity, { bg: string; text: string; border: string }> = {
    Critical: { bg: "#fee2e2", text: "#991b1b", border: "#fecaca" },
    High:     { bg: "#ffedd5", text: "#9a3412", border: "#fed7aa" },
    Medium:   { bg: "#fef9c3", text: "#854d0e", border: "#fef08a" },
  };
  const categoryLabel: Record<RiskCategory, string> = {
    Market: "Market risk",
    Execution: "Execution risk",
    Assumption: "Untested assumption",
  };
  return (
    <div className="risk-card">
      <div className="risk-card-top">
        <p className="risk-card-eyebrow">The real risk assessment</p>
        <h2 className="risk-card-headline">{linkify(risk.headline)}</h2>
      </div>
      <div className="risk-list">
        {risk.topRisks.map((r, i) => {
          const sc = severityColors[r.severity] ?? severityColors.Medium;
          return (
            <div key={i} className="risk-row">
              <div className="risk-row-top">
                <div className="risk-row-heading">
                  <span className="risk-category-tag">{categoryLabel[r.category] ?? r.category}</span>
                  <h3 className="risk-row-title">{r.title}</h3>
                </div>
                <span className="severity-badge" style={{ background: sc.bg, color: sc.text, borderColor: sc.border }}>
                  {r.severity}
                </span>
              </div>
              <p className="risk-row-detail">{linkify(r.detail)}</p>
              <div className="risk-row-test">
                <span className="risk-row-test-label">Test this in days</span>
                <span className="risk-row-test-text">{linkify(r.whatWouldProveThisWrong)}</span>
              </div>
            </div>
          );
        })}
      </div>
      {risk.hiddenAssumptions?.length > 0 && (
        <div className="assumptions-block">
          <p className="assumptions-title">Hidden assumptions this idea depends on</p>
          <div className="assumptions-list">
            {risk.hiddenAssumptions.map((a, i) => (
              <div key={i} className="assumption-row">
                <div className="assumption-marker" />
                <div className="assumption-body">
                  <p className="assumption-text">{linkify(a.assumption)}</p>
                  <p className="assumption-if-wrong"><span>If wrong:</span> {linkify(a.ifWrong)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ScoreCard({ score }: { score: BlueprintScore }) {
  const colors: Record<Confidence, { bg: string; text: string; dot: string }> = {
    High: { bg: "#dcfce7", text: "#166534", dot: "#16a34a" },
    Medium: { bg: "#fef9c3", text: "#854d0e", dot: "#ca8a04" },
    Low: { bg: "#fee2e2", text: "#991b1b", dot: "#dc2626" },
  };
  const c = colors[score.confidence] ?? colors.Medium;
  return (
    <div className="score-card score-card--secondary">
      <div className="score-left">
        <p className="score-label">Blueprint Score</p>
        <div className="score-number-row">
          <span className="score-number">{score.value}</span>
          <span className="score-denom">/10</span>
        </div>
        <p className="score-caveat">A compressed signal, not a verdict — read the reasoning</p>
      </div>
      <div className="score-right">
        <div className="confidence-badge" style={{ background: c.bg, color: c.text }}>
          <span className="confidence-dot" style={{ background: c.dot }} />
          {score.confidence} Confidence
        </div>
        <p className="score-reason">{linkify(score.reason)}</p>
      </div>
    </div>
  );
}

function BuildEstimateCard({ estimate }: { estimate: BuildEstimate }) {
  const complexityColors: Record<Complexity, { bg: string; text: string }> = {
    Low: { bg: "#dcfce7", text: "#166534" },
    Medium: { bg: "#fef9c3", text: "#854d0e" },
    High: { bg: "#fee2e2", text: "#991b1b" },
  };
  return (
    <div className="build-card">
      <div className="build-header">
        <p className="build-label">Build Time Estimate</p>
        <div className="build-timelines">
          <div className="build-timeline-item">
            <span className="build-timeline-value">{estimate.soloTimeline}</span>
            <span className="build-timeline-label">Solo developer</span>
          </div>
          <div className="build-timeline-divider" />
          <div className="build-timeline-item">
            <span className="build-timeline-value">{estimate.teamTimeline}</span>
            <span className="build-timeline-label">2 developers</span>
          </div>
        </div>
      </div>
      <p className="build-summary">{linkify(estimate.summary)}</p>
      <div className="build-breakdown">
        {estimate.breakdown.map((item, i) => {
          const c = complexityColors[item.complexity] ?? complexityColors.Medium;
          return (
            <div key={i} className="build-row">
              <div className="build-row-top">
                <span className="build-row-feature">{item.feature}</span>
                <div className="build-row-right">
                  <span className="complexity-pill" style={{ background: c.bg, color: c.text }}>{item.complexity}</span>
                  <span className="build-row-time">{item.soloTime}</span>
                </div>
              </div>
              <p className="build-row-note">{linkify(item.note)}</p>
            </div>
          );
        })}
      </div>
      {estimate.hiddenComplexity && <div className="build-warning"><p className="build-warning-label">Hidden complexity</p><p className="build-warning-text">{linkify(estimate.hiddenComplexity)}</p></div>}
      {estimate.fastestPath && <div className="build-fastpath"><p className="build-fastpath-label">Fastest path to signal</p><p className="build-fastpath-text">{linkify(estimate.fastestPath)}</p></div>}
      {estimate.recommendedStack?.length > 0 && (
        <div className="build-stack">
          <p className="build-stack-label">Recommended stack</p>
          <div className="build-stack-pills">{estimate.recommendedStack.map((t, i) => <span key={i} className="stack-pill">{t}</span>)}</div>
        </div>
      )}
    </div>
  );
}

function GtmCard({ gtm }: { gtm: GtmStrategy }) {
  const effortColors: Record<EffortLevel, { bg: string; text: string }> = {
    Low: { bg: "#dcfce7", text: "#166534" },
    Medium: { bg: "#fef9c3", text: "#854d0e" },
    High: { bg: "#fee2e2", text: "#991b1b" },
  };
  const channelTypeColors: Record<ChannelType, { bg: string; text: string }> = {
    Inbound: { bg: "#eff6ff", text: "#1d4ed8" },
    Outbound: { bg: "#faf5ff", text: "#7e22ce" },
    Community: { bg: "#fff7ed", text: "#c2410c" },
    Paid: { bg: "#fef9c3", text: "#854d0e" },
    Partnership: { bg: "#f0fdf4", text: "#166534" },
  };
  return (
    <div className="gtm-card">
      <p className="gtm-card-label">Go-To-Market Strategy</p>
      <div className="gtm-section">
        <p className="gtm-section-title">Pricing</p>
        <div className="gtm-pricing-box">
          <div className="gtm-pricing-top">
            <span className="gtm-pricing-value">{gtm.pricingModel.recommendation}</span>
            <span className="gtm-pricing-model">{gtm.pricingModel.model}</span>
          </div>
          <p className="gtm-pricing-reason">{linkify(gtm.pricingModel.reasoning)}</p>
        </div>
      </div>
      <div className="gtm-section">
        <p className="gtm-section-title">Fastest path to first paying customer</p>
        <div className="gtm-fastest-box">
          <p className="gtm-fastest-channel">{gtm.fastestChannel.channel}</p>
          <p className="gtm-fastest-why">{linkify(gtm.fastestChannel.why)}</p>
        </div>
      </div>
      <div className="gtm-section">
        <p className="gtm-section-title">First 100 users — step by step</p>
        <div className="gtm-playbook">
          {gtm.first100Playbook.map((step) => (
            <div key={step.step} className="gtm-step">
              <div className="gtm-step-header">
                <span className="gtm-step-num">Step {step.step}</span>
                <span className="gtm-step-action">{linkify(step.action)}</span>
              </div>
              <div className="gtm-step-grid">
                <div className="gtm-step-item"><span className="gtm-step-item-label">Who</span><span className="gtm-step-item-value">{linkify(step.who)}</span></div>
                <div className="gtm-step-item"><span className="gtm-step-item-label">Where</span><span className="gtm-step-item-value">{linkify(step.where)}</span></div>
                <div className="gtm-step-item"><span className="gtm-step-item-label">What to say</span><span className="gtm-step-item-value">{linkify(step.what)}</span></div>
                <div className="gtm-step-item"><span className="gtm-step-item-label">Signal</span><span className="gtm-step-item-value gtm-step-signal">{linkify(step.signal)}</span></div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="gtm-section">
        <p className="gtm-section-title">Channels</p>
        <div className="gtm-channels">
          {gtm.channels.map((ch, i) => {
            const tc = channelTypeColors[ch.type] ?? channelTypeColors.Inbound;
            const ec = effortColors[ch.effort] ?? effortColors.Medium;
            return (
              <div key={i} className="gtm-channel-row">
                <div className="gtm-channel-top">
                  <span className="gtm-channel-name">{ch.name}</span>
                  <div className="gtm-channel-badges">
                    <span className="gtm-badge" style={{ background: tc.bg, color: tc.text }}>{ch.type}</span>
                    <span className="gtm-badge" style={{ background: ec.bg, color: ec.text }}>{ch.effort} effort</span>
                    <span className="gtm-channel-time">{ch.timeToFirstResult}</span>
                  </div>
                </div>
                <p className="gtm-channel-desc">{linkify(ch.description)}</p>
              </div>
            );
          })}
        </div>
      </div>
      <div className="gtm-section">
        <p className="gtm-section-title">North star metric</p>
        <div className="gtm-metric-box">
          <div className="gtm-metric-top">
            <span className="gtm-metric-name">{gtm.northStarMetric.metric}</span>
            <span className="gtm-metric-target">{gtm.northStarMetric.target}</span>
          </div>
          <p className="gtm-metric-why">{linkify(gtm.northStarMetric.why)}</p>
        </div>
      </div>
      {gtm.gtmRisks?.length > 0 && (
        <div className="gtm-section">
          <p className="gtm-section-title">GTM risks</p>
          <ul className="gtm-risks">{gtm.gtmRisks.map((r, i) => <li key={i}>{linkify(r)}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

function ResearchSourcesCard({ sources }: { sources: ResearchSource[] }) {
  const byCategory: Record<string, ResearchSource[]> = {
    "Competitor": sources.filter(s => s.category === "Competitor"),
    "Market size": sources.filter(s => s.category === "Market size"),
    "Reddit": sources.filter(s => s.category === "Reddit"),
    "Past failure": sources.filter(s => s.category === "Past failure"),
  };
  const meta: Record<string, string> = {
    "Competitor": "Competitors found",
    "Market size": "Market size data",
    "Reddit": "Reddit threads",
    "Past failure": "Past failures",
  };
  if (!sources.length) return null;
  return (
    <div className="research-card">
      <p className="research-label">Research Sources</p>
      <p className="research-sub">Competitor analysis and market data grounded in live web research — not training knowledge.</p>
      {Object.entries(byCategory).map(([cat, items]) => {
        if (!items.length) return null;
        return (
          <div key={cat} className="research-section">
            <p className="research-section-title">{meta[cat]}</p>
            {items.map((s, i) => (
              <a key={i} href={s.url} target="_blank" rel="noopener noreferrer" className="research-source-row">
                <span className="research-source-title">{s.title}</span>
                <span className="research-source-url">{(() => { try { return new URL(s.url).hostname; } catch { return s.url; } })()}</span>
              </a>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function SectionCard({ section, delay }: { section: BlueprintSection; delay: number }) {
  const meta = SECTION_META[section.number] ?? {};
  return (
    <div className={`section-card ${meta.accent === "founder" ? "section-card--founder" : ""} ${meta.accent === "risk" ? "section-card--risk" : ""}`} style={{ animationDelay: `${delay}ms` }}>
      <div className="section-header">
        <div className="section-header-left">
          <p className="section-label">Section {section.number}</p>
          <h2 className="section-title">{section.title}</h2>
        </div>
        <div className="section-badge">{section.number}</div>
      </div>
      <div className="section-body">{renderContent(section.content, meta.accent)}</div>
    </div>
  );
}

async function generatePDF(blueprint: Blueprint) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = 210, margin = 20, contentWidth = pageWidth - margin * 2;
  let y = 0;
  function checkPageBreak(needed: number) { if (y + needed > 272) { doc.addPage(); y = 20; } }
  function addText(text: string, fontSize: number, color: [number,number,number], bold = false, xOffset = 0) {
    doc.setFontSize(fontSize); doc.setTextColor(...color); doc.setFont("helvetica", bold ? "bold" : "normal");
    const lines = doc.splitTextToSize(text, contentWidth - xOffset);
    const lineH = fontSize * 0.45;
    checkPageBreak(lines.length * lineH + 2);
    doc.text(lines, margin + xOffset, y); y += lines.length * lineH + 2;
  }
  doc.setFillColor(17,17,17); doc.rect(0,0,210,30,"F");
  doc.setFontSize(20); doc.setTextColor(255,255,255); doc.setFont("helvetica","bold"); doc.text("Blueprint AI", margin, 17);
  doc.setFontSize(9); doc.setFont("helvetica","normal"); doc.setTextColor(180,180,180);
  doc.text("AI-generated startup blueprint  ·  blueprintai.com", margin, 24);
  y = 40;

  if (blueprint.riskProfile) {
    const rp = blueprint.riskProfile;
    doc.setFillColor(255,248,248); doc.roundedRect(margin,y,contentWidth,20,3,3,"F");
    doc.setFillColor(220,38,38); doc.roundedRect(margin,y,3,20,1,1,"F");
    doc.setFontSize(8); doc.setTextColor(153,27,27); doc.setFont("helvetica","bold");
    doc.text("THE REAL RISK", margin+8, y+8);
    doc.setFontSize(9.5); doc.setTextColor(60,60,60); doc.setFont("helvetica","normal");
    const hl = doc.splitTextToSize(rp.headline, contentWidth-16); doc.text(hl, margin+8, y+15);
    y += 26;
  }

  const scoreRGB: [number,number,number] = blueprint.score.confidence === "High" ? [22,101,52] : blueprint.score.confidence === "Low" ? [153,27,27] : [133,77,14];
  const scoreBgRGB: [number,number,number] = blueprint.score.confidence === "High" ? [240,253,244] : blueprint.score.confidence === "Low" ? [254,242,242] : [254,252,232];
  doc.setFillColor(...scoreBgRGB); doc.roundedRect(margin,y,contentWidth,34,3,3,"F");
  doc.setFillColor(...scoreRGB); doc.roundedRect(margin,y,3,34,1,1,"F");
  doc.setFontSize(30); doc.setTextColor(17,17,17); doc.setFont("helvetica","bold"); doc.text(`${blueprint.score.value}`, margin+8, y+20);
  doc.setFontSize(14); doc.setTextColor(150,150,150); doc.text("/10", margin+22, y+20);
  doc.setFontSize(10); doc.setTextColor(...scoreRGB); doc.setFont("helvetica","bold"); doc.text(`${blueprint.score.confidence} Confidence`, margin+42, y+10);
  doc.setFontSize(8.5); doc.setTextColor(80,80,80); doc.setFont("helvetica","normal");
  const reasonLines = doc.splitTextToSize(blueprint.score.reason, contentWidth-44); doc.text(reasonLines, margin+42, y+17);
  y += 42;

  if (blueprint.buildEstimate) {
    const be = blueprint.buildEstimate;
    checkPageBreak(20);
    doc.setFontSize(11); doc.setTextColor(17,17,17); doc.setFont("helvetica","bold"); doc.text("Build Time Estimate", margin, y); y += 6;
    doc.setFontSize(9); doc.setTextColor(80,80,80); doc.setFont("helvetica","normal");
    doc.text(`Solo: ${be.soloTimeline}  |  2 devs: ${be.teamTimeline}`, margin, y); y += 6;
    addText(be.summary, 9, [85,85,85]);
    for (const item of be.breakdown) {
      checkPageBreak(14);
      doc.setFontSize(9); doc.setTextColor(34,34,34); doc.setFont("helvetica","bold");
      doc.text(`${item.feature} — ${item.soloTime} (${item.complexity})`, margin, y); y += 4.5;
      doc.setFont("helvetica","normal"); doc.setTextColor(120,120,120);
      const nl = doc.splitTextToSize(item.note, contentWidth); doc.text(nl, margin, y); y += nl.length * 4 + 3;
    }
    if (be.hiddenComplexity) { checkPageBreak(12); doc.setFontSize(9); doc.setTextColor(220,38,38); doc.setFont("helvetica","bold"); doc.text("Hidden complexity:", margin, y); y += 4.5; addText(be.hiddenComplexity, 9, [85,85,85]); }
    if (be.fastestPath) { checkPageBreak(12); doc.setFontSize(9); doc.setTextColor(22,163,74); doc.setFont("helvetica","bold"); doc.text("Fastest path:", margin, y); y += 4.5; addText(be.fastestPath, 9, [85,85,85]); }
    if (be.recommendedStack?.length) { checkPageBreak(10); doc.setFontSize(9); doc.setTextColor(120,120,120); doc.setFont("helvetica","normal"); doc.text(`Stack: ${be.recommendedStack.join(", ")}`, margin, y); y += 6; }
    y += 6; doc.setDrawColor(230,230,228); doc.line(margin,y,margin+contentWidth,y); y += 8;
  }

  if (blueprint.gtmStrategy) {
    const gtm = blueprint.gtmStrategy;
    checkPageBreak(20);
    doc.setFontSize(11); doc.setTextColor(17,17,17); doc.setFont("helvetica","bold"); doc.text("Go-To-Market Strategy", margin, y); y += 8;
    doc.setFontSize(9); doc.setTextColor(17,17,17); doc.setFont("helvetica","bold");
    doc.text(`Pricing: ${gtm.pricingModel.recommendation} — ${gtm.pricingModel.model}`, margin, y); y += 5;
    addText(gtm.pricingModel.reasoning, 9, [85,85,85]); y += 2;
    doc.setFontSize(9); doc.setTextColor(17,17,17); doc.setFont("helvetica","bold");
    doc.text(`Fastest channel: ${gtm.fastestChannel.channel}`, margin, y); y += 5;
    addText(gtm.fastestChannel.why, 9, [85,85,85]); y += 2;
    doc.setFontSize(9); doc.setTextColor(17,17,17); doc.setFont("helvetica","bold"); doc.text("First 100 Users Playbook", margin, y); y += 5;
    for (const step of gtm.first100Playbook) {
      checkPageBreak(20);
      doc.setFontSize(8.5); doc.setTextColor(34,34,34); doc.setFont("helvetica","bold");
      doc.text(`Step ${step.step}: ${step.action}`, margin, y); y += 4.5;
      doc.setFont("helvetica","normal"); doc.setTextColor(100,100,100);
      const l1 = doc.splitTextToSize(`Who: ${step.who} | Where: ${step.where}`, contentWidth-4); doc.text(l1, margin+4, y); y += l1.length*3.8+1;
      const l2 = doc.splitTextToSize(`What: ${step.what}`, contentWidth-4); doc.text(l2, margin+4, y); y += l2.length*3.8+1;
      const l3 = doc.splitTextToSize(`Signal: ${step.signal}`, contentWidth-4); doc.text(l3, margin+4, y); y += l3.length*3.8+3;
    }
    y += 2;
    doc.setFontSize(9); doc.setTextColor(17,17,17); doc.setFont("helvetica","bold"); doc.text("Channels", margin, y); y += 5;
    for (const ch of gtm.channels) {
      checkPageBreak(14);
      doc.setFontSize(8.5); doc.setTextColor(34,34,34); doc.setFont("helvetica","bold");
      doc.text(`${ch.name} (${ch.type} · ${ch.effort} effort · ${ch.timeToFirstResult})`, margin, y); y += 4.5;
      doc.setFont("helvetica","normal"); doc.setTextColor(100,100,100);
      const cl = doc.splitTextToSize(ch.description, contentWidth-4); doc.text(cl, margin+4, y); y += cl.length*3.8+3;
    }
    y += 2;
    doc.setFontSize(9); doc.setTextColor(17,17,17); doc.setFont("helvetica","bold");
    doc.text(`North Star: ${gtm.northStarMetric.metric} — ${gtm.northStarMetric.target}`, margin, y); y += 5;
    addText(gtm.northStarMetric.why, 9, [85,85,85]); y += 2;
    if (gtm.gtmRisks?.length) {
      doc.setFontSize(9); doc.setTextColor(17,17,17); doc.setFont("helvetica","bold"); doc.text("GTM Risks", margin, y); y += 5;
      for (const risk of gtm.gtmRisks) {
        checkPageBreak(8); doc.setFontSize(8.5); doc.setTextColor(68,68,68); doc.setFont("helvetica","normal");
        doc.text("•", margin+2, y);
        const rl = doc.splitTextToSize(risk, contentWidth-8); doc.text(rl, margin+7, y); y += rl.length*4+2;
      }
    }
    y += 6; doc.setDrawColor(230,230,228); doc.line(margin,y,margin+contentWidth,y); y += 8;
  }

  for (const section of blueprint.sections) {
    checkPageBreak(24);
    doc.setFillColor(17,17,17); doc.roundedRect(margin,y,18,7,2,2,"F");
    doc.setFontSize(7); doc.setTextColor(255,255,255); doc.setFont("helvetica","bold"); doc.text(`  ${section.number}`, margin+1, y+5);
    doc.setFontSize(12); doc.setTextColor(17,17,17); doc.setFont("helvetica","bold");
    const tl = doc.splitTextToSize(section.title, contentWidth-24); doc.text(tl, margin+22, y+5.5); y += 12;
    doc.setDrawColor(230,230,228); doc.line(margin,y,margin+contentWidth,y); y += 5;
    const cl = section.content.split("\n").filter(Boolean);
    const isList = cl.length > 1 && cl.every(l => /^[-•*\d]/.test(l.trim()));
    if (isList) {
      for (const line of cl) {
        checkPageBreak(8); doc.setFontSize(8.5); doc.setTextColor(68,68,68); doc.setFont("helvetica","normal");
        doc.text("•", margin+2, y);
        const w = doc.splitTextToSize(line.replace(/^[-•*\d.]\s*/,""), contentWidth-8); doc.text(w, margin+7, y); y += w.length*4.2+1.5;
      }
    } else { addText(section.content, 9, [68,68,68]); }
    y += 8;
  }
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i); doc.setFillColor(245,245,243); doc.rect(0,284,210,13,"F");
    doc.setFontSize(7.5); doc.setTextColor(160,160,160); doc.setFont("helvetica","normal");
    doc.text("Generated by Blueprint AI · Not financial or legal advice", margin, 291);
    doc.text(`Page ${i} of ${total}`, pageWidth-margin, 291, { align: "right" });
  }
  doc.save("blueprint.pdf");
}

// ─── BUILD PROGRESS MODAL (same behavior as the fresh /blueprint page) ─────
type BuildProgressStep = "checking" | "generating" | "done" | "error";
interface MvpFileEntry { path: string; }

function BuildProgressModal({
  blueprintId, onClose, onBuildStatusChange,
}: {
  blueprintId: string;
  onClose: () => void;
  onBuildStatusChange?: (built: boolean) => void;
}) {
  const [step, setStep] = useState<BuildProgressStep>("checking");
  const [error, setError] = useState("");
  const [files, setFiles] = useState<MvpFileEntry[]>([]);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    checkThenGenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchManifest(): Promise<MvpFileEntry[]> {
    try {
      const res = await fetch(`/api/generate-mvp?blueprint_id=${blueprintId}`);
      if (!res.ok) return [];
      const data = await res.json();
      return data.generated ? (data.files ?? []) : [];
    } catch {
      return [];
    }
  }

  async function checkThenGenerate() {
    setStep("checking");
    const existing = await fetchManifest();
    if (existing.length > 0) {
      setFiles(existing);
      setStep("done");
      onBuildStatusChange?.(true);
      return;
    }
    await generate();
  }

  async function generate() {
    setStep("generating");
    setError("");
    try {
      const res = await fetch("/api/generate-mvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blueprint_id: blueprintId }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({})) as Partial<{
          error: string;
          detail: string;
        }>;
        throw new Error(d.error || d.detail || `Generation failed (${res.status})`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mvp.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      const manifest = await fetchManifest();
      setFiles(manifest);
      setStep("done");
      onBuildStatusChange?.(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Generation failed");
      setStep("error");
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box build-modal-box" onClick={(e) => e.stopPropagation()}>
        <button className="build-modal-close" onClick={onClose} aria-label="Close">×</button>

        {step === "checking" && (
          <div className="build-modal-confirm">
            <p className="build-modal-eyebrow">Checking</p>
            <h2 className="build-modal-title">Looking for an existing build…</h2>
            <div className="build-modal-spinner" />
          </div>
        )}

        {step === "generating" && (
          <div className="build-modal-confirm">
            <p className="build-modal-eyebrow">Free during early access</p>
            <h2 className="build-modal-title">Generating your MVP…</h2>
            <p className="build-modal-sub">This takes about 30–60 seconds — writing code files, README, and setup guide straight from your blueprint&apos;s MVP scope.</p>
            <div className="build-modal-spinner" />
          </div>
        )}

        {step === "done" && (
          <div className="build-modal-confirm">
            <h2 className="build-modal-title">Your MVP is ready</h2>
            <p className="build-modal-sub">mvp.zip should be downloading now. This build is saved to your account — come back to this blueprint anytime to re-download the same files without regenerating.</p>
            {files.length > 0 && (
              <div className="build-modal-filelist">
                <p className="build-modal-filelist-label">What&apos;s inside ({files.length} files)</p>
                <ul>
                  {files.map((f, i) => <li key={i}>{f.path}</li>)}
                </ul>
              </div>
            )}
            <p className="build-modal-caveat">No build or test check has been run on this code — review it before relying on it.</p>
            <button className="build-btn-yes" style={{ width: "100%" }} onClick={generate}>Download again</button>
            <button className="build-modal-link-btn" onClick={onClose}>Back to blueprint</button>
          </div>
        )}

        {step === "error" && (
          <div className="build-modal-confirm">
            <h2 className="build-modal-title">Something went wrong</h2>
            <p className="build-modal-sub">{error}</p>
            <button className="build-btn-yes" style={{ width: "100%" }} onClick={generate}>Try again</button>
            <button className="build-modal-link-btn" onClick={onClose}>Close</button>
          </div>
        )}
      </div>
    </div>
  );
}
// ─────────────────────────────────────────────────────────────────────────────

export default function SavedBlueprintPage() {
  const params = useParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const [blueprint, setBlueprint]   = useState<Blueprint | null>(null);
  const [loading, setLoading]       = useState(true);
  const [notFound, setNotFound]     = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [showBuildModal, setShowBuildModal] = useState(false);
  const [mvpAlreadyBuilt, setMvpAlreadyBuilt] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/get-blueprints?id=${id}`);
        const data = await res.json();
        if (!data.blueprint) { setNotFound(true); return; }
        setBlueprint(data.blueprint.blueprint);
      } catch { setNotFound(true); }
      finally { setLoading(false); }
    }
    if (id) load();
  }, [id]);

  // Check whether an MVP was already generated for this blueprint, so the CTA
  // reflects reality instead of always offering to "build" something that's
  // already sitting in the account.
  useEffect(() => {
    if (!id) return;
    fetch(`/api/generate-mvp?blueprint_id=${id}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (d?.generated) setMvpAlreadyBuilt(true); })
      .catch(() => {});
  }, [id]);

  function handleCopy() {
    if (!blueprint) return;
    let text = "";
    if (blueprint.buildEstimate) {
      const be = blueprint.buildEstimate;
      text += `BUILD TIME ESTIMATE\nSolo: ${be.soloTimeline} | 2 devs: ${be.teamTimeline}\n${be.summary}\n`;
      text += be.breakdown.map(b => `- ${b.feature}: ${b.soloTime} (${b.complexity}) — ${b.note}`).join("\n");
      text += `\nHidden complexity: ${be.hiddenComplexity}\nFastest path: ${be.fastestPath}\nStack: ${be.recommendedStack.join(", ")}\n\n`;
    }
    if (blueprint.gtmStrategy) {
      const gtm = blueprint.gtmStrategy;
      text += `GO-TO-MARKET STRATEGY\nPricing: ${gtm.pricingModel.recommendation} — ${gtm.pricingModel.model}\n${gtm.pricingModel.reasoning}\n`;
      text += `Fastest channel: ${gtm.fastestChannel.channel}\n${gtm.fastestChannel.why}\n\nFirst 100 Users:\n`;
      gtm.first100Playbook.forEach(s => { text += `Step ${s.step}: ${s.action}\n  Who: ${s.who}\n  Where: ${s.where}\n  What: ${s.what}\n  Signal: ${s.signal}\n`; });
      text += `\nNorth Star: ${gtm.northStarMetric.metric} — ${gtm.northStarMetric.target}\n${gtm.northStarMetric.why}\n\n`;
    }
    text += blueprint.sections.map((s) => `${s.number}. ${s.title}\n${s.content}`).join("\n\n");
    navigator.clipboard.writeText(text).catch(() => {});
  }

  async function handleDownloadPDF() {
    if (!blueprint || pdfLoading) return;
    setPdfLoading(true);
    try { await generatePDF(blueprint); } finally { setPdfLoading(false); }
  }

  if (loading) return (
    <main style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"#f8f8f7", fontFamily:"DM Sans,sans-serif" }}>
      <div style={{ textAlign:"center" }}>
        <div style={{ width:28, height:28, border:"2px solid #e0e0dd", borderTopColor:"#111", borderRadius:"50%", animation:"spin 0.7s linear infinite", margin:"0 auto 16px" }} />
        <p style={{ color:"#888", fontSize:14 }}>Loading blueprint...</p>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </main>
  );

  if (notFound || !blueprint) return (
    <main style={{ minHeight:"100vh", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", background:"#f8f8f7", fontFamily:"DM Sans,sans-serif", gap:16 }}>
      <p style={{ color:"#888", fontSize:15 }}>Blueprint not found.</p>
      <Link href="/dashboard" style={{ fontSize:13, color:"#111", textDecoration:"none", border:"1px solid #e0e0dd", borderRadius:99, padding:"8px 20px" }}>← Back to dashboard</Link>
    </main>
  );

  return (
    <main className="bp-root">
      <nav className="bp-nav">
        <div className="bp-nav-inner">
          <Link href="/" className="bp-nav-logo">Blueprint AI</Link>
          <div className="bp-nav-right">
            <Link href="/dashboard" className="bp-nav-link">← Dashboard</Link>
            <Link href="/interview" className="bp-nav-btn">+ New blueprint</Link>
          </div>
        </div>
      </nav>

      <div className="bp-hero">
        <div className="bp-hero-inner">
          <div className="status-badge"><span className="status-dot" />Saved blueprint</div>
          <h1 className="bp-hero-title">Your product blueprint</h1>
          <p className="bp-hero-sub">Risks & hidden assumptions · Score · Build estimate · GTM strategy</p>
          <div className="bp-hero-actions">
            <button className="action-btn" onClick={handleCopy}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
              Copy blueprint
            </button>
            <button className="action-btn" onClick={handleDownloadPDF} disabled={pdfLoading}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              {pdfLoading ? "Generating..." : "Download PDF"}
            </button>
            <Link href="/dashboard" className="action-btn">← Back to dashboard</Link>
            <Link href="/interview" className="action-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              New blueprint
            </Link>
          </div>
        </div>
      </div>

      <div className="bp-meta-bar">
        <span className="meta-pill">{blueprint.sections.length} sections</span>
        <div className="meta-divider" />
        <span className="meta-text">Risks · Assumptions · Score · Build Estimate · GTM · ICP · MVP · 30-Day Plan</span>
      </div>

      <div className="bp-score-wrap">
        {blueprint.riskProfile && <RiskProfileCard risk={blueprint.riskProfile} />}
        <ScoreCard score={blueprint.score} />
        {blueprint.buildEstimate && <BuildEstimateCard estimate={blueprint.buildEstimate} />}
        {blueprint.gtmStrategy && <GtmCard gtm={blueprint.gtmStrategy} />}
        {blueprint.researchSources && blueprint.researchSources.length > 0 && (
          <ResearchSourcesCard sources={blueprint.researchSources} />
        )}
      </div>

      <div className="bp-sections">
        {blueprint.sections.map((section, i) => (
          <SectionCard key={section.number} section={section} delay={i * 60} />
        ))}
      </div>

      <div className="build-this-section">
        <div className="build-this-inner">
          <div className="build-this-text">
            <p className="build-this-eyebrow">{mvpAlreadyBuilt ? "Already built" : "Free during early access"}</p>
            <h2 className="build-this-title">{mvpAlreadyBuilt ? "Your MVP is ready" : "Want this built for you?"}</h2>
            <p className="build-this-sub">
              {mvpAlreadyBuilt
                ? "You already generated this MVP. Open it to see the file list and re-download the same build — no new generation, no LLM cost."
                : "We can turn this blueprint into a working MVP — code, README, and setup guide — so you can launch without writing a line. No payment required right now."}
            </p>
          </div>
          <button className="build-this-btn" onClick={() => setShowBuildModal(true)}>
            {mvpAlreadyBuilt ? "View / download again" : "Build this for me"}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          </button>
        </div>
      </div>

      <div className="bp-footer">
        <p>Generated by Blueprint AI · Not financial or legal advice</p>
        <Link href="/interview">Start a new blueprint →</Link>
      </div>

      {showBuildModal && id && (
        <BuildProgressModal
          blueprintId={id}
          onClose={() => setShowBuildModal(false)}
          onBuildStatusChange={setMvpAlreadyBuilt}
        />
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&display=swap');
        * { box-sizing: border-box; }
        .bp-root { min-height:100vh; background:#f8f8f7; font-family:'DM Sans',sans-serif; color:#111; }
        .bp-nav { background:#fff; border-bottom:1px solid #e8e8e5; padding:0 24px; height:60px; display:flex; align-items:center; }
        .bp-nav-inner { max-width:720px; width:100%; margin:0 auto; display:flex; align-items:center; justify-content:space-between; }
        .bp-nav-logo { font-size:16px; font-weight:600; color:#111; text-decoration:none; }
        .bp-nav-right { display:flex; align-items:center; gap:12px; }
        .bp-nav-link { font-size:13px; color:#666; text-decoration:none; transition:color 0.15s; }
        .bp-nav-link:hover { color:#111; }
        .bp-nav-btn { font-size:13px; font-weight:500; color:#fff; background:#111; border-radius:99px; padding:7px 16px; text-decoration:none; transition:background 0.15s; }
        .bp-nav-btn:hover { background:#333; }
        .bp-hero { background:#fff; border-bottom:1px solid #e8e8e5; padding:48px 24px 36px; }
        .bp-hero-inner { max-width:720px; margin:0 auto; }
        .status-badge { display:inline-flex; align-items:center; gap:7px; font-size:12px; font-weight:500; color:#166534; background:#dcfce7; border-radius:99px; padding:5px 14px; margin-bottom:20px; }
        .status-dot { width:6px; height:6px; border-radius:50%; background:#16a34a; }
        .bp-hero-title { font-family:'Instrument Serif',serif; font-size:clamp(32px,5vw,48px); font-weight:400; line-height:1.12; letter-spacing:-0.5px; color:#111; margin-bottom:16px; }
        .bp-hero-sub { font-size:16px; color:#666; line-height:1.75; max-width:560px; margin-bottom:28px; }
        .bp-hero-actions { display:flex; flex-wrap:wrap; gap:10px; }
        .action-btn { display:inline-flex; align-items:center; gap:7px; font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; color:#444; background:#fff; border:1px solid #e0e0dd; border-radius:99px; padding:8px 16px; cursor:pointer; text-decoration:none; transition:background 0.15s,border-color 0.15s; }
        .action-btn:hover { background:#f4f4f2; border-color:#ccc; }
        .action-btn:disabled { opacity:0.6; cursor:not-allowed; }
        .bp-meta-bar { display:flex; align-items:center; gap:12px; max-width:720px; margin:24px auto 0; padding:0 24px; }
        .meta-pill { font-size:12px; font-weight:500; color:#555; background:#efefed; border-radius:99px; padding:4px 12px; }
        .meta-divider { width:1px; height:14px; background:#ddd; }
        .meta-text { font-size:12px; color:#aaa; }
        .bp-score-wrap { max-width:720px; margin:16px auto 0; padding:0 24px; display:flex; flex-direction:column; gap:12px; }

        .risk-card { background:#18120f; border:1px solid #2c2420; border-radius:18px; padding:28px 28px 24px; color:#f5f0ec; }
        .risk-card-top { margin-bottom:20px; }
        .risk-card-eyebrow { font-size:11px; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:#f87171; margin-bottom:10px; }
        .risk-card-headline { font-family:'Instrument Serif',serif; font-size:24px; font-weight:400; line-height:1.35; color:#fff; }
        .risk-list { display:flex; flex-direction:column; gap:12px; margin-bottom:20px; }
        .risk-row { background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:14px; padding:16px 18px; }
        .risk-row-top { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:8px; }
        .risk-row-heading { display:flex; flex-direction:column; gap:4px; }
        .risk-category-tag { font-size:10.5px; font-weight:600; letter-spacing:0.05em; text-transform:uppercase; color:#c7bfb8; }
        .risk-row-title { font-size:15.5px; font-weight:600; color:#fff; }
        .severity-badge { font-size:10.5px; font-weight:700; border-radius:99px; padding:3px 10px; border:1px solid; flex-shrink:0; white-space:nowrap; }
        .risk-row-detail { font-size:13.5px; color:#d8d0c9; line-height:1.65; margin-bottom:12px; }
        .risk-row-test { display:flex; flex-direction:column; gap:2px; background:rgba(255,255,255,0.05); border-radius:8px; padding:10px 12px; }
        .risk-row-test-label { font-size:10px; font-weight:700; letter-spacing:0.05em; text-transform:uppercase; color:#86efac; }
        .risk-row-test-text { font-size:12.5px; color:#e5e0da; line-height:1.5; }
        .assumptions-block { padding-top:18px; border-top:1px solid rgba(255,255,255,0.1); }
        .assumptions-title { font-size:12px; font-weight:600; letter-spacing:0.03em; color:#c7bfb8; margin-bottom:12px; }
        .assumptions-list { display:flex; flex-direction:column; gap:10px; }
        .assumption-row { display:flex; gap:10px; align-items:flex-start; }
        .assumption-marker { width:6px; height:6px; border-radius:50%; background:#f59e0b; margin-top:6px; flex-shrink:0; }
        .assumption-body { flex:1; }
        .assumption-text { font-size:13.5px; color:#f0e9e2; line-height:1.6; margin-bottom:3px; }
        .assumption-if-wrong { font-size:12.5px; color:#a89f96; line-height:1.55; }
        .assumption-if-wrong span { font-weight:600; color:#c7bfb8; }

        .score-card { background:#fff; border:1px solid #e8e8e5; border-radius:16px; padding:24px 28px; display:flex; gap:24px; align-items:flex-start; flex-wrap:wrap; }
        .score-card--secondary { padding:18px 24px; }
        .score-left { flex-shrink:0; }
        .score-label { font-size:11px; font-weight:500; letter-spacing:0.06em; text-transform:uppercase; color:#aaa; margin-bottom:6px; }
        .score-number-row { display:flex; align-items:flex-end; gap:4px; }
        .score-card--secondary .score-number { font-size:38px; }
        .score-number { font-family:'Instrument Serif',serif; font-size:56px; line-height:1; color:#111; }
        .score-denom { font-size:22px; color:#bbb; margin-bottom:6px; }
        .score-caveat { font-size:10.5px; color:#bbb; margin-top:6px; max-width:140px; line-height:1.4; }
        .score-right { flex:1; min-width:200px; }
        .confidence-badge { display:inline-flex; align-items:center; gap:6px; font-size:12px; font-weight:500; border-radius:99px; padding:5px 12px; margin-bottom:12px; }
        .confidence-dot { width:6px; height:6px; border-radius:50%; }
        .score-reason { font-size:14px; color:#555; line-height:1.7; }
        .build-card { background:#fff; border:1px solid #e8e8e5; border-radius:16px; padding:24px 28px; }
        .build-header { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:16px; margin-bottom:16px; }
        .build-label { font-size:11px; font-weight:600; letter-spacing:0.06em; text-transform:uppercase; color:#aaa; }
        .build-timelines { display:flex; align-items:center; gap:20px; }
        .build-timeline-item { display:flex; flex-direction:column; align-items:flex-start; }
        .build-timeline-value { font-family:'Instrument Serif',serif; font-size:24px; color:#111; line-height:1.2; }
        .build-timeline-label { font-size:11px; color:#999; margin-top:2px; }
        .build-timeline-divider { width:1px; height:32px; background:#e8e8e5; }
        .build-summary { font-size:14px; color:#555; line-height:1.7; margin-bottom:18px; padding-bottom:18px; border-bottom:1px solid #f0f0ee; }
        .build-breakdown { display:flex; flex-direction:column; gap:10px; margin-bottom:18px; }
        .build-row { padding:12px 14px; background:#f8f8f7; border-radius:10px; }
        .build-row-top { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:4px; }
        .build-row-feature { font-size:13.5px; font-weight:500; color:#222; }
        .build-row-right { display:flex; align-items:center; gap:8px; flex-shrink:0; }
        .complexity-pill { font-size:10.5px; font-weight:600; border-radius:99px; padding:2px 9px; }
        .build-row-time { font-size:13px; font-weight:600; color:#111; min-width:50px; text-align:right; }
        .build-row-note { font-size:12.5px; color:#888; line-height:1.6; }
        .build-warning,.build-fastpath { border-radius:12px; padding:14px 16px; margin-bottom:12px; }
        .build-warning { background:#fff8f8; border:1px solid #fecaca; }
        .build-fastpath { background:#f0fdf4; border:1px solid #bbf7d0; }
        .build-warning-label,.build-fastpath-label { font-size:12.5px; font-weight:600; margin-bottom:4px; }
        .build-warning-label { color:#dc2626; }
        .build-fastpath-label { color:#16a34a; }
        .build-warning-text,.build-fastpath-text { font-size:13px; color:#555; line-height:1.65; }
        .build-stack-label { font-size:11px; font-weight:500; letter-spacing:0.06em; text-transform:uppercase; color:#aaa; margin-bottom:8px; }
        .build-stack-pills { display:flex; flex-wrap:wrap; gap:6px; }
        .stack-pill { font-size:12px; font-weight:500; color:#444; background:#efefed; border-radius:99px; padding:4px 12px; }
        .gtm-card { background:#fff; border:1px solid #e8e8e5; border-radius:16px; padding:24px 28px; }
        .gtm-card-label { font-size:11px; font-weight:600; letter-spacing:0.06em; text-transform:uppercase; color:#aaa; margin-bottom:20px; }
        .gtm-section { margin-bottom:24px; padding-bottom:24px; border-bottom:1px solid #f0f0ee; }
        .gtm-section:last-child { margin-bottom:0; padding-bottom:0; border-bottom:none; }
        .gtm-section-title { font-size:13px; font-weight:600; color:#111; margin-bottom:12px; }
        .gtm-pricing-box { background:#f8f8f7; border-radius:12px; padding:16px 18px; }
        .gtm-pricing-top { display:flex; align-items:baseline; gap:12px; margin-bottom:8px; flex-wrap:wrap; }
        .gtm-pricing-value { font-family:'Instrument Serif',serif; font-size:22px; color:#111; }
        .gtm-pricing-model { font-size:12px; font-weight:500; color:#888; background:#efefed; border-radius:99px; padding:3px 10px; }
        .gtm-pricing-reason { font-size:13px; color:#666; line-height:1.65; }
        .gtm-fastest-box { background:#f0fdf4; border:1px solid #bbf7d0; border-radius:12px; padding:14px 16px; }
        .gtm-fastest-channel { font-size:14px; font-weight:600; color:#166534; margin-bottom:6px; }
        .gtm-fastest-why { font-size:13px; color:#555; line-height:1.65; }
        .gtm-playbook { display:flex; flex-direction:column; gap:10px; }
        .gtm-step { background:#f8f8f7; border-radius:12px; padding:14px 16px; }
        .gtm-step-header { display:flex; align-items:flex-start; gap:10px; margin-bottom:10px; }
        .gtm-step-num { font-size:10.5px; font-weight:700; color:#fff; background:#111; border-radius:99px; padding:2px 9px; flex-shrink:0; margin-top:1px; }
        .gtm-step-action { font-size:13.5px; font-weight:500; color:#111; line-height:1.4; }
        .gtm-step-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
        .gtm-step-item { display:flex; flex-direction:column; gap:2px; }
        .gtm-step-item-label { font-size:10px; font-weight:600; letter-spacing:0.06em; text-transform:uppercase; color:#bbb; }
        .gtm-step-item-value { font-size:12.5px; color:#555; line-height:1.5; }
        .gtm-step-signal { color:#166534; font-weight:500; }
        .gtm-channels { display:flex; flex-direction:column; gap:10px; }
        .gtm-channel-row { background:#f8f8f7; border-radius:10px; padding:12px 14px; }
        .gtm-channel-top { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:6px; flex-wrap:wrap; }
        .gtm-channel-name { font-size:13.5px; font-weight:500; color:#222; }
        .gtm-channel-badges { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
        .gtm-badge { font-size:10.5px; font-weight:600; border-radius:99px; padding:2px 9px; }
        .gtm-channel-time { font-size:11px; color:#999; }
        .gtm-channel-desc { font-size:12.5px; color:#888; line-height:1.6; }
        .gtm-metric-box { background:#f8f8f7; border-radius:12px; padding:14px 16px; }
        .gtm-metric-top { display:flex; align-items:baseline; gap:12px; margin-bottom:6px; flex-wrap:wrap; }
        .gtm-metric-name { font-size:14px; font-weight:600; color:#111; }
        .gtm-metric-target { font-size:12px; font-weight:500; color:#555; background:#efefed; border-radius:99px; padding:3px 10px; }
        .gtm-metric-why { font-size:13px; color:#666; line-height:1.65; }
        .gtm-risks { padding-left:18px; margin:0; display:flex; flex-direction:column; gap:6px; }
        .gtm-risks li { font-size:13px; color:#555; line-height:1.6; }
        .research-card { background:#fff; border:1px solid #e8e8e5; border-radius:16px; padding:24px 28px; }
        .research-label { font-size:11px; font-weight:600; letter-spacing:0.06em; text-transform:uppercase; color:#aaa; margin-bottom:6px; }
        .research-sub { font-size:13px; color:#888; line-height:1.6; margin-bottom:20px; }
        .research-section { margin-bottom:18px; }
        .research-section:last-child { margin-bottom:0; }
        .research-section-title { font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.06em; color:#bbb; margin-bottom:8px; }
        .research-source-row { display:flex; align-items:baseline; justify-content:space-between; gap:12px; padding:8px 10px; background:#f8f8f7; border-radius:8px; margin-bottom:4px; text-decoration:none; transition:background 0.15s; }
        .research-source-row:hover { background:#f0f0ee; }
        .research-source-title { font-size:13px; color:#333; line-height:1.5; flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .research-source-url { font-size:11px; color:#aaa; flex-shrink:0; }
        .inline-link { color:#2563eb; text-decoration:underline; text-decoration-color:#bfdbfe; word-break:break-word; }
        .inline-link:hover { color:#1d4ed8; }
        .bp-sections { max-width:720px; margin:0 auto; padding:16px 24px 0; display:flex; flex-direction:column; gap:12px; }
        .section-card { background:#fff; border:1px solid #e8e8e5; border-radius:16px; padding:28px 28px 24px; animation:fadeUp 0.4s ease both; transition:box-shadow 0.2s; }
        .section-card:hover { box-shadow:0 4px 20px rgba(0,0,0,0.05); }
        .section-card--founder { border-color:#d4d0c8; background:#fafaf8; }
        .section-card--risk { border-color:#fecaca; background:#fff8f8; }
        @keyframes fadeUp { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        .section-header { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; margin-bottom:18px; }
        .section-header-left { flex:1; }
        .section-label { font-size:11px; font-weight:500; letter-spacing:0.06em; text-transform:uppercase; color:#aaa; margin-bottom:5px; }
        .section-title { font-size:20px; font-weight:600; color:#111; letter-spacing:-0.2px; }
        .section-badge { min-width:36px; height:36px; border-radius:10px; background:#f4f4f2; border:1px solid #e8e8e5; display:flex; align-items:center; justify-content:center; font-size:13px; font-weight:600; color:#666; flex-shrink:0; }
        .section-body { font-size:15px; color:#444; line-height:1.75; }
        .section-para { margin-bottom:10px; }
        .section-para:last-child { margin-bottom:0; }
        .section-list { padding-left:20px; margin:0; }
        .section-list li { margin-bottom:8px; line-height:1.65; }
        .section-list li:last-child { margin-bottom:0; }
        .founder-quote { font-size:15px; color:#555; line-height:1.8; padding:16px 20px; border-left:2px solid #d0cfc9; background:#f4f4f2; border-radius:0 8px 8px 0; font-style:italic; }
        .do-not-box { margin-top:16px; background:#fff3f3; border:1px solid #fecaca; border-radius:12px; padding:16px 20px; }
        .do-not-label { font-size:13px; font-weight:600; color:#dc2626; margin-bottom:10px; }
        .do-not-list { padding-left:18px; margin:0; }
        .do-not-list li { font-size:14px; color:#555; margin-bottom:6px; line-height:1.6; }
        .do-not-list li:last-child { margin-bottom:0; }

        .build-this-section { max-width:720px; margin:24px auto 0; padding:0 24px 48px; }
        .build-this-inner { background:#111; border-radius:20px; padding:36px 40px; display:flex; align-items:center; justify-content:space-between; gap:24px; flex-wrap:wrap; }
        .build-this-text { flex:1; min-width:220px; }
        .build-this-eyebrow { font-size:11px; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; color:#888; margin-bottom:8px; }
        .build-this-title { font-family:'Instrument Serif',serif; font-size:26px; font-weight:400; color:#fff; line-height:1.2; margin-bottom:10px; }
        .build-this-sub { font-size:14px; color:#888; line-height:1.7; max-width:380px; }
        .build-this-btn { display:inline-flex; align-items:center; gap:8px; background:#fff; color:#111; font-family:'DM Sans',sans-serif; font-size:14px; font-weight:600; border:none; border-radius:99px; padding:13px 24px; cursor:pointer; white-space:nowrap; transition:background 0.15s,transform 0.1s; flex-shrink:0; }
        .build-this-btn:hover { background:#f0f0ee; transform:translateY(-1px); }
        .build-this-btn:active { transform:translateY(0); }
        .build-this-btn:disabled { opacity:0.5; cursor:not-allowed; transform:none; }
        .build-modal-box { max-width:400px; text-align:left; }
        .build-modal-close { position:absolute; top:16px; right:18px; background:none; border:none; font-size:22px; color:#aaa; cursor:pointer; line-height:1; padding:4px; }
        .build-modal-close:hover { color:#555; }
        .build-modal-eyebrow { font-size:11px; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; color:#6366f1; margin-bottom:8px; }
        .build-modal-title { font-size:20px; font-weight:700; color:#111; margin-bottom:8px; }
        .build-modal-sub { font-size:14px; color:#666; line-height:1.65; margin-bottom:20px; }
        .build-btn-yes { flex:1; background:#111; color:#fff; border:none; border-radius:10px; padding:11px; font-size:14px; font-weight:600; cursor:pointer; transition:background 0.15s; }
        .build-btn-yes:hover:not(:disabled) { background:#333; }
        .build-btn-yes:disabled { opacity:0.5; cursor:not-allowed; }
        .build-modal-confirm { text-align:center; padding:12px 0; }
        .build-modal-spinner { width:28px; height:28px; border:2px solid #e0e0dd; border-top-color:#111; border-radius:50%; animation:buildSpin 0.7s linear infinite; margin:20px auto 0; }
        @keyframes buildSpin { to { transform: rotate(360deg); } }
        .build-modal-filelist { background:#f8f8f7; border:1px solid #e8e8e5; border-radius:12px; padding:14px 16px; margin-bottom:16px; text-align:left; max-height:180px; overflow-y:auto; }
        .build-modal-filelist-label { font-size:11px; font-weight:600; letter-spacing:0.04em; text-transform:uppercase; color:#999; margin-bottom:8px; }
        .build-modal-filelist ul { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:4px; }
        .build-modal-filelist li { font-size:12.5px; font-family:monospace; color:#444; }
        .build-modal-caveat { font-size:11.5px; color:#aaa; line-height:1.5; margin-bottom:16px; }
        .build-modal-link-btn { background:none; border:none; font-size:13px; color:#999; cursor:pointer; margin-top:16px; text-decoration:underline; }
        .build-modal-link-btn:hover { color:#555; }
        .build-modal-error { font-size:13px; color:#dc2626; text-align:center; margin-top:10px; }
        .bp-footer { max-width:720px; margin:0 auto; padding:24px 24px 48px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; border-top:1px solid #e8e8e5; }
        .bp-footer p { font-size:12px; color:#bbb; }
        .bp-footer a { font-size:13px; font-weight:500; color:#111; text-decoration:none; }
        .bp-footer a:hover { text-decoration:underline; }
        .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.4); display:flex; align-items:center; justify-content:center; z-index:100; padding:24px; }
        .modal-box { position:relative; background:#fff; border-radius:20px; padding:32px; width:100%; text-align:center; }
        @media (max-width:600px) {
          .bp-hero { padding:32px 16px 28px; }
          .section-card { padding:22px 18px 20px; }
          .bp-sections { padding:16px 16px 40px; }
          .score-card { flex-direction:column; gap:16px; }
          .build-card,.gtm-card { padding:20px 18px; }
          .build-header { flex-direction:column; align-items:flex-start; }
          .gtm-step-grid { grid-template-columns:1fr; }
          .bp-nav-right { gap:8px; }
          .risk-card { padding:22px 20px 20px; }
          .risk-row-top { flex-direction:column; }
          .build-this-section { padding:0 16px 40px; }
          .build-this-inner { flex-direction:column; align-items:flex-start; padding:28px 24px; }
        }
      `}</style>
    </main>
  );
}