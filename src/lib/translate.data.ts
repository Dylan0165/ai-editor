/**
 * Lexicon data for the rule-based Dutch -> English news translator.
 *
 * Everything in this file is plain data (newline/pipe separated rows) so the
 * engine stays readable and the word list stays easy to extend. The engine in
 * `translate.ts` compiles the rows into lookup tables at module load.
 *
 * Row formats
 * -----------
 * NOUNS       nl | en | pluralNl | pluralEn
 *             "nl|en"                      -> both plurals derived by rule
 *             "nl|en|wijken|neighbourhoods"-> explicit
 *             "-" in a plural field        -> no plural for that word
 * VERBS       nl | en | stem | pastSg | pastPl | participle | sep | enSep
 *             "stem" is the first person singular stem (without -en).
 *             "-" -> derive.  pastSg "-" -> weak verb (stem + te/de).
 *             participle "-" -> ge + stem + t/d.
 *             sep     = separable prefix in Dutch ("vrij", "uit elkaar", "-")
 *             enSep   = English particle ("available", "up") or "-" when the
 *                       English verb already contains the meaning.
 * ADJECTIVES  nl | en
 * WORDS       nl | en | pos        (det pron prep conj adv num part other)
 * PHRASES     nl | en
 *             "{lemma}" matches any inflected form of that verb.
 *             "%v" in `en` is replaced by the conjugated English verb.
 *
 * Spelling of the English output is British English (centre, neighbourhood,
 * organisation), matching the Studio040 house style for the English edition.
 */

/* ------------------------------------------------------------------ nouns */

