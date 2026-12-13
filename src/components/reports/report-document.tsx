import type { Category, Question, TemplateDesign, TemplateSchema } from "@/lib/report-template/types";
import { asPassFail, computeDefects, display, FAIL, PASS, RESULT_TEXT, type Answers } from "@/lib/report-template/evaluate";
import { HEADER_LAYOUTS } from "@/lib/report-template/presets";
import { cleanHtml } from "@/lib/html";
import { formatDate, formatDateTime } from "@/lib/utils";

export type Person = { name: string; regNo?: string | null; diploma?: string | null; signatureUrl?: string | null } | null;
export type ReportDocProps = {
  design: TemplateDesign; schema: TemplateSchema; answers: Answers;
  meta: {
    no: string; title: string; formNo?: string | null; controlFormNo?: string | null; companyName: string; companyAddress?: string | null;
    inspectionAddress?: string | null; workOrderNo?: string | null; contractNo?: string | null; equipmentSerial?: string | null; equipmentLocation?: string | null;
    inspectionAt?: Date | null; reportDate?: string | null; nextInspectionDate?: string | null; revisionNo?: number; labelCode?: string | null;
  };
  profile: { name: string; address?: string; phone?: string; email?: string; web?: string; accreditationNo?: string };
  logoUrl?: string | null; qrDataUrl?: string | null; verifyUrl?: string | null; verifyCode?: string | null;
  inspector: Person; approver: Person;
  status: "pending" | "filling" | "inspector_pending" | "approver_pending" | "completed" | "rejected";
  result: "pending" | "suitable" | "conditional" | "unsuitable";
  findings?: string | null; customConformityText?: string | null; esigned?: boolean;
  devices?: { name: string; model?: string | null; serial?: string | null; calibration?: string | null }[];
  documentations?: string[];
  photoUrl?: (fileId: number) => string;
};

const PAD = { tight: "2px 4px", normal: "4px 6px", wide: "6px 8px", xwide: "8px 10px" } as const;

