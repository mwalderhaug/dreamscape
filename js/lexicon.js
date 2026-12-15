// Ordlister for regelbasert gjenkjenning (norsk og engelsk). Dette er ordtreff, ikke KI:
// hvert forslag kan alltid spores tilbake til ordene i teksten.

export const CATS = {
  person:     { name: 'Person', icon: 'person', hint: 'Noen du kjenner, eller en figur som går igjen' },
  place:      { name: 'Kjent sted', icon: 'place', hint: 'Skolen, barndomshjemmet, jobben' },
  emotion:    { name: 'Sterk følelse', icon: 'emotion', hint: 'Frykt, savn, glede, skam' },
  shift:      { name: 'Plutselig nytt sted', icon: 'shift', hint: 'Du er plutselig et annet sted' },
  impossible: { name: 'Fysisk umulig', icon: 'impossible', hint: 'Flyr, puster under vann, dyr som snakker' },
  time:       { name: 'Tid som ikke stemmer', icon: 'time', hint: 'Feil alder, feil årstall, tid som hopper' },
  object:     { name: 'Rar gjenstand', icon: 'object', hint: 'Ting som ikke virker eller forandrer seg' },
  identity:   { name: 'Identitet som skifter', icon: 'identity', hint: 'Du eller andre blir noen andre' },
  memory:     { name: 'Hukommelseshull', icon: 'memory', hint: 'Du vet ikke hvordan du kom dit' },
  illogic:    { name: 'Ulogisk oppførsel', icon: 'illogic', hint: 'Noe rart som ingen reagerer på' },
  falseawake: { name: 'Falsk oppvåkning', icon: 'falseawake', hint: 'Du drømmer at du våkner' },
  recurring:  { name: 'Gjentakende scenario', icon: 'recurring', hint: 'Det samme skjer igjen og igjen' },
};
export const CAT_KEYS = Object.keys(CATS);

const L = '\\p{L}';
export const rx = src => new RegExp(`(?<![${L}\\p{N}])(?:${src})(?![${L}\\p{N}])`, 'giu');

const PREP = '(?:i|på|hjemme|ved|inne|ute|utenfor|hos|tilbake|oppe|nede|foran|et|en|in|at|on|back|inside|outside)';
const WHO = '(?:jeg|vi|han|hun|de)';
const WAS = '(?:var|er|sto|stod|står|befant|befinner|satt|sitter|lå|ligger|havnet|havner|kom)';
const THING = '(?:telefonen|mobilen|pc-?en|lyset|lysbryteren|lysbryterne|klokk(?:a|en)|bilen|bremsene|døren|døra|heisen|tastaturet)';

