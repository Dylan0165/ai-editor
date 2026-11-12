import type { Article } from './types'

export const SAMPLE_EINDHOVEN: Article = {
  title: 'Gemeente Eindhoven trekt 2,4 miljoen uit voor wijkcentra',
  body: `De gemeente Eindhoven maakt 2,4 miljoen euro vrij om wijkcentra in de stad te versterken. Het geld gaat naar zeven centra in buurten waar de voorzieningen onder druk staan.

Wethouder Maartje van der Laan (Participatie) maakte het besluit woensdag bekend tijdens een bijeenkomst in het wijkcentrum aan de Boschdijk. Volgens haar is het bedrag een eerste stap en moet er in het voorjaar een structureel plan liggen.

De centra krijgen het geld niet als losse subsidie, maar via een meerjarige afspraak. Buurtorganisaties moeten wel zelf met een plan komen. In de wijken Doornakkers en Woensel-Noord is behoefte aan extra ruimte voor jongerenwerk en taalcursussen.

De oppositie reageert verdeeld. Het CDA noemt het besluit "noodzakelijk maar laat", terwijl de VVD wil dat de gemeente eerst de bestaande exploitatie tegen het licht houdt.`,
  source: 'voorbeeld',
  sourceName: 'RSS · Studio040',
  publishedAt: '14:02',
  url: null,
}

export const SAMPLE_GEORGE_MICHAEL: Article = {
  title: 'Gitaar van George Michael brengt 180.000 pond op',
  body: `Een gitaar van de overleden Britse zanger George Michael heeft bij een veiling 180.000 pond (215.000 euro) opgebracht, meldt de BBC. De gitaar werd gebruikt in de clip van de hit Faith uit 1987.

Er gingen meer dan dertig memorabilia van de zanger onder de hamer bij het Britse veilinghuis Sworders. De persoonlijke spullen, waaronder gesigneerde foto's en albums, brachten in totaal 238.000 pond (285.000 euro) op.

George Michael brak begin jaren 80 door met Wham!, een populair popduo dat hij vormde met Andrew Ridgeley. In 1986 ging het duo uit elkaar en een jaar later scoorde Michael een enorme hit met het nummer Faith op zijn gelijknamige eerste soloalbum.

George Michael overleed in 2016 op 53-jarige leeftijd aan een combinatie van hart- en leverproblemen.`,
  source: 'voorbeeld',
  sourceName: 'RSS · BBC',
  publishedAt: '14:02',
  url: null,
}

export const SAMPLES: { id: string; label: string; hint: string; article: Article }[] = [
  {
    id: 'eindhoven',
    label: 'Wijkcentra Eindhoven',
    hint: 'Politiek · 4 alinea’s',
    article: SAMPLE_EINDHOVEN,
  },
  {
    id: 'george-michael',
    label: 'Gitaar George Michael',
    hint: 'Cultuur · veiling',
    article: SAMPLE_GEORGE_MICHAEL,
  },
]

export const EMPTY_ARTICLE: Article = {
  title: '',
  body: '',
  source: 'plak',
  sourceName: 'geplakt',
  publishedAt: null,
  url: null,
}