export const NOUNS = `
gemeente|municipality|gemeenten|municipalities
stad|city|steden|cities
dorp|village|dorpen|villages
wijk|neighbourhood|wijken|neighbourhoods
buurt|neighbourhood|buurten|neighbourhoods
stadsdeel|district|stadsdelen|districts
provincie|province|provincies|provinces
overheid|government|overheden|governments
ministerie|ministry|ministeries|ministries
minister|minister|ministers|ministers
staatssecretaris|state secretary|staatssecretarissen|state secretaries
wethouder|alderman|wethouders|aldermen
burgemeester|mayor|burgemeesters|mayors
raad|council|raden|councils
gemeenteraad|municipal council|gemeenteraden|municipal councils
college|executive board|colleges|executive boards
coalitie|coalition|coalities|coalitions
oppositie|opposition|-|-
partij|party|partijen|parties
fractie|group|fracties|groups
politiek|politics|-|-
beleid|policy|-|-
besluit|decision|besluiten|decisions
beslissing|decision|beslissingen|decisions
vergadering|meeting|vergaderingen|meetings
bijeenkomst|meeting|bijeenkomsten|meetings
debat|debate|debatten|debates
verkiezing|election|verkiezingen|elections
stem|vote|stemmen|votes
meerderheid|majority|meerderheden|majorities
minderheid|minority|minderheden|minorities
akkoord|agreement|akkoorden|agreements
afspraak|agreement|afspraken|agreements
plan|plan|plannen|plans
begroting|budget|begrotingen|budgets
budget|budget|budgetten|budgets
subsidie|subsidy|subsidies|subsidies
geld|money|-|-
euro|euro|euro's|euros
pond|pound|ponden|pounds
dollar|dollar|dollars|dollars
cent|cent|centen|cents
bedrag|amount|bedragen|amounts
kosten|costs|-|-
prijs|price|prijzen|prices
uitgave|expense|uitgaven|expenses
inkomsten|income|-|-
investering|investment|investeringen|investments
project|project|projecten|projects
organisatie|organisation|organisaties|organisations
buurtorganisatie|neighbourhood organisation|buurtorganisaties|neighbourhood organisations
instelling|institution|instellingen|institutions
stichting|foundation|stichtingen|foundations
vereniging|association|verenigingen|associations
bedrijf|company|bedrijven|companies
ondernemer|entrepreneur|ondernemers|entrepreneurs
werkgever|employer|werkgevers|employers
werknemer|employee|werknemers|employees
winkel|shop|winkels|shops
markt|market|markten|markets
restaurant|restaurant|restaurants|restaurants
café|pub|cafés|pubs
school|school|scholen|schools
universiteit|university|universiteiten|universities
opleiding|course|opleidingen|courses
cursus|course|cursussen|courses
taalcursus|language course|taalcursussen|language courses
onderwijs|education|-|-
leerling|pupil|leerlingen|pupils
student|student|studenten|students
leraar|teacher|leraren|teachers
docent|teacher|docenten|teachers
zorg|care|-|-
gezondheid|health|-|-
ziekenhuis|hospital|ziekenhuizen|hospitals
huisarts|GP|huisartsen|GPs
patiënt|patient|patiënten|patients
opvang|shelter|-|-
jeugdzorg|youth care|-|-
welzijn|wellbeing|-|-
jongerenwerk|youth work|-|-
jongere|young person|jongeren|young people
jongeren|young people|-|-
kind|child|kinderen|children
jeugd|youth|-|-
inwoner|resident|inwoners|residents
bewoner|resident|bewoners|residents
buurtbewoner|local resident|buurtbewoners|local residents
mens|person|mensen|people
persoon|person|personen|people
familie|family|families|families
vader|father|vaders|fathers
moeder|mother|moeders|mothers
zoon|son|zonen|sons
dochter|daughter|dochters|daughters
man|man|mannen|men
vrouw|woman|vrouwen|women
jongen|boy|jongens|boys
meisje|girl|meisjes|girls
naam|name|namen|names
leeftijd|age|leeftijden|ages
jaar|year|jaren|years
maand|month|maanden|months
week|week|weken|weeks
dag|day|dagen|days
uur|hour|uren|hours
minuut|minute|minuten|minutes
moment|moment|momenten|moments
tijd|time|tijden|times
periode|period|periodes|periods
datum|date|datums|dates
ochtend|morning|ochtenden|mornings
middag|afternoon|middagen|afternoons
avond|evening|avonden|evenings
nacht|night|nachten|nights
voorjaar|spring|-|-
zomer|summer|-|-
najaar|autumn|-|-
herfst|autumn|-|-
winter|winter|-|-
weekend|weekend|weekenden|weekends
werk|work|-|-
baan|job|banen|jobs
arbeidsmarkt|labour market|-|-
salaris|salary|salarissen|salaries
uitkering|benefit|uitkeringen|benefits
pensioen|pension|pensioenen|pensions
huur|rent|-|-
woning|home|woningen|homes
woningbouw|housing construction|-|-
huis|house|huizen|houses
huurwoning|rented home|huurwoningen|rented homes
appartement|flat|appartementen|flats
buurthuis|community centre|buurthuizen|community centres
wijkcentrum|community centre|wijkcentra|community centres
centrum|centre|centra|centres
ruimte|space|ruimtes|spaces
gebouw|building|gebouwen|buildings
zaal|hall|zalen|halls
locatie|location|locaties|locations
plek|place|plekken|places
plaats|place|plaatsen|places
straat|street|straten|streets
weg|road|wegen|roads
plein|square|pleinen|squares
park|park|parken|parks
tuin|garden|tuinen|gardens
verkeer|traffic|-|-
auto|car|auto's|cars
fiets|bicycle|fietsen|bicycles
trein|train|treinen|trains
bus|bus|bussen|buses
vervoer|transport|-|-
station|station|stations|stations
luchtvaart|aviation|-|-
vliegtuig|aircraft|vliegtuigen|aircraft
veiligheid|safety|-|-
politie|police|-|-
agent|officer|agenten|officers
recherche|detective branch|-|-
brandweer|fire brigade|-|-
ambulance|ambulance|ambulances|ambulances
hulpdienst|emergency service|hulpdiensten|emergency services
melding|report|meldingen|reports
ongeval|accident|ongevallen|accidents
ongeluk|accident|ongelukken|accidents
brand|fire|branden|fires
inbraak|burglary|inbraken|burglaries
diefstal|theft|diefstallen|thefts
overval|robbery|overvallen|robberies
gewonde|injured person|gewonden|injured people
klacht|complaint|klachten|complaints
koploper|leader|koplopers|leaders
verdachte|suspect|verdachten|suspects
dader|perpetrator|daders|perpetrators
slachtoffer|victim|slachtoffers|victims
misdaad|crime|misdaden|crimes
criminaliteit|crime|-|-
onderzoek|investigation|onderzoeken|investigations
zaak|case|zaken|cases
rechtbank|court|rechtbanken|courts
rechter|judge|rechters|judges
officier|prosecutor|officieren|prosecutors
justitie|justice|-|-
gevangenis|prison|gevangenissen|prisons
straf|sentence|straffen|sentences
boete|fine|boetes|fines
aanklacht|charge|aanklachten|charges
advocaat|lawyer|advocaten|lawyers
uitspraak|ruling|uitspraken|rulings
vonnis|verdict|vonnissen|verdicts
raadsman|lawyer|raadslieden|lawyers
sport|sport|-|-
wedstrijd|match|wedstrijden|matches
team|team|teams|teams
club|club|clubs|clubs
speler|player|spelers|players
trainer|coach|trainers|coaches
coach|coach|coaches|coaches
doelpunt|goal|doelpunten|goals
competitie|competition|competities|competitions
kampioen|champion|kampioenen|champions
titel|title|titels|titles
seizoen|season|seizoenen|seasons
finale|final|finales|finals
overwinning|victory|overwinningen|victories
nederlaag|defeat|nederlagen|defeats
gelijkspel|draw|gelijkspelen|draws
sportclub|sports club|sportclubs|sports clubs
voetbal|football|-|-
voetballer|footballer|voetballers|footballers
kunst|art|-|-
cultuur|culture|-|-
muziek|music|-|-
muzikant|musician|muzikanten|musicians
zanger|singer|zangers|singers
zangeres|singer|zangeressen|singers
band|band|bands|bands
duo|duo|duo's|duos
album|album|albums|albums
nummer|song|nummers|songs
hit|hit|hits|hits
lied|song|liederen|songs
concert|concert|concerten|concerts
festival|festival|festivals|festivals
voorstelling|performance|voorstellingen|performances
tentoonstelling|exhibition|tentoonstellingen|exhibitions
museum|museum|musea|museums
theater|theatre|theaters|theatres
bioscoop|cinema|bioscopen|cinemas
film|film|films|films
clip|video|clips|videos
boek|book|boeken|books
schrijver|writer|schrijvers|writers
kunstenaar|artist|kunstenaars|artists
veiling|auction|veilingen|auctions
veilinghuis|auction house|veilinghuizen|auction houses
verzameling|collection|verzamelingen|collections
exemplaar|copy|exemplaren|copies
gitaar|guitar|gitaren|guitars
instrument|instrument|instrumenten|instruments
foto|photo|foto's|photos
memorabilia|memorabilia|-|-
spullen|items|-|-
stap|step|stappen|steps
punt|point|punten|points
graad|degree|graden|degrees
afkorting|abbreviation|afkortingen|abbreviations
voorziening|facility|voorzieningen|facilities
exploitatie|operation|exploitaties|operations
pop|pop|pops|pops
solo|solo|-|-
popduo|pop duo|popduo's|pop duos
soloalbum|solo album|soloalbums|solo albums
herinnering|memory|herinneringen|memories
nalatenschap|estate|-|-
overlijden|death|-|-
dood|death|-|-
leven|life|levens|lives
ziekte|illness|ziektes|illnesses
probleem|problem|problemen|problems
hartprobleem|heart problem|hartproblemen|heart problems
leverprobleem|liver problem|leverproblemen|liver problems
combinatie|combination|combinaties|combinations
hart|heart|harten|hearts
lever|liver|levers|livers
lichaam|body|lichamen|bodies
gezondheidszorg|healthcare|-|-
behandeling|treatment|behandelingen|treatments
medicijn|medicine|medicijnen|medicines
virus|virus|virussen|viruses
infectie|infection|infecties|infections
pandemie|pandemic|pandemieën|pandemics
maatregel|measure|maatregelen|measures
regel|rule|regels|rules
wet|law|wetten|laws
wetgeving|legislation|-|-
verbod|ban|verboden|bans
vergunning|permit|vergunningen|permits
toestemming|permission|-|-
controle|inspection|controles|inspections
toezicht|supervision|-|-
handhaving|enforcement|-|-
ramp|disaster|rampen|disasters
crisis|crisis|crises|crises
nood|emergency|-|-
hulp|help|-|-
vrijwilliger|volunteer|vrijwilligers|volunteers
initiatief|initiative|initiatieven|initiatives
idee|idea|ideeën|ideas
wens|wish|wensen|wishes
behoefte|need|behoeften|needs
vraag|demand|vragen|demands
antwoord|answer|antwoorden|answers
kans|chance|kansen|chances
mogelijkheid|possibility|mogelijkheden|possibilities
oplossing|solution|oplossingen|solutions
resultaat|result|resultaten|results
gevolg|consequence|gevolgen|consequences
oorzaak|cause|oorzaken|causes
effect|effect|effecten|effects
ontwikkeling|development|ontwikkelingen|developments
verandering|change|veranderingen|changes
groei|growth|-|-
daling|fall|dalingen|falls
stijging|rise|stijgingen|rises
toename|increase|toenames|increases
afname|decrease|afnames|decreases
aantal|number|aantallen|numbers
deel|part|delen|parts
helft|half|helften|halves
kwart|quarter|kwarten|quarters
procent|percent|-|-
percentage|percentage|percentages|percentages
getal|number|getallen|numbers
cijfer|figure|cijfers|figures
informatie|information|-|-
bericht|report|berichten|reports
nieuws|news|-|-
krant|newspaper|kranten|newspapers
journalist|journalist|journalisten|journalists
redactie|editorial team|redacties|editorial teams
interview|interview|interviews|interviews
reactie|reaction|reacties|reactions
verklaring|statement|verklaringen|statements
woord|word|woorden|words
gesprek|conversation|gesprekken|conversations
overleg|consultation|overleggen|consultations
contract|contract|contracten|contracts
samenwerking|cooperation|samenwerkingen|cooperations
steun|support|-|-
kritiek|criticism|-|-
protest|protest|protesten|protests
actie|action|acties|actions
campagne|campaign|campagnes|campaigns
discussie|discussion|discussies|discussions
verschil|difference|verschillen|differences
voorbeeld|example|voorbeelden|examples
ervaring|experience|ervaringen|experiences
kennis|knowledge|-|-
vaardigheid|skill|vaardigheden|skills
talent|talent|talenten|talents
prestatie|performance|prestaties|performances
succes|success|successen|successes
fout|mistake|fouten|mistakes
risico|risk|risico's|risks
gevaar|danger|-|-
kwaliteit|quality|kwaliteiten|qualities
groep|group|groepen|groups
samenleving|society|samenlevingen|societies
gemeenschap|community|gemeenschappen|communities
identiteit|identity|identiteiten|identities
traditie|tradition|tradities|traditions
geschiedenis|history|-|-
toekomst|future|-|-
verleden|past|-|-
begin|start|-|-
einde|end|-|-
vervolg|follow-up|-|-
kader|framework|kaders|frameworks
gebied|area|gebieden|areas
regio|region|regio's|regions
omgeving|surroundings|-|-
natuur|nature|-|-
milieu|environment|-|-
klimaat|climate|-|-
energie|energy|-|-
duurzaamheid|sustainability|-|-
afval|waste|-|-
water|water|-|-
lucht|air|-|-
boom|tree|bomen|trees
dier|animal|dieren|animals
voedsel|food|-|-
landbouw|agriculture|-|-
boer|farmer|boeren|farmers
bouw|construction|-|-
kantoor|office|kantoren|offices
fabriek|factory|fabrieken|factories
productie|production|-|-
handel|trade|-|-
economie|economy|-|-
financiën|finances|-|-
bank|bank|banken|banks
verzekering|insurance|verzekeringen|insurances
belasting|tax|belastingen|taxes
schuld|debt|schulden|debts
winst|profit|-|-
verlies|loss|verliezen|losses
omzet|revenue|-|-
klant|customer|klanten|customers
personeel|staff|-|-
directeur|director|directeuren|directors
bestuur|board|besturen|boards
voorzitter|chair|voorzitters|chairs
lid|member|leden|members
verantwoordelijkheid|responsibility|verantwoordelijkheden|responsibilities
taak|task|taken|tasks
rol|role|rollen|roles
functie|position|functies|positions
toestand|situation|toestanden|situations
situatie|situation|situaties|situations
positie|position|posities|positions
belang|interest|belangen|interests
doel|goal|doelen|goals
middel|means|middelen|means
manier|way|manieren|ways
wijze|way|wijzen|ways
vorm|form|vormen|forms
type|type|types|types
soort|kind|soorten|kinds
stuk|piece|stukken|pieces
lijst|list|lijsten|lists
serie|series|series|series
reeks|series|reeksen|series
geheel|whole|-|-
totaal|total|-|-
overzicht|overview|overzichten|overviews
rapport|report|rapporten|reports
advies|advice|adviezen|advice
voorstel|proposal|voorstellen|proposals
programma|programme|programma's|programmes
evenement|event|evenementen|events
feest|party|feesten|parties
viering|celebration|vieringen|celebrations
jubileum|anniversary|jubilea|anniversaries
verjaardag|birthday|verjaardagen|birthdays
onderneming|business|ondernemingen|businesses
medewerker|employee|medewerkers|employees
deelnemer|participant|deelnemers|participants
bezoeker|visitor|bezoekers|visitors
gast|guest|gasten|guests
publiek|public|-|-
sfeer|atmosphere|-|-
geluid|sound|-|-
licht|light|-|-
beeld|image|beelden|images
scherm|screen|schermen|screens
telefoon|phone|telefoons|phones
internet|internet|-|-
computer|computer|computers|computers
technologie|technology|-|-
data|data|-|-
systeem|system|systemen|systems
netwerk|network|netwerken|networks
verbinding|connection|verbindingen|connections
storing|fault|storingen|faults
stroom|power|-|-
gas|gas|-|-
prijsverschil|price difference|prijsverschillen|price differences
huurprijs|rent|huurprijzen|rents
koopwoning|owner-occupied home|koopwoningen|owner-occupied homes
leefbaarheid|liveability|-|-
veiligheid|safety|-|-
buurtcentrum|community centre|buurtcentra|community centres
jongerencentrum|youth centre|jongerencentra|youth centres
speeltuin|playground|speeltuinen|playgrounds
sportveld|sports field|sportvelden|sports fields
kinderopvang|childcare|-|-
basisschool|primary school|basisscholen|primary schools
middelbare school|secondary school|middelbare scholen|secondary schools
naschools|after-school|-|-
huiswerk|homework|-|-
les|lesson|lessen|lessons
lesprogramma|teaching programme|lesprogramma's|teaching programmes
bibliotheek|library|bibliotheken|libraries
zwembad|swimming pool|zwembaden|swimming pools
verenigingsleven|club life|-|-
vrijwilligerswerk|volunteering|-|-
mantelzorg|informal care|-|-
wijkagent|community officer|wijkagenten|community officers
buurtpreventie|neighbourhood watch|-|-
overlast|nuisance|-|-
geluidsoverlast|noise nuisance|-|-
hangjongere|loitering youth|hangjongeren|loitering youths
jongerenoverlast|youth nuisance|-|-
handhaving|enforcement|-|-
boa|community officer|boa's|community officers
toezichthouder|supervisor|toezichthouders|supervisors
vergadering|meeting|vergaderingen|meetings
inspraak|public consultation|-|-
participatie|participation|-|-
participatietraject|participation process|participatietrajecten|participation processes
bewonersavond|residents evening|bewonersavonden|residents evenings
klankbordgroep|focus group|klankbordgroepen|focus groups
wijkraad|neighbourhood council|wijkraden|neighbourhood councils
dorpsraad|village council|dorpsraden|village councils
`;

