"""配音：故事书和小画家的朗读，全部用火山语音提前念好，装进 App，孩子听的时候不联网。

用法：F:/tts/venv/Scripts/python.exe ios/tools/voice.py 故事       所有故事书，结果在 原型/听故事/*-voice.js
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
    "grandpa": {"zh": ("zh_male_yuanboxiaoshu_uranus_bigtts", .86), "en": (TIM, .86)},
    "grandma": {"zh": ("zh_female_popo_uranus_bigtts", 1), "en": (DACEY, .86)},
    "girl": {"zh": ("zh_female_mengyatou_uranus_bigtts", 1), "en": (DACEY, 1.16)},
    "dog": {"zh": ("zh_male_liangsangmengzai_uranus_bigtts", 1), "en": (TIM, 1.08)},
    "cat": {"zh": ("zh_female_mizai_uranus_bigtts", 1), "en": (DACEY, 1.1)},
    "mouse": {"zh": ("zh_male_naiqimengwa_uranus_bigtts", 1), "en": (DACEY, 1.32)},
}
STORIES = ROOT / "原型" / "听故事"


def run(*args):
    return subprocess.run(args, check=True, capture_output=True).stdout


# ---------- 要念什么：[(键, 角色, 语言, 文字)] ----------

def story_lines():
    """每本书里写的话，加上公用的颜色名。键是 书/语言:编号；谁说的已经换成 [(音色, 升降调)]。"""
    code = r"""
