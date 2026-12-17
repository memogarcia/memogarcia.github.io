"""Index published HTML only. Run after the site build and before deployment."""
import json
from html.parser import HTMLParser
from urllib.parse import urlsplit
from pathlib import Path
import sys

class Passages(HTMLParser):
    # The flat feed merges headings, code and prose. Preserve real text
    # boundaries and the nearest heading for browsers without text fragments.
    blocks = {'h2','h3','h4','h5','h6','p','li','dt','dd','blockquote','pre',
              'ul','ol','table','td','th','tr','caption','figure','br','div'}
    skip = {'style','script','svg','button','figcaption','iframe','video'}
    def __init__(self):
        super().__init__()
        self.rows = []
        self.date = ''
        self.chunk = []
        self.section = ''
        self.kind = ''
        self.active = False
        self.ignored = 0
    def emit(self):
        value = ''.join(self.chunk)
        self.chunk.clear()
        value = value.strip() if self.kind == 'code' else ' '.join(value.split())
        if value:
            self.rows.append([value, self.section, self.kind])
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'time' and not self.date:
            self.date = attrs.get('datetime','')[:10]
        if not self.active and tag=='div' and attrs.get('class') in ('prose','lab-index'):
            self.active = True
        if not self.active:
            return
        if tag in self.skip:
            self.ignored += 1
        if self.ignored or self.kind=='code':
            return
        if tag in self.blocks:
            self.emit()
            self.kind = ''
            if tag.startswith('h'):
                self.section = attrs.get('id','')
                self.kind = 'heading'
            if tag=='pre':
                self.kind = 'code'
            if tag in ('td','th'):
                self.kind = 'cell'
    def handle_data(self,data):
        if self.active and not self.ignored:
            self.chunk.append(data)
    def handle_endtag(self, tag):
        if not self.active:
            return
        if tag in self.skip:
            self.ignored = max(0,self.ignored-1)
        if self.ignored or (self.kind=='code' and tag!='pre'):
            return
        if tag in self.blocks or tag=='article':
            self.emit()
            self.kind = ''
        if tag=='article':
            self.active=False

class Links(HTMLParser):
    """Collect project and tool names and descriptions from their visible links."""
    def __init__(self, kind):
        super().__init__()
        self.kind = kind
        self.active = False
        self.href = None
        self.field = None
        self.entries = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        target = 'projects' if self.kind == 'Project' else 'tool-list'
        if target in attrs.get('class', '').split():
            self.active = True
        if not self.active:
            return
        if tag == 'a':
            self.href = attrs['href']
            self.parts = {'name': '', 'description': '', 'tags': ''}
            self.field = 'name'
        if self.href:
            if tag == 'small' or (tag == 'span' and self.kind == 'Project'):
                self.field = 'description'
            elif tag == 'span':
                self.field = 'tags' if 'lang' in attrs else 'name'

    def handle_data(self, data):
        if self.href and self.field:
            self.parts[self.field] += data

    def handle_endtag(self, tag):
        if tag in ('ul','section'):
            self.active = False
        if tag in ('span','small'):
            self.field = None
        if tag != 'a' or not self.href:
            return
        tags = self.parts['tags'].strip()
        if self.kind == 'Tool':
            if not self.href.startswith('/tools/'):
                raise ValueError(self.href)
            if self.href.endswith('/cut/'):
                tags += ' video editor'
            if self.href.split('/')[-2] in ('breathing','meditation','fasting','pomodoro'):
                tags += ' timer'
        else:
            if not self.href.startswith('https://'):
                raise ValueError(self.href)
            if self.href.startswith('https://github.com/'):
                tags += ' GitHub Git diffs markdown editor macOS'
        self.entries.append(dict(url=self.href,kind=self.kind,date='',tags=tags.strip(),
                                 title=self.parts['name'].strip(),blocks=[[self.parts['description'].strip()]]))
        self.href = None


def build(root):
    # Respect searchHidden and the site's publication rules. Never walk content/.
    published = json.loads((root / 'index.json').read_text())
    catalog = []
    for doc in published:
        path = urlsplit(doc['permalink']).path
        if not path.startswith('/') or not path.endswith('/') or '..' in path.split('/'):
            raise ValueError(path)
        parser = Passages()
        parser.feed((root / path.lstrip('/') / 'index.html').read_text())
        parser.close()
        kind = 'Page'
        tags = ''
        if path == '/labs/' or path.startswith('/posts/multi-region-'):
            kind = 'Lab'
            tags = 'Kubernetes'
        elif path.startswith('/posts/'):
            kind = 'Post'
            if path.endswith('/apple-intelligence-vs-gemma/'):
                tags = 'AI LLM local models'
        elif path.startswith('/stories/'):
            kind = 'Story'
            tags = 'fiction'
        elif path == '/about/':
            tags = 'Memo García'
        catalog.append(dict(url=path, title=doc['title'], date=parser.date,
                            kind=kind, tags=tags, blocks=parser.rows))
    for kind, filename in [('Tool','tools/index.html'), ('Project','index.html')]:
        links = Links(kind)
        links.feed((root / filename).read_text())
        links.close()
        catalog.extend(links.entries)
    (root / 'search/index.json').write_text(json.dumps(catalog,ensure_ascii=False,separators=(',',':')))
    print(f'Indexed {len(catalog)} results with {sum(len(d["blocks"]) for d in catalog)} passages.')


if __name__ == '__main__':
    build(Path(sys.argv[1]))
