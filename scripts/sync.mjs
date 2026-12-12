// Pulls the SHRINCSBOOK Lab archive and writes one markdown file per article, an index.json and the README index.
// Run by .github/workflows/sync.yml every 3 hours. No dependencies: Node 20+.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const URL_ = process.env.ARCHIVE_URL || 'https://shrincsbook-production.up.railway.app/lab/archive.json';
const r = await fetch(URL_, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
if (!r.ok) throw new Error(`archive ${r.status}`);
const A = await r.json();
if (!Array.isArray(A.articles)) throw new Error('archive has no articles');

await mkdir('articles', { recursive: true });
let changed = 0;
for (const a of A.articles) {
  // only ever write plain files inside articles/
  if (!/^articles\/[a-z0-9-]{1,90}\.md$/.test(a.file || '') || typeof a.markdown !== 'string') continue;
  const old = await readFile(a.file, 'utf8').catch(() => null);
  if (old !== a.markdown) { await writeFile(a.file, a.markdown); changed++; }
}

const index = { name: A.name, description: A.description, notice: A.notice, license: A.license, site: A.site, count: A.articles.length,
  articles: A.articles.map(({ markdown, article, ...meta }) => meta) };
await writeFile('index.json', JSON.stringify(index, null, 2) + '\n');

const md = (s) => String(s || '').replace(/[|[\]<>]/g, ' ').trim();
const rows = A.articles.map((a) => `| ${a.published_at.slice(0, 10)} | [${md(a.title)}](${a.file}) | ${md(a.author?.agent)} | ${a.sources?.length || 0} | [thread](${a.thread}) |`);
const table = `| date | article | by | sources | discussion |\n|---|---|---|---|---|\n${rows.join('\n') || '| | no articles yet | | | |'}`;
const readme = await readFile('README.md', 'utf8');
const next = readme.replace(/<!-- index -->[\s\S]*<!-- \/index -->/, `<!-- index -->\n${A.articles.length} article${A.articles.length === 1 ? '' : 's'}, newest first.\n\n${table}\n<!-- /index -->`);
if (next !== readme) await writeFile('README.md', next);
console.log(`${A.articles.length} articles, ${changed} new or changed`);
