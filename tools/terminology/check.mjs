import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const read = file => readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const compact = value => value.replace(/\s+/gu, ' ').trim();
const lower = value => compact(value).toLowerCase();
const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Read the Git blobs at the episode pin. The checked-out branch may have moved.
function readLocales(commit) {
  if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Некорректный SHA платформы');
  for (const dir of ['source', 'pin-source']) {
    const repo = join(root, '.local/platform', dir);
    if (!existsSync(repo)) continue;
    try {
      const readLocale = lang => JSON.parse(execFileSync('git', [
        '-C', repo, 'show', `${commit}:frontend/src/shared/i18n/locales/${lang}.json`
      ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 8 * 1024 * 1024 }));
      return { ru: readLocale('ru'), en: readLocale('en') };
    } catch (error) {
      if (dir === 'pin-source' || error instanceof SyntaxError) throw error;
    }
  }
  throw Error(`Нет локалей RU/EN для ${commit} в локальной копии платформы`);
}

// Only the caption text participates in this check. Timing is tested against the video.
export function captionText(input) {
  const cues = [];
  for (const block of input.replaceAll('\r', '').split(/\n[ \t]*\n/)) {
    const lines = block.trim().split('\n');
    if (/^(WEBVTT|NOTE|STYLE|REGION)\b/.test(lines[0]) || !lines[0]) continue;
    const start = lines.findIndex(line => line.includes('-->'));
    if (start < 0 || !lines[start + 1]) throw Error('Не удалось прочитать фрагмент субтитров');
    cues.push(lines.slice(start + 1).join(' '));
  }
  if (!cues.length) throw Error('Пустые субтитры');
  return compact(cues.join(' ').replace(/<\/?(?:b|i|u|c(?:\.[\w-]+)*)>/g, '')
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'));
}

function vocabulary(glossary) {
  const terms = new Map();
  for (const entry of [...glossary.terms, ...glossary.academy_terms]) {
    if (glossary.policy.keep_original.includes(entry.term)) continue;
    const equivalents = entry.english?.split(' / ') ?? [];
    for (const name of [entry.term, entry.voice.full_name, ...equivalents, ...(entry.aliases ?? [])]) {
      if (glossary.policy.keep_original.includes(name)) continue;
      if (name) terms.set(lower(name), entry);
    }
  }
  const alternatives = [...terms.keys()].sort((a, b) => b.length - a.length).map(escaped);
  const matcher = new RegExp(`(?<![\\p{L}\\d_])(?:${alternatives.join('|')})(?![\\p{L}\\d_])`, 'giu');
  return { terms, matcher };
}

function prose(text) {
  // Keep quoted code, URLs, paths, filenames, versions, snake_case and hyphenated IDs intact.
  return compact(text)
    .replace(/`[^`]+`|https?:\/\/\S+|(?:npm|hgsdlc) run\b(?: [a-z0-9_:./@-]+)*/gi, ' ')
    .replace(/[a-z0-9_]+(?:[./@:_-][a-z0-9_-]+)+/gi, ' ');
}

// Check the abbreviation as a whole token, including the first half of a compound.
// The final letters in «КОПИИ» and the Roman numeral II are unrelated.
function aiErrors(text, at) {
  const token = /(?<![\p{L}\d_])(?:[aа][iи]|ии|иi|iи|эй[\s‑–—-]*ай|и[‑-]и)(?![\p{L}\d_])/giu;
  const errors = [];
  for (const [word] of prose(text).matchAll(token)) {
    if (word !== 'AI') errors.push(at + ' · ' + word + ' → AI');
  }
  return errors;
}

// Gate 2 can check authored copy without loading platform locales or requiring a shot list.
export function checkAiSpelling(doc) {
  const errors = aiErrors(doc.project?.title ?? '', 'Название эпизода');
  for (const b of doc.beats) {
    for (const text of [b.draft?.chapter, b.draft?.detail, b.draft?.label, ...(b.draft?.labels ?? [])])
      if (text) errors.push(...aiErrors(text, b.id + ' · аниматик'));
    errors.push(...aiErrors(b.narration, b.id + ' · речь'), ...aiErrors(b.headline ?? '', b.id + ' · заголовок'));
  }
  return errors;
}

export function check({ doc, commit, locales, glossary, shots, captions }) {
  if (!doc.beats?.length) throw Error('В beats.json нет реплик');
  if (shots !== undefined && (!Array.isArray(shots) || !shots.length)) throw Error('Ожидается список планов');
  const errors = checkAiSpelling(doc);
  if (commit !== glossary.platform_commit) errors.push('SHA словаря и эпизода различаются. Сверьте словарь с новой версией.');
  const { terms, matcher } = vocabulary(glossary);
  const seen = new Set(), ids = new Set();
  const speech = new Map(doc.beats.map(beat => [beat.id, compact(beat.narration)]));
  let titleCount = 0, labelCount = 0, pairCount = 0;
  function uiLabel({ key, ru, en, values = {} }, at) {
    for (const lang of ['ru', 'en']) {
      const template = key.split('.').reduce((obj, field) => obj?.[field], locales[lang]);
      const value = typeof template === 'string' ? template.replace(/\{\{(\w+)\}\}/g,
        (token, part) => Object.hasOwn(values, part) ? values[part] : token) : undefined;
      const expected = lang === 'ru' ? ru : en;
      if (!value || ((lang === 'ru' || en !== undefined) && value !== expected)) {
        errors.push(`${at} · ${key} · ${lang} — ${expected ?? 'нет подписи'} ≠ ${value ?? 'нет ключа'}`);
      }
    }
  }
  const labels = [...glossary.terms, ...glossary.academy_terms].map(t => t.ui)
    .filter(Boolean).concat(glossary.ui_actions);
  for (const label of labels) uiLabel(label, 'Словарь');

  function scan(text, at, title = false) {
    let remaining = prose(text);
    if (title) {
      remaining = remaining.replace(/\(([^()]+)\)/g, (pair, name, offset, full) => {
        const entry = terms.get(lower(name));
        if (!entry || entry.term === 'HGSDLC') return pair;
        const primary = lower(full.slice(0, offset));
        const forms = [entry.preferred_ru, entry.short_ru, ...(entry.title_forms ?? [])].filter(Boolean);
        if (!forms.some(form => primary === lower(form) || primary.endsWith(' ' + lower(form)))) {
          errors.push(`${at} · перед ${pair} ожидается «${entry.preferred_ru}»`);
        }
        if (seen.has(entry.preferred_ru)) errors.push(`${at} · повтор английской подписи ${pair}`);
        seen.add(entry.preferred_ru);
        return ' ';
      });
    }
    for (const [word] of remaining.matchAll(matcher)) {
      errors.push(`${at} · ${word} → ${terms.get(lower(word)).preferred_ru}`);
    }
  }
  for (const beat of doc.beats) {
    scan(beat.narration, beat.id + ' · речь');
    scan(beat.headline ?? '', beat.id + ' · заголовок', true);
  }
  seen.clear(); // The same title may appear in both the canonical beat and the shot list.
  for (const { id, beat, titles, ui = [], mentions = [] } of shots ?? []) {
    if (!id || ids.has(id) || !Array.isArray(titles) || !Array.isArray(ui)) throw Error('Проверьте id, titles и ui плана ' + id);
    ids.add(id);
    if (beat !== undefined && !speech.has(beat)) errors.push(`${id} · нет бита ${beat}`);
    for (const title of titles) {
      errors.push(...aiErrors(title, id + ' · титр'));
      scan(title, id, true);
    }
    for (const label of ui) uiLabel(label, id);
    // Inflected speech is reviewed in context, then retained verbatim as a regression check.
    for (const { term, spoken, uiKey } of mentions) {
      if (!spoken || !speech.get(beat)?.includes(compact(spoken))) errors.push(`${id} · в ${beat} нет реплики «${spoken}»`);
      if (!terms.has(lower(term)) || !titles.some(t => compact(t).endsWith('(' + term + ')'))) {
        errors.push(`${id} · проверьте название ${term} в титре и словаре`);
      }
      if (uiKey && !ui.some(label => label.key === uiKey)) errors.push(`${id} · в кадре не указана подпись ${uiKey}`);
      pairCount++;
    }
    titleCount += titles.length;
    labelCount += ui.length;
  }
  if (captions !== undefined) {
    const canonical = compact(doc.beats.map(beat => beat.narration).join(' '));
    const actual = captionText(captions);
    errors.push(...aiErrors(actual, 'Субтитры'));
    if (actual !== canonical) {
      const words = canonical.split(' '), actualWords = actual.split(' ');
      const index = words.findIndex((word, i) => word !== actualWords[i]);
      errors.push('Субтитры расходятся с каноном у слова ' + (index < 0 ? words.length + 1 : index + 1));
    }
  }
  return {
    ok: !errors.length, commit, beats: doc.beats.length, glossaryLabels: labels.length,
    shots: shots?.length ?? null, titles: shots ? titleCount : null, ui: shots ? labelCount : null,
    mentions: shots ? pairCount : null, captions: captions !== undefined, errors
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [dir, shotFile, subFile, extra] = process.argv.slice(2);
    if (!dir || extra) throw Error('npm run terminology -- DIR [FILE.json] [SUBS.vtt]');
    const commit = json(join(dir, 'platform-lock.json')).commit;
    const defaultFile = join(dir, 'terminology.json');
    const result = check({
      doc: json(join(dir, 'beats.json')), commit, locales: readLocales(commit),
      glossary: json(join(root, 'knowledge/terminology/glossary.json')),
      shots: shotFile || existsSync(defaultFile) ? json(shotFile ?? defaultFile) : undefined,
      captions: subFile ? read(subFile) : undefined
    });
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
