import type { AppModel } from '../lib/app-types'
import { Button, Icon, Kicker } from '../components/ui'

const SECTIONS = [
  { id: 'snelstart', title: 'Snelstart' },
  { id: 'vormen', title: 'De vijf stukken' },
  { id: 'controle', title: 'Controle en goedkeuring' },
  { id: 'publiceren', title: 'Publiceren op de testsite' },
  { id: 'reels', title: 'De reel-feed' },
  { id: 'audio', title: 'Audio met ElevenLabs' },
  { id: 'model', title: 'Model en sleutels' },
  { id: 'opslag', title: 'Opslag en herkomst' },
  { id: 'toetsen', title: 'Toetsen' },
  { id: 'demo', title: 'Demo-tips' },
]

export function Wiki({ app }: { app: AppModel }) {
  return (
    <div className="wiki-view">
      <aside className="wiki-index">
        <Kicker>Wiki</Kicker>
        <h2>
          Zo werkt
          <br />
          AI Editor
        </h2>
        <nav>
          {SECTIONS.map((section, index) => (
            <a key={section.id} href={`#${section.id}`}>
              <span className="mono">{String(index + 1).padStart(2, '0')}</span>
              {section.title}
            </a>
          ))}
        </nav>
        <div className="wiki-index-foot">
          <p>Alles draait lokaal op deze computer. De testsite op poort 8787 hoort bij de app.</p>
          <Button variant="ghost" size="sm" onClick={app.openSite}>
            <Icon name="external" size={12} />
            Open testsite
          </Button>
        </div>
      </aside>

      <article className="wiki-article">
        <header className="wiki-head">
          <Kicker>Handleiding</Kicker>
          <h1>Van één artikel naar vier kanalen, met een mens aan het stuur.</h1>
          <p>
            AI Editor is de redactietool van Studio040. Je plakt een artikel, de tool haalt de kern eruit en maakt
            vijf stukken voor vier kanalen: een pushmelding, vijf bullets, een lange tekst, een Engelse versie en een
            radioscript. Jij
            controleert, keurt goed en publiceert op de testsite. De reel wordt daarna vanzelf gemaakt.
          </p>
        </header>

        <section id="snelstart" className="wiki-section">
          <h2>
            <span className="mono">01</span> Snelstart
          </h2>
          <ol className="wiki-steps">
            <li>
              <strong>Plak een artikel</strong> in de werkbank, of kies een voorbeeld. De titel wordt herkend; de
              blokken (wie, wat, waar, geld, citaat) verschijnen direct.
            </li>
            <li>
              <strong>Maak vier vormen.</strong> De tool stuurt het artikel naar het model en vult push, bullets, diep,
              Engels en het radioscript. Dit duurt een paar seconden; de voortgangsbalk loopt mee.
            </li>
            <li>
              <strong>Lees na en pas aan.</strong> Alles is bewerkbaar. De controles onderaan kijken of namen en
              bedragen uit de bron komen en of de push binnen 200 tekens blijft.
            </li>
            <li>
              <strong>Klaar voor redactie.</strong> Zonder jouw goedkeuring gaat er niets naar buiten. Bij een rode
              controle blijft de knop uit.
            </li>
            <li>
              <strong>Publiceer.</strong> Het artikel staat meteen op de testsite, in het Nederlands en Engels. Daarna
              maakt de tool de reel.
            </li>
          </ol>
        </section>

        <section id="vormen" className="wiki-section">
          <h2>
            <span className="mono">02</span> De vijf stukken
          </h2>
          <div className="wiki-table">
            <div>
              <strong>Pushmelding</strong>
              <p>Maximaal 200 tekens, één of twee zinnen. Voor de app, de nieuwsbrief en sociale kanalen.</p>
            </div>
            <div>
              <strong>Vijf bullets</strong>
              <p>De kern in vijf volledige zinnen. Komt op de site in het blok “In het kort”.</p>
            </div>
            <div>
              <strong>Diep</strong>
              <p>De lange tekst, 120–180 woorden, met de belangrijkste feiten en het citaat.</p>
            </div>
            <div>
              <strong>Engels</strong>
              <p>Voor de internationale inwoners. Namen en bedragen blijven staan; jij leest na.</p>
            </div>
            <div>
              <strong>Radioscript</strong>
              <p>Korte zinnen met tijdcodes, bedragen voluit. Hier hoort de ElevenLabs-stem bij.</p>
            </div>
          </div>
        </section>

        <section id="controle" className="wiki-section">
          <h2>
            <span className="mono">03</span> Controle en goedkeuring
          </h2>
          <p>
            Onder de uitvoer staan zes controles. Ze zijn streng waar het moet: een bedrag dat niet in de bron staat
            is een fout, een onbekende naam is een waarschuwing. De knop <em>Klaar voor redactie</em> weigert zolang
            er een rode controle openstaat. Zo komt de belofte uit de demo — niets naar buiten zonder mens — ook
            echt in de software terecht.
          </p>
          <div className="wiki-callout">
            <Icon name="alert" size={15} />
            <p>
              Pas je iets aan na goedkeuring, dan vervalt de goedkeuring automatisch. Je moet dan opnieuw kijken en
              opnieuw op <em>Klaar voor redactie</em> drukken.
            </p>
          </div>
        </section>

        <section id="publiceren" className="wiki-section">
          <h2>
            <span className="mono">04</span> Publiceren op de testsite
          </h2>
          <p>
            De app start bij het opstarten een kleine webserver op <span className="inline-code">127.0.0.1:8787</span>{' '}
            en opent de testsite automatisch in je browser. Publiceren schrijft het artikel naar{' '}
            <span className="inline-code">articles.json</span>; de site leest dat bestand en werkt binnen enkele
            seconden bij. Herstart je de app, dan staan de artikelen er nog.
          </p>
          <p>
            Op de site zie je het AI-label, de herkomst (bron, model, tijd, controles), de Nederlandse en Engelse
            versie en — als je audio hebt gemaakt — de nieuwslezer. De zwarte balk bovenaan maakt duidelijk dat het
            een testsite is.
          </p>
        </section>

        <section id="reels" className="wiki-section">
          <h2>
            <span className="mono">05</span> De reel-feed
          </h2>
          <p>
            Na het publiceren maakt het model vier korte scènes: een opening, een cijfer, een citaat en een
            afsluiting. De site zet die om in een verticale feed die je als een reel doorscrollt. De reel verschijnt
            vaak een paar seconden later dan het artikel; de status staat in de publicatiebalk.
          </p>
          <p>
            Lukt het model even niet, dan maakt de tool een eenvoudige reel uit de kop, een bedrag en een citaat. De
            feed blijft dus altijd gevuld.
          </p>
        </section>

        <section id="audio" className="wiki-section">
          <h2>
            <span className="mono">06</span> Audio met ElevenLabs
          </h2>
          <p>
            Op het tabblad Audio staat het radioscript met tijdcodes. Met <em>Audio maken</em> stuurt de app de tekst
            naar ElevenLabs en krijg je een mp3 terug. Die wordt opgeslagen bij het artikel en op de testsite
            afgespeeld. De Nederlandse stem “Dylan” staat al klaar; je kunt in Instellingen een andere stem kiezen.
          </p>
          <p className="wiki-note">
            Elke keer opnieuw inspreken kost tekens van je ElevenLabs-tegoed. Het aantal tekens staat naast de knop.
          </p>
        </section>

        <section id="model" className="wiki-section">
          <h2>
            <span className="mono">07</span> Model en sleutels
          </h2>
          <p>
            Standaard gebruikt de app DeepSeek (model <span className="inline-code">deepseek-chat</span>). In
            Instellingen kun je ook een eigen OpenAI-compatibel endpoint opgeven of alles lokaal laten: dan werkt de
            extractieve engine zonder netwerk, maar is de Engelse versie een regelgebaseerd concept.
          </p>
          <p>
            Sleutels worden lokaal opgeslagen in <span className="inline-code">config.json</span> en nooit naar de
            interface teruggestuurd. De app toont alleen of er een sleutel is.
          </p>
        </section>

        <section id="opslag" className="wiki-section">
          <h2>
            <span className="mono">08</span> Opslag en herkomst
          </h2>
          <p>Alles staat in één map, zodat back-uppen en verplaatsen simpel is:</p>
          <pre className="wiki-code">{`%APPDATA%\\nl.studio040.storyblocks\\
  config.json      instellingen en sleutels
  runs.json        herkomst van elke generatie (max. 60)
  articles.json    gepubliceerde artikelen en reels
  site\\            de testsite die de app serveert`}</pre>
          <p>
            In <em>Archief</em> (het klokje rechtsboven) zie je eerdere runs. Klik er een open om precies terug te
            zien welke bron, welk model en welke controles erbij hoorden.
          </p>
        </section>

        <section id="toetsen" className="wiki-section">
          <h2>
            <span className="mono">09</span> Toetsen
          </h2>
          <div className="wiki-keys">
            <div>
              <kbd>Ctrl</kbd>
              <kbd>Enter</kbd>
              <span>Vier vormen maken</span>
            </div>
            <div>
              <kbd>Ctrl</kbd>
              <kbd>Shift</kbd>
              <kbd>Enter</kbd>
              <span>Klaar voor redactie</span>
            </div>
            <div>
              <kbd>Ctrl</kbd>
              <kbd>P</kbd>
              <span>Publiceren (als het goedgekeurd is)</span>
            </div>
            <div>
              <kbd>Esc</kbd>
              <span>Instellingen of archief sluiten</span>
            </div>
          </div>
        </section>

        <section id="demo" className="wiki-section">
          <h2>
            <span className="mono">10</span> Demo-tips
          </h2>
          <ul className="wiki-list">
            <li>Begin met het voorbeeld “Wijkcentra Eindhoven”; dat verhaal heeft een bedrag, een citaat en een duidelijke tegenstelling.</li>
            <li>Laat de controles zien vóór je goedkeurt: dat is het moment waarop de redactie eigenaar wordt van het verhaal.</li>
            <li>Publiceer met de testsite al open op een tweede scherm; de site werkt zichzelf bij.</li>
            <li>Wacht op de reel of scroll vast door de feed; de reel komt vanzelf.</li>
            <li>Speel de audio af via de nieuwslezer op de site of via het Audio-tabblad in de app.</li>
          </ul>
          <div className="wiki-callout success">
            <Icon name="check" size={15} />
            <p>Morgen te demoën: Samenvatten → controleren → Publiceren → Reels → Audio. Alles blijft bewaard na een herstart.</p>
          </div>
        </section>
      </article>
    </div>
  )
}
