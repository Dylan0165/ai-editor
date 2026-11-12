#!/usr/bin/env node
/**
 * Check script for the rule-based NL -> EN translator.
 *
 *   node scripts/translate-check.mjs
 *
 * Uses Node's native TypeScript type stripping (Node >= 22.18 / 24), so the
 * module is imported straight from ../src/lib/translate.ts — no build step.
 */

import { translateNlToEn, translationCoverage } from '../src/lib/translate.ts';

const ARTICLE_A = `Een gitaar van de overleden Britse zanger George Michael heeft bij een veiling 180.000 pond (215.000 euro) opgebracht, meldt de BBC. De gitaar werd gebruikt in de clip van de hit Faith uit 1987.
Er gingen meer dan dertig memorabilia van de zanger onder de hamer bij het Britse veilinghuis Sworders. De persoonlijke spullen, waaronder gesigneerde foto's en albums, brachten in totaal 238.000 pond (285.000 euro) op.
George Michael brak begin jaren 80 door met Wham!, een populair popduo dat hij vormde met Andrew Ridgeley. In 1986 ging het duo uit elkaar en een jaar later scoorde Michael een enorme hit met het nummer Faith op zijn gelijknamige eerste soloalbum.
George Michael overleed in 2016 op 53-jarige leeftijd aan een combinatie van hart- en leverproblemen.`;

const ARTICLE_B = `De gemeente Eindhoven maakt 2,4 miljoen euro vrij om wijkcentra in de stad te versterken. Het geld gaat naar zeven centra in buurten waar de voorzieningen onder druk staan.
Wethouder Maartje van der Laan (Participatie) maakte het besluit woensdag bekend tijdens een bijeenkomst in het wijkcentrum aan de Boschdijk. Volgens haar is het bedrag een eerste stap en moet er in het voorjaar een structureel plan liggen.
De centra krijgen het geld niet als losse subsidie, maar via een meerjarige afspraak. Buurtorganisaties moeten wel zelf met een plan komen. In de wijken Doornakkers en Woensel-Noord is behoefte aan extra ruimte voor jongerenwerk en taalcursussen.
De oppositie reageert verdeeld. Het CDA noemt het besluit "noodzakelijk maar laat", terwijl de VVD wil dat de gemeente eerst de bestaande exploitatie tegen het licht houdt.`;

// Proper names that are intentionally preserved verbatim.
const NAMES = [
  'George Michael',
  'Maartje van der Laan',
  'Andrew Ridgeley',
  'Woensel-Noord',
  'Doornakkers',
  'Boschdijk',
  'Sworders',
  'Wham',
  'Eindhoven',
  'Participatie',
  'CDA',
  'VVD',
  'BBC',
  'Faith',
];

// Dutch function words that must not survive translation.
const DUTCH_STOPWORDS = new Set([
  'de', 'het', 'van', 'een', 'en', 'dat', 'die', 'zijn', 'wordt', 'worden', 'waren', 'niet', 'geen', 'voor',
  'met', 'naar', 'om', 'te', 'er', 'maar', 'ook', 'wel', 'nog', 'bij', 'uit', 'aan', 'op', 'deze', 'dit',
  'hun', 'ons', 'onze', 'heeft', 'hebben', 'kan', 'moet', 'zal', 'wil', 'werd', 'werden', 'hij', 'zij', 'wij',
  'ik', 'zich', 'als', 'dan', 'via', 'per', 'tot', 'sinds', 'tijdens', 'volgens', 'onder', 'over', 'door',
  'zonder', 'tegen', 'tussen', 'naast', 'achter', 'boven', 'binnen', 'buiten', 'rond', 'na', 'wil', 'al',
]);

