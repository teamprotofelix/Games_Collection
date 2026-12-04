"""Run with Python Playwright and Chromium. Pass --evidence to save review media."""
import json
import os
import shutil
import sys
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PROJECT = '/Games_Collection'
EVIDENCE = '--evidence' in sys.argv
GAMES = json.loads((ROOT / 'data/games.json').read_text())
MEDIA = ROOT / 'review'


class Site(SimpleHTTPRequestHandler):
    legacy = False
    fail_optional = False

    def do_GET(self):
        path = urlsplit(self.path).path
        if type(self).legacy and path.endswith('/sw.js'):
            script = b"""self.addEventListener('install',event=>event.waitUntil(caches.open('eon-games-portal-fixture').then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));"""
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(script)))
            self.end_headers()
            self.wfile.write(script)
            return
        if type(self).fail_optional and path.endswith('/assets/ink-dojo/brush.webp'):
            self.send_error(503)
            return
        super().do_GET()

    def translate_path(self, path):
        path = unquote(urlsplit(path).path)
        return str(ROOT / (path.removeprefix(PROJECT).lstrip('/') or 'index.html'))

    def log_message(self, *_):
        pass


def ready(page):
    page.locator('#dojo').scroll_into_view_if_needed()
    page.wait_for_function("() => document.querySelector('#inkDojo').dataset.mode === 'demo'")
    page.wait_for_function("() => [...document.querySelectorAll('meter')].some(m => m.value < 100)")


def capture(page, name, clip=None):
    if EVIDENCE:
        output = MEDIA / f'{name}.webp'
        with tempfile.TemporaryDirectory() as tmp:
            file = Path(tmp) / 'shot.png'
            if clip:
                clip.screenshot(path=file)
            else:
                page.screenshot(path=file)
            with Image.open(file) as image:
                image.thumbnail((1260, 960))
                image.convert('RGB').save(output, quality=83, method=6)


def record(page, name):
    if not EVIDENCE:
        return
    frames = []
    stage = page.locator('.dojo-stage')
    with tempfile.TemporaryDirectory() as tmp:
        file = Path(tmp) / 'frame.png'
        for _ in range(12):
            stage.screenshot(path=file, timeout=8000)
            with Image.open(file) as image:
                image.thumbnail((480, 232))
                frames.append(image.convert('RGB').quantize(colors=48, dither=Image.Dither.NONE))
            page.wait_for_timeout(115)
    frames[0].save(MEDIA / f'{name}.gif', save_all=True, append_images=frames[1:],
                   loop=0, duration=160, optimize=True)


def check_title(page):
    assert page.locator('.game-card').count() == len(GAMES)
    assert page.locator('#searchInput,#sortSelect,#how,#filters').count() == 0
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    card_ids = page.locator('.game-card').evaluate_all('(cards) => cards.map(card => card.dataset.game)')
    assert card_ids == [g['id'] for g in GAMES]
    assert page.locator('[data-game="ashen-frontier"]').get_by_text('싱글플레이').count() == 1