/* ------------------------------------------------------------------ verbs */

export const VERBS = `
zijn|be|-|was|waren|geweest|-|-
hebben|have|heb|had|hadden|gehad|-|-
worden|become|word|werd|werden|geworden|-|-
blijven|stay|blijf|bleef|bleven|gebleven|-|-
gaan|go|ga|ging|gingen|gegaan|-|-
komen|come|kom|kwam|kwamen|gekomen|-|-
kunnen|can|kan|kon|konden|gekund|-|-
moeten|must|moet|moest|moesten|gemoeten|-|-
mogen|may|mag|mocht|mochten|gemogen|-|-
willen|want|wil|wilde|wilden|gewild|-|-
zullen|will|zal|zou|zouden|-|-|-
weten|know|weet|wist|wisten|geweten|-|-
zien|see|zie|zag|zagen|gezien|-|-
doen|do|doe|deed|deden|gedaan|-|-
zeggen|say|zeg|zei|zeiden|gezegd|-|-
maken|make|maak|maakte|maakten|gemaakt|-|-
nemen|take|neem|nam|namen|genomen|-|-
geven|give|geef|gaf|gaven|gegeven|-|-
vinden|find|vind|vond|vonden|gevonden|-|-
denken|think|denk|dacht|dachten|gedacht|-|-
spreken|speak|spreek|sprak|spraken|gesproken|-|-
schrijven|write|schrijf|schreef|schreven|geschreven|-|-
lezen|read|lees|las|lazen|gelezen|-|-
werken|work|werk|werkte|werkten|gewerkt|-|-
spelen|play|speel|speelde|speelden|gespeeld|-|-
wonen|live|woon|woonde|woonden|gewoond|-|-
leven|live|leef|leefde|leefden|geleefd|-|-
lopen|walk|loop|liep|liepen|gelopen|-|-
rijden|drive|rijd|reed|reden|gereden|-|-
vliegen|fly|vlieg|vloog|vlogen|gevlogen|-|-
vallen|fall|val|viel|vielen|gevallen|-|-
staan|stand|sta|stond|stonden|gestaan|-|-
liggen|lie|lig|lag|lagen|gelegen|-|-
zitten|sit|zit|zat|zaten|gezeten|-|-
hangen|hang|hang|hing|hingen|gehangen|-|-
houden|keep|houd|hield|hielden|gehouden|-|-
krijgen|get|krijg|kreeg|kregen|gekregen|-|-
brengen|bring|breng|bracht|brachten|gebracht|-|-
halen|fetch|haal|haalde|haalden|gehaald|-|-
sturen|send|stuur|stuurde|stuurden|gestuurd|-|-
zetten|put|zet|zette|zetten|gezet|-|-
stellen|set|stel|stelde|stelden|gesteld|-|-
voeren|conduct|voer|voerde|voerden|gevoerd|-|-
trekken|pull|trek|trok|trokken|getrokken|-|-
duwen|push|duw|duwde|duwden|geduwd|-|-
bouwen|build|bouw|bouwde|bouwden|gebouwd|-|-
slopen|demolish|sloop|sloopte|sloopten|gesloopt|-|-
kopen|buy|koop|kocht|kochten|gekocht|-|-
verkopen|sell|verkoop|verkocht|verkochten|verkocht|-|-
betalen|pay|betaal|betaalde|betaalden|betaald|-|-
besteden|spend|besteed|besteedde|besteedden|besteed|-|-
investeren|invest|investeer|investeerde|investeerden|geïnvesteerd|-|-
kosten|cost|kost|kostte|kostten|gekost|-|-
verdienen|earn|verdien|verdiende|verdienden|verdiend|-|-
sparen|save|spaar|spaarde|spaarden|gespaard|-|-
lenen|borrow|leen|leende|leenden|geleend|-|-
starten|start|start|startte|startten|gestart|-|-
beginnen|begin|begin|begon|begonnen|begonnen|-|-
stoppen|stop|stop|stopte|stopten|gestopt|-|-
eindigen|end|eindig|eindigde|eindigden|geëindigd|-|-
openen|open|open|opende|openden|geopend|-|-
sluiten|close|sluit|sloot|sloten|gesloten|-|-
groeien|grow|groei|groeide|groeiden|gegroeid|-|-
dalen|fall|daal|daalde|daalden|gedaald|-|-
stijgen|rise|stijg|steeg|stegen|gestegen|-|-
toenemen|increase|neem|nam|namen|genomen|toe|-
afnemen|decrease|neem|nam|namen|genomen|af|-
uitbreiden|expand|breid|breidde|breidden|uitgebreid|uit|-
versterken|strengthen|versterk|versterkte|versterkten|versterkt|-|-
verzwakken|weaken|verzwak|verzwakte|verzwakten|verzwakt|-|-
verbeteren|improve|verbeter|verbeterde|verbeterden|verbeterd|-|-
verslechteren|deteriorate|verslechter|verslechterde|verslechterden|verslechterd|-|-
veranderen|change|verander|veranderde|veranderden|veranderd|-|-
ontwikkelen|develop|ontwikkel|ontwikkelde|ontwikkelden|ontwikkeld|-|-
realiseren|realise|realiseer|realiseerde|realiseerden|gerealiseerd|-|-
organiseren|organise|organiseer|organiseerde|organiseerden|georganiseerd|-|-
regelen|arrange|regel|regelde|regelden|geregeld|-|-
besluiten|decide|besluit|besloot|besloten|besloten|-|-
beslissen|decide|beslis|besliste|beslisten|beslist|-|-
kiezen|choose|kies|koos|kozen|gekozen|-|-
stemmen|vote|stem|stemde|stemden|gestemd|-|-
overleggen|consult|overleg|overlegde|overlegden|overlegd|-|-
praten|talk|praat|praatte|praatten|gepraat|-|-
melden|report|meld|meldde|meldden|gemeld|-|-
berichten|report|bericht|berichtte|berichtten|bericht|-|-
aankondigen|announce|kondig|kondigde|kondigden|gekondigd|aan|-
bekendmaken|announce|maak|maakte|maakten|gemaakt|bekend|-
vrijmaken|make|maak|maakte|maakten|gemaakt|vrij|available
gebruiken|use|gebruik|gebruikte|gebruikten|gebruikt|-|-
uitrukken|turn out|ruk|rukte|rukten|gerukt|uit|-
rukken|pull|ruk|rukte|rukten|gerukt|-|-
veroordelen|sentence|veroordeel|veroordeelde|veroordeelden|veroordeeld|-|-
aanhouden|arrest|houd|hield|hielden|gehouden|aan|-
duren|last|duur|duurde|duurden|geduurd|-|-
opleggen|impose|leg|legde|legden|gelegd|op|-
opbrengen|raise|breng|bracht|brachten|gebracht|op|-
inzetten|deploy|zet|zette|zetten|gezet|in|-
uittrekken|allocate|trek|trok|trokken|getrokken|uit|-
uitgeven|publish|geef|gaf|gaven|gegeven|uit|-
uitkomen|be released|kom|kwam|kwamen|gekomen|uit|-
plaatsvinden|take place|vind|vond|vonden|gevonden|plaats|-
deelnemen|take part|neem|nam|namen|genomen|deel|-
toepassen|apply|pas|paste|pasten|gepast|toe|-
aanpakken|tackle|pak|pakte|pakten|gepakt|aan|-
oppakken|pick up|pak|pakte|pakten|gepakt|op|up
doorbreken|break|brek|brak|braken|gebroken|door|through
doorgaan|continue|ga|ging|gingen|gegaan|door|-
doorlopen|continue|loop|liep|liepen|gelopen|door|-
doorkomen|get through|kom|kwam|kwamen|gekomen|door|-
bedragen|amount to|bedraag|bedroeg|bedroegen|bedragen|-|-
terugkeren|return|keer|keerde|keerden|gekeerd|terug|-
terugbrengen|reduce|breng|bracht|brachten|gebracht|terug|-
toevoegen|add|voeg|voegde|voegden|toegevoegd|toe|-
toestaan|allow|sta|stond|stonden|gestaan|toe|-
toezeggen|promise|zeg|zei|zeiden|gezegd|toe|-
tegengaan|counter|ga|ging|gingen|gegaan|tegen|-
tegenhouden|stop|houd|hield|hielden|gehouden|tegen|-
tegenkomen|encounter|kom|kwam|kwamen|gekomen|tegen|-
tegenvallen|disappoint|val|viel|vielen|gevallen|tegen|-
tegen het licht houden|scrutinize|houd|hield|hielden|gehouden|tegen het licht|-
samenwerken|cooperate|werk|werkte|werkten|gewerkt|samen|-
meewerken|cooperate|werk|werkte|werkten|gewerkt|mee|-
instemmen|agree|stem|stemde|stemden|gestemd|in|-
protesteren|protest|protesteer|protesteerde|protesteerden|geprotesteerd|-|-
samenkomen|meet|kom|kwam|kwamen|gekomen|samen|-
samenstellen|compose|stel|stelde|stelden|gesteld|samen|-
aannemen|adopt|neem|nam|namen|genomen|aan|-
afspreken|agree|spreek|sprak|spraken|gesproken|af|-
afronden|complete|rond|rondde|rondden|gerond|af|-
afwijzen|reject|wijs|wees|wezen|gewezen|af|-
goedkeuren|approve|keur|keurde|keurden|gekeurd|goed|-
uit elkaar gaan|break|ga|ging|gingen|gegaan|uit elkaar|up
uit elkaar vallen|fall apart|val|viel|vielen|gevallen|uit elkaar|apart
zoeken|search|zoek|zocht|zochten|gezocht|-|-
vragen|ask|vraag|vroeg|vroegen|gevraagd|-|-
beantwoorden|answer|beantwoord|beantwoordde|beantwoordden|beantwoord|-|-
antwoorden|answer|antwoord|antwoordde|antwoordden|geantwoord|-|-
bellen|call|bel|belde|belden|gebeld|-|-
ontvangen|receive|ontvang|ontving|ontvingen|ontvangen|-|-
leveren|deliver|lever|leverde|leverden|geleverd|-|-
bezorgen|deliver|bezorg|bezorgde|bezorgden|bezorgd|-|-
helpen|help|help|hielp|hielpen|geholpen|-|-
ondersteunen|support|ondersteun|ondersteunde|ondersteunden|ondersteund|-|-
steunen|support|steun|steunde|steunden|gesteund|-|-
dragen|carry|draag|droeg|droegen|gedragen|-|-
tillen|lift|til|tilde|tilden|getild|-|-
bewaren|keep|bewaar|bewaarde|bewaarden|bewaard|-|-
bewaken|guard|bewaak|bewaakte|bewaakten|bewaakt|-|-
beveiligen|secure|beveilig|beveiligde|beveiligden|beveiligd|-|-
beschermen|protect|bescherm|beschermde|beschermden|beschermd|-|-
redden|save|red|redde|redden|gered|-|-
onderzoeken|investigate|onderzoek|onderzocht|onderzochten|onderzocht|-|-
controleren|check|controleer|controleerde|controleerden|gecontroleerd|-|-
inspecteren|inspect|inspecteer|inspecteerde|inspecteerden|geïnspecteerd|-|-
meten|measure|meet|mat|maten|gemeten|-|-
tellen|count|tel|telde|telden|geteld|-|-
rekenen|calculate|reken|rekende|rekenden|gerekend|-|-
berekenen|calculate|bereken|berekende|berekenden|berekend|-|-
schatten|estimate|schat|schatte|schatten|geschat|-|-
voorspellen|predict|voorspel|voorspelde|voorspelden|voorspeld|-|-
verwachten|expect|verwacht|verwachtte|verwachtten|verwacht|-|-
hopen|hope|hoop|hoopte|hoopten|gehoopt|-|-
vrezen|fear|vrees|vreesde|vreesden|gevreesd|-|-
geloven|believe|geloof|geloofde|geloofden|geloofd|-|-
twijfelen|doubt|twijfel|twijfelde|twijfelden|getwijfeld|-|-
begrijpen|understand|begrijp|begreep|begrepen|begrepen|-|-
snappen|understand|snap|snapte|snapten|gesnapt|-|-
leren|learn|leer|leerde|leerden|geleerd|-|-
studeren|study|studeer|studeerde|studeerden|gestudeerd|-|-
functioneren|function|functioneer|functioneerde|functioneerden|gefunctioneerd|-|-
presteren|perform|presteer|presteerde|presteerden|gepresteerd|-|-
slagen|succeed|slaag|slaagde|slaagden|geslaagd|-|-
falen|fail|faal|faalde|faalden|gefaald|-|-
mislukken|fail|misluk|mislukte|mislukten|mislukt|-|-
winnen|win|win|won|wonnen|gewonnen|-|-
verliezen|lose|verlies|verloor|verloren|verloren|-|-
scoren|score|scoor|scoorde|scoorden|gescoord|-|-
trainen|train|train|trainde|trainden|getraind|-|-
coachen|coach|coach|coachte|coachten|gecoacht|-|-
zwemmen|swim|zwem|zwom|zwommen|gezwommen|-|-
fietsen|cycle|fiets|fietste|fietsten|gefietst|-|-
wandelen|walk|wandel|wandelde|wandelden|gewandeld|-|-
reizen|travel|reis|reisde|reisden|gereisd|-|-
vertrekken|leave|vertrek|vertrok|vertrokken|vertrokken|-|-
aankomen|arrive|kom|kwam|kwamen|gekomen|aan|-
verhuizen|move house|verhuis|verhuisde|verhuisden|verhuisd|-|-
huren|rent|huur|huurde|huurden|gehuurd|-|-
renoveren|renovate|renoveer|renoveerde|renoveerden|gerenoveerd|-|-
verbouwen|renovate|verbouw|verbouwde|verbouwden|verbouwd|-|-
inrichten|furnish|inricht|richtte|richtten|ingericht|in|-
richten|focus|richt|richtte|richtten|gericht|-|-
oprichten|found|richt|richtte|richtten|gericht|op|-
overleven|survive|overleef|overleefde|overleefden|overleefd|-|-
sterven|die|sterf|stierf|stierven|gestorven|-|-
overlijden|die|overlijd|overleed|overleden|overleden|-|-
gebeuren|happen|gebeur|gebeurde|gebeurden|gebeurd|-|-
bestaan|exist|bestaat|bestond|bestonden|bestaan|-|-
ontstaan|arise|ontsta|ontstond|ontstonden|ontstaan|-|-
verdwijnen|disappear|verdwijn|verdween|verdwenen|verdwenen|-|-
verschijnen|appear|verschijn|verscheen|verschenen|verschenen|-|-
reageren|react|reageer|reageerde|reageerden|gereageerd|-|-
noemen|call|noem|noemde|noemden|genoemd|-|-
heten|be called|heet|heette|heetten|geheten|-|-
vormen|form|vorm|vormde|vormden|gevormd|-|-
bevatten|contain|bevat|bevatte|bevatten|bevat|-|-
horen|hear|hoor|hoorde|hoorden|gehoord|-|-
luisteren|listen|luister|luisterde|luisterden|geluisterd|-|-
kijken|look|kijk|keek|keken|gekeken|-|-
tonen|show|toon|toonde|toonden|getoond|-|-
laten|let|laat|liet|lieten|gelaten|-|-
toelaten|allow|laat|liet|lieten|gelaten|toe|-
proberen|try|probeer|probeerde|probeerden|geprobeerd|-|-
trachten|try|tracht|trachtte|trachtten|getracht|-|-
weigeren|refuse|weiger|weigerde|weigerden|geweigerd|-|-
accepteren|accept|accepteer|accepteerde|accepteerden|geaccepteerd|-|-
erkennen|acknowledge|erken|erkende|erkenden|erkend|-|-
toegeven|admit|geef|gaf|gaven|gegeven|toe|-
ontkennen|deny|ontken|ontkende|ontkenden|ontkend|-|-
waarschuwen|warn|waarschuw|waarschuwde|waarschuwden|gewaarschuwd|-|-
informeren|inform|informeer|informeerde|informeerden|geïnformeerd|-|-
communiceren|communicate|communiceer|communiceerde|communiceerden|gecommuniceerd|-|-
adviseren|advise|adviseer|adviseerde|adviseerden|geadviseerd|-|-
eisen|demand|eis|eiste|eisten|geëist|-|-
verzoeken|request|verzoek|verzocht|verzochten|verzocht|-|-
indienen|submit|dien|diende|dienden|gediend|in|-
opstellen|draw up|stel|stelde|stelden|gesteld|op|-
opnemen|include|neem|nam|namen|genomen|op|-
overnemen|take over|neem|nam|namen|genomen|over|over
opvolgen|follow up|volg|volgde|volgden|gevolgd|op|-
uitvoeren|carry out|voer|voerde|voerden|gevoerd|uit|-
invoeren|introduce|voer|voerde|voerden|gevoerd|in|-
doorvoeren|implement|voer|voerde|voerden|gevoerd|door|-
verhogen|raise|verhoog|verhoogde|verhoogden|verhoogd|-|-
verlagen|lower|verlaag|verlaagde|verlaagden|verlaagd|-|-
aanpassen|adjust|pas|paste|pasten|gepast|aan|-
wijzigen|amend|wijzig|wijzigde|wijzigden|gewijzigd|-|-
herstellen|repair|herstel|herstelde|herstelden|hersteld|-|-
oplossen|solve|oplos|oploste|oplosten|opgelost|-|-
voorkomen|prevent|voorkom|voorkwam|voorkwamen|voorkomen|-|-
vermijden|avoid|vermijd|vermeed|vermeden|vermeden|-|-
beperken|limit|beperk|beperkte|beperkten|beperkt|-|-
opleiden|train|leid|leidde|leidden|opgeleid|op|-
delen|share|deel|deelde|deelden|gedeeld|-|-
verdelen|distribute|verdeel|verdeelde|verdeelden|verdeeld|-|-
toewijzen|allocate|wijs|wees|wezen|gewezen|toe|-
uitnodigen|invite|nodig|nodigde|nodigden|uitgenodigd|uit|-
uitwisselen|exchange|wissel|wisselde|wisselden|uitgewisseld|uit|-
opruimen|clean up|ruim|ruimde|ruimden|opgeruimd|op|-
raken|affect|raak|raakte|raakten|geraakt|-|-
regenen|rain|regen|regende|regenden|geregend|-|-
gieten|pour|giet|goot|goten|gegoten|-|-
doorlopen|continue|loop|liep|liepen|gelopen|door|-
voortzetten|continue|zet|zette|zetten|gezet|voort|-
besteden|spend|besteed|besteedde|besteedden|besteed|-|-
`;

