const BINARY = /\.(png|jpe?g|gif|webp|avif|ico|icns|bmp|tiff?|psd|svgz|mp[34]|m4a|wav|ogg|flac|mov|avi|webm|mkv|woff2?|ttf|otf|eot|zip|gz|tgz|bz2|xz|7z|rar|jar|war|class|exe|dll|so|dylib|a|o|lib|pdb|wasm|node|pdf|docx?|xlsx?|pptx?|db|sqlite3?|bin|dat|pyc|onnx|pt|safetensors|gguf|parquet|npy|npz|pkl|glb|gltf|blend|fbx|keystore|jks|p12)$/i;
const GENERATED = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|Cargo\.lock|poetry\.lock|uv\.lock|Gemfile\.lock|composer\.lock|Podfile\.lock|go\.sum|flake\.lock|gradlew(\.bat)?)$|\.(min\.(js|css)|map|snap|pb\.go)$|(^|\/)(dist|build|out|vendor|node_modules|\.next|coverage|__snapshots__|\.yarn)\//i;
const DOCS = /\.(md|mdx|markdown|rst|txt|adoc|tex)$|(^|\/)(LICENSE|COPYING|NOTICE|AUTHORS|CHANGELOG)$/i;
const DATA = /\.(json|jsonl|json5|ya?ml|toml|xml|csv|tsv|svg|ini|po|plist|geojson|sql)$/i;

export const KINDS = { code: 'Code', docs: 'Docs', data: 'Data and settings', generated: 'Lockfiles and generated' };

/** Which kind of file this is, or null for files a language model cannot read. */
export const kindOf = (path) => BINARY.test(path) ? null : GENERATED.test(path) ? 'generated' : DOCS.test(path) ? 'docs' : DATA.test(path) ? 'data' : 'code';

// Bytes per token, measured with the o200k tokenizer on real repositories (see README).
export const BYTES_PER_TOKEN = { code: 4, docs: 3.75, data: 3.4, generated: 2.6 };
export const tokens = (kind, bytes) => Math.ceil(bytes / BYTES_PER_TOKEN[kind]);

/** Accepts owner/repo, a GitHub link, or a link to a branch. */
export function parseRepo(input) {
  const m = input.trim().replace(/^git@github\.com:/, '').replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').match(/^([\w-]+)\/([\w.-]+?)(?:\.git)?(?:\/tree\/([^?#]+?))?\/?(?:[?#].*)?$/);
  return m && !/^\.+$/.test(m[2]) ? { owner: m[1], repo: m[2], branch: m[3] } : null;
}

/** Turns a flat list of { path, size } into a tree with token counts. */
export function buildTree(files, skip = new Set()) {
  const root = { name: '', path: '', tokens: 0, files: 0, children: new Map() };
  for (const { path, size } of files) {
    const kind = kindOf(path);
    if (!kind || !size || skip.has(kind)) continue;
    const n = tokens(kind, size), parts = path.split('/');
    let node = root;
    node.tokens += n; node.files++;
    parts.forEach((name, i) => {
      const leaf = i === parts.length - 1;
      if (!node.children.has(name)) node.children.set(name, { name, path: parts.slice(0, i + 1).join('/'), tokens: 0, files: 0, ...(leaf ? { kind } : { children: new Map() }) });
      node = node.children.get(name);
      node.tokens += n; node.files++;
    });
  }
  return root;
}

export const leaves = (node) => node.children ? [...node.children.values()].flatMap(leaves) : [node];
export const find = (root, path) => path ? path.split('/').reduce((n, p) => n?.children?.get(p), root) : root;

/** Squarified treemap: fills the rectangle with one tile per item, area in proportion to its tokens. */
export function squarify(items, { x, y, w, h }) {
  const todo = items.filter((i) => i.tokens > 0).sort((a, b) => b.tokens - a.tokens), out = [];
  let left = todo.reduce((s, i) => s + i.tokens, 0);
  const worst = (row, sum, side, scale) => { const t = (sum * scale) / side; return Math.max(...[row[0], row.at(-1)].map((i) => { const l = (i.tokens * scale) / t; return Math.max(l / t, t / l); })); };
  for (let at = 0; at < todo.length;) {
    const side = Math.min(w, h), scale = (w * h) / left;
    if (!(side > 0)) break;
    let row = [todo[at]], sum = todo[at].tokens;
    while (at + row.length < todo.length) {
      const next = todo[at + row.length];
      if (worst([...row, next], sum + next.tokens, side, scale) > worst(row, sum, side, scale)) break;
      row.push(next); sum += next.tokens;
    }
    const thick = (sum * scale) / side;
    let along = 0;
    for (const item of row) {
      const len = (item.tokens * scale) / thick;
      out.push({ item, ...(w >= h ? { x, y: y + along, w: thick, h: len } : { x: x + along, y, w: len, h: thick }) });
      along += len;
    }
    if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
    left -= sum; at += row.length;
  }
  return out;
}

export const short = (n) => n < 1000 ? String(n) : n < 1e6 ? `${(n / 1e3).toFixed(n < 1e4 ? 1 : 0)}K` : `${(n / 1e6).toFixed(1)}M`;
