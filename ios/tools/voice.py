"""给故事书配音。用 Qwen3-TTS 自带的现成音色，在本机显卡上算，不联网。

用法：F:/tts/venv/Scripts/python.exe ios/tools/voice.py 拔萝卜
      只做没配过、原文改过、或念得不对的句子。加 --only "zh:c3|en:w-dog" 重做其中几句
结果：原型/拔萝卜配音.js，打开 原型/拔萝卜.html 就会用上。
每句念完都用语音识别听写一遍，和原文对不上就重念，最后列出仍然可疑的句子。
"""
import argparse, base64, difflib, json, re, subprocess, tempfile, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MODEL = "F:/tts/model/Qwen3-TTS-12Hz-1.7B-CustomVoice"
TELL = "用温柔、亲切、有起伏的语气，像在给四岁的小朋友讲睡前故事，语速稍慢。"
ASK = "用亲切、鼓励、带着笑意的语气，邀请四岁的小朋友一起玩，语速稍慢。"
# 角色 -> {语言: (音色, 语气, 升降调的倍数)}
CAST = {
    "narr": {"zh": ("Serena", TELL, 1), "en": ("Aiden", "Warm, gentle storyteller reading to a four-year-old. Slow and clear.", 1)},
    "ask": {"zh": ("Serena", ASK, 1), "en": ("Aiden", "Cheerful and encouraging, talking to a four-year-old. Slow and clear.", 1)},
    "word": {"zh": ("Serena", "清楚、亲切地念出这个词，语速稍慢。", 1), "en": ("Aiden", "Say this word clearly and warmly, slowly, for a child who is learning it.", 1)},
    "grandpa": {"zh": ("Uncle_Fu", "慈祥的老爷爷，乐呵呵地喊人，声音洪亮。", 1), "en": ("Ryan", "A kind, jolly old grandpa calling out.", .88)},
    "grandma": {"zh": ("Serena", "慈祥的老奶奶，热情地招呼孩子，声音稍微苍老。", .92), "en": ("Serena", "A kind old grandma calling out warmly.", .92)},
    "girl": {"zh": ("Vivian", "活泼可爱的小女孩，兴奋地大声喊。", 1.14), "en": ("Vivian", "A lively little girl calling out with excitement.", 1.14)},
    "dog": {"zh": ("Dylan", "憨厚热情的小狗，兴奋地喊。", 1.06), "en": ("Aiden", "A friendly, goofy dog calling out with excitement.", 1.06)},
    "cat": {"zh": ("Vivian", "娇滴滴的小猫，撒娇地喊。", 1.08), "en": ("Vivian", "A sweet, playful cat calling out.", 1.08)},
    "mouse": {"zh": ("Vivian", "小小的老鼠，奶声奶气，很有决心。", 1.3), "en": ("Vivian", "A tiny, brave little mouse.", 1.3)},
}
CHORUS = ("grandpa", "grandma", "girl")  # “嘿哟嘿哟”大家一起喊


def run(*args):
    return subprocess.run(args, check=True, capture_output=True).stdout


def lines(story):
    """从网页里取出每一句：[(键, 角色, 语言, 文字)]。"""
    code = """
const s=require('fs').readFileSync(process.argv[1],'utf8'),cut=(a,b)=>{const i=s.indexOf(a);return s.slice(i,s.indexOf(b,i)+b.length)};
const get=(n,e)=>new Function(cut('\\nconst '+n+'={',e)+';return '+n)(),L=get('L','\\n};'),A=get('ASK','};'),W=get('WORDS','};'),o=[];
for(const k in L){o.push(['zh:'+k,L[k][0],'zh',L[k][1]],['en:'+k,L[k][0],'en',L[k][2]])}
for(const k in A)o.push(['zh:ask-'+k,'ask','zh',A[k][0]],['en:ask-'+k,'ask','en',A[k][1]]);
for(const k in W)o.push(['zh:w-'+k,'word','zh',W[k][0]],['en:w-'+k,'word','en',W[k][1]]);
console.log(JSON.stringify(o))"""
    return json.loads(run("node", "-e", code, str(ROOT / "原型" / f"{story}.html")).decode("utf-8"))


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
        chain += f"{names}amix=inputs={len(clips)}:normalize=0,loudnorm=I=-17:TP=-1.5,apad=pad_dur=0.1"
        run("ffmpeg", "-y", *args, "-filter_complex", chain, "-ar", "24000", "-ac", "1", "-b:a", "56k", str(out))


def plain(text, lang):
    text = re.sub(r"[^\u4e00-\u9fa5A-Za-z]", " ", text).lower()
    if lang == "en":
        return text.split()
    from pypinyin import lazy_pinyin  # 同音字算对：听写常把“它”写成“他”
    return lazy_pinyin(text.replace(" ", ""))


def load(target):
    """返回 {键: 声音}、{键: [原文, 听写得分]}。"""
    if not target.exists():
        return {}, {}
    got = [json.loads(x.split("=", 1)[1].rstrip(";")) for x in target.read_text("utf-8").splitlines() if "=" in x]
    return got[0], got[1] if len(got) > 1 else {}


def store(target, pack, notes):
    dump = lambda x: json.dumps(x, ensure_ascii=False)
    target.write_text(f"window.FAMILY={dump(pack)};\nwindow.FAMILY_NOTES={dump(notes)};\n", encoding="utf-8", newline="\n")


