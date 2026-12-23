"""Exercise the public homepage with an isolated guest session and no backend writes."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def verify(base: str, screenshots: Path | None) -> None:
    with sync_playwright() as pw, TemporaryDirectory() as work:
        browser = pw.chromium.launch(channel="chrome", args=["--no-proxy-server", "--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        page.set_default_timeout(30000)
        errors, api_calls = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: api_calls.append((r.method, urlsplit(r.url).path)) if urlsplit(r.url).path.startswith("/api/") else None)

        def snap(name):
            if screenshots:
                screenshots.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=screenshots / (name + ".jpg"), quality=88)

        def click(name):
            page.get_by_role("button", name=name, exact=True).first.click()

        def jump(selector):
            page.locator(selector).first.evaluate("el=>el.scrollIntoView({block:'start'})")
            page.wait_for_timeout(350)

        def check_width():
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            assert page.locator(".options").first.evaluate("e=>e.scrollWidth<=e.clientWidth+1")

        page.goto(base, wait_until="domcontentloaded")
        page.locator(".hub nav").wait_for()
        page.locator(".reel .art").first.evaluate("img=>img.decode()")
        page.locator(".showcase canvas").wait_for()
        page.wait_for_timeout(550)
        check_width()
        snap("home")
        assert page.locator("#inspiration article").count() == 27
        assert page.locator(".hub nav button").count() == 12
        click("下一幅")
        assert "云海来信" in page.locator(".work-title").inner_text()
        click("上一幅")
        click("试用示例")
        dialog = page.locator("dialog[aria-label='体验结果'][open]")
        dialog.locator("img").wait_for()
        with page.expect_download() as event:
            dialog.locator("a[download]").click()
        photo = Path(work) / "sample.jpg"
        event.value.save_as(photo)
        assert photo.read_bytes()[:2] == b"\xff\xd8"
        click("关闭结果")
        page.locator(".reel input[type=file]").set_input_files(photo)
        page.locator(".upload img").wait_for()
        page.get_by_label("选择比例").select_option("1:1")
        page.get_by_label("选择风格").select_option("电影")
        click("开始体验")
        assert dialog.locator("img").evaluate("async e=>{await e.decode();return e.naturalWidth===e.naturalHeight}")
        click("关闭结果")
        page.locator(".modes button").nth(2).click()
        prompt = page.get_by_label("首页创作提示词")
        prompt.fill("复古相机推广方案。镜头结构与产品配色。")
        click("开始体验")
        assert "复古相机" in dialog.locator("pre").inner_text()
        click("关闭结果")
        click("提示词历史")
        page.locator(".memory").first.click()
        assert "复古相机" in prompt.input_value()
        page.locator(".modes button").nth(1).click()
        click("开始体验")
        assert dialog.locator("video").evaluate("""async v=>{
            if(v.readyState===0)await new Promise((resolve,reject)=>{v.onloadedmetadata=resolve;v.onerror=reject});
            return v.videoWidth>0 && v.duration>2
        }""")
        click("关闭结果")
        jump(".spotlight")
        snap("featured")
        click("下一个产品")
        click("墨蓝")
        click("结构拆解")
        page.locator(".open-model").click()
        page.locator(".floatbar").wait_for()
        assert "STRATA" in page.locator(".caption h3").inner_text()
        assert "#263248" in page.locator(".hex").inner_text()
        assert "100%" in page.locator(".slider").first.inner_text()
        click("返回首页")
        click("模型对比")
        assert page.locator("dialog[open] thead th").count() >= 2
        click("关闭对比")
        click("风格试色")
        page.get_by_label("原图对比").fill("28")
        click("胶片")
        click("用这个风格创作")
        assert page.get_by_label("选择风格").input_value() == "胶片"
        jump("#inspiration")
        snap("discover")
        page.locator("#inspiration .photo").first.click()
        page.locator(".similar button").first.click()
        click("填入首页")
        assert prompt.input_value()
        click("本机热门")
        assert page.locator("#inspiration article").count() >= 2
        page.goto(base + "#idea?comic-5")
        page.reload(wait_until="domcontentloaded")
        assert "赤日远征" in page.locator("#inspiration dialog[open] h2").inner_text()
        click("关闭预览")
        for width in (1366, 1024, 1001, 856, 768, 701, 700, 390, 360, 320):
            page.set_viewport_size({"width": width, "height": 844})
            check_width()
            buttons = page.locator(".studio-top nav [data-tool]:visible")
            assert buttons.count() == 12
            overflow = buttons.evaluate_all(
                "bs => bs.filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>[b.dataset.tool,b.scrollWidth,b.clientWidth])"
            )
            assert not overflow, (width, overflow)
            if width == 390:
                page.evaluate("window.scrollTo(0,0)")
                page.wait_for_timeout(500)
                snap("home-mobile")
                page.locator(".mobile-nav button").nth(2).click()
                page.locator(".mobile-nav button").first.click()
        page.locator('[data-tool="director"]').click()
        page.locator('[data-tool="director"][aria-current="page"]').wait_for()
        assert page.locator(".studio-top nav button:visible").count() == 9
        page.locator('[data-tool="modelstudio"]').click()
        page.locator(".floatbar").wait_for()
        page.locator('[data-tool="modelstudio"][aria-current="page"]').wait_for()
        page.locator(".launch").click()
        page.get_by_placeholder("找到创作工具…").fill("3d模型")
        assert page.locator(".choices article").count() == 1
        page.keyboard.press("Escape")
        click("返回首页")
        page.locator(".hub nav").wait_for()
        click("返回登录页")
        page.get_by_text("免登录进入演示空间", exact=False).first.wait_for()
        page.get_by_text("免登录进入演示空间", exact=False).first.click()
        page.locator(".hub nav").wait_for()
        assert not errors, errors
        assert all(method == "GET" and route in {"/api/health", "/api/models", "/api/settings/public", "/api/providers"}
                   for method, route in api_calls), set(api_calls)
        browser.close()
        print("OK: guest entry, banner, local image, reference, outline, video, 3D handoff, model comparison, templates, mobile, login and API scope")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="http://127.0.0.1:5173/")
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    verify(args.base.rstrip("/") + "/", args.screenshots)
