"""Optional studio pass: python -m scripts.render_lessons (edge-tts and FFmpeg).

Only public-domain passages and the scripted questions are sent to the speech
service. The listening room itself plays static files and never invokes this.
"""
import asyncio
import json
import math
import subprocess
import tempfile
import wave
from array import array
from pathlib import Path

import edge_tts

from backend.lessons import EXCERPTS, build_lessons

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "frontend/public/audio"
RATE = 22050
# Voice, speaking rate (%), pitch offset (Hz). Keep recurring speakers consistent.
CAST = {
    "孔子": ("Yunyang", -18, -8), "旁白": ("Xiaoxiao", -12, -2),
    "子路": ("Yunjian", -5, 0), "冉有": ("Yunxi", -19, 3),
    "公西华": ("Yunxia", -12, -8), "颜渊": ("Yunxi", -13, -4),
    "仲弓": ("Yunjian", -12, -5), "樊迟": ("Yunxia", -10, -9),
    "子游": ("Yunxi", -8, 2), "子夏": ("Yunxia", -7, -6),
    "孟武伯": ("Yunjian", -15, -6), "子贡": ("Yunxi", -6, -3),
    "子张": ("Yunxia", -9, -7), "季康子": ("Yunjian", -15, -9),
    "司马牛": ("Yunjian", -13, 2),
}


def write_lines(path, clips):
    # Render each reply in one take, then cut in the quietest 40 ms near
    # the punctuation. Preserve a little breath on both sides of each cue.
    raw = subprocess.check_output([
        "ffmpeg", "-loglevel", "error", "-i", str(path), "-af",
        "highpass=f=65,loudnorm=I=-19:TP=-2:LRA=7", "-ac", "1", "-ar", str(RATE),
        "-f", "s16le", "-"])
    samples = array("h", raw)
    step = RATE // 100
    energy = [math.sqrt(sum(x*x for x in samples[i:i+step])/step)
              for i in range(0, len(samples), step)]
    active = [i for i, v in enumerate(energy) if v > 100]
    start, stop = active[0], active[-1]+1
    if len(clips) == 2:
        ratio = len(clips[0][1]) / sum(len(line) for _, line in clips)
        center = round(start + ratio * (stop-start))
        radius = round(.16 * (stop-start))
        cut = min(range(center-radius, center+radius),
                  key=lambda i: sum(energy[i-2:i+2]) + abs(center-i)*.4)
        if max(energy[cut-2:cut+2]) > 150:
            raise ValueError(f"Check pause for {clips}: {cut/100:.2f}s")
        bounds = [(start, cut), (cut, stop)]
    else:
        bounds = [(start, stop)]
    for (key, _), (a, b) in zip(clips, bounds, strict=True):
        left = max(a, next(i for i in active if i >= a) - 5)
        right = min(b, next(i for i in reversed(active) if i < b) + 7)
        with wave.open(str(OUT / f"{key}.wav"), "wb") as output:
            output.setparams((1, 2, RATE, 0, "NONE", ""))
            output.writeframes(bytes(900) + samples[left*step:right*step].tobytes() + bytes(1500))


async def render(speaker, text, clips, path, semaphore):
    voice, rate, pitch = CAST[speaker]
    reading = text.replace("内省", "内醒").replace("子帅以正", "子率以正").replace("闻斯行之。公", "闻斯行之。”公")
    async with semaphore:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(reading, "zh-CN-"+voice+"Neural",
                                           rate=f"{rate:+}%", pitch=f"{pitch:+}Hz").save(str(path))
                break
            except Exception:
                if attempt == 2:
                    raise
                await asyncio.sleep(2**attempt)
        if clips:
            write_lines(path, clips)
        else:
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(path),
                            "-af", "loudnorm=I=-19:TP=-2:LRA=7", "-ar", "24000",
                            "-b:a", "64k", str(OUT / path.name)], check=True)
        print(path.name, speaker, text[:14], flush=True)


async def main():
    corpus = json.loads((ROOT / "data/passages.json").read_text(encoding="utf8"))
    lessons = build_lessons({p["id"]: p for p in corpus})
    jobs = {p["id"]: ("旁白", p["text"], None) for p in corpus if p["id"] in EXCERPTS}
    for lesson in lessons:
        for r in lesson["roles"]:
            jobs[r["voice"]] = r["name"], r["line"], [(r["voice"], r["line"])]
            jobs[r["clips"][0][0]] = "孔子", "".join(s for _, s in r["clips"]), r["clips"]
            jobs[r["source"]["id"]] = "旁白", r["source"]["text"], None
    OUT.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory() as temp:
        limit = asyncio.Semaphore(3)
        results = await asyncio.gather(*(render(*job, Path(temp)/f"{key}.mp3", limit)
                                         for key, job in jobs.items()), return_exceptions=True)
        for key, result in zip(jobs, results):
            if result:
                print("Error", key, result)
        if any(results):
            raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
