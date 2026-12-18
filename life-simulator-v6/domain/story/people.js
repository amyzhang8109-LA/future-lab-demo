// Local fictional contacts decide from their own schedule, trust and capacity.
// No command accepts a caller-provided approval or NPC score.
export function free(s, n) {
  return (
    n.available &&
    n.age === s.year - n.born &&
    n.used < n.slots &&
    n.place === s.person.region
  );
}
export function willing(s, n) {
  return (
    free(s, n) &&
    n.trust >= 0 &&
    (n.trust > 1 || (s.start.seed + n.age + n.slots) % 11 !== 0)
  );
}
export function people({ s, b, w, age, id, card, add }) {
  const y = s.year,
    step = b.step,
    at = (n) => s.person.birthYear + n;
  const { coach, peer } = w.npcs;
  const why = (n) => (free(s, n) ? "" : "对方已离开、异地或本年没有空闲");
  if (
    (id === "T024" && age >= 3 && age <= 11) ||
    (id === "L009" && age >= 3 && age <= 30)
  ) {
    const long = id === "L009";
    if (step === "start" && age <= 8)
      add(
        "meet",
        "向林老师展示兴趣",
        1,
        ({ answer, interact, advance, end, b }) => {
          interact(coach, answer.length >= 2 ? 1 : 0);
          b.contact = coach.id;
          if (!card || !coach.trust) return end("complete", "留下初次见面记录");
          advance(
            "invite",
            at(age < 6 ? 5 : 8),
            "建立初步信任，可以询问指导时间",
          );
        },
        { question: "想请教的主题", reason: why(coach) },
      );
    if (b.contact !== coach.id) return;
    if (step === "invite")
      add(
        "invite",
        "询问林老师能否指导",
        1,
        ({ interact, advance, end, detail }) => {
          const accepted =
            willing(s, coach) &&
            coach.trust > 0 &&
            coach.slots - coach.used >= 2;
          interact(coach);
          detail.consent = accepted;
          if (!accepted) return end("refused", "老师没有接下本次指导");
          b.permission = "辅导";
          advance("lesson", y, "老师答应本年辅导一次");
        },
        { reason: why(coach) },
      );
    if (step === "lesson")
      add(
        "lesson",
        "赴约研习观察方法",
        2,
        ({ interact, gain, advance, end, r }) => {
          if (!willing(s, coach) || b.permission !== "辅导")
            return end("refused", "指导许可已撤回");
          interact(coach, 1);
          gain("观察记录");
          b.first = r.id;
          b.since = y;
          b.permission = null;
          if (long) advance("return", at(14), "请在 12 至 14 岁带着成果回访");
          else advance("share", at(11), "可整理学习笔记继续交流");
        },
        { reason: why(coach) },
      );
    if (step === "share")
      add(
        "share",
        "整理观察笔记",
        1,
        ({ answer, work, end }) => {
          work("观察笔记", answer, "个人记录");
          end("complete", "笔记入档");
        },
        { question: "写下今天的发现" },
      );
    if (step === "return" && age >= 12 && age <= 14 && y > b.since)
      add(
        "return",
        "多年后带作品回访",
        2,
        ({ answer, interact, work, advance, end }) => {
          if (!willing(s, coach)) return end("refused", "对方不再接待");
          interact(coach, 1);
          b.portfolio = work("学习报告", answer, "已交流").id;
          advance("refer", at(17), "15 至 17 岁可请求学习推荐");
        },
        { question: "学习报告题名", reason: why(coach) },
      );
    if (step === "refer" && age >= 15 && age <= 17)
      add(
        "refer",
        "申请推荐",
        1,
        ({ interact, r, advance, end }) => {
          if (
            !willing(s, coach) ||
            coach.trust < 3 ||
            !w.works.some((a) => a.id === b.portfolio)
          )
            return end("refused", "没有获得推荐");
          interact(coach);
          b.letter = r.id;
          advance("propose", at(22), "获学习推荐，成年后可商议合作");
        },
        { reason: why(coach) },
      );
    if (step === "propose" && age >= 18 && age <= 22 && b.letter)
      add(
        "propose",
        "商议社区资料合作",
        1,
        ({ interact, advance, end }) => {
          if (!willing(s, coach)) return end("refused", "导师未接受合作提议");
          interact(coach);
          b.permission = "共同编写";
          advance("publish", at(30), "双方同意，23 岁起可共同编写");
        },
        { reason: why(coach) },
      );
    if (step === "publish" && age >= 23 && b.permission === "共同编写")
      add(
        "publish",
        "与林老师合编手册",
        3,
        ({ interact, answer, work, end, r }) => {
          if (!willing(s, coach)) return end("refused", "合作已取消");
          interact(coach, 1);
          work("手册", answer, "合编").partner = coach.id;
          b.cooperation = r.id;
          end("complete", "合编记录已保存，不产生工作或收入");
        },
        { question: "手册标题", reason: why(coach) },
      );
  }
  if (id === "T041" && age >= 4 && age <= 5) {
    if (step === "start")
      add(
        "group",
        "邀请小宁一起搭积木",
        1,
        ({ interact, detail, advance, end, r }) => {
          detail.consent = willing(s, peer);
          interact(peer);
          if (!detail.consent) return end("refused", "小宁想自己玩");
          if (!card) return end("complete", "完成一次共同游戏");
          b.role = {
            member: peer.id,
            authority: "安排搭建顺序",
            active: true,
            source: r.id,
          };
          advance("assign", y, "小宁同意让你安排搭建顺序");
        },
        { reason: why(peer) },
      );
    if (step === "assign" && b.role.active)
      add(
        "assign",
        "安排积木顺序",
        1,
        ({ answer, interact, end, detail }) => {
          const success =
            willing(s, peer) && answer === "底座" && peer.id === b.role.member;
          interact(peer, success ? 1 : 0);
          b.role.active = success;
          detail.built = success;
          end(
            success ? "complete" : "failed",
            success
              ? "小塔搭好了，保留本轮组长记录"
              : "搭建失败，安排权限已撤销",
          );
        },
        { question: "先搭「底座」还是「塔尖」？", reason: why(peer) },
      );
  }
  if (id === "T085" && age >= 6 && age <= 11) {
    if (step === "start")
      add(
        "ask",
        "询问小宁是否想学分组",
        1,
        ({ interact, detail, advance, end }) => {
          detail.consent = willing(s, peer) && !peer.skills.group;
          interact(peer);
          if (!detail.consent) return end("refused", "小宁暂时不需要帮助");
          if (!card) return end("complete", "了解同伴需要");
          b.permission = peer.id;
          advance("teach", y, "小宁同意一起练习");
        },
        { reason: why(peer) },
      );
    if (step === "teach")
      add(
        "teach",
        "用积木讲解分组",
        2,
        ({ interact, answer, detail, gain, advance, end }) => {
          if (!willing(s, peer) || b.permission !== peer.id)
            return end("refused", "同伴改变了主意");
          interact(peer);
          detail.learnerBefore = peer.skills.group || 0;
          if (answer !== "4") return end("failed", "示范不正确，未记录学会");
          peer.skills.group = detail.learnerBefore + 1;
          detail.learnerAfter = peer.skills.group;
          gain("教学表达");
          advance(
            "feedback",
            Math.min(y + 1, at(11)),
            "小宁完成练习，可跟进解题",
          );
        },
        { reason: why(peer), question: "12 块积木均分 3 组，每组几块？" },
      );
    if (step === "feedback")
      add(
        "feedback",
        "请小宁独立练习",
        1,
        ({ interact, detail, end }) => {
          if (!willing(s, peer) || !peer.skills.group)
            return end("refused", "同伴没有参加");
          interact(peer, 1);
          detail.independentAnswer = Math.floor(20 / 4);
          peer.skills.group++;
          end("complete", "小宁独立完成第二次分组");
        },
        { reason: why(peer) },
      );
  }
}
