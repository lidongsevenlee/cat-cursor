"""Check the signed feed's metadata, then prepare versioned Pages downloads."""
import argparse
import hashlib
from pathlib import Path
import re
import shutil
import xml.etree.ElementTree as ET

LEGACY = 'CatCursor-universal.dmg'
BASE = 'https://github.com/lidongsevenlee/cat-cursor/releases/download'
NS = '{http://www.andymatuschak.org/xml-namespaces/sparkle}'


def prepare(tag, files, site=None):
    if not re.fullmatch(r'v[0-9]+\.[0-9]+\.[0-9]+', tag):
        raise SystemExit('版本标签无效')
    versioned = f'cat-cursor-{tag[1:]}.dmg'
    feed = files / 'appcast.xml'
    item = ET.parse(feed).find('./channel/item')
    asset = item.find('enclosure')
    name = asset.get('url', '').split('/')[-1]
    if (name not in (versioned, LEGACY) or asset.get('url') != f'{BASE}/{tag}/{name}'
            or item.findtext(NS + 'shortVersionString') != tag[1:]
            or not asset.get(NS + 'edSignature')):
        raise SystemExit('安装包和更新源不匹配')
    dmg = files / name
    if dmg.is_symlink() or not dmg.is_file() or str(dmg.stat().st_size) != asset.get('length'):
        raise SystemExit('安装包文件无效')
    digest = hashlib.sha256(dmg.read_bytes()).hexdigest()
    if (files / 'SHA256SUMS').read_text().splitlines() != [f'{digest}  {name}']:
        raise SystemExit('安装包和校验文件不匹配')

    if site:
        # The site and the newest published version may come from different commits.
        index = site / 'index.html'
        html, count = re.subn(r'href="\./(?:cat-cursor-[0-9]+\.[0-9]+\.[0-9]+|CatCursor-universal)\.dmg"',
                              f'href="./{versioned}"', index.read_text())
        if count not in (1, 2):
            raise SystemExit('请核对页面下载入口')
        index.write_text(html)
        shutil.copyfile(feed, site / 'appcast.xml')
        for dest in (versioned, LEGACY):
            shutil.copyfile(dmg, site / dest)
        (site / 'SHA256SUMS').write_text(f'{digest}  {versioned}\n')
    return name


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('tag')
    parser.add_argument('files', type=Path)
    parser.add_argument('--site', type=Path)
    args = parser.parse_args()
    print(prepare(args.tag, args.files, args.site))
