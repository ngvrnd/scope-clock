"""Check the local instrument pages offline at compact, standard and large phone sizes."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

PANELS = Path(__file__).resolve().parents[1] / "VectorLab" / "Instruments"
SIZES = [(320, 480), (375, 550), (393, 680), (430, 748), (568, 258), (740, 290), (778, 331)]


def check_clock(page):
    page.get_by_role("button", name="Digital", exact=True).click()
    expect(page.locator("[data-mode=digital]")).to_have_attribute("aria-pressed", "true")
    page.locator("#h24").click()
    page.get_by_role("button", name="Font sheet").click()
    return "mode=font"


def check_cobweb(page):
    count = int(page.locator("#oN").inner_text())
    page.locator("#iter").click()
    expect(page.locator("#oN")).to_have_text(str(count + 25))
    page.locator("#run").click()
    expect(page.locator("#run")).to_have_text("Stop")
    page.locator("#run").click()
    page.locator("summary", has_text="Presets").click()
    page.locator('[data-r="3.9"]').click()
    expect(page.locator("#oR")).to_have_text("3.900")
    return "r=3.9"


def check_lorenz(page):
    page.locator("#pause").click()
    expect(page.locator("#pause")).to_have_text("Resume")
    page.locator("#zoomIn").click()
    expect(page.locator("#hZ")).not_to_have_text("1.0×")
    page.locator("#showB").click()
    page.locator("#pause").click()
    page.evaluate("VectorHost.setActive(false)")
    time = page.locator("#hT").inner_text()
    page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    expect(page.locator("#hT")).to_have_text(time)
    page.evaluate("VectorHost.setActive(true)")
    expect(page.locator("#hT")).not_to_have_text(time)
    return "second=0"


def check_layout(page):
    viewport = page.viewport_size
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), viewport
    display = page.locator(".display").bounding_box()
    assert display["width"] > 140 and display["height"] > 125, (viewport, display)
    assert page.evaluate("""[...document.querySelectorAll('button,input,select,summary')]
        .filter(el => el.getClientRects().length && el.checkVisibility())
        .every(el => el.getBoundingClientRect().height >= 43.9 &&
                     el.getBoundingClientRect().width >= 43.9)"""), viewport
    stage, panel = [page.locator(s).bounding_box() for s in (".stage", ".settings")]
    if viewport["width"] > viewport["height"]:
        assert panel["x"] >= stage["x"] + stage["width"] - 1, viewport
    else:
        assert panel["y"] >= stage["y"] + stage["height"] - 1, viewport


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROME_BIN"))
        context = browser.new_context(is_mobile=True, has_touch=True, device_scale_factor=2, offline=True)
        context.add_init_script("""window.messages = [];
            window.webkit = {messageHandlers:{instrument:{postMessage(x){messages.push(x)}}}};""")
        page = context.new_page()
        problems = []
        page.on("pageerror", lambda error: problems.append(str(error)))
        page.on("request", lambda request: problems.append(request.url)
                if request.url.startswith(("http:", "https:")) else None)
        for width, height in SIZES:
            page.set_viewport_size({"width": width, "height": height})
            for name, check in [("scope-clock", check_clock), ("tek4006-cobweb", check_cobweb),
                                ("lorenz-iris", check_lorenz)]:
                page.goto((PANELS / (name + ".html")).as_uri())
                check_layout(page)
                setting = check(page)
                page.locator("#share").click()
                message = page.evaluate("messages.filter(m => m.action === 'share').pop()")
                assert setting in message["value"], (name, message)
            print(f"{width} × {height}: all three instruments passed", flush=True)
        assert not problems, problems
        browser.close()


if __name__ == "__main__":
    main()
