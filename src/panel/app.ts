/**
 * Panel zatwierdzania treści (src/pages/panel.astro).
 *
 * Agenci dodają treści jako pull requesty do gsiewiera/golf.pl. Panel pokazuje otwarte PR-y
 * w formie podglądu artykułów i pozwala właścicielowi:
 *   - poprawić tekst (commit na gałąź PR-a),
 *   - wyrzucić pojedynczy nowy wpis z paczki (usunięcie pliku na gałęzi PR-a),
 *   - zatwierdzić paczkę (approved: true + squash merge do main = publikacja),
 *   - odrzucić paczkę (zamknięcie PR-a z opcjonalnym komentarzem).
 * Wszystko idzie przez GitHub API tokenem właściciela, trzymanym w localStorage.
 */
import { Marked } from 'marked';
import { parse as parseYaml } from 'yaml';

const OWNER = 'gsiewiera';
const REPO = 'golf.pl';
const API = 'https://api.github.com';
const TOKEN_KEY = 'golfpl-panel-token';
const BASE = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;

// Te same klucze co w src/media.ts (tam importują zdjęcia, więc nie da się ich wziąć do przeglądarki).
const KIND_LABEL: Record<string, string> = { news: 'Aktualności', sprzet: 'Sprzęt', ciekawostka: 'Ciekawostki' };
const KIND_PHOTO: Record<string, string> = { news: 'news-links', sprzet: 'sprzet-driver', ciekawostka: 'ciekawostka-pilki' };
const TIP_PHOTO: Record<string, string> = {
  'Chwyt i ustawienie': 'porady-chwyt', 'Dystans i długa gra': 'porady-dystans', 'Krótka gra': 'porady-krotka',
  Putting: 'porady-putting', 'Strategia i trening': 'porady-strategia', 'Pierwsze kroki': 'porady-start',
};

type PR = {
  number: number; title: string; body: string | null; html_url: string; created_at: string;
  head: { ref: string; sha: string; repo: { full_name: string } | null }; mergeable?: boolean | null;
};
type PRFile = { filename: string; status: string; patch?: string; sha: string; previous_filename?: string };
type Doc = { path: string; status: string; text: string; blobSha: string };

const $ = (id: string) => document.getElementById(id)!;
let token = localStorage.getItem(TOKEN_KEY) ?? '';

/* ---------- GitHub ---------- */

class AuthError extends Error {}

async function gh<T = any>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const res = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
    ...rest,
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: `Bearer ${token}`,
      ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    cache: 'no-store',
  });
  if (res.status === 401) throw new AuthError('Token jest nieprawidłowy albo wygasł.');
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message ? `GitHub: ${data.message}` : `GitHub: błąd ${res.status}`);
  return data as T;
}

const repo = (p: string) => `/repos/${OWNER}/${REPO}${p}`;
const encPath = (p: string) => p.split('/').map(encodeURIComponent).join('/');

const fromB64 = (b64: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const toB64 = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};

async function readFile(path: string, ref: string): Promise<{ text: string; sha: string }> {
  const f = await gh<{ content: string; sha: string }>(repo(`/contents/${encPath(path)}?ref=${encodeURIComponent(ref)}`));
  return { text: fromB64(f.content), sha: f.sha };
}

async function writeFile(pr: PR, path: string, text: string, sha: string, message: string) {
  const r = await gh<{ content: { sha: string } }>(repo(`/contents/${encPath(path)}`), {
    method: 'PUT', json: { message, content: toB64(text), sha, branch: pr.head.ref },
  });
  return r.content.sha;
}

/* ---------- Markdown ---------- */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const md = new Marked({ renderer: { html: ({ text }) => esc(text) } });

function splitFrontmatter(text: string): { data: Record<string, any>; body: string } {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: text };
  try {
    return { data: (parseYaml(m[1]) as Record<string, any>) ?? {}, body: m[2] };
  } catch {
    return { data: { __error: 'Nagłówek pliku (YAML) jest uszkodzony.' }, body: m[2] };
  }
}

