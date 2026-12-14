"""Browser checks with deterministic page fixtures. No paid requests."""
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


def route(request):
    requests.append(request.request.post_data_json)
    if len(requests) == 3:
        request.fulfill(status=502, json={"detail":"测试连接失败"})
    else:
        request.fulfill(json=reply)


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width":1366,"height":768})
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.route("**/api/inquiry",route)
    page.goto("http://127.0.0.1:8000")
    def click(label):
        page.get_by_role("button", name=label, exact=True).click(timeout=4000)
    expect(page.locator(".scroll-stage.ready")).to_be_visible()
    page.wait_for_timeout(1100)
    page.screenshot(path=out / "ask-start.png")
    click("我来问")
    expect(page.locator(".scroll-stage.ready")).to_be_visible()
    page.wait_for_timeout(1200)
    page.screenshot(path=out / "ask-open.png")
    page.locator(".examples button").last.click()
    click("问夫子")
    expect(page.get_by_text("直接看完", exact=True)).to_be_visible()
    page.wait_for_timeout(1200)
    click("直接看完")
    expect(page.locator(".reflection")).to_contain_text(reply["follow"])
    for width,height in [(1366,768),(1100,768),(1280,720),(1920,1080)]:
        page.set_viewport_size({"width":width,"height":height})
        page.wait_for_timeout(250)
        assert page.locator(".ask-bar").evaluate("e=>e.getBoundingClientRect().bottom <= innerHeight")
        page.screenshot(path=out / f"ask-{width}.png")
    click("对照原文")
    expect(page.locator(".reflection")).to_contain_text(reply["reading"]["quote"])
    click("朗读原文")
    expect(page.get_by_text("停止朗读")).to_be_visible()
    click("回看拟答")
    field=page.locator("#own-question")
    field.fill("我连第一步都不会。")
    field.press("Enter")
    expect(page.locator(".leaf")).to_contain_text("第 2 问")
    assert len(requests[1]["history"])==1 and requests[1]["history"][0]["answer"]==reply["answer"]
    field.fill("接下来呢？")
    click("追问")
    expect(page.get_by_role("alert")).to_contain_text("测试连接失败")
    expect(field).to_have_value("接下来呢？")
    click("重新问")
    expect(field).to_have_value("")
    click("返回听讲")
    expect(page.locator(".listen")).to_be_enabled()
    page.add_init_script("""const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind,...args){
            return kind === 'webgl2' ? null : original.call(this,kind,...args)
        }""")
    page.reload()
    click("我来问")
    field.fill("怎样才算学会？")
    click("问夫子")
    expect(page.locator(".paper-copy")).to_contain_text(reply["answer"])
    assert requests[-1]["history"] == []
    assert not errors,errors
    print("Inquiry checks passed")
    browser.close()
