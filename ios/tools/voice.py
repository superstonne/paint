"""配音：英语游戏和小画家的朗读，全部用火山语音提前念好，装进 App，孩子听的时候不联网。

用法：F:/tts/venv/Scripts/python.exe ios/tools/voice.py 英语       英语游戏，结果在 原型/英语/voice.js
      F:/tts/venv/Scripts/python.exe ios/tools/voice.py 小画家     App 朗读，结果在 Resources/voices
只念没念过、台词改过、换了音色或念得不对的。加 --redo "小狗|爷爷" 重念文字里含这些词的。
火山的密钥由 opus-video/llm-explained/tts_volc.py 读取，这里不经手；发出去的只有台词。
"""
import argparse, base64, difflib, hashlib, json, re, subprocess, sys, tempfile, time, uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "ios" / "XiaoHuaJia"
VOLC = ROOT.parent / "opus-video" / "llm-explained"
NARRATOR, TEACHER = "zh_male_tiancaitongsheng_uranus_bigtts", "zh_female_yingyujiaoxue_uranus_bigtts"  # 天才童声、Tina 老师
DACEY, TIM = "en_female_dacey_uranus_bigtts", "en_male_tim_uranus_bigtts"
# 角色 -> {语言: (音色, 升降调的倍数)}
CAST = {
    "narr": {"zh": (NARRATOR, 1), "en": (TEACHER, 1)},
    # 英语游戏里的四个声音，每个词固定用其中一个
    "fish": {"en": (DACEY, 1.3)},
    "car": {"en": (TIM, 1.08)},
    "cat": {"en": (DACEY, 1.14)},
    "flower": {"en": (DACEY, 1.22)},
}
ENGLISH = ROOT / "原型" / "英语"


def run(*args):
    return subprocess.run(args, check=True, capture_output=True).stdout


# ---------- 要念什么：[(键, 角色, 语言, 文字)] ----------

def english_lines():
    """lines.js 里的每一句英文，加上一直点不对时才用的中文。"""
    code = """const s=require('fs').readFileSync(process.argv[1],'utf8');console.log(JSON.stringify(new Function(s+`;const o=[];for(const k in LINES){const [w,zh,en]=LINES[k];o.push(['en:'+k,w,'en',en]);if(HELP.test(k))o.push(['zh:'+k,w,'zh',zh])}return o`)()))"""
    lines = json.loads(run("node", "-e", code, str(ENGLISH / "lines.js")).decode("utf-8"))
    return [(key, [CAST[who if lang == "en" else "narr"][lang]], lang, text) for key, who, lang, text in lines]


def app_lines():
    """小画家会念的每一句。写法要和 Speech.swift 里一致，测试会检查有没有漏。"""
    def swift(name):
        return (APP / name).read_text("utf-8")

    def spoken(page):  # 和 Page.spokenName 一样
        if page["id"] == "bary":
            return "众爪龙"
        words = page["name"].split()
        return "".join(words[1:]) if len(words) > 1 and words[0].isdigit() else "，".join(words)

    def names(text, enum):
        body = text[text.index(f"enum {enum}:"):]
        return re.findall(r'return "([^"]+)"', body[:body.index("\n}")])

    content = json.loads((APP / "Resources" / "content.json").read_text("utf-8"))
    pictures = json.loads((APP / "Resources" / "raster-pages.json").read_text("utf-8"))
    pages, speech = swift("Pages.swift"), swift("Speech.swift")
    colors = re.findall(r'\.init\(name: "([^"]+)", hex:', pages)
    said = [spoken(p) for p in content["pages"] + pictures]
    said += [c["name"] for c in content["categories"]] + [s["name"] for s in content["stickers"] if not s.get("icon")]
    said += [c if c.endswith("色") else c + "色" for c in colors]
    said += [f"{n}的颜色" for n in re.findall(r'\.init\(id: "\w+", name: "([^"]+)", colors', pages)]
    said += names(swift("PaperEngine.swift"), "Tool") + names(swift("MagicPen.swift"), "MagicKind")
    said += re.findall(r'case \w+ = "([^"]+)"', speech) + list("一二三四五六七八九十")
    # 涂能玩英语的画时，颜色和画的名字念英文，键前面加 en:
    words = json.loads(run("node", "-e", "const s=require('fs').readFileSync(process.argv[1],'utf8');console.log(JSON.stringify(new Function(s+';return [...HUES.map(h=>h.en),...Object.keys(NOUNS)]')()))", str(ENGLISH / "lines.js")).decode("utf-8"))
    return [(t, [CAST["narr"]["zh"]], "zh", t) for t in dict.fromkeys(said)] + [("en:" + w, [CAST["narr"]["en"]], "en", w) for w in dict.fromkeys(words)] + meadow_lines(words)