export function ReportDocument(p: ReportDocProps) {
  const d = p.design;
  const pt = (n: number) => `${n * 1.6}pt`; // tasarımdaki boyutlar küçük ölçekli (5.5 ≈ 8.8pt)
  const border = `${d.borderWidth}px solid #9ca3af`;
  const cell: React.CSSProperties = { border, padding: PAD[d.cellPadding], fontSize: pt(d.answerFontSize), textAlign: d.answerAlign, verticalAlign: "top" };
  const label: React.CSSProperties = { ...cell, fontSize: pt(d.labelFontSize), textAlign: d.labelAlign, fontWeight: 600, background: "#f9fafb" };
  const secHead: React.CSSProperties = { background: d.colors.sectionBg, color: d.colors.sectionText, fontSize: pt(d.titleFontSize), textAlign: d.titleAlign, fontWeight: 700, padding: "4px 8px", border };
  const defects = computeDefects(p.schema, p.answers);
  const resultColor = { suitable: d.colors.resultSuitable, conditional: d.colors.resultConditional, unsuitable: d.colors.resultUnsuitable, pending: "#6b7280" }[p.result];
  const badge = p.status === "completed"
    ? p.esigned ? { t: d.texts.badgeEsigned, c: d.colors.badgeEsign } : { t: d.texts.badgeApproved, c: d.colors.badgeApproved }
    : p.status === "approver_pending" ? { t: d.texts.badgeInspectorSigned, sub: d.texts.badgeInspectorSignedSub, c: d.colors.badgePending }
    : { t: d.texts.badgePending, c: d.colors.badgePending };
  const layout = ((d.headerLayout || 1) - 1) % 6;
  const logo = p.logoUrl ? <img src={p.logoUrl} alt="" style={{ height: 48 * d.logoScale, objectFit: "contain" }} /> : <div style={{ fontWeight: 800, fontSize: 18 * d.logoScale }}>{p.profile.name}</div>;
  const contact = [d.show.address && p.profile.address, d.show.phone && p.profile.phone, d.show.email && p.profile.email, d.show.web && p.profile.web].filter(Boolean).join(" · ");
  const title = <div style={{ textAlign: "center" }}><div style={{ fontSize: pt(d.titleFontSize + 3), fontWeight: 800 }}>{p.meta.title.toLocaleUpperCase("tr")}</div><div style={{ fontSize: pt(d.subtitleFontSize) }}>MUAYENE VE KONTROL RAPORU</div></div>;
  const formNos = <div style={{ fontSize: pt(d.labelFontSize), textAlign: "right", whiteSpace: "nowrap" }}>
    {p.meta.formNo && <div>{d.texts.formNoLabel}: {p.meta.formNo}</div>}{p.meta.controlFormNo && <div>{d.texts.controlFormNoLabel}: {p.meta.controlFormNo}</div>}
    <div>Rapor No: <b>{p.meta.no}</b></div>{!!p.meta.revisionNo && <div>Revizyon: {p.meta.revisionNo}</div>}</div>;

  const header = (
    <div data-layout={HEADER_LAYOUTS[(d.headerLayout || 1) - 1]} style={{
      display: "grid", gridTemplateColumns: layout === 1 ? "1fr" : "auto 1fr auto", alignItems: "center", gap: 12, paddingBottom: 8, marginBottom: 8,
      borderBottom: layout === 0 || layout === 4 ? `2px solid ${d.colors.sectionBg}` : undefined,
      background: layout === 2 ? d.colors.sectionBg : undefined, color: layout === 2 ? d.colors.sectionText : undefined, padding: layout === 2 ? 10 : undefined,
      border: layout === 3 || layout === 5 ? border : undefined,
    }}>
      {layout === 1 ? <div style={{ display: "grid", justifyItems: "center", gap: 4 }}>{logo}{title}</div> : <>{logo}{title}{formNos}</>}
      {layout === 1 && formNos}
      {contact && <div style={{ gridColumn: "1 / -1", fontSize: pt(d.labelFontSize), textAlign: "center", opacity: 0.8 }}>{contact}</div>}
    </div>
  );

  const info: [string, React.ReactNode][] = [
    ["Firma", p.meta.companyName], ["Firma adresi", p.meta.companyAddress], ["Muayene adresi", p.meta.inspectionAddress], ["İş emri no", p.meta.workOrderNo],
    ["Seri no / kod", p.meta.equipmentSerial], ["Bulunduğu yer", p.meta.equipmentLocation], ["Muayene tarihi", p.meta.inspectionAt ? formatDateTime(p.meta.inspectionAt) : ""],
    ["Rapor tarihi", p.meta.reportDate ? formatDate(p.meta.reportDate) : ""], ["Gelecek muayene", p.meta.nextInspectionDate ? formatDate(p.meta.nextInspectionDate) : ""],
    ...(p.meta.contractNo ? [["İSG-KATİP sözleşme no", p.meta.contractNo] as [string, string]] : []),
    ...(p.meta.labelCode ? [["Karekod etiketi", p.meta.labelCode] as [string, string]] : []),
  ];

  const qCell = (q: Question, v: unknown) => {
    const txt = display(q, v);
    const pf = q.type === "pass_fail" ? asPassFail(v) : null;
    const na = pf && pf.v && pf.v !== PASS && pf.v !== FAIL;
    const color = pf?.v === PASS ? d.colors.resultSuitable : pf?.v === FAIL ? d.colors.resultUnsuitable : undefined;
    if (q.type === "long_text") return <div className="rich" dangerouslySetInnerHTML={{ __html: cleanHtml(String(v ?? "")) }} />;
    if (q.type === "choice" && q.options && !q.printOnlySelected) {
      const sel = (Array.isArray(v) ? v : v == null ? [] : [v]).map((x) => String(x).trim());
      return <span>{q.options.map((o) => <span key={o} style={{ marginRight: 8 }}>{sel.includes(o.trim()) ? "☒" : "☐"} {o.trim()}</span>)}</span>;
    }
    return <span style={{ color, fontWeight: pf ? 600 : undefined, background: na ? d.colors.naCellBg : undefined }}>{txt}{pf?.note ? <span style={{ fontWeight: 400, color: "#374151" }}> — {pf.note}</span> : null}</span>;
  };

  const renderCategory = (c: Category) => {
    const qs = c.questions.filter((q) => !q.hideInPrint);
    if (c.layout === "table") {
      const rows = (p.answers[c.id] as Record<string, unknown>[] | undefined) ?? [];
      return (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={{ ...label, width: 24 }}>#</th>{qs.map((q) => <th key={q.id} style={{ ...label, textAlign: q.questionAlign ?? "center" }}>{q.text}{q.unit ? ` (${q.unit})` : ""}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={qs.length + 1} style={{ ...cell, color: d.colors.naCellText, background: d.colors.naCellBg, textAlign: "center" }}>Kayıt yok</td></tr>}
            {rows.map((r, i) => <tr key={i}><td style={cell}>{i + 1}</td>{qs.map((q) => <td key={q.id} style={{ ...cell, textAlign: q.answerAlign ?? d.answerAlign }}>{qCell(q, r[q.id])}</td>)}</tr>)}
          </tbody>
        </table>
      );
    }
    const per = Math.max(1, Math.min(12, c.perRow || 1));
    const rows: Question[][] = [];
    for (let i = 0; i < qs.length; i += per) rows.push(qs.slice(i, i + per));
    return (
      <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
        <tbody>
          {rows.map((r, i) => c.answerPlacement === "stacked" ? (
            <tr key={i}>{r.map((q) => <td key={q.id} style={cell}><div style={{ ...label, border: 0, padding: 0, background: "none", textAlign: q.questionAlign ?? d.labelAlign }}>{q.text}</div><div style={{ textAlign: q.answerAlign ?? d.answerAlign }}>{qCell(q, p.answers[q.id])}</div></td>)}</tr>
          ) : (
            <tr key={i}>{r.flatMap((q) => [
              <td key={`${q.id}l`} style={{ ...label, textAlign: q.questionAlign ?? d.labelAlign }}>{q.text}</td>,
              <td key={`${q.id}a`} style={{ ...cell, textAlign: q.answerAlign ?? d.answerAlign }}>{qCell(q, p.answers[q.id])}</td>,
            ])}</tr>
          ))}
        </tbody>
      </table>
    );
  };

  const sign = (who: Person, head: string) => (
    <td style={{ ...cell, width: "38%" }}>
      <div style={{ fontWeight: 700, textAlign: "center", marginBottom: 4 }}>{head}</div>
      <div>{d.texts.nameRow}: {who?.name ?? ""}</div>
      {who?.regNo && <div>{d.texts.regNoRow}: {who.regNo}</div>}
      {who?.diploma && <div>{d.texts.diplomaRow}: {who.diploma}</div>}
      <div style={{ height: 44, display: "flex", alignItems: "center", gap: 6 }}>{d.texts.signatureRow}: {who?.signatureUrl && <img src={who.signatureUrl} alt="" style={{ maxHeight: 40 }} />}</div>
    </td>
  );

  return (
    <article style={{ fontFamily: `${d.bodyFont}, Arial, sans-serif`, color: "#111827", background: "#fff", width: "210mm", minHeight: "297mm", padding: "12mm 12mm", margin: "0 auto", boxSizing: "border-box", fontSize: pt(d.answerFontSize) }}>
      <div style={{ fontFamily: `${d.headerFont}, Arial, sans-serif` }}>{header}</div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 6 }}>
        <span style={{ border: `1.5px solid ${badge.c}`, color: badge.c, fontWeight: 800, padding: "2px 8px", borderRadius: 4, fontSize: pt(d.labelFontSize + 1) }}>
          {badge.t}{"sub" in badge && badge.sub ? <span style={{ fontWeight: 400 }}> · {badge.sub}</span> : null}
        </span>
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 8 }}>
        <tbody>{Array.from({ length: Math.ceil(info.length / 2) }, (_, i) => info.slice(i * 2, i * 2 + 2)).map((pair, i) => (
          <tr key={i}>{pair.flatMap(([k, v]) => [<td key={`${k}l`} style={{ ...label, width: "18%" }}>{k}</td>, <td key={k} style={{ ...cell, textAlign: "left" }}>{v}</td>])}</tr>
        ))}</tbody>
      </table>

      {p.schema.sections.filter((s) => !s.hidden).map((s) => (
        <section key={s.id} style={{ marginBottom: 8, breakBefore: s.newPage ? "page" : undefined, breakInside: "avoid-page" }}>
          <div style={secHead}>{s.title}</div>
          {s.kind === "text" && <div className="rich" style={{ ...cell, textAlign: "left" }} dangerouslySetInnerHTML={{ __html: cleanHtml(String(p.answers[s.id] ?? s.defaultHtml ?? "")) }} />}
          {s.kind === "image" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, padding: 6, border }}>
              {((p.answers[s.id] as { fileId: number; caption?: string }[] | undefined) ?? []).map((ph) => (
                <figure key={ph.fileId} style={{ margin: 0, textAlign: "center" }}>{p.photoUrl && <img src={p.photoUrl(ph.fileId)} alt="" style={{ width: "100%", height: 140, objectFit: "cover" }} />}<figcaption>{ph.caption}</figcaption></figure>
              ))}
            </div>
          )}
          {s.kind === "questions" && s.categories.filter((c) => !c.hidden).map((c) => (
            <div key={c.id}>
              {c.title && <div style={{ ...label, fontSize: pt(d.subtitleFontSize), textAlign: d.subtitleAlign }}>{c.title}</div>}
              {c.description && <div style={{ ...cell, textAlign: "left", fontStyle: "italic" }}>{c.description}</div>}
              {renderCategory(c)}
            </div>
          ))}
        </section>
      ))}

      {!(d.show.hideDefectsIfNone && defects.length === 0) && (
        <section style={{ marginBottom: 8, breakInside: "avoid-page" }}>
          <div style={secHead}>{d.texts.defectsTitle}</div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {defects.length === 0 && <tr><td style={cell}>Kusur tespit edilmemiştir.</td></tr>}
              {defects.map((x) => (
                <tr key={x.no}>
                  <td style={{ ...cell, width: 28, color: d.colors.defectNumber, fontWeight: 700 }}>{x.no}</td>
                  <td style={{ ...cell, textAlign: "left" }}>{x.question}{x.row ? ` (satır ${x.row})` : ""}{x.note ? ` — ${x.note}` : ""}</td>
                  <td style={{ ...cell, width: 70 }}>{x.severity === "major" ? "Ağır" : "Hafif"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section style={{ marginBottom: 8, breakInside: "avoid-page" }}>
        <div style={secHead}>{d.texts.resultTitle}</div>
        <div style={{ ...cell, textAlign: "left" }}>
          {p.findings && <div style={{ marginBottom: 4, whiteSpace: "pre-line" }}><b>Tespit ve bulgular:</b> {p.findings}</div>}
          <div style={{ color: resultColor, fontWeight: 800, fontSize: pt(d.titleFontSize) }}>{p.customConformityText || RESULT_TEXT[p.result]}</div>
          {(p.devices?.length ?? 0) > 0 && <div style={{ marginTop: 4 }}><b>Kullanılan cihazlar:</b> {p.devices!.map((x) => [x.name, x.model, x.serial && `SN ${x.serial}`, x.calibration && `Kal. ${formatDate(x.calibration)}`].filter(Boolean).join(" ")).join("; ")}</div>}
          {(p.documentations?.length ?? 0) > 0 && <div><b>Dayanak dokümanlar:</b> {p.documentations!.join("; ")}</div>}
        </div>
      </section>

      <section style={{ breakInside: "avoid-page" }}>
        <div style={secHead}>{d.texts.approvalTitle}</div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody><tr>
            {sign(p.inspector, d.texts.inspectorColumn)}
            {sign(p.status === "completed" ? p.approver : p.approver ? { name: p.approver.name } : null, d.texts.approverColumn)}
            <td style={{ ...cell, textAlign: "center" }}>
              <div style={{ fontWeight: 700 }}>{d.texts.qrColumn}</div>
              {p.qrDataUrl && <img src={p.qrDataUrl} alt="QR" style={{ width: 84 * d.qrScale, height: 84 * d.qrScale, margin: "4px auto" }} />}
              {p.verifyCode && <div style={{ fontSize: pt(d.labelFontSize) }}>Kod: {p.verifyCode}</div>}
            </td>
          </tr></tbody>
        </table>
      </section>

      <footer style={{ marginTop: 8, fontSize: pt(d.labelFontSize), color: "#4b5563" }}>
        {d.show.legend && <div>AK: Akredite · KD: Kapsam dışı · {PASS} / {FAIL} / Uygulaması Yok / Görülemedi</div>}
        <div>{d.texts.validityText} {d.texts.noCopyText.replace("{firma}", p.profile.name)} {p.esigned ? d.texts.esignText : d.texts.unsignedCopyText}</div>
        {p.verifyUrl && <div>Doğrulama: {p.verifyUrl}</div>}
        {d.texts.footerText && <div>{d.texts.footerText}</div>}
      </footer>
    </article>
  );
}
