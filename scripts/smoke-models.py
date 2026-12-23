"""Smoke test the Three.js showroom in a clean browser, without API writes."""
import argparse
import struct
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright


def verify(base: str, screenshots: Path | None) -> None:
    with sync_playwright() as pw, TemporaryDirectory() as work:
        browser = pw.chromium.launch(channel="chrome", args=["--no-proxy-server", "--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        page.set_default_timeout(45000)
        errors, writes = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda req: writes.append(req.method) if req.method not in {"GET", "HEAD"} else None)
        page.goto(base.rstrip("/") + "/#models", wait_until="domcontentloaded")
        page.locator(".floatbar").wait_for()
        cards = page.locator("[data-case]")
        assert cards.count() == 6
        page.locator(".rail img").evaluate_all("imgs => Promise.all(imgs.map(img => img.decode()))")

        def capture(name: str):
            if screenshots:
                screenshots.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=screenshots / (name + ".jpg"), quality=89)

        def click(name: str):
            page.get_by_role("button", name=name, exact=True).first.click()

        counts = []
        for idx in range(6):
            cards.nth(idx).click()
            assert cards.nth(idx).get_attribute("aria-pressed") == "true"
            assert page.locator(".parts button").count() >= 4
            counts.append(page.locator(".stats").first.inner_text())
            if not idx:
                capture("models")
            click("结构拆解")
            assert page.locator(".slider output").first.inner_text() == "100%"
            if not idx:
                capture("models-expanded")
            part = page.locator(".parts button").last
            part.click()
            assert part.inner_text() in page.locator(".solo").inner_text()
            page.locator(".solo").click()
            click("合拢模型")
            assert page.locator(".slider output").first.inner_text() == "0%"
        assert len(set(counts)) == 6
        page.keyboard.press("ArrowRight")
        assert cards.first.get_attribute("aria-pressed") == "true"
        page.get_by_title("#248675").click()
        click("金属")
        assert "#248675" in page.locator(".hex").inner_text()
        cards.nth(1).click()
        assert "#F33B19" in page.locator(".hex").inner_text()
        for name in ("侧面", "背面", "俯瞰", "推荐", "正面", "冷调", "深空", "网格", "线框", "线框", "自动旋转", "暂停旋转", "复位"):
            click(name)
        page.get_by_title("全屏预览").click()
        page.get_by_title("退出全屏").click()
        page.wait_for_function("!document.fullscreenElement")
        with page.expect_download() as event:
            click("导出 PNG")
        path = Path(work) / "preview.png"
        event.value.save_as(path)
        data = path.read_bytes()
        assert data.startswith(b"\x89PNG") and max(struct.unpack(">II", data[16:24])) == 1920
        assert len(data) > 20000
        page.locator('input[type="file"]').set_input_files({
            "name": "sample.obj", "mimeType": "text/plain",
            "buffer": b"v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n",
        })
        page.get_by_text("sample.obj", exact=True).wait_for()
        assert not page.locator(".parts").count()
        cards.first.click()
        page.set_viewport_size({"width": 390, "height": 844})
        click("结构拆解")
        assert page.locator(".showroom").evaluate("s => s.scrollWidth <= s.clientWidth")
        capture("models-mobile")
        page.set_viewport_size({"width": 1440, "height": 900})
        click("去拼贴")
        page.locator(".collage canvas").wait_for()
        assert not errors, errors
        assert not writes, writes
        browser.close()
        print("OK: six models, assembly controls, appearance, views, fullscreen, PNG, OBJ, mobile and collage")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="http://127.0.0.1:5173/")
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    verify(args.base, args.screenshots)