function renderBody(markdown: string): HTMLElement {
  const div = h('div', { class: 'body' });
  div.innerHTML = md.parse(markdown) as string;
  // Linki względne w treściach są pisane względem /aktualnosci/<slug>/ i /porady/<slug>/.
  const articleUrl = new URL(`${BASE}aktualnosci/podglad/`, location.origin);
  div.querySelectorAll('a').forEach((a) => {
    const raw = a.getAttribute('href') ?? '';
    let url: URL | null = null;
    try { url = new URL(raw, articleUrl); } catch { /* zostaw bez linku */ }
    if (!url || !/^(https?|mailto):$/.test(url.protocol)) { a.removeAttribute('href'); return; }
    a.href = url.href;
    a.target = '_blank';
    a.rel = 'noopener';
  });
  div.querySelectorAll('img').forEach((img) => { if (!/^https:/.test(img.src)) img.remove(); });
  return div;
}

/* ---------- DOM ---------- */

type Child = Node | string | null | undefined | false;
function h(tag: string, attrs: Record<string, any> = {}, ...children: Child[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c != null && c !== false) el.append(c);
  return el;
}

const keep = (...c: Child[]) => c.filter((x): x is Node | string => x != null && x !== false && x !== '');

let toastTimer = 0;
function toast(msg: string, bad = false) {
  const t = $('toast');
  t.textContent = msg;
  t.className = bad ? 'toast bad' : 'toast';
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), bad ? 7000 : 3500);
}

function fail(e: unknown) {
  if (e instanceof AuthError) { logout(e.message); return; }
  toast(e instanceof Error ? e.message : String(e), true);
}

/** Uruchamia akcję z zablokowanymi przyciskami; błąd pokazuje w dymku. */
async function busy(buttons: HTMLElement[], fn: () => Promise<void>) {
  buttons.forEach((b) => ((b as HTMLButtonElement).disabled = true));
  try { await fn(); } catch (e) { fail(e); }
  finally { buttons.forEach((b) => ((b as HTMLButtonElement).disabled = false)); }
}

const plDate = (d: unknown) => {
  const date = d instanceof Date ? d : new Date(String(d));
  return isNaN(+date) ? '' : new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
};
const photoUrl = (sha: string, key: string) =>
  `https://raw.githubusercontent.com/${OWNER}/${REPO}/${sha}/src/assets/photos/${encodeURIComponent(key)}.jpg`;

function diffView(patch?: string) {
  const pre = h('pre', { class: 'diff' });
  if (!patch) { pre.textContent = 'Brak podglądu zmian (plik binarny albo bardzo duży).'; return pre; }
  for (const line of patch.split('\n')) {
    const cls = line.startsWith('@@') ? 'hunk' : line.startsWith('+') ? 'add' : line.startsWith('-') ? 'del' : '';
    pre.append(cls ? h('span', { class: cls }, line) : `${line}\n`);
  }
  return pre;
}

/* ---------- Propozycje (PR) i zmiany (pliki) ---------- */

const isContent = (f: string) => /^src\/content\/(wpisy|porady)\/[^/]+\.md$/.test(f);
const isImage = (f: string) => /^src\/assets\/.+\.(jpe?g|png|webp|svg|gif)$/i.test(f);
/**
 * W panelu są tylko treści i dane: teksty, zdjęcia, kalendarz, pola, reklamy, oferty.
 * Zmian w kodzie i konfiguracji strony (np. ten panel) tu nie ma: zatwierdza je właściciel
 * bezpośrednio z Claude, w wątku, który je przygotował.
 */
export const isApprovable = (f: string) => isContent(f) || isImage(f) || /^src\/data\/[^/]+\.json$/.test(f);
let hiddenCode: PR[] = [];