def desktop(browser, origin):
    context = browser.new_context(viewport={'width':1440,'height':980}, color_scheme='light')
    # Model returning visitors with saved favorites and history.
    context.add_init_script("""if (!sessionStorage.seeded) {
        localStorage.setItem('moip-games-favorites-v1','["skill"]');
        localStorage.setItem('eon-games-recent-v1','[{"id":"witch","time":123}]');
        sessionStorage.seeded = '1';
    }""")
    page = context.new_page()
    errors = []
    bad = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda response: bad.append(response.url) if response.status >= 400 else None)
    page.goto(origin)
    check_title(page)
    assert page.locator('[data-favorite="skill"]').get_attribute('aria-pressed') == 'true'
    page.locator('[data-favorite="skill"]').click()
    assert page.locator('[data-favorite="skill"]').get_attribute('aria-pressed') == 'false'
    page.evaluate("window.scrollTo(0,0)")
    page.locator('[data-theme-select]').select_option('dark')
    assert page.locator('html').get_attribute('data-theme') == 'dark'
    page.reload()
    assert page.locator('[data-theme-select]').input_value() == 'dark'
    page.emulate_media(color_scheme='dark')
    page.emulate_media(color_scheme='light')
    assert page.locator('html').get_attribute('data-theme') == 'dark'
    capture(page,'desktop-dark')
    page.locator('[data-theme-select]').select_option('system')
    page.emulate_media(color_scheme='dark')
    page.wait_for_function("document.documentElement.dataset.theme === 'dark'")
    page.emulate_media(color_scheme='light')
    page.wait_for_function("document.documentElement.dataset.theme === 'light'")
    assert page.locator('meta[name=theme-color]').get_attribute('content') == '#f7f6fd'
    capture(page,'desktop-light')
    selected = []
    for _ in range(2):
        page.locator('#randomBtn').click()
        picked = page.locator('.game-card.picked')
        picked.wait_for()
        selected.append(picked.get_attribute('data-game'))
        assert page.evaluate("document.activeElement.hasAttribute('data-play-link')")
        assert page.url.rstrip('/') == origin.rstrip('/')
    assert selected[0] != selected[1]

    for game in GAMES:
        card = page.locator(f'[data-game="{game["id"]}"]')
        card.scroll_into_view_if_needed()
        assert card.locator('[data-play-link]').get_attribute('href') == game['play']
        card.locator('img').evaluate('img => img.decode()')
    for game in GAMES:
        response = page.goto(origin + f"games/{game['id']}.html")
        assert response.ok
        assert page.locator('h1').inner_text() == game['name']
        assert page.locator('[data-play-link]').get_attribute('href') == game['play']
        assert page.locator('.next-grid a').count() == 2
        page.locator('.detail-hero img').evaluate('img => img.decode()')

    # Open a captured popup without depending on the external service during regression tests.
    context.route('https://game-witch.moip.ai.kr/**', lambda route: route.fulfill(body='게임 링크 확인'))
    page.goto(origin + 'games/witch.html')
    with page.expect_popup() as popup:
        page.locator('[data-play-link]').click()
    popup.value.wait_for_load_state()
    assert popup.value.url == 'https://game-witch.moip.ai.kr/'
    popup.value.close()
    assert page.evaluate("JSON.parse(localStorage.getItem('eon-games-recent-v1'))[0].time") > 123

    page.goto(origin)
    ready(page)
    assert page.locator('[data-score]').inner_text() == '0'
    assert page.locator('[data-best]').inner_text() == '0'
    capture(page,'dojo',page.locator('#inkDojo'))
    record(page,'dojo-demo')
    # A visible AI round must stop when offscreen.
    page.evaluate("window.scrollTo(0,0)")
    page.wait_for_timeout(400)
    state = page.locator('meter').evaluate_all('(m) => m.map(el => el.value)')
    page.wait_for_timeout(850)
    assert page.locator('meter').evaluate_all('(m) => m.map(el => el.value)') == state

    page.locator('[data-start]').click()
    assert page.locator('#inkDojo').get_attribute('data-mode') == 'play'
    page.locator('.dojo-stage').scroll_into_view_if_needed()
    page.wait_for_timeout(180)
    page.keyboard.down('d')
    page.keyboard.down('j')
    page.wait_for_function("() => +document.querySelector('[data-score]').textContent > 0")
    page.keyboard.up('d')
    page.keyboard.up('j')
    assert float(page.locator('[data-health="enemy"]').get_attribute('value')) < 100
    page.keyboard.press('k')
    page.keyboard.press('l')
    page.keyboard.press('Escape')
    assert page.locator('#inkDojo').get_attribute('data-mode') == 'paused'
    page.keyboard.press('p')
    assert page.locator('#inkDojo').get_attribute('data-mode') == 'play'
    if EVIDENCE:
        page.keyboard.down('u')
        page.keyboard.down('d')
    page.keyboard.down('j')
    try:
        record(page,'dojo-player')
    finally:
        page.keyboard.up('d')
        page.keyboard.up('j')
        page.keyboard.up('u')
    page.wait_for_function("() => document.querySelector('#inkDojo').dataset.mode === 'end'",timeout=38000)
    assert page.locator('[data-message]').is_visible()
    page.locator('[data-retry]').click()
    assert page.locator('#inkDojo').get_attribute('data-mode') == 'play'
    assert page.locator('[data-health="player"]').get_attribute('value') == '100'
    assert int(page.locator('[data-best]').inner_text()) > 0

    page.evaluate("navigator.serviceWorker.ready")
    page.wait_for_function("() => !!navigator.serviceWorker.controller")
    page.wait_for_function("""async () => {
        const names = await caches.keys();
        const cache = await caches.open(names.find(key => key.startsWith('eon-games-portal-')));
        return !!await cache.match('vendor/three.core.min.js') && !!await cache.match('assets/ink-dojo/brush.webp');
    }""")
    context.set_offline(True)
    page.reload()
    check_title(page)
    page.locator('[data-game="witch"] [data-play-link]').click()
    assert '인터넷' in page.locator('#toast').inner_text()
    ready(page)
    assert not errors, errors
    assert not bad, bad
    print('Desktop: catalog, all guide routes and assets, theme, random, favorites, history, demo, combat, retry, offscreen and offline OK')
    context.close()


