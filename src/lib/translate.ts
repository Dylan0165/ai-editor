/**
 * Rule-based Dutch -> English translator for Studio040 "Story Blocks".
 *
 * Design (no network, no model, no dependencies):
 *
 *   text
 *    -> paragraphs (line breaks preserved)
 *    -> sentences  (abbreviation- and decimal-aware splitter)
 *    -> tokens     (words, numbers, punctuation, protected idioms)
 *    -> names      (multi-word proper names collapsed and preserved)
 *    -> phrases    (fixed multi-word combinations collapsed to one unit)
 *    -> clauses    (split at coordinating conjunctions, relative pronouns,
 *                   subordinators, reporting commas and purpose "om ... te")
 *    -> per clause: verb group, subject, middle field
 *    -> reordering S-V-O, V2 resolution, verb-final subclauses, separable
 *       verbs, negation with do-support
 *    -> detokenisation (punctuation, capitals, Dutch -> English number format)
 *
 * The reordering is deliberately shallow ("chunk based"): the clause is split
 * into constituents (NP / PP / adverb / particle) and only the verb group and
 * the subject are moved. This is enough to make Dutch news sentences read as
 * English, without pretending to be a full dependency parser. Limits are
 * documented at the bottom of this file.
 */

import { ADJECTIVES, NOUNS, PHRASES, VERBS, WORDS } from './translate.data.ts';

/* ------------------------------------------------------------------ types */

type Pos = 'noun' | 'verb' | 'adj' | 'det' | 'pron' | 'prep' | 'conj' | 'adv' | 'num' | 'other';

interface VerbInfo {
  lemma: string;
  base: string;
  form: 'inf' | 'fin' | 'part';
  tense?: 'pres' | 'past';
  num?: 'sg' | 'pl';
  person?: 1 | 2 | 3;
  sep?: string[];
  enSep?: string | null;
}

interface Entry {
  en: string;
  pos: Pos;
  pluralEn?: string;
  plural?: boolean;
  verb?: VerbInfo;
}

interface Token {
  text: string;
  lower: string;
  kind: 'word' | 'num' | 'punct' | 'name' | 'protected';
  entries: Entry[];
  fixedEn?: string;
  pos?: Pos;
  adverbLike?: boolean;
  verbPhrase?: boolean;
  particle?: boolean;
  quoteOpen?: boolean;
  noSpaceBefore?: boolean;
  noSpaceAfter?: boolean;
}

interface Piece {
  text: string;
  noSpaceBefore?: boolean;
  noSpaceAfter?: boolean;
}

interface Chunk {
  kind: 'np' | 'pp' | 'adv' | 'other' | 'punct' | 'particle';
  tokens: Token[];
}

/* ------------------------------------------------------------- morphology */

const EN_IRREGULAR: Record<string, [string, string]> = {
  be: ['was', 'been'],
  have: ['had', 'had'],
  do: ['did', 'done'],
  go: ['went', 'gone'],
  come: ['came', 'come'],
  see: ['saw', 'seen'],
  say: ['said', 'said'],
  make: ['made', 'made'],
  take: ['took', 'taken'],
  give: ['gave', 'given'],
  find: ['found', 'found'],
  think: ['thought', 'thought'],
  speak: ['spoke', 'spoken'],
  write: ['wrote', 'written'],
  read: ['read', 'read'],
  get: ['got', 'got'],
  bring: ['brought', 'brought'],
  keep: ['kept', 'kept'],
  hold: ['held', 'held'],
  stand: ['stood', 'stood'],
  sit: ['sat', 'sat'],
  lie: ['lay', 'lain'],
  begin: ['began', 'begun'],
  become: ['became', 'become'],
  break: ['broke', 'broken'],
  choose: ['chose', 'chosen'],
  buy: ['bought', 'bought'],
  sell: ['sold', 'sold'],
  pay: ['paid', 'paid'],
  spend: ['spent', 'spent'],
  build: ['built', 'built'],
  send: ['sent', 'sent'],
  put: ['put', 'put'],
  let: ['let', 'let'],
  set: ['set', 'set'],
  cut: ['cut', 'cut'],
  win: ['won', 'won'],
  lose: ['lost', 'lost'],
  meet: ['met', 'met'],
  lead: ['led', 'led'],
  leave: ['left', 'left'],
  feel: ['felt', 'felt'],
  grow: ['grew', 'grown'],
  know: ['knew', 'known'],
  show: ['showed', 'shown'],
  rise: ['rose', 'risen'],
  fall: ['fell', 'fallen'],
  drive: ['drove', 'driven'],
  fly: ['flew', 'flown'],
  draw: ['drew', 'drawn'],
  eat: ['ate', 'eaten'],
  fight: ['fought', 'fought'],
  teach: ['taught', 'taught'],
  catch: ['caught', 'caught'],
  hear: ['heard', 'heard'],
  run: ['ran', 'run'],
  sing: ['sang', 'sung'],
  swim: ['swam', 'swum'],
  wear: ['wore', 'worn'],
  forget: ['forgot', 'forgotten'],
  understand: ['understood', 'understood'],
  strike: ['struck', 'struck'],
  sleep: ['slept', 'slept'],
  steal: ['stole', 'stolen'],
  throw: ['threw', 'thrown'],
  wake: ['woke', 'woken'],
  hit: ['hit', 'hit'],
  hurt: ['hurt', 'hurt'],
  cost: ['cost', 'cost'],
  will: ['would', 'would'],
  can: ['could', 'could'],
  may: ['might', 'might'],
  must: ['had to', 'had to'],
  shall: ['should', 'should'],
};
const EN_MODALS = new Set(['can', 'must', 'may', 'will', 'shall', 'should', 'could', 'might', 'would']);

function isVowelLetter(ch: string): boolean {
  return 'aeiou'.includes(ch);
}

interface EnForms {
  base: string;
  third: string;
  past: string;
  part: string;
  ger: string;
}

function englishForms(inf: string): EnForms {
  const base = inf.trim();
  if (base.includes(' ')) {
    const parts = base.split(' ');
    const head = parts[0] ?? base;
    const tail = parts.slice(1).join(' ');
    const f = englishForms(head);
    return {
      base,
      third: `${f.third} ${tail}`.trim(),
      past: `${f.past} ${tail}`.trim(),
      part: `${f.part} ${tail}`.trim(),
      ger: `${f.ger} ${tail}`.trim(),
    };
  }
  const irr = EN_IRREGULAR[base];
  let third: string;
  if (EN_MODALS.has(base)) third = base;
  else if (/(s|x|z|ch|sh|o)$/.test(base)) third = `${base}es`;
  else if (/[^aeiou]y$/.test(base)) third = `${base.slice(0, -1)}ies`;
  else third = `${base}s`;

  let past: string;
  let part: string;
  if (irr) {
    past = irr[0];
    part = irr[1];
  } else if (/e$/.test(base)) {
    past = `${base}d`;
    part = past;
  } else if (/[^aeiou]y$/.test(base)) {
    past = `${base.slice(0, -1)}ied`;
    part = past;
  } else if (isDoubling(base)) {
    past = `${base}${base[base.length - 1]}ed`;
    part = past;
  } else {
    past = `${base}ed`;
    part = past;
  }

  let ger: string;
  if (/ie$/.test(base)) ger = `${base.slice(0, -2)}ying`;
  else if (/e$/.test(base) && !/ee$/.test(base)) ger = `${base.slice(0, -1)}ing`;
  else if (isDoubling(base)) ger = `${base}${base[base.length - 1]}ing`;
  else ger = `${base}ing`;

  return { base, third, past, part, ger };
}

function isDoubling(word: string): boolean {
  if (word.length > 5) return false;
  if (!/[^aeiou][aeiou][bcdfgklmnprstvz]$/.test(word)) return false;
  let vowels = 0;
  for (const ch of word) if (isVowelLetter(ch)) vowels += 1;
  return vowels === 1;
}

/* ---------------------------------------------------------------- lexicon */

const LEX = new Map<string, Entry[]>();

function addEntry(form: string, entry: Entry): void {
  const key = form.trim().toLowerCase();
  if (!key) return;
  const list = LEX.get(key);
  if (list) {
    const dup = list.some(
      (e) =>
        e.pos === entry.pos &&
        e.en === entry.en &&
        (e.verb?.form ?? '') === (entry.verb?.form ?? '') &&
        (e.verb?.lemma ?? '') === (entry.verb?.lemma ?? '') &&
        (e.verb?.tense ?? '') === (entry.verb?.tense ?? '') &&
        (e.verb?.person ?? 0) === (entry.verb?.person ?? 0),
    );
    if (!dup) list.push(entry);
  } else {
    LEX.set(key, [entry]);
  }
}

function rows(block: string): string[][] {
  return block
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => line.split('|').map((cell) => cell.trim()));
}

function makePluralEn(noun: string): string {
  if (/(s|x|z|ch|sh)$/.test(noun)) return `${noun}es`;
  if (/[^aeiou]y$/.test(noun)) return `${noun.slice(0, -1)}ies`;
  return `${noun}s`;
}

function makePluralNl(noun: string): string | null {
  if (/e$/.test(noun)) return `${noun}s`;
  if (/[aiouy]$/.test(noun)) return `${noun}'${'s'}`;
  if (/(ing|heid|teit|tie|schap|nis|ist|eur|ier|aar)$/.test(noun)) return `${noun}en`;
  if (/(aa|ee|oo|uu)([bcdfghjklmnpqrstvwxz])$/.test(noun)) {
    return `${noun.replace(/(aa|ee|oo|uu)([bcdfghjklmnpqrstvwxz])$/, '$1')}en`;
  }
  if (/(ij|ei|ou|au|ui|oe|ie|eu)([bcdfghjklmnpqrstvwxz])$/.test(noun)) return `${noun}en`;
  return null;
}

