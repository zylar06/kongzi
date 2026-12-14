"""Exercise the real GL canvas, keyboard controls, PC layout and text fallback."""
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
    page.goto("http://127.0.0.1:8000")
    canvas = page.locator('.scroll-stage.ready canvas')
    expect(canvas).to_be_visible()
    for width, height in [(1440,900),(1100,768),(1280,720),(1366,768),(1920,1080),(1280,800)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.wait_for_timeout(200)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert page.locator(".transport").evaluate("e=>e.getBoundingClientRect().bottom<=innerHeight")
        assert page.locator(".scene h1").evaluate("e=>e.getBoundingClientRect().right<=innerWidth")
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
    expect(page.locator('.stage-play')).to_contain_text('暂停')
    page.locator('.stage-play').click()
    expect(page.locator('.stage-play')).to_contain_text('播放')
    page.keyboard.press('Escape')
    expect(page.locator('.expanded')).to_have_count(0)
    page.get_by_text('问仁', exact=True).click()
    page.wait_for_timeout(200)
    assert canvas.screenshot() != before
    page.locator(".listen").click()
    expect(page.locator(".reply")).to_contain_text("克己复礼")
    page.screenshot(path=out / 'scroll-answer.png')
    page.add_init_script("""const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind,...args){
            return kind === 'webgl2' ? null : original.call(this,kind,...args)
        }""")
    page.reload()
    expect(page.locator('.paper-copy')).to_contain_text('闻斯行诸')
    expect(page.locator('.listen')).to_be_enabled()
    page.get_by_text("猜一猜", exact=True).click()
    expect(page.locator('.paper-copy')).not_to_contain_text("有父兄在")
    page.get_by_text("先问父兄", exact=True).click()
    expect(page.locator('.paper-copy')).to_contain_text("有父兄在")
    assert not errors, errors
    browser.close()
    print('3D interaction, viewport and fallback checks passed')
