"""Run from repo root: uv run --no-project --with playwright python tests/casino-reels.py
Disposable browser-local Workshop, no running site or shared build needed.
"""
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

# Observe the real R3F frame loop, not a guessed duration. These probes are only
# in the temporary bundle. The game and local Workshop still do the actual work.
BUILD = r"""
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
await build({
  stdin: {contents: `import './src/styles.css'; import {createRoot} from 'react-dom/client';
    import PlayerHub from './src/player/PlayerHub'; createRoot(document.querySelector('#root')).render(<PlayerHub/>);`,
    loader: 'tsx', resolveDir: process.cwd()},
  bundle: true, outfile: process.argv[1], jsx: 'automatic', format: 'esm', loader: {'.webp':'empty','.png':'empty','.woff2':'empty'},
  define: {'import.meta.env': JSON.stringify({BASE_URL:'/',PROD:true}), 'process.env.NODE_ENV':'"production"',
    __PIRSTALE_PLAYER_BASE__:'false',__PIRSTALE_PLAYER_MALE__:'false',__PIRSTALE_PLAYER_FACES__:'[]'},
  plugins:[{name:'reel-probes',setup(api){
    api.onLoad({filter:/(CasinoSplats|CasinoRoom|CasinoCoins|PatchPixelFx)\.tsx$/},async ({path})=>({loader:'tsx',
      contents:(await readFile(path,'utf8'))
        .replace(/import\.meta\.glob\([^)]+\)/g,'{}')
        .replace('if (moving || state.pull', 'window.frame(moving, spinning || doubling); if (moving || state.pull')
        .replace('const atMachine =', 'window.game = game; const atMachine =')
        .replace('const coins = Math.min(MAX_COINS', 'window.tray = display; const coins = Math.min(MAX_COINS')
    }))
  }}]
})
"""
INIT = """
const profile = crypto.randomUUID();
localStorage.setItem('card-raid.workshop.v3',JSON.stringify({profile,copies:{}}));
localStorage.setItem('pirstale.local.profiles.v6',JSON.stringify({[profile]:{gold:21.25}}));
window.wallet = () => JSON.parse(localStorage.getItem('pirstale.local.profiles.v6'))[profile].gold;
window.setGold = gold => {
  const key = 'pirstale.local.profiles.v6', data = JSON.parse(localStorage.getItem(key));
  data[profile].gold = gold;
  localStorage.setItem(key,JSON.stringify(data));
};
// Delay an actual pre-spin poll, or simulate losing an already committed receipt.
const read = Response.prototype.json;
Response.prototype.json = async function() {
  const data = await read.call(this);
  if (data.economyResult) {
    if (window.dropReceipt) { window.dropReceipt = false; throw Error('test: lost receipt'); }
  } else if (window.delayRead && typeof data.gold === 'number') {
    window.delayRead = false;
    await new Promise(resolve => { window.releaseRead = resolve; });
  }
  return data;
};
window.header = () => parseFloat(document.querySelector('.v2-gold-pill,.player-gold')?.lastChild.textContent.trim().replace(',','.'));
const random = crypto.getRandomValues.bind(crypto);
crypto.getRandomValues = a => a instanceof Uint32Array && a.length === 1 && window.roll != null
  ? a.fill(Math.floor(window.roll * 2 ** 32)) : random(a);
new MutationObserver(() => {
  if (window.round && header() !== round.before) round.changed ??= performance.now();
}).observe(document, {subtree:true, characterData:true});
window.frame = (moving, turning) => {
  if (!window.round || round.done) return;
  if (moving) {
    round.frames++;
    if (!turning) round.coasting++;
    if (header() !== round.before || tray !== round.before || !game.disabled || game.canDouble || game.canHold ||
        document.querySelector('.player-feedback')?.textContent) {
      round.leak ??= {header:header(), tray, turning, enabled:!game.disabled, msg:document.querySelector('.player-feedback')?.textContent};
    }
  } else if (round.frames) round.done = performance.now();
};
window.pull = (roll, double = false) => {
  window.roll = roll;
  window.round = {before:header(), frames:0, coasting:0};
  if (double) game.double(); else document.querySelector('.casino-access button').click();
};
"""


