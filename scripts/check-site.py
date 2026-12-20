"""Validate a Hugo build without invoking Hugo. Run: python3 scripts/check-site.py public"""
from datetime import datetime, timezone
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlparse
import xml.etree.ElementTree as ET

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'public')
repo = Path(__file__).resolve().parents[1]


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.h1 = self.headers = self.pre = self.blocks = 0
        self.assets = []
        self.nav_links = []
        self.links = []
        self.main_nav = self.prose = self.in_discussion = self.summary = self.collapsed = False
        self.comments = []
        self.backlink = None
        self.canonical = None
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = attrs.get('class', '').split()
        self.h1 += tag == 'h1'
        self.headers += 'site-header' in classes
        self.pre += tag == 'pre'
        self.blocks += 'code-block' in classes
        if tag == 'nav' and attrs.get('aria-label') == 'Main navigation':
            self.main_nav = True
        if tag == 'a' and 'href' in attrs:
            self.links.append(urlparse(attrs['href']))
        if self.main_nav and tag == 'a':
            self.nav_links.append(urlparse(attrs['href']).path)
        if 'prose' in classes:
            self.prose = True
        if tag == 'details' and attrs.get('id') == 'discussion':
            self.in_discussion = 'open' not in attrs
        if self.in_discussion and tag == 'summary':
            self.summary = True
        if 'giscus' in classes:
            self.collapsed = self.in_discussion and self.summary
            self.comments.append(attrs)
        if tag == 'meta' and attrs.get('name') == 'giscus:backlink':
            self.backlink = attrs.get('content')
        if tag == 'script' and 'src' in attrs:
            self.assets.append(attrs['src'])
        if tag == 'link' and attrs.get('rel') == 'stylesheet':
            self.assets.append(attrs['href'])
        if tag == 'link' and attrs.get('rel') == 'canonical':
            self.canonical = attrs['href']

    def handle_endtag(self, tag):
        if tag == 'nav':
            self.main_nav = False
        if tag == 'details':
            self.in_discussion = False

    def check_layout(self, path):
        assert self.nav_links.count('/posts/') == 1, f'Missing or duplicate writing link: {path}'
        assert self.nav_links.count('/search/') == 1, f'Missing or duplicate search link: {path}'
        assert '/archives/' not in self.nav_links, f'Duplicate writing index in navigation: {path}'
        if self.prose:
            assert any('/blog/prose.' in asset for asset in self.assets), f'Missing article styles: {path}'
        if self.comments:
            assert self.collapsed, f'Expected a closed discussion with a summary: {path}'


assert (root / 'index.html').is_file(), 'Build artifact missing: index.html'
assert (root / 'CNAME').read_text().strip() == 'memo.mx'
assert not any(path.is_file() for folder in root.rglob('node_modules') for path in folder.rglob('*')), 'Dependency files leaked into build'
for folder in ('preview', 'content', 'themes', 'layouts', 'scripts', 'src'):
    assert not (root / folder).exists(), f'Source folder leaked into build: {folder}'

published = {'posts': 0, 'stories': 0}
drafts = 0
comment_pages = {root / 'about/index.html'}
giscus_enabled = bool(re.search(r'^  giscus:\s*\n    enabled:\s*true\s*$', (repo / 'config.yml').read_text(), re.M))
for section in published:
    for source in (repo / 'content' / section).glob('*.md'):
        if source.stem == '_index':
            continue
        text = source.read_text()
        front_match = re.match(r'\A---\s*\n(.*?)^---\s*$', text, re.M | re.S)
        # Hugo accepts content without front matter, including empty files.
        front = front_match[1] if front_match else ''
        draft = bool(re.search(r'^draft:\s*true\s*$', front, re.M))
        date_match = re.search(r'^date:\s*(.+)$', front, re.M)
        # Some existing posts use a one-digit hour, which Hugo accepts.
        date_text = re.sub(r'T(\d):', r'T0\1:', date_match[1].strip().strip('"\'').replace('Z', '+00:00')) if date_match else '0001-01-01T00:00:00+00:00'
        date = datetime.fromisoformat(date_text)
        if date.tzinfo is None:
            date = date.replace(tzinfo=timezone.utc)
        path = root / section / source.stem / 'index.html'
        if draft or date > datetime.now(timezone.utc):
            assert not path.exists(), f'Draft/future content published: {source.name}'
            drafts += 1
        else:
            assert path.is_file(), f'Published content missing: {source.name}'
            published[section] += 1
            comment_pages.add(path)

