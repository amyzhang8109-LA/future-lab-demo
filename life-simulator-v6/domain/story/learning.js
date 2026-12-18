import { era } from "../base.js";
export function learning({ s, b, w, age, id, card, event, add }) {
  const y = s.year,
    step = b.step,
    at = (n) => s.person.birthYear + n;
  const ask = (key, label, q, a, good, bad, cost = 1, efficient = false) =>
    add(key, label, cost, (c) => (c.answer === a ? good : bad)(c), {
      question: q,
      efficient,
    });
  const stop = ({ end }) => end("failed", "没有通过，保留已付时间");
  if (id === "T001" && age <= 8) {
    if (step === "start")
      ask(
        "count",
        age < 6 ? "一起数积木" : "完成分组练习",
        age < 6 ? "2 块再放 1 块，共几块？" : "24 页分 3 天读，每天几页？",
        age < 6 ? "3" : "8",
        ({ gain, advance, end }) => {
          gain("数理基础");
          if (card) advance("enrich", at(age < 6 ? 5 : 8), "可挑战进阶题");
          else end("complete", "完成基础练习");
        },
        stop,
        age < 6 ? 1 : 3,
        true,
      );
    if (step === "enrich")
      ask(
        "extra",
        "用剩余时间做应用题",
        "每盒三支笔，两盒共几支？",
        "6",
        ({ gain, end, advance, r }) => {
          gain("数理应用");
          if (age < 6) return end("complete", "完成拓展，未授予学历");
          b.extra = r.id;
          advance("contest", at(11), "完成拓展，9 至 11 岁可参加校园数学挑战");
        },
        stop,
      );
  }
  if (
    id === "T001" &&
    age >= 9 &&
    age <= 11 &&
    step === "contest" &&
    card &&
    b.extra
  ) {
    ask(
      "contest",
      "参加校园数学挑战",
      "三本笔记本共 12 元，五本多少元？",
      "20",
      ({ gain, end }) => {
        gain("数学建模");
        end("complete", "完成挑战，不授予奖项或学历");
      },
      stop,
      2,
      true,
    );
  }
  if (id === "T011" && age <= 5) {
    if (step === "start")
      ask(
        "balance",
        "在家长陪同下试骑平衡车",
        "起步先看前方还是脚下？输入前方或脚下",
        "前方",
        ({ gain, end }) => {
          gain("平衡");
          end("complete", "顺利起步");
        },
        ({ advance, end }) =>
          card
            ? advance(
                "practice",
                at(5),
                "起步失去平衡，已经停下。可分步练习",
                "failed",
              )
            : end("failed", "起步失去平衡，本次练习结束"),
      );
    if (step === "practice")
      add("practice", "扶车练习抬头看路", 1, ({ advance }) =>
        advance("ride", at(5), "家长扶稳车把，可再尝试"),
      );
    if (step === "ride")
      ask(
        "ride",
        "再次试骑",
        "前方出现障碍，停车还是加速？",
        "停车",
        ({ gain, end }) => {
          gain("平衡");
          end("complete", "独立停稳，保留先前失败记录");
        },
        stop,
      );
  }
  if (id === "T051" && age === 5) {
    if (step === "start")
      ask(
        "toy",
        "观察玩具车的轮子",
        "4 个轮子坏了 1 个，还剩几个完好？",
        "3",
        ({ gain, advance, end }) => {
          gain("机械观察");
          if (card) advance("wheel", y, "找到损坏的轮子，可以尝试修复");
          else end("complete", "观察完成");
        },
        stop,
      );
    if (step === "wheel")
      ask(
        "wheel",
        "给玩具车配轮子",
        "选择同尺寸或大一号",
        "同尺寸",
        ({ work, end }) => {
          work("机械玩具", "四轮小车", "试推通过");
          end("complete", "玩具车能平稳前进了");
        },
        stop,
      );
  }
  if (id === "T011" && age >= 6 && age <= 8) {
    if (step === "start")
      ask(
        "qualify",
        "参加校内心算选拔",
        "9 × 7 等于多少？",
        "63",
        ({ end }) => end("complete", "通过校内练习，未授予奖项"),
        ({ advance, end }) =>
          card
            ? advance("review", at(8), "选拔落选，消耗不返还", "failed")
            : end("failed", "选拔落选"),
        2,
      );
    if (step === "review")
      add("review", "分解乘法，复盘失误", 1, ({ advance }) =>
        advance("retry", at(8), "把 9 × 7 拆成 10 × 7 减 7"),
      );
    if (step === "retry")
      ask(
        "retry",
        "参加下一轮练习",
        "9 × 8 等于多少？",
        "72",
        ({ gain, end }) => {
          gain("纠错能力");
          end("complete", "练习通过，原落选记录保留");
        },
        stop,
        2,
      );
  }
  if (id === "T011" && age >= 17 && age <= 22) {
    const lost = s.offers.findLast(
      (o) => o.status === "未通过" && o.terms.era === y,
    );
    if (step === "start" && lost && card)
      add(
        "review",
        "复盘落选的考核",
        1,
        ({ advance, detail }) => {
          detail.failure = lost.id;
          advance(
            "retry",
            Math.min(at(event.age[1]), y + 1),
            "保留落选记录，开放专项重练",
          );
        },
        { source: lost.id },
      );
    if (step === "retry")
      ask(
        "retry",
        "再次挑战错题（不改录取）",
        "48 件产品中 6 件返工，一次合格的有几件？",
        "42",
        ({ gain, end }) => {
          gain("纠错能力");
          end("complete", "重练通过，正式申请仍须独立考核");
        },
        ({ end, detail }) => {
          detail.lesson = "仍需练习";
          end("failed", "重练未过，不恢复资格");
        },
        2,
      );
  }
  if (id === "T051" && age >= 6 && age <= 11) {
    if (step === "start")
      ask(
        "learn",
        "学习齿轮传动",
        "大齿轮 24 齿，小齿轮 12 齿，大轮转一圈小轮几圈？",
        "2",
        ({ gain, advance, end }) => {
          gain("机械传动");
          if (card) advance("make", at(11), "可以制作齿轮模型");
          else end("complete", "基础课完成");
        },
        stop,
      );
    if (step === "make")
      add(
        "make",
        "设计传动模型",
        2,
        ({ work, b, answer, advance }) => {
          b.work = work("机械模型", answer, "待测试").id;
          advance("test", at(11), "模型已登记，尚待验证");
        },
        { question: "模型名称" },
      );
    if (step === "test" || step === "repair")
      add(
        "test",
        step === "repair" ? "调整后复测" : "验证转速",
        1,
        ({ b, answer, gain, r, advance, end }) => {
          const a = w.works.find((x) => x.id === b.work);
          a.history.push(r.id);
          if (answer === "6") {
            a.status = "验证通过";
            gain("模型调试");
            advance("project", at(11), "可继续设计减速器");
          } else {
            a.status = "未通过";
            if (step === "repair") end("failed", "复测未过");
            else advance("repair", at(11), "速比错误，可改进", "partial");
          }
        },
        { question: "同样的齿轮，大轮转 3 圈，小轮几圈？" },
      );
    if (step === "project")
      ask(
        "reduce",
        "减速项目",
        "交换驱动方向，小轮转四圈大轮几圈？",
        "2",
        ({ work, end }) => {
          work("传动", "减速方案", "验证通过");
          end("complete", "完成减速方案，未申请专利");
        },
        stop,
      );
  }
  if (id === "T061" && age <= 8) {
    if (step === "start")
      add("listen", "听节拍，跟着拍手", 1, ({ gain, advance, end }) => {
        gain("节奏");
        if (card) advance("practice", at(8), "可参加节奏练习");
        else end("complete", "完成启蒙");
      });
    if (step === "practice")
      ask(
        "beat",
        "节拍练习",
        "强弱弱，强弱弱，共几拍？",
        "6",
        ({ gain, advance }) => {
          gain("节奏");
          advance("show", at(8), "获得家庭演出机会");
        },
        stop,
      );
    if (step === "show")
      add(
        "show",
        "创作并演奏四拍短曲",
        2,
        ({ answer, work, end }) => {
          const ok = /^[1-7]{4}$/.test(answer);
          work("旋律", answer, ok ? "家庭演出" : "未完成");
          end(
            ok ? "complete" : "failed",
            ok ? "演出结束，已收录短曲" : "节拍不符，保留草稿",
          );
        },
        { question: "用 1 至 7 写出四个音符，如 1353" },
      );
  }
  if (id === "T071" && age <= 11) {
    if (step === "start")
      add("run", "短距离跑跳", 1, ({ gain, b, advance, end }) => {
        gain("跑跳耐力");
        if (card) {
          b.fatigue = 1;
          advance("drill", at(11), "进入专项训练");
        } else end("complete", "完成跑跳");
      });
    if (step === "drill")
      add("drill", "练习匀速往返", 2, ({ gain, b, advance }) => {
        gain("跑跳耐力");
        b.fatigue++;
        advance("rest", at(11), "需要恢复后再参加测验");
      });
    if (step === "rest")
      add("rest", "安排休息与补水", 1, ({ b, advance }) => {
        b.fatigue = 0;
        advance("record", at(11), "可进行耐力测验");
      });
    if (step === "record" && !b.fatigue)
      add(
        "record",
        "匀速测验",
        1,
        ({ answer, r, advance, end }) => {
          const laps = answer === "匀速" ? Math.floor(w.skills["跑跳耐力"]) : 1;
          w.records.push({ source: r.id, kind: "模拟往返", laps, year: y });
          if (laps >= 2) advance("race", at(11), laps + " 圈，可报名趣味跑");
          else end("failed", "冲刺后体能不足，记录 1 圈");
        },
        { question: "输入「匀速」或「冲刺」" },
      );
    if (step === "race")
      add("race", "参加趣味跑", 2, ({ end, detail }) => {
        detail.finish = true;
        end("complete", "完赛记录已保存，未评奖");
      });
  }
  if (id === "T091" && age >= 12 && age <= 17) {
    const context = era(y),
      region = s.base?.residence;
    if (!context || !region) return;
    if (step === "start" && card)
      add("news", "观察当地变化 · " + context.name, 1, ({ b, advance }) => {
        b.region = region;
        b.era = context.id;
        b.place = s.person.region;
        advance(
          "survey",
          Math.min(y + 1, context.to ?? y, at(event.age[1])),
          "仅为时代背景，可调查本地资源",
        );
      });
    const reason =
      b.place !== s.person.region || b.region !== region || b.era !== context.id
        ? "地区或时代已改变"
        : "";
    if (step === "survey")
      add(
        "survey",
        "实地调查本地信息渠道",
        1,
        ({ b, advance }) => {
          b.media = y >= 2000 ? "数字资料" : "纸质报刊";
          advance("apply", y, "发现" + b.media + "整理机会（虚构模拟）");
        },
        { reason },
      );
    if (step === "apply")
      add(
        "apply",
        "整理" + b.media + " · 虚构实践",
        2,
        ({ gain, end }) => {
          gain("资料整理");
          end("complete", "完成当地资料归档，不授予历史资格");
        },
        { reason },
      );
  }
}