/* ------------------------------------------------------------- adjectives */

export const ADJECTIVES = `
groot|big
klein|small
nieuw|new
oud|old
jong|young
lang|long
kort|short
hoog|high
laag|low
goed|good
slecht|bad
mooi|beautiful
lelijk|ugly
belangrijk|important
moeilijk|difficult
makkelijk|easy
duidelijk|clear
onduidelijk|unclear
mogelijk|possible
onmogelijk|impossible
nodig|necessary
noodzakelijk|necessary
voldoende|sufficient
onvoldoende|insufficient
extra|extra
structureel|structural
meerjarig|multi-year
jaarlijks|annual
dagelijks|daily
wekelijks|weekly
maandelijks|monthly
landelijk|national
lokaal|local
regionaal|regional
provinciaal|provincial
stedelijk|urban
binnenlands|domestic
buitenlands|foreign
internationaal|international
Europees|European
Nederlands|Dutch
Brits|British
Amerikaans|American
Duits|German
Belgisch|Belgian
Frans|French
Spaans|Spanish
Italiaans|Italian
Turks|Turkish
Marokkaans|Moroccan
Surinaams|Surinamese
Pools|Polish
Oekraïens|Ukrainian
Syrisch|Syrian
overleden|late
dodelijk|fatal
gewond|injured
ziek|ill
gezond|healthy
veilig|safe
onveilig|unsafe
sterk|strong
zwak|weak
snel|fast
langzaam|slow
duur|expensive
goedkoop|cheap
gratis|free
open|open
gesloten|closed
publiek|public
privaat|private
particulier|private
officieel|official
onofficieel|unofficial
formeel|formal
informeel|informal
direct|direct
indirect|indirect
actief|active
inactief|inactive
populair|popular
bekend|known
onbekend|unknown
beroemd|famous
succesvol|successful
mislukt|failed
positief|positive
negatief|negative
kritisch|critical
enthousiast|enthusiastic
bezorgd|concerned
boos|angry
blij|happy
tevreden|satisfied
ontevreden|dissatisfied
verdeeld|divided
eens|agreed
oneens|in disagreement
vrij|free
vast|fixed
los|separate
heel|whole
compleet|complete
volledig|full
leeg|empty
klaar|ready
heet|hot
koud|cold
warm|warm
droog|dry
nat|wet
zwaar|heavy
licht|light
druk|busy
rustig|calm
stil|quiet
luid|loud
helder|clear
donker|dark
gevaarlijk|dangerous
riskant|risky
financieel|financial
economisch|economic
politiek|political
sociaal|social
cultureel|cultural
maatschappelijk|societal
technisch|technical
medisch|medical
juridisch|legal
persoonlijk|personal
professioneel|professional
gemiddeld|average
totaal|total
enorm|huge
gigantisch|gigantic
beperkt|limited
onbeperkt|unlimited
krap|tight
modern|modern
klassiek|classical
traditioneel|traditional
bijzonder|special
gewoon|ordinary
normaal|normal
vreemd|strange
logisch|logical
duurzaam|sustainable
groen|green
rood|red
blauw|blue
wit|white
zwart|black
geel|yellow
grijs|grey
gelijk|equal
gelijknamig|eponymous
bestaand|existing
vorig|previous
huidig|current
toekomstig|future
aanwezig|present
afwezig|absent
beschikbaar|available
bereikbaar|reachable
toegankelijk|accessible
geschikt|suitable
verantwoordelijk|responsible
betrokken|involved
aanvullend|additional
gesigneerd|signed
persoonlijk|personal
particulier|private
noodzakelijk|necessary
laat|late
vroeg|early
half|half
`;