function buildNouns(): void {
  for (const row of rows(NOUNS)) {
    const nl = row[0] ?? '';
    const en = row[1] ?? '';
    if (!nl || !en) continue;
    const plNlRaw = row[2];
    const plEnRaw = row[3];
    const plNl = plNlRaw === '-' ? null : plNlRaw && plNlRaw.length ? plNlRaw : makePluralNl(nl);
    const plEn = plEnRaw === '-' ? en : plEnRaw && plEnRaw.length ? plEnRaw : makePluralEn(en);
    addEntry(nl, { en, pos: 'noun', pluralEn: plEn });
    if (plNl && plNl !== nl) addEntry(plNl, { en: plEn, pos: 'noun', plural: true });
  }
}

function buildAdjectives(): void {
  for (const row of rows(ADJECTIVES)) {
    const nl = row[0] ?? '';
    const en = row[1] ?? '';
    if (!nl || !en) continue;
    addEntry(nl, { en, pos: 'adj' });
    const inflected = makeInflectedAdj(nl);
    if (inflected) addEntry(inflected, { en, pos: 'adj' });
  }
}

function makeInflectedAdj(nl: string): string | null {
  if (/e$/.test(nl)) return null;
  if (/en$/.test(nl)) return null;
  if (/eel$/.test(nl)) return `${nl.slice(0, -3)}ele`;
  if (/aal$/.test(nl)) return `${nl.slice(0, -3)}ale`;
  if (/[aeiou]{2}[bcdfghjklmnpqrstvwxz]$/.test(nl)) {
    return `${nl.replace(/([aeiou])([aeiou])([bcdfghjklmnpqrstvwxz])$/, '$1$3')}e`;
  }
  if (/[aeiou][bcdfghjklmnpqrstvwxz]$/.test(nl) && !/(ij|ei|ou|au|ui|oe|ie|eu)/.test(nl.slice(0, -1))) {
    return `${nl}${nl[nl.length - 1]}e`;
  }
  return `${nl}e`;
}

function buildWords(): void {
  for (const row of rows(WORDS)) {
    const nl = row[0] ?? '';
    const en = row[1] ?? '';
    const pos = (row[2] ?? 'other') as Pos;
    if (!nl) continue;
    addEntry(nl, { en, pos });
  }
}

const PRES_OVERRIDE: Record<string, [string, string, string, string]> = {
  zijn: ['ben', 'bent', 'is', 'zijn'],
  hebben: ['heb', 'hebt', 'heeft', 'hebben'],
  kunnen: ['kan', 'kunt', 'kan', 'kunnen'],
  zullen: ['zal', 'zult', 'zal', 'zullen'],
  mogen: ['mag', 'mag', 'mag', 'mogen'],
  willen: ['wil', 'wilt', 'wil', 'willen'],
  weten: ['weet', 'weet', 'weet', 'weten'],
};
const NO_GE_PREFIX = /^(be|ver|ont|ge|her|er)/;

function buildVerbs(): void {
  for (const row of rows(VERBS)) {
    const nl = row[0] ?? '';
    const en = row[1] ?? '';
    if (!nl || !en) continue;
    const stemRaw = row[2] ?? '-';
    const stem = stemRaw && stemRaw !== '-' ? stemRaw : nl.replace(/en$/, '');
    const sepRaw = row[6] ?? '-';
    const sep = sepRaw && sepRaw !== '-' ? sepRaw.split(/\s+/) : undefined;
    const enSepRaw = row[7] ?? '-';
    const enSep = enSepRaw && enSepRaw !== '-' ? enSepRaw : null;

    const info = (form: 'inf' | 'fin' | 'part', extra: Partial<VerbInfo>): VerbInfo => ({
      lemma: nl,
      base: en,
      form,
      sep,
      enSep,
      ...extra,
    });

    const pastSgRaw = row[3] ?? '-';
    const pastPlRaw = row[4] ?? '-';
    const partRaw = row[5] ?? '-';
    const soft = /[tkfsx]$/.test(stem);
    const pastSg = pastSgRaw && pastSgRaw !== '-' ? pastSgRaw : `${stem}${soft ? 'te' : 'de'}`;
    const pastPl = pastPlRaw && pastPlRaw !== '-' ? pastPlRaw : `${pastSg}n`;
    let part = partRaw && partRaw !== '-' ? partRaw : `${NO_GE_PREFIX.test(nl) ? '' : 'ge'}${stem}${soft ? 't' : 'd'}`;
    if (sep && sep.length && !part.startsWith(sep.join(''))) part = sep.join('') + part;

    if (!nl.includes(' ')) addEntry(nl, { en, pos: 'verb', verb: info('inf', {}) });

    const pres = PRES_OVERRIDE[nl];
    const p1 = pres ? pres[0] : stem;
    const p2 = pres ? pres[1] : `${stem}t`;
    const p3 = pres ? pres[2] : /t$/.test(stem) ? stem : /[aou]$/.test(stem) ? `${stem}${stem[stem.length - 1]}t` : `${stem}t`;
    const pl = pres ? pres[3] : `${stem}en`;

    addEntry(p1, { en, pos: 'verb', verb: info('fin', { tense: 'pres', num: 'sg', person: 1 }) });
    addEntry(p2, { en, pos: 'verb', verb: info('fin', { tense: 'pres', num: 'sg', person: 2 }) });
    addEntry(p3, { en, pos: 'verb', verb: info('fin', { tense: 'pres', num: 'sg', person: 3 }) });
    addEntry(pl, { en, pos: 'verb', verb: info('fin', { tense: 'pres', num: 'pl', person: 3 }) });
    addEntry(pastSg, { en, pos: 'verb', verb: info('fin', { tense: 'past', num: 'sg', person: 3 }) });
    addEntry(pastPl, { en, pos: 'verb', verb: info('fin', { tense: 'past', num: 'pl', person: 3 }) });
    addEntry(part, { en, pos: 'verb', verb: info('part', {}) });

    // Separable verbs are written as one word in subclauses and as an
    // infinitive ("meewerken", "meewerkt", "doorgaat").
    if (sep && sep.length === 1 && sep[0] && !/\s/.test(sep[0])) {
      const prefix = sep[0];
      addEntry(`${prefix}${p3}`, { en, pos: 'verb', verb: info('fin', { tense: 'pres', num: 'sg', person: 3 }) });
      addEntry(`${prefix}${pl}`, { en, pos: 'verb', verb: info('fin', { tense: 'pres', num: 'pl', person: 3 }) });
      addEntry(`${prefix}${pastSg}`, { en, pos: 'verb', verb: info('fin', { tense: 'past', num: 'sg', person: 3 }) });
      addEntry(`${prefix}${pastPl}`, { en, pos: 'verb', verb: info('fin', { tense: 'past', num: 'pl', person: 3 }) });
    }
  }
}

buildNouns();
buildAdjectives();
buildWords();
buildVerbs();

/* ------------------------------------------------------- English grammar */

function finiteEn(entry: Entry, forcePlural = false): string {
  const verb = entry.verb;
  if (!verb) return entry.en;
  const forms = englishForms(entry.en);
  const tense = verb.tense ?? 'pres';
  const num = forcePlural ? 'pl' : (verb.num ?? 'sg');
  const person = verb.person ?? 3;
  if (verb.base === 'be') {
    if (tense === 'past') return num === 'pl' ? 'were' : 'was';
    if (num === 'pl') return 'are';
    if (person === 1) return 'am';
    return 'is';
  }
  if (verb.base === 'have') return tense === 'past' ? 'had' : person === 3 && num === 'sg' ? 'has' : 'have';
  if (verb.base === 'do') return tense === 'past' ? 'did' : person === 3 && num === 'sg' ? 'does' : 'do';
  if (EN_MODALS.has(verb.base)) return tense === 'past' ? forms.past : verb.base;
  if (tense === 'past') return forms.past;
  return person === 3 && num === 'sg' ? forms.third : forms.base;
}

function partEn(entry: Entry): string {
  return englishForms(entry.en).part;
}
function baseEn(entry: Entry): string {
  return englishForms(entry.en).base;
}
function gerundEn(entry: Entry): string {
  return englishForms(entry.en).ger;
}

/* --------------------------------------------------------------- tokenizer */

