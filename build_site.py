"""Build the public catalog and revisioned service-worker file from repository content."""
import hashlib
import html
import json
import re
from pathlib import Path
from string import Template
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
GAMES = json.loads((ROOT / 'data/games.json').read_text(encoding='utf-8'))


def escape(value):
    return html.escape(str(value), quote=True)


def validate():
    if not isinstance(GAMES, list) or not GAMES:
        raise ValueError('하나 이상의 게임이 필요합니다.')
    ids, destinations = set(), set()
    for game in GAMES:
        game_id = game['id']
        destination = urlsplit(game['play'])
        key = (destination.netloc.lower(), destination.path.rstrip('/').removesuffix('/index.html'),
               destination.query, destination.fragment)
        if not re.fullmatch(r'[a-z0-9-]+', game_id) or game_id in ids or key in destinations:
            raise ValueError(f'유효하지 않거나 중복된 게임: {game_id}')
        if destination.scheme != 'https' or not destination.hostname or destination.username:
            raise ValueError(f'유효하지 않은 게임 주소: {game_id}')
        if game.get('repo') and not game['repo'].startswith('https://github.com/'):
            raise ValueError(f'유효하지 않은 GitHub 주소: {game_id}')
        ids.add(game_id)
        destinations.add(key)
        game['guide'] = f'games/{game_id}.html'
        game['cover'] = f'assets/covers/{game_id}.webp'
        detail = game.get('detail_art', game['cover'])
        if not re.fullmatch(r'assets/(details|covers)/[a-z0-9-]+\.webp', detail):
            raise ValueError(f'유효하지 않은 상세 이미지: {detail}')
        for asset in (game['cover'], detail):
            if not (ROOT / asset).is_file():
                raise FileNotFoundError(asset)


def template(filename, **values):
    return Template((ROOT / 'templates' / filename).read_text(encoding='utf-8')).substitute(values)


def header(prefix=''):
    return f'''<header class="site-header"><div class="container header-row">
  <a class="brand" href="{prefix}index.html"><img src="{prefix}assets/icon-192.png" alt="" width="44" height="44"><b>EON <span>GAMES</span></b></a>
  <nav aria-label="주요 메뉴"><a href="{prefix}index.html#games">게임</a><a href="{prefix}index.html#dojo">수련장</a></nav>
  <label class="theme-control" hidden><span class="sr-only">색상 모드</span><select data-theme-select><option value="system">시스템</option><option value="light">라이트</option><option value="dark">다크</option></select></label>
</div></header>'''


def footer():
    return '''<footer class="site-footer"><div class="container">© 2026 EON Games <a href="https://github.com/teamprotofelix/Games_Collection" target="_blank" rel="noopener noreferrer">GitHub ↗</a></div></footer>'''


def repo_link(game, label='GitHub ↗', classes='btn btn-guide'):
    if not game.get('repo'):
        return ''
    return f'<a class="{classes}" href="{escape(game["repo"])}" aria-label="{escape(game["name"])} 원본 GitHub" target="_blank" rel="noopener noreferrer">{label}</a>'


def play_link(game, label='▶ 플레이'):
    return f'<a class="btn btn-play" href="{escape(game["play"])}" data-play-link="{game["id"]}" target="_blank" rel="noopener noreferrer" aria-label="{escape(game["name"])} 새 탭에서 플레이">{label}</a>'


def card(game, index):
    name = escape(game['name'])
    badges = [game.get('status'), game.get('mode')]
    tags = ''.join(f'<span>{escape(tag)}</span>' for tag in badges if tag)
    loading = 'eager' if index < 3 else 'lazy'
    preview = f"assets/thumbs/{game['id']}.webp"
    srcset = f' srcset="{preview} 1x, {game["cover"]} 2x"' if (ROOT / preview).is_file() else ''
    return f'''<article class="game-card" data-game="{game['id']}" style="--card-accent:var(--{escape(game['color'])})">
  <a class="card-cover" href="{game['guide']}" aria-label="{name} 게임 안내"><img src="{game['cover']}"{srcset} loading="{loading}" decoding="async" alt="{name} 대표 아트"></a>
  <div class="card-content">
    <div class="card-top"><div class="card-tags"><span class="genre-chip">{escape(game['genre'])}</span>{tags}</div><button class="favorite-btn" data-favorite="{game['id']}" type="button" aria-label="{name} 즐겨찾기 추가" aria-pressed="false" hidden>♡</button></div>
    <h3>{name}</h3><p class="game-en">{escape(game['en'])}</p><p class="card-desc">{escape(game['description'])}</p>
    <div class="card-actions">{play_link(game)}<a class="btn btn-guide" href="{game['guide']}">게임 안내</a>{repo_link(game, 'GH', 'btn btn-repo')}</div>
  </div>
</article>'''