/* ------------------------------------------------- function words and more */

export const WORDS = `
de|the|det
het|the|det
het|it|pron
een|a|det
deze|this|det
dit|this|det
die|that|det
dat|that|det
mijn|my|det
jouw|your|det
uw|your|det
zijn|his|det
haar|her|det
ons|our|det
onze|our|det
hun|their|det
alle|all|det
elk|each|det
ieder|each|det
geen|no|det
veel|much|det
weinig|little|det
meer|more|det
meest|most|det
enkele|some|det
verschillende|various|det
sommige|some|det
beide|both|det
zulke|such|det
en|and|conj
of|or|conj
maar|but|conj
want|because|conj
dus|so|conj
omdat|because|conj
terwijl|while|conj
hoewel|although|conj
als|as|conj
toen|when|conj
wanneer|when|conj
nadat|after|conj
voordat|before|conj
zodat|so that|conj
doordat|because|conj
aangezien|since|conj
tenzij|unless|conj
mits|provided that|conj
zowel|both|conj
noch|nor|conj
dan|than|conj
ik|I|pron
jij|you|pron
je|you|pron
u|you|pron
hij|he|pron
zij|she|pron
ze|she|pron
wij|we|pron
we|we|pron
jullie|you|pron
hen|them|pron
mij|me|pron
me|me|pron
zich|themselves|pron
zichzelf|itself|pron
wie|who|pron
wat|what|pron
welke|which|pron
men|people|pron
elkaar|each other|pron
iets|something|pron
niets|nothing|pron
iemand|someone|pron
niemand|nobody|pron
alles|everything|pron
iets|something|pron
hier|here|adv
daar|there|adv
waar|where|adv
waarom|why|adv
er|there|adv
nu|now|adv
dan|then|adv
toen|then|adv
vandaag|today|adv
gisteren|yesterday|adv
morgen|tomorrow|adv
eerder|earlier|adv
later|later|adv
onlangs|recently|adv
recent|recently|adv
inmiddels|meanwhile|adv
ondertussen|meanwhile|adv
daarna|afterwards|adv
vervolgens|subsequently|adv
uiteindelijk|eventually|adv
momenteel|currently|adv
altijd|always|adv
nooit|never|adv
vaak|often|adv
soms|sometimes|adv
weer|again|adv
ook|also|adv
alleen|only|adv
zelfs|even|adv
niet|not|adv
wel||adv
al|already|adv
nog|still|adv
gewoon|simply|adv
eerst|first|adv
net|just|adv
bijna|almost|adv
ongeveer|around|adv
precies|exactly|adv
ruim|more than|adv
heel|very|adv
zeer|very|adv
erg|very|adv
bijzonder|particularly|adv
vooral|especially|adv
bijvoorbeeld|for example|adv
namelijk|namely|adv
toch|yet|adv
graag|gladly|adv
samen|together|adv
zelf|themselves|adv
daarom|that is why|adv
echter|however|adv
bovendien|moreover|adv
desondanks|nevertheless|adv
daarentegen|by contrast|adv
hierdoor|as a result|adv
daardoor|as a result|adv
hiermee|with this|adv
hiervan|of this|adv
hiervoor|for this|adv
hierbij|here|adv
waarbij|where|adv
waarin|in which|adv
waarop|on which|adv
waarvan|of which|adv
waaronder|including|prep
waardoor|because of which|adv
waarmee|with which|adv
in|in|prep
op|on|prep
aan|at|prep
van|of|prep
voor|for|prep
met|with|prep
door|by|prep
naar|to|prep
bij|at|prep
uit|from|prep
over|about|prep
om|around|prep
tijdens|during|prep
volgens|according to|prep
tussen|between|prep
onder|under|prep
boven|above|prep
achter|behind|prep
naast|next to|prep
sinds|since|prep
tot|until|prep
vanuit|from|prep
ondanks|despite|prep
vanwege|because of|prep
wegens|due to|prep
per|per|prep
tegen|against|prep
zonder|without|prep
binnen|within|prep
buiten|outside|prep
langs|along|prep
via|through|prep
rond|around|prep
gedurende|during|prep
betreffende|regarding|prep
tegenover|opposite|prep
na|after|prep
bijna|nearly|adv
nul|zero|num
twee|two|num
drie|three|num
vier|four|num
vijf|five|num
zes|six|num
zeven|seven|num
acht|eight|num
negen|nine|num
tien|ten|num
elf|eleven|num
twaalf|twelve|num
dertien|thirteen|num
veertien|fourteen|num
vijftien|fifteen|num
zestien|sixteen|num
zeventien|seventeen|num
achttien|eighteen|num
negentien|nineteen|num
twintig|twenty|num
dertig|thirty|num
veertig|forty|num
vijftig|fifty|num
zestig|sixty|num
zeventig|seventy|num
tachtig|eighty|num
negentig|ninety|num
honderd|hundred|num
duizend|thousand|num
miljoen|million|num
miljard|billion|num
kwart|quarter|num
eerste|first|num
tweede|second|num
derde|third|num
vierde|fourth|num
vijfde|fifth|num
tiende|tenth|num
laatste|last|num
volgende|next|num
vorige|previous|num
komende|upcoming|num
afgelopen|last|num
huidige|current|num
januari|January|other
februari|February|other
maart|March|other
april|April|other
mei|May|other
juni|June|other
juli|July|other
augustus|August|other
september|September|other
oktober|October|other
november|November|other
december|December|other
maandag|Monday|other
dinsdag|Tuesday|other
woensdag|Wednesday|other
donderdag|Thursday|other
vrijdag|Friday|other
zaterdag|Saturday|other
zondag|Sunday|other
uur|o'clock|other
procent|percent|other
plek|place|other
tekst|text|other
`;

