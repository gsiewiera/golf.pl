#!/usr/bin/env node
/**
 * Treść maila „do zatwierdzenia” dla właściciela, po otwarciu propozycji (PR) przez agenta.
 *
 *   node scripts/email-zatwierdzenie.mjs <numer PR>
 *
 * Wypisuje JSON { subject, html, text }. Agent wysyła go przez Gmail na adres właściciela
 * (zasady w docs/CONTENT.md, sekcja „Akceptacja”). Mail zawiera pełne teksty do przeczytania
 * na telefonie i przyciski do panelu zatwierdzania (/panel/), gdzie są checkboxy i kosz.
 * Wymaga `gh` (GitHub CLI) z dostępem do repozytorium.
 */
import { execFileSync } from 'node:child_process';
import { Marked } from 'marked';
import { parse as parseYaml } from 'yaml';

const REPO = 'gsiewiera/golf.pl';
// Po starcie portalu (BASE_PATH = "/") panel jest pod https://www.golf.pl/panel/.
const PANEL = process.env.PANEL_URL ?? 'https://www.golf.pl/test/panel/';

const number = Number(process.argv[2]);
if (!number) {
  console.error('Użycie: node scripts/email-zatwierdzenie.mjs <numer PR>');
  process.exit(1);
}

const gh = (path) => JSON.parse(execFileSync('gh', ['api', path], { maxBuffer: 50e6 }).toString());
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const md = new Marked({ renderer: { html: ({ text }) => esc(text) } });
const KIND = { news: 'Aktualności', sprzet: 'Sprzęt', ciekawostka: 'Ciekawostki' };
const LABEL = {
  'src/data/calendar.json': 'Kalendarz turniejów', 'src/data/courses.json': 'Katalog pól', 'src/data/ads.json': 'Reklamy',
  'src/data/affiliates.json': 'Linki partnerskie', 'src/data/trips.json': 'Wyjazdy',
};
const plDate = (d) => {
  const date = new Date(d);
  return isNaN(+date) ? '' : new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
};

const pr = gh(`repos/${REPO}/pulls/${number}`);
// Tylko treści i dane, tak jak w panelu (isApprovable w src/panel/app.ts). Kodu w mailu nie pokazujemy.
const files = gh(`repos/${REPO}/pulls/${number}/files?per_page=100`)
  .filter((f) => /^src\/content\/|^src\/assets\/|^src\/data\/[^/]+\.json$/.test(f.filename));
if (!files.length) {
  console.error(`PR #${number} nie zawiera treści do zatwierdzenia: maila nie wysyłamy.`);
  process.exit(2);
}
const open = gh(`repos/${REPO}/pulls?state=open&per_page=100`).length;
const link = `${PANEL}#pr-${number}`;

const font = 'font-family:Georgia,serif;';
const button = (href, label) =>
  `<p style="margin:24px 0;text-align:center"><a href="${href}" style="background:#1E5E43;color:#fff;text-decoration:none;font:600 17px Arial,sans-serif;padding:14px 28px;border-radius:999px;display:inline-block">${label}</a></p>`;

const parts = [];
const textParts = [];
for (const f of files) {
  if (/^src\/content\/(wpisy|porady)\/[^/]+\.md$/.test(f.filename) && f.status !== 'removed') {
    const raw = gh(`repos/${REPO}/contents/${f.filename}?ref=${pr.head.sha}`);
    const text = Buffer.from(raw.content, 'base64').toString('utf8');
    const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    const data = m ? parseYaml(m[1]) ?? {} : {};
    const body = m ? m[2] : text;
    const kicker = f.filename.includes('/porady/') ? `Porada · ${data.category ?? ''}` : KIND[data.kind] ?? 'Wpis';
    const sources = (data.sources ?? []).map((s) => `<li><a href="${esc(s.url)}" style="color:#1E5E43">${esc(s.name)}</a></li>`).join('');
    parts.push(`
      <div style="border-top:1px solid #DCD6C6;padding:22px 0 6px">
        <p style="margin:0 0 6px;color:#2E7D4F;font:700 12px Arial,sans-serif;letter-spacing:1px;text-transform:uppercase">${esc(kicker)} · ${esc(plDate(data.date))}${f.status === 'added' ? '' : ' · poprawka'}</p>
        <h2 style="${font}font-size:24px;line-height:1.2;margin:0 0 8px;color:#15201A">${esc(data.title)}</h2>
        <p style="${font}font-size:18px;line-height:1.5;color:#33403A;margin:0 0 12px">${esc(data.description)}</p>
        <div style="${font}font-size:17px;line-height:1.6;color:#15201A">${md.parse(body).replace(/<h2>/g, '<h3 style="font-size:20px;margin:18px 0 6px">').replace(/<\/h2>/g, '</h3>')}</div>
        ${sources ? `<p style="font:600 13px Arial,sans-serif;margin:14px 0 4px">Źródła</p><ul style="font:13px Arial,sans-serif;margin:0;padding-left:18px">${sources}</ul>` : ''}
      </div>`);
    textParts.push(`${kicker}: ${data.title}\n${data.description ?? ''}`);
  } else {
    const what = LABEL[f.filename] ?? (/^src\/assets\//.test(f.filename) ? 'Zdjęcie' : 'Zmiana w stronie');
    const status = f.status === 'added' ? 'nowy plik' : f.status === 'removed' ? 'usunięcie' : 'zmiana';
    parts.push(`
      <div style="border-top:1px solid #DCD6C6;padding:16px 0">
        <p style="margin:0;font:15px Arial,sans-serif"><b>${esc(what)}</b> (${status}): <span style="color:#5B6660">${esc(f.filename)}</span>. Szczegóły w panelu.</p>
      </div>`);
    textParts.push(`${what} (${status}): ${f.filename}`);
  }
}

const n = files.length;
const zmian = n === 1 ? 'zmiana' : n % 10 >= 2 && n % 10 <= 4 && (n < 10 || n > 20) ? 'zmiany' : 'zmian';
const subject = `golf.pl do zatwierdzenia: ${pr.title} (${n} ${zmian})`;
const others = open > 1 ? `<p style="font:14px Arial,sans-serif;color:#5B6660;text-align:center">Łącznie w panelu czeka propozycji: ${open}.</p>` : '';

const html = `<!doctype html><html lang="pl"><body style="margin:0;background:#FAF8F2">
<div style="max-width:640px;margin:0 auto;padding:20px 18px;background:#fff">
  <p style="margin:0;${font}font-size:28px;font-weight:700;color:#0E3B2C">golf<span style="color:#2E7D4F">.pl</span></p>
  <p style="font:15px Arial,sans-serif;color:#33403A">Agent przygotował <b>${n} ${zmian}</b> do publikacji: <b>${esc(pr.title)}</b>. Przeczytaj poniżej, a w panelu zaznacz, co publikujesz, i wciśnij „Zatwierdź”.</p>
  ${button(link, 'Otwórz panel i zatwierdź')}
  ${parts.join('\n')}
  ${button(link, 'Zatwierdź w panelu')}
  ${others}
  <p style="font:12px Arial,sans-serif;color:#8A938E;text-align:center">Mail informacyjny o propozycji #${number}. Nic nie jest publikowane bez Twojego zatwierdzenia.</p>
</div></body></html>`;

const text = `${subject}\n\n${textParts.join('\n\n')}\n\nPanel zatwierdzania: ${link}\n`;
console.log(JSON.stringify({ subject, html, text }, null, 2));