def meadow_lines(words):
    """“我的世界”里的听音找画：Where is the cat? / It's a cat! / 小猫在哪儿？和英语游戏里是同样的句子，念过的直接拿来。"""
    keys = {kind + w.replace(" ", "-", 1) for w in words for kind in ("en:find-", "en:its-", "zh:find-")}
    return [t for t in english_lines() if t[0] in keys]


# ---------- 念 ----------

def synth(text, speaker, tts):
    """返回 24 kHz 的声音。网络偶尔出错，多试几次。"""
    import httpx, numpy
    body = {"user": {"uid": "paint"}, "req_params": {"text": text, "speaker": speaker, "sample_rate": 24000, "audio_params": {
        "format": "pcm", "speech_rate": 0, "loudness_rate": 0}}}
    for attempt in range(4):
        try:
            head = {"Content-Type": "application/json", **tts.auth(), "X-Api-Resource-Id": tts.RESOURCE, "X-Api-Request-Id": str(uuid.uuid4())}
            pcm = []
            with httpx.Client(timeout=httpx.Timeout(60, connect=20)) as web, web.stream("POST", tts.ENDPOINT, headers=head, json=body) as reply:
                reply.raise_for_status()
                for line in reply.iter_lines():
                    if line.startswith("data:"):
                        part = json.loads(line[5:])
                        if part.get("code", 0) not in (0, 20000000):
                            raise RuntimeError(f"{part.get('code')} {part.get('message', '')}")
                        pcm.append(base64.b64decode(part.get("data") or ""))
            if sum(map(len, pcm)) > 2400:
                return numpy.frombuffer(b"".join(pcm), dtype="<i2").astype("float32") / 32768
            raise RuntimeError("没有声音")
        except Exception as error:
            if attempt == 3:
                raise RuntimeError(f"“{text}”念不出来：{error}") from None
            time.sleep(1.5 * 2 ** attempt)


def polish(clips, rate, out):
    """合成一条 mp3：升降调、去掉头尾空白、音量调齐。多条就叠在一起。"""
    import soundfile as sf
    trim = "silenceremove=start_periods=1:start_threshold=-46dB"
    with tempfile.TemporaryDirectory() as tmp:
        args, chain = [], ""
        for i, (wav, pitch) in enumerate(clips):
            path = Path(tmp) / f"{i}.wav"
            sf.write(path, wav, rate)
            args += ["-i", str(path)]
            chain += (f"[{i}]{trim},areverse,{trim},areverse,asetrate={int(rate * pitch)},aresample={rate},"
                      f"atempo={1 / pitch:.4f}[a{i}];")
        names = "".join(f"[a{i}]" for i in range(len(clips)))
        chain += f"{names}amix=inputs={len(clips)}:normalize=0,volume={1 / len(clips) ** .5:.2f},loudnorm=I=-17:TP=-1.5,apad=pad_dur=0.1"
        run("ffmpeg", "-y", *args, "-filter_complex", chain, "-ar", "24000", "-ac", "1", "-b:a", "48k", str(out))


# ---------- 核对 ----------

def plain(text, lang):
    text = re.sub(r"[^\u4e00-\u9fa5A-Za-z]", " ", text).lower()
    if lang == "en":
        return text.split()
    from pypinyin import lazy_pinyin  # 同音字算对：听写常把“它”写成“他”
    return lazy_pinyin(text.replace(" ", ""))


def likeness(path, lang, text, ears):
    hint = text if len(plain(text, lang)) <= 3 else "以下是普通话。" if lang == "zh" else "A story for little children."
    heard = "".join(x.text for x in ears.transcribe(str(path), language=lang, initial_prompt=hint)[0]).strip()
    return difflib.SequenceMatcher(None, plain(text, lang), plain(heard, lang)).ratio(), heard


def ears():
    """听写用显卡，cuDNN 的库借 torch 带的那份。"""
    import importlib.util, os
    libs = os.path.join(os.path.dirname(importlib.util.find_spec("torch").origin), "lib")
    os.add_dll_directory(libs)
    os.environ["PATH"] = libs + os.pathsep + os.environ["PATH"]
    from faster_whisper import WhisperModel
    return WhisperModel("medium", device="cuda", compute_type="float16", local_files_only=True)