/* --------------------------------------------------------------- phrases */

export const PHRASES = `
maakt bekend|announces
maakt het besluit bekend|announces the decision
gaat naar|goes to
ging naar|went to
gaan naar|go to
er is behoefte aan|there is a need for
er was behoefte aan|there was a need for
is behoefte aan|there is a need for
behoefte aan|a need for
onder druk staan|are under pressure
onder druk staat|is under pressure
onder druk stonden|were under pressure
onder druk stond|was under pressure
staan onder druk|are under pressure
een meerjarige afspraak|a multi-year agreement
een meerjarig contract|a multi-year contract
volgens haar|according to her
volgens hem|according to him
volgens hen|according to them
volgens ons|according to us
volgens de gemeente|according to the municipality
volgens de politie|according to the police
reageert verdeeld|is divided in its response
reageren verdeeld|are divided in their response
reageerde verdeeld|was divided in its response
er zijn geen gewonden gevallen|no one was injured
er zijn gewonden gevallen|people were injured
er vielen geen gewonden|no one was injured
er vielen gewonden|people were injured
gewond is geraakt|was injured
gewond geraakt|injured
gewond raakte|was injured
om het leven kwam|died
om het leven gekomen|died
om het leven gebracht|killed
geen gewonden|no injuries
in het voorjaar|in the spring
in het najaar|in the autumn
in de zomer|in the summer
in de winter|in the winter
in het weekend|at the weekend
in totaal|in total
in de buurt|in the area
in de stad|in the city
in de wijk|in the neighbourhood
in de wijken|in the neighbourhoods
in de praktijk|in practice
in eerste instantie|initially
in ieder geval|in any case
in principe|in principle
inmiddels|meanwhile
op dit moment|at the moment
op korte termijn|in the short term
op lange termijn|in the long term
op tafel|on the table
op straat|in the street
op de hoogte|informed
op de hoogte stellen|inform
op de hoogte gebracht|informed
onder de hamer|under the hammer
aan de orde|on the agenda
aan de slag|to work
aan de Boschdijk|on the Boschdijk
aan de ene kant|on the one hand
aan de andere kant|on the other hand
met elkaar|with each other
met name|in particular
met behulp van|with the help of
met betrekking tot|with regard to
met het oog op|in view of
met een plan komen|come up with a plan
met een plan kwam|came up with a plan
met een voorstel komen|come up with a proposal
tot nu toe|so far
tot en met|up to and including
van belang|important
van start gaan|start
van start|started
van plan|planning
vanwege de gemeente|because of the municipality
voor het eerst|for the first time
voor de eerste keer|for the first time
voor de hand liggend|obvious
naar verwachting|as expected
naar aanleiding van|following
naar buiten|outside
naar voren|forward
naar voren gebracht|raised
uit elkaar|apart
uit handen|out of hands
uit voorzorg|as a precaution
bij wijze van|by way of
bij elkaar|together
bijvoorbeeld|for example
binnenkort|soon
buiten de gemeente|outside the municipality
de komende jaren|the coming years
de afgelopen jaren|recent years
de afgelopen periode|the past period
het afgelopen jaar|the past year
dit jaar|this year
volgend jaar|next year
vorig jaar|last year
deze week|this week
volgende week|next week
vorige week|last week
deze maand|this month
begin jaren 80|in the early 1980s
begin jaren 90|in the early 1990s
eind jaren 80|in the late 1980s
eind jaren 90|in the late 1990s
jaren 80|the 1980s
jaren 90|the 1990s
de jaren 80|the 1980s
de jaren 90|the 1990s
een jaar later|a year later
een jaar eerder|a year earlier
twee jaar later|two years later
drie jaar later|three years later
een paar jaar|a few years
een aantal|a number of
een groot deel|a large part
een deel van|part of
een van de|one of the
een van de belangrijkste|one of the most important
de meeste|most
het grootste deel|the largest part
meer dan|more than
minder dan|less than
meer dan dertig|more than thirty
tientallen|dozens of
honderden|hundreds of
duizenden|thousands of
miljoenen|millions of
zo'n|around
een stuk|a piece
een beetje|a little
een hoop|a lot
veel te|far too
te veel|too much
te weinig|too little
te maken met|to do with
te maken hebben met|have to do with
te maken heeft met|has to do with
te maken had met|had to do with
te maken kregen|were confronted with
te maken krijgt|is confronted with
op zoek naar|in search of
op weg naar|on the way to
op weg|on its way
op bezoek|on a visit
op bezoek bij|visiting
op pad|out and about
op de been|on their feet
op de fiets|by bike
op de hoogte|aware
dat wil zeggen|that is to say
zo veel|so much
zo snel|so fast
zo goed|so good
zoals|such as
als het ware|as it were
als gevolg van|as a result of
als onderdeel van|as part of
als eerste|first
als laatste|last
als voorbeeld|as an example
als dat nodig is|if necessary
indien nodig|if necessary
rekening houden met|take into account
rekening gehouden met|taken into account
rekening houdend met|taking into account
oog voor|eye for
oog hebben voor|have an eye for
in de hand|under control
ter sprake|up for discussion
ter beschikking|available
ter beschikking stellen|make available
terug te vinden|to be found
terug te zien|to be seen
terug te brengen|to reduce
kennisgenomen|taken note
kennis nemen van|take note of
gebruik maken van|make use of
gebruik gemaakt van|made use of
sprake van|question of
geen sprake van|no question of
daar is sprake van|that is the case
het gaat goed|it is going well
het gaat slecht|it is going badly
vorige maand|last month
volgende maand|next month
begin dit jaar|earlier this year
eind dit jaar|later this year
in de afgelopen jaren|in recent years
in de komende jaren|in the coming years
de komende maanden|the coming months
de afgelopen maanden|the past months
`;

