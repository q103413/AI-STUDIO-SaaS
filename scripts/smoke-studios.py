"""End-to-end checks for the browser-only studios, using an isolated Chrome profile."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def verify(base: str, screenshots: Path | None, video: bool) -> None:
    with sync_playwright() as pw, TemporaryDirectory() as work:
        browser = pw.chromium.launch(channel="chrome", args=["--no-proxy-server"])
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.set_default_timeout(45000)
        errors, requests = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda r: requests.append((r.method, urlsplit(r.url).path)))

        def capture(name: str):
            if screenshots:
                screenshots.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=screenshots / (name + ".jpg"), quality=86)

        def click(label: str):
            page.get_by_role("button", name=label, exact=True).first.click()

        def open_lab(name: str):
            click("切换创作工具")
            page.locator(".choices article").filter(has_text=name).first.locator("button").first.click()

        page.goto(base + "#demo", wait_until="domcontentloaded")
        page.locator(".hub nav").wait_for()
        assert page.locator(".hub nav button").count() == 12
        assert page.locator("#inspiration article").count() == 27
        page.locator(".reel .art").evaluate("img => img.decode()")
        page.wait_for_timeout(700)
        capture("home")
        click("制作灵感拼贴")
        page.locator(".collage canvas").wait_for()
        page.wait_for_timeout(350)
        capture("board")
        click("非对称")
        click("与下一格交换")
        click("完整显示")
        click("黑白")
        page.get_by_label("拼贴标题").fill("深空摄影")
        page.get_by_title("撤销").click()
        page.get_by_title("重做").click()
        assert page.get_by_label("拼贴标题").input_value() == "深空摄影"
        with page.expect_download() as received:
            click("导出 PNG")
        png = Path(work) / "board.png"
        received.value.save_as(png)
        data = png.read_bytes()
        assert data[:8] == bytes.fromhex("89504e470d0a1a0a")
        assert int.from_bytes(data[16:20], "big") == 1920
        click("保存到本机")
        page.get_by_text("已保存到作品库", exact=False).first.wait_for()
        open_lab("光影实验室")
        page.locator(".kinetics canvas").wait_for()
        page.locator(".preset-list button").nth(3).click()
        page.get_by_label("作品名").fill("星际回响")
        page.get_by_label("动效长度").select_option("2")
        if screenshots:
            page.get_by_text("已保存到作品库", exact=False).first.wait_for(state="hidden")
            page.locator(".view-hint").click()
            page.wait_for_timeout(600)
        capture("motion")
        # Intercept clipboard writes so the test never alters the user's clipboard.
        page.evaluate("""() => Object.defineProperty(navigator,'clipboard',{
          value:{writeText: async value=>{window.recipe=value}},configurable:true})""")
        click("分享同款")
        link = page.evaluate("() => window.recipe")
        assert link.startswith(base + "#motion?")
        other = browser.new_page()
        other.goto(link, wait_until="domcontentloaded")
        assert other.get_by_label("作品名").input_value() == "星际回响"
        assert other.get_by_label("动效长度").input_value() == "2"
        other.close()
        if video:
            click("导出动效")
            movie = page.locator("dialog[open] video")
            movie.wait_for(timeout=90000)
            page.wait_for_function("document.querySelector('dialog[open] video')?.readyState >= 2")
            assert movie.evaluate("v=>[v.videoWidth,v.videoHeight,v.duration]") == [960, 540, 2]
            page.locator("dialog[open]").get_by_text("保存到本机").click()
            click("关闭")
        else:
            click("保存到本机")
        click("本机作品")
        page.locator(".shelf article").nth(1).wait_for()
        page.goto(base + "#demo")
        page.reload(wait_until="domcontentloaded")
        page.locator(".hub nav").wait_for()
        click("作品库")
        click("本机作品")
        page.locator(".shelf article").nth(1).wait_for()
        page.get_by_title("继续编辑光影").first.click()
        assert page.get_by_label("作品名").input_value() == "星际回响"
        page.set_viewport_size({"width": 390, "height": 844})
        for view in ("motion", "board"):
            if view == "board":
                click("制作灵感拼贴")
                page.locator(".collage canvas").wait_for()
            assert page.locator(".lab-body main").evaluate("m=>m.scrollWidth<=m.clientWidth")
        assert not errors, errors
        calls = {(method, path) for method, path in requests if path.startswith("/api/")}
        assert all(method == "GET" and path in {"/api/models", "/api/health", "/api/settings/public", "/api/providers"}
                   for method, path in calls), calls
        browser.close()
        print("OK · home, collage, motion, share link, local saves, mobile and guest API scope")


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--base", default="http://127.0.0.1:5173/")
    args.add_argument("--screenshots", type=Path)
    args.add_argument("--video", action="store_true")
    options = args.parse_args()
    verify(options.base.rstrip("/") + "/", options.screenshots, options.video)