const WORD_RE = /[\p{L}][\p{L}'’\-]*/uy;
const NUM_RE = /\d+(?:[.,]\d+)*(?:-[a-zà-ÿ]+)?/uy;
const PUNCT = new Set([
  ',', '.', '!', '?', ';', ':', '(', ')', '[', ']', '«', '»', '—', '–', '-', '…', '%', '€', '$', '£', '&', '/', '+', '*', '=',
  '"', "'", '“', '”', '‘', '’', '„',
]);

const ABBREV = new Set([
  'dhr', 'mevr', 'mvr', 'dr', 'drs', 'prof', 'mr', 'ir', 'bijv', 'etc', 'ca', 'nr', 'bv', 'zgn', 'incl', 'excl',
  'max', 'min', 'enz', 'vs', 'jhr', 'resp', 'afd', 'tel', 'fig', 'pag', 'st', 'jr', 'mln', 'mlj', 'miljoen',
  'o.a', 'i.v.m', 'i.p.v', 't.a.v', 't.g.v', 'd.w.z', 'm.a.w', 'n.a.v', 'i.h.k.v', 'e.d', 's.v.p', 'n.v.t',
  't.o.v', 'z.g', 'z.i', 'a.u.b', 'z.s.m', 'm.b.t', 'n.a', 'vgl',
]);

function isDigit(ch: string | undefined): boolean {
  return ch !== undefined && ch >= '0' && ch <= '9';
}

function isAbbreviation(text: string, dotIndex: number): boolean {
  if (isDigit(text[dotIndex - 1]) && isDigit(text[dotIndex + 1])) return true;
  let start = dotIndex - 1;
  while (start >= 0 && /[\p{L}.]/u.test(text[start])) start -= 1;
  const word = text.slice(start + 1, dotIndex).toLowerCase();
  if (!word) return false;
  if (word.length === 1 && /\p{Lu}/u.test(text.slice(start + 1, dotIndex))) return true;
  if (ABBREV.has(word)) return true;
  const last = word.split('.').pop() ?? word;
  return ABBREV.has(last);
}

function isNamePunctuation(text: string, index: number): boolean {
  let j = index + 1;
  while (j < text.length && /["'”’)\]]/.test(text[j])) j += 1;
  if (j >= text.length || text[j] !== ',') return false;
  j += 1;
  while (j < text.length && /\s/.test(text[j])) j += 1;
  return j < text.length && /\p{Ll}/u.test(text[j]);
}

function splitSentences(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  let i = 0;
  while (i < text.length) {
    const ch = text[i] ?? '';
    if (ch !== '.' && ch !== '!' && ch !== '?' && ch !== ';' && ch !== ':') {
      i += 1;
      continue;
    }
    if (ch === '.' && isAbbreviation(text, i)) {
      i += 1;
      continue;
    }
    if ((ch === '!' || ch === '?') && isNamePunctuation(text, i)) {
      i += 1;
      continue;
    }
    if (ch === '.' && text.startsWith('...', i)) {
      i += 3;
      continue;
    }
    let j = i + 1;
    while (j < text.length && /["'”’)\]]/.test(text[j] ?? '')) j += 1;
    if (j < text.length && !/\s/.test(text[j] ?? '')) {
      i += 1;
      continue;
    }
    let k = j;
    while (k < text.length && /\s/.test(text[k] ?? '')) k += 1;
    if (ch === ':' || ch === ';') {
      if (k < text.length && !/[A-Z0-9"“'(\[]/.test(text[k] ?? '')) {
        i += 1;
        continue;
      }
    }
    if (ch === '.' && k < text.length && /\p{Ll}/u.test(text[k] ?? '')) {
      i += 1;
      continue;
    }
    out.push(text.slice(start, j));
    start = k;
    i = k;
  }
  if (start < text.length) out.push(text.slice(start));
  return out.map((s) => s.trim()).filter((s) => s.length > 0);
}

/* -------------------------------------------------- protected idiom layer */

let protectedTexts: string[] = [];
const SENTINEL_RE = /\uE000(\d+)\uE001/y;

interface ProtectRule {
  re: RegExp;
  en: (match: string, groups: string[]) => string;
}

const PROTECT_RULES: ProtectRule[] = [
  { re: /\bop (\d{1,3})-jarige leeftijd\b/giu, en: (_m, g) => `at the age of ${g[0]}` },
  { re: /\b(\d{1,3})-jarige\b/giu, en: (_m, g) => `${g[0]}-year-old` },
  { re: /\b(\d{1,3})-jarig\b/giu, en: (_m, g) => `${g[0]}-year-old` },
];

function applyProtections(text: string): string {
  protectedTexts = [];
  let out = text;
  for (const rule of PROTECT_RULES) {
    out = out.replace(rule.re, (match: string, ...groups: string[]) => {
      const en = rule.en(match, groups);
      protectedTexts.push(en);
      return `\uE000${protectedTexts.length - 1}\uE001`;
    });
  }
  return out;
}

/* ---------------------------------------------------------------- tokens */

function makeToken(text: string, kind: Token['kind']): Token {
  const lower = text.toLowerCase();
  const entries = kind === 'word' ? (LEX.get(lower) ?? []) : [];
  return { text, lower, kind, entries };
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let doubleQuoteOpen = true;
  let i = 0;
  while (i < text.length) {
    const ch = text[i] ?? '';
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '\uE000') {
      SENTINEL_RE.lastIndex = i;
      const match = SENTINEL_RE.exec(text);
      if (match) {
        const en = protectedTexts[Number(match[1])] ?? '';
        const token = makeToken(en, 'protected');
        token.fixedEn = en;
        tokens.push(token);
        i += match[0].length;
        continue;
      }
    }
    if (ch === '"' || ch === '“' || ch === '”' || ch === '‘' || ch === '’' || ch === '„') {
      const token = makeToken(ch, 'punct');
      const opening = ch === '“' || ch === '‘' || ch === '„' || (ch === '"' && doubleQuoteOpen);
      if (ch === '"') doubleQuoteOpen = !doubleQuoteOpen;
      token.noSpaceAfter = opening;
      token.noSpaceBefore = !opening;
      tokens.push(token);
      i += 1;
      continue;
    }
    if (ch === '…' && text.startsWith('...', i)) {
      tokens.push(makeToken('...', 'punct'));
      i += 3;
      continue;
    }
    if (ch === '€' || ch === '$' || ch === '£') {
      const token = makeToken(ch, 'punct');
      token.noSpaceAfter = true;
      tokens.push(token);
      i += 1;
      continue;
    }
    if (isDigit(ch)) {
      NUM_RE.lastIndex = i;
      const match = NUM_RE.exec(text);
      if (match) {
        tokens.push(makeToken(match[0], 'num'));
        i += match[0].length;
        continue;
      }
    }
    WORD_RE.lastIndex = i;
    const wordMatch = WORD_RE.exec(text);
    if (wordMatch) {
      tokens.push(makeToken(wordMatch[0], 'word'));
      i += wordMatch[0].length;
      continue;
    }
    if (PUNCT.has(ch)) {
      const token = makeToken(ch, 'punct');
      const previous = tokens[tokens.length - 1];
      if (ch === '-' && previous?.kind === 'num' && isDigit(text[i + 1])) {
        token.noSpaceBefore = true;
        token.noSpaceAfter = true;
      }
      tokens.push(token);
      i += 1;
      continue;
    }
    // Unknown symbol: keep it as punctuation so nothing disappears.
    tokens.push(makeToken(ch, 'punct'));
    i += 1;
  }
  return tokens;
}

/* ----------------------------------------------------------------- names */

const NAME_PARTICLES = new Set(['van', 'der', 'den', 'ter', 'ten', 'de', 'la', 'le', 'di', 'du', 'von', 'zu', 'op', '’t', "'t"]);

function isCapitalized(token: Token): boolean {
  return /\p{Lu}/u.test(token.text[0] ?? '');
}

function isNameWord(token: Token): boolean {
  return token.kind === 'word' && /\p{Lu}/u.test(token.text[0] ?? '');
}

function collapseNames(tokens: Token[]): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];
    if (!token || !isNameWord(token) || isKnownToken(token)) {
      out.push(token as Token);
      i += 1;
      continue;
    }
    let j = i + 1;
    while (j < tokens.length) {
      const next = tokens[j];
      if (!next) break;
      if (next.kind === 'word' && NAME_PARTICLES.has(next.lower)) {
        let k = j;
        while (k < tokens.length && tokens[k]?.kind === 'word' && NAME_PARTICLES.has(tokens[k].lower)) k += 1;
        if (k < tokens.length && isNameWord(tokens[k] as Token)) {
          j = k + 1;
          continue;
        }
        break;
      }
      if (isNameWord(next)) {
        j += 1;
        continue;
      }
      break;
    }
    const text = tokens.slice(i, j).map((t) => t.text).join(' ');
    const nameToken = makeToken(text, 'name');
    nameToken.fixedEn = text;
    out.push(nameToken);
    i = j;
  }
  return out;
}

/* --------------------------------------------------------------- phrases */

interface PhrasePattern {
  words: string[];
  en: string;
  adverbLike: boolean;
  verbPhrase: boolean;
}

const VERB_FIRST = new Set([
  'come', 'make', 'take', 'go', 'get', 'put', 'do', 'have', 'be', 'give', 'keep', 'bring', 'carry', 'draw',
  'pick', 'start', 'break', 'fall', 'find', 'play', 'work', 'live', 'stay', 'end', 'hold', 'set', 'raise',
]);

function isAdverbEn(en: string): boolean {
  return /^(in |on |at |during |according |a year|two years|three years|more than|less than|last |next |this |so far|initially|in total|since |after |before |around |from |through |with |for |despite |because |under |by |as a result|the 19|the 20|recently|meanwhile|previously|currently)/.test(
    en,
  );
}

const PHRASE_PATTERNS: PhrasePattern[] = rows(PHRASES)
  .map((row) => {
    const nl = row[0] ?? '';
    const en = row[1] ?? '';
    const words = nl.toLowerCase().split(/\s+/).filter((w) => w.length > 0);
    return { words, en, adverbLike: isAdverbEn(en), verbPhrase: VERB_FIRST.has(en.split(' ')[0] ?? '') };
  })
  .filter((pattern) => pattern.words.length > 0 && pattern.en.length > 0)
  .sort((a, b) => b.words.length - a.words.length);

function matchPhraseAt(tokens: Token[], index: number): { token: Token; length: number } | null {
  for (const pattern of PHRASE_PATTERNS) {
    if (index + pattern.words.length > tokens.length) continue;
    let ok = true;
    for (let k = 0; k < pattern.words.length; k += 1) {
      const token = tokens[index + k];
      const word = pattern.words[k] ?? '';
      const numeric = token?.kind === 'num' && /^\d+$/.test(word);
      const textual = token?.kind === 'word' || token?.kind === 'name';
      if (!token || (!textual && !numeric) || token.lower !== word) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const text = tokens.slice(index, index + pattern.words.length).map((t) => t.text).join(' ');
    const token = makeToken(text, 'word');
    token.fixedEn = pattern.en;
    token.adverbLike = pattern.adverbLike;
    token.verbPhrase = pattern.verbPhrase;
    token.pos = tokens[index]?.entries[0]?.pos ?? 'other';
    return { token, length: pattern.words.length };
  }
  return null;
}

function collapsePhrases(tokens: Token[]): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < tokens.length) {
    const match = matchPhraseAt(tokens, i);
    if (match) {
      out.push(match.token);
      i += match.length;
      continue;
    }
    const token = tokens[i];
    if (token) out.push(token);
    i += 1;
  }
  return out;
}

/* ------------------------------------------------------------- word picks */

function entriesFor(token: Token): Entry[] {
  if (token.entries.length) return token.entries;
  if (token.kind === 'word' && /-$/.test(token.lower)) return LEX.get(token.lower.replace(/-+$/, '')) ?? [];
  return [];
}

function pickWordEntry(token: Token): Entry | null {
  const list = entriesFor(token);
  if (!list.length) return null;
  const nonVerb = list.filter((e) => e.pos !== 'verb');
  const pool = nonVerb.length ? nonVerb : list;
  const priority: Pos[] = ['det', 'pron', 'prep', 'adj', 'noun', 'num', 'adv', 'conj', 'other', 'verb'];
  for (const pos of priority) {
    const found = pool.find((e) => e.pos === pos);
    if (found) return found;
  }
  return pool[0] ?? null;
}

function tokenPos(token: Token | undefined): Pos | undefined {
  if (!token) return undefined;
  if (token.fixedEn !== undefined) return token.pos;
  return pickWordEntry(token)?.pos;
}

function pickVerbEntry(token: Token): Entry | null {
  const verbs = entriesFor(token).filter((e) => e.pos === 'verb' && e.verb);
  if (!verbs.length) return null;
  const finite = verbs.filter((e) => e.verb?.form === 'fin');
  const third = finite.find((e) => e.verb?.person === 3 && e.verb?.num === 'sg');
  return third ?? finite[0] ?? verbs[0] ?? null;
}

interface SequenceMatch {
  index: number;
  length: number;
}

function findSequence(tokens: Token[], words: string[], from: number, to: number): SequenceMatch | null {
  const joined = words.join(' ');
  const limit = Math.min(to, tokens.length);
  for (let i = Math.max(0, from); i < limit; i += 1) {
    const single = tokens[i];
    if (words.length > 1 && single && (single.kind === 'word' || single.kind === 'name') && single.lower === joined) {
      return { index: i, length: 1 };
    }
    if (i + words.length <= limit) {
      let ok = true;
      for (let k = 0; k < words.length; k += 1) {
        const token = tokens[i + k];
        if (!token || token.kind !== 'word' || token.lower !== words[k]) {
          ok = false;
          break;
        }
      }
      if (ok) return { index: i, length: words.length };
    }
  }
  return null;
}

interface VerbPick {
  entry: Entry | null;
  particleStart: number;
  particleLength: number;
}

function pickVerbWithParticle(tokens: Token[], index: number, role: 'finite' | 'tail' = 'finite'): VerbPick {
  const token = tokens[index];
  if (!token) return { entry: null, particleStart: -1, particleLength: 0 };
  const all = entriesFor(token).filter((e) => e.pos === 'verb' && e.verb);
  let pool: Entry[];
  if (role === 'finite') {
    const finite = all.filter((e) => e.verb?.form === 'fin');
    const third = finite.filter((e) => e.verb?.person === 3 && e.verb?.num === 'sg');
    pool = third.length ? third : finite.length ? finite : all;
  } else {
    const part = all.filter((e) => e.verb?.form === 'part');
    const inf = all.filter((e) => e.verb?.form === 'inf');
    pool = part.length ? part : inf.length ? inf : all;
  }
  let best: Entry | null = null;
  let bestStart = -1;
  let bestLength = 0;
  for (const entry of pool) {
    const sep = entry.verb?.sep;
    if (!sep || !sep.length) continue;
    const multi = sep.length > 1;
    const found = findSequence(tokens, sep, multi ? 0 : index + 1, tokens.length);
    if (!found) continue;
    const after = tokens[found.index + found.length];
    if (!multi && after && (after.kind === 'name' || tokenPos(after) === 'det' || tokenPos(after) === 'noun' || tokenPos(after) === 'adj')) continue;
    if (found.index > bestStart || (found.index === bestStart && found.length > bestLength)) {
      best = entry;
      bestStart = found.index;
      bestLength = found.length;
    }
  }
  if (!best) best = pool.find((e) => !e.verb?.sep || e.verb.sep.length === 0) ?? pool[0] ?? null;
  return { entry: best, particleStart: bestStart, particleLength: bestLength };
}

/* --------------------------------------------------------------- numbers */

const AMOUNT_UNITS = new Set(['miljoen', 'miljard', 'duizend', 'honderd', 'euro', 'euro’s', "euro's", 'pond', 'dollar', 'cent', 'procent', 'procentpunt', 'keer', 'ton']);

function formatNumber(text: string, next: Token | null): string {
  if (/^\d{1,3}(\.\d{3})+$/.test(text)) return text.replace(/\./g, ',');
  if (/^\d+,\d+$/.test(text) && next && AMOUNT_UNITS.has(next.lower)) return text.replace(',', '.');
  return text;
}

/* ---------------------------------------------------------- token render */

const NO_SPACE_BEFORE = new Set([',', '.', '!', '?', ';', ':', ')', ']', '}', '%', '”', '’', '»', '…']);
const NO_SPACE_AFTER = new Set(['(', '[', '{', '€', '$', '£', '“', '‘', '«', '„']);

const CURRENCY = new Set(['euro', 'pond', 'dollar', 'cent', 'euro’s', "euro's"]);
const DAYS = new Set(['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag']);
const NUMBER_UNITS = new Set(['miljoen', 'miljard', 'duizend', 'honderd']);

const PREP_OVERRIDES: Record<string, Record<string, string>> = {
  overlijden: { aan: 'of' },
  sterven: { aan: 'of' },
  stijgen: { met: 'by' },
  dalen: { met: 'by' },
  toenemen: { met: 'by' },
  afnemen: { met: 'by' },
  beginnen: { met: 'with' },
  eindigen: { met: 'with' },
  worstelen: { met: 'with' },
  kampen: { met: 'with' },
  winnen: { van: 'against' },
  verliezen: { van: 'against' },
  veroordelen: { tot: 'to' },
};

interface RenderCtx {
  verbLemma?: string;
  pluralSubject?: boolean;
  forceIt?: boolean;
}

function punctPiece(token: Token): Piece {
  return {
    text: token.text,
    noSpaceBefore: token.noSpaceBefore ?? NO_SPACE_BEFORE.has(token.text),
    noSpaceAfter: token.noSpaceAfter ?? NO_SPACE_AFTER.has(token.text),
  };
}

function nextVisible(tokens: Token[], index: number): Token | null {
  for (let i = index + 1; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token && token.kind !== 'punct') return token;
  }
  return null;
}

