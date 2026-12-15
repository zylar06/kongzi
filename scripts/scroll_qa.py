"""Exercise the real GL canvas, keyboard controls, PC layout and text fallback."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out = Path(__file__).resolve().parents[1] / 'artifacts'
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    base = "http://127.0.0.1:" + os.getenv("QA_PORT", "8000")
    page.goto(base)
    canvas = page.locator('.scroll-stage.ready canvas')
    expect(canvas).to_be_visible()
    original_canvas = canvas.element_handle()
    page.get_by_role("button", name="放大赏卷").click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.wait_for_timeout(200)
    page.screenshot(path=out / "expanded-ask.png")
    canvas.hover()
    initial = canvas.screenshot()
    page.mouse.wheel(0, -120)
    page.wait_for_timeout(200)
    assert canvas.screenshot() != initial
    canvas.press("Home")
    for _ in range(13):
        canvas.press("ArrowRight")
    page.wait_for_timeout(150)
    page.screenshot(path=out / "rolled-side.png")
    page.keyboard.press('Escape')
    expect(page.locator('.expanded')).to_have_count(0)
    field = page.locator("#own-question")
    field.fill("闻斯行诸")
    expect(page.locator(".found")).to_contain_text("先进篇")
    assert canvas.evaluate("(el, original)=>el===original", original_canvas)
    for width, height in [(1440,900),(1100,768),(1280,720),(1366,768),(1920,1080),(1280,800)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.wait_for_timeout(200)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert page.locator(".found").evaluate("e=>e.getBoundingClientRect().bottom<=innerHeight")
        assert page.locator(".writing-desk h1").evaluate("e=>e.getBoundingClientRect().right<=innerWidth")
        page.screenshot(path=out / f"scroll-{width}.png")
    before = canvas.screenshot()
    box = canvas.bounding_box()
    x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 170, y - 22, steps=6)
    page.mouse.up()
    page.wait_for_timeout(150)
    assert canvas.screenshot() != before
    canvas.press('Home')
    page.wait_for_timeout(150)
    # The keyboard focus ring is different from the unfocused canvas.
    canvas.evaluate('e=>e.blur()')
    assert canvas.screenshot() == before
    page.get_by_role("button", name="放大赏卷").click()
    page.get_by_role("button", name="放大", exact=True).click()
    assert canvas.bounding_box()['width'] == 1280
    canvas.press('Space')
    expect(page.locator('.stage-play')).to_contain_text('停止')
    page.locator('.stage-play').click()
    expect(page.locator('.stage-play')).to_contain_text('朗读')
    page.keyboard.press('Escape')
    expect(page.locator('.expanded')).to_have_count(0)
    field.fill("克己复礼")
    page.wait_for_timeout(200)
    assert canvas.screenshot() != before
    expect(page.locator(".found")).to_contain_text("克己复礼")
    page.screenshot(path=out / 'scroll-answer.png')
    page.add_init_script("""const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind,...args){
            return kind === 'webgl2' ? null : original.call(this,kind,...args)
        }""")
    page.reload()
    expect(page.locator(".paper-copy")).to_contain_text("学而不思")
    field.fill("闻斯行诸")
    expect(page.locator('.paper-copy')).to_contain_text('闻斯行诸')
    field.fill("玉不琢")
    expect(page.locator('.paper-copy')).to_contain_text('礼记学记')
    expect(page.locator('.paper-copy')).to_contain_text('玉不琢')
    assert not errors, errors
    browser.close()
    print('3D interaction, viewport and fallback checks passed')
