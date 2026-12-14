import { active, ts, fits } from "./atlas.js";
import { check, reserve } from "../engine/life.js";
// Isolated practice units, never a school result. Keys explicitly select the one node being rehearsed.
export const questions = {
  T001: [2, "一本书 24 页，前三天各读 5 页。还剩几页？", "9"],
  T002: [2, "依次记住「山、海、星、月」。倒序复述这四个字。", "月星海山"],
  T003: [2, "找规律，下一项是什么？ 2、6、12、20、30", "42"],
  T004: [2, "有 20 元，买 3 本每本 4 元的练习册，找回多少？", "8"],
  T006: [2, "把英文单词 book 写成复数。", "books"],
  T007: [2, "核对算式，14 × 3 写成 41。正确答案？", "42"],
  T063: [1, "写一段自己的短文（至少 12 字）。仅登记草稿，无发表奖励。", null],
  T083: [
    4,
    "记下最近的感受和自己的应对方式（至少 12 字）。仅作个人记录。",
    null,
  ],
  T094: [1, "写下准备尝试的第二方向与下一步（至少 12 字）。", null],
  T098: [1, "练习新知识：二进制 1010 转成十进制是多少？", "10"],
};
export function lesson(s) {
  const id = s.lab008,
    def = questions[id],
    age = s.year - s.person.birthYear;
  if (
    !s.qaOnly ||
    !def ||
    !active(s, id) ||
    s.challenge ||
    !s.practiceContext?.ready ||
    (age < 18 && !s.practiceContext.guardian)
  )
    return;
  const event = ts[id].events[def[0] - 1];
  if (
    !fits(age, event.age) ||
    !s.person.region ||
    s.year < 1950 ||
    s.year > 2030
  )
    return;
  const r = s.receipts.findLast(
    (x) => x.detail.track?.includes(id) && x.year === s.year,
  );
  if (!r || s.receipts.some((x) => x.detail.lessonSource === r.id)) return;
  return { event, source: r.id, prompt: def[1] };
}
export function submit(s, p, emit) {
  const x = lesson(s);
  check(x && p.source === x.source && p.period === s.year, "本期练习已结束");
  const { event, source } = x;
  const answer = questions[s.lab008][2];
  const declined = p.mode === "decline";
  const value = declined ? "" : p.value?.trim();
  check(
    declined || (value && value.length <= 240 && !/[<>]/.test(value)),
    "请输入有效答案",
  );
  const status = declined
    ? "放弃"
    : answer === null
      ? value.length >= 12
        ? "草稿"
        : "未完成"
      : value.toLowerCase() === answer
        ? "正确"
        : "错误";
  const r = emit(event.action + " · " + status, [source], {
    lessonSource: source,
    qa: true,
    node: event.id,
    response: value,
    status,
    time: declined ? 0 : 1,
  });
  if (!declined) reserve(s, event.action, 1, r.id);
  if (status === "草稿") {
    const drafts = (s.drafts008 ??= []);
    drafts.push({
      id: s.lifeId + "/" + r.id,
      author: s.person.id,
      source: r.id,
      year: s.year,
      version: 1,
      text: value,
      status: "草稿",
    });
  }
  if (status === "正确") {
    const records = (s.person.solutions ??= {});
    records[event.id] = (records[event.id] || 0) + 1;
  }
  return r;
}