function words(text) {
  return text.toLowerCase().match(/[\p{L}'’]+/gu) ?? [];
}

function numbersIn(text) {
  const found = text.match(/\d[\d.,]*/g) ?? [];
  return found.map((n) => n.replace(/[.,]/g, '')).filter((n) => n.length > 0);
}

function stripNames(text) {
  let out = text;
  for (const name of NAMES) out = out.split(name).join(' ');
  return out;
}

let failures = 0;

function check(condition, label, detail) {
  if (condition) {
    console.log(`  ok   ${label}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${label}${detail ? ` -> ${detail}` : ''}`);
  }
}

function runCase(name, source, expectations) {
  const translation = translateNlToEn(source);
  const coverage = translationCoverage(source);
  const sourceParagraphs = source.split('\n').filter((line) => line.trim().length > 0).length;
  const translatedParagraphs = translation.split('\n').filter((line) => line.trim().length > 0).length;

  console.log(`\n${'='.repeat(78)}\n${name}\n${'='.repeat(78)}`);
  console.log(translation);
  console.log(`\ncoverage: ${(coverage * 100).toFixed(1)}%  (${coverage.toFixed(3)})`);

  console.log('\nassertions:');
  check(typeof translation === 'string' && translation.trim().length > 0, 'translation is a non-empty string');
  check(!/undefined|null|\[object Object\]/.test(translation), 'no undefined/null leaks');
  check(translatedParagraphs === sourceParagraphs, 'line breaks (paragraphs) preserved', `${translatedParagraphs} != ${sourceParagraphs}`);
  check(coverage >= 0 && coverage <= 1, 'coverage within 0..1', String(coverage));
  check(coverage >= 0.9, 'coverage >= 90%', `${(coverage * 100).toFixed(1)}%`);

  const sourceNumbers = new Set(numbersIn(source));
  const translatedNumbers = [...numbersIn(translation)];
  const missing = [...sourceNumbers].filter((n) => !translatedNumbers.some((m) => m === n || m.endsWith(n) || m.startsWith(n)));
  check(missing.length === 0, 'all numbers preserved', `missing: ${missing.join(', ')}`);

  const cleaned = stripNames(translation);
  const leftover = words(cleaned).filter((w) => DUTCH_STOPWORDS.has(w));
  const uniqueLeftover = [...new Set(leftover)];
  check(uniqueLeftover.length === 0, 'no Dutch stopwords left', uniqueLeftover.join(', '));

  for (const fragment of expectations) {
    check(translation.toLowerCase().includes(fragment.toLowerCase()), `contains "${fragment}"`);
  }

  check(translation !== source, 'text actually changed');
  return translation;
}

const outputA = runCase('ARTICLE A - George Michael auction', ARTICLE_A, [
  '180,000 pounds',
  '215,000 euros',
  '238,000 pounds',
  '285,000 euros',
  'the BBC reports',
  '1987',
  'Andrew Ridgeley',
  '2016',
]);

const outputB = runCase('ARTICLE B - Eindhoven community centres', ARTICLE_B, [
  '2.4 million euros',
  'community centres',
  'under pressure',
  'multi-year agreement',
  'youth work',
  'language courses',
  'the CDA',
  'the VVD',
]);

// Small unit checks for the core rules.
console.log(`\n${'='.repeat(78)}\nUNIT CHECKS\n${'='.repeat(78)}`);
const unitCases = [
  ['De gemeente maakt geld vrij.', /makes|is making/],
  ['De raad besloot dat de wijk een plan krijgt.', /^The council decided that the neighbourhood/],
  ['Gaat de gemeente het geld geven?', /\?$/],
  ['Hij werkt niet.', /does not work/],
  ['Zij heeft het boek gelezen.', /has read/],
  ['De gitaar werd gebruikt.', /was used/],
  ['Er gingen veel mensen naar de markt.', /^Many people went/],
];
for (const [input, pattern] of unitCases) {
  const out = translateNlToEn(input);
  check(pattern.test(out), `unit: "${input}" -> "${out}"`);
}

console.log(`\n${'='.repeat(78)}`);
if (failures > 0) {
  console.log(`FAILED: ${failures} assertion(s)`);
  process.exitCode = 1;
} else {
  console.log('All assertions passed.');
}