const FILE_LABEL: Record<string, string> = {
  'src/data/calendar.json': 'Kalendarz turniejów',
  'src/data/courses.json': 'Katalog pól',
  'src/data/ads.json': 'Reklamy',
  'src/data/affiliates.json': 'Linki partnerskie',
  'src/data/trips.json': 'Wyjazdy',
};

/** Jedna zmiana do zatwierdzenia = jeden plik w propozycji. */
type Item = { pr: PR; file: PRFile; check: HTMLInputElement; el: HTMLElement };
let items: Item[] = [];

async function loadAll() {
  items = [];
  hiddenCode = [];
  $('status').replaceChildren(h('p', {}, 'Wczytuję propozycje…'));
  $('list').replaceChildren();
  $('approvebar').hidden = true;
  const prs = (await gh<PR[]>(repo('/pulls?state=open&per_page=50&sort=created&direction=desc')))
    .filter((p) => p.head.repo?.full_name === `${OWNER}/${REPO}`);
  if (!prs.length) {
    renderStatus(0);
    $('list').append(h('p', { class: 'empty' }, 'Nic nie czeka na akceptację. ⛳'));
    return;
  }
  const boxes = prs.map((pr) => {
    const box = h('article', { class: 'pr', id: `pr-${pr.number}` }, h('div', { class: 'pr-head' }, h('h2', {}, pr.title), h('p', { class: 'meta' }, 'Wczytuję…')));
    $('list').append(box);
    return box;
  });
  await Promise.all(prs.map((pr, i) => renderPR(pr, boxes[i]).catch((e) => {
    if (e instanceof AuthError) throw e;
    boxes[i].querySelector('.meta')!.textContent = `Nie udało się wczytać: ${e.message}`;
  })));
  renderStatus(items.length);
  if (!items.length) $('list').prepend(h('p', { class: 'empty' }, 'Nic nie czeka na akceptację. ⛳'));
  if (hiddenCode.length) {
    $('list').append(h('p', { class: 'meta codenote' },
      `Pominięte zmiany w kodzie strony (${hiddenCode.length}): `,
      ...hiddenCode.flatMap((pr, k) => [k ? ', ' : '', h('a', { href: pr.html_url, target: '_blank', rel: 'noopener' }, pr.title)]),
      '. Tych nie zatwierdzasz tutaj.'));
  }
  updateBar();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

function renderStatus(n: number) {
  const word = n === 1 ? 'zmiana czeka' : n % 10 >= 2 && n % 10 <= 4 && (n < 10 || n > 20) ? 'zmiany czekają' : 'zmian czeka';
  $('status').replaceChildren(
    h('h1', {}, n ? `${n} ${word} na Twoją decyzję` : 'Wszystko załatwione'),
    h('p', {}, 'Zaznacz zmiany, które mają trafić na stronę, i wciśnij „Zatwierdź” na dole. Niezaznaczone poczekają do następnego razu. Kosz usuwa zmianę na dobre.'),
  );
}

function updateBar() {
  const n = items.filter((i) => i.check.checked).length;
  $('approvebar').hidden = items.length === 0;
  const btn = $('approve') as HTMLButtonElement;
  btn.textContent = n ? `Zatwierdź zaznaczone (${n})` : 'Nic nie zaznaczono';
  btn.disabled = n === 0;
}

async function renderPR(pr0: PR, box: HTMLElement) {
  const [pr, allFiles] = await Promise.all([
    gh<PR>(repo(`/pulls/${pr0.number}`)),
    gh<PRFile[]>(repo(`/pulls/${pr0.number}/files?per_page=100`)),
  ]);
  const files = allFiles.filter((f) => isApprovable(f.filename));
  if (allFiles.length && !files.length) {
    hiddenCode.push(pr);
    box.remove();
    return;
  }
  const head = h('div', { class: 'pr-head' },
    h('h2', {}, pr.title),
    h('p', { class: 'meta' }, `Propozycja #${pr.number} · ${plDate(pr.created_at)} · `,
      h('a', { href: pr.html_url, target: '_blank', rel: 'noopener' }, 'GitHub')),
  );
  if (!files.length) {
    box.replaceChildren(head, h('p', { class: 'done' }, 'Ta propozycja nie ma już żadnych zmian.'));
    return;
  }
  // Treści najpierw, potem zdjęcia, potem dane i reszta.
  const rank = (f: PRFile) => (isContent(f.filename) ? 0 : isImage(f.filename) ? 1 : 2);
  const sorted = [...files].sort((a, b) => rank(a) - rank(b));
  const els = await Promise.all(sorted.map((f) => renderItem(pr, f)));
  box.replaceChildren(head, ...els);
}

/** Wiersz zmiany: checkbox, kosz i podgląd. */
async function renderItem(pr: PR, file: PRFile): Promise<HTMLElement> {
  const check = h('input', { type: 'checkbox', checked: true, 'aria-label': 'Zatwierdź tę zmianę' }) as HTMLInputElement;
  const trash = h('button', { class: 'trash', title: 'Usuń tę zmianę', 'aria-label': 'Usuń tę zmianę' }, '🗑');
  const content = h('div', { class: 'item-main' });
  const el = h('div', { class: 'item' }, h('div', { class: 'item-side' }, h('label', { class: 'tick' }, check), trash), content);
  const item: Item = { pr, file, check, el };
  items.push(item);

  check.addEventListener('change', () => { el.classList.toggle('off', !check.checked); updateBar(); });
  trash.addEventListener('click', () => busy([trash], async () => {
    const what = el.querySelector('h3')?.textContent ?? file.filename;
    if (!confirm(`Usunąć zmianę „${what}”? Nie trafi na stronę.`)) return;
    await discard(pr, file);
    items = items.filter((i) => i !== item);
    el.replaceChildren(h('p', { class: 'done no' }, `Usunięte: ${what}`));
    renderStatus(items.length);
    updateBar();
    await closeIfEmpty(pr);
  }));

  const f = file.filename;
  if (isContent(f) && file.status !== 'removed') {
    const { text, sha } = await readFile(f, pr.head.sha);
    renderDoc(pr, { path: f, status: file.status, text, blobSha: sha }, content);
  } else if (isContent(f)) {
    content.append(h('p', { class: 'kicker' }, 'Usunięcie ze strony'), h('h3', {}, f.split('/').pop()!), h('p', { class: 'path' }, f));
  } else if (isImage(f) && file.status !== 'removed') {
    content.append(
      h('p', { class: 'kicker' }, file.status === 'added' ? 'Nowe zdjęcie' : 'Zmienione zdjęcie'),
      h('img', { class: 'photo', src: `https://raw.githubusercontent.com/${OWNER}/${REPO}/${pr.head.sha}/${encPath(f)}`, alt: '' }),
      h('p', { class: 'path' }, f));
  } else {
    content.append(
      h('p', { class: 'kicker' }, FILE_LABEL[f] ?? 'Zmiana w stronie'),
      h('details', { open: f.startsWith('src/data/') ? true : null },
        h('summary', {}, `${f} (${file.status === 'added' ? 'nowy plik' : file.status === 'removed' ? 'usunięty' : 'zmiany'})`),
        diffView(file.patch)));
  }
  return el;
}

function renderDoc(pr: PR, doc: Doc, box: HTMLElement) {
  box.classList.add('collapsed');
  const draw = () => {
    const { data, body } = splitFrontmatter(doc.text);
    const isTip = doc.path.includes('/porady/');
    const kicker = isTip ? `Porada · ${data.category ?? ''}` : (KIND_LABEL[data.kind] ?? 'Wpis');
    const status = doc.status === 'added' ? 'nowy' : 'poprawka istniejącego';
    const photoKey = isTip ? TIP_PHOTO[data.category] : data.image || KIND_PHOTO[data.kind];
    const img = photoKey ? h('img', { class: 'photo', src: photoUrl(pr.head.sha, photoKey), alt: '', loading: 'lazy' }) : null;
    img?.addEventListener('error', () => img.remove());

    const toggle = h('button', { class: 'btn line small' }, 'Czytaj całość');
    toggle.addEventListener('click', () => {
      box.classList.toggle('collapsed');
      toggle.textContent = box.classList.contains('collapsed') ? 'Czytaj całość' : 'Zwiń';
    });
    const edit = h('button', { class: 'btn line small' }, 'Popraw tekst');
    edit.addEventListener('click', () => openEditor());

    box.replaceChildren(...keep(
      h('p', { class: 'kicker' }, `${kicker} · ${plDate(data.date)} · ${status}`),
      data.__error && h('p', { class: 'warn' }, data.__error),
      h('h3', {}, String(data.title ?? '(bez tytułu)')),
      data.description && h('p', { class: 'lead' }, String(data.description)),
      img,
      img && h('p', { class: 'photo-cap' }, data.imageCredit ? String(data.imageCredit) : 'Zdjęcie ilustracyjne'),
      renderBody(body),
      Array.isArray(data.sources) && data.sources.length > 0 && h('div', { class: 'sources' }, h('b', {}, 'Źródła'),
        h('ul', {}, ...data.sources.map((s: { name?: string; url?: string }) =>
          h('li', {}, /^https?:/.test(s.url ?? '') ? h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.name ?? s.url) : String(s.name ?? ''))))),
      h('div', { class: 'item-actions' }, toggle, edit),
    ));
  };

  const openEditor = () => {
    const area = h('textarea', { class: 'editor', spellcheck: 'true' }) as HTMLTextAreaElement;
    area.value = doc.text;
    const save = h('button', { class: 'btn small' }, 'Zapisz poprawki');
    const cancel = h('button', { class: 'btn line small' }, 'Anuluj');
    cancel.addEventListener('click', draw);
    save.addEventListener('click', () => busy([save, cancel], async () => {
      if (area.value === doc.text) { draw(); return; }
      doc.blobSha = await writeFile(pr, doc.path, area.value, doc.blobSha, `Panel: poprawki w ${doc.path.split('/').pop()}`);
      doc.text = area.value;
      box.classList.remove('collapsed');
      draw();
      toast('Poprawki zapisane');
    }));
    box.classList.remove('collapsed');
    box.replaceChildren(
      h('p', { class: 'kicker' }, 'Edycja'),
      h('p', { class: 'meta' }, 'Na górze, między liniami ---, są dane wpisu (tytuł, opis, data, źródła). Niżej treść: ## to śródtytuł, **tekst** to pogrubienie.'),
      area,
      h('div', { class: 'item-actions' }, save, cancel),
    );
    area.focus();
  };

  draw();
}