function startsWithVowelSound(token: Token | null): boolean {
  if (!token) return false;
  const word = token.fixedEn ?? pickWordEntry(token)?.en ?? token.text;
  return /^[aeio]/i.test(word) || /^hour/i.test(word);
}

function renderTokens(tokens: Token[], ctx: RenderCtx = {}): Piece[] {
  const out: Piece[] = [];
  let previousWord: Token | null = null;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token) continue;
    const next = nextVisible(tokens, i);
    if (token.kind === 'punct') {
      out.push(punctPiece(token));
      continue;
    }
    if (token.kind === 'name') {
      if (previousWord && tokenPos(previousWord) === 'noun' && OF_NOUNS.has(previousWord.lower)) out.push({ text: 'of' });
      out.push({ text: token.text });
      previousWord = token;
      continue;
    }
    if (token.fixedEn !== undefined) {
      if (token.fixedEn.length === 0) continue;
      out.push({ text: token.fixedEn });
      previousWord = token;
      continue;
    }
    if (token.kind === 'num') {
      out.push({ text: formatNumber(token.text, next) });
      previousWord = token;
      continue;
    }
    if (/-$/.test(token.text) && tokens[i + 1]?.lower === 'en' && tokens[i + 2]?.kind === 'word') {
      const entry = pickWordEntry(token);
      out.push({ text: (entry?.en ?? token.text).replace(/-$/, '') });
      out.push({ text: 'and' });
      previousWord = tokens[i + 2] ?? token;
      i += 1;
      continue;
    }
    const entry = pickWordEntry(token);
    if (!entry) {
      out.push({ text: token.text });
      previousWord = token;
      continue;
    }
    let resolved = entry;
    if (token.lower === 'het' && (ctx.forceIt === true || (tokens[i + 1] && collectVerb(tokens, i + 1)))) {
      resolved = { en: 'it', pos: 'pron' };
    }
    let text = resolved.en;
    if (!text.length) {
      previousWord = token;
      continue;
    }
    if (CURRENCY.has(token.lower) && previousWord && (previousWord.kind === 'num' || NUMBER_UNITS.has(previousWord.lower))) {
      text = entry.pluralEn ?? text;
    }
    if (text === 'a' && startsWithVowelSound(next)) text = 'an';
    if ((token.lower === 'veel' || token.lower === 'weinig') && next) {
      const nextEntry = next.kind === 'word' ? pickWordEntry(next) : null;
      if (nextEntry?.pos === 'noun' && nextEntry.plural) text = token.lower === 'veel' ? 'many' : 'few';
    }
    if ((token.lower === 'ze' || token.lower === 'zij') && ctx.pluralSubject) text = 'they';
    if (entry.pos === 'prep' && ctx.verbLemma) {
      const override = PREP_OVERRIDES[ctx.verbLemma]?.[token.lower];
      if (override) text = override;
    }
    if (DAYS.has(token.lower) && (!previousWord || (tokenPos(previousWord) !== 'prep' && previousWord.kind !== 'num'))) {
      text = `on ${text}`;
    }
    if (isCapitalized(token) && text[0] && text[0] === text[0].toLowerCase()) {
      text = text[0].toUpperCase() + text.slice(1);
    }
    out.push({ text });
    previousWord = token;
  }
  return out;
}

function joinPieces(pieces: Piece[]): string {
  let out = '';
  let previousNoSpaceAfter = false;
  for (const piece of pieces) {
    if (!piece.text) continue;
    if (!out) {
      out = piece.text;
      previousNoSpaceAfter = piece.noSpaceAfter === true;
      continue;
    }
    const previousChar = out[out.length - 1] ?? '';
    const nextChar = piece.text[0] ?? '';
    const skip =
      piece.noSpaceBefore === true ||
      previousNoSpaceAfter ||
      NO_SPACE_AFTER.has(previousChar) ||
      NO_SPACE_BEFORE.has(nextChar);
    out += `${skip ? '' : ' '}${piece.text}`;
    previousNoSpaceAfter = piece.noSpaceAfter === true;
  }
  return out.replace(/\s+([,.;:!?])/g, '$1').replace(/[ \t]{2,}/g, ' ').replace(/\bcan not\b/g, 'cannot').trim();
}

