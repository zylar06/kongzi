"""No model or external network. Exercise the local library and both audio paths."""
import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

out = Path(__file__).resolve().parents[1] / "artifacts"
out.mkdir(exist_ok=True)
base = "http://127.0.0.1:" + os.getenv("QA_PORT", "8000")
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    context = browser.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = context.new_page()
    errors, blocked = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))

    def local_only(route):
        request = route.request
        url = urlparse(request.url)
        if url.hostname != "127.0.0.1" or url.path.startswith("/api/"):
            blocked.append(request.url)
            route.abort()
        else:
            route.continue_()

    page.route("**/*", local_only)
    page.add_init_script("""window.audioPlayers = []; window.voicesUsed = [];
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function(){
          window.audioPlayers.push(this);
          return play.call(this);
        };
        if (window.speechSynthesis) {
          const speak = speechSynthesis.speak;
          speechSynthesis.speak = function(utterance) {
            const entry = {local:utterance.voice?.localService, text:utterance.text};
            window.voicesUsed.push(entry);
            utterance.addEventListener('start', () => entry.started = true);
            utterance.volume = 0.01;
            return speak.call(this, utterance);
          }
        }""")
    page.goto(base)
    expect(page.locator(".scroll-stage.ready")).to_be_visible()
    expect(page.get_by_text("孔门听讲")).to_have_count(0)
    field = page.locator("#own-question")
    found = page.locator(".found")

    def click(label):
        page.get_by_role("button", name=label, exact=True).click(timeout=4000)

    click("朗读原文")
    page.wait_for_function("audioPlayers[0]?.currentTime > 0")
    click("停止朗读")
    assert page.evaluate("audioPlayers[0].paused")
    for width, height, text, match in [
        (1100, 720, "朋友做错了事，我该不该直说？", "忠告而善道之"),
        (1280, 720, "学而不思则罔思而不学则殆", "学而不思则罔，思而不学则殆"),
        (1366, 768, "学习", "学而不思"),
        (1440, 900, "玉不琢", "玉不琢"),
        (1920, 1080, "史记孔子世家第2段", "孔子世家"),
        (1366, 768, "为政篇第十五章", "学而不思"),
    ]:
        page.set_viewport_size({"width": width, "height": height})
        field.fill(text)
        expect(found).to_contain_text(match)
        page.wait_for_timeout(200)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert found.evaluate("e=>e.getBoundingClientRect().bottom <= document.querySelector('.inquiry-note').getBoundingClientRect().top")
        page.screenshot(path=out / f"reading-{width}.png")
    field.fill("君子")
    click("朗读原文")
    page.wait_for_function("audioPlayers.length >= 2 && audioPlayers.at(-1).currentTime > 0")
    click("下一条原典")
    expect(found).to_contain_text("2 /")
    assert page.evaluate("audioPlayers.at(-1).paused")
    click("上一条原典")
    field.fill("带宽测速")
    expect(found).to_have_count(0)
    expect(page.locator(".examples")).to_contain_text("未找到相关原典")
    context.set_offline(True)
    field.fill("玉不琢")
    expect(page.locator(".excerpt mark")).to_have_text("玉不琢")
    assert "玉不琢" in page.locator("canvas").get_attribute("aria-description")
    click("展开原文")
    dialog = page.get_by_role("dialog")
    expect(dialog).to_contain_text("人不学，不知道")
    dialog.get_by_role("button", name="朗读原文").click()
    has_voice = page.evaluate("""() => !!window.speechSynthesis?.getVoices().some(v =>
        v.localService && /^(zh|cmn)(-|_|$)/i.test(v.lang) && !/HK|MO/i.test(v.lang))""")
    if has_voice:
        page.wait_for_function("voicesUsed[0]?.started", timeout=5000)
        assert page.evaluate("voicesUsed[0].local && voicesUsed[0].text.includes('玉不琢')")
        dialog.get_by_role("button", name="停止朗读").click()
    else:
        expect(dialog).to_contain_text("本机中文语音")
    page.keyboard.press("Escape")
    field.fill("和而不同")
    expect(found).to_contain_text("君子和而不同")
    field.fill("礼记学记")
    page.evaluate("if (window.speechSynthesis) speechSynthesis.getVoices = () => [{lang:'zh-CN',localService:false}]")
    click("朗读原文")
    expect(page.get_by_role("alert")).to_contain_text("本机中文语音")
    assert page.evaluate("voicesUsed.every(x => x.local)")
    assert not blocked, blocked
    assert not errors, errors
    print("Local lookup and playback passed. System Mandarin voice available:", has_voice)
    browser.close()
