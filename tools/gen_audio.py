#!/usr/bin/env python3
"""
Tạo file mp3 giọng neural (Microsoft Edge Neural TTS) cho toàn bộ nội dung nghe, theo đúng accent đề TOEIC:
Mỹ (US), Anh (UK), Úc (AU), Canada (CA). Mỗi người nói trong hội thoại có giọng riêng.

    pip install edge-tts imageio-ffmpeg          # hoặc: pip install --target .pylib edge-tts imageio-ffmpeg
    python3 tools/gen_audio.py                   # tất cả: listening, vocab, speaking
    python3 tools/gen_audio.py listening         # chỉ listening (có thể: vocab, speaking)
    python3 tools/gen_audio.py --force listening # tạo lại kể cả file đã có

Ghi vào JSON: item.audio + item.audio_marks (giây bắt đầu của từng câu → bấm transcript để nghe lại),
word.audio / word.example_audio, speaking *_audio. Chạy lại an toàn: file đã có sẽ bỏ qua.
"""
import asyncio
import hashlib
import io
import json
import os
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import edge_tts
import imageio_ffmpeg

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = Path(__file__).resolve().parent.parent / "public"
DATA = ROOT / "data"
AUDIO = ROOT / "assets" / "audio"
RATE = 24000
FORCE = "--force" in sys.argv
SEM = asyncio.Semaphore(8)

VOICES = {
    "US": {"W": "en-US-JennyNeural", "M": "en-US-GuyNeural", "W2": "en-US-AriaNeural", "M2": "en-US-ChristopherNeural"},
    "UK": {"W": "en-GB-SoniaNeural", "M": "en-GB-RyanNeural", "W2": "en-GB-LibbyNeural", "M2": "en-GB-ThomasNeural"},
    "AU": {"W": "en-AU-NatashaNeural", "M": "en-AU-WilliamNeural", "W2": "en-NZ-MollyNeural", "M2": "en-NZ-MitchellNeural"},
    "CA": {"W": "en-CA-ClaraNeural", "M": "en-CA-LiamNeural", "W2": "en-CA-ClaraNeural", "M2": "en-CA-LiamNeural"},
}
# người nói thứ 2 trong hội thoại thường có accent khác (giống đề thật)
PARTNER = {"US": "UK", "UK": "AU", "AU": "US", "CA": "UK"}
THIRD = {"US": "CA", "UK": "US", "AU": "CA", "CA": "AU"}
LETTERS = "ABCD"


def voice_for(accent, speaker):
    acc = accent if accent in VOICES else "US"
    spk = speaker if speaker in ("W", "M", "W2", "M2") else "W"
    if spk == "M":
        acc = PARTNER[acc]
    elif spk.endswith("2"):
        acc = THIRD[acc]
    return VOICES[acc][spk]