/* ---------- Zapis w repozytorium ---------- */

type TreeEntry = { path: string; mode: '100644'; type: 'blob'; sha: string | null };

/** Jeden commit na gałęzi `branch` z podanymi zmianami plików. */
async function commitTree(branch: string, entries: TreeEntry[], message: string) {
  const ref = await gh<{ object: { sha: string } }>(repo(`/git/ref/heads/${encPath(branch)}`));
  const parent = await gh<{ tree: { sha: string } }>(repo(`/git/commits/${ref.object.sha}`));
  const tree = await gh<{ sha: string }>(repo('/git/trees'), { method: 'POST', json: { base_tree: parent.tree.sha, tree: entries } });
  const commit = await gh<{ sha: string }>(repo('/git/commits'), { method: 'POST', json: { message, tree: tree.sha, parents: [ref.object.sha] } });
  await gh(repo(`/git/refs/heads/${encPath(branch)}`), { method: 'PATCH', json: { sha: commit.sha } });
}

/** Sha pliku na main albo null, gdy go tam nie ma. */
async function mainSha(path: string): Promise<string | null> {
  try { return (await gh<{ sha: string }>(repo(`/contents/${encPath(path)}?ref=main`))).sha; }
  catch { return null; }
}

/** Kosz: przywraca na gałęzi propozycji stan pliku z main, więc zmiana znika z propozycji. */
async function discard(pr: PR, file: PRFile) {
  const entries: TreeEntry[] = [{ path: file.filename, mode: '100644', type: 'blob', sha: await mainSha(file.filename) }];
  if (file.previous_filename) entries.push({ path: file.previous_filename, mode: '100644', type: 'blob', sha: await mainSha(file.previous_filename) });
  await commitTree(pr.head.ref, entries, `Panel: usunięto zmianę ${file.filename.split('/').pop()}`);
}

