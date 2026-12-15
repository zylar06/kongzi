"""Optional studio pass for the prerecorded chapters. Requires edge-tts and FFmpeg."""
import asyncio
import json
import subprocess
import tempfile
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "frontend/public/audio"


async def render(passage, folder, limit):
    path = folder / f"{passage['id']}.mp3"
    reading = (passage["text"].replace("内省", "内醒").replace("子帅以正", "子率以正")
               .replace("闻斯行之。公", "闻斯行之。”公"))
    async with limit:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(reading, "zh-CN-XiaoxiaoNeural",
                                           rate="-12%", pitch="-2Hz").save(str(path))
                break
            except Exception:
                if attempt == 2:
                    raise
                await asyncio.sleep(2**attempt)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(path),
                        "-af", "loudnorm=I=-19:TP=-2:LRA=7", "-ar", "24000",
                        "-b:a", "64k", str(OUT / path.name)], check=True)
        print(path.name, flush=True)


async def main():
    corpus = json.loads((ROOT / "data/passages.json").read_text(encoding="utf8"))
    excerpts = json.loads((ROOT / "data/excerpts.json").read_text(encoding="utf8"))
    ids = {r["id"] for r in excerpts}
    OUT.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory() as temp:
        limit = asyncio.Semaphore(3)
        await asyncio.gather(*(render(p, Path(temp), limit) for p in corpus if p["id"] in ids))


if __name__ == "__main__":
    asyncio.run(main())
