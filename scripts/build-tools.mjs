// Builds the TypeScript tools in src/tools into static/tools, and the ES
// modules in MODULES (such as the live wowo client), served by Hugo as-is.
// Run: node scripts/build-tools.mjs [--watch]
import { build, context } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, watch, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const WATCH = process.argv.includes('--watch');

// The Tools directory is also served directly from static/ without a site build.
const shell = ['style.css', 'theme.js', 'search.css'];
const blog = path.join(ROOT, 'assets/blog');
const out = path.join(ROOT, 'static/blog');
mkdirSync(out, { recursive: true });
const copyShell = file => copyFileSync(path.join(blog, file), path.join(out, file));
shell.forEach(copyShell);
if (WATCH) watch(blog, (_, file) => { if (shell.includes(file)) copyShell(file); });

// One search interface for both article templates and the static tools directory.
const search = {
  entryPoints: [path.join(blog, 'search.js')],
  outfile: path.join(out, 'search.js'),
  loader: { '.html': 'text' },
  bundle: true, format: 'iife', minify: !WATCH, target: ['es2020', 'safari15'],
};
if (WATCH) await (await context(search)).watch();
else await build(search);

// Each tool: TS entry, CSS entry, and an HTML shell assembled from partials.
const TOOLS = [
  {
    name: 'cut',
    src: 'src/tools/cut',
    out: 'static/tools/cut',
    js: { entry: 'main.ts', out: 'cut.js' },
    css: { entry: 'styles/index.css', out: 'cut.css' },
    html: { entry: 'index.html', out: 'index.html' },
  },
];

// Single ES modules that plain-JS pages import directly.
const MODULES = [{ name: 'wowo-live', entry: 'src/wowo/live.ts', out: 'static/wowo/live.js' }];

const INCLUDE_RE = /^([ \t]*)<!--\s*@include\s+(\S+)\s*-->[ \t]*$/gm;

// Resolves `<!-- @include partials/file.html -->` lines, keeping the indentation of the marker.
function assembleHtml(file, seen = new Set()) {
  if (seen.has(file)) throw new Error(`Circular @include: ${file}`);
  const next = new Set(seen).add(file);
  const raw = readFileSync(file, 'utf8');
  return raw.replace(INCLUDE_RE, (_, indent, rel) => {
    const body = assembleHtml(path.join(path.dirname(file), rel), next).replace(/\n$/, '');
    return body.split('\n').map((line) => (line ? indent + line : line)).join('\n');
  });
}

function writeHtml(tool) {
  const html = assembleHtml(path.join(ROOT, tool.src, tool.html.entry));
  writeFileSync(path.join(ROOT, tool.out, tool.html.out), html);
}

// Site-absolute URLs in CSS (`/fonts/...`) are served by Hugo; leave them as written.
const siteAbsoluteUrls = {
  name: 'site-absolute-urls',
  setup(b) {
    b.onResolve({ filter: /^\// }, (args) => (args.kind === 'url-token' ? { path: args.path, external: true } : undefined));
  },
};

function esbuildOptions(tool) {
  const common = {
    bundle: true,
    minify: !WATCH,
    sourcemap: WATCH ? 'inline' : false,
    logLevel: 'info',
    legalComments: 'none',
  };
  return [
    {
      ...common,
      entryPoints: [path.join(ROOT, tool.src, tool.js.entry)],
      outfile: path.join(ROOT, tool.out, tool.js.out),
      format: 'iife',
      target: ['es2022', 'safari15'],
    },
    {
      ...common,
      entryPoints: [path.join(ROOT, tool.src, tool.css.entry)],
      outfile: path.join(ROOT, tool.out, tool.css.out),
      target: ['chrome100', 'safari15', 'firefox100'],
      plugins: [siteAbsoluteUrls],
    },
  ];
}

for (const tool of TOOLS) {
  mkdirSync(path.join(ROOT, tool.out), { recursive: true });
  writeHtml(tool);
  if (WATCH) {
    for (const opts of esbuildOptions(tool)) {
      const ctx = await context(opts);
      await ctx.watch();
    }
    watch(path.join(ROOT, tool.src), { recursive: true }, (_, file) => {
      if (file && file.endsWith('.html')) {
        try {
          writeHtml(tool);
          console.log(`[${tool.name}] rebuilt ${tool.html.out}`);
        } catch (err) {
          console.error(err.message);
        }
      }
    });
  } else {
    await Promise.all(esbuildOptions(tool).map((opts) => build(opts)));
  }
}

for (const mod of MODULES) {
  const opts = {
    entryPoints: [path.join(ROOT, mod.entry)],
    outfile: path.join(ROOT, mod.out),
    bundle: true,
    format: 'esm',
    target: ['es2022', 'safari15'],
    minify: false,
    legalComments: 'none',
    logLevel: 'info',
    banner: { js: `// Built from ${mod.entry} by scripts/build-tools.mjs. Do not edit.` },
  };
  if (WATCH) await (await context(opts)).watch();
  else await build(opts);
}

if (WATCH) console.log('Watching src/tools and src/wowo for changes…');
