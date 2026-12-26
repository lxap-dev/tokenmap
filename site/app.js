import { KINDS, buildTree, find, leaves, parseRepo, short, squarify } from './core.js';

const $ = (id) => document.getElementById(id);
const WINDOWS = [['200K window', 2e5], ['1M window', 1e6]];
const skip = new Set(['generated']);
let files = [], title = '', at = '', run = 0;

const el = (tag, text, className) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (className) e.className = className; return e; };
const say = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'status bad' : 'status'; };

/** The kind most tokens of a folder belong to, for its color. */
function mainKind(node) {
  const sum = {};
  for (const l of leaves(node)) sum[l.kind] = (sum[l.kind] ?? 0) + l.tokens;
  return Object.entries(sum).sort((a, b) => b[1] - a[1])[0][0];
}

/** One tile per file, folders as frames around their content. Small folders are drawn as a single tile. */
function tilesOf(node, rect, out = []) {
  for (const { item, x, y, w, h } of squarify([...node.children.values()], rect)) {
    const folder = !!item.children, frame = folder && w > 90 && h > 64;
    const tile = el('button', undefined, `tile ${frame ? 'frame' : mainKind(item)}${folder ? ' folder' : ''}`);
    Object.assign(tile.style, { left: `${x + 1}px`, top: `${y + 1}px`, width: `${Math.max(0, w - 2)}px`, height: `${Math.max(0, h - 2)}px` });
    tile.title = `${item.path}, about ${short(item.tokens)} tokens`;
    tile.setAttribute('aria-label', tile.title);
    if (w > 44 && h > 24) tile.append(el('span', frame ? `${item.name}/ ${short(item.tokens)}` : folder ? `${item.name}/` : item.name));
    if (!frame && w > 44 && h > 44) tile.append(el('span', short(item.tokens)));
    if (w < 16 || h < 16) tile.style.padding = 0;
    if (folder) tile.onclick = () => { at = item.path; draw(); $('crumbs').querySelector('button')?.focus(); }; else tile.disabled = true;
    out.push(tile);
    if (frame) tilesOf(item, { x: x + 3, y: y + 25, w: w - 6, h: h - 28 }, out);
  }
  return out;
}

const drawMap = (node) => $('map').replaceChildren(...tilesOf(node, { x: 0, y: 0, w: $('map').clientWidth, h: $('map').clientHeight }));

function draw() {
  const root = buildTree(files, skip);
  let node = find(root, at);
  if (!node?.children) { at = ''; node = root; }
  $('total').textContent = short(node.tokens);
  $('what').textContent = `tokens in ${node.files.toLocaleString('en')} ${node.files === 1 ? 'file' : 'files'}${at ? ` of ${at}` : ''}, estimated`;
  $('windows').replaceChildren(...WINDOWS.map(([name, max]) => {
    const row = el('div', undefined, 'win'), meter = el('meter'), part = node.tokens / max;
    Object.assign(meter, { min: 0, max: 1, high: 0.75, optimum: 0, value: Math.min(1, part) });
    meter.setAttribute('aria-label', name);
    row.append(el('span', name), meter, el('b', part > 1 ? `${part.toFixed(1)}× too big` : `${Math.ceil(part * 100)} % full`));
    return row;
  }));
  const steps = at ? at.split('/') : [];
  $('crumbs').replaceChildren(...[title, ...steps].flatMap((name, i, all) => {
    if (i === all.length - 1) return [el('span', name)];
    const b = el('button', name);
    b.onclick = () => { at = steps.slice(0, i).join('/'); draw(); };
    return [b, el('span', '/')];
  }));
  drawMap(node);
  $('top').replaceChildren(...leaves(node).sort((a, b) => b.tokens - a.tokens).slice(0, 12).map((l) => { const li = el('li'); li.append(el('span', l.path), el('b', short(l.tokens))); return li; }));
}

$('legend').replaceChildren(...Object.entries(KINDS).map(([kind, name]) => {
  const label = el('label', undefined, 'check'), box = el('input');
  box.type = 'checkbox'; box.checked = !skip.has(kind);
  box.onchange = () => { if (box.checked) skip.delete(kind); else skip.add(kind); draw(); };
  label.append(box, el('i', undefined, kind), name);
  return label;
}));

function open(list, name) {
  files = list; title = name; at = '';
  $('result').hidden = !buildTree(files).files;
  if ($('result').hidden) return say('There is no text file in here.', true);
  draw();
}

async function load(input) {
  const mine = ++run, repo = parseRepo(input);
  if (!repo) return say('Write it as owner/repo, for example expressjs/express.', true);
  const name = `${repo.owner}/${repo.repo}`;
  say(`Loading ${name}`);
  try {
    const r = await fetch(`https://api.github.com/repos/${name}/git/trees/${encodeURIComponent(repo.branch ?? 'HEAD')}?recursive=1`);
    if (mine !== run) return;
    if (r.status === 404) throw new Error(`${name} was not found. Is it private or misspelled?`);
    if (r.status === 409) throw new Error(`${name} is empty.`);
    if (r.status === 403 || r.status === 429) throw new Error('GitHub allows 60 maps per hour from one address. Try again later, or use a folder.');
    if (!r.ok) throw new Error(`GitHub answered with an error (${r.status}).`);
    const { tree, truncated } = await r.json();
    if (mine !== run) return;
    say(truncated ? 'This repo is so big that GitHub only sent a part of it. The real number is higher.' : '');
    open(tree.filter((e) => e.type === 'blob' && e.mode !== '120000'), name);
    history.replaceState(null, '', `?repo=${name}${repo.branch ? `/tree/${repo.branch}` : ''}`);
  } catch (e) { if (mine === run) say(e instanceof TypeError ? 'GitHub cannot be reached. Check your connection.' : e.message, true); }
}

$('form').onsubmit = (e) => { e.preventDefault(); load($('repo').value); };
$('folder').onchange = (e) => {
  run++;
  const list = [...e.target.files].map((f) => ({ path: f.webkitRelativePath.split('/').slice(1).join('/'), size: f.size })).filter((f) => !/(^|\/)\.git\//.test(f.path));
  if (list.length) { say(''); open(list, e.target.files[0].webkitRelativePath.split('/')[0]); }
  e.target.value = '';
};
let resize;
addEventListener('resize', () => { clearTimeout(resize); resize = setTimeout(() => { if (files.length && !$('result').hidden) draw(); }, 120); });
const start = new URLSearchParams(location.search).get('repo');
if (start) { $('repo').value = start; load(start); }
