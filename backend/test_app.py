import json

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.main import ROOT, app, reading_list


@pytest.fixture
def client():
    with TestClient(app) as instance:
        yield instance


def test_endpoints(client):
    assert client.get("/api/health").json() == {"status": "ok", "readings": 29}
    assert set(client.get("/openapi.json").json()["paths"]) == {"/api/health", "/api/inquiry"}
    assert client.get("/api/lessons").status_code == 404


def test_excerpt_mismatch_rejected():
    with pytest.raises(ValueError, match="ly-11-022"):
        reading_list({"ly-11-022": {"id": "ly-11-022", "text": "已更换"}},
                     [{"id": "ly-11-022", "quote": "闻斯行之。"}])


def test_reading_library(client):
    assert len(app.state.readings) == 29
    ids = {p["id"] for p, _ in app.state.readings}
    assert len(ids) == 27
    assert ids == {p.stem for p in (ROOT / "frontend/public/audio").glob("*.mp3")}
    for passage, quote in app.state.readings:
        assert quote in passage["text"]
        assert (ROOT / f"frontend/public/audio/{passage['id']}.mp3").stat().st_size > 5000


def test_inquiry_requires_configuration_and_valid_input(client, monkeypatch):
    monkeypatch.setenv("DEEPSEEK_API_KEY", "")
    assert client.post("/api/inquiry", json={"question":"如何知新？"}).status_code == 503
    for data in ({"question":" "}, {"question":"长"*121}, {"history":[{}]*4}):
        assert client.post("/api/inquiry", json={"question":"如何知新？",**data}).status_code == 422
    for key, offset in [("none", 0), ("ly-02-015", -1), ("ly-02-015", 501)]:
        assert client.post("/api/inquiry", json={"question":"这句呢？",
                           "reference":{"id":key,"start":offset}}).status_code == 422


def test_opening_greetings_work_without_model(client, monkeypatch):
    monkeypatch.setenv("DEEPSEEK_API_KEY", "")
    for greeting in ("你好啊", "你好！", "夫子，您好！", "老师好", "Hi"):
        response = client.post("/api/inquiry", json={"question": greeting})
        assert response.status_code == 200
        result = response.json()
        assert result["answer"] == "相见甚欢，请坐共谈。"
        reading = result["reading"]
        assert reading["quote"] == "有朋自远方来，不亦乐乎？"
        assert reading["quote"] in reading["passage"]["text"]
    for question in ("你好啊，怎么才能学好？", "你好是什么意思？", "好"):
        assert client.post("/api/inquiry", json={"question": question}).status_code == 503
    previous = {"question": "请问", "answer": "欲问何事？", "follow": "想说什么？"}
    assert client.post("/api/inquiry", json={"question": "你好啊", "history": [previous]}).status_code == 503


def test_short_reply_and_optional_citation_do_not_need_regeneration(client, monkeypatch):
    monkeypatch.setenv("DEEPSEEK_API_KEY", "test-key")
    calls = 0
    page = {"answer": "汝来何为？言其志。", "explanation": "白" * 48, "follow": "想聊些什么？"}

    async def post(self, url, **kwargs):
        nonlocal calls
        calls += 1
        content = "```json\n" + json.dumps(page, ensure_ascii=False) + "\n```"
        return httpx.Response(200, request=httpx.Request("POST", url),
                              json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    for i, number in enumerate((None, "没有", True, "1"), 1):
        if number is not None:
            page["reading"] = number
        response = client.post("/api/inquiry", json={"question": "夫子，我想请教您。"})
        assert response.status_code == 200 and calls == i
        assert response.json()["answer"] == page["answer"]
        assert response.json()["explanation"] == page["explanation"]
        assert bool(response.json()["reading"]) == (number == "1")


def test_malformed_reply_retries_once_and_reports_model_error(client, monkeypatch):
    monkeypatch.setenv("DEEPSEEK_API_KEY", "test-key")
    contents = iter([None, "invalid"])

    async def post(self, url, **kwargs):
        return httpx.Response(200, request=httpx.Request("POST", url),
                              json={"choices": [{"message": {"content": next(contents)}}]})

    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    response = client.post("/api/inquiry", json={"question": "怎么学习？"})
    assert response.status_code == 502
    assert "模型" in response.json()["detail"] and "竹简" not in response.json()["detail"]
    assert list(contents) == []


def test_selected_text_is_local_and_request_scoped(client, monkeypatch):
    monkeypatch.setenv("DEEPSEEK_API_KEY", "test-key")
    passage = app.state.by_id["lj-01-001"]
    quote = "玉不琢，不成器，人不学，不知道。"
    reference = {"id":passage["id"], "start":passage["text"].index("人不学")}

    async def post(self, url, **kwargs):
        payload = json.loads(kwargs["json"]["messages"][-1]["content"])
        assert payload["候选引文"]["30"] == "当前查阅 · 《礼记》学记 · " + quote
        page = {"answer":"学而有思，方能明理。","explanation":"学习要思考。","follow":"试过了吗？","reading":30}
        return httpx.Response(200, request=httpx.Request("POST", url),
                              json={"choices":[{"message":{"content":json.dumps(page)}}]})

    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    response = client.post("/api/inquiry", json={"question":"人不学是什么意思？","reference":reference})
    assert response.json()["reading"] == {"passage":passage,"quote":quote}
    assert len(app.state.readings) == 29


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
        assert set(payload) == {"学生此刻说", "候选引文", "最近对话"}
        assert payload["学生此刻说"] == "我怕出错。"
        return httpx.Response(status, request=httpx.Request("POST", url),
                              json={"choices":[{"message":{"content":json.dumps(page)}}]})

    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    def send():
        item = {"question":"我怕出错。","history":[previous]}
        return client.post("/api/inquiry",json=item)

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
