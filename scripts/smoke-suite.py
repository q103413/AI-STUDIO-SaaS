"""Guest-only checks for the new creative spaces and browser exports."""
import argparse
import struct
import zipfile
from pathlib import Path

from playwright.sync_api import sync_playwright


def smoke(base: str, exports: bool):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--no-proxy-server", "--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 1440, "height": 940}, reduced_motion="reduce")
        errors, writes = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: writes.append(r.method) if "/api/" in r.url and r.method not in ("GET", "HEAD") else None)

        def hit(text):
            page.get_by_role("button", name=text, exact=True).first.click()

        def widths():
            for width in (320, 390, 768, 1024, 1440):
                page.set_viewport_size({"width": width, "height": 900})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, page.url)

        page.goto(base.rstrip("/") + "/#demo", wait_until="domcontentloaded")
        page.locator(".entrances").wait_for()
        assert page.locator(".entrances button").count() == 6
        director = page.locator("[data-tool=director]")
        director.hover()
        page.locator(".tool-tip").wait_for()
        director.drag_to(page.locator("[data-tool=agent]"))
        assert page.locator(".tool-deck button").nth(3).get_attribute("data-tool") == "director"
        hit("紧凑导航")
        assert director.bounding_box()["height"] < 50
        hit("标准导航")
        director.click()
        hit("浏览完整演示项目")
        hit("转到剪辑台")
        page.locator(".strip>div").first.wait_for()
        assert page.locator(".strip>div").count() == 4
        page.locator("textarea").fill("雨。晴。")
        hit("重新分镜配字幕")
        strip = page.locator(".strip>div")
        strip.first.drag_to(strip.nth(1))
        assert page.locator(".caption").all_text_contents() == ["晴", "雨"]
        fixture = Path(__file__).resolve().parents[1] / "frontend/public/thumbs/ecom-1.jpg"
        page.locator("input[accept='image/*']").set_input_files(fixture)
        hit("移除尾帧")
        widths()
        if exports:
            with page.expect_download(timeout=90000) as export:
                hit("导出无声 WebM")
            assert export.value.path().stat().st_size > 1000
        hit("产品摄影棚")
        hit("拍摄当前角度")
        widths()
        if exports:
            with page.expect_download(timeout=60000) as export:
                hit("批量出图 · 4 种尺寸 ZIP")
            with zipfile.ZipFile(export.value.path()) as z:
                sizes = {struct.unpack(">II", z.read(n)[16:24]) for n in z.namelist()}
                assert sizes == {(1080, 1350), (1080, 1080), (1920, 1080), (1080, 2160)}
        page.locator("input[type=file]").set_input_files(fixture)
        hit("移除底色")
        hit("数字人工作室")
        hit("琥珀")
        hit("9:16")
        page.get_by_text("中文示例旁白", exact=False).first.wait_for()
        hit("播放")
        hit("暂停")
        widths()
        if exports:
            with page.expect_download(timeout=35000) as export:
                hit("导出有声 WebM")
            assert export.value.path().stat().st_size > 1000
        hit("行业方案")
        page.locator(".industries button").first.wait_for()
        assert page.locator(".industries button").count() == 8
        for i in range(8):
            page.locator(".industries button").nth(i).click()
            page.locator(".layout,.arena").first.wait_for()
            hit("行业方案")
        hit("模型竞技场")
        hit("投票")
        hit("收藏")
        page.locator(".candidates .art").first.click()
        page.locator("dialog[open]").wait_for()
        page.keyboard.press("Escape")
        hit("交换 A / B")
        widths()
        hit("演示模式")
        page.locator(".screen").wait_for()
        for j in range(4):
            hit("下一幕")
        assert "把故事剪成短片" in page.locator(".intro").inner_text()
        hit("退出")
        page.locator(".hub").wait_for()
        assert not errors and not writes, (errors, writes)
        browser.close()
        print("OK: creative spaces, director, industry cases, tour, guest scope, exports =", exports)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="http://127.0.0.1:5173/")
    parser.add_argument("--exports", action="store_true")
    args = parser.parse_args()
    smoke(args.base, args.exports)