/** Zamyka propozycję, w której nie zostały żadne zmiany, i sprząta jej gałąź. */
async function closeIfEmpty(pr: PR) {
  const files = await gh<PRFile[]>(repo(`/pulls/${pr.number}/files?per_page=100`));
  if (files.length) return;
  await gh(repo(`/issues/${pr.number}/comments`), { method: 'POST', json: { body: 'Wszystkie zmiany z tej propozycji zostały opublikowane albo usunięte w panelu zatwierdzania.' } });
  await gh(repo(`/pulls/${pr.number}`), { method: 'PATCH', json: { state: 'closed' } });
  await deleteBranch(pr.head.ref);
}

async function deleteBranch(ref: string) {
  // Gałąź kasujemy tylko, gdy nie korzysta z niej inna otwarta propozycja.
  try {
    const others = await gh<PR[]>(repo(`/pulls?state=open&head=${OWNER}:${encodeURIComponent(ref)}`));
    if (!others.length) await gh(repo(`/git/refs/heads/${encPath(ref)}`), { method: 'DELETE' });
  } catch { /* sprzątanie gałęzi nie jest konieczne */ }
}

/** Plik z gałęzi propozycji z approved: true (merge do main oznacza publikację). */
async function approvedBlob(pr: PR, file: PRFile): Promise<string> {
  if (!isContent(file.filename)) return file.sha;
  const { text } = await readFile(file.filename, pr.head.sha);
  const fixed = text.replace(/^(---\r?\n[\s\S]*?)^approved:\s*false\s*$/m, '$1approved: true');
  if (fixed === text) return file.sha;
  return (await gh<{ sha: string }>(repo('/git/blobs'), { method: 'POST', json: { content: toB64(fixed), encoding: 'base64' } })).sha;
}

