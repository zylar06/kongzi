"""Local listening, signal controls, source dialog and API isolation."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out = Path(__file__).resolve().parents[1] / "artifacts"
out.mkdir(exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True, args=[
        "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream",
        "--use-file-for-fake-audio-capture=" + str(out.parent / "frontend/public/audio/2.wav"),
    ])
    page = browser.new_page(reduced_motion="reduce")
    page.set_default_timeout(5500)
    page.on("pageerror", lambda err: print(err))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    requests = []
    page.on("request", lambda r: requests.append(r.url) if "/api/" in r.url else None)
    page.goto("http://127.0.0.1:8000")
    def button(name):
        return page.get_by_role("button", name=name, exact=True)
    def slider(name, value):
        page.get_by_role("slider", name=name).evaluate("""(el, v) => {
            el.value=v; el.dispatchEvent(new Event('input', {bubbles:true}))
        }""", value)
    expect(button("听问答")).to_be_enabled()
    for w, h in [(1100, 768), (1440, 900), (1920, 1080), (1280, 800)]:
        page.set_viewport_size({"width": w, "height": h})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert page.locator(".transport").evaluate("e=>e.getBoundingClientRect().bottom <= innerHeight")
        if w == 1280:
            page.screenshot(path=out / "listening.png")
    button("听问答").click()
    page.wait_for_function("document.querySelector('.reply .recite')?.textContent.includes('有父兄在')", timeout=8000)
    button("暂停").click()
    button("音画实验").click()
    expect(page.locator(".graph i").first).to_be_visible()
    page.wait_for_function("document.querySelector('.print canvas').getContext('2d').getImageData(0,0,1,1).data[3]===255")
    page.screenshot(path=out / "experiment.png")
    before = page.locator(".print canvas").evaluate("c=>c.toDataURL().length")
    slider("边缘阈值", "300")
    assert page.locator(".print canvas").evaluate("c=>c.toDataURL().length") != before
    before = float(page.locator(".graph input").get_attribute("max"))
    slider("分句间隔", "1000")
    assert abs(float(page.locator(".graph input").get_attribute("max")) - before - 1.28) < .001
    stats = page.locator(".metrics strong").last
    initial = stats.text_content()
    slider("弱音阈值", "-12")
    expect(stats).not_to_have_text(initial)
    button("收起实验").click()
    button("我来配音").click()
    expect(page.get_by_role("dialog")).to_contain_text("有父兄在")
    page.screenshot(path=out / "studio.png")
    button("为子路配音").click()
    expect(button("结束录音")).to_be_visible()
    expect(page.locator(".graph.live")).to_be_visible()
    page.wait_for_function("""() => {
      const d=document.querySelector('.live path')?.getAttribute('d') ?? ''
      return [...d.matchAll(/v([.0-9]+)/g)].filter(m=>Number(m[1])>10).length > 6
    }""")
    page.wait_for_timeout(850)
    page.screenshot(path=out / "voice-live.png")
    button("结束录音").click()
    expect(button("恢复示范音")).to_be_visible()
    button("重新配音").click()
    button("为夫子配音").click()
    expect(page.locator(".reply")).to_contain_text("夫子 · 有父兄在")
    page.wait_for_timeout(1600)
    button("结束录音").click()
    expect(page.locator(".credits")).to_contain_text("现场配音 ·")
    button("听问答").click()
    slider("问答播放进度", "100")
    expect(page.locator(".reply")).to_contain_text("如之何其闻斯行之")
    button("公西华").click()
    expect(button("恢复示范音")).to_have_count(0)
    button("冉有").click()
    expect(button("恢复示范音")).to_be_visible()
    button("听问答").click()
    expect(button("暂停")).to_be_visible()
    expect(page.locator(".time")).not_to_contain_text("0.0 /")
    button("暂停").click()
    button("猜一猜").click()
    button("立即去做").click()
    expect(page.locator('.feedback')).to_contain_text("猜中了")
    button("恢复示范音").click()
    expect(button("听问答")).to_be_enabled()
    button("听问答").click()
    expect(button("再听一遍")).to_be_visible()
    expect(page.locator(".reply")).to_contain_text("闻斯行之")
    button("对照三段答语").click()
    expect(page.locator(".parallels button")).to_have_count(3)
    for index, line in enumerate(["有父兄在，如之何其闻斯行之？", "闻斯行之。", "求也退，故进之；由也兼人，故退之。"]):
        page.locator(".parallels button").nth(index).click()
        expect(page.locator("dialog mark")).to_have_text(line)
        expect(page.locator("dialog .original")).to_contain_text("闻斯行之。”公西华曰")
        if index == 1:
            page.screenshot(path=out / "source-highlight.png")
        page.keyboard.press("Escape")
        expect(page.get_by_role("dialog")).to_have_count(0)
    button("收起解读").click()
    button("子路").click()
    button("恢复示范音").click()
    button("猜一猜").click()
    expect(page.locator('.choices')).to_be_visible()
    page.wait_for_timeout(250)
    page.screenshot(path=out / "predict.png")
    button("立即去做").click()
    expect(page.locator(".reply")).to_contain_text("你选了")
    expect(page.locator(".feedback")).to_have_count(0)
    expect(page.locator(".feedback")).to_contain_text("先问父兄")
    button("暂停").click()
    page.screenshot(path=out / "predict-reveal.png")
    slider("问答播放进度", "0")
    expect(page.locator(".feedback")).to_have_count(0)
    slider("问答播放进度", "3")
    button("换冉有来问").click()
    expect(button("冉有")).to_have_attribute("aria-pressed", "true")
    expect(page.locator(".feedback")).to_have_count(0)
    button("猜一猜").click()
    button("取消猜答").click()
    expect(page.locator('.choices')).to_have_count(0)
    page.set_viewport_size({"width":1100,"height":768})
    for lesson in page.request.get("http://127.0.0.1:8000/api/lessons").json():
        button(lesson["title"]).click()
        button("连听三人").click()
        expect(button("暂停")).to_be_visible()
        button("暂停").click()
        markers = page.locator(".track-name")
        expect(markers).to_have_count(3)
        duration = float(page.locator(".graph input").get_attribute("max"))
        for i, role in enumerate(lesson["roles"]):
            t = markers.nth(i).evaluate("e=>parseFloat(e.style.left)") * duration / 100
            slider("问答播放进度", str(t + .12))
            expect(button(role["name"])).to_have_attribute("aria-pressed", "true")
            expect(page.locator(".modern")).to_have_text(role["prompt"])
            if i == 2 and lesson["title"] == "问行":
                page.wait_for_timeout(200)
                page.screenshot(path=out / "third.png")
        slider("问答播放进度", str(duration - .05))
        expect(page.locator(".reply")).to_contain_text(lesson["roles"][-1]["clips"][-1][1])
        button("退出连听").click()
        for r in lesson["roles"]:
            name = r["name"]
            button(name).click()
            expect(button("听问答")).to_be_enabled()
            button("猜一猜").click()
            expect(page.locator(".choices button:not(.text-button)")).to_have_count(3)
            button(r["choice"]).click()
            slider("问答播放进度", "100")
            expect(page.locator(".feedback")).to_contain_text("猜中了")
            expect(page.locator(".reply")).to_contain_text("子曰")
            assert page.locator(".transport").evaluate("e=>e.getBoundingClientRect().bottom <= innerHeight")
            page.locator(".chapter-source").click()
            expect(page.locator("dialog mark")).to_have_text("".join(line for _,line in r["clips"]))
            button("朗读原文").click()
            expect(button("停止朗读")).to_be_visible()
            page.keyboard.press("Escape")
            expect(page.get_by_role("dialog")).to_have_count(0)
            expect(button(name)).to_have_attribute("aria-pressed", "true")
    for name in ["向夫子追问", "问答书房", "典籍文库", "问学记录"]:
        expect(page.get_by_text(name)).to_have_count(0)
    assert requests == ["http://127.0.0.1:8000/api/lessons"], requests
    button("全屏听讲").click()
    button("退出全屏").click()
    expect(button("全屏听讲")).to_be_visible()
    assert not errors, errors
    print("Listening room QA passed")
    browser.close()