def mobile(browser, origin):
    context = browser.new_context(viewport={'width':390,'height':844}, device_scale_factor=2,
                                  has_touch=True,is_mobile=True)
    page = context.new_page()
    page.goto(origin)
    check_title(page)
    assert page.locator('#randomBtn').is_visible()
    assert page.locator('[data-theme-select]').is_visible()
    capture(page,'mobile')
    page.locator('[data-start]').tap()
    page.locator('.dojo-touch').wait_for(state='visible')
    page.wait_for_timeout(180)
    capture(page,'mobile-dojo',page.locator('#inkDojo'))
    session = context.new_cdp_session(page)
    # Real simultaneous touch contacts, routed through Chromium's input pipeline.
    page.locator('.dojo-stage').scroll_into_view_if_needed()
    move = page.locator('[data-input=right]').bounding_box()
    hit = page.locator('[data-input=hit]').bounding_box()
    touches = [{'x': int(b['x']+b['width']/2), 'y': int(b['y']+b['height']/2), 'id': i}
               for i,b in enumerate((move,hit))]
    session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':touches})
    page.wait_for_function("() => +document.querySelector('[data-score]').textContent > 0")
    session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    page.wait_for_function("!document.querySelector('[data-held]')")
    page.locator('[data-input=jump]').tap()
    page.locator('[data-input=evade]').tap()
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    print('Mobile: layout, controls and simultaneous movement + successful attack OK')
    context.close()


def pwa_update(browser, origin):
    Site.legacy = True
    context = browser.new_context()
    page = context.new_page()
    page.goto(origin)
    page.wait_for_function("() => !!navigator.serviceWorker.controller")
    assert page.evaluate("caches.has('eon-games-portal-fixture')")
    Site.legacy = False
    Site.fail_optional = True
    try:
        page.evaluate("navigator.serviceWorker.getRegistration().then(reg => reg.update()).then(() => true)")
        page.wait_for_function("""async () => {
            return navigator.serviceWorker.controller?.state === 'activated' &&
            !(await caches.has('eon-games-portal-fixture')) &&
              (await caches.keys()).some(key => key.startsWith('eon-games-portal-'));
        }""")
        # Activation and the first controlled navigation are separate browser tasks.
        for _ in range(12):
            controlled = page.goto(origin + 'index.html')
            if controlled and controlled.from_service_worker:
                break
            page.wait_for_timeout(250)
        else:
            raise AssertionError('Updated worker did not intercept the main navigation.')
        assert not page.evaluate("caches.match('assets/ink-dojo/brush.webp').then(Boolean)")
        assert page.locator('.brand img').evaluate('img => img.decode().then(() => img.naturalWidth)') == 192
        page.context.set_offline(True)
        reopened = page.context.new_page()
        offline = reopened.goto(origin)
        assert offline and offline.from_service_worker
        check_title(reopened)
        assert reopened.locator('.brand img').evaluate('img => img.decode().then(() => img.naturalWidth)') == 192
        reopened.close()
        page.context.set_offline(False)
    finally:
        Site.fail_optional = False
    assert page.evaluate("fetch('assets/ink-dojo/brush.webp').then(r => r.ok)")
    page.wait_for_function("async () => !!(await caches.match('assets/ink-dojo/brush.webp'))")
    print('PWA: legacy cache migrated, optional 503 tolerated, portal offline and optional asset recovered OK')
    context.close()


