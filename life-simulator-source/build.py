#!/usr/bin/env python3
# 人生模拟器 · 唯一构建入口
#
#   python3 build.py            # 打包 + 自检
#   python3 build.py --check    # 只自检（交活之前跑一下）
#
# 规则（也是这个脚本存在的理由）：
#   唯一权威源   life.html
#   唯一产物     life-sim/index.html（目录版）+ life-sim.zip + 人生模拟器_单文件版.html
# 不生成第二份 index.html。以前 dist/index.html 是另一次打包的遗留，
# 结果"改的是 life.html、发出去的是 dist"，两边能差出好几周的功能。
import os, re, base64, zipfile, hashlib, shutil, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "life.html")
OUT_DIR = os.path.join(ROOT, "life-sim")
ZIP_PATH = os.path.join(ROOT, "life-sim.zip")
SINGLE = os.path.join(ROOT, "人生模拟器_单文件版.html")
STALE_DIRS = ["dist"]          # 这几个目录里的 index.html 一律视为陈旧产物

# —— 只该留在本机、绝不进产物的东西 ——
#
# 现在 build() 只拷 life.html + avatars/ + cover.jpg，本来就不会带上 llm/.env.local。
# 但"现在恰好没拷"不是规则。哪天有人往 OUT_DIR 里多放一个目录、或者把 walk 的根
# 从 OUT_DIR 改成 ROOT，Key 就跟着 zip 发出去了，而且没人会发现——zip 里多一个
# 隐藏文件，谁会去看。所以这里写成显式名单，build 时跳过、check 时拦截。
SECRET_NAMES = {".env", ".env.local", ".env.production", ".env.development", ".env.test"}
SECRET_EXTS = {".pem", ".key", ".p12", ".pfx", ".keystore"}
SKIP_DIRS = {"llm", "tests", ".git", ".workbuddy", "_attic", "__pycache__"}
SECRET_TEXT = [
    # 只认"带引号的赋值"和 sk- 形态的串。写成 `= LLM_PROXY_TOKEN` 这种转发赋值
    # 不算泄漏——life.html 里本来就有，误报了反而没人看自检结果。
    (re.compile(r"""LLM_API_KEY\s*=\s*["'][^"']{8,}["']"""), "出现 LLM_API_KEY 明文赋值"),
    (re.compile(r"""LLM_PROXY_TOKEN\s*=\s*["'][^"']{8,}["']"""), "出现 LLM_PROXY_TOKEN 明文赋值"),
    (re.compile(r"\bsk-[A-Za-z0-9_\-]{20,}"), "出现疑似 API Key（sk-…）"),
]


def scan_secrets(text, label):
    """返回 ['label: 命中原因', ...]。text 是 str。"""
    hits = []
    for rx, why in SECRET_TEXT:
        m = rx.search(text)
        if m:
            hits.append("%s %s" % (label, why))
    return hits


def is_secret(rel):
    """rel 是相对项目根的路径。返回 True 表示这个东西不许进产物。"""
    parts = rel.replace("\\", "/").split("/")
    name = parts[-1]
    if name in SECRET_NAMES or name.startswith(".env"):
        return True
    if os.path.splitext(name)[1].lower() in SECRET_EXTS:
        return True
    return any(p in SKIP_DIRS for p in parts[:-1])


def md5(path):
    h = hashlib.md5()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def inline_images(html):
    def data_uri(rel):
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            return None
        ext = os.path.splitext(p)[1].lower().lstrip(".")
        mime = "jpeg" if ext in ("jpg", "jpeg") else ext
        with open(p, "rb") as f:
            return "data:image/%s;base64,%s" % (mime, base64.b64encode(f.read()).decode())

    for m in sorted(set(re.findall(r"avatars/[A-Za-z0-9_\-]+\.(?:jpg|jpeg|png)", html))):
        uri = data_uri(m)
        if uri:
            html = html.replace(m, uri)
    # 场景图（assets/scenes/*.jpg）：不内联的话，单文件版双击打开就是一片渐变底
    for m in sorted(set(re.findall(r"assets/scenes/[A-Za-z0-9_\-]+\.(?:jpg|jpeg|png)", html))):
        uri = data_uri(m)
        if uri:
            html = html.replace(m, uri)
    uri = data_uri("cover.jpg")
    if uri:
        # 源码里是 cover.jpg?v=20261116 这种带版本号的写法，要连查询串一起换掉
        html = re.sub(r"cover\.jpg(\?[A-Za-z0-9=.&_-]*)?", uri, html)
    return html


def build():
    if not os.path.exists(SRC):
        sys.exit("找不到 life.html")
    html = open(SRC, encoding="utf-8").read()

    # 1) 目录版
    os.makedirs(OUT_DIR, exist_ok=True)
    shutil.copyfile(SRC, os.path.join(OUT_DIR, "index.html"))
    for d in ("avatars", "assets"):
        s = os.path.join(ROOT, d)
        t = os.path.join(OUT_DIR, d)
        if os.path.isdir(s):
            if os.path.isdir(t):
                shutil.rmtree(t)
            shutil.copytree(s, t)
    cv = os.path.join(ROOT, "cover.jpg")
    if os.path.exists(cv):
        shutil.copyfile(cv, os.path.join(OUT_DIR, "cover.jpg"))

    # 2) zip
    if os.path.exists(ZIP_PATH):
        os.remove(ZIP_PATH)
    with zipfile.ZipFile(ZIP_PATH, "w", zipfile.ZIP_DEFLATED) as z:
        skipped = []
        for base, _dirs, files in os.walk(OUT_DIR):
            for fn in files:
                full = os.path.join(base, fn)
                rel = os.path.relpath(full, os.path.dirname(OUT_DIR))
                if is_secret(rel):
                    skipped.append(rel)
                    continue
                z.write(full, rel)
        if skipped:
            print("已排除 %d 个不该打包的文件：%s" % (len(skipped), "、".join(skipped[:3])))

    # 3) 单文件版
    single = inline_images(html)
    with open(os.path.join(ROOT, "assets", "dual-core", "review.html"), "rb") as audit_file:
        audit_uri = "data:text/html;base64," + base64.b64encode(audit_file.read()).decode("ascii")
    single = single.replace('href="assets/dual-core/review.html"',
                            'download="历史候选审核.html" href="' + audit_uri + '"')
    open(SINGLE, "w", encoding="utf-8").write(single)
    print("已重建：life-sim/ 、life-sim.zip 、人生模拟器_单文件版.html\n")


