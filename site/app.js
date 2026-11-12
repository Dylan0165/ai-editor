'use strict';

/*
 * Studio040 testsite
 * One static page with hash routes, local fonts and two data sources:
 *   GET /api/articles  (live server, polled every 4 seconds)
 *   mock.json          (only when the API cannot be reached, or with ?mock=1)
 *
 * The API payload is treated as untrusted: every value is normalised and all
 * text is inserted with textContent / createTextNode, never as raw HTML.
 */
(() => {
  // ---------------------------------------------------------------- constants

  const POLL_MS = 4000;
  const SCENE_MS = 3200;
  const COUNT_UP_MS = 900;
  const TIME_ZONE = 'Europe/Amsterdam';
  const MAX_SCENES = 8;
  const MAX_BULLETS = 12;
  const DEFAULT_ACCENT = '#c0271a';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Trusted, static icon markup. No data from the API is ever put in here.
  const ICON_PATHS = {
    'arrow-right': '<path d="M3 8h9.5M9 4.5 12.5 8 9 11.5"/>',
    'arrow-left': '<path d="M13 8H3.5M7 4.5 3.5 8 7 11.5"/>',
    'arrow-down': '<path d="M8 3v9.5M4.5 9 8 12.5 11.5 9"/>',
    play: '<path d="M5.7 3.4 12.6 8l-6.9 4.6z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M5.7 3.5v9M10.3 3.5v9" stroke-width="2"/>',
    volume:
      '<path d="M2.8 6.4h2.1L7.6 4v8L4.9 9.6H2.8zM10.4 6.1a2.8 2.8 0 0 1 0 3.8M12.1 4.3a5.3 5.3 0 0 1 0 7.4"/>',
    'volume-off':
      '<path d="M2.8 6.4h2.1L7.6 4v8L4.9 9.6H2.8zM10.4 6.2l3.6 3.6M14 6.2l-3.6 3.6"/>',
    spark:
      '<path d="M7.4 2.2 8.7 6l3.8 1.3-3.8 1.3-1.3 3.8-1.3-3.8L2.3 7.3 6.1 6zM12.6 10.6l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z"/>',
    film:
      '<rect x="2.4" y="3.8" width="11.2" height="8.4" rx="1.6"/><path d="M5.3 3.8v8.4M10.7 3.8v8.4M2.4 8h11.2"/>',
    clock: '<circle cx="8" cy="8" r="5.4"/><path d="M8 4.9V8l2.1 1.3"/>',
    close: '<path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"/>',
    refresh: '<path d="M12.8 8a4.8 4.8 0 1 1-1.4-3.4M12.9 2.9V5h-2.1"/>',
    search: '<circle cx="7.1" cy="7.1" r="3.7"/><path d="M9.8 9.8 13 13"/>',
    alert: '<path d="M8 2.8 14 13H2zM8 6.3v3.2M8 11.5v.1"/>',
    'chevron-down': '<path d="M4 6.4 8 10l4-3.6"/>',
    headphones:
      '<path d="M2.8 9V8a5.2 5.2 0 0 1 10.4 0v1M2.8 9h1.9v3.9H3.6A1.9 1.9 0 0 1 2.8 11zM13.2 9h-1.9v3.9h1.1a1.9 1.9 0 0 0 .8-1.9z"/>',
    check: '<path d="M3.4 8.1 6.5 11.2 12.7 5"/>',
  };

  const fmtLongNl = new Intl.DateTimeFormat('nl-NL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: TIME_ZONE,
  });
  const fmtLongEn = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: TIME_ZONE,
  });
  const fmtDayMonthNl = new Intl.DateTimeFormat('nl-NL', {
    day: 'numeric',
    month: 'short',
    timeZone: TIME_ZONE,
  });
  const fmtClock = new Intl.DateTimeFormat('nl-NL', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: TIME_ZONE,
  });
  const numberNl = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 });

  const sectionRules = [
    ['Sport', /(voetbal|wedstrijd|trainer|speler|competitie|doelpunt|\bfc\b|\bpsv\b|jong psv)/i],
    [
      'Cultuur',
      /(veiling|film|muziek|gitaar|concert|kunst|zanger|tentoonstelling|museum|jazz|theater|festival|roman|podium|galerie|plaat)/i,
    ],
    [
      'Economie',
      /(omzet|horeca|ondernemer|economie|winkel|prijs|procent|investering|uitgeverij|marge|banen|markt)/i,
    ],
    [
      'Politiek',
      /(gemeente|wethouder|raad|coalitie|oppositie|politiek|college|burgemeester|subsidie)/i,
    ],
  ];

  const englishSections = {
    Politiek: 'Politics',
    Cultuur: 'Culture',
    Economie: 'Economy',
    Sport: 'Sport',
    Nieuws: 'News',
  };

  const state = {
    articles: [],
    mode: 'api',
    apiState: 'loading',
    mockReason: null,
    forceMock: false,
    loading: true,
    refreshing: false,
    lastSync: null,
    signature: '',
    knownIds: new Set(),
    route: { name: 'home' },
    lang: 'nl',
    reelIndex: 0,
    reelFocus: null,
    renderToken: 0,
    lastArticleFingerprint: '',
  };

  let pollTimer = 0;
  let activeReelEngine = null;
  let resizeFrame = 0;

  const reduceMotion = () =>
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------------- DOM helpers

  function h(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs && typeof attrs === 'object') {
      for (const key of Object.keys(attrs)) {
        const value = attrs[key];
        if (value === undefined || value === null || value === false) continue;
        if (key === 'class') {
          node.className = String(value);
        } else if (key === 'text') {
          node.textContent = String(value);
        } else if (key === 'dataset' && value && typeof value === 'object') {
          for (const [dataKey, dataValue] of Object.entries(value)) {
            node.dataset[dataKey] = String(dataValue);
          }
        } else if (key === 'style' && value && typeof value === 'object') {
          for (const [styleKey, styleValue] of Object.entries(value)) {
            node.style.setProperty(styleKey, String(styleValue));
          }
        } else if (key.startsWith('on') && typeof value === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), value);
        } else if (value === true) {
          node.setAttribute(key, '');
        } else {
          node.setAttribute(key, String(value));
        }
      }
    }
    append(node, children);
    return node;
  }

  function append(parent, children) {
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
  }

  function icon(name) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.5');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', 'icon');
    // Static trusted markup only (ICON_PATHS above).
    svg.innerHTML = ICON_PATHS[name] || '';
    return svg;
  }

  function textNode(value) {
    return document.createTextNode(String(value));
  }

  // ------------------------------------------------------------ normalisation

  function str(value) {
    return typeof value === 'string' ? value : '';
  }

  function finiteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  }

  function stringList(value) {
    if (!Array.isArray(value)) return [];
    return value
      .filter((item) => typeof item === 'string' && item.trim())
      .map((item) => item.trim())
      .slice(0, MAX_BULLETS);
  }

  function normalizeChecks(value) {
    if (!Array.isArray(value)) return [];
    return value
      .filter((item) => item && typeof item === 'object')
      .map((item) => {
        const status = ['ok', 'warn', 'fail'].includes(item.status) ? item.status : 'warn';
        return {
          id: str(item.id),
          label: str(item.label) || 'Controle',
          status,
          detail: str(item.detail),
        };
      })
      .slice(0, 12);
  }

  function normalizeRadio(value) {
    if (!Array.isArray(value)) return [];
    return value
      .filter((line) => line && typeof line === 'object' && str(line.text).trim())
      .map((line) => ({
        at: finiteNumber(line.at),
        text: str(line.text),
        words: finiteNumber(line.words),
      }))
      .slice(0, 20);
  }

  function normalizeAudio(value) {
    if (!value || typeof value !== 'object') return null;
    const mime = str(value.mime).trim().toLowerCase();
    if (!/^audio\/[a-z0-9.+-]+$/.test(mime)) return null;
    const base64 = str(value.base64).replace(/\s+/g, '');
    if (base64.length < 32 || base64.length > 12_000_000) return null;
    if (!/^[A-Za-z0-9+/=]+$/.test(base64)) return null;
    return { mime, base64 };
  }

  function safeAccent(value) {
    const accent = str(value).trim();
    return /^#[0-9a-f]{6}$/i.test(accent) ? accent : DEFAULT_ACCENT;
  }

  function normalizeReel(value) {
    if (!value || typeof value !== 'object') return null;
    const scenes = Array.isArray(value.scenes)
      ? value.scenes
          .filter((scene) => scene && typeof scene === 'object')
          .map((scene, index) => ({
            kind: ['intro', 'stat', 'quote', 'outro'].includes(scene.kind)
              ? scene.kind
              : 'intro',
            kicker: str(scene.kicker),
            title: str(scene.title),
            caption: str(scene.caption),
          }))
          .filter((scene) => scene.title.trim() || scene.caption.trim())
          .slice(0, MAX_SCENES)
      : [];
    if (!scenes.length) return null;
    return { accent: safeAccent(value.accent), scenes };
  }

  function normalizeArticle(raw) {
    if (!raw || typeof raw !== 'object' || !str(raw.id).trim()) return null;
    const rawArticle = raw.article && typeof raw.article === 'object' ? raw.article : {};
    const rawOutputs = raw.outputs && typeof raw.outputs === 'object' ? raw.outputs : {};
    const rawEn = rawOutputs.en && typeof rawOutputs.en === 'object' ? rawOutputs.en : {};
    const createdAt = str(raw.createdAt);
    const createdDate = dateOf(createdAt);
    const reel = normalizeReel(raw.reel);
    const rawStatus = str(raw.reelStatus) || str(raw.reel && raw.reel.status);
    const reelStatus = ['ready', 'pending', 'failed'].includes(rawStatus)
      ? rawStatus
      : reel
        ? 'ready'
        : 'pending';
    const sourceUrl = str(rawArticle.url);
    return {
      id: str(raw.id).trim(),
      createdAt,
      timeMs: createdDate ? createdDate.getTime() : 0,
      article: {
        title: str(rawArticle.title) || str(rawOutputs.title),
        body: str(rawArticle.body),
        source: str(rawArticle.source),
        sourceName: str(rawArticle.sourceName) || 'Onbekende bron',
        publishedAt: str(rawArticle.publishedAt) || null,
        url: /^https?:\/\//i.test(sourceUrl) ? sourceUrl : null,
      },
      outputs: {
        title: str(rawOutputs.title),
        push: str(rawOutputs.push),
        bullets: stringList(rawOutputs.bullets),
        diep: str(rawOutputs.diep),
        radio: normalizeRadio(rawOutputs.radio),
        radioWords: finiteNumber(rawOutputs.radioWords),
        radioSentences: finiteNumber(rawOutputs.radioSentences),
        en: {
          title: str(rawEn.title),
          lead: str(rawEn.lead),
          bullets: stringList(rawEn.bullets),
          body: str(rawEn.body),
        },
      },
      checks: normalizeChecks(raw.checks),
      meta: {
        provider: str(raw.meta && raw.meta.provider),
        model: str(raw.meta && raw.meta.model),
        ms: finiteNumber(raw.meta && raw.meta.ms),
        at: str(raw.meta && raw.meta.at) || createdAt,
      },
      audio: normalizeAudio(raw.audio),
      reel,
      reelStatus,
    };
  }

  function normalizeList(payload) {
    if (!Array.isArray(payload)) return null;
    const seen = new Set();
    const articles = [];
    for (const raw of payload) {
      const article = normalizeArticle(raw);
      if (!article || seen.has(article.id)) continue;
      seen.add(article.id);
      articles.push(article);
    }
    articles.sort((a, b) => b.timeMs - a.timeMs);
    return articles;
  }

  // -------------------------------------------------------------- date helpers

  function dateOf(value) {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function clockOf(article) {
    const created = dateOf(article.createdAt);
    if (created) return fmtClock.format(created);
    const publishedAt = article.article.publishedAt;
    if (typeof publishedAt === 'string' && /^\d{1,2}[:.]\d{2}$/.test(publishedAt.trim())) {
      return publishedAt.trim().replace('.', ':').padStart(5, '0');
    }
    return '—';
  }

  function longDateOf(article, english = false) {
    const date = dateOf(article.createdAt);
    if (!date) return '';
    return (english ? fmtLongEn : fmtLongNl).format(date);
  }

  function dayMonthOf(article) {
    const date = dateOf(article.createdAt);
    return date ? fmtDayMonthNl.format(date) : '';
  }

  function syncClock() {
    return state.lastSync ? fmtClock.format(state.lastSync) : '—';
  }

  function generatedClock(article) {
    const date = dateOf(article.meta.at) || dateOf(article.createdAt);
    return date ? fmtClock.format(date) : '—';
  }

  function formatDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const total = Math.floor(seconds);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  // --------------------------------------------------------- content helpers

  function articleTitle(article) {
    return (
      article.outputs.title ||
      article.article.title ||
      article.outputs.en.title ||
      'Zonder titel'
    );
  }

  function articlePush(article) {
    if (article.outputs.push.trim()) return article.outputs.push.trim();
    const first = paragraphsOf(article.outputs.diep)[0];
    if (first) return first;
    return paragraphsOf(article.article.body)[0] || '';
  }

  function firstParagraph(value) {
    return paragraphsOf(value)[0] || '';
  }

  function paragraphsOf(value) {
    const text = str(value).replace(/\r\n/g, '\n').trim();
    if (!text) return [];
    return text
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.replace(/\s*\n\s*/g, ' ').trim())
      .filter(Boolean);
  }

  function wordCount(value) {
    return str(value).split(/\s+/).filter(Boolean).length;
  }

  function guessSection(article) {
    const haystack = [
      article.article.title,
      article.article.body,
      article.outputs.title,
      article.outputs.push,
    ].join(' ');
    for (const [section, pattern] of sectionRules) {
      if (pattern.test(haystack)) return section;
    }
    return 'Nieuws';
  }

  function sectionLabel(article, english = false) {
    const section = guessSection(article);
    return english ? englishSections[section] || section : section;
  }

  function isEnglishAvailable(outputs) {
    return Boolean(
      outputs.en.title.trim() &&
        (outputs.en.lead.trim() || outputs.en.body.trim() || outputs.en.bullets.length),
    );
  }

  function isReelReady(article) {
    return (
      article.reelStatus === 'ready' &&
      article.reel &&
      Array.isArray(article.reel.scenes) &&
      article.reel.scenes.length > 0
    );
  }

  function readyReels() {
    return state.articles.filter(isReelReady);
  }

  function readingMinutes(article, title, lead, body, bullets) {
    const words = wordCount([title, lead, ...body, ...bullets].join(' '));
    return Math.max(1, Math.ceil((words || 120) / 180));
  }

  function articleHref(id) {
    return `#/artikel/${encodeURIComponent(id)}`;
  }

  function sourceStatus() {
    if (state.mode === 'mock') {
      return state.mockReason === 'forced'
        ? { label: 'Demo · mockdata', pill: 'Demo', className: 'is-mock' }
        : { label: 'Offline · mockdata', pill: 'Offline', className: 'is-offline' };
    }
    if (state.apiState === 'missing') {
      return { label: 'API niet gevonden', pill: 'Offline', className: 'is-offline' };
    }
    if (state.apiState === 'error') {
      return { label: 'API-fout', pill: 'Offline', className: 'is-offline' };
    }
    if (state.apiState === 'empty') {
      return { label: 'Live · nog leeg', pill: 'Live', className: '' };
    }
    return { label: 'Live · AI Editor', pill: 'Live', className: '' };
  }

  function sourceFileLabel() {
    if (state.mode === 'mock') {
      return state.mockReason === 'forced' ? 'mock.json (geforceerd)' : 'mock.json (fallback)';
    }
    if (state.apiState === 'missing') return 'Server · geen API';
    if (state.apiState === 'error') return 'Server · fout';
    return 'Live server';
  }

  function emptyCopy() {
    if (state.mode === 'mock') {
      return 'Het voorbeeldbestand bevat geen artikelen. Controleer mock.json of publiceer een artikel in de AI Editor.';
    }
    if (state.apiState === 'missing') {
      return 'De server kent de route /api/articles niet. Start de AI Editor om te publiceren; deze site blijft het elke vier seconden proberen.';
    }
    if (state.apiState === 'error') {
      return 'De API gaf geen bruikbaar antwoord. Controleer of de AI Editor draait en probeer het opnieuw.';
    }
    return 'De redactie heeft nog niets gepubliceerd. Publiceer een artikel uit de AI Editor en het verschijnt hier direct.';
  }

  // ------------------------------------------------------------ rich text

  const STOP_NAME_WORDS = new Set([
    'De',
    'Het',
    'Een',
    'Dit',
    'Dat',
    'Die',
    'Deze',
    'Er',
    'Maar',
    'En',
    'Ook',
    'Volgens',
    'In',
    'Op',
    'Voor',
    'Met',
    'Na',
    'Bij',
    'Uit',
    'Als',
    'Dan',
    'Daar',
    'Hier',
    'Hij',
    'Zij',
    'Wij',
    'Ik',
    'The',
    'A',
    'An',
    'This',
    'That',
    'These',
    'Those',
    'On',
    'For',
    'With',
    'But',
    'And',
    'According',
    'It',
    'They',
    'We',
    'He',
    'She',
    'Its',
    'Their',
    'There',
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
    'Januari',
    'Februari',
    'Maart',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Augustus',
    'September',
    'Oktober',
    'November',
    'December',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
    'Maandag',
    'Dinsdag',
    'Woensdag',
    'Donderdag',
    'Vrijdag',
    'Zaterdag',
    'Zondag',
  ]);

  const NAME_RE =
    /(?<![\p{L}'’.-])[A-ZÀ-ÖØ-Þ][\p{L}'’.-]*(?:\s+(?:(?:van|von|der|den|de|la|le|du|di|da|dos|ten|ter|'t)\s+)*[A-ZÀ-ÖØ-Þ][\p{L}'’.-]*)*/gu;
  const AMOUNT_RE =
    /(?:[€£$]\s?)?\d[\d.,]*(?:\s?(?:miljarden|miljard|miljoenen|miljoen|duizenden|duizend|procent|percent|million|billion|thousand|euros|euro|pounds|pound|ponden|pond|dollars|dollar|centen|cent|%))+/giu;

  function isSentenceStart(text, index) {
    let cursor = index - 1;
    while (cursor >= 0 && /[\s"'“”‘’(\[]/.test(text[cursor])) cursor -= 1;
    return cursor < 0 || /[.!?:\n]/.test(text[cursor]);
  }

  function nameRanges(text) {
    const ranges = [];
    for (const match of text.matchAll(NAME_RE)) {
      let raw = match[0];
      let start = match.index;
      let end = start + raw.length;
      const words = raw.split(/\s+/);
      if (words.length > 1 && STOP_NAME_WORDS.has(words[0])) {
        const nextWordIndex = raw.indexOf(words[1]);
        if (nextWordIndex > 0) {
          start += nextWordIndex;
          raw = text.slice(start, end);
        }
      }
      raw = raw.replace(/[.,;:]+$/, '');
      end = start + raw.length;
      if (!raw) continue;
      const parts = raw.split(/\s+/);
      if (parts.length === 1) {
        if (STOP_NAME_WORDS.has(raw)) continue;
        if (isSentenceStart(text, start) && !/^[A-Z0-9]{2,6}$/.test(raw)) continue;
        if (raw.length < 2) continue;
      } else if (parts.every((part) => STOP_NAME_WORDS.has(part))) {
        continue;
      }
      ranges.push({ start, end });
    }
    return ranges;
  }

  function appendRich(parent, source) {
    const text = str(source);
    if (!text) return;
    const ranges = [];
    for (const match of text.matchAll(AMOUNT_RE)) {
      if (match[0]) ranges.push({ start: match.index, end: match.index + match[0].length });
    }
    ranges.push(...nameRanges(text));
    ranges.sort((a, b) => a.start - b.start || a.end - b.end);
    const clean = [];
    for (const range of ranges) {
      if (range.end <= range.start) continue;
      const previous = clean[clean.length - 1];
      if (previous && range.start < previous.end) continue;
      clean.push(range);
    }
    let cursor = 0;
    for (const range of clean) {
      if (range.start > cursor) parent.append(textNode(text.slice(cursor, range.start)));
      parent.append(h('strong', { text: text.slice(range.start, range.end) }));
      cursor = range.end;
    }
    if (cursor < text.length) parent.append(textNode(text.slice(cursor)));
  }

  // ------------------------------------------------------------- data loading

  function fingerprint(article) {
    return [
      article.id,
      article.createdAt,
      article.article.title,
      article.outputs.title,
      article.outputs.push,
      article.outputs.diep.length,
      article.outputs.bullets.join('|'),
      article.outputs.en.title,
      article.outputs.en.body.length,
      article.reelStatus,
      article.reel ? article.reel.scenes.length : 0,
      article.audio ? article.audio.base64.length : 0,
      article.meta.at,
      article.checks.map((check) => check.status).join(''),
    ].join('\u0001');
  }

  function listSignature(articles) {
    return articles.map(fingerprint).join('\u0002');
  }

  function rememberArticles(articles) {
    state.knownIds = new Set(articles.map((article) => article.id));
  }

  async function loadInitial() {
    state.loading = true;
    if (state.forceMock) {
      await loadMock('forced');
      return;
    }

    let response;
    try {
      response = await fetch('/api/articles', {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
    } catch {
      // Only a network failure falls back to the demo file. A 404 or an empty
      // array is a valid answer from a running server and must stay empty.
      await loadMock('fallback');
      return;
    }

    if (!response.ok) {
      state.mode = 'api';
      state.apiState = response.status === 404 ? 'missing' : 'error';
      state.mockReason = null;
      state.articles = [];
      state.lastSync = new Date();
      return;
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      state.mode = 'api';
      state.apiState = 'error';
      state.mockReason = null;
      state.articles = [];
      state.lastSync = new Date();
      return;
    }

    const articles = normalizeList(payload);
    if (!articles) {
      state.mode = 'api';
      state.apiState = 'error';
      state.mockReason = null;
      state.articles = [];
      state.lastSync = new Date();
      return;
    }

    state.mode = 'api';
    state.apiState = articles.length ? 'ok' : 'empty';
    state.mockReason = null;
    state.articles = articles;
    state.lastSync = new Date();
  }

  async function loadMock(reason) {
    let payload;
    try {
      const response = await fetch('mock.json', {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`mock.json: ${response.status}`);
      payload = await response.json();
    } catch {
      state.mode = 'mock';
      state.mockReason = reason;
      state.apiState = 'error';
      state.articles = [];
      state.lastSync = new Date();
      return;
    }

    const articles = normalizeList(payload);
    state.mode = 'mock';
    state.mockReason = reason;
    state.apiState = articles && articles.length ? 'ok' : 'error';
    state.articles = articles || [];
    state.lastSync = new Date();
  }

  function schedulePoll() {
    clearTimeout(pollTimer);
    if (state.forceMock) return;
    pollTimer = window.setTimeout(pollOnce, POLL_MS);
  }

  function startPolling() {
    clearTimeout(pollTimer);
    pollTimer = 0;
    if (state.forceMock) return;
    schedulePoll();
  }

  async function pollOnce() {
    pollTimer = 0;
    if (state.forceMock || document.hidden) return;

    let response;
    try {
      response = await fetch('/api/articles', {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
    } catch {
      if (state.mode === 'api') state.apiState = 'error';
      schedulePoll();
      return;
    }

    if (!response.ok) {
      if (state.mode === 'api') state.apiState = 'error';
      schedulePoll();
      return;
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      if (state.mode === 'api') state.apiState = 'error';
      schedulePoll();
      return;
    }

    const articles = normalizeList(payload);
    if (!articles) {
      if (state.mode === 'api') state.apiState = 'error';
      schedulePoll();
      return;
    }

    const previousMode = state.mode;
    const previousSignature = state.signature;
    const newArticles =
      previousMode === 'api'
        ? articles.filter((article) => !state.knownIds.has(article.id))
        : [];

    state.mode = 'api';
    state.apiState = articles.length ? 'ok' : 'empty';
    state.mockReason = null;
    state.articles = articles;
    state.lastSync = new Date();
    state.signature = listSignature(articles);
    for (const article of articles) state.knownIds.add(article.id);

    if (previousMode === 'mock') {
      showToast(
        articles.length
          ? 'Verbinding met de AI Editor hersteld.'
          : 'Verbonden met de AI Editor. Nog geen artikelen.',
        { badge: 'Live', timeout: 3800 },
      );
    } else if (newArticles.length) {
      const newest = newArticles[0];
      const message =
        newArticles.length === 1
          ? newest.outputs.title || newest.article.title
          : `${newArticles.length} nieuwe artikelen · ${newest.outputs.title || newest.article.title}`;
      showToast(message, {
        badge: 'Nieuw',
        href: articleHref(newest.id),
        timeout: 6500,
      });
    }

    if (previousMode === 'mock' || state.signature !== previousSignature) {
      rerenderAfterPoll();
    }

    schedulePoll();
  }

  function rerenderAfterPoll() {
    if (state.route.name === 'article') {
      const current = state.articles.find((article) => article.id === state.route.id);
      if (!current) {
        render({ preserveScroll: true });
        return;
      }
      if (fingerprint(current) !== state.lastArticleFingerprint) {
        render({ preserveScroll: true });
      }
      return;
    }
    render({ preserveScroll: true });
  }

  async function manualRefresh() {
    if (state.refreshing) return;
    state.refreshing = true;
    await loadInitial();
    state.loading = false;
    state.signature = listSignature(state.articles);
    rememberArticles(state.articles);
    render({ preserveScroll: true });
    showToast('Bijgewerkt.', { badge: 'Ok', timeout: 2400 });
    state.refreshing = false;
    schedulePoll();
  }

  // ---------------------------------------------------------------- router

  function parseRoute() {
    const raw = window.location.hash.replace(/^#/, '') || '/';
    if (raw === 'main') return { name: 'home' };
    const path = raw.split('?')[0];
    const parts = path.split('/').filter(Boolean);
    if (!parts.length) return { name: 'home' };
    if (parts[0] === 'reels') return { name: 'reels' };
    if (parts[0] === 'artikel') {
      let id = '';
      if (parts[1]) {
        try {
          id = decodeURIComponent(parts[1]);
        } catch {
          id = parts[1];
        }
      }
      return { name: 'article', id };
    }
    return { name: 'notfound', path };
  }

  function handleHashChange() {
    const previous = state.route;
    const next = parseRoute();
    state.route = next;
    if (!(next.name === 'article' && previous.name === 'article' && next.id === previous.id)) {
      state.lang = 'nl';
    }
    if (next.name === 'reels' && previous.name !== 'reels') {
      state.reelIndex = 0;
    }
    if (next.name !== 'reels') state.reelFocus = null;
    render({ resetScroll: true });
  }

  function updateNav() {
    const active = state.route.name === 'reels' ? 'reels' : 'home';
    document.querySelectorAll('[data-nav]').forEach((link) => {
      const isActive = link.dataset.nav === active;
      link.classList.toggle('is-active', isActive);
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function updateDocumentTitle() {
    if (state.route.name === 'reels') {
      document.title = 'Reels · Studio040 testsite';
      return;
    }
    if (state.route.name === 'article') {
      const article = state.articles.find((item) => item.id === state.route.id);
      document.title = article
        ? `${articleTitle(article)} · Studio040 testsite`
        : 'Artikel niet gevonden · Studio040 testsite';
      return;
    }
    if (state.route.name === 'notfound') {
      document.title = 'Pagina niet gevonden · Studio040 testsite';
      return;
    }
    document.title = 'Studio040 · testsite';
  }

  // ----------------------------------------------------------------- render

  function render(options = {}) {
    const token = ++state.renderToken;
    if (activeReelEngine) {
      activeReelEngine.destroy();
      activeReelEngine = null;
    }

    const route = state.route;
    const scrollY = window.scrollY;
    document.body.classList.toggle('is-reels', route.name === 'reels');
    document.body.dataset.route = route.name;
    updateNav();
    updateDocumentTitle();

    const main = document.getElementById('main');
    if (!main) return;
    main.replaceChildren();
    main.setAttribute('aria-busy', 'false');

    if (state.loading) {
      main.append(
        h(
          'div',
          { class: 'boot', role: 'status' },
          h('span', { class: 'boot-dot', 'aria-hidden': 'true' }),
          'Nieuws ophalen…',
        ),
      );
      return;
    }

    if (route.name === 'home') {
      renderHome(main);
    } else if (route.name === 'article') {
      renderArticle(main, route.id);
    } else if (route.name === 'reels') {
      renderReels(main, token);
    } else {
      renderNotFound(main);
    }

    if (route.name === 'reels') {
      fitReels();
      if (activeReelEngine) activeReelEngine.realign();
    } else if (options.preserveScroll) {
      window.requestAnimationFrame(() => window.scrollTo(0, scrollY));
    } else {
      window.scrollTo(0, 0);
    }

    if (options.focusSelector) {
      window.requestAnimationFrame(() => {
        const target = document.querySelector(options.focusSelector);
        if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
      });
    }
  }

  // ------------------------------------------------------------------- home

  function renderHome(main) {
    const articles = state.articles;
    const reels = readyReels();
    const withAudio = articles.filter((article) => article.audio).length;
    const newest = articles[0];
    const status = sourceStatus();

    const home = h('div', { class: 'home' });
    const wrap = h('div', { class: 'wrap' });
    home.append(wrap);
    main.append(home);

    const hero = h('section', { class: 'hero', 'aria-label': 'Dashboard van de testsite' });
    hero.append(
      h('i', { class: 'hero-orb hero-orb--red', 'aria-hidden': 'true' }),
      h('i', { class: 'hero-orb hero-orb--amber', 'aria-hidden': 'true' }),
      h('i', { class: 'hero-orb hero-orb--green', 'aria-hidden': 'true' }),
    );

    const copy = h('div', { class: 'hero-copy' });
    copy.append(
      h(
        'span',
        { class: `hero-badge ${status.className}` },
        h('span', { class: 'status-dot', 'aria-hidden': 'true' }),
        status.label,
      ),
      h(
        'h1',
        { class: 'hero-title' },
        'Eén verhaal.',
        h('em', {}, 'Elke vorm.'),
      ),
      h(
        'p',
        { class: 'hero-lede' },
        'De AI Editor van Studio040 zet één artikel om in een push, vijf bullets, een lange tekst, een Engelse versie en een radioscript. De redactie controleert namen, plaatsen en getallen. Wat je hier ziet, is het resultaat.',
      ),
      h(
        'div',
        { class: 'hero-actions' },
        h(
          'a',
          { class: 'btn btn--red', href: '#/reels' },
          icon('play'),
          'Bekijk de reels',
        ),
        h(
          'button',
          { class: 'text-link', type: 'button', 'data-scroll-feed': 'true' },
          'Naar het nieuws',
          icon('arrow-down'),
        ),
      ),
      h(
        'div',
        { class: 'hero-meta' },
        h('span', {}, `Bijgewerkt ${syncClock()}`),
        h('span', {}, `${articles.length} ${articles.length === 1 ? 'artikel' : 'artikelen'}`),
        h('span', {}, state.mode === 'mock' ? 'Demo-data' : 'Live data'),
      ),
    );

    const heroLatest = buildHeroLatest(newest, status);
    const heroGrid = h('div', { class: 'hero-grid' }, copy, h('div', { class: 'hero-side' }, heroLatest));

    const statRow = h(
      'div',
      { class: 'stat-row' },
      buildStatCard('Artikelen', articles.length, 'nieuwste eerst'),
      buildStatCard('Reels', reels.length, reels.length ? 'klaar om te kijken' : 'nog geen reels'),
      buildStatCard('Met audio', withAudio, withAudio ? 'AI-stem toegevoegd' : 'geen audio'),
      buildStatCard(
        'Laatste publicatie',
        newest ? clockOf(newest) : '—',
        newest ? `${dayMonthOf(newest)} · ${sectionLabel(newest)}` : 'nog niets gepubliceerd',
        true,
      ),
    );

    hero.append(heroGrid, statRow);
    wrap.append(hero);

    const feedSection = h('section', {
      class: 'feed',
      id: 'nieuws',
      'aria-labelledby': 'feedTitle',
    });
    const head = h(
      'div',
      { class: 'section-head' },
      h(
        'div',
        {},
        h('span', { class: 'eyebrow' }, 'Nieuws'),
        h('h2', { id: 'feedTitle' }, 'Laatste publicaties'),
      ),
      h(
        'div',
        { class: 'section-meta' },
        h('span', {}, h('strong', { text: String(articles.length) }), ' artikelen'),
        h('span', { class: 'dot', 'aria-hidden': 'true' }),
        h('span', {}, `bijgewerkt ${syncClock()}`),
      ),
    );

    const layout = h('div', { class: 'home-layout' });
    const feedList = h('div', { class: 'feed-list' });
    if (articles.length) {
      for (const article of articles) feedList.append(buildStoryCard(article));
    } else {
      feedList.append(buildEmptyState());
    }

    const aside = h(
      'aside',
      { class: 'home-aside', 'aria-label': 'Meer van de testsite' },
      buildReelsPromo(reels.length),
      buildAboutCard(),
    );

    layout.append(feedList, aside);
    feedSection.append(head, layout);
    wrap.append(feedSection);
  }

  function buildHeroLatest(article, status) {
    const card = h('div', { class: 'hero-latest' });
    card.append(
      h(
        'div',
        { class: 'hero-latest-head' },
        h('span', { class: 'hero-latest-label', text: 'Laatste publicatie' }),
        h(
          'span',
          { class: `status-pill ${status.className}` },
          h('span', { class: 'status-dot', 'aria-hidden': 'true' }),
          status.pill,
        ),
      ),
    );

    if (article) {
      const link = h('a', { class: 'hero-latest-link', href: articleHref(article.id) });
      link.append(
        h(
          'span',
          { class: 'hero-latest-kicker' },
          `${sectionLabel(article)} · ${clockOf(article)}`,
        ),
        h('span', { class: 'hero-latest-title', text: articleTitle(article) }),
        h(
          'span',
          { class: 'hero-latest-more' },
          'Lees artikel',
          icon('arrow-right'),
        ),
      );
      card.append(link);
    } else {
      card.append(
        h('span', { class: 'hero-latest-kicker' }, 'De feed is leeg'),
        h(
          'span',
          { class: 'hero-latest-title' },
          'Nog geen artikelen — publiceer er een uit AI Editor.',
        ),
        h(
          'p',
          { class: 'hero-latest-empty' },
          'Zodra de redactie publiceert, staat het eerste artikel hier.',
        ),
      );
    }

    const facts = h('dl', { class: 'hero-facts' });
    facts.append(
      h('div', {}, h('dt', {}, 'API'), h('dd', {}, '/api/articles')),
      h('div', {}, h('dt', {}, 'Bron'), h('dd', {}, sourceFileLabel())),
      h('div', {}, h('dt', {}, 'Bijgewerkt'), h('dd', {}, syncClock())),
    );
    card.append(facts);
    return card;
  }

  function buildStatCard(label, value, hint, timeStyle = false) {
    return h(
      'div',
      { class: 'stat-card' },
      h(
        'div',
        { class: 'stat-top' },
        h('span', { class: 'stat-label', text: label }),
        h('span', { class: 'stat-mark', 'aria-hidden': 'true' }),
      ),
      h(
        'div',
        { class: `stat-value${timeStyle ? ' stat-value--time' : ''}`, text: String(value) },
      ),
      h('div', { class: 'stat-hint', text: hint }),
    );
  }

  function buildStoryCard(article) {
    const card = h('a', { class: 'story-card', href: articleHref(article.id) });
    const meta = h(
      'div',
      { class: 'story-meta' },
      h('span', { class: 'story-time', text: clockOf(article) }),
      h('span', { class: 'story-section', text: sectionLabel(article) }),
      h(
        'span',
        { class: 'story-model', text: article.meta.model || article.meta.provider || 'AI Editor' },
      ),
    );

    const footer = h('div', { class: 'story-foot' });
    footer.append(
      buildChips(article),
      h('span', { class: 'story-more' }, 'Lees artikel', icon('arrow-right')),
    );

    card.append(
      meta,
      h('h3', { text: articleTitle(article) }),
      h('p', { class: 'story-push', text: articlePush(article) }),
      footer,
    );
    return card;
  }

  function buildChips(article) {
    const chips = h('div', { class: 'chips' });
    chips.append(h('span', { class: 'chip chip--ai' }, icon('spark'), 'AI-hulp'));
    if (article.audio) {
      chips.append(h('span', { class: 'chip chip--audio' }, icon('headphones'), 'Audio'));
    }
    if (isReelReady(article)) {
      chips.append(h('span', { class: 'chip chip--reel' }, icon('film'), 'Reel'));
    } else if (article.reelStatus === 'pending') {
      chips.append(h('span', { class: 'chip chip--pending' }, icon('clock'), 'Reel volgt'));
    }
    return chips;
  }

  function buildReelsPromo(count) {
    const card = h('div', { class: 'promo-reels' });
    card.append(
      h(
        'div',
        { class: 'promo-kicker' },
        h('span', {}, 'Reels'),
        h(
          'span',
          { class: 'promo-count', text: `${count} ${count === 1 ? 'reel klaar' : 'reels klaar'}` },
        ),
      ),
      h('h3', {}, 'Het verhaal in vier scènes.'),
      h(
        'p',
        {},
        'Korte, verticale video’s met een cijfer, een quote en een call-to-action. Automatisch opgebouwd uit elk artikel.',
      ),
      h(
        'a',
        { class: 'promo-btn', href: '#/reels' },
        h('span', {}, 'Open de reel-feed'),
        icon('arrow-right'),
      ),
    );
    return card;
  }

  function buildAboutCard() {
    const card = h('div', { class: 'about-card' });
    card.append(
      h('h3', {}, 'Zo komt het hier'),
      h(
        'ol',
        { class: 'about-steps' },
        h('li', {}, h('strong', {}, 'De redactie schrijft'), 'Een artikel uit de eigen nieuwsredactie of een RSS-bron.'),
        h('li', {}, h('strong', {}, 'De tool zet om'), 'Push, vijf bullets, lange tekst, Engels en een radioscript.'),
        h('li', {}, h('strong', {}, 'De redactie controleert'), 'Namen, plaatsen en getallen. Daarna verschijnt het hier.'),
      ),
    );
    return card;
  }

  function buildEmptyState() {
    const stateBox = h('div', { class: 'empty-state' });
    stateBox.append(
      h('div', { class: 'empty-icon', 'aria-hidden': 'true' }, icon('search')),
      h('h3', {}, 'Nog geen artikelen — publiceer er een uit AI Editor.'),
      h('p', {}, emptyCopy()),
      h(
        'p',
        { class: 'empty-api' },
        'De site luistert op ',
        h('code', {}, '/api/articles'),
        ' en ververst elke vier seconden.',
      ),
    );
    const actions = h('div', { class: 'empty-actions' });
    actions.append(
      h(
        'button',
        { class: 'btn btn--red', type: 'button', 'data-retry': 'true' },
        icon('refresh'),
        'Opnieuw proberen',
      ),
      h('a', { class: 'text-link', href: '#/reels' }, 'Naar de reels', icon('arrow-right')),
    );
    stateBox.append(actions);
    return stateBox;
  }

  // ---------------------------------------------------------------- article

  function renderArticle(main, id) {
    const article = state.articles.find((item) => item.id === id);
    if (!article) {
      main.append(buildArticleMissing(id));
      return;
    }

    const page = buildArticlePage(article);
    main.append(page);
    state.lastArticleFingerprint = fingerprint(article);
  }

  function buildArticlePage(article) {
    const englishAvailable = isEnglishAvailable(article.outputs);
    const isEn = state.lang === 'en' && englishAvailable;
    const section = sectionLabel(article, isEn);
    const nlParagraphs = paragraphsOf(article.outputs.diep);
    const enParagraphs = paragraphsOf(article.outputs.en.body);
    const nlLead = nlParagraphs[0] || articlePush(article);
    const nlBody = nlParagraphs.slice(1);
    const fallbackBody = nlBody.length ? nlBody : paragraphsOf(article.article.body);
    const enLead = article.outputs.en.lead || enParagraphs[0] || article.outputs.push;
    const enBody = article.outputs.en.lead ? enParagraphs : enParagraphs.slice(1);

    const title = isEn
      ? article.outputs.en.title || article.outputs.title || article.article.title
      : articleTitle(article);
    const lead = isEn ? enLead : nlLead;
    const body = isEn ? enBody : fallbackBody;
    const bullets = isEn ? article.outputs.en.bullets : article.outputs.bullets;
    const published = longDateOf(article, isEn);
    const minutes = readingMinutes(article, title, lead, body, bullets);

    const page = h('div', { class: 'article-page' });
    const wrap = h('div', { class: 'article-wrap' });
    wrap.append(
      h(
        'a',
        { class: 'back-link', href: '#/' },
        icon('arrow-left'),
        isEn ? 'All articles' : 'Alle artikelen',
      ),
    );

    const head = h('header', { class: 'article-head', lang: isEn ? 'en' : 'nl' });
    head.append(
      h(
        'div',
        { class: 'article-topline' },
        h('span', { class: 'section-pill', text: section }),
        buildLangSwitch(englishAvailable, isEn),
      ),
      h('h1', { text: title }),
      h(
        'div',
        { class: 'byline' },
        h('span', { class: 'byline-avatar', text: '040', 'aria-hidden': 'true' }),
        h('strong', {}, isEn ? 'Studio040 editorial team' : 'Redactie Studio040'),
        h('span', { class: 'sep', 'aria-hidden': 'true' }),
        h('span', {}, published || (isEn ? 'Recently published' : 'Recent gepubliceerd')),
        h('span', { class: 'sep', 'aria-hidden': 'true' }),
        h('span', {}, section),
        h('span', { class: 'sep sep--reading', 'aria-hidden': 'true' }),
        h('span', { class: 'reading' }, `${minutes} ${isEn ? 'min read' : 'min leestijd'}`),
      ),
    );

    const mainCol = h('article', {
      class: 'article-main',
      lang: isEn ? 'en' : 'nl',
      'aria-label': isEn ? 'Article' : 'Artikel',
    });
    if (lead) mainCol.append(h('p', { class: 'article-lead', text: lead }));

    if (bullets.length) mainCol.append(buildBrief(bullets, isEn));

    if (body.length) {
      const prose = h('div', { class: 'article-prose' });
      for (const paragraph of body) prose.append(h('p', { text: paragraph }));
      mainCol.append(prose);
    }

    const listen = buildListen(article, isEn);
    if (listen) mainCol.append(listen);

    mainCol.append(buildAiNote(isEn));
    mainCol.append(buildOrigin(article, isEn));

    const reelBlock = buildReelBlock(article, isEn);
    if (reelBlock) mainCol.append(reelBlock);

    const aside = buildArticleAside(article, isEn);
    const layout = h(
      'div',
      { class: `article-layout${aside ? '' : ' article-layout--full'}` },
      mainCol,
    );
    if (aside) layout.append(aside);

    wrap.append(head, h('div', { class: 'article-rule', 'aria-hidden': 'true' }), layout);
    page.append(wrap);
    return page;
  }

  function buildLangSwitch(englishAvailable, isEn) {
    const group = h('div', { class: 'lang-switch', role: 'group', 'aria-label': 'Taal van dit artikel' });
    const nlButton = h(
      'button',
      {
        class: isEn ? '' : 'is-active',
        type: 'button',
        'data-lang': 'nl',
        'aria-pressed': String(!isEn),
      },
      'Nederlands',
    );
    const enButton = h(
      'button',
      {
        class: isEn ? 'is-active' : '',
        type: 'button',
        'data-lang': 'en',
        'aria-pressed': String(isEn),
        disabled: !englishAvailable,
        title: englishAvailable ? '' : 'Geen Engelse versie beschikbaar',
      },
      'English',
    );
    nlButton.addEventListener('click', () => {
      if (state.lang === 'nl') return;
      state.lang = 'nl';
      render({ preserveScroll: true, focusSelector: '.lang-switch button[data-lang="nl"]' });
    });
    enButton.addEventListener('click', () => {
      if (!englishAvailable || state.lang === 'en') return;
      state.lang = 'en';
      render({ preserveScroll: true, focusSelector: '.lang-switch button[data-lang="en"]' });
    });
    group.append(nlButton, enButton);
    return group;
  }

  function buildBrief(bullets, isEn) {
    const brief = h('section', { class: 'brief' });
    brief.append(
      h(
        'div',
        { class: 'brief-head' },
        h('h2', {}, isEn ? 'IN SHORT' : 'IN HET KORT'),
      ),
    );
    const list = h('ul');
    for (const bullet of bullets) {
      const item = h('li');
      appendRich(item, bullet);
      list.append(item);
    }
    brief.append(list);
    return brief;
  }

  function buildAiNote(isEn) {
    const note = h('aside', { class: 'ai-note', 'aria-label': isEn ? 'AI disclosure' : 'AI-label' });
    const strong = isEn ? 'Converted with AI assistance.' : 'Met AI-hulp omgezet.';
    const body = isEn
      ? 'This article was written by the editorial team and converted into this form with our own tool. Editors checked names, places and numbers before publication.'
      : 'Dit artikel is door de redactie geschreven en met een eigen tool omgezet naar deze vorm. De redactie controleerde namen, plaatsen en getallen voor publicatie.';
    note.append(icon('spark'), h('p', {}, h('strong', { text: strong }), textNode(' ' + body)));
    return note;
  }

  function buildOrigin(article, isEn) {
    const block = h('section', { class: 'origin', 'aria-label': isEn ? 'Provenance' : 'Herkomst' });
    block.append(h('div', { class: 'block-label' }, isEn ? 'Provenance' : 'Herkomst'));

    const checks = article.checks;
    const okCount = checks.filter((check) => check.status === 'ok').length;
    const sourceDate = article.article.publishedAt ? ` · ${article.article.publishedAt}` : '';
    const model = [article.meta.provider, article.meta.model].filter(Boolean).join(' · ') || 'onbekend';

    const grid = h('dl', { class: 'origin-grid' });
    const addItem = (label, value) => {
      grid.append(
        h(
          'div',
          { class: 'origin-item' },
          h('dt', { text: label }),
          h('dd', { text: value }),
        ),
      );
    };
    addItem(isEn ? 'Source' : 'Bron', `${article.article.sourceName}${sourceDate}`);
    addItem(isEn ? 'Model' : 'Model', model);
    addItem(
      isEn ? 'Generated' : 'Gegenereerd',
      `${longDateOf(article, isEn) || '—'} · ${generatedClock(article)}`,
    );
    addItem(
      isEn ? 'Checks' : 'Controles',
      checks.length ? `${okCount} ${isEn ? 'of' : 'van'} ${checks.length} ${isEn ? 'passed' : 'goed'}` : 'geen',
    );
    block.append(grid);

    if (checks.length) {
      const list = h('ul', { class: 'origin-checks' });
      for (const check of checks) {
        list.append(
          h(
            'li',
            { class: `check-${check.status}` },
            h('span', { class: 'check-dot', 'aria-hidden': 'true' }),
            h('span', { class: 'check-label', text: check.label }),
            check.detail ? h('span', { class: 'check-detail', text: check.detail }) : null,
          ),
        );
      }
      block.append(list);
    }
    return block;
  }

  function buildListen(article, isEn) {
    if (!article.audio) return null;
    const section = h('section', { class: 'listen', 'aria-label': isEn ? 'Listen' : 'Luister' });
    section.append(h('div', { class: 'block-label' }, isEn ? 'Listen' : 'Luister'));
    section.append(buildAudioPlayer(article, isEn));
    return section;
  }

  function buildAudioPlayer(article, isEn) {
    const audio = article.audio;
    if (!audio) return null;
    const src = `data:${audio.mime};base64,${audio.base64}`;

    const audioEl = document.createElement('audio');
    audioEl.preload = 'metadata';
    audioEl.src = src;
    audioEl.className = 'sr-only';

    const card = h('div', { class: 'audio-card' });
    const playButton = h(
      'button',
      { class: 'audio-toggle', type: 'button', 'aria-label': isEn ? 'Play audio' : 'Audio afspelen' },
      icon('play'),
    );
    const range = h('input', {
      class: 'audio-range',
      type: 'range',
      min: '0',
      max: '1000',
      step: '1',
      value: '0',
      'aria-label': isEn ? 'Audio position' : 'Positie in audio',
    });
    const currentTimeLabel = h('span', { text: '0:00' });
    const durationLabel = h('span', { text: '--:--' });
    const errorLine = h('p', { class: 'audio-error', hidden: true, role: 'status' });

    const head = h(
      'div',
      { class: 'audio-head' },
      h(
        'span',
        { class: 'audio-label' },
        h(
          'span',
          { class: 'audio-eq', 'aria-hidden': 'true' },
          h('span'),
          h('span'),
          h('span'),
          h('span'),
        ),
        isEn ? 'Audio · AI voice' : 'Audio · AI-stem',
      ),
      h('span', {
        class: 'audio-duration',
        text:
          audio.mime === 'audio/mpeg'
            ? 'MP3'
            : (audio.mime.split('/')[1] || 'audio').toUpperCase(),
      }),
    );

    const title = h(
      'div',
      { class: 'audio-title' },
      h('strong', {}, isEn ? 'Read by the tool' : 'Voorgelezen door de tool'),
      h('span', {}, isEn ? 'Automatically generated' : 'Automatisch gegenereerd'),
    );

    const body = h(
      'div',
      { class: 'audio-body' },
      title,
      h('div', { class: 'audio-track' }, range),
      h('div', { class: 'audio-times' }, currentTimeLabel, durationLabel),
      errorLine,
    );

    card.append(
      head,
      h('div', { class: 'audio-main' }, playButton, body),
      audioEl,
    );

    let loaded = false;
    let seeking = false;

    const setPlayingUi = (playing) => {
      card.classList.toggle('is-playing', playing);
      playButton.replaceChildren(icon(playing ? 'pause' : 'play'));
      playButton.setAttribute(
        'aria-label',
        playing
          ? isEn
            ? 'Pause audio'
            : 'Audio pauzeren'
          : isEn
            ? 'Play audio'
            : 'Audio afspelen',
      );
    };

    const updateProgress = () => {
      const duration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0;
      const ratio = duration > 0 ? Math.min(1, Math.max(0, audioEl.currentTime / duration)) : 0;
      if (!seeking) range.value = String(Math.round(ratio * 1000));
      range.style.setProperty('--p', `${ratio * 100}%`);
      currentTimeLabel.textContent = formatDuration(audioEl.currentTime);
      if (duration > 0) durationLabel.textContent = formatDuration(duration);
    };

    audioEl.addEventListener('loadedmetadata', () => {
      loaded = true;
      if (Number.isFinite(audioEl.duration)) durationLabel.textContent = formatDuration(audioEl.duration);
      updateProgress();
    });
    audioEl.addEventListener('timeupdate', updateProgress);
    audioEl.addEventListener('ended', () => {
      setPlayingUi(false);
      audioEl.currentTime = 0;
      updateProgress();
    });
    audioEl.addEventListener('play', () => setPlayingUi(true));
    audioEl.addEventListener('pause', () => setPlayingUi(false));
    audioEl.addEventListener('error', () => {
      errorLine.hidden = false;
      errorLine.textContent = isEn
        ? 'The audio could not be loaded.'
        : 'De audio kon niet worden geladen.';
      setPlayingUi(false);
    });

    playButton.addEventListener('click', () => {
      if (audioEl.paused) {
        errorLine.hidden = true;
        const promise = audioEl.play();
        if (promise && typeof promise.catch === 'function') {
          promise.catch(() => {
            errorLine.hidden = false;
            errorLine.textContent = isEn
              ? 'The audio could not be started.'
              : 'De audio kon niet worden gestart.';
            setPlayingUi(false);
          });
        }
      } else {
        audioEl.pause();
      }
    });

    range.addEventListener('input', () => {
      const duration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0;
      if (!duration) return;
      seeking = true;
      const ratio = Number(range.value) / 1000;
      range.style.setProperty('--p', `${ratio * 100}%`);
      currentTimeLabel.textContent = formatDuration(ratio * duration);
    });
    range.addEventListener('change', () => {
      const duration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0;
      if (duration) audioEl.currentTime = (Number(range.value) / 1000) * duration;
      seeking = false;
      updateProgress();
    });
    if (!loaded) durationLabel.textContent = '--:--';

    return card;
  }

  function buildReelBlock(article, isEn) {
    if (isReelReady(article)) {
      const scenes = article.reel.scenes.length;
      const seconds = Math.round(scenes * 3.2);
      const link = h('a', {
        class: 'reel-cta',
        href: '#/reels',
        'aria-label': isEn ? 'View the reel' : 'Bekijk de reel van dit artikel',
      });
      link.append(
        h('span', { class: 'reel-cta-icon', 'aria-hidden': 'true' }, icon('play')),
        h(
          'span',
          { class: 'reel-cta-text' },
          h('strong', {}, isEn ? 'View the reel' : 'Bekijk de reel'),
          h('span', {}, `${scenes} scènes · ${seconds} sec · automatisch opgebouwd`),
        ),
        icon('arrow-right'),
      );
      link.addEventListener('click', () => {
        state.reelFocus = article.id;
        state.reelIndex = 0;
      });
      return link;
    }

    if (article.reelStatus === 'pending') {
      return h(
        'p',
        { class: 'reel-pending' },
        icon('clock'),
        isEn
          ? 'The reel for this article is still being made.'
          : 'De reel voor dit artikel wordt nog gemaakt.',
      );
    }
    if (article.reelStatus === 'failed') {
      return h(
        'p',
        { class: 'reel-pending' },
        icon('alert'),
        isEn
          ? 'The reel for this article could not be generated.'
          : 'De reel voor dit artikel kon niet worden gemaakt.',
      );
    }
    return null;
  }

  function buildArticleAside(article, isEn) {
    const others = state.articles
      .filter((candidate) => candidate.id !== article.id)
      .slice(0, 2);
    const hasAnyReel = readyReels().length > 0;
    const aside = h('aside', { class: 'article-aside', 'aria-label': isEn ? 'More' : 'Meer' });

    if (others.length) {
      const card = h('div', { class: 'aside-card' });
      card.append(h('h3', {}, isEn ? 'More from the newsroom' : 'Meer uit de redactie'));
      const list = h('div', { class: 'more-list' });
      for (const other of others) {
        const link = h('a', { class: 'more-item', href: articleHref(other.id) });
        link.append(
          h(
            'span',
            { class: 'more-meta' },
            h('span', { class: 'more-section', text: sectionLabel(other, isEn) }),
            h('span', {}, clockOf(other)),
          ),
          h('strong', { text: articleTitle(other) }),
        );
        list.append(link);
      }
      card.append(list);
      aside.append(card);
    }

    if (hasAnyReel) {
      const card = h('div', { class: 'aside-reels' });
      card.append(
        h('h3', {}, 'Reels'),
        h(
          'p',
          {},
          isEn
            ? 'This story as a short vertical reel with four scenes.'
            : 'Bekijk dit verhaal als korte verticale reel met vier scènes.',
        ),
        h(
          'a',
          { class: 'promo-btn', href: '#/reels' },
          h('span', {}, isEn ? 'Open the reel feed' : 'Open de reel-feed'),
          icon('arrow-right'),
        ),
      );
      aside.append(card);
    }

    if (!aside.children.length) return null;
    return aside;
  }

  function buildArticleMissing(id) {
    const page = h('div', { class: 'message-page' });
    const card = h('div', { class: 'message-card' });
    card.append(
      h('div', { class: 'empty-icon', 'aria-hidden': 'true' }, icon('search')),
      h('h1', {}, 'Dit artikel staat niet (meer) op de testsite.'),
      h(
        'p',
        {},
        id
          ? 'De link klopt niet of het artikel is inmiddels verwijderd. Ga terug naar het nieuws om verder te lezen.'
          : 'Er is geen artikel opgegeven. Ga terug naar het nieuws om verder te lezen.',
      ),
      h(
        'a',
        { class: 'btn btn--red', href: '#/' },
        icon('arrow-left'),
        'Terug naar het nieuws',
      ),
    );
    page.append(card);
    return page;
  }

  function renderNotFound(main) {
    const page = h('div', { class: 'message-page' });
    const card = h('div', { class: 'message-card' });
    card.append(
      h('div', { class: 'empty-icon', 'aria-hidden': 'true' }, icon('search')),
      h('h1', {}, 'Deze pagina bestaat niet.'),
      h('p', {}, 'De link wijst naar een route die geen deel uitmaakt van deze testsite.'),
      h('a', { class: 'btn btn--red', href: '#/' }, icon('arrow-left'), 'Terug naar het nieuws'),
    );
    page.append(card);
    main.append(page);
  }

  // ------------------------------------------------------------------- reels

  function fitReels() {
    if (state.route.name !== 'reels') return;
    const header = document.getElementById('siteHeader');
    const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
    const available = Math.max(360, Math.round(window.innerHeight - headerBottom));
    document.documentElement.style.setProperty('--reels-h', `${available}px`);
  }

  function renderReels(main, token) {
    const articles = readyReels();
    const page = h('div', { class: 'reels-page' });

    if (!articles.length) {
      state.reelFocus = null;
      page.classList.add('reels-page--empty');
      page.append(buildReelsRailEmpty(), buildReelsEmptyStage());
      main.append(page);
      return;
    }

    let initialIndex = Math.min(Math.max(0, state.reelIndex), articles.length - 1);
    if (state.reelFocus) {
      const focusIndex = articles.findIndex((article) => article.id === state.reelFocus);
      if (focusIndex >= 0) initialIndex = focusIndex;
      state.reelFocus = null;
    }
    state.reelIndex = initialIndex;

    const rail = buildReelsRail(articles, initialIndex);
    const stage = h('div', { class: 'reels-stage' });
    const feed = h('div', {
      class: 'reels-feed',
      'aria-label': 'Verticale reelfeed',
      tabindex: '-1',
    });
    const runtimes = articles.map((article, index) => buildReel(article, index, articles.length));
    for (const runtime of runtimes) {
      feed.append(
        h(
          'div',
          { class: 'reel-slide', 'data-reel-index': String(runtime.index) },
          runtime.el,
        ),
      );
    }
    stage.append(feed);

    const info = buildReelsInfo(articles[initialIndex], initialIndex, articles.length);
    page.append(rail, stage, info);
    main.append(page);

    window.requestAnimationFrame(() => {
      if (token !== state.renderToken || !feed.isConnected) return;
      fitReels();
      activeReelEngine = startReelEngine({
        feed,
        runtimes,
        initialIndex,
        onActive: (article, index) => {
          state.reelIndex = index;
          updateReelsRail(articles);
          updateReelsInfo(article, articles.length);
          const stageEl = feed.closest('.reels-stage');
          if (stageEl) {
            stageEl.style.setProperty(
              '--stage-accent',
              hexToRgba(article.reel.accent, 0.5),
            );
          }
        },
      });
    });
  }

  function buildReelsRailEmpty() {
    const rail = h('aside', { class: 'reels-rail', 'data-count': '0 reels' });
    rail.append(
      h('span', { class: 'eyebrow' }, 'Reels'),
      h('h1', {}, 'Het verhaal in vier scènes.'),
      h(
        'p',
        { class: 'reels-lede' },
        'De reel-feed is nog leeg. Publiceer een artikel en laat de AI Editor er een reel van maken.',
      ),
    );
    return rail;
  }

  function buildReelsEmptyStage() {
    const stage = h('div', { class: 'reels-stage' });
    const empty = h('div', { class: 'reels-empty' });
    empty.append(
      h('div', { class: 'empty-icon', 'aria-hidden': 'true' }, icon('film')),
      h('h2', {}, 'Nog geen reels'),
      h(
        'p',
        {},
        'Zodra een artikel is omgezet naar een reel, verschijnt hij hier. De redactie is nog bezig.',
      ),
      h('a', { class: 'btn btn--red', href: '#/' }, 'Naar het nieuws', icon('arrow-right')),
    );
    stage.append(empty);
    return stage;
  }

  function buildReelsRail(articles, initialIndex) {
    const rail = h('aside', {
      class: 'reels-rail',
      'data-count': `${articles.length} ${articles.length === 1 ? 'reel' : 'reels'}`,
    });
    const index = h('ol', { class: 'reels-index' });
    articles.forEach((article, i) => {
      const button = h(
        'button',
        {
          class: `reel-index-btn${i === initialIndex ? ' is-active' : ''}`,
          type: 'button',
          'data-reel-index': String(i),
        },
        h('span', { class: 'reel-index-num', text: String(i + 1).padStart(2, '0') }),
        h(
          'span',
          {},
          h('span', { class: 'reel-index-title', text: articleTitle(article) }),
          h(
            'span',
            { class: 'reel-index-meta' },
            `${sectionLabel(article)} · ${article.reel.scenes.length} scènes`,
          ),
        ),
      );
      index.append(h('li', {}, button));
    });

    rail.append(
      h('span', { class: 'eyebrow' }, 'Reels'),
      h('h1', {}, 'Het verhaal in vier scènes.'),
      h(
        'p',
        { class: 'reels-lede' },
        'De redactie schrijft, de tool bouwt. Tik om te pauzeren, scroll of gebruik de pijltjes om verder te kijken.',
      ),
      index,
      h(
        'div',
        { class: 'reels-hints' },
        h('span', {}, h('kbd', {}, '↑'), h('kbd', {}, '↓'), 'navigeren'),
        h('span', {}, h('kbd', {}, 'spatie'), 'pauzeren'),
        h('span', {}, 'Tik op de reel om te pauzeren'),
      ),
    );
    return rail;
  }

  function buildReelsInfo(article, index, total) {
    const info = h('aside', { class: 'reels-info', 'aria-label': 'Over de reel' });
    const card = h('div', { class: 'info-card' });
    card.append(
      h(
        'span',
        { class: 'info-label' },
        h('span', {
          class: 'status-dot',
          id: 'reelInfoDot',
          'aria-hidden': 'true',
          style: { background: article.reel.accent },
        }),
        'Nu in beeld',
      ),
      h('h2', { id: 'reelInfoTitle', text: articleTitle(article) }),
      h('p', { class: 'info-meta', id: 'reelInfoMeta' }),
      h('div', { class: 'chips info-chips', id: 'reelInfoChips' }),
      h(
        'a',
        { class: 'info-link', id: 'reelInfoLink', href: articleHref(article.id) },
        h('span', {}, 'Lees het artikel'),
        icon('arrow-right'),
      ),
    );

    const hints = h('div', { class: 'info-card' });
    hints.append(
      h('span', { class: 'info-label' }, 'Bediening'),
      h(
        'div',
        { class: 'info-hints' },
        h('span', {}, h('kbd', {}, '↑'), h('kbd', {}, '↓'), 'vorige of volgende reel'),
        h('span', {}, h('kbd', {}, 'spatie'), 'pauzeer of speel verder'),
        h('span', {}, 'Geluid start pas na een klik'),
        h('span', {}, `${total} ${total === 1 ? 'reel' : 'reels'} in deze feed`),
      ),
    );

    info.append(card, hints);
    window.requestAnimationFrame(() => updateReelsInfo(article, total));
    return info;
  }

  function updateReelsInfo(article, total) {
    const title = document.getElementById('reelInfoTitle');
    if (!title) return;
    title.textContent = articleTitle(article);
    const meta = document.getElementById('reelInfoMeta');
    if (meta) {
      meta.replaceChildren(
        h('span', {}, sectionLabel(article)),
        h('span', {}, clockOf(article)),
        h('span', {}, `${article.reel.scenes.length} scènes`),
      );
    }
    const chips = document.getElementById('reelInfoChips');
    if (chips) chips.replaceChildren(...buildChips(article).childNodes);
    const link = document.getElementById('reelInfoLink');
    if (link) link.href = articleHref(article.id);
    const dot = document.getElementById('reelInfoDot');
    if (dot) dot.style.background = article.reel.accent;
  }

  function updateReelsRail(articles) {
    document.querySelectorAll('.reel-index-btn').forEach((button, index) => {
      button.classList.toggle('is-active', index === state.reelIndex);
    });
    const rail = document.querySelector('.reels-rail');
    if (rail) {
      rail.dataset.count = `${articles.length} ${articles.length === 1 ? 'reel' : 'reels'}`;
    }
  }

  // -------------------------------------------------------------- reel card

  function splitStatTitle(value) {
    const text = str(value).trim();
    const match = text.match(/(\d[\d.,]*)/);
    if (!match) {
      return { prefix: '', target: null, suffix: text, decimals: 0 };
    }
    const rawNumber = match[1];
    const decimals = rawNumber.includes(',') ? rawNumber.split(',').pop().length : 0;
    const target = Number.parseFloat(rawNumber.replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(target)) {
      return { prefix: '', target: null, suffix: text, decimals: 0 };
    }
    return {
      prefix: text.slice(0, match.index).trim(),
      target,
      suffix: text.slice(match.index + rawNumber.length).trim(),
      decimals,
    };
  }

  function formatStatNumber(value, decimals) {
    return new Intl.NumberFormat('nl-NL', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  }

  function buildReel(article, index, total) {
    const accent = article.reel.accent;
    const section = sectionLabel(article);
    const runtime = {
      el: null,
      article,
      index,
      total,
      scenes: [],
      segments: [],
      sceneIndex: 0,
      elapsed: 0,
      soundEl: null,
    };

    const reel = h('article', {
      class: 'reel',
      tabindex: '0',
      role: 'group',
      'aria-label': `${section}: ${articleTitle(article)}. Reel ${index + 1} van ${total}.`,
    });
    reel.style.setProperty('--accent', accent);

    const progress = h('div', { class: 'reel-progress', 'aria-hidden': 'true' });
    article.reel.scenes.forEach((scene, sceneIndex) => {
      const fill = h('i');
      progress.append(h('span', {}, fill));
      runtime.segments.push(fill);

      const sceneEl = h('div', {
        class: `reel-scene reel-scene--${scene.kind}${sceneIndex === 0 ? ' is-active' : ''}`,
        'data-kind': scene.kind,
        'aria-hidden': sceneIndex === 0 ? 'false' : 'true',
      });
      sceneEl.append(h('div', { class: 'reel-bg', 'aria-hidden': 'true' }));
      const inner = h('div', { class: 'reel-scene-inner' });
      inner.append(
        h(
          'div',
          { class: 'reel-kicker' },
          (scene.kicker || section).toUpperCase(),
        ),
      );

      const sceneBody = h('div', { class: 'reel-scene-body' });
      const sceneRecord = { el: sceneEl, kind: scene.kind, stat: null };

      if (scene.kind === 'stat') {
        const statData = splitStatTitle(scene.title);
        const statEl = h('div', { class: 'reel-stat' });
        let valueEl = null;
        if (statData.target !== null) {
          if (statData.prefix) {
            statEl.append(h('span', { class: 'reel-stat-prefix', text: statData.prefix }));
          }
          valueEl = h('span', {
            class: 'reel-stat-value',
            text: formatStatNumber(statData.target, statData.decimals),
          });
          statEl.append(valueEl);
          if (statData.suffix) {
            statEl.append(h('span', { class: 'reel-stat-suffix', text: statData.suffix }));
          }
          sceneRecord.stat = {
            valueEl,
            target: statData.target,
            decimals: statData.decimals,
          };
        } else {
          statEl.append(h('span', { class: 'reel-stat-value', text: scene.title || scene.caption }));
        }
        sceneBody.append(statEl);
        if (scene.caption) sceneBody.append(h('p', { class: 'reel-caption', text: scene.caption }));
      } else if (scene.kind === 'quote') {
        sceneBody.append(
          h('span', { class: 'reel-quote-mark', 'aria-hidden': 'true' }, '“'),
          h('h2', { class: 'reel-title', text: scene.title }),
        );
        if (scene.caption) sceneBody.append(h('p', { class: 'reel-caption', text: scene.caption }));
      } else if (scene.kind === 'outro') {
        sceneBody.append(
          h('span', { class: 'reel-rule', 'aria-hidden': 'true' }),
          h('h2', { class: 'reel-title', text: scene.title }),
        );
        if (scene.caption) sceneBody.append(h('p', { class: 'reel-caption', text: scene.caption }));
        sceneBody.append(
          h(
            'a',
            { class: 'reel-cta-link', href: articleHref(article.id) },
            'Open het artikel',
            icon('arrow-right'),
          ),
          h(
            'span',
            { class: 'reel-brand' },
            'STUDIO',
            h('span', { class: 'reel-brand-dot', 'aria-hidden': 'true' }, '040'),
          ),
        );
      } else {
        sceneBody.append(
          h('span', { class: 'reel-rule', 'aria-hidden': 'true' }),
          h('h2', { class: 'reel-title', text: scene.title || scene.caption }),
        );
        if (scene.caption) sceneBody.append(h('p', { class: 'reel-caption', text: scene.caption }));
      }

      inner.append(sceneBody);
      sceneEl.append(inner);
      runtime.scenes.push(sceneRecord);
      reel.append(sceneEl);
    });

    const hud = h(
      'div',
      { class: 'reel-hud', 'aria-hidden': 'true' },
      h('div', { class: 'reel-hud-title', text: articleTitle(article) }),
      h(
        'div',
        { class: 'reel-hud-bottom' },
        h(
          'span',
          { class: 'reel-hud-count' },
          `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
        ),
        h(
          'span',
          { class: 'reel-scroll' },
          index === total - 1 ? 'Einde van de feed' : 'Scroll voor meer',
          icon('chevron-down'),
        ),
      ),
    );

    const sound = h(
      'button',
      {
        class: 'reel-sound',
        type: 'button',
        'aria-label': article.audio ? 'Geluid aanzetten' : 'Geen audio bij deze reel',
        'aria-pressed': 'false',
        disabled: !article.audio,
      },
      icon('volume-off'),
    );
    runtime.soundEl = sound;
    reel.append(sound);

    reel.append(
      h('div', { class: 'reel-grain', 'aria-hidden': 'true' }),
      h('div', { class: 'reel-vignette', 'aria-hidden': 'true' }),
      h(
        'div',
        { class: 'reel-paused', 'aria-hidden': 'true' },
        h('div', { class: 'reel-paused-badge' }, icon('pause')),
        h('span', { class: 'reel-paused-label' }, 'Gepauzeerd'),
      ),
      progress,
      hud,
    );

    runtime.el = reel;
    return runtime;
  }

  function hexToRgba(hex, alpha) {
    const clean = str(hex).replace('#', '');
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((character) => character + character)
            .join('')
        : clean;
    if (!/^[0-9a-f]{6}$/i.test(full)) return `rgba(192, 39, 26, ${alpha})`;
    const value = Number.parseInt(full, 16);
    return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
  }

  // ------------------------------------------------------------- reel engine

  function startReelEngine({ feed, runtimes, initialIndex, onActive }) {
    const engine = {
      feed,
      runtimes,
      activeIndex: -1,
      frame: null,
      lastTs: 0,
      paused: false,
      soundOn: false,
      audio: null,
      audioId: '',
      destroyed: false,
      hiddenPause: false,
      listeners: [],
      observer: null,
    };

    function listen(target, type, handler, options) {
      target.addEventListener(type, handler, options);
      engine.listeners.push(() => target.removeEventListener(type, handler, options));
    }

    function currentRuntime() {
      return runtimes[engine.activeIndex] || null;
    }

    function updateSoundButtons() {
      for (const runtime of runtimes) {
        if (!runtime.soundEl) continue;
        const active = runtime === currentRuntime();
        const hasAudio = Boolean(runtime.article.audio);
        const on = active && engine.soundOn && hasAudio;
        runtime.soundEl.disabled = !hasAudio;
        runtime.soundEl.setAttribute('aria-pressed', String(on));
        runtime.soundEl.setAttribute(
          'aria-label',
          hasAudio
            ? on
              ? 'Geluid uitzetten'
              : 'Geluid aanzetten'
            : 'Geen audio bij deze reel',
        );
        runtime.soundEl.replaceChildren(icon(on ? 'volume' : 'volume-off'));
      }
    }

    function ensureAudio(article) {
      if (engine.audio && engine.audioId === article.id) return engine.audio;
      if (engine.audio) engine.audio.pause();
      const audio = new Audio(`data:${article.audio.mime};base64,${article.audio.base64}`);
      audio.preload = 'auto';
      audio.addEventListener('ended', () => {
        engine.soundOn = false;
        updateSoundButtons();
      });
      engine.audio = audio;
      engine.audioId = article.id;
      return audio;
    }

    function playAudioFor(runtime) {
      if (!runtime || !runtime.article.audio) return;
      const audio = ensureAudio(runtime.article);
      const promise = audio.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          engine.soundOn = false;
          updateSoundButtons();
        });
      }
    }

    function pauseAudio() {
      if (engine.audio) engine.audio.pause();
    }

    function setSegment(runtime, index, progress) {
      const segment = runtime.segments[index];
      if (segment) segment.style.setProperty('--p', String(Math.max(0, Math.min(1, progress))));
    }

    function resetSegments(runtime) {
      runtime.segments.forEach((segment) => segment.style.setProperty('--p', '0'));
    }

    function applyScene(runtime, index) {
      runtime.sceneIndex = index;
      runtime.scenes.forEach((scene, sceneIndex) => {
        const isActive = sceneIndex === index;
        scene.el.classList.toggle('is-active', isActive);
        scene.el.setAttribute('aria-hidden', isActive ? 'false' : 'true');
      });
      resetSegments(runtime);
      for (let i = 0; i < index; i += 1) setSegment(runtime, i, 1);
      setSegment(runtime, index, 0);
      const scene = runtime.scenes[index];
      if (scene && scene.stat && scene.stat.valueEl) {
        scene.stat.valueEl.textContent = reduceMotion()
          ? formatStatNumber(scene.stat.target, scene.stat.decimals)
          : formatStatNumber(0, scene.stat.decimals);
      }
    }

    function updateCount(runtime) {
      const scene = runtime.scenes[runtime.sceneIndex];
      if (!scene || !scene.stat || !scene.stat.valueEl) return;
      if (reduceMotion()) {
        scene.stat.valueEl.textContent = formatStatNumber(
          scene.stat.target,
          scene.stat.decimals,
        );
        return;
      }
      const progress = Math.min(1, runtime.elapsed / COUNT_UP_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value =
        progress >= 1 ? scene.stat.target : scene.stat.target * eased;
      scene.stat.valueEl.textContent = formatStatNumber(value, scene.stat.decimals);
    }

    function updateProgress(runtime) {
      const ratio = Math.min(1, runtime.elapsed / SCENE_MS);
      setSegment(runtime, runtime.sceneIndex, ratio);
    }

    function tick(timestamp) {
      engine.frame = null;
      if (engine.destroyed || engine.paused) return;
      const runtime = currentRuntime();
      if (!runtime) return;
      const delta = Math.min(120, Math.max(0, timestamp - (engine.lastTs || timestamp)));
      engine.lastTs = timestamp;
      const lastScene = runtime.sceneIndex >= runtime.scenes.length - 1;
      if (!lastScene) {
        runtime.elapsed += delta;
        if (runtime.elapsed >= SCENE_MS) {
          runtime.elapsed = 0;
          applyScene(runtime, runtime.sceneIndex + 1);
        }
      } else {
        runtime.elapsed = Math.min(SCENE_MS, runtime.elapsed + delta);
      }
      updateProgress(runtime);
      updateCount(runtime);
      const finished =
        lastScene && runtime.elapsed >= SCENE_MS;
      if (!finished) engine.frame = window.requestAnimationFrame(tick);
    }

    function startLoop() {
      if (engine.destroyed || engine.paused) return;
      if (engine.frame) return;
      engine.lastTs = performance.now();
      engine.frame = window.requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (engine.frame) window.cancelAnimationFrame(engine.frame);
      engine.frame = null;
    }

    function setPaused(paused) {
      if (engine.paused === paused) return;
      engine.paused = paused;
      const runtime = currentRuntime();
      if (runtime) runtime.el.classList.toggle('is-paused', paused);
      if (paused) {
        stopLoop();
        pauseAudio();
      } else {
        startLoop();
        if (engine.soundOn && runtime && runtime.article.audio) playAudioFor(runtime);
      }
    }

    function togglePause() {
      setPaused(!engine.paused);
    }

    function toggleSound() {
      const runtime = currentRuntime();
      if (!runtime || !runtime.article.audio) return;
      engine.soundOn = !engine.soundOn;
      updateSoundButtons();
      if (engine.soundOn) {
        playAudioFor(runtime);
      } else {
        pauseAudio();
      }
    }

    function setActive(index) {
      if (index < 0 || index >= runtimes.length || index === engine.activeIndex) return;
      const previous = currentRuntime();
      if (previous) {
        previous.el.classList.remove('is-paused');
        applyScene(previous, 0);
      }
      engine.activeIndex = index;
      const runtime = runtimes[index];
      runtime.elapsed = 0;
      applyScene(runtime, 0);
      runtime.el.classList.remove('is-paused');
      engine.paused = false;
      engine.lastTs = performance.now();
      if (engine.soundOn && runtime.article.audio) playAudioFor(runtime);
      else pauseAudio();
      updateSoundButtons();
      onActive(runtime.article, index);
      startLoop();
    }

    function goTo(index) {
      const clamped = Math.max(0, Math.min(runtimes.length - 1, index));
      if (clamped === engine.activeIndex) return;
      setActive(clamped);
      feed.scrollTo({
        top: clamped * feed.clientHeight,
        behavior: reduceMotion() ? 'auto' : 'smooth',
      });
    }

    function onFeedKeydown(event) {
      if (state.route.name !== 'reels') return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('input,textarea,select,[contenteditable="true"]')
      ) {
        return;
      }
      const key = event.key;
      if (['ArrowDown', 'PageDown', 'ArrowRight'].includes(key)) {
        event.preventDefault();
        goTo(engine.activeIndex + 1);
        return;
      }
      if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(key)) {
        event.preventDefault();
        goTo(engine.activeIndex - 1);
        return;
      }
      if (key === 'Home') {
        event.preventDefault();
        goTo(0);
        return;
      }
      if (key === 'End') {
        event.preventDefault();
        goTo(runtimes.length - 1);
        return;
      }
      if (key === ' ' || key === 'Spacebar') {
        if (
          target instanceof Element &&
          target.closest('button,a,input,textarea,select,[contenteditable="true"]')
        ) {
          return;
        }
        event.preventDefault();
        togglePause();
      }
    }

    function onVisibility() {
      if (document.hidden) {
        engine.hiddenPause = !engine.paused;
        if (!engine.paused) setPaused(true);
      } else if (engine.hiddenPause) {
        engine.hiddenPause = false;
        setPaused(false);
      }
    }

    for (const runtime of runtimes) {
      listen(runtime.el, 'click', (event) => {
        if (event.target instanceof Element && event.target.closest('a,button')) return;
        togglePause();
      });
      if (runtime.soundEl) {
        listen(runtime.soundEl, 'click', (event) => {
          event.stopPropagation();
          toggleSound();
        });
      }
    }

    document.querySelectorAll('.reel-index-btn').forEach((button) => {
      listen(button, 'click', () => {
        const index = Number(button.dataset.reelIndex);
        if (Number.isInteger(index)) goTo(index);
      });
    });

    listen(document, 'keydown', onFeedKeydown);
    listen(document, 'visibilitychange', onVisibility);

    engine.observer = new IntersectionObserver(
      (entries) => {
        let best = null;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = Number(entry.target.dataset.reelIndex);
          if (!Number.isInteger(index)) continue;
          if (!best || entry.intersectionRatio > best.ratio) {
            best = { index, ratio: entry.intersectionRatio };
          }
        }
        if (best && best.ratio >= 0.55) setActive(best.index);
      },
      { root: feed, threshold: [0.55, 0.75, 0.95] },
    );

    feed.querySelectorAll('.reel-slide').forEach((slide) => engine.observer.observe(slide));

    const api = {
      destroy() {
        engine.destroyed = true;
        stopLoop();
        pauseAudio();
        if (engine.observer) engine.observer.disconnect();
        for (const remove of engine.listeners) remove();
        engine.listeners = [];
      },
      realign() {
        if (!feed.clientHeight) return;
        feed.scrollTop = Math.max(0, engine.activeIndex) * feed.clientHeight;
      },
      goTo,
      togglePause,
    };

    // Scroll to the requested slide before revealing the active scene.
    const startAt = Math.max(0, Math.min(runtimes.length - 1, initialIndex));
    feed.scrollTop = startAt * feed.clientHeight;
    setActive(startAt);
    if (engine.soundOn) updateSoundButtons();
    return api;
  }

  // ------------------------------------------------------------------ toast

  function showToast(message, options = {}) {
    const host = document.getElementById('toastHost');
    if (!host) return;
    const badge = options.badge || 'Nieuw';
    const timeout = typeof options.timeout === 'number' ? options.timeout : 6000;
    const href = typeof options.href === 'string' ? options.href : '';
    const toast = h('div', { class: `toast${href ? ' is-link' : ''}` });
    toast.append(
      h('span', { class: 'toast-badge', text: badge }),
      h('span', { class: 'toast-text', text: message }),
      h(
        'button',
        { class: 'toast-close', type: 'button', 'aria-label': 'Melding sluiten' },
        icon('close'),
      ),
    );

    let removed = false;
    let timer = 0;
    const remove = () => {
      if (removed) return;
      removed = true;
      window.clearTimeout(timer);
      toast.classList.remove('is-in');
      window.setTimeout(() => toast.remove(), 320);
    };

    toast.querySelector('.toast-close').addEventListener('click', (event) => {
      event.stopPropagation();
      remove();
    });
    if (href) {
      toast.addEventListener('click', () => {
        remove();
        window.location.hash = href;
      });
    }

    const existing = host.querySelectorAll('.toast');
    if (existing.length >= 2) existing[0].remove();
    host.append(toast);
    window.requestAnimationFrame(() => toast.classList.add('is-in'));
    timer = window.setTimeout(remove, timeout);
  }

  // --------------------------------------------------------- global handlers

  function onDocumentClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const scrollButton = target.closest('[data-scroll-feed]');
    if (scrollButton) {
      event.preventDefault();
      const feed = document.getElementById('nieuws');
      if (feed) {
        feed.scrollIntoView({
          behavior: reduceMotion() ? 'auto' : 'smooth',
          block: 'start',
        });
      }
      return;
    }

    const retryButton = target.closest('[data-retry]');
    if (retryButton) {
      event.preventDefault();
      manualRefresh();
    }
  }

  function bindGlobalEvents() {
    window.addEventListener('hashchange', handleHashChange);
    document.addEventListener('click', onDocumentClick);

    const regionButton = document.getElementById('regionBtn');
    if (regionButton) {
      regionButton.addEventListener('click', () => {
        regionButton.setAttribute('aria-expanded', 'false');
        showToast('Eindhoven is de enige regio in deze demo.', {
          badge: 'Regio',
          timeout: 3200,
        });
      });
    }

    const skipLink = document.querySelector('.skip-link');
    if (skipLink) {
      skipLink.addEventListener('click', (event) => {
        event.preventDefault();
        const main = document.getElementById('main');
        if (main) {
          main.focus({ preventScroll: true });
          main.scrollIntoView({ block: 'start' });
        }
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        window.clearTimeout(pollTimer);
        pollTimer = 0;
      } else if (!state.forceMock && !pollTimer) {
        pollOnce();
      }
    });

    window.addEventListener('resize', () => {
      if (state.route.name !== 'reels') return;
      window.cancelAnimationFrame(resizeFrame);
      resizeFrame = window.requestAnimationFrame(() => {
        fitReels();
        if (activeReelEngine) activeReelEngine.realign();
      });
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (state.route.name === 'reels') {
          fitReels();
          if (activeReelEngine) activeReelEngine.realign();
        }
      });
    }
  }

  // ------------------------------------------------------------------- boot

  async function boot() {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    state.forceMock = new URLSearchParams(window.location.search).get('mock') === '1';
    state.route = parseRoute();
    updateNav();
    bindGlobalEvents();

    await loadInitial();
    state.loading = false;
    state.signature = listSignature(state.articles);
    rememberArticles(state.articles);

    render({ resetScroll: true });
    startPolling();

    document.documentElement.setAttribute('data-site-ready', 'true');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
