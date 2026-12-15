"""Executar com Python e Playwright instalados. Usa somente arquivos locais e dados fictícios."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ORIGIN = "http://127.0.0.1:8765/"
APP = (ROOT / "app.js").read_text(encoding="utf8") + "\n" + (HERE / "cenarios.js").read_text(encoding="utf8")


def serve(route):
    url = route.request.url
    if not url.startswith(ORIGIN):
        return route.abort()
    path = urlsplit(url).path.lstrip("/") or "index.html"
    if path in ("app.js", "config.js"):
        body = APP if path == "app.js" else "window.PONTAL_CONFIG={}"
        return route.fulfill(content_type="application/javascript", body=body)
    source = (ROOT / path).resolve()
    if ROOT not in source.parents or not source.is_file():
        return route.fulfill(status=404, body="")
    return route.fulfill(path=source)


def check(page):
    failures = []
    page.route("**/*", serve)
    page.on("pageerror", lambda err: failures.append(str(err)))
    page.goto(ORIGIN)
    page.wait_for_selector('[data-action="toggle"]', state="attached", timeout=6000)
    routes = page.evaluate("setupAudit()")
    for width in (320, 360, 390, 430, 768, 1280, 1440):
        page.set_viewport_size({"width": width, "height": 844})
        for size in ("normal", "grande", "maior"):
            page.evaluate("s=>document.documentElement.dataset.texto=s", size)
            for route in routes:
                page.evaluate("visit", route)
                if len(route) == 3 and route[2].startswith(("report-", "show")):
                    assert page.locator("#modal-root .modal").is_visible(), route
                for issue in page.evaluate("inspectLayout()"):
                    failures.append(f"{width} {size} {'/'.join(route)} {issue}")
            print(width, size, len(routes), "cenários", len(failures), "falhas acumuladas", flush=True)
    for action, title in (("solarstatement", "Extrato individual"), ("solarpayment", "Lançamento")):
        page.set_viewport_size({"width": 390, "height": 844})
        page.evaluate("visit", ["admin", "solar"])
        row = page.locator(".solar-investment tbody tr").filter(has_text="406,83")
        assert "867,36" in row.inner_text()
        row.locator(f'[data-action="{action}"]').click(timeout=3500)
        assert title in page.locator("#modal-root .modal").inner_text()
    page.evaluate("visit", ["owner", "solar"])
    assert page.locator(".solar-investment tbody tr").count() == 1
    assert not page.locator('[data-action="solarpayment"],[data-action="solarnew"]').count()
    page.emulate_media(media="print")
    assert page.locator(".solar-investment table").evaluate("t=>getComputedStyle(t).display") == "table"
    if failures:
        raise AssertionError("\n".join(failures[:30]))


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        check(browser.new_page(service_workers="block"))
        browser.close()