def check():
    """产出一致性自检。只要有一条不过就报错退出 —— 免得把旧版本交出去。"""
    errs, warns = [], []
    if not os.path.exists(SRC):
        sys.exit("找不到 life.html")

    src_hash = md5(SRC)
    idx = os.path.join(OUT_DIR, "index.html")

    print("=" * 64)
    print("权威源   life.html                %s  %s 字节" % (src_hash, format(os.path.getsize(SRC), ",")))

    if not os.path.exists(idx):
        errs.append("life-sim/index.html 不存在 —— 先跑 python3 build.py")
    else:
        h = md5(idx)
        same = (h == src_hash)
        print("目录版   life-sim/index.html     %s  %s  %s" % (
            h, format(os.path.getsize(idx), ","), "一致" if same else "★ 与源码不一致"))
        if not same:
            errs.append("life-sim/index.html 与 life.html 不一致")

    if not os.path.exists(SINGLE):
        errs.append("人生模拟器_单文件版.html 不存在")
    else:
        s = open(SINGLE, encoding="utf-8").read()
        print("单文件   人生模拟器_单文件版.html  %s  %s 字节" % (
            md5(SINGLE), format(len(s.encode("utf-8")), ",")))
        # 单文件版里不该再有任何外部图片引用，否则双击打开就是一堆空白头像
        left = re.findall(r"avatars/[A-Za-z0-9_\-]+\.(?:jpg|jpeg|png)", s)
        left += re.findall(r"assets/scenes/[A-Za-z0-9_\-]+\.(?:jpg|jpeg|png)", s)
        left += re.findall(r"cover\.jpg", s)
        if left:
            errs.append("单文件版里还有 %d 处外部图片引用（%s）" % (len(left), "、".join(sorted(set(left))[:3])))
        n_img = s.count("data:image/")
        # 12 头像 + 1 封面 + 5 场景图 = 18
        if n_img < 18:
            errs.append("单文件版只内联了 %d 张图，应该是 18 张（12 头像 + 封面 + 5 场景）" % n_img)

    if not os.path.exists(ZIP_PATH):
        errs.append("life-sim.zip 不存在")
    else:
        with zipfile.ZipFile(ZIP_PATH) as z:
            names = z.namelist()
            inner = [n for n in names if n.endswith("index.html")]
            if not inner:
                errs.append("life-sim.zip 里没有 index.html")
            else:
                zh = hashlib.md5(z.read(inner[0])).hexdigest()
                print("压缩包   life-sim.zip            %s  %s 个文件  %s" % (
                    zh, len(names), "与源码一致" if zh == src_hash else "★ 与源码不一致"))
                if zh != src_hash:
                    errs.append("life-sim.zip 里的 index.html 与源码不一致")

    # —— 密钥泄漏自检 ——
    # 这一项不是"锦上添花"：life.html 是单文件，一旦把 Key 贴进去，产物就是密钥本身。
    leaks = []
    leaks += scan_secrets(open(SRC, encoding="utf-8").read(), "life.html")
    if os.path.exists(SINGLE):
        leaks += scan_secrets(open(SINGLE, encoding="utf-8").read(), "单文件版")
    if os.path.exists(ZIP_PATH):
        with zipfile.ZipFile(ZIP_PATH) as z:
            bad = [n for n in z.namelist() if is_secret(n)]
            if bad:
                errs.append("life-sim.zip 里混进了不该打包的文件：%s" % "、".join(bad[:5]))
            for n in z.namelist():
                if n.endswith(".html"):
                    leaks += scan_secrets(z.read(n).decode("utf-8", "ignore"), "zip:" + n)
    if leaks:
        errs.append("疑似密钥泄漏：%s" % "；".join(sorted(set(leaks))[:5]))
    else:
        print("密钥自检 通过            无 .env / 无 Key 明文 / zip 内无敏感文件")

    # 有没有别的地方又冒出来一份 index.html
    for d in STALE_DIRS:
        if os.path.isdir(os.path.join(ROOT, d)):
            warns.append("发现 %s/ —— 旧产物目录还在，容易和 life.html 走岔；确认不用了请挪走" % d)

    print("=" * 64)
    if errs:
        print("自检未通过：")
        for e in errs:
            print("  ✗ " + e)
        return 1
    for w in warns:
        print("  ! " + w)
    print("自检通过：目录版 / 压缩包 / 单文件版 全部来自 life.html")
    return 0


def main():
    if "--check" in sys.argv[1:]:
        sys.exit(check())
    from sync_dual import sync
    sync()
    build()
    sys.exit(check())


if __name__ == "__main__":
    main()