const fs=require('fs'),path=require('path'),dir=process.argv[1],read=n=>fs.readFileSync(path.join(dir,n),'utf8').replace(/\r\n/g,'\n');
/* 书文件只是往 BOOKS 里放东西，用到的画图函数在这里都是空的 */
const nothing=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k===Symbol.iterator?function*(){}:nothing,apply:()=>nothing,construct:()=>nothing,set:()=>true}),BOOKS=[];
const room=new Proxy({BOOKS},{has:(t,k)=>typeof k==='string',get:(t,k)=>k===Symbol.unscopables?undefined:k in t?t[k]:k in globalThis?globalThis[k]:nothing});
const names=[...read('index.html').matchAll(/<script src="([a-z0-9-]+)\.js"/g)].map(m=>m[1]).filter(n=>!['engine','base-voice','shelf'].includes(n)&&fs.existsSync(path.join(dir,n+'.js')));
for(const n of names)new Function('room','with(room){'+read(n+'.js')+'}')(room);
const e=read('engine.js'),part=(a,b)=>{const i=e.indexOf('\n'+a);return e.slice(i,e.indexOf(b,i)+b.length)},out=[];
const {LINES0,BOXES,EN_COLORS}=new Function(part('const LINES0={','\n};')+part('const BOXES=','\n')+part('const EN_COLORS=','\n')+';return{LINES0,BOXES,EN_COLORS}')();
const put=(book,k,who,zh,en)=>{zh&&out.push([book+'/zh:'+k,who,'zh',zh,{}]);en&&out.push([book+'/en:'+k,who,'en',en,{}])};
for(const k in LINES0)put('base',k,...LINES0[k]);
BOXES.forEach(([n,l],i)=>{put('base','box-'+i,'narr',n+'的颜色');l.forEach(([c,h],j)=>put('base','c-'+h.slice(1),'narr',c.endsWith('色')?c:c+'色',i?null:EN_COLORS[j]))});
for(const b of BOOKS){for(const k in b.lines)put(b.id,k,...b.lines[k]);for(const k in b.words)put(b.id,'w-'+k,'narr',...b.words[k]);out.filter(x=>x[0].startsWith(b.id+'/')).forEach(x=>x[4]=b.voices||{})}
console.log(JSON.stringify(out))"""

    def role(who, lang, borrowed):
        if who in borrowed:
            (speaker, pitch), bend = CAST[borrowed[who][0]][lang], borrowed[who][1]
            return speaker, round(pitch * bend, 3)
        return CAST[who][lang]

    lines = json.loads(run("node", "-e", code, str(STORIES)).decode("utf-8"))
    return [(key, [role(w, lang, borrowed) for w in who.split("+")], lang, text) for key, who, lang, text, borrowed in lines]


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
    return [(t, [CAST["narr"]["zh"]], "zh", t) for t in dict.fromkeys(said)]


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


def main():
    ask = argparse.ArgumentParser()
    ask.add_argument("what")
    ask.add_argument("--redo")
    ask.add_argument("--tries", type=int, default=3)
    a = ask.parse_args()
    sys.path.insert(0, str(VOLC))
    sys.dont_write_bytecode = True
    import tts_volc
    from faster_whisper import WhisperModel
    is_app = a.what == "小画家"
    if not is_app and a.what != "故事":
        raise SystemExit("只有两种：故事、小画家")
    lines = app_lines() if is_app else story_lines()
    # 每句的声音存在这里，文件名由文字和音色决定；换了台词或音色，自然就是新的一句
    shelf = ROOT / "ios" / "tools" / "voices" / a.what
    shelf.mkdir(parents=True, exist_ok=True)
    book = shelf / "scores.json"
    scores = json.loads(book.read_text("utf-8")) if book.exists() else {}

    def name(line):
        return hashlib.sha1(json.dumps([line[3], line[1]], ensure_ascii=False).encode()).hexdigest()[:16]

    def clean(text):
        return re.sub("[“”]", "", text)

    def speak(line):
        path = shelf / f"{name(line)}.mp3"
        draft = shelf / f"{name(line)}.new.mp3"
        polish([(synth(clean(line[3]), speaker, tts_volc), pitch) for speaker, pitch in line[1]], 24000, draft)
        return line, path, draft

    if a.redo:
        for line in lines:
            if re.search(a.redo, line[3]):
                scores.pop(name(line), None)
    began, quick, careful = time.time(), None, None
    for attempt in range(a.tries):
        left = [t for t in lines if scores.get(name(t), [0])[0] < .99 or not (shelf / f"{name(t)}.mp3").exists()]
        left = list({name(t): t for t in left}.values())
        print(f"第 {attempt + 1} 遍，要念 {len(left)} 句（一共 {len(lines)} 句）", flush=True)
        if not left:
            break
        quick = quick or WhisperModel("small", device="cpu", compute_type="int8", local_files_only=True, cpu_threads=4, num_workers=4)
        with ThreadPoolExecutor(4) as pool:
            made = list(pool.map(speak, left))

            def check(item):
                line, path, draft = item
                return (*item, *likeness(draft, line[2], line[3], quick))

            checked = list(pool.map(check, made))
            doubt = [x for x in checked if x[3] < .99]
            if doubt:  # 小模型听不准的，换大一点的再听
                careful = careful or WhisperModel("medium", device="cpu", compute_type="int8", local_files_only=True, cpu_threads=4, num_workers=4)
                again = {x[1]: likeness(x[2], x[0][2], x[0][3], careful) for x in doubt}
                checked = [(*x[:3], *max((x[3:5], again[x[1]]), key=lambda s: s[0])) if x[1] in again else x for x in checked]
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
        size = 0
        for book in dict.fromkeys(t[0].split("/")[0] for t in lines):  # 每本书一个文件，打开那本才读
            pack = {t[0].split("/")[1]: base64.b64encode((shelf / f"{name(t)}.mp3").read_bytes()).decode() for t in lines if t[0].startswith(book + "/")}
            target = STORIES / f"{book}-voice.js"
            target.write_text(f"VOICES[{json.dumps(book)}]=" + json.dumps(pack) + ";\n", "utf-8", newline="\n")
            size += target.stat().st_size
    doubtful = sorted((v for v in scores.values() if v[0] < .99), key=lambda v: v[0])
    for score, text, heard in doubtful:
        print(f"可疑 {score:.2f} | {text} | 听到：{heard}")
    print(f"好了：{len(lines)} 句，{len(doubtful)} 句可疑，{size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