checked = 0
comments = 0
for path in root.rglob('*.html'):
    if path.relative_to(root).parts[0] == 'little-pond':
        continue
    page = Page(path.read_text())
    if not page.headers:  # Hugo alias redirects have no site layout.
        continue
    page.check_layout(path)
    assert page.h1 == 1, f'Expected one page title: {path}'
    assert page.canonical, f'Missing canonical URL: {path}'
    if path in comment_pages and path.relative_to(root).parts[0] == 'posts':
        assert page.assets.count('/js/page-telemetry.js') == 1, f'Missing or duplicate post session collector: {path}'
    assert page.pre == page.blocks, f'Unstyled code blocks: {path}'
    assert bool(page.comments) == (giscus_enabled and path in comment_pages), f'Incorrect comments availability: {path}'
    if page.comments:
        assert len(page.comments) == 1, f'Duplicate comments embed: {path}'
        settings = page.comments[0]
        for key in ('repo', 'repo-id', 'category', 'category-id'):
            assert settings.get(f'data-{key}'), f'Missing Giscus {key}: {path}'
        assert settings.get('data-mapping') == 'pathname', f'Unstable comment mapping: {path}'
        assert settings.get('data-strict') == '1', f'Comment matching must be strict: {path}'
        assert settings.get('data-reactions-enabled') == '1', f'Page reactions disabled: {path}'
        assert settings.get('data-loading') == 'lazy', f'Comments must load lazily: {path}'
        assert page.backlink == page.canonical, f'Incorrect canonical discussion backlink: {path}'
        assert any('/blog/comments.' in asset for asset in page.assets), f'Missing comments loader: {path}'
        for mode in ('light', 'dark', 'device'):
            theme = settings.get(f'data-theme-{mode}')
            assert theme and theme.startswith(f'/blog/giscus-{mode}-theme.'), f'Missing custom Giscus {mode} theme: {path}'
            page.assets.append(theme)
        comments += 1
    for asset in page.assets:
        url = urlparse(asset)
        if url.netloc and url.netloc not in ('memo.mx', '127.0.0.1:4174', 'localhost:4174'):
            continue
        assert (root / unquote(url.path).lstrip('/')).is_file(), f'Missing asset: {asset}'
    checked += 1

for route in ('posts', 'stories', 'labs', 'about', 'archives', 'search', 'tools'):
    assert (root / route / 'index.html').is_file(), f'Missing page: {route}'


def check_indexes():
    # Curated links are hand picked. Flag stale links and accidental links to drafts.
    routes = ('', 'posts', 'about', 'labs', 'archives', 'tools')
    pages = {route: Page((root / route / 'index.html').read_text()) for route in routes}
    paths = {}
    for route, page in pages.items():
        paths[route] = [url.path for url in page.links if not url.scheme and url.path.startswith('/')]
        for url in paths[route]:
            target = root / unquote(url).lstrip('/')
            if url.endswith('/'):
                target /= 'index.html'
            assert target.is_file(), f'Broken link on /{route}: {url}'

    featured = {link.hostname for link in pages[''].links}
    assert {'networksbyanalogy.com', 'midflight.dev'} <= featured
    for route in ('', 'about'):
        assert 'https://istiobyexample.midflight.dev/' in {url.geturl() for url in pages[route].links}
    assert 'mooomooo.app' not in featured
    assert '/archives/' in paths[''] and '/archives/' in paths['posts']
    assert '/license.txt' in paths['about']
    assert '/cv.pdf' not in paths['about']
    assert not (root / 'cv.pdf').exists(), 'Private CV must not be published'
    assert '/saas-release-checklist.md' in {
        url.path for url in Page((root / 'posts/saas-template/index.html').read_text()).links
    }
    assert (root / 'saas-release-checklist.md').is_file()
    for route in ('', 'posts', 'archives'):
        posts = [url for url in paths[route] if url.startswith('/posts/') and url != '/posts/']
        if route == 'archives':
            assert len(set(posts)) == published['posts'], 'Archive incomplete'
        else:
            assert 0 < len(posts) < published['posts'], f'Expected selected writing on /{route}'
            assert len(posts) == len(set(posts)), f'Duplicate post on /{route}'


check_indexes()
assert 'class=lab-index' in (root / 'labs/index.html').read_text() or 'class="lab-index"' in (root / 'labs/index.html').read_text(), 'Labs layout missing'
focus = Page((root / 'posts/focus/index.html').read_text())
assert any('/blog/posts/focus.' in asset for asset in focus.assets), 'Focus stylesheet missing'
normal = Page((root / 'posts/complexity/index.html').read_text())
assert not any('/blog/posts/focus.' in asset for asset in normal.assets), 'Focus stylesheet leaked'
index = json.loads((root / 'index.json').read_text())
assert any('/posts/focus/' in page['permalink'] for page in index), 'Search index missing posts'
catalog = json.loads((root / 'search/index.json').read_text())
entries = {item['url']: item for item in catalog}
assert len(entries) == len(catalog), 'Duplicate search entries'
assert {item['url'] for item in catalog if item['kind'] not in ('Tool', 'Project')} == {
    urlparse(page['permalink']).path for page in index
}, 'Search differs from the published pages'
assert entries['/posts/focus/']['blocks'][0][0].strip()
assert entries['/posts/focus/']['date']
assert entries['/tools/cut/']['title'] == 'Cut'
assert entries['https://istiobyexample.midflight.dev/']['title'] == 'Istio by Example'
assert all(item['title'] for item in catalog)
ET.parse(root / 'index.xml')
ET.parse(root / 'sitemap.xml')
assert (root / 'img/me-main-page.png').is_file(), 'Legacy image mount missing'
assert (root / 'img/chapter-1-title.png').is_file(), 'New image mount missing'
for built in ('index.html', 'cut.js', 'cut.css'):
    assert (root / 'tools/cut' / built).is_file(), f'Cut build missing: {built} (run npm run build before Hugo)'
print(f'Checked {checked} pages, {published["posts"]} published posts, {published["stories"]} published stories, {drafts} excluded drafts/future pages, {comments} comment embeds, assets, code blocks, RSS, sitemap, search, and page styles.')
