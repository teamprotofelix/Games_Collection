"""Validate generated catalog, binary assets and optional EQ snapshot parity."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path
from unittest import TestCase, main
from urllib.parse import urljoin

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT/'data/games.json').read_text())
ARGS = argparse.ArgumentParser()
ARGS.add_argument('--eq', type=Path)
OPTIONS, UNIT_ARGS = ARGS.parse_known_args()


class CatalogTests(TestCase):
    def test_rebuild_is_deterministic(self):
        generated = [ROOT/'sw.js',ROOT/'index.html',ROOT/'data/games.js',*ROOT.glob('games/*.html')]
        before = [hashlib.sha256(entry.read_bytes()).digest() for entry in generated]
        subprocess.run(['python', 'build_site.py'], cwd=ROOT, check=True, capture_output=True)
        self.assertEqual(before,[hashlib.sha256(entry.read_bytes()).digest() for entry in generated])

    def test_portal_links_and_game_covers(self):
        self.assertEqual(len(DATA),len({game['id'] for game in DATA}))
        self.assertEqual(len(DATA),len({game['play'] for game in DATA}))
        for game in DATA:
            with self.subTest(game=game['id']):
                self.assertTrue((ROOT/f"games/{game['id']}.html").is_file())
                with Image.open(ROOT/f"assets/covers/{game['id']}.webp") as cover:
                    self.assertEqual(cover.format,'WEBP')
                    self.assertAlmostEqual(cover.width/cover.height,16/9,delta=.02)
        self.assertIn('skill',[game['id'] for game in DATA])
        self.assertEqual(next(game['mode'] for game in DATA if game['id']=='ashen-frontier'),'싱글플레이')

    def test_eq_snapshot(self):
        if OPTIONS.eq is None:
            self.skipTest('Pass --eq /path/to/enter to compare upstream files.')
        script = (OPTIONS.eq/'index.html').read_text()
        raw = script.split('const GAMES = ',1)[1].split('// ===== Character roster',1)[0].strip().rstrip(';')
        original = json.loads(subprocess.check_output(['node','-e',f'console.log(JSON.stringify({raw}));']))
        cards = {game['eq_id']:game for game in DATA if 'eq_id' in game}
        self.assertEqual(set(cards),{game['id'] for game in original})
        for source in original:
            game=cards[source['id']]
            with self.subTest(game=source['id']):
                self.assertEqual(game['name'],source['titleKo'])
                self.assertEqual(game['en'],source['titleEn'])
                self.assertEqual(game['description'],source['descKo'])
                self.assertEqual(game['english_description'],source['descEn'])
                self.assertEqual(game['play'],urljoin('https://enter.moip.ai.kr/',source['href']))
                self.assertEqual(game['features'],source['chipsKo'])
                self.assertEqual(game['status'],source['badgeKo'])
                if source['img'].endswith('.webp'):
                    self.assertEqual((OPTIONS.eq/source['img']).read_bytes(),
                                     (ROOT/f"assets/covers/{game['id']}.webp").read_bytes())

    def test_sprite_frames_have_alpha_padding_and_motion(self):
        path = ROOT/'assets/sprites'
        for metadata in json.loads((path/'frames.json').read_text()).values():
            with self.subTest(sprite=metadata['file']), Image.open(path/metadata['file']) as sheet:
                width,height = metadata['width'],metadata['height']
                self.assertEqual(sheet.mode,'RGBA')
                self.assertEqual(sheet.size,(width*metadata['frames'],height))
                hashes = set()
                for frame in range(metadata['frames']):
                    image = sheet.crop((frame*width,0,(frame+1)*width,height))
                    hashes.add(hashlib.sha256(image.tobytes()).digest())
                    x,y,right,bottom = image.getchannel('A').getbbox()
                    self.assertTrue(x > 0 and y > 0 and right < width and bottom < height)
                self.assertGreater(len(hashes),1)

    def test_manifest_icons(self):
        manifest = json.loads((ROOT/'manifest.webmanifest').read_text())
        self.assertEqual((manifest['id'],manifest['start_url'],manifest['scope']),
                         ('./index.html','./index.html','./'))
        for meta in manifest['icons']:
            with self.subTest(icon=meta['src']), Image.open(ROOT/meta['src']) as icon:
                self.assertEqual(icon.size,tuple(map(int,meta['sizes'].split('x'))))
                if meta['purpose'] == 'any':
                    self.assertEqual(icon.mode,'RGBA')
                    self.assertEqual(icon.getpixel((0,0))[-1],0)
                else:
                    self.assertEqual(icon.mode,'RGB')

    def test_cache_lists_exist(self):
        source = (ROOT/'sw.js').read_text()
        for name in ('core','optional'):
            items = json.loads(re.search(fr'const {name} = (\[.*?\]);',source,re.S).group(1))
            self.assertTrue(all((ROOT/item).is_file() for item in items))


if __name__ == '__main__':
    main(argv=[__file__,*UNIT_ARGS],verbosity=2)