async def tts_wav(text, voice, rate="-4%"):
    """Trả về PCM 16-bit mono 24 kHz."""
    async with SEM:
        for attempt in range(6):
            try:
                buf = b""
                async for chunk in edge_tts.Communicate(text, voice, rate=rate).stream():
                    if chunk["type"] == "audio":
                        buf += chunk["data"]
                if buf:
                    break
            except Exception as e:  # mạng chập chờn → thử lại
                if attempt == 5:
                    raise
                await asyncio.sleep(3 * 2 ** attempt)  # 3, 6, 12, 24, 48 giây
    proc = await asyncio.create_subprocess_exec(FFMPEG, "-loglevel", "error", "-i", "pipe:0", "-f", "s16le", "-ac", "1", "-ar", str(RATE), "pipe:1",
                                                stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    pcm, _ = await proc.communicate(buf)
    return pcm


def silence(sec):
    return b"\x00\x00" * int(RATE * sec)


async def write_mp3(pcm, out: Path):
    out.parent.mkdir(parents=True, exist_ok=True)
    proc = await asyncio.create_subprocess_exec(FFMPEG, "-loglevel", "error", "-y", "-f", "s16le", "-ac", "1", "-ar", str(RATE), "-i", "pipe:0",
                                                "-codec:a", "libmp3lame", "-b:a", "40k", str(out), stdin=subprocess.PIPE)
    await proc.communicate(pcm)


async def render(segments, out: Path):
    """segments: [(text, voice, pause_after_sec)] → mp3, trả về mốc thời gian bắt đầu từng đoạn."""
    pcms = await asyncio.gather(*[tts_wav(t, v) for t, v, _ in segments])
    marks, data, pos = [], bytearray(silence(0.3)), 0.3
    for pcm, (_, _, pause) in zip(pcms, segments):
        marks.append(round(pos, 2))
        data += pcm + silence(pause)
        pos += len(pcm) / 2 / RATE + pause
    await write_mp3(bytes(data), out)
    return marks


def rel(p: Path):
    return str(p.relative_to(ROOT)).replace(os.sep, "/")


def save(path: Path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", "utf-8")


# ---------------- Listening ----------------
def listening_segments(item, part):
    acc = item.get("accent", "US")
    if part == 1:
        v = voice_for(acc, "M" if int(hashlib.md5(item["id"].encode()).hexdigest(), 16) % 2 else "W")
        return [(f"({LETTERS[i]}). {o}", v, 1.1) for i, o in enumerate(item["options"])]
    if part == 2:
        qv = voice_for(acc, "W" if int(hashlib.md5(item["id"].encode()).hexdigest(), 16) % 2 else "M")
        rv = voice_for(PARTNER[acc], "M" if "Jenny" in qv or "Sonia" in qv or "Natasha" in qv or "Clara" in qv else "W")
        return [(item["question"], qv, 1.3)] + [(f"({LETTERS[i]}). {o}", rv, 1.0) for i, o in enumerate(item["options"])]
    if part == 4:
        spk = item["script"][0].get("speaker", "W")  # giọng khớp với "she/he says" trong câu hỏi
        v = VOICES.get(acc, VOICES["US"])[spk]
        return [(l["text"], v, 0.45) for l in item["script"]]
    return [(l["text"], voice_for(acc, l.get("speaker", "W")), 0.5) for l in item["script"]]


async def do_listening():
    skip = set(filter(None, os.environ.get("SKIP", "").split(",")))
    only = set(filter(None, os.environ.get("ONLY", "").split(",")))  # ONLY=p2-a.json: chỉ tạo cho các file này
    for f in sorted((DATA / "listening").glob("*.json")) + sorted((DATA / "exam").glob("*.json")):
        if f.name in skip or (only and f.name not in only):
            continue
        j = json.loads(f.read_text("utf-8"))
        part = j["part"]
        if part > 4:  # data/exam có cả phần đọc
            continue
        jobs = []
        for item in j["items"]:
            out = AUDIO / "listening" / f"{item['id']}.mp3"
            if out.exists() and item.get("audio_marks") and not FORCE:
                item["audio"] = rel(out)
                continue
            jobs.append((item, out))

        async def one(item, out):
            item["audio_marks"] = await render(listening_segments(item, part), out)
            item["audio"] = rel(out)

        for k in range(0, len(jobs), 6):
            await asyncio.gather(*[one(i, o) for i, o in jobs[k:k + 6]])
            save(f, j)  # lưu từng đợt để đứt mạng giữa chừng không mất tiến độ
            print(f"  {f.name}: {min(k + 6, len(jobs))}/{len(jobs)}", flush=True)
        save(f, j)
        print("✓", f.name)


# ---------------- Vocab ----------------
async def do_vocab():
    for f in sorted((DATA / "vocab").glob("*.json")):
        j = json.loads(f.read_text("utf-8"))
        tasks = []
        for i, w in enumerate(j["words"]):
            slug = "".join(c if c.isalnum() else "-" for c in w["word"].lower()).strip("-")
            acc = "US" if i % 2 == 0 else "UK"
            wv, ev = VOICES[acc]["W" if i % 4 < 2 else "M"], VOICES[acc]["M" if i % 4 < 2 else "W"]
            wo = AUDIO / "vocab" / j["id"] / f"{slug}.mp3"
            eo = AUDIO / "vocab" / j["id"] / f"{slug}-ex.mp3"

            async def one(w=w, wo=wo, eo=eo, wv=wv, ev=ev):
                if FORCE or not wo.exists():
                    await write_mp3(await tts_wav(w["word"], wv, "-10%"), wo)
                if FORCE or not eo.exists():
                    await write_mp3(await tts_wav(w["example"], ev), eo)
                w["audio"], w["example_audio"] = rel(wo), rel(eo)
            tasks.append(one())
        await asyncio.gather(*tasks)
        save(f, j)
        print("✓", f.name)


# ---------------- Speaking ----------------
async def do_speaking():
    for f in sorted((DATA / "speaking").glob("*.json")):
        j = json.loads(f.read_text("utf-8"))
        tasks = []
        for n, item in enumerate(j["items"]):
            acc = ["US", "UK", "AU", "CA"][n % 4]
            base = AUDIO / "speaking" / item["id"]

            async def gen(text, out, voice):
                if text and (FORCE or not out.exists()):
                    await write_mp3(await tts_wav(text, voice), out)
                return rel(out) if text else None

            async def one(item=item, acc=acc, base=base):
                if item.get("prompt") and j["id"] in ("read-aloud", "express-opinion", "respond-questions", "respond-info"):
                    item["prompt_audio"] = await gen(item["prompt"], base / "prompt.mp3", VOICES[acc]["W"])
                if item.get("sample"):
                    item["sample_audio"] = await gen(item["sample"], base / "sample.mp3", VOICES[acc]["M"])
                for k, q in enumerate(item.get("sub_questions") or []):
                    q["q_audio"] = await gen(q.get("q"), base / f"q{k + 1}.mp3", VOICES[acc]["W"])
                    if q.get("sample"):
                        q["sample_audio"] = await gen(q["sample"], base / f"q{k + 1}-sample.mp3", VOICES[acc]["M"])
            tasks.append(one())
        await asyncio.gather(*tasks)
        save(f, j)
        print("✓", f.name)


async def main():
    what = [a for a in sys.argv[1:] if not a.startswith("--")] or ["listening", "vocab", "speaking"]
    for w in what:
        print("==>", w)
        await {"listening": do_listening, "vocab": do_vocab, "speaking": do_speaking}[w]()


if __name__ == "__main__":
    asyncio.run(main())
