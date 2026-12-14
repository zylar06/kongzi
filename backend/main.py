"""Serve the PC listening room and its curated Analects excerpts."""
import json
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from .inquiry import Inquiry, interpret
from .lessons import build_lessons, reading_list

ROOT = Path(__file__).resolve().parents[1]


@asynccontextmanager
async def lifespan(app: FastAPI):
    corpus = json.loads((ROOT / "data/passages.json").read_text(encoding="utf-8"))
    by_id = {p["id"]: p for p in corpus}
    app.state.lessons = build_lessons(by_id)
    app.state.readings = reading_list(app.state.lessons, by_id)
    yield


app = FastAPI(title="孔子问答 · 孔门听讲", lifespan=lifespan)


@app.get("/api/health")
def health():
    return {"status": "ok", "lessons": len(app.state.lessons)}


@app.get("/api/lessons")
def lessons():
    return app.state.lessons


@app.post("/api/inquiry")
async def inquiry(item: Inquiry):
    return await interpret(item, app.state.lessons, app.state.readings)


dist = ROOT / "frontend/dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
