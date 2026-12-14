import json
import wave

import pytest
from fastapi.testclient import TestClient

from backend.lessons import build_lessons
from backend.main import ROOT, app


@pytest.fixture
def client():
    with TestClient(app) as instance:
        yield instance


def test_listening_only(client):
    assert client.get("/api/health").json() == {"status": "ok", "lessons": 5}
    assert set(client.get("/openapi.json").json()["paths"]) == {"/api/health", "/api/lessons"}
    for url in ("/api/catalog", "/api/passages", "/api/conversations"):
        assert client.get(url).status_code == 404
    assert client.post("/api/chat", json={}).status_code in (404, 405)


def test_excerpt_mismatch_rejected():
    passages = json.loads((ROOT / "data/passages.json").read_text(encoding="utf-8"))
    by_id = {p["id"]: p for p in passages}
    by_id["ly-11-022"]["text"] = "原文已更换"
    with pytest.raises(ValueError, match="ly-11-022"):
        build_lessons(by_id)


def test_lesson_recordings_match_corpus(client):
    passages = json.loads((ROOT / "data/passages.json").read_text(encoding="utf-8"))
    by_id = {p["id"]: p for p in passages}
    lessons = client.get("/api/lessons").json()
    assert [l["title"] for l in lessons] == ["问行", "问仁", "问孝", "问政", "问君子"]
    assert len({r["name"] for l in lessons for r in l["roles"]}) == 13
    voices = set()
    for lesson in lessons:
        assert len(lesson["roles"]) == 3
        assert len({role["choice"] for role in lesson["roles"] if role["choice"]}) == 3
        for role in lesson["roles"]:
            source = role["source"]
            assert source == by_id[source["id"]]
            assert source["source_commit"] in source["source_url"]
            assert role["name"] + role["verb"] in source["text"]
            assert "".join(line for _, line in role["clips"]) in source["text"]
            assert role["voice"] not in voices
            voices.add(role["voice"])
            assert role["line"] == (role["quote"] or role["prompt"])
            assert (ROOT / f"frontend/public/audio/{source['id']}.mp3").stat().st_size > 5000
            for clip in [role["voice"], *(i for i, _ in role["clips"])]:
                with wave.open(str(ROOT / f"frontend/public/audio/{clip}.wav")) as wav:
                    assert wav.getnchannels() == 1 and wav.getframerate() == 22050
                    assert wav.getnframes() > 4000
