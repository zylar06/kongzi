"""Serve the desktop inquiry app and its optional online interpretation."""
import json
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from .inquiry import Inquiry, interpret

ROOT = Path(__file__).resolve().parents[1]


def reading_list(by_id, excerpts):
    readings = []
    for item in excerpts:
        passage = by_id[item["id"]]
        quote = item["quote"]
        if not quote or quote not in passage["text"]:
            raise ValueError(f"引文与底本不符 {passage['id']}")
        readings.append((passage, quote))
    return readings


@asynccontextmanager
async def lifespan(app: FastAPI):
    corpus = json.loads((ROOT / "data/passages.json").read_text(encoding="utf-8"))
    app.state.by_id = {p["id"]: p for p in corpus}
    excerpts = json.loads((ROOT / "data/excerpts.json").read_text(encoding="utf-8"))
    app.state.readings = reading_list(app.state.by_id, excerpts)
    yield


app = FastAPI(title="孔子问答", lifespan=lifespan)


@app.get("/api/health")
def health():
    return {"status": "ok", "readings": len(app.state.readings)}


@app.post("/api/inquiry")
async def inquiry(item: Inquiry):
    return await interpret(item, app.state.readings, app.state.by_id)


dist = ROOT / "frontend/dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
