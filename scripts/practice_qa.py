"""Exercise the local desktop slip activities with real pointer, keyboard and WebGL input."""
import os
import re
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

base = "http://127.0.0.1:" + os.getenv("QA_PORT", "8000")
out = Path(__file__).resolve().parents[1] / "artifacts"
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width":1366,"height":768}, reduced_motion="reduce")
    page.set_default_timeout(4500)
    failures = []

    def local_only(route):
        target = urlparse(route.request.url)
        if target.hostname != "127.0.0.1" or target.path.startswith("/api/"):
            failures.append(target.path)
            route.abort()
        else:
            route.continue_()

    page.route("**/*", local_only)
    page.on("pageerror", lambda err: failures.append(str(err)))
    page.on("console", lambda msg: failures.append(msg.text) if msg.type == "error" else None)
    page.goto(base)
    canvas = page.locator(".ready canvas")
    desk = page.locator(".practice")
    field = page.locator("#own-question")

    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    def frame():
        page.evaluate("new Promise(done => requestAnimationFrame(()=>requestAnimationFrame(done)))")

    def words():
        return canvas.get_attribute("aria-description").split("，", 1)[1].split("、")

    def pos(slot, total):
        # Project the front plane of the rack using the same perspective as the page.
        box = canvas.bounding_box()
        w, h = box["width"], box["height"]
        distance = max(11.25, 15.2*h/w) / 1.046
        unit = h / (.611 * (distance - .4))
        return (box["x"] + w/2 + ((total-1)/2-slot)*min(1.62, 5.04/total)*unit, box["y"] + .445*h)

    def check_bounds():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert page.locator(".practice .writing-desk").evaluate(
            "e=>e.getBoundingClientRect().bottom <= document.querySelector('.practice .inquiry-note').getBoundingClientRect().top+1")
        assert page.locator(".view-tools").evaluate("e=>e.getBoundingClientRect().bottom<=innerHeight")

    expect(canvas).to_be_visible()
    original = canvas.element_handle()
    # At the initial desktop size, the first character is on the right-hand slip.
    frame()
    page.mouse.dblclick(1000, 285)
    page.wait_for_timeout(380)
    expect(desk).to_have_count(0)
    page.mouse.move(1000, 285)
    page.mouse.down()
    page.mouse.move(1060, 305, steps=6)
    page.mouse.move(1000, 285, steps=6)
    page.mouse.up()
    page.wait_for_timeout(380)
    expect(desk).to_have_count(0)
    canvas.press("Home")
    frame()
    page.mouse.click(1000, 285)
    expect(desk).to_contain_text("只学不思考")
    click("返回提问")
    click("翻简释义")
    frame()
    before = canvas.screenshot()
    page.mouse.click(*pos(0, 4))
    expect(desk).to_contain_text("只学不思考")
    frame()
    assert words()[0] == "只学不思考"
    assert canvas.screenshot() != before
    page.screenshot(path=out/"practice-flip.png")
    page.mouse.click(*pos(0, 4))
    assert words()[0] == "学而不思"
    canvas.press("Home")
    canvas.press("ArrowLeft")
    expect(page.locator(".slip-status")).to_contain_text("第 2 片，则罔")
    canvas.press("Enter")
    assert words()[1] == "就会迷惑"
    click("全部翻回")
    assert words()[1] == "则罔"
    page.keyboard.press("Escape")
    expect(field).to_be_focused()

    draft = "朋友做错了事，我该不该直说？"
    field.fill(draft)
    click("抽简选择")
    frame()
    assert words() == ["我还没开口", "他愿意听", "他不愿听劝"]
    page.mouse.click(*pos(2, 3))
    expect(desk).to_contain_text("既已说清你的担心")
    expect(desk).to_contain_text("停止朗读")
    assert words()[2] == "不可则止"
    page.screenshot(path=out/"practice-choice.png")
    click("停止朗读")
    for width, height in [(1100,720),(1280,720),(1366,768),(1920,1080),(1440,900)]:
        page.set_viewport_size(dict(width=width, height=height))
        frame()
        check_bounds()
        if width == 1100:
            page.screenshot(path=out/"practice-small.png")
    page.mouse.click(*pos(0, 3))
    expect(desk).to_contain_text("只有你们两人")
    assert words()[2] == "他不愿听劝"
    click("关闭音效与自动朗读")
    frame()
    page.mouse.click(*pos(1, 3))
    expect(desk).to_contain_text("补救")
    expect(desk).to_contain_text("朗读原文")
    click("返回提问")
    expect(field).to_have_value(draft)
    click("抽简选择")
    click("开启音效与自动朗读")
    frame()
    page.mouse.click(*pos(2, 3))
    desk.locator(".practice-ask").click()
    expect(field).to_have_value(re.compile(".*朋友听不进劝.*"))
    expect(page.locator(".found")).to_contain_text("颜渊篇")
    field.fill("学而不思")
    click("散简重编")
    click("给个提示")
    expect(desk).to_contain_text("片应为")
    frame()
    answer = ["学而不思", "则罔", "思而不学", "则殆"]
    assert words() != answer
    for i, word in enumerate(answer):
        current = words()
        if current[i] == word:
            continue
        j = current.index(word)
        page.mouse.move(*pos(j, 4))
        page.mouse.down()
        page.mouse.move(*pos(i, 4), steps=8)
        page.mouse.up()
        frame()
        assert words()[i] == word, (i, current, words())
    expect(desk).to_contain_text("简已成篇")
    page.screenshot(path=out/"practice-solved.png")
    click("重新打乱")
    frame()
    assert words() != answer
    before = words()
    page.mouse.click(*pos(0, 4))
    frame()
    page.mouse.click(*pos(1, 4))
    assert words() == [before[1], before[0], *before[2:]], (before, words())
    click("换一则")
    expect(desk).to_contain_text("朋友有过")
    click("返回提问")
    expect(field).to_have_value("学而不思")
    assert canvas.evaluate("(c, original)=>c===original", original)

    field.fill("有朋自远方来")
    click("翻简释义")
    page.set_viewport_size(dict(width=1100, height=720))
    frame()
    assert len(words()) == 6
    original_words = words()
    for i in range(6):
        page.mouse.click(*pos(i, 6))
        frame()
        assert words()[i] != original_words[i], (i, words())
    check_bounds()
    page.screenshot(path=out/"practice-six.png")
    click("返回提问")
    field.fill("史记孔子世家第2段")
    click("散简重编")
    expect(desk).to_contain_text("孔子世家")
    assert 3 <= len(words()) <= 6
    click("返回提问")
    field.fill("教学为先")
    expect(page.get_by_role("button", name="翻简释义")).to_have_count(0)
    click("散简重编")
    assert "教学为先" in words()
    click("返回提问")
    page.add_init_script("""const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind,...args){
            return kind === 'webgl2' ? null : original.call(this,kind,...args)
        }""")
    page.reload()
    expect(page.locator(".paper-copy")).to_be_visible()
    click("翻简释义")
    click("学而不思")
    expect(page.locator(".paper-slips")).to_contain_text("只学不思考")
    click("抽简选择")
    click("背熟却不懂")
    expect(desk).to_contain_text("合上书")
    click("散简重编")
    buttons = page.locator(".paper-slips button")
    before = buttons.all_text_contents()
    buttons.nth(0).click()
    buttons.nth(1).click()
    assert buttons.all_text_contents() == [before[1], before[0], *before[2:]]
    page.screenshot(path=out/"practice-fallback.png")
    assert not failures, failures
    browser.close()
    print("Local 3D flip, choices, drag, click, keyboard, draft, layout and text fallback passed")