def main():
    ask = argparse.ArgumentParser()
    ask.add_argument("what")
    ask.add_argument("--redo")
    ask.add_argument("--tries", type=int, default=2)
    a = ask.parse_args()
    sys.path.insert(0, str(VOLC))
    sys.dont_write_bytecode = True
    import tts_volc
    is_app = a.what == "小画家"
    if not is_app and a.what != "英语":
        raise SystemExit("只有两种：英语、小画家")
    lines = app_lines() if is_app else english_lines()
    # 每句的声音存在这里，文件名由文字和音色决定；换了台词或音色，自然就是新的一句
    shelf = ROOT / "ios" / "tools" / "voices" / a.what
    shelf.mkdir(parents=True, exist_ok=True)
    book = shelf / "scores.json"
    scores = json.loads(book.read_text("utf-8")) if book.exists() else {}
    other = shelf.parent / ("英语" if is_app else "小画家") / "scores.json"
    known = json.loads(other.read_text("utf-8")) if other.exists() else {}

    def name(line):
        return hashlib.sha1(json.dumps([line[3], line[1]], ensure_ascii=False).encode()).hexdigest()[:16]

    def clean(text):
        return re.sub("[“”]", "", text)

    def speak(line):
        path = shelf / f"{name(line)}.mp3"
        draft = shelf / f"{name(line)}.new.mp3"
        polish([(synth(clean(line[3]), speaker, tts_volc), pitch) for speaker, pitch in line[1]], 24000, draft)
        return line, path, draft

    for key in {name(t) for t in lines} - scores.keys():  # 另一边念过同一句，就不再花钱念
        if key in known and (other.parent / f"{key}.mp3").exists():
            (shelf / f"{key}.mp3").write_bytes((other.parent / f"{key}.mp3").read_bytes())
            scores[key] = known[key]

    if a.redo:
        for line in lines:
            if re.search(a.redo, line[3]):
                scores.pop(name(line), None)
    began, quick = time.time(), None
    for attempt in range(a.tries):
        left = [t for t in lines if scores.get(name(t), [0])[0] < .99 or not (shelf / f"{name(t)}.mp3").exists()]
        left = list({name(t): t for t in left}.values())
        print(f"第 {attempt + 1} 遍，要念 {len(left)} 句（一共 {len(lines)} 句）", flush=True)
        if not left:
            break
        quick = quick or ears()
        with ThreadPoolExecutor(6) as pool:
            made = list(pool.map(speak, left))

            def check(item):
                line, path, draft = item
                return (*item, *likeness(draft, line[2], line[3], quick))

        with ThreadPoolExecutor(1) as pool:  # 显卡一次听一句
            checked = list(pool.map(check, made))
        for line, path, draft, score, heard in checked:
            if score >= scores.get(path.stem, [-1])[0] or not path.exists():
                draft.replace(path)
                scores[path.stem] = [round(score, 2), line[3], heard]
            else:
                draft.unlink()
        book.write_text(json.dumps(scores, ensure_ascii=False, indent=1), "utf-8")
        print(f"    用时 {time.time() - began:.0f} 秒", flush=True)

    used = {name(t) for t in lines}
    for old in shelf.glob("*.mp3"):
        if old.stem not in used:
            old.unlink()
    scores = {k: v for k, v in scores.items() if k in used}
    book.write_text(json.dumps(scores, ensure_ascii=False, indent=1), "utf-8")
    if is_app:
        out = APP / "Resources" / "voices"
        out.mkdir(exist_ok=True)
        for old in out.glob("*.mp3"):
            if old.stem not in used:
                old.unlink()
        for key in used:
            (out / f"{key}.mp3").write_bytes((shelf / f"{key}.mp3").read_bytes())
        index = {t[0]: {"file": f"{name(t)}.mp3", "size": (shelf / f"{name(t)}.mp3").stat().st_size} for t in lines}
        (out / "voices.json").write_text(json.dumps(index, ensure_ascii=False, indent=1, sort_keys=True) + "\n", "utf-8", newline="\n")
        size = sum(f.stat().st_size for f in out.iterdir())
    else:
        pack = {t[0]: base64.b64encode((shelf / f"{name(t)}.mp3").read_bytes()).decode() for t in lines}
        target = ENGLISH / "voice.js"
        target.write_text("window.VOICE=" + json.dumps(pack) + ";\n", "utf-8", newline="\n")
        size = target.stat().st_size
    doubtful = sorted((v for v in scores.values() if v[0] < .99), key=lambda v: v[0])
    for score, text, heard in doubtful:
        print(f"可疑 {score:.2f} | {text} | 听到：{heard}")
    print(f"好了：{len(lines)} 句，{len(doubtful)} 句可疑，{size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