function capitalizeFirst(text: string): string {
  const match = /^([^A-Za-zÀ-ÿ0-9"'“‘«(\[]*)([\p{Ll}])/u.exec(text);
  if (!match) return text;
  const prefix = match[1] ?? '';
  const letter = match[2] ?? '';
  return prefix + letter.toUpperCase() + text.slice(prefix.length + 1);
}

/* ------------------------------------------------------------ constituents */

const OF_NOUNS = new Set(['gemeente', 'provincie', 'stad', 'wijk', 'regio', 'dorp', 'eiland', 'stadsdeel', 'koninkrijk']);

function isPrepToken(token: Token): boolean {
  if (token.fixedEn !== undefined) return token.pos === 'prep';
  return pickWordEntry(token)?.pos === 'prep';
}

function npStarter(token: Token | undefined): boolean {
  if (!token) return false;
  if (token.kind === 'num' || token.kind === 'name' || token.kind === 'protected') return true;
  if (token.fixedEn !== undefined) return true;
  const pos = pickWordEntry(token)?.pos;
  return pos === 'det' || pos === 'adj' || pos === 'noun' || pos === 'pron' || pos === 'num';
}

function ppEndSimple(tokens: Token[], start: number): number {
  let i = start + 1;
  while (i < tokens.length) {
    const token = tokens[i];
    if (!token || token.kind === 'punct' || token.particle) break;
    if (token.kind === 'name' || token.kind === 'num' || token.kind === 'protected') {
      i += 1;
      continue;
    }
    if (token.fixedEn !== undefined) {
      if (token.pos === 'prep') break;
      i += 1;
      continue;
    }
    const pos = pickWordEntry(token)?.pos;
    if (pos === 'prep' || pos === 'conj' || pos === 'verb') break;
    if (pos === 'det' || pos === 'adj' || pos === 'noun' || pos === 'pron' || pos === 'num' || pos === 'adv') {
      i += 1;
      continue;
    }
    break;
  }
  return i > start + 1 ? i : start + 1;
}

function npEnd(tokens: Token[], start: number): number {
  let i = start;
  let head = false;
  while (i < tokens.length) {
    const token = tokens[i];
    if (!token || token.kind === 'punct' || token.particle) break;
    if (token.kind === 'num') {
      i += 1;
      continue;
    }
    if (token.kind === 'name' || token.kind === 'protected') {
      head = true;
      i += 1;
      continue;
    }
    if (token.fixedEn !== undefined) {
      if (token.pos === 'prep') break;
      if (token.pos === 'adv' && head) break;
      if (token.pos === 'noun') head = true;
      i += 1;
      continue;
    }
    const pos = pickWordEntry(token)?.pos;
    if (pos === 'prep') {
      if (head && token.lower === 'van') {
        i = ppEndSimple(tokens, i);
        continue;
      }
      break;
    }
    if (pos === 'adv') break;
    if (pos === 'adj' && head) break;
    if (pos === 'noun' && head) break;
    if (pos === 'det' || pos === 'pron' || pos === 'adj' || pos === 'noun' || pos === 'num') {
      if (pos === 'noun') head = true;
      if (pos === 'det' && head) break;
      i += 1;
      continue;
    }
    break;
  }
  return i > start ? i : start + 1;
}

function ppEnd(tokens: Token[], start: number): number {
  let i = start + 1;
  let head = false;
  while (i < tokens.length) {
    const token = tokens[i];
    if (!token || token.kind === 'punct' || token.particle) break;
    if (token.kind === 'num') {
      if (head) break;
      i += 1;
      continue;
    }
    if (token.kind === 'name' || token.kind === 'protected') {
      head = true;
      i += 1;
      continue;
    }
    if (token.fixedEn !== undefined) {
      if (token.pos === 'prep') {
        head = false;
        i += 1;
        continue;
      }
      head = true;
      i += 1;
      continue;
    }
    const pos = pickWordEntry(token)?.pos;
    if (pos === 'prep') {
      head = false;
      i += 1;
      continue;
    }
    if (pos === 'conj') break;
    if (pos === 'noun') {
      head = true;
      i += 1;
      continue;
    }
    if (pos === 'det' || pos === 'adj' || pos === 'num' || pos === 'pron' || pos === 'adv') {
      if (head && (pos === 'det' || pos === 'num' || pos === 'adj' || pos === 'adv')) break;
      i += 1;
      continue;
    }
    break;
  }
  return i > start + 1 ? i : start + 1;
}

function chunkize(tokens: Token[]): Chunk[] {
  const chunks: Chunk[] = [];
  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];
    if (!token) break;
    if (token.kind === 'punct') {
      if (token.text === '(') {
        let j = i + 1;
        let depth = 1;
        while (j < tokens.length && depth > 0) {
          if (tokens[j]?.text === '(') depth += 1;
          if (tokens[j]?.text === ')') depth -= 1;
          j += 1;
        }
        const group = tokens.slice(i, j);
        const last = chunks[chunks.length - 1];
        if (last) last.tokens.push(...group);
        else chunks.push({ kind: 'punct', tokens: group });
        i = j;
        continue;
      }
      chunks.push({ kind: 'punct', tokens: [token] });
      i += 1;
      continue;
    }
    if (token.particle) {
      chunks.push({ kind: 'particle', tokens: [token] });
      i += 1;
      continue;
    }
    if (token.kind === 'protected') {
      chunks.push({ kind: 'other', tokens: [token] });
      i += 1;
      continue;
    }
    if (token.verbPhrase) {
      chunks.push({ kind: 'other', tokens: [token] });
      i += 1;
      continue;
    }
    if (token.fixedEn !== undefined) {
      const pos = token.pos;
      chunks.push({ kind: pos === 'prep' ? 'pp' : pos === 'adv' ? 'adv' : 'np', tokens: [token] });
      i += 1;
      continue;
    }
    if (isPrepToken(token)) {
      const end = ppEnd(tokens, i);
      chunks.push({ kind: 'pp', tokens: tokens.slice(i, end) });
      i = end;
      continue;
    }
    if (npStarter(token)) {
      const end = npEnd(tokens, i);
      chunks.push({ kind: 'np', tokens: tokens.slice(i, end) });
      i = end;
      continue;
    }
    chunks.push({ kind: pickWordEntry(token)?.pos === 'adv' ? 'adv' : 'other', tokens: [token] });
    i += 1;
  }
  return chunks;
}

function reorderChunks(chunks: Chunk[]): Chunk[] {
  const list = [...chunks];
  const vpIndex = list.findIndex((chunk) => chunk.tokens.length === 1 && chunk.tokens[0]?.verbPhrase === true);
  if (vpIndex > 0) {
    const [moved] = list.splice(vpIndex, 1);
    if (moved) list.unshift(moved);
  }
  if (list.length >= 2) {
    const first = list[0];
    const second = list[1];
    if (first && second && (first.kind === 'pp' || first.kind === 'adv') && second.kind === 'np') {
      list[0] = second;
      list[1] = first;
    }
  }
  return list;
}

/* ------------------------------------------------------------- verb group */

const MODAL_LEMMAS = new Set(['kunnen', 'moeten', 'mogen', 'willen', 'zullen']);
const CONTROL_LEMMAS = new Set(['blijven', 'proberen', 'trachten', 'lijken', 'hopen', 'verwachten', 'beginnen', 'weigeren', 'durven']);
const POSITIONAL = new Set(['liggen', 'staan', 'zitten', 'zijn']);
const VP_ADVERBS = new Set(['nog', 'al', 'ook', 'alleen', 'zelfs', 'vaak', 'nooit', 'altijd', 'weer', 'soms']);

interface VerbItem {
  token: Token;
  entry: Entry;
}

function buildVerbGroup(verbs: VerbItem[], existential: boolean, forcePlural = false): { words: string[]; singleLexical: boolean } {
  if (!verbs.length) return { words: [], singleLexical: false };
  const first = verbs[0];
  if (!first) return { words: [], singleLexical: false };
  const firstVerb = first.entry.verb;
  if (!firstVerb) return { words: [], singleLexical: false };
  const lemma = firstVerb.lemma;
  const words: string[] = [];
  const tail = verbs.slice(1);
  const hasParticiple = tail.some((item) => item.entry.verb?.form === 'part');

  if ((lemma === 'zijn' || lemma === 'worden') && tail.length) {
    const passiveWorden = lemma === 'worden' && hasParticiple;
    words.push(
      passiveWorden
        ? beFinite(firstVerb.tense ?? 'pres', forcePlural ? 'pl' : firstVerb.num ?? 'sg', firstVerb.person ?? 3)
        : finiteEn(first.entry, forcePlural),
    );
    for (const item of tail) {
      const info = item.entry.verb;
      if (!info) continue;
      if (info.form === 'part') words.push(partEn(item.entry));
      else if (existential && POSITIONAL.has(info.lemma)) words.push('be');
      else words.push(baseEn(item.entry));
    }
    return { words, singleLexical: false };
  }

  if (lemma === 'hebben' && tail.length) {
    words.push(finiteEn(first.entry, forcePlural));
    for (const item of tail) {
      const info = item.entry.verb;
      if (!info) continue;
      words.push(info.form === 'part' ? partEn(item.entry) : baseEn(item.entry));
    }
    return { words, singleLexical: false };
  }

  if (MODAL_LEMMAS.has(lemma)) {
    let head = finiteEn(first.entry, forcePlural);
    if (lemma === 'willen') head = `${head} to`;
    words.push(head);
    let index = 1;
    const nextVerb = tail[0];
    if (nextVerb && nextVerb.entry.verb?.lemma === 'hebben') {
      words.push('have');
      index = 2;
      const part = tail[1];
      if (part) words.push(partEn(part.entry));
    } else if (nextVerb) {
      const info = nextVerb.entry.verb;
      if (info && existential && POSITIONAL.has(info.lemma)) words.push('be');
      else if (info) words.push(baseEn(nextVerb.entry));
      index = 2;
    }
    for (let i = index; i < tail.length; i += 1) {
      const item = tail[i];
      if (!item) continue;
      words.push(item.entry.verb?.form === 'part' ? partEn(item.entry) : baseEn(item.entry));
    }
    return { words, singleLexical: false };
  }

  if (lemma === 'gaan' && tail.length) {
    const be = beFinite(firstVerb.tense ?? 'pres', forcePlural ? 'pl' : firstVerb.num ?? 'sg', firstVerb.person ?? 3);
    words.push(`${be} going to`);
    for (const item of tail) {
      const info = item.entry.verb;
      if (!info) continue;
      words.push(info.form === 'part' ? partEn(item.entry) : baseEn(item.entry));
    }
    return { words, singleLexical: false };
  }

  if (CONTROL_LEMMAS.has(lemma) && tail.length) {
    words.push(finiteEn(first.entry, forcePlural));
    words.push('to');
    for (const item of tail) {
      const info = item.entry.verb;
      if (!info) continue;
      words.push(info.form === 'part' ? partEn(item.entry) : baseEn(item.entry));
    }
    return { words, singleLexical: false };
  }

  words.push(finiteEn(first.entry, forcePlural));
  for (const item of tail) {
    const info = item.entry.verb;
    if (!info) continue;
    words.push(info.form === 'part' ? partEn(item.entry) : baseEn(item.entry));
  }
  return { words, singleLexical: tail.length === 0 };
}

