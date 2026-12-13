// Original name lists from life.html lines 6219–6221. Independent of lifetime RNG.
const SURNAMES = [
  "王",
  "李",
  "张",
  "刘",
  "陈",
  "杨",
  "赵",
  "黄",
  "周",
  "吴",
  "徐",
  "孙",
  "马",
  "朱",
  "胡",
  "郭",
  "何",
  "林",
  "罗",
  "郑",
];
const MALE_NAMES = [
  "建国",
  "卫东",
  "志强",
  "永强",
  "国强",
  "建军",
  "建华",
  "伟民",
  "文博",
  "浩然",
  "子轩",
  "明轩",
  "俊杰",
  "志远",
  "国安",
  "和平",
];
const FEMALE_NAMES = [
  "秀英",
  "桂英",
  "玉兰",
  "淑华",
  "美玲",
  "丽丽",
  "雅琴",
  "静怡",
  "欣怡",
  "雨桐",
  "诗涵",
  "梦琪",
  "婉婷",
  "思琪",
];
export function newName(previous = "", gender = "") {
  const given =
    gender === "男"
      ? MALE_NAMES
      : gender === "女"
        ? FEMALE_NAMES
        : MALE_NAMES.concat(FEMALE_NAMES);
  const pool = SURNAMES.flatMap((last) =>
    given.map((first) => last + first),
  ).filter((x) => x !== previous);
  return pool[crypto.getRandomValues(new Uint32Array(1))[0] % pool.length];
}
