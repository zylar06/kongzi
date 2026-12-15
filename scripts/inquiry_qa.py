"""Browser checks with deterministic page fixtures. No paid requests."""
import os
from pathlib import Path
import json

from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
out = root / "artifacts"
out.mkdir(exist_ok=True)
passage = next(r for r in json.loads((root / "data/passages.json").read_text()) if r["id"] == "ly-02-015")
reply = {"answer":"能得其解，亦能言其故乎？",
         "explanation":"你已经有了答案，试着合上电脑，给同学讲清第一步为什么这样做。",
         "follow":"如果合上电脑，你能讲清哪一步？",
         "reading":{"quote":"学而不思则罔，思而不学则殆。","passage":passage}}
requests = []
pending = []


def route(request):
    requests.append(request.request.post_data_json)
    if requests[-1]["question"] == "先等等":
        pending.append(request)
    elif len(requests) == 3:
        request.fulfill(status=502, json={"detail":"测试连接失败"})
    else:
        request.fulfill(json=reply)


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width":1366,"height":768})
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" and "502" not in msg.text else None)
    page.add_init_script("""window.inkUploads = 0;
        const upload = WebGL2RenderingContext.prototype.texSubImage3D;
        WebGL2RenderingContext.prototype.texSubImage3D = function(...args) {
            window.inkUploads++;
            return upload.apply(this, args);
        }""")
    page.route("**/api/inquiry",route)
    base = "http://127.0.0.1:" + os.getenv("QA_PORT", "8000")
    page.goto(base)
    def click(label):
        page.get_by_role("button", name=label, exact=True).click(timeout=4000)
    expect(page.locator(".scroll-stage.ready")).to_be_visible()
    field = page.locator("#own-question")
    expect(field).to_be_focused()
    assert page.evaluate("performance.getEntriesByType('resource').every(x=>!x.name.includes('/audio/')&&!x.name.includes('/api/lessons'))")
    page.wait_for_timeout(1800)
    for width,height in [(1366,768),(1100,768),(1280,720),(1920,1080),(2560,1440),(1440,900)]:
        page.set_viewport_size({"width":width,"height":height})
        page.wait_for_timeout(250)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert page.locator(".examples").evaluate("e=>e.getBoundingClientRect().bottom <= document.querySelector('.inquiry-note').getBoundingClientRect().top")
        assert page.evaluate("""() => [...document.querySelectorAll('button, h1, .inquiry-note, .ask-bar')].every(el => {
          const r=el.getBoundingClientRect();
          return r.right <= innerWidth && r.bottom <= innerHeight && el.scrollWidth <= el.clientWidth+1
        })""")
        page.screenshot(path=out / f"home-{width}.png")
    click("问这句")
    expect(field).to_have_value("「学而不思则罔，思而不学则殆」这句话该怎么理解？")
    field.fill("")
    click("换一组")
    click("问这句")
    expect(field).to_have_value("「君子和而不同，小人同而不和」这句话该怎么理解？")
    field.fill("学而不思则罔思而不学则殆" * 10)
    page.wait_for_timeout(500)
    page.screenshot(path=out / "draft-long.png")
    field.fill("")
    page.locator(".examples > button").nth(1).click()
    expect(field).to_have_value("用 AI 做完作业，讲不出来算学会了吗？")
    page.wait_for_timeout(750)
    page.screenshot(path=out / "ask-open.png")
    assert not requests
    click("问夫子")
    expect(page.get_by_text("直接看完", exact=True)).to_be_visible()
    assert "voice" not in requests[0]
    assert requests[0]["reference"]["id"] == "ly-02-015"
    click("直接看完")
    page.wait_for_timeout(700)
    expect(page.locator(".reflection")).to_contain_text(reply["follow"])
    uploads = page.evaluate("window.inkUploads")
    assert uploads > 0
    click("重放落字")
    expect(page.get_by_text("直接看完", exact=True)).to_be_visible()
    expect(page.get_by_text("重放落字", exact=True)).to_be_visible()
    assert page.evaluate("window.inkUploads") == uploads, "Replaying ink uploaded glyphs again"
    for width,height in [(1366,768),(1100,768),(1280,720),(1920,1080)]:
        page.set_viewport_size({"width":width,"height":height})
        page.wait_for_timeout(250)
        assert page.locator(".ask-bar").evaluate("e=>e.getBoundingClientRect().bottom <= innerHeight")
        page.screenshot(path=out / f"ask-{width}.png")
    click("对照原文")
    expect(page.locator(".reflection")).to_contain_text(reply["reading"]["quote"])
    page.wait_for_timeout(1400)
    page.screenshot(path=out / "source-reading.png")
    click("朗读原文")
    expect(page.get_by_text("停止朗读")).to_be_visible()
    click("回看拟答")
    field=page.locator("#own-question")
    field.fill("我连第一步都不会。")
    field.press("Enter")
    expect(page.locator(".leaf")).to_contain_text("第 2 问")
    assert len(requests[1]["history"])==1 and requests[1]["history"][0]["answer"]==reply["answer"]
    click("上一问")
    expect(page.locator(".question")).to_have_text(requests[0]["question"])
    click("下一问")
    page.set_viewport_size({"width":1280,"height":720})
    field.fill("玉不琢是什么意思？")
    click("追问")
    expect(page.get_by_role("alert")).to_contain_text("测试连接失败")
    expect(field).to_have_value("玉不琢是什么意思？")
    expect(page.locator(".found")).to_contain_text("礼记")
    assert requests[-1]["reference"]["id"] == "lj-01-001"
    page.screenshot(path=out / "ask-local-error.png")
    field.fill("学而不思")
    expect(page.locator(".found")).to_contain_text("为政篇")
    click("展开原文")
    expect(page.get_by_role("dialog")).to_contain_text("思而不学则殆")
    page.keyboard.press("Escape")
    expect(field).to_have_value("学而不思")
    expect(page.locator(".leaf")).to_contain_text("第 2 问")
    assert len(requests) == 3
    click("上一问")
    field.fill("先学哪一步？")
    click("追问")
    expect(page.locator(".leaf")).to_contain_text("第 3 问")
    assert [entry["question"] for entry in requests[-1]["history"]] == [requests[0]["question"]]
    for number in range(4, 7):
        field.fill(f"追问 {number}")
        field.press("Enter")
        expect(page.locator(".leaf")).to_contain_text(f"第 {number} 问")
    assert [entry["question"] for entry in requests[-1]["history"]] == ["先学哪一步？", "追问 4", "追问 5"]
    click("重新问")
    expect(field).to_have_value("")
    field.fill("先等等")
    field.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
    assert not pending
    field.press("Enter")
    expect(page.get_by_role("status")).to_contain_text("思量")
    click("取消")
    pending.pop().fulfill(json=reply)
    expect(field).to_have_value("先等等")
    expect(page.locator(".leaf")).to_have_count(0)
    click("问夫子")
    expect(page.get_by_role("status")).to_contain_text("思量")
    pending.pop().fulfill(json={**reply, "reading":None})
    expect(page.locator(".leaf")).to_contain_text("先等等")
    expect(page.get_by_role("button", name="对照原文")).to_have_count(0)
    page.add_init_script("""const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind,...args){
            return kind === 'webgl2' ? null : original.call(this,kind,...args)
        }""")
    page.reload()
    field.fill("怎样才算学会？")
    click("问夫子")
    expect(page.locator(".paper-copy")).to_contain_text(reply["answer"])
    page.screenshot(path=out / "ask-fallback.png")
    assert requests[-1]["history"] == []
    assert not errors,errors
    print("Inquiry checks passed")
    browser.close()