/** Publikuje zaznaczone zmiany. Cała propozycja = squash merge; część = commit na main. */
async function publishSelected() {
  const chosen = items.filter((i) => i.check.checked);
  const byPr = new Map<number, Item[]>();
  for (const i of chosen) byPr.set(i.pr.number, [...(byPr.get(i.pr.number) ?? []), i]);
  const published: string[] = [];

  for (const [number, sel] of byPr) {
    const pr = await gh<PR>(repo(`/pulls/${number}`));
    const all = await gh<PRFile[]>(repo(`/pulls/${number}/files?per_page=100`));
    const wanted = new Set(sel.map((i) => i.file.filename));
    const files = all.filter((f) => wanted.has(f.filename));
    const entries: TreeEntry[] = [];
    const flips: TreeEntry[] = []; // pliki, w których trzeba było ustawić approved: true
    for (const f of files) {
      const sha = f.status === 'removed' ? null : await approvedBlob(pr, f);
      entries.push({ path: f.filename, mode: '100644', type: 'blob', sha });
      if (sha && sha !== f.sha) flips.push({ path: f.filename, mode: '100644', type: 'blob', sha });
      if (f.previous_filename) entries.push({ path: f.previous_filename, mode: '100644', type: 'blob', sha: null });
    }
    const whole = files.length === all.length;
    if (whole && pr.mergeable !== false) {
      // Najpierw approved: true na gałęzi, potem zwykły merge, żeby historia była czytelna.
      if (flips.length) await commitTree(pr.head.ref, flips, 'Panel: approved: true');
      const fresh = await gh<PR>(repo(`/pulls/${number}`));
      await gh(repo(`/pulls/${number}/merge`), { method: 'PUT', json: { merge_method: 'squash', sha: fresh.head.sha, commit_title: `${pr.title} (#${number})` } });
      await deleteBranch(pr.head.ref);
    } else {
      await commitTree('main', entries, `${pr.title}: zatwierdzone w panelu (#${number})\n\n${files.map((f) => `- ${f.filename}`).join('\n')}`);
      // Wciągamy main do gałęzi propozycji, żeby opublikowane pliki zniknęły z listy zmian.
      try { await gh(repo('/merges'), { method: 'POST', json: { base: pr.head.ref, head: 'main', commit_message: 'Panel: aktualizacja z main' } }); } catch { /* konflikt: zostaje do ręcznego odświeżenia */ }
      await closeIfEmpty(pr);
    }
    published.push(...sel.map((i) => i.el.querySelector('h3')?.textContent ?? i.file.filename));
  }
  return published;
}