def section(title, content):
    return f'<section class="detail-block"><h2>{title}</h2>{content}</section>' if content else ''


def list_items(items):
    return ''.join(f'<li>{escape(item)}</li>' for item in items)


def detail(game, previous, following):
    steps = ''.join(f'<li><strong>{escape(title)}</strong><p>{escape(desc)}</p></li>' for title, desc in game['steps'])
    controls = ''.join(f'<tr><th scope="row">{escape(title)}</th><td>{escape(desc)}</td></tr>' for title, desc in game['controls'])
    tips = list_items(game['tips'])
    return template('detail.html', header=header('../'), footer=footer(),
                    name=escape(game['name']), english=escape(game['en']), genre=escape(game['genre']),
                    description=escape(game['description']), world=escape(game['world']),
                    mode=escape(' · '.join(filter(None, (game.get('status'), game.get('mode'))))),
                    features=list_items(game['features']), play=play_link(game, '▶ 지금 플레이'),
                    repo=repo_link(game), art=escape(game.get('detail_art', game['cover'])),
                    steps=section('처음 시작하는 방법', f'<ol>{steps}</ol>' if steps else ''),
                    controls=section('조작 방법', f'<table><tbody>{controls}</tbody></table>' if controls else ''),
                    tips=section('알아두면 좋은 팁', f'<ul>{tips}</ul>' if tips else ''),
                    previous=escape(previous['name']), previous_id=previous['id'],
                    following=escape(following['name']), following_id=following['id'])


def write(path, contents):
    (ROOT / path).write_text(contents, encoding='utf-8')


def build():
    validate()
    write('index.html', template('index.html', description=escape('EON Games · 게임과 먹선 수련장을 한곳에서.'),
                                 header=header(), footer=footer(), count=len(GAMES),
                                 cards='\n'.join(card(game, index) for index, game in enumerate(GAMES))))
    for index, game in enumerate(GAMES):
        write(game['guide'], detail(game, GAMES[index - 1], GAMES[(index + 1) % len(GAMES)]))
    exclude = {'steps', 'controls', 'world', 'tips'}
    write('data/games.js', 'window.EON_GAMES = ' + json.dumps(
        [{k: v for k, v in row.items() if k not in exclude} for row in GAMES],
        ensure_ascii=False, indent=2) + ';\n')
    core = ['index.html', 'styles.css', 'theme.js', 'app.js', 'detail.js', 'data/games.js',
            'manifest.webmanifest', 'assets/portal-hero.webp', 'assets/favicon.png',
            'assets/apple-touch-icon.png', 'assets/icon-192.png', 'assets/icon-512.png',
            'assets/icon-maskable-192.png', 'assets/icon-maskable-512.png']
    core += [game['guide'] for game in GAMES]
    optional = [game['cover'] for game in GAMES]
    optional += [f"assets/thumbs/{game['id']}.webp" for game in GAMES
                 if (ROOT / 'assets/thumbs' / f"{game['id']}.webp").is_file()]
    optional += [game['detail_art'] for game in GAMES if 'detail_art' in game]
    for pattern in ('assets/sprites/*', 'assets/ink-dojo/*', 'minigame/ink-dojo/*.js', 'vendor/*.js'):
        optional += sorted(path.relative_to(ROOT).as_posix() for path in ROOT.glob(pattern) if path.is_file())
    worker = (ROOT / 'templates/service-worker.js').read_text(encoding='utf-8')
    revision = hashlib.sha256(worker.encode())
    for name in core + optional:
        revision.update(name.encode())
        revision.update(b'\0')
        revision.update((ROOT / name).read_bytes())
    write('sw.js', Template(worker).substitute(revision=revision.hexdigest()[:12],
          core=json.dumps(['./' + name for name in core], indent=2),
          optional=json.dumps(['./' + name for name in optional], indent=2)))
    print(f'{len(GAMES)} games · {len(core)} shell files · {len(optional)} optional assets')


if __name__ == '__main__':
    build()
