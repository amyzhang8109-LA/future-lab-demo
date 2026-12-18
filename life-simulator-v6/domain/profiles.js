import { progress } from "./recovery.js";
export const profileTitles = [
  "商业与收支",
  "组织与职责",
  "技术成果",
  "艺术作品",
  "运动记录",
  "家庭与生活",
  "人生转折",
  "传奇足迹",
];
export function archives(s) {
  const panels = profileTitles.map(() => []);
  const push = (i, r, text) =>
    panels[i].push({ year: r.year, source: r.id, text });
  for (const r of s.receipts) {
    const d = r.detail;
    if (d.simulation) continue;
    if(d.story){
      const group={T031:0,T041:1,T051:2,T061:3,T071:4,T024:5,T085:5,L003:7,L009:7}[d.story]??6
      if(group!==0||!d.cash)push(group,r,r.text)
    }
    const entries = s.journal.filter((x) => x.receipt === r.id);
    for (const j of entries) push(0, r, j.from + " → " + j.to + " " + j.amount);
    if (
      d.kind === "team" ||
      s.obligations.some((o) => o.workReceiptRef === r.id)
    )
      push(1, r, r.text);
    if (d.kind === "tech" || d.efficiency)
      push(
        2,
        r,
        r.text + (d.efficiency ? " · 节省 " + d.efficiency.saved + " 点" : ""),
      );
    if (
      d.node?.startsWith("TAL-T063") ||
      d.kind === "art" ||
      ["draw", "talent-music", "talent-writing"].includes(d.growth?.id)
    )
      push(3, r, r.text);
    if (
      (d.discipline && !d.npcId) ||
      ["run", "talent-sports"].includes(d.growth?.id)
    )
      push(4, r, r.text);
    if (d.npcId || d.growth?.id === "talent-reading") push(5, r, r.text);
    if (d.node || d.link008 || d.reviewOf || d.track || d.improvedFrom)
      push(
        6,
        r,
        r.text + " · " + (d.reviewOf || d.improvedFrom || d.link008 || d.track),
      );
    if (d.track?.some((k) => k.startsWith("L")))
      push(7, r, r.text + " · 行动证据");
  }
  for (const c of s.person.talents)
    for (const stage of progress(s, c.id))
      if (stage.proof)
        push(
          7,
          s.receipts.find((r) => r.id === stage.proof),
          stage.name,
        );
  return panels;
}