def check(page):
    page.wait_for_function('window.game && header() === 21.25 && window.tray === 21.25 && !document.querySelector(".casino-loading")')
    page.locator('.casino-access button', has_text='Hedelmäpeli').evaluate('el => el.click()')
    page.wait_for_function("game.station === 'machine' && !game.disabled")
    page.evaluate("window.delayRead = true; dispatchEvent(new Event('online'))")
    page.wait_for_function('!!window.releaseRead')
    for name, roll, double in [('gold', .25, False), ('double miss', .75, True), ('loss', .95, False), ('held', .89, False)]:
        if name == 'held':
            page.evaluate('game.toggleHold(1); game.toggleHold(2)')
            page.wait_for_function('game.holds[1] && game.holds[2]')
        page.evaluate('([roll, double]) => pull(roll, double)', [roll, double])
        page.wait_for_function('round.frames > 0 && wallet() !== round.before')
        page.evaluate("dispatchEvent(new Event('pirstale:inventory'))")
        page.wait_for_function('round.coasting > 0')
        if name == 'loss':
            # A different reward during the coast: reveal the latest server value.
            page.evaluate("setGold(28.75); dispatchEvent(new Event('online'))")
        if name == 'gold':
            page.evaluate('game.spin(); game.select(null)')
            page.wait_for_function('game.station === null')
            page.evaluate("game.select('machine')")
        page.wait_for_function('round.done')
        page.wait_for_function('header() === wallet() && tray === wallet() && !game.disabled', timeout=1500)
        result = page.evaluate('round')
        assert result['coasting'] and 'leak' not in result, (name, result)
        assert 0 <= result['changed'] - result['done'] < 250, (name, result)
        assert page.evaluate('!!game.canDouble') == (name == 'gold')
        if name == 'gold':
            page.evaluate('releaseRead()')
            page.wait_for_timeout(100)
            assert page.evaluate('header() === 23.25 && wallet() === 23.25')
        print(name, result, 'settled:', page.evaluate('header()'))

    page.evaluate("pull(.25)")
    page.wait_for_function('round.coasting > 0')
    page.evaluate("location.hash = 'log'")
    page.wait_for_function('!document.querySelector(".casino-access") && header() === wallet()')
    assert not page.locator('.player-feedback').count()
    print('left during coast; settled:', page.evaluate('header()'))

    page.emulate_media(reduced_motion='reduce')
    page.evaluate("location.hash = 'slots'")
    page.wait_for_function('document.querySelector(".casino-access[data-scene=true]")')
    page.locator('.casino-access button', has_text='Hedelmäpeli').evaluate('el => el.click()')
    page.wait_for_function("game.station === 'machine' && !game.disabled")
    page.evaluate('window.dropReceipt = true; pull(.25)')
    page.wait_for_function('document.querySelector(".lobby-retry") && header() === wallet() && header() !== round.before')
    committed = page.evaluate('wallet()')
    page.locator('.lobby-retry').evaluate('el => el.click()')
    page.wait_for_function('!document.querySelector(".lobby-retry") && !game.disabled && game.canDouble')
    assert committed == page.evaluate('wallet()') == page.evaluate('header()')
    print('reduced motion, lost receipt and retry:', committed)

    page.evaluate('setGold(0); pull(.25)')
    page.wait_for_function('header() === 0 && tray === 0 && !game.spinning && game.disabled')
    assert 'Tarkista saldo' in page.locator('.player-feedback').inner_text()
    print('409 resync: 0')


with tempfile.TemporaryDirectory() as out, sync_playwright() as pw:
    subprocess.run(['node', '--input-type=module', '-e', BUILD, str(Path(out)/'game.js')], check=True)
    browser = pw.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(25000)

    def local(route):
        url = urlsplit(route.request.url)
        if url.netloc != '127.0.0.1' or url.path.startswith('/api/'):
            return route.abort()
        if url.path == '/play/':
            return route.fulfill(content_type='text/html', body='<!doctype html><meta charset=utf-8><link rel=stylesheet href=/game.css><div id=root></div><script type=module src=/game.js></script>')
        root = Path(out) if url.path in ('/game.js', '/game.css') else Path('public')
        path = (root / url.path.lstrip('/')).resolve()
        if path.is_relative_to(root.resolve()) and path.is_file():
            return route.fulfill(path=path, content_type={'.js':'text/javascript','.css':'text/css'}.get(path.suffix))
        return route.abort()

    page.route('**/*', local)
    page.add_init_script(INIT)
    try:
        page.goto('http://127.0.0.1/play/#slots', wait_until='domcontentloaded')
        check(page)
        page.add_init_script('window.Twitch = {ext:{onAuthorized:fn => fn({})}}')
        page.emulate_media(reduced_motion='no-preference')
        page.reload(wait_until='domcontentloaded')
        page.wait_for_function('document.querySelector(".player-gold") && header() === 21.25 && window.tray === 21.25 && !document.querySelector(".casino-loading")')
        page.locator('.casino-access button', has_text='Hedelmäpeli').evaluate('el => el.click()')
        page.wait_for_function("game.station === 'machine' && !game.disabled")
        page.evaluate('pull(.95)')
        page.wait_for_function('round.coasting > 0')
        page.evaluate("dispatchEvent(new Event('online'))")
        page.wait_for_function('round.done && header() === wallet() && tray === wallet()')
        assert page.evaluate('!round.leak && header() === 20.25')
        print('extension loss:', page.evaluate('round'))
        assert not errors, errors
    finally:
        print('Page errors:', errors[:3])
        page.goto('about:blank')
        page.unroute_all(behavior='wait')
        browser.close()
