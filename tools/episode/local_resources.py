"""Check literal composition resource URLs before HyperFrames reads any HTML."""
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit

CSS_URL = re.compile(r'''(?:url\(\s*|@import\s+)(?:"([^"]*)"|'([^']*)'|([^\s)]+))''', re.I)
JS_URL = re.compile(r'''(?:\bfetch|\bimport|\bWebSocket|\bEventSource|\bsendBeacon)\s*\(\s*['"]((?:https?:|wss?:|//)[^'"]*)''', re.I)
ROOT = Path(sys.argv[1]).resolve()


def reference(source, value):
    value = value.strip()
    if not value or value.startswith(('#', 'data:')):
        return
    url = urlsplit(value)
    if url.scheme or url.netloc or value.startswith(('/', '\\')):
        raise ValueError(f'{source.relative_to(ROOT)}: нужен локальный ресурс ({url.scheme or "absolute"})')
    name = unquote(url.path)
    if '\\' in name:
        raise ValueError(f'{source.relative_to(ROOT)}: некорректный путь ресурса')
    # Native scene media paths can be relative to the composition root or to their containing file.
    candidates = [(base / name).resolve() for base in (source.parent, ROOT)]
    if not any(f.is_relative_to(ROOT) and f.is_file() for f in candidates):
        raise ValueError(f'{source.relative_to(ROOT)}: локальный ресурс не найден: {name}')


def css(source, text):
    for match in CSS_URL.finditer(re.sub(r'/\*.*?\*/', '', text, flags=re.S)):
        reference(source, next(part for part in match.groups() if part is not None))


def script(source, text):
    for match in JS_URL.finditer(text):
        reference(source, match[1])


class Resources(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.source = source
        self.block = None

    def handle_starttag(self, tag, attrs):
        if tag in ('style', 'script'):
            self.block = tag
        for key, value in attrs:
            if not value:
                continue
            if key in ('src', 'poster', 'data-composition-src') or (key in ('href','xlink:href') and tag in ('image','use','link','base')) or (tag=='object' and key=='data'):
                reference(self.source, value)
            elif key in ('srcset', 'imagesrcset'):
                # Local srcset candidates may carry a density/width descriptor.
                for item in re.split(r',\s*(?![^,\s]+;base64,)', value):
                    if item.strip():
                        reference(self.source, item.split()[0])
            elif key == 'style':
                css(self.source, value)

    def handle_endtag(self, tag):
        if tag == self.block:
            self.block = None

    def handle_data(self, text):
        if self.block == 'style':
            css(self.source, text)
        elif self.block == 'script':
            script(self.source, text)


try:
    for file in ROOT.rglob('*'):
        if any(s in ('.hyperframes','.thumbnails','.waveform-cache') for s in file.relative_to(ROOT).parts):
            continue
        if file.is_symlink():
            raise ValueError(f'Символическая ссылка: {file.relative_to(ROOT)}')
        suffix = file.suffix.lower()
        if suffix in ('.html', '.htm', '.svg'):
            parser = Resources(file)
            parser.feed(file.read_text('utf-8')); parser.close()
        elif suffix == '.css':
            css(file, file.read_text('utf-8'))
        elif suffix in ('.js', '.mjs'):
            script(file, file.read_text('utf-8'))
except (OSError, ValueError) as error:
    sys.exit(str(error))
