"""用家人的音色给故事配音。全部在本机算，声音不上传。

准备：录音/妈妈.m4a、录音/爸爸.m4a，各 15 到 20 秒（只有一个人也行，另一个人的角色由他代念）。
用法：F:/tts/venv/Scripts/python.exe ios/tools/voice.py 拔萝卜 --name 朵朵
结果：原型/拔萝卜配音.js，打开 原型/拔萝卜.html 就会用上。录音和配音都不进 git。
"""
import argparse, base64, json, re, subprocess, sys, tempfile, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MODEL = "F:/tts/model/Qwen3-TTS-12Hz-1.7B-Base"
DAD = {"grandpa", "dog"}  # 这些角色用爸爸的声音，其余用妈妈的
RATE = 24000


def run(*args, **kw):
    return subprocess.run(args, check=True, capture_output=True, **kw).stdout


def lines(story, name):
    """从网页里取出每一句，返回 [(键, 角色, 语言, 文字)]。"""
    code = """
const s=require('fs').readFileSync(process.argv[1],'utf8'),CAST={name:process.argv[2]};
const cut=(a,b)=>{const i=s.indexOf(a);return s.slice(i,s.indexOf(b,i)+b.length)};
const L=new Function('CAST',cut('const L={','\\n};')+';return L')(CAST),W=new Function(cut('const WORDS={','};')+';return WORDS')();
const v=x=>typeof x==='function'?x():x,o=[];
for(const k in L)for(const [n,g] of [[1,'zh'],[2,'en']])o.push([g+':'+k,L[k][0],g,v(L[k][n])]);
for(const k in W){o.push(['zh:w-'+k,'narr','zh',k==='girl'?CAST.name:W[k][0]]);o.push(['en:w-'+k,'narr','en',W[k][1]])}
console.log(JSON.stringify(o))"""
    page = ROOT / "原型" / f"{story}.html"
    return json.loads(run("node", "-e", code, str(page), name).decode("utf-8"))


def samples(folder):
    """找到每个人的录音，转成 24 kHz 单声道，再听写出说的是什么。"""
    import soundfile as sf
    from faster_whisper import WhisperModel
    ears = WhisperModel("small", device="cpu", compute_type="int8")
    people = {}
    for who in ("妈妈", "爸爸"):
        found = [p for p in folder.glob(who + ".*") if p.suffix.lower() in {".m4a", ".mp3", ".wav", ".aac"}]
        if not found:
            continue
        wav = Path(tempfile.mkdtemp()) / "ref.wav"
        run("ffmpeg", "-y", "-i", str(found[0]), "-ac", "1", "-ar", str(RATE), "-af",
            "silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-20", "-t", "30", str(wav))
        audio, rate = sf.read(wav)
        text = "".join(s.text for s in ears.transcribe(str(wav), language="zh", initial_prompt="以下是普通话，带标点。")[0])
        print(f"{who}：{len(audio) / rate:.1f} 秒，听到的是：{text}")
        if len(audio) / rate < 3:
            sys.exit(f"{who}的录音太短，至少要 3 秒")
        people[who] = (audio, rate, text)
    if not people:
        sys.exit(f"{folder} 里没有 妈妈 或 爸爸 的录音")
    return people


def mp3(audio, rate):
    import soundfile as sf
    with tempfile.TemporaryDirectory() as tmp:
        src, out = Path(tmp) / "a.wav", Path(tmp) / "a.mp3"
        sf.write(src, audio, rate)
        # 去掉头尾空白，每句音量调到一样
        trim = "silenceremove=start_periods=1:start_threshold=-48dB"
        run("ffmpeg", "-y", "-i", str(src), "-af", f"{trim},areverse,{trim},areverse,apad=pad_dur=0.12,loudnorm=I=-17",
            "-ar", "24000", "-b:a", "48k", str(out))
        return out.read_bytes()


def main():
    ask = argparse.ArgumentParser()
    ask.add_argument("story")
    ask.add_argument("--name", default="朵朵")
    ask.add_argument("--samples", type=Path, default=ROOT / "录音")
    ask.add_argument("--out", type=Path)
    ask.add_argument("--only", help="只生成键里含这段文字的句子，试音用")
    a = ask.parse_args()
    import torch
    from qwen_tts import Qwen3TTSModel
    todo = [t for t in lines(a.story, a.name) if not a.only or re.search(a.only, t[0])]
    people = samples(a.samples)
    began = time.time()
    model = Qwen3TTSModel.from_pretrained(MODEL, device_map="cuda:0", dtype=torch.bfloat16, attn_implementation="sdpa")
    print(f"模型读好了，{time.time() - began:.0f} 秒")
    pack, seconds, began = {}, 0.0, time.time()
    for who, (audio, rate, text) in people.items():
        prompt = model.create_voice_clone_prompt(ref_audio=(audio, rate), ref_text=text, x_vector_only_mode=False)
        mine = [t for t in todo if len(people) == 1 or (t[1] in DAD) == (who == "爸爸")]
        for i in range(0, len(mine), 6):
            part = mine[i:i + 6]
            wavs, sr = model.generate_voice_clone(
                text=[re.sub("[“”]", "", t[3]) for t in part],
                language=["Chinese" if t[2] == "zh" else "English" for t in part], voice_clone_prompt=prompt)
            for t, wav in zip(part, wavs):
                seconds += len(wav) / sr
                pack[t[0]] = base64.b64encode(mp3(wav, sr)).decode()
        print(f"{who}：{len(mine)} 句")
    out = a.out or ROOT / "原型" / f"{a.story}配音.js"
    out.write_text("window.FAMILY=" + json.dumps(pack) + ";\n", encoding="utf-8")
    print(f"共 {len(pack)} 句，{seconds:.0f} 秒声音，合成用了 {time.time() - began:.0f} 秒，"
          f"显存最高 {torch.cuda.max_memory_allocated() / 1e9:.1f} GB，文件 {out.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