/* ---------- Logowanie ---------- */

function tokenLink() {
  const p = new URLSearchParams({
    name: 'golf.pl panel',
    description: 'Panel zatwierdzania treści golf.pl',
    target_name: OWNER,
    expires_in: '365',
    contents: 'write',
    pull_requests: 'write',
  });
  return `https://github.com/settings/personal-access-tokens/new?${p}`;
}

function logout(msg?: string) {
  localStorage.removeItem(TOKEN_KEY);
  token = '';
  showLogin(msg);
}

function showLogin(msg?: string) {
  $('app').hidden = true;
  $('login').hidden = false;
  $('logout').hidden = $('refresh').hidden = true;
  $('who').textContent = '';
  const err = $('loginerr');
  err.hidden = !msg;
  err.textContent = msg ?? '';
}

async function showApp() {
  const r = await gh<{ permissions?: { push?: boolean } }>(repo(''));
  if (!r.permissions?.push) throw new Error('Ten token nie ma prawa zapisu do repozytorium golf.pl. Sprawdź uprawnienia Contents i Pull requests.');
  const me = await gh<{ login: string }>('/user').catch(() => null);
  $('login').hidden = true;
  $('app').hidden = false;
  $('logout').hidden = $('refresh').hidden = false;
  $('who').textContent = me ? me.login : '';
  await loadAll();
}

export function start() {
  ($('tokenlink') as HTMLAnchorElement).href = tokenLink();
  $('logout').addEventListener('click', () => logout());
  $('refresh').addEventListener('click', () => loadAll().catch(fail));
  $('approve').addEventListener('click', () => busy([$('approve')], async () => {
    const n = items.filter((i) => i.check.checked).length;
    if (!confirm(`Opublikować ${n} ${n === 1 ? 'zmianę' : 'zmiany'} na stronie?`)) return;
    const done = await publishSelected();
    toast(`Opublikowane: ${done.length}. Strona zaktualizuje się za 1–2 minuty.`);
    await loadAll();
  }));
  $('loginform').addEventListener('submit', async (e) => {
    e.preventDefault();
    token = ($('token') as HTMLInputElement).value.trim();
    try {
      await showApp();
      localStorage.setItem(TOKEN_KEY, token);
      ($('token') as HTMLInputElement).value = '';
    } catch (err) {
      token = '';
      showLogin(err instanceof Error ? err.message : String(err));
    }
  });
  if (!token) { showLogin(); return; }
  showApp().catch((e) => (e instanceof AuthError ? logout(e.message) : showLogin(e instanceof Error ? e.message : String(e))));
}
