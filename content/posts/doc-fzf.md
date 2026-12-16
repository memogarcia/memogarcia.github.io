---
title: "Modular CLI Documentation Fuzzy Finder"
date: 2019-06-14T15:03:30+01:00
draft: false
---

I built `doc-fzf` to learn how to use `fzf`. Type the name of a module, narrow down the matches and open the documentation from the terminal.

> **Archive · 2019.** The [PyPI release](https://pypi.org/project/doc-fzf/) is from 2019. I haven’t retested the original package on a current Python installation.

## Usage

```bash
doc-fzf ansible
doc-fzf ansible -q yum
```

The original command accepted the following arguments.

```bash
doc-fzf -h

usage: doc-fzf.py [-h] [-q QUERY] module_name

doc-fzf.

positional arguments:
module_name  Name of the module to search

optional arguments:
-h, --help   show this help message and exit
-q QUERY     Query the docs
```

## Extending Doc-FZF

`doc-fzf` is a modular application. I designed each module to collect links for one documentation source.

In this example the module has three parts.

* A class called `Scrapper(FZFDoc)`
* `self.documentation_url` attribute
* `def get_documentation(self):` which yields one `(url, description)` pair per entry

```python
from doc_fzf.pyfzf import FZFDoc


class Scrapper(FZFDoc):
    def __init__(self):
        self.base_url = "https://docs.python.org/3"
        self.documentation_url = "{0}/py-modindex.html".format(self.base_url)
        FZFDoc.__init__(self, self.documentation_url)

    def get_documentation(self):
        """Yield one (url, description) tuple per link."""
        # Supply a reader for your own documentation source.
        docs = get_online_documentation()
        for doc in docs:
            yield (doc.url, doc.description)
```

## References

* [fzf, A command-line fuzzy finder](https://github.com/junegunn/fzf)
* [iterfzf, Pythonic interface to fzf, a CLI fuzzy finder](https://github.com/dahlia/iterfzf)
