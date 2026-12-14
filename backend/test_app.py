import json
import wave

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.lessons import build_lessons
from backend.main import ROOT, app


@pytest.fixture
def client():
    with TestClient(app) as instance:
        yield instance


def test_listening_endpoints(client):
    assert client.get("/api/health").json() == {"status": "ok", "lessons": 5}
    assert set(client.get("/openapi.json").json()["paths"]) == {"/api/health", "/api/lessons", "/api/inquiry"}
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


def test_reading_library(client):
    assert len(app.state.readings) == 29
    for passage, quote in app.state.readings:
        assert quote in passage["text"]
        assert (ROOT / f"frontend/public/audio/{passage['id']}.mp3").stat().st_size > 5000


def test_inquiry_requires_configuration_and_valid_input(client, monkeypatch):
    monkeypatch.setenv("DEEPSEEK_API_KEY", "")
    assert client.post("/api/inquiry", json={"question":"如何知新？","voice":0}).status_code == 503
    for data in ({"voice":-2}, {"question":" "}, {"question":"长"*121}, {"history":[{}]*4}):
        assert client.post("/api/inquiry", json={"question":"如何知新？","voice":0,**data}).status_code == 422


def test_inquiry_follows_up_and_only_quotes_local_text(client, monkeypatch):
    monkeypatch.setenv("DEEPSEEK_API_KEY", "test-key")
    monkeypatch.setenv("DEEPSEEK_BASE_URL", "https://example.test/v1/")
    previous = {"question":"我总不敢开口。","answer":"先试一句。","follow":"你担心什么？"}
    page = {"answer":"先试于友，而后言于众。","explanation":"先讲给朋友听，再试着当众说。","follow":"想请谁帮你？","reading":1,
            "quote":"不存在的引文"}
    status = 200

    async def post(self, url, **kwargs):
        assert url == "https://example.test/v1/chat/completions"
        payload = json.loads(kwargs["json"]["messages"][-1]["content"])
        assert payload["最近对话"] == [previous]
        assert "子路" in payload["刚才听到的课"]
        assert payload["学生此刻说"] == "我怕出错。"
        return httpx.Response(status, request=httpx.Request("POST", url),
                              json={"choices":[{"message":{"content":json.dumps(page)}}]})

    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    def send():
        return client.post("/api/inquiry",json={"question":"我怕出错。","voice":0,"history":[previous]})

    response = send()
    assert response.status_code == 200
    assert response.json()["reading"]["quote"] == "有父兄在，如之何其闻斯行之？"
    assert "test-key" not in response.text
    page["reading"] = 499
    assert send().json()["reading"] is None
    page["answer"] = "字"*97
    assert send().status_code == 502
    status = 402
    assert "余额不足" in send().json()["detail"]