export const RULES = {
  shift: [
    `(?:helt )?plutselig(?: så)? ${WAS} (?:${WHO}|meg)(?: ${L}+){0,2}? ${PREP}`,
    `så ${WAS} (?:jeg|vi) plutselig`,
    `(?:jeg|vi) ${WAS}(?: meg| oss)? (?:helt )?plutselig`,
    `(?:et )?helt annet sted`, `et annet sted`, `(?:scenen|stedet|rommet|omgivelsene) (?:skiftet|skifter|endret|forandret|byttet)(?: seg)?`,
    `(?:stedet|rommet|huset|gangen|veien) ble (?:plutselig )?til`,
    `(?:i )?neste øyeblikk ${WAS}`, `teleporter${L}*`,
    `suddenly (?:I|we|I'm|I am) ?(?:was|were|am|are)? ?(?:in|at|on|back|inside|outside|somewhere)`, `somewhere else entirely`,
  ],
  impossible: [
    `(?:kunne|klarte å|klare å|begynte å|lærte å|prøvde å) (?:fly|sveve)(?: ${L}+)?`, `fløy (?:over|opp|gjennom|rundt|bort|høyt|uten)`, `(?:jeg|vi) (?:fløy|flyr|svevde|svever|svevet)`, `sveve(?:r|de|t|nde)?`,
    `lettet fra bakken`, `pust(?:et|er|e|ede) under vann(?:et)?`, `gjennom (?:veggen|vegger|veggene|taket|gulvet)`,
    `(?:snakkende|talende) ${L}+`, `(?:hunden|katten|dyret|fisken|fuglen|treet|bamsen) (?:snakket|snakker|snakka|svarte)`,
    `magi(?:sk|ske|en)?`, `superkrefter`, `usynlig(?:e)?`, `monster(?:et|e|ene)?`, `zombie(?:r|en|ene)?`, `spøkelse(?:t|r|ne)?`, `drage(?:n|r|ne)`, `romskip(?:et)?`, `romvesen(?:et|er|ene)?`,
    `tyngdekraft(?:en)?`, `levende igjen`, `hadde (?:jo )?dødd`, `(?:som )?er død i virkeligheten`, `kjempestore?`, `gigantiske?`, `flere meter høy(?:e)?`, `smeltet`, `to måner`,
    `(?:could|can|was able to) fly`, `I (?:flew|was flying|floated)`, `walked through (?:the |a )?walls?`, `breath(?:e|ed|ing) under ?water`, `talking (?:dog|cat|animal)s?`, `invisible`,
  ],
  time: [
    `klokk(?:a|en) (?:gikk baklengs|sto stille|stod stille|endret seg|forandret seg|viste feil|hoppet|ga ikke mening)`,
    `tilbake i tid(?:en)?`, `tidsreise${L}*`, `frem(?:over)? i tid(?:en)?`, `i fortiden`, `i fremtiden`, `tidssløyfe${L}*`,
    `(?:jeg|vi) var (?:barn|liten|små|yngre|tenåring(?:er)?)(?: igjen)?`, `(?:jeg|vi) var (?:bare )?(?:[4-9]|1[0-7]) år(?: igjen)?`, `som barn igjen`,
    `(?:gikk|var|begynte|tilbake) på (?:barneskolen|ungdomsskolen|videregående)(?: igjen)?`, `tiden (?:sto stille|stod stille|gikk baklengs|hoppet)`,
    `plutselig (?:ble det |var det )?(?:natt|dag|kveld|vinter|sommer|mørkt|lyst)`, `både dag og natt`, `feil årstall`,
    `time travel(?:l?ed)?`, `back in time`, `I was (?:a kid|a child|younger)(?: again)?`,
  ],
  object: [
    `${THING} (?:virket ikke|virker ikke|fungerte ikke|fungerer ikke|ville ikke|smeltet|forandret seg|endret seg|forsvant|ble til)`, `lyset gikk ikke`, `lyset lot seg ikke`,
    `(?:teksten|bokstavene|ordene|tallene|siffrene) (?:endret|forandret|flyttet|bevegde|beveget|fløt|ga)(?: seg)?`, `(?:klarte|kunne) ikke (?:å )?(?:lese|ringe|taste|skrive)`,
    `(?:rar|rare|rart|merkelig|merkelige|mystisk|mystiske|underlig) (?:gjenstand(?:er|en)?|ting|maskin(?:er|en)?|dings(?:er|en)?|bok|boks|dør(?:er)?|apparat|maske|nøkkel)`,
    `(?:ekstra|for mange|seks|sju|syv) fing(?:er|re)`, `speilbilde(?:t)?(?: mitt)?`, `speilet viste`, `dør(?:er)? som (?:ikke )?(?:førte|ledet)`,
    `(?:phone|light|lights|clock|brakes) (?:didn't|did not|wouldn't) work`,
  ],
  identity: [
    `(?:jeg )?var ikke meg selv`, `(?:jeg|han|hun) var (?:plutselig |egentlig |samtidig )?(?:en annen|noen andre)(?: person)?`, `i (?:en annens|noen andres) kropp`, `så meg selv (?:utenfra|fra|stå|ligge|gå)`,
    `(?:han|hun|mamma|pappa|vennen min|personen) (?:ble|var) plutselig (?:til )?`, `forvandle(?:t|r|s) seg(?: til)?`, `byttet (?:ansikt|kropp|utseende)`, `(?:som )?egentlig var (?:${L}+ )?(?:en annen|noen andre)`,
    `lignet ikke (?:på )?seg selv`, `(?:han|hun) (?:ble|blir) til`, `i tredjeperson`, `(?:hadde|med) (?:et )?feil ansikt`, `uten ansikt`,
    `I was someone else`, `third person`, `turned into`,
  ],
  memory: [
    `(?:husket|huska) ikke (?:hvordan|hvorfor|hva|hvor|hvem|navnet)`, `(?:kunne|klarte) ikke (?:å )?huske`, `visste ikke (?:hvordan (?:jeg|vi)|hvor jeg var|hvem jeg var|hvorfor jeg)`, `uten å vite hvordan`, `ante ikke (?:hvordan|hvor|hvorfor|hvem)`,
    `hadde glemt (?:hvorfor|hvem|hva|at|hvor|navnet|å)`, `svart hull i`, `hull i hukommelsen`, `aner ikke hvordan jeg kom`,
    `couldn't remember`, `didn't know how I got`, `no idea how I got`,
  ],
  illogic: [
    `(?:ga|gav) (?:ikke|ingen) mening`, `ulogisk${L}*`, `av en eller annen grunn`, `(?:merkelig|rart|underlig) nok`, `(?:veldig |litt |helt |så )?(?:rart|merkelig|absurd|bisart)`, `ingen (?:reagerte|brydde seg|syntes det var)`,
    `som om det var (?:helt )?(?:normalt|vanlig|naturlig)`, `(?:virket|føltes|var) (?:helt )?(?:normalt|naturlig) (?:at|i drømmen|der og da)`, `uten (?:noen )?grunn`,
    `(?:didn't|did not) make (?:any )?sense`, `for some reason`, `weird(?:ly)?`, `strange(?:ly)?`,
  ],
  falseawake: [
    `drømte (?:at )?jeg (?:våkn(?:et|a|er)|sto opp)`, `våkn(?:et|a) (?:opp )?(?:i|inni|inne i) drømmen`, `våkn(?:et|a),? men (?:drømte|sov) fortsatt`, `falske? oppvåkning(?:er|en)?`, `trodde (?:at )?jeg (?:var|hadde) (?:våkn(?:et|a)|våken|stått opp)`,
    `(?:en )?drøm i (?:en )?drømmen?`, `våkn(?:et|a) (?:opp )?igjen,? (?:men|og) (?:var|drømte)`, `false awakening`, `dream(?:ed|t) (?:that )?I woke`, `dream within a dream`,
  ],
  recurring: [
    `(?:har )?drømt (?:om )?(?:dette|det|den|det samme|ham|henne)? ?(?:før|mange ganger|flere ganger)`, `(?:den )?samme drøm(?:men)?`, `(?:denne|drømmen) (?:kommer|går) igjen`, `gjentakende`, `tilbakevendende`, `som i de andre drømmene`, `nok en drøm om`,
    `recurring`, `same dream`,
  ],
};

