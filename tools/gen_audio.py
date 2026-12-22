#!/usr/bin/env python3
"""
(Tùy chọn) Tạo file mp3 cho Listening bằng edge-tts, ghi đường dẫn vào trường "audio" của từng item.
Không bắt buộc: nếu không có file audio, app tự đọc bằng Text-to-Speech của trình duyệt.

    pip install edge-tts
    python3 tools/gen_audio.py            # tạo cho tất cả part
    python3 tools/gen_audio.py 3 4        # chỉ part 3, 4
"""
import asyncio
import json
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent / "public"
VOICES = {
    "US": {"W": "en-US-JennyNeural", "M": "en-US-GuyNeural", "W2": "en-US-AriaNeural", "M2": "en-US-DavisNeural"},
    "UK": {"W": "en-GB-SoniaNeural", "M": "en-GB-RyanNeural", "W2": "en-GB-LibbyNeural", "M2": "en-GB-ThomasNeural"},
    "AU": {"W": "en-AU-NatashaNeural", "M": "en-AU-WilliamNeural", "W2": "en-AU-NatashaNeural", "M2": "en-AU-WilliamNeural"},
    "CA": {"W": "en-CA-ClaraNeural", "M": "en-CA-LiamNeural", "W2": "en-CA-ClaraNeural", "M2": "en-CA-LiamNeural"},
}
LETTERS = "ABCD"


def segments(item, part):
    acc = item.get("accent", "US")
    if part == 1:
        return [(acc, "M", f"({LETTERS[i]}) {o}") for i, o in enumerate(item["options"])]
    if part == 2:
        other = "UK" if acc == "US" else "US"
        return [(acc, "W", item["question"])] + [(other, "M", f"({LETTERS[i]}) {o}") for i, o in enumerate(item["options"])]
    return [(acc, l.get("speaker", "W"), l["text"]) for l in item["script"]]


async def synth(segs, out: Path):
    data = b""
    for acc, spk, text in segs:
        voice = VOICES.get(acc, VOICES["US"]).get(spk, VOICES["US"]["W"])
        async for chunk in edge_tts.Communicate(text, voice, rate="-5%").stream():
            if chunk["type"] == "audio":
                data += chunk["data"]
    out.write_bytes(data)


async def main(parts):
    for part in parts:
        f = ROOT / "data" / "listening" / f"part{part}.json"
        if not f.exists():
            continue
        j = json.loads(f.read_text("utf-8"))
        outdir = ROOT / "assets" / "audio" / f"part{part}"
        outdir.mkdir(parents=True, exist_ok=True)
        for item in j["items"]:
            out = outdir / f"{item['id']}.mp3"
            if not out.exists():
                print("→", out.relative_to(ROOT))
                await synth(segments(item, part), out)
            item["audio"] = f"assets/audio/part{part}/{item['id']}.mp3"
        f.write_text(json.dumps(j, ensure_ascii=False, indent=2) + "\n", "utf-8")


if __name__ == "__main__":
    asyncio.run(main([int(x) for x in sys.argv[1:]] or [1, 2, 3, 4]))