function beFinite(tense: 'pres' | 'past', num: 'sg' | 'pl', person = 3): string {
  if (tense === 'past') return num === 'pl' ? 'were' : 'was';
  if (num === 'pl') return 'are';
  if (person === 1) return 'am';
  return 'is';
}

function doSupportWord(entry: Entry): string {
  const info = entry.verb;
  const tense = info?.tense ?? 'pres';
  const num = info?.num ?? 'sg';
  const person = info?.person ?? 3;
  if (tense === 'past') return 'did';
  return person === 3 && num === 'sg' ? 'does' : 'do';
}

/* --------------------------------------------------------------- coverage */

function compoundTranslation(word: string): string | null {
  const lower = word.toLowerCase();
  if (lower.length < 6) return null;
  for (let split = 3; split <= lower.length - 3; split += 1) {
    const head = lower.slice(0, split);
    const tail = lower.slice(split);
    const pairs: Array<[string, string]> = [
      [head, tail],
      [head, tail.replace(/^s/, '')],
      [head, tail.replace(/^e/, '')],
      [head.replace(/s$/, ''), tail],
    ];
    for (const [a, b] of pairs) {
      if (!a || !b) continue;
      const left = LEX.get(a);
      const right = LEX.get(b);
      if (!left?.length || !right?.length) continue;
      const leftEntry = left.find((e) => e.pos === 'noun' || e.pos === 'adj' || e.pos === 'verb');
      const rightEntry = right.find((e) => e.pos === 'noun' || e.pos === 'adj' || e.pos === 'verb');
      if (!leftEntry || !rightEntry) continue;
      return `${leftEntry.en} ${rightEntry.en}`.replace(/\s+/g, ' ').trim();
    }
  }
  return null;
}

function isKnownToken(token: Token): boolean {
  if (token.kind === 'name' || token.kind === 'protected') return true;
  if (token.fixedEn !== undefined) return true;
  if (token.entries.length > 0) return true;
  if (token.kind === 'num') return true;
  return compoundTranslation(token.lower) !== null;
}

/* ---------------------------------------------------------------- clauses */

const SUB_STARTERS = new Set([
  'dat', 'die', 'waar', 'omdat', 'terwijl', 'hoewel', 'toen', 'wanneer', 'nadat', 'voordat', 'zodat', 'doordat',
  'aangezien', 'tenzij', 'mits', 'als', 'zodra', 'sinds',
]);
const COORDINATORS = new Set(['en', 'maar', 'want', 'of', 'dus']);
const PURPOSE = new Set(['om']);

function isDeterminer(token: Token | undefined): boolean {
  if (!token) return false;
  if (token.kind === 'num') return true;
  const pos = token.fixedEn !== undefined ? token.pos : pickWordEntry(token)?.pos;
  return pos === 'det';
}