// Navngitte treff: blir forslag til personlige drømmetegn.
export const EMOTIONS = [
  ['Frykt', `(?:liv)?redd(?:e)?|skremt|vettskremt|skummelt|panikk(?:en)?|angst(?:en)?|engstelig|frykt(?:en)?|scared|terrified|afraid|panic(?:ked)?`],
  ['Sorg', `trist(?:e)?|gråt(?:er|e|ende|ing)?|gråten|sorg(?:en)?|fortvilet|fortvilelse|lei meg|cr(?:ied|ying)`],
  ['Skam', `skam(?:met)?|flau(?:t|e)?|pinlig|ydmyket|ashamed|embarrass(?:ed|ing)`],
  ['Sinne', `sint(?:e)?|rasende|forbanna|sinne(?:t)?|furious|angry`],
  ['Glede', `lykkelig|glad(?:e)?|euforisk|ekstase|lykke(?:n)?|jublet|happy|euphoric|joy`],
  ['Savn', `savn(?:et|er|e)?|lengtet|lengsel(?:en)?|missed (?:him|her|them)`],
  ['Forelskelse', `forelsket|forelskelse(?:n)?|kysset|kysser|in love|kissed`],
  ['Stress', `stress(?:et|a|er)?|stressende|tidspress(?:et)?|stressed`],
  ['Skyldfølelse', `skyldfølelse(?:n)?|dårlig samvittighet|guilty?`],
];
export const PEOPLE = [
  ['Mamma', `mamma|mor(?:en)? min|mor|mum|mom|my mother`],
  ['Pappa', `pappa|far(?:en)? min|far|dad|my father`],
  ['Broren min', `bror(?:en)?(?: min)?|brødrene mine|my brother`],
  ['Søsteren min', `søster(?:en)?(?: mi| min)?|my sister`],
  ['Besteforeldre', `bestemor|bestefar|farmor|farfar|mormor|morfar|grandma|grandpa`],
  ['Kjæresten', `kjæresten?(?: min)?|samboeren?(?: min)?|my (?:girlfriend|boyfriend|partner)`],
  ['Eksen', `eks(?:en|-?kjæresten?)(?: min)?|my ex`],
  ['Gammel venn', `(?:en )?(?:gammel|gamle) (?:venn(?:inne)?|kompis|klassekamerat)(?:en|er)?|barndomsvenn(?:en|inne)?`],
  ['Bestevennen', `bestevenn(?:en|inne|innen)?(?: min)?|my best friend`],
  ['Sjefen', `sjefen?(?: min)?|my boss`],
  ['Læreren', `lærer(?:en|inne)?(?: min)?|my teacher`],
];
export const PLACES = [
  ['Skolen', `skolen|på skole|skolegården?|klasserom(?:met)?|barneskolen|ungdomsskolen|videregående|school|classroom`],
  ['Barndomshjemmet', `barndomshjem(?:met)?|huset (?:vi|jeg) (?:bodde|vokste opp) i|det gamle huset(?: vårt)?|(?:det )?gamle rommet mitt|childhood home`],
  ['Jobben', `jobben|på jobb|kontoret|arbeidsplassen|at work|the office`],
  ['Universitetet', `universitetet|campus|lesesal(?:en)?|auditorie?t|forelesning(?:en|ssal(?:en)?)?|university`],
  ['Sykehuset', `sykehus(?:et)?|hospital`],
  ['Hytta', `hytt(?:a|en)|cabin`],
  ['Skogen', `skog(?:en)?|forest|the woods`],
  ['Havet', `hav(?:et)?|sjøen|strand(?:a|en)|ocean|beach`],
  ['Flyplassen', `flyplass(?:en)?|airport`],
  ['Toget', `tog(?:et)?|togstasjon(?:en)?|t-banen?|the train`],
  ['Butikken', `butikk(?:en)?|kjøpesenter(?:et)?|supermarked(?:et)?|the mall`],
  ['Hotellet', `hotell(?:et)?|hotel`],
  ['Heisen', `heis(?:en)?|elevator`],
];
export const SCENES = [
  ['Blir jaget', `(?:blir |ble |var )?jaget|jager (?:meg|oss)|jagde|(?:ble |blir )?forfulgt|forfølger|løp(?:er)? fra|rømte|rømmer|chased|running away`],
  ['Faller', `falt (?:ned|utfor|gjennom|og falt)|faller (?:ned|utfor|gjennom)?|I was falling`],
  ['Kommer for sent', `(?:kom(?:mer)? |altfor |var |er )?for sent|forsinket|rakk (?:det )?ikke|rekker (?:det )?ikke|late for`],
  ['Eksamen', `eksamen(?:en)?|prøve i ${L}+|the exam`],
  ['Mister tenner', `tennene (?:mine )?(?:falt|løsnet|var løse|knakk|smuldret)|mistet (?:en )?t(?:enner|ann|ennene)|teeth (?:fell|falling)`],
  ['Naken blant folk', `naken|uten klær|uten bukser?|naked`],
  ['Finner ikke veien', `(?:gikk|gått|gikk oss) (?:meg )?vill|(?:finner|fant) ikke (?:veien|frem|fram|ut|rommet|utgangen)|labyrint(?:en)?|couldn't find my way`],
  ['Flom og bølger', `flom(?:men)?|(?:kjempe|flod)?bølge(?:r|n|ne)?|tsunami(?:en)?|drukne(?:t|r|de)?|oversvøm${L}*`],
  ['Flyr', `(?:kunne|klarte å|begynte å|lærte å) fly|(?:jeg|vi) (?:fløy|flyr|svevde)|I (?:flew|was flying)`],
  ['Krangel', `krangl(?:et|er|e|a)|krangel(?:en)?|kjeftet|argued|arguing`],
  ['Krig og våpen', `krig(?:en)?|skutt|skjøt|skyter|pistol(?:en)?|våpen(?:et)?|bombe(?:r|n)?|soldat(?:er|en|ene)?`],
];