def main():
    ask = argparse.ArgumentParser()
    ask.add_argument("story")
    ask.add_argument("--only")
    ask.add_argument("--tries", type=int, default=4)
    ask.add_argument("--keep", type=Path, help="另存每句的 mp3，方便试听")
    a = ask.parse_args()
    import torch
    from faster_whisper import WhisperModel
    from qwen_tts import Qwen3TTSModel
    target = ROOT / "原型" / f"{a.story}配音.js"
    pack, notes = load(target)
    everything = lines(a.story)
    known = {t[0]: t[3] for t in everything}
    # 删掉不用的；原文改过的要重念；没检查过的先听一遍
    pack = {k: v for k, v in pack.items() if k in known and notes.get(k, [known[k]])[0] == known[k]}
    notes = {k: v for k, v in notes.items() if k in pack}
    ears = WhisperModel("medium", device="cpu", compute_type="int8", local_files_only=True, cpu_threads=4, num_workers=4)
    work = a.keep or Path(tempfile.mkdtemp())
    work.mkdir(parents=True, exist_ok=True)
    began, spoken, best = time.time(), 0.0, {}

    def judge(path, lang, text):
        """听写一遍，返回 (和原文有多像, 文件, 原文, 听到的, 秒数)。"""
        hint = "以下是普通话。" if lang == "zh" else "Turnip, grandpa, grandma."
        heard = "".join(x.text for x in ears.transcribe(str(path), language=lang, initial_prompt=hint)[0]).strip()
        want, got = plain(text, lang), plain(heard, lang)
        score = difflib.SequenceMatcher(None, want, got).ratio()
        seconds = float(run("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)))
        if seconds > 1.2 + len(want) * (.5 if lang == "zh" else .75):  # 拖太长多半是多念了东西
            score -= .3
        return score, path, text, heard, seconds

    def recheck(t):
        path = work / (re.sub(r"\W", "_", t[0]) + "_old.mp3")
        path.write_bytes(base64.b64decode(pack[t[0]]))
        return t[0], judge(path, t[2], t[3])

    with ThreadPoolExecutor(4) as pool:
        for key, found in pool.map(recheck, [t for t in everything if t[0] in pack and t[0] not in notes]):
            best[key], notes[key] = found, [known[key], round(found[0], 2)]
    todo = [t for t in everything if (re.search(a.only, t[0]) if a.only else notes.get(t[0], ["", 0])[1] < .99)]
    print(f"一共 {len(everything)} 句，要念 {len(todo)} 句，检查旧的用了 {time.time() - began:.0f} 秒", flush=True)
    if not todo:
        store(target, pack, notes)
        return
    model = Qwen3TTSModel.from_pretrained(MODEL, device_map="cuda:0", dtype=torch.bfloat16, attn_implementation="sdpa")
    if a.only:
        best = {}
    for attempt in range(a.tries):
        left = [t for t in todo if best.get(t[0], (0,))[0] < .99]
        if not left:
            break
        jobs = [(t, who) for t in left for who in (CHORUS if t[1] == "all" else (t[1],))]
        clips = {}
        for i in range(0, len(jobs), 12):
            part = jobs[i:i + 12]
            roles = [CAST[who][t[2]] for t, who in part]
            wavs, rate = model.generate_custom_voice(
                text=[re.sub("[“”]", "", t[3]) for t, _ in part], speaker=[r[0] for r in roles],
                language=["Chinese" if t[2] == "zh" else "English" for t, _ in part], instruct=[r[1] for r in roles])
            for (t, _), r, wav in zip(part, roles, wavs):
                clips.setdefault(t[0], []).append((wav, r[2]))
                spoken += len(wav) / rate
        def listen(t):
            path = work / (re.sub(r"\W", "_", t[0]) + f"_{attempt}.mp3")
            polish(clips[t[0]], rate, path)
            return t[0], judge(path, t[2], t[3])

        with ThreadPoolExecutor(4) as pool:  # 四句同时查
            for key, found in pool.map(listen, left):
                if found[0] > best.get(key, (-1,))[0]:
                    best[key] = found
        for t in todo:  # 每一遍都存，中途停了也不白做
            if t[0] in best:
                pack[t[0]] = base64.b64encode(best[t[0]][1].read_bytes()).decode()
                notes[t[0]] = [t[3], round(best[t[0]][0], 2)]
        store(target, pack, notes)
        print(f"第 {attempt + 1} 遍：{len(left)} 句，用时 {time.time() - began:.0f} 秒", flush=True)
    doubtful = [(k, *v) for k, v in best.items() if v[0] < .99]
    for key, score, _, text, heard, seconds in sorted(doubtful, key=lambda d: d[1]):
        print(f"可疑 {score:.2f} {key} {seconds:.1f}秒 | {text} | 听到：{heard}")
    print(f"念了 {len(todo)} 句，其中 {len(doubtful)} 句可疑；一共生成 {spoken:.0f} 秒声音，"
          f"显存最高 {torch.cuda.max_memory_allocated() / 1e9:.1f} GB，文件 {target.stat().st_size / 1e6:.1f} MB，"
          f"还缺 {len(set(known) - set(pack))} 句")


if __name__ == "__main__":
    main()