function collectVerb(tokens: Token[], index: number): boolean {
  const token = tokens[index];
  if (!token || token.kind !== 'word') return false;
  const list = entriesFor(token);
  if (!list.some((e) => e.pos === 'verb')) return false;
  if (list.some((e) => e.pos === 'noun') && isDeterminer(tokens[index - 1])) return false;
  if (list.some((e) => e.pos === 'adj')) {
    const prev = tokens[index - 1];
    const next = tokens[index + 1];
    const prevQuote = prev?.kind === 'punct' && /["'”“’]/.test(prev.text);
    const nextQuote = next?.kind === 'punct' && /["'”“’]/.test(next.text);
    if (prevQuote || nextQuote) return false;
    if (next && (next.kind === 'name' || tokenPos(next) === 'noun' || tokenPos(next) === 'adj')) return false;
    if (isDeterminer(prev)) return false;
  }
  return true;
}

function hasFiniteVerbBetween(tokens: Token[], from: number, to: number): boolean {
  for (let i = Math.max(0, from); i < Math.min(to, tokens.length); i += 1) {
    if (collectVerb(tokens, i)) return true;
  }
  return false;
}

function hasPurposeInfinitive(tokens: Token[], from: number): boolean {
  for (let i = from; i < tokens.length - 1; i += 1) {
    if (tokens[i]?.lower === 'te' && collectVerb(tokens, i + 1)) return true;
  }
  return false;
}

function reportingTail(tokens: Token[], verbIndex: number): boolean {
  const next = tokens[verbIndex + 1];
  if (!next) return false;
  if (next.kind === 'name') return true;
  const pos = next.fixedEn !== undefined ? next.pos : pickWordEntry(next)?.pos;
  return pos === 'det' || pos === 'pron';
}

interface ClauseParts {
  clauses: Token[][];
  separators: Token[][];
}

function splitClauses(tokens: Token[]): ClauseParts {
  const clauses: Token[][] = [];
  const separators: Token[][] = [];
  let start = 0;
  let i = 1;
  while (i < tokens.length) {
    const token = tokens[i];
    if (!token) break;
    let sepLength = -1;
    if (token.kind === 'punct' && (token.text === ',' || token.text === ';')) {
      const next = tokens[i + 1];
      if (next && next.kind === 'word' && COORDINATORS.has(next.lower) && hasFiniteVerbBetween(tokens, start, i) && hasFiniteVerbBetween(tokens, i + 2, tokens.length)) {
        sepLength = 2;
      } else if (next && next.kind === 'word' && (SUB_STARTERS.has(next.lower) || PURPOSE.has(next.lower))) {
        if (hasFiniteVerbBetween(tokens, start, i)) sepLength = 1;
      } else if (next && collectVerb(tokens, i + 1) && reportingTail(tokens, i + 1) && hasFiniteVerbBetween(tokens, start, i)) {
        sepLength = 1;
      }
    } else if (token.kind === 'word' && COORDINATORS.has(token.lower)) {
      const left = hasFiniteVerbBetween(tokens, start, i);
      const right = hasFiniteVerbBetween(tokens, i + 1, Math.min(tokens.length, i + 12));
      if (left && right) sepLength = 1;
    } else if (token.kind === 'word' && SUB_STARTERS.has(token.lower) && i > start) {
      if (token.lower === 'dat' || token.lower === 'die') {
        const next = tokens[i + 1];
        const previous = tokens[i - 1];
        const wantsDat =
          token.lower === 'dat' &&
          previous !== undefined &&
          previous.kind === 'word' &&
          entriesFor(previous).some((e) => e.pos === 'verb' && e.verb?.lemma === 'willen' && e.verb?.form === 'fin');
        const blocked = next && next.kind === 'word' && next.pos === 'noun';
        if (!wantsDat && !blocked && hasFiniteVerbBetween(tokens, i + 1, Math.min(tokens.length, i + 14))) sepLength = 0;
      } else if (token.lower === 'waar') {
        if (hasFiniteVerbBetween(tokens, i + 1, Math.min(tokens.length, i + 14))) sepLength = 0;
      } else if (token.lower === 'als') {
        if (tokens[i - 1]?.text === ',') sepLength = 0;
      } else {
        sepLength = 0;
      }
    } else if (token.kind === 'word' && PURPOSE.has(token.lower) && i > start) {
      if (hasPurposeInfinitive(tokens, i + 1)) sepLength = 0;
    }
    if (sepLength >= 0) {
      clauses.push(tokens.slice(start, i));
      separators.push(tokens.slice(i, i + sepLength));
      start = i + sepLength;
      if (start >= tokens.length) break;
      i = start + 1;
      continue;
    }
    i += 1;
  }
  clauses.push(tokens.slice(start));
  return { clauses, separators };
}

/* ------------------------------------------------------- clause rendering */

interface ClauseOptions {
  question: boolean;
  purposeFollows: boolean;
}

function isSubStarter(token: Token): boolean {
  return token.kind === 'word' && SUB_STARTERS.has(token.lower);
}

function splitFronted(tokens: Token[]): { fronted: Token[]; subject: Token[] } {
  if (!tokens.length) return { fronted: [], subject: [] };
  const first = tokens[0];
  if (first && isPrepToken(first)) {
    const end = ppEnd(tokens, 0);
    return { fronted: tokens.slice(0, end), subject: tokens.slice(end) };
  }
  return { fronted: [], subject: tokens };
}

const MASS_NOUNS = new Set([
  'geld', 'belang', 'werk', 'nieuws', 'informatie', 'onderzoek', 'beleid', 'water', 'tijd', 'ruimte', 'steun',
  'kritiek', 'overleg', 'verkeer', 'vervoer', 'afval', 'energie', 'klimaat', 'natuur', 'milieu', 'onderwijs',
  'zorg', 'jeugdzorg', 'welzijn', 'veiligheid', 'politie', 'brandweer', 'justitie', 'horeca', 'personeel',
]);

function needsArticle(chunk: Chunk, previousText: string | null): boolean {
  const tokens = chunk.tokens;
  if (!tokens.length) return false;
  let head: Token | null = null;
  for (const token of tokens) {
    if (tokenPos(token) === 'noun') head = token;
  }
  if (!head) return false;
  const headEntry = head.kind === 'word' ? pickWordEntry(head) : null;
  if (headEntry?.plural) return false;
  if (MASS_NOUNS.has(head.lower)) return false;
  for (const token of tokens) {
    if (token.kind === 'name' || token.kind === 'num' || token.fixedEn !== undefined) return false;
    const pos = tokenPos(token);
    if (pos === 'det' || pos === 'pron') return false;
  }
  if (!previousText || !/^(as|with|without|through|of|for|from|by|in|on|at|to|into|like|than)$/.test(previousText)) return false;
  return tokenPos(tokens[0] as Token) === 'adj';
}

function isDefiniteNp(tokens: Token[]): boolean {  const first = tokens[0];
  if (!first) return false;
  if (first.kind === 'name' || first.kind === 'protected') return true;
  if (['de', 'het', 'dit', 'dat', 'deze', 'die'].includes(first.lower)) return true;
  const entry = pickWordEntry(first);
  return entry?.pos === 'det' && /^(my|your|his|her|our|their|the|this|that|these|those)$/.test(entry.en);
}

function translateToInfinitive(tokens: Token[]): Piece[] | null {
  if (!tokens.length) return null;
  const verbIndices: number[] = [];
  for (let i = 0; i < tokens.length; i += 1) if (collectVerb(tokens, i)) verbIndices.push(i);
  if (!verbIndices.length) return null;
  const verbIndex = verbIndices[verbIndices.length - 1] ?? 0;
  const pick = pickVerbWithParticle(tokens, verbIndex);
  if (!pick.entry?.verb) return null;
  const subjectEnd = npEnd(tokens, 0);
  const subject = tokens.slice(0, subjectEnd);
  if (!subject.length) return null;
  const particles = new Set<number>();
  if (pick.particleStart >= 0) for (let k = 0; k < pick.particleLength; k += 1) particles.add(pick.particleStart + k);
  const usedVerbs = new Set<number>(verbIndices);
  const middle = tokens.filter((_t, i) => !usedVerbs.has(i) && !particles.has(i) && i >= subjectEnd);
  const chunks = reorderChunks(chunkize(middle));
  const pieces: Piece[] = [...renderTokens(subject), { text: 'to' }, { text: baseEn(pick.entry) }];
  const particleEn = pick.entry.verb.enSep;
  let inserted = false;
  for (const chunk of chunks) {
    if (chunk.kind === 'particle') continue;
    pieces.push(...renderTokens(chunk.tokens));
    if (!inserted && particleEn && chunk.kind === 'np') {
      pieces.push({ text: particleEn });
      inserted = true;
    }
  }
  if (particleEn && !inserted) pieces.push({ text: particleEn });
  return pieces;
}

function translatePurpose(tokens: Token[]): Piece[] {
  const teIndex = tokens.findIndex((token, i) => token.lower === 'te' && collectVerb(tokens, i + 1));
  if (teIndex < 0) return renderTokens(tokens);
  const verbIndex = teIndex + 1;
  const pick = pickVerbWithParticle(tokens, verbIndex);
  const particles = new Set<number>();
  if (pick.particleStart >= 0) for (let k = 0; k < pick.particleLength; k += 1) particles.add(pick.particleStart + k);
  const middle = tokens.filter((_t, i) => i !== teIndex && i !== verbIndex && !particles.has(i));
  const chunks = reorderChunks(chunkize(middle));
  const pieces: Piece[] = [{ text: 'to' }];
  if (pick.entry) pieces.push({ text: baseEn(pick.entry) });
  const particleEn = pick.entry?.verb?.enSep;
  let inserted = false;
  for (const chunk of chunks) {
    if (chunk.kind === 'particle') continue;
    pieces.push(...renderTokens(chunk.tokens));
    if (!inserted && particleEn && chunk.kind === 'np') {
      pieces.push({ text: particleEn });
      inserted = true;
    }
  }
  if (particleEn && !inserted) pieces.push({ text: particleEn });
  return pieces;
}

function detectWantsDat(tokens: Token[]): Piece[] | null {
  for (let i = 1; i < tokens.length - 1; i += 1) {
    const token = tokens[i];
    if (!token || token.kind !== 'word' || token.lower !== 'dat') continue;
    const before = tokens[i - 1];
    if (!before || before.kind !== 'word') continue;
    const isWillen = entriesFor(before).some((e) => e.pos === 'verb' && e.verb?.lemma === 'willen' && e.verb?.form === 'fin');
    if (!isWillen) continue;
    const right = tokens.slice(i + 1);
    if (right.length < 2) continue;
    const infinitive = translateToInfinitive(right);
    if (!infinitive) continue;
    const left = tokens.slice(0, i - 1);
    const pieces: Piece[] = [];
    const split = splitFronted(left);
    if (split.fronted.length) pieces.push(...renderTokens(split.fronted));
    pieces.push(...renderTokens(split.subject));
    const willEntry = pickVerbEntry(before);
    if (!willEntry) continue;
    pieces.push({ text: finiteEn(willEntry) });
    pieces.push(...infinitive);
    return pieces;
  }
  return null;
}

function translateClause(tokens: Token[], options: ClauseOptions): Piece[] {
  if (!tokens.length) return [];
  let lead: Token | null = null;
  let body = tokens;
  if (tokens.length > 1 && isSubStarter(tokens[0] as Token) && !(options.question && (tokens[0]?.lower === 'waar' || tokens[0]?.lower === 'wanneer'))) {
    const candidate = tokens[0] as Token;
    const after = tokens[1];
    const demonstrative =
      (candidate.lower === 'dat' || candidate.lower === 'die') && (collectVerb(tokens, 1) || tokenPos(after) === 'noun');
    if (!demonstrative) {
      lead = candidate;
      body = tokens.slice(1);
    }
  }
  const leadPieces: Piece[] = lead ? (lead.lower === 'als' ? [{ text: 'if' }] : renderTokens([lead])) : [];

  const wants = detectWantsDat(body);
  if (wants) return [...leadPieces, ...wants];

  if (body.length > 1 && body[0]?.lower === 'om' && hasPurposeInfinitive(body, 1)) {
    return [...leadPieces, ...translatePurpose(body.slice(1))];
  }

  const verbIndices: number[] = [];
  for (let i = 0; i < body.length; i += 1) if (collectVerb(body, i)) verbIndices.push(i);
  if (!verbIndices.length) return [...leadPieces, ...renderTokens(body)];
  // A token that is both a determiner ("zijn" = his) and a verb form is never
  // part of the predicate when it follows the finite verb.
  for (let k = verbIndices.length - 1; k >= 1; k -= 1) {
    const idx = verbIndices[k] ?? 0;
    if (entriesFor(body[idx] as Token).some((e) => e.pos === 'det')) verbIndices.splice(k, 1);
  }

  const finiteIndex = verbIndices[0] ?? 0;
  const picks = new Map<number, VerbPick>();
  for (const index of verbIndices) {
    picks.set(index, pickVerbWithParticle(body, index, index === finiteIndex ? 'finite' : 'tail'));
  }

  const used = new Set<number>(verbIndices);
  const particleIndices = new Set<number>();
  let particleEn: string | null = null;
  let particleBodyIndex = -1;
  for (const index of verbIndices) {
    const pick = picks.get(index);
    if (pick && pick.particleStart >= 0) {
      for (let k = 0; k < pick.particleLength; k += 1) particleIndices.add(pick.particleStart + k);
      if (pick.entry?.verb?.enSep) {
        particleEn = pick.entry.verb.enSep;
        particleBodyIndex = pick.particleStart;
      }
    }
  }

  const verbs: VerbItem[] = [];
  for (const index of verbIndices) {
    const entry = picks.get(index)?.entry;
    const token = body[index];
    if (entry && entry.verb && token) verbs.push({ token, entry });
  }
  if (!verbs.length) return [...leadPieces, ...renderTokens(body)];

  const available = (i: number): boolean => {
    const token = body[i];
    return Boolean(token) && !used.has(i) && !particleIndices.has(i) && token?.particle !== true;
  };

  const preIndices: number[] = [];
  for (let i = 0; i < finiteIndex; i += 1) if (available(i)) preIndices.push(i);
  const postIndices: number[] = [];
  for (let i = finiteIndex + 1; i < body.length; i += 1) if (available(i)) postIndices.push(i);
  const allIndices = [...preIndices, ...postIndices].sort((a, b) => a - b);

  const firstVerb = verbs[0]?.entry.verb ?? null;
  const lemma = firstVerb?.lemma ?? '';
  const beLike = lemma === 'zijn' || lemma === 'worden';
  const modalLike = MODAL_LEMMAS.has(lemma);
  const positonalTail = verbs.some((item) => POSITIONAL.has(item.entry.verb?.lemma ?? ''));
  const passive = verbs.some((item) => item.entry.verb?.lemma === 'worden') && verbs.some((item) => item.entry.verb?.form === 'part');

  let subjectIndices: number[] = [];
  let middleIndices: number[] = [];
  let frontedIndices: number[] = [];
  let existential = false;
  let noSubject = false;
  let inverted = false;

  const takeSubjectFrom = (startIndex: number, poolIndices: number[]): boolean => {
    if (!npStarter(body[startIndex])) return false;
    const end = npEnd(body, startIndex);
    subjectIndices = poolIndices.filter((i) => i >= startIndex && i < end);
    middleIndices = poolIndices.filter((i) => i >= end);
    return subjectIndices.length > 0;
  };

  if (lead) {
    const startIndex = allIndices[0] ?? 0;
    if (!takeSubjectFrom(startIndex, allIndices) && postIndices.length) takeSubjectFrom(postIndices[0] ?? 0, postIndices);
    middleIndices = allIndices.filter((i) => !subjectIndices.includes(i));
  } else if (!preIndices.length) {
    inverted = true;
    if (!takeSubjectFrom(postIndices[0] ?? 0, postIndices)) {
      noSubject = true;
      middleIndices = postIndices;
    }
  } else {
    const firstPre = body[preIndices[0] ?? 0];
    const looksAdverbial =
      isPrepToken(firstPre as Token) ||
      firstPre?.adverbLike === true ||
      pickWordEntry(firstPre as Token)?.pos === 'adv' ||
      firstPre?.kind === 'num' ||
      firstPre?.lower === 'er';
    if (looksAdverbial) {
      inverted = true;
      frontedIndices = preIndices.filter((i) => body[i]?.lower !== 'er');
      const startIndex = postIndices[0] ?? 0;
      if (!takeSubjectFrom(startIndex, postIndices)) {
        noSubject = true;
        middleIndices = postIndices;
      } else {
        const subjectTokens = subjectIndices.map((i) => body[i] as Token);
        if (beLike && !passive && !isDefiniteNp(subjectTokens)) existential = true;
      }
    } else {
      subjectIndices = preIndices;
      middleIndices = postIndices;
    }
  }

  if (noSubject) {
    if (beLike && !passive) existential = true;
    else if (modalLike && positonalTail) existential = true;
  }

  const middleTokens: Token[] = [];
  const vpAdverbs: string[] = [];
  let negated = false;
  for (const index of middleIndices) {
    const token = body[index];
    if (!token) continue;
    if (token.lower === 'te' || token.lower === 'er') continue;
    if (token.lower === 'niet') {
      negated = true;
      continue;
    }
    if (VP_ADVERBS.has(token.lower) && token.fixedEn === undefined) {
      const adverb = pickWordEntry(token)?.en;
      if (adverb) vpAdverbs.push(adverb);
      continue;
    }
    middleTokens.push(token);
  }

  const group = buildVerbGroup(verbs, existential, subjectIndices.some((i) => body[i]?.lower === 'politie'));
  let words = [...group.words];

  const progressive =
    !lead &&
    !options.question &&
    verbs.length === 1 &&
    !negated &&
    (firstVerb?.tense ?? 'pres') === 'pres' &&
    firstVerb?.form === 'fin' &&
    options.purposeFollows &&
    !MODAL_LEMMAS.has(lemma) &&
    firstVerb?.base !== 'be' &&
    firstVerb?.base !== 'have' &&
    firstVerb?.base !== 'go';

  if (progressive && verbs[0]) {
    words = [beFinite('pres', firstVerb?.num ?? 'sg', firstVerb?.person ?? 3), gerundEn(verbs[0].entry)];
  }

  if (negated) {
    if (words.length <= 1 && group.singleLexical && verbs[0]) {
      words = [doSupportWord(verbs[0].entry), 'not', baseEn(verbs[0].entry)];
    } else {
      words.splice(1, 0, 'not');
    }
  }

  if (options.question && words.length === 1 && group.singleLexical && verbs[0]) {
    words = [doSupportWord(verbs[0].entry), baseEn(verbs[0].entry)];
  }

  if (vpAdverbs.length) {
    const at = words[1] === 'not' ? 2 : 1;
    words.splice(at, 0, ...vpAdverbs);
  }

  const ctx: RenderCtx = { verbLemma: lemma, pluralSubject: firstVerb?.num === 'pl' };
  const subjectCtx: RenderCtx = {
    ...ctx,
    forceIt: subjectIndices.length === 1 && body[subjectIndices[0] ?? 0]?.lower === 'het',
  };
  const pieces: Piece[] = [...leadPieces];

  if (existential) pieces.push({ text: 'there' });
  else if (noSubject) pieces.push({ text: 'it' });

  const subjectPieces = renderTokens(subjectIndices.map((i) => body[i] as Token), subjectCtx);
  const frontedPieces = renderTokens(frontedIndices.map((i) => body[i] as Token), ctx);

  if (options.question) {
    pieces.push(...frontedPieces);
    const headWord = words[0] ?? '';
    const headFirst = headWord.split(' ')[0] ?? headWord;
    const headRest = headWord.split(' ').slice(1).join(' ');
    if (headFirst) pieces.push({ text: headFirst });
    pieces.push(...subjectPieces);
    if (headRest) pieces.push({ text: headRest });
    for (const word of words.slice(1)) pieces.push({ text: word });
  } else if (existential) {
    for (const word of words) pieces.push({ text: word });
    pieces.push(...subjectPieces);
  } else if (inverted) {
    pieces.push(...frontedPieces);
    pieces.push(...subjectPieces);
    for (const word of words) pieces.push({ text: word });
  } else {
    pieces.push(...subjectPieces);
    for (const word of words) pieces.push({ text: word });
  }

  const chunks = reorderChunks(chunkize(middleTokens));
  let particleInserted = false;
  let bestInsertChunk = -1;
  if (particleEn) {
    for (let c = 0; c < chunks.length; c += 1) {
      const chunk = chunks[c];
      if (!chunk || chunk.kind !== 'np') continue;
      if (chunk.tokens[0]?.adverbLike === true) continue;
      const lastIndex = Math.max(...chunk.tokens.map((t) => middleTokens.indexOf(t)));
      if (particleBodyIndex >= 0 && lastIndex >= 0 && body.indexOf(middleTokens[lastIndex] as Token) < particleBodyIndex) bestInsertChunk = c;
    }
    if (bestInsertChunk < 0) {
      pieces.push({ text: particleEn });
      particleInserted = true;
    }
  }

  chunks.forEach((chunk, c) => {
    if (chunk.kind === 'particle') return;
    const previousText = pieces[pieces.length - 1]?.text ?? null;
    if (chunk.kind === 'np' && needsArticle(chunk, previousText)) {
      const article = startsWithVowelSound(chunk.tokens[0] ?? null) ? 'an' : 'a';
      pieces.push({ text: article });
    }
    pieces.push(...renderTokens(chunk.tokens, ctx));
    if (!particleInserted && particleEn && c === bestInsertChunk) {
      pieces.push({ text: particleEn });
      particleInserted = true;
    }
  });
  if (particleEn && !particleInserted) pieces.push({ text: particleEn });

  return pieces;
}

/* -------------------------------------------------------------- sentence */

function translateSentence(sentence: string): string {
  const question = sentence.trim().endsWith('?');
  const protectedText = applyProtections(sentence);
  const raw = tokenize(protectedText);
  const named = collapseNames(raw);
  const phrased = collapsePhrases(named);
  const { clauses, separators } = splitClauses(phrased);
  const pieces: Piece[] = [];
  clauses.forEach((clause, index) => {
    if (index > 0) pieces.push(...renderTokens(separators[index - 1] ?? []));
    const nextClause = clauses[index + 1];
    const purposeFollows = Boolean(nextClause && nextClause[0]?.lower === 'om' && hasPurposeInfinitive(nextClause, 1));
    pieces.push(...translateClause(clause, { question, purposeFollows }));
  });
  const result = joinPieces(pieces);
  if (!result.trim()) return sentence.trim();
  return capitalizeFirst(result);
}

function translateParagraph(line: string): string {
  const leading = /^\s*/.exec(line)?.[0] ?? '';
  const trailing = /\s*$/.exec(line)?.[0] ?? '';
  const core = line.trim();
  if (!core) return line;
  const sentences = splitSentences(core);
  const translated = sentences
    .map((sentence) => translateSentence(sentence))
    .filter((part) => part.length > 0)
    .join(' ');
  return `${leading}${translated}${trailing}`;
}

/* ------------------------------------------------------------------- API */

export function translateNlToEn(text: string): string {
  if (typeof text !== 'string') return '';
  if (text.trim().length === 0) return text;
  const parts = text.split(/(\r?\n)/);
  const out = parts.map((part) => {
    if (part === '\n' || part === '\r\n') return part;
    if (part.trim().length === 0) return part;
    try {
      return translateParagraph(part);
    } catch {
      return part;
    }
  });
  const result = out.join('');
  return result.trim().length ? result : text;
}

export function translationCoverage(text: string): number {
  if (typeof text !== 'string' || text.trim().length === 0) return 1;
  let total = 0;
  let known = 0;
  for (const part of text.split(/(\r?\n)/)) {
    if (part === '\n' || part === '\r\n' || part.trim().length === 0) continue;
    for (const sentence of splitSentences(part.trim())) {
      const phrased = collapsePhrases(collapseNames(tokenize(applyProtections(sentence))));
      for (const token of phrased) {
        if (token.kind === 'punct') continue;
        total += 1;
        if (isKnownToken(token)) known += 1;
      }
    }
  }
  if (total === 0) return 1;
  return Math.round((known / total) * 1000) / 1000;
}

/*
 * Known limitations (deliberate and documented):
 *
 * 1. Reordering is constituent based, not a full dependency parse. A fronted
 *    object and a relative clause whose subject is the relative pronoun
 *    ("het plan dat de wijk versterkt") keep Dutch order: the pronoun is
 *    translated but not promoted to subject.
 * 2. Separable verbs work through the lexicon (bekendmaken, vrijmaken,
 *    opbrengen, uit elkaar gaan, tegen het licht houden, ...). A separable verb
 *    that is not in the word list stays split and is translated word by word.
 * 3. Negation supports "niet" (do-support and auxiliaries) and "geen"; double
 *    negation and elliptical "niet ... maar" are approximated.
 * 4. Aspect: a progressive is only generated for present-tense main clauses
 *    that are followed by a purpose clause ("om ... te"), because Dutch simple
 *    present maps to both English simple present and present progressive.
 * 5. Numbers are never converted except Dutch -> English separators for
 *    amounts and percentages; units, currencies and dates stay untouched.
 * 6. Unknown words are left untranslated (never guessed) and lower
 *    `translationCoverage`; names and known compounds count as covered.
 */