export const KNOWN_PLACES = new Set('Norge Oslo Bergen Trondheim Stavanger Tromsø Bodø Drammen Kristiansand Ålesund Molde Lillehammer Hamar Sverige Stockholm Göteborg Danmark København Finland Island London Paris Berlin Roma Spania Italia Frankrike Tyskland England USA Amerika Japan Tokyo Kina Thailand Hellas Kreta Europa Asia Afrika Barcelona Madrid Amsterdam'.split(' '));
export const NOT_NAMES = new Set('Jeg Vi Du Han Hun Den Det De Dere Man Og Men Så Da Der Her Når Hvor Hva Hvem Hvorfor Plutselig Etter Før Nå Senere Deretter Til På Om En Ei Et Som Alle Noen Ingen Drøm Drømte Drømmen Dream Dreams The And But Then When Where I My We He She It They You This That There After Before Suddenly Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December Januar Februar Mars Mai Juni Juli Oktober Desember Mandag Tirsdag Onsdag Torsdag Fredag Lørdag Søndag Jul Påske Norsk Engelsk English Gud God OK Ok TV PC Mac iPhone Instagram Snapchat Facebook Netflix Google YouTube'.split(' '));

export const STOP = new Set(('og i jeg det at en et den til er som på de med han av ikke ikkje der så var meg seg men ett har om vi min mitt ha hadde hun nå over da ved fra du ut sin dem oss opp man kan hans hvor eller hva skal selv sjøl her alle vil bli ble blei blitt kunne inn når være kom noen noe ville dere deres kun ja etter ned skulle denne for deg si sine sitt mot å meget hvorfor dette disse uten hvordan ingen din ditt blir samme hvilken hvilke sånn inni mellom vår hver hvem vors hvis både bare enn fordi før mange også slik vært være begge siden henne hennar hennes mine mitt veldig litt helt ganske plutselig drøm drømte drømmen drømmer drømt husker husket følte føltes følelse skjedde gikk går gå fikk får få tok tar ta sa sier si så ser se måtte må kanskje egentlig liksom ting slags måte gang ganger hele stor store lite liten gjorde gjøre gjør begynte prøvde prøve skulle ville altså enda ennå igjen rundt inne ute andre annet annen første siste to tre fire fem mye mer mest tror trodde visste vet bak foran under mens ikke langt lang lange borte bort hjem hjemme alt gjennom satt sto stod lå kommer komme tilbake sammen sted folk person personen dag natt våknet snakket snakke virket virkelig helt akkurat ' +
  'the a an and or but if of to in on at by for with from up down out over again then once here there when where why how all any both each few more most other some such no nor not only own same so than too very can will just should now was were been being have has had having do does did doing would could i me my we our you your he him his she her it its they them their what which who whom this that these those am is are dream dreamed dreamt remember felt feel went got get like something someone thing things also back').split(/\s+/));