def game_lifecycle(browser, origin):
    page = browser.new_page(viewport={'width':1024,'height':768})
    page.goto(origin)
    page.locator('[data-start]').click()
    page.wait_for_function("document.querySelector('#inkDojo').dataset.mode === 'play'")
    page.keyboard.press('p')
    assert page.locator('#inkDojo').get_attribute('data-mode') == 'paused'
    page.keyboard.press('Escape')
    assert page.locator('#inkDojo').get_attribute('data-mode') == 'play'
    page.once('dialog', lambda dialog: dialog.dismiss())
    page.locator('[data-demo]').click()
    assert page.locator('#inkDojo').get_attribute('data-mode') == 'play'
    page.once('dialog', lambda dialog: dialog.accept())
    page.locator('[data-demo]').click()
    assert page.locator('#inkDojo').get_attribute('data-mode') == 'demo'
    page.locator('[data-start]').click()
    page.wait_for_function("document.querySelector('#inkDojo').dataset.mode === 'play'")
    page.evaluate("""() => {
        window.testWebGL = document.querySelector('.dojo canvas').getContext('webgl2')
            .getExtension('WEBGL_lose_context');
        window.testWebGL.loseContext();
    }""")
    page.get_by_text('3D 화면 복구 중').wait_for()
    page.evaluate("window.testWebGL.restoreContext()")
    page.get_by_text('3D 화면 복구 중').wait_for(state='hidden')
    assert page.locator('#inkDojo').get_attribute('data-mode') == 'play'
    print('Dojo: pause/resume, demo confirmation and WebGL context recovery OK')
    page.close()


def webgl_fallback(browser, origin):
    page = browser.new_page()
    page.add_init_script("""{
        const context = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind,...args) {
            return kind.startsWith('webgl') ? null : context.call(this,kind,...args);
        };
    }""")
    page.goto(origin)
    page.locator('[data-start]').click()
    page.locator('[data-fallback]').wait_for()
    assert page.locator('[data-fallback] a').get_attribute('href') == 'https://game-ink-fist.moip.ai.kr/'
    print('WebGL unavailable: reachable original-game fallback OK')
    page.close()


def reduced_and_no_js(browser, origin):
    page = browser.new_page(viewport={'width':320,'height':700},reduced_motion='reduce')
    page.goto(origin)
    check_title(page)
    page.locator('#dojo').scroll_into_view_if_needed()
    page.wait_for_timeout(800)
    assert page.locator('#inkDojo').get_attribute('data-mode') == 'ready'
    page.locator('[data-start]').click()
    assert page.locator('#inkDojo').get_attribute('data-mode') == 'play'
    page.close()
    context = browser.new_context(java_script_enabled=False)
    page = context.new_page()
    page.goto(origin)
    check_title(page)
    assert page.locator('[data-play-link]').count() == len(GAMES)
    assert not page.locator('#randomBtn').is_visible()
    print('320px reduced motion and JavaScript-disabled catalog OK')
    context.close()


if __name__ == '__main__':
    if EVIDENCE:
        MEDIA.mkdir(exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1',0),Site) as server, sync_playwright() as pw:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        chromium = os.environ.get('CHROMIUM_PATH') or shutil.which('chromium')
        browser = pw.chromium.launch(executable_path=chromium,
                args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        base = f'http://127.0.0.1:{server.server_port}'
        desktop(browser,base+PROJECT+'/')
        mobile(browser,base+'/')
        pwa_update(browser,base+'/')
        game_lifecycle(browser,base+'/')
        webgl_fallback(browser,base+'/')
        reduced_and_no_js(browser,base+'/')
        browser.close()
        server.shutdown()
