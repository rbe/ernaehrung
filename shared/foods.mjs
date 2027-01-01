// The German food words that the planner knows (docs/adr/ADR-2026-12-25-qth.md, rule 14).
//
// A kind is a group of foods. `names` are the words with which a profile excludes the whole kind, and a name of one
// word is a word of the kind too. `words` are foods of the kind. `within` names the wider kinds. `category` is the food
// group of the contract, and a food is also in the groups of its wider kinds. `weak` words, such as Filet, do not count
// beside the name of an animal: Lachsfilet. `assumed` names what a kind is only while no other animal is named.
//
// A word is found inside a longer one: `lachs` finds Räucherlachs and Lachsfilet. So a food needs its own word only
// when a shorter word would give a wrong answer: `kokosmilch` hides `milch`. Write the word with umlauts, in the
// singular.

const words = (text) => text.trim().split(/\s+/)
/** Each first word with each second one: putenwurst, putensalami, geflügelwurst, ... */
const pairs = (firsts, seconds) => words(firsts).flatMap((first) => words(seconds).map((second) => first + second))
const SAUSAGES = 'wurst bratwurst leberwurst salami schinken speck bacon mortadella aufschnitt wiener lyoner cabanossi'

export const ALL_CATEGORIES = [
  'vegetables',
  'fruits',
  'grains',
  'legumes',
  'dairy',
  'eggs',
  'fish',
  'seafood',
  'poultry',
  'redMeat',
  'processedMeat',
  'herbsSpices',
  'condiments',
  'oils',
  'sweets',
  'beverages',
  'other',
]

export const KINDS = [
  // Meat. The kind has no category, because poultry is no red meat.
  { id: 'meat', names: ['Fleisch', 'Fleischprodukte'], words: [] },
  { id: 'redMeat', within: ['meat'], category: 'redMeat', names: ['Rotes Fleisch'], words: [] },
  {
    id: 'cut',
    within: ['redMeat'],
    category: 'redMeat',
    names: [],
    words: words('gyros cevapcici köttbullar bolognese bolognaise'),
    weak: words(
      `fleisch steak schnitzel gulasch geschnetzeltes filet braten kotelett roulade keule ragout frikassee burger
      döner plätzli voressen`,
    ),
  },
  {
    id: 'beef',
    within: ['redMeat'],
    category: 'redMeat',
    names: ['Rind', 'Rindfleisch'],
    words: words('rind kalb ochse tafelspitz roastbeef tatar beef rumpsteak entrecote ossobuco'),
  },
  {
    id: 'pork',
    within: ['redMeat'],
    category: 'redMeat',
    names: ['Schwein', 'Schweinefleisch'],
    words: words(
      `schwein kasseler spanferkel kassler mett hackepeter eisbein schmalz rippchen haxe sülze cordon rippli`,
    ),
  },
  {
    // Minced meat and gelatine that name no animal are often of pork.
    id: 'mince',
    assumed: ['pork', 'redMeat'],
    within: ['pork'],
    category: 'redMeat',
    names: ['Gelatine'],
    words: words('faschiertes bulette hack hackfleisch gehacktes frikadelle'),
  },
  {
    id: 'sausage',
    within: ['meat'],
    category: 'processedMeat',
    names: ['Wurst', 'Wurstwaren'],
    words: [],
  },
  {
    id: 'porkSausage',
    assumed: ['pork', 'redMeat'],
    within: ['pork', 'sausage'],
    category: 'processedMeat',
    names: [],
    words: words(
      `wurst wiener cabanossi landjäger leberkäse fleischkäse mortadella aufschnitt lyoner krakauer frankfurter
      speck bacon pancetta prosciutto serrano schinken salami guanciale chorizo lachsschinken bierschinken coppa
      cervelat wienerli cotechino salsiccia saucisson salametti nduja kabanos`,
    ),
  },
  {
    id: 'poultrySausage',
    within: ['poultry', 'sausage'],
    category: 'processedMeat',
    names: [],
    words: pairs('geflügel puten hähnchen hühner truthahn', SAUSAGES),
  },
  {
    id: 'beefSausage',
    within: ['beef', 'sausage'],
    category: 'processedMeat',
    names: [],
    words: [
      ...pairs('rinder rinds kalbs', SAUSAGES),
      ...words('pastrami corned sucuk bresaola mostbröckli bündnerfleisch'),
    ],
  },
  {
    id: 'lamb',
    within: ['redMeat'],
    category: 'redMeat',
    names: ['Lamm', 'Lammfleisch', 'Schaffleisch'],
    words: words('lamm hammel'),
  },
  {
    id: 'game',
    within: ['redMeat'],
    category: 'redMeat',
    names: ['Wild', 'Wildfleisch'],
    words: words(
      `wildschwein wildfleisch wildgulasch wildragout hirsch reh rehrücken rehkeule rehfleisch rehragout rehpfeffer
      hase kaninchen`,
    ),
  },
  {
    id: 'offal',
    within: ['redMeat'],
    category: 'redMeat',
    names: ['Innereien'],
    words: words('leber kalbsniere schweineniere bries'),
  },
  {
    id: 'poultry',
    within: ['meat'],
    category: 'poultry',
    names: ['Geflügel', 'Geflügelfleisch'],
    words: words('geflügel pute truthahn trute ente gans wachtel straußenfleisch straußenfilet straußensteak'),
  },
  {
    id: 'chicken',
    within: ['poultry'],
    category: 'poultry',
    names: ['Huhn', 'Hähnchen', 'Hühnchen', 'Poulet', 'Hühnerfleisch'],
    words: words('huhn hähnchen hühnchen hendl poularde chicken poulet'),
  },

  // Fish and seafood
  {
    id: 'fish',
    category: 'fish',
    names: ['Fisch'],
    words: words(
      `fisch lachs wildlachs seelachs forelle thunfisch kabeljau dorsch hering matjes makrele sardine sardelle
      anchovis zander karpfen scholle seezunge heilbutt butt pangasius barsch rotbarsch aal räucheraal dorade
      seeteufel tilapia kaviar rogen surimi rollmops bückling sprotte hecht saibling schellfisch wels flunder
      schillerlocke worcester thon felche egli pollack köhler`,
    ),
  },
  {
    id: 'seafood',
    category: 'seafood',
    names: ['Meeresfrüchte', 'Schalentiere'],
    words: words('meeresfrüchte'),
  },
  {
    id: 'crustaceans',
    within: ['seafood'],
    category: 'seafood',
    names: ['Krebstiere', 'Krustentiere'],
    words: words('garnele krabbe shrimp scampi gamba hummer languste krebs crevette'),
  },
  {
    id: 'molluscs',
    within: ['seafood'],
    category: 'seafood',
    names: ['Weichtiere', 'Muscheln'],
    words: words(
      `muschel auster tintenfisch calamari calamares kalmar oktopus octopus pulpo vongole sepia krake calamare polpo
      seppia`,
    ),
  },

  {
    id: 'snails',
    within: ['molluscs'],
    category: 'seafood',
    names: ['Schnecken'],
    words: words('schnecke weinbergschnecke meeresschnecke wellhornschnecke schneckenragout'),
  },

  // Milk and eggs
  { id: 'lactose', category: 'dairy', names: ['Laktose', 'Lactose', 'Milchzucker'], words: [] },
  {
    id: 'dairy',
    within: ['lactose'],
    category: 'dairy',
    names: ['Milchprodukte', 'Kuhmilchprodukte', 'Milcherzeugnisse', 'Molkereiprodukte'],
    words: words(
      `sahne rahm schmand fraîche molke kefir ayran skyr joghurt jogurt yoghurt yogurt quark topfen mascarpone
      pudding eis vanilleeis speiseeis milcheis erdbeereis schokoladeneis eiscreme double cremefine schlagobers
      tzatziki zaziki panna cappuccino macchiato`,
    ),
  },
  {
    id: 'milk',
    within: ['dairy'],
    category: 'dairy',
    names: ['Milch', 'Kuhmilch'],
    words: words('milch buttermilch hmilch'),
  },
  { id: 'butter', within: ['dairy'], category: 'dairy', names: ['Butter'], words: words('butter butterschmalz ghee') },
  {
    id: 'cheese',
    within: ['dairy'],
    category: 'dairy',
    names: ['Käse'],
    words: words(
      `käse gouda emmentaler edamer parmesan parmigiano grana pecorino mozzarella ricotta camembert brie gorgonzola
      halloumi burrata mozarella greyerzer appenzeller provolone paneer raclette gruyère cheddar manchego feta
      tilsiter roquefort obatzda vacherin sbrinz schabziger reblochon tomme limburger parmiggiano cottage`,
    ),
  },
  { id: 'pesto', within: ['cheese'], category: 'condiments', names: [], words: words('pesto') },
  {
    id: 'eggs',
    category: 'eggs',
    names: ['Ei', 'Eier', 'Hühnerei'],
    words: words(
      `ei eier hühnerei wachtelei entenei eigelb eiweiß eiklar eidotter vollei rührei spiegelei landei freilandei
      osterei gänseei bioei straußenei frühstücksei eischnee eipulver omelett baiser meringue`,
    ),
  },
  {
    id: 'eggSauces',
    within: ['eggs'],
    category: 'condiments',
    names: ['Mayonnaise'],
    words: words('mayonnaise majonäse mayo aioli remoulade hollandaise cocktailsauce cocktailsoße'),
  },
  { id: 'honey', category: 'sweets', names: ['Honig'], words: words('honig') },

  // Cereals
  // The two kinds have no category, because beer and soy sauce are no cereals.
  { id: 'gluten', names: ['Gluten'], words: [] },
  { id: 'wheat', within: ['gluten'], names: ['Weizen'], words: [] },
  {
    id: 'otherCereals',
    within: ['gluten'],
    category: 'grains',
    names: [],
    words: words(
      `dinkel urdinkel roggen gerste graupe hafer grünkern emmer einkorn malz knäckebrot müsli müesli getreide kleie
      cornflakes`,
    ),
  },
  {
    // What names no cereal is mostly made of wheat.
    id: 'wheatFoods',
    within: ['wheat'],
    category: 'grains',
    names: [],
    words: words(
      `weizen seitan bulgur couscous grieß nudel pasta spaghetti penne fusilli farfalle tagliatelle linguine
      rigatoni makkaroni cannelloni lasagne tortellini tortelloni ravioli spätzle maultasche ramen udon gnocchi
      knödel kloß brot brötchen baguette ciabatta toast semmel laugenbrezel brezel breze paniermehl brösel panko
      crouton zwieback mehl teig pizza burgerbrötchen hamburgerbrötchen dönerbrot kuchen flammkuchen keks cracker
      croissant tortilla wrap pita waffel muschelnudel gipfeli weggli bürli semmeli laugengebäck salzgebäck torte bagel donut muffin
      krapfen lebkuchen frühlingsrolle hefeschnecke nussschnecke zimtschnecke rosinenschnecke mohnschnecke`,
    ),
  },
  {
    id: 'eggPastry',
    within: ['eggs', 'wheatFoods'],
    category: 'grains',
    names: [],
    words: words('biskuit brioche crêpe palatschinken pfannkuchen biscuit panettone gugelhupf'),
  },
  { id: 'bechamel', within: ['dairy', 'wheat'], category: 'condiments', names: [], words: words('béchamel') },
  {
    id: 'glutenFree',
    category: 'grains',
    names: [],
    words: words(
      `reis wildreis milchreis mais polenta hirse quinoa amaranth buchweizen teff glasnudel stärke speisestärke
      tapioka sago risotto popcorn puffmais`,
    ),
  },

  // Legumes and nuts
  {
    id: 'legumes',
    category: 'legumes',
    names: ['Hülsenfrüchte'],
    words: words('hülsenfrucht bohne linse erbse kichererbse butterbohne lupine hummus falafel'),
  },
  {
    id: 'soy',
    within: ['legumes'],
    category: 'legumes',
    names: ['Soja'],
    words: words('soja tofu edamame tempeh miso'),
  },
  {
    id: 'soySauce',
    within: ['soy', 'wheat'],
    category: 'condiments',
    names: ['Sojasauce', 'Sojasoße'],
    words: words('sojasauce sojasoße teriyaki'),
  },
  {
    id: 'nuts',
    category: 'other',
    names: ['Nüsse', 'Schalenfrüchte'],
    words: words(
      `nuss haselnuss walnuss mandel cashew pistazie pekannuss macadamia paranuss pecan studentenfutter amarettini`,
    ),
  },
  {
    id: 'nutSweets',
    within: ['nuts'],
    category: 'sweets',
    names: ['Marzipan', 'Nougat'],
    words: words('marzipan nougat nugat nutella krokant gianduja'),
  },
  {
    id: 'peanuts',
    within: ['nuts', 'legumes'],
    category: 'legumes',
    names: ['Erdnüsse'],
    words: words('erdnuss satay saté'),
  },
  {
    id: 'seeds',
    category: 'other',
    names: [],
    words: words('sonnenblumenkern kürbiskern pinienkern leinsamen chiasamen mohn flohsamen kastanie maroni marroni'),
  },
  {
    id: 'sesame',
    category: 'other',
    names: ['Sesam'],
    words: words('sesam tahin tahini tahina halva'),
  },

  // Vegetables and fruits
  {
    id: 'vegetables',
    category: 'vegetables',
    names: ['Gemüse'],
    words: words(
      `gemüse kartoffel süßkartoffel tomate fleischtomate paprika gurke zucchini aubergine karotte möhre mohrrübe
      pastinake petersilienwurzel rettich radieschen rübe steckrübe bete fenchel spinat mangold salat ruccola
      buttersalat feldsalat kopfsalat rucola rauke chicorée radicchio endivie spargel artischocke artischockenherz
      kürbis butternut butternuss butternusskürbis butterkürbis avocado olive kaper mehligkochend bambussprosse
      sprosse alge zuckermais zuckerschote zuckererbse zuckerrübe zuckerhut weinblatt eisbergsalat okra topinambur
      schwarzwurzel tamarillo gemüseschnitzel sellerieschnitzel kohlrabischnitzel blumenkohlsteak tomatenfilet
      kartoffelgulasch gemüsefrikadelle gemüseburger sellerieplätzli beete rande rüebli kefe lattich krautstiel maniok cassava yuca
      yamswurzel kabis zucchetti cornichon ratatouille pelati nüsslisalat eierfrucht kirschtomate kirschpaprika
      pommes rösti cicorino`,
    ),
  },
  {
    id: 'cabbage',
    within: ['vegetables'],
    category: 'vegetables',
    names: ['Kohl', 'Kohlgemüse'],
    words: words(
      `kohl brokkoli broccoli wirsing sauerkraut weißkraut rotkraut romanesco choi kohlrabi welschkraut welschkohl
      blaukraut kimchi wirz`,
    ),
  },
  { id: 'celery', within: ['vegetables'], category: 'vegetables', names: ['Sellerie'], words: words('sellerie') },
  {
    id: 'allium',
    within: ['vegetables'],
    category: 'vegetables',
    names: ['Zwiebelgewächse', 'Lauchgewächse'],
    words: words('knoblauch lauch porree'),
  },
  {
    id: 'onions',
    within: ['allium'],
    category: 'vegetables',
    names: ['Zwiebeln'],
    words: words('zwiebel schalotte'),
  },
  {
    id: 'mushrooms',
    within: ['vegetables'],
    category: 'vegetables',
    names: ['Pilze'],
    words: words(
      `pilz champignon pfifferling eierschwammerl steinpilz shiitake austernpilz austernseitling kräuterseitling
      seitling pilzgulasch morchel trüffel portobello eierschwamm`,
    ),
  },
  {
    id: 'fruits',
    category: 'fruits',
    names: ['Obst', 'Früchte'],
    words: words(
      `obst frucht fruchtfleisch hagebutte orangenfilet zitronenfilet apfel apfelbutter birne banane traube
      weintraube zuckermelone wassermelone rosine sultanine korinthe kirsche pfirsich nektarine aprikose pflaume
      zwetschge mango ananas kiwi papaya melone feige dattel granatapfel maracuja litschi rhabarber quitte
      tamarinde kokos kokosnuss kokosmilch cranberry passionsfrucht honigmelone marille mirabelle kaki weinbeere
      zitronat orangeat guave physalis`,
    ),
  },
  {
    id: 'berries',
    within: ['fruits'],
    category: 'fruits',
    names: ['Beeren'],
    words: words(
      `beere erdbeere himbeere brombeere heidelbeere blaubeere johannisbeere stachelbeere preiselbeere waldbeere
      erdbeer himbeer brombeer heidelbeer blaubeer johannisbeer stachelbeer preiselbeer waldbeer`,
    ),
  },
  {
    id: 'citrus',
    within: ['fruits'],
    category: 'fruits',
    names: ['Zitrusfrüchte'],
    words: words('zitrone orange limette mandarine clementine grapefruit pampelmuse kumquat yuzu'),
  },

  // Herbs, spices, and what gives taste
  {
    id: 'herbsSpices',
    category: 'herbsSpices',
    names: ['Gewürze', 'Kräuter'],
    words: words(
      `gewürz kräuter wildkräuter petersilie basilikum oregano thymian rosmarin salbei dill minze koriander estragon
      majoran kerbel kresse schnittlauch bärlauch liebstöckel lorbeer pfeffer salz zimt zimtrinde muskat muskatnuss
      nelke kümmel kreuzkümmel kurkuma curry safran kardamom anis ingwer chili peperoni vanille wacholder
      cayennepfeffer piment zitronengras zitronenmelisse bohnenkraut holunderblüte peterli peperoncini jalapeño
      habanero`,
    ),
  },
  { id: 'mustard', category: 'condiments', names: ['Senf'], words: words('senf mostrich') },
  {
    id: 'condiments',
    category: 'condiments',
    names: [],
    words: words(
      `essig weinessig himbeeressig brombeeressig branntweinessig cideressig balsamico ketchup brühe bouillon hefe bierhefe sambal harissa tabasco steaksauce steaksoße
      steakpfeffer steakgewürz burgersauce burgersoße gyrosgewürz backpulver natron meerrettich salatsauce
      salatsoße dressing vinaigrette wasabi agar`,
    ),
  },
  {
    id: 'oils',
    category: 'oils',
    names: ['Öl', 'Öle'],
    words: words(
      `öl olivenöl rapsöl sonnenblumenöl pflanzenöl speiseöl bratöl leinöl distelöl maiskeimöl kokosöl kürbiskernöl
      traubenkernöl margarine kokosfett kakaobutter hanföl palmöl palmfett avocadoöl mohnöl`,
    ),
  },
  { id: 'sesameOil', within: ['sesame'], category: 'oils', names: [], words: words('sesamöl') },
  { id: 'soyOil', within: ['soy'], category: 'oils', names: [], words: words('sojaöl') },
  { id: 'peanutOil', within: ['peanuts'], category: 'oils', names: [], words: words('erdnussöl') },
  {
    id: 'nutOil',
    within: ['nuts'],
    category: 'oils',
    names: [],
    words: words('walnussöl haselnussöl mandelöl baumnussöl'),
  },
  {
    id: 'sugar',
    category: 'sweets',
    names: ['Zucker', 'raffinierter Zucker', 'Haushaltszucker'],
    words: words('zucker glukosesirup traubenzucker glukose dextrose saccharose fruktose dicksaft'),
  },
  {
    id: 'sweets',
    category: 'sweets',
    names: ['Süßigkeiten'],
    words: words(
      `schokolade kuvertüre kakao sirup marmelade konfitüre bonbon gummibärchen karamell caramel sorbet wassereis`,
    ),
  },
  {
    id: 'alcohol',
    category: 'beverages',
    names: ['Alkohol', 'alkoholische Getränke'],
    words: words(
      `wein sekt prosecco champagner rum gin wodka likör sherry portwein porto cognac weinbrand whisky whiskey marsala
      amaretto schnaps kirschwasser wermut sake kirsch aperol grappa mirin brandy calvados campari ouzo cidre madeira
      rumtopf doppelkorn kornbrand cider jerez vermouth branntwein`,
    ),
  },
  {
    id: 'beer',
    within: ['alcohol', 'gluten'],
    category: 'beverages',
    names: ['Bier'],
    words: words('bier pils pilsner radler'),
  },
  {
    id: 'beverages',
    category: 'beverages',
    names: ['Getränke'],
    words: words(
      `kaffee espresso tee saft limonade cola mineralwasser wasser getränk drink most schorle eistee grüntee
      schwarztee kräutertee früchtetee kamillentee pfefferminztee kombucha`,
    ),
  },

  // Words that hold the name of another food and are none of it. They have no food group that could be wrong.
  {
    id: 'lookalikes',
    category: 'other',
    names: [],
    words: words('weinstein kaffeebohne kakaobohne kohlensäure holzkohle sahnesteif freiburger marathon'),
  },
]

/**
 * Known words that end with the name of another food and do not hold it: an excluded `Kartoffel` does not exclude
 * Süßkartoffel. Each other longer word holds the food at its end, such as Wildlachs.
 */
export const FALSE_ENDS = words(
  `süßkartoffel seelachs tintenfisch leberkäse fleischkäse kokosmilch kokosnuss muskatnuss butternuss
      erdnussbutter kakaobutter apfelbutter kaffeebohne kakaobohne holzkohle schwein knoblauch schnittlauch
      bärlauch fruchtfleisch buchweizen tamarinde palatschinken petersilienwurzel rucola ruccola orangenfilet
      tomatenfilet zitronenfilet gemüseschnitzel sellerieschnitzel kohlrabischnitzel blumenkohlsteak`,
)

/** Known words that start with the name of another food and do not hold it: Kirschtomaten hold no Kirschen. */
export const FALSE_STARTS = words('kirschtomate kirschpaprika')

/** Words that count only when they stand alone: Nussschnecke is no snail, and Kirschkuchen holds no brandy. */
export const WHOLE_WORDS = words('schnecke schnecken kirsch')

/**
 * A plant word before the last part of a word: Hafermilch, Sojahack, Reismehl. That last part then does not count.
 */
export const PLANT_BASES = [
  {
    bases: words('soja hafer mandel kokos reis dinkel cashew erbse erbsen hanf lupine lupinen haselnuss'),
    foods: words('milch sahne fraîche'),
  },
  {
    bases: words('soja hafer lupine lupinen mandel cashew'),
    foods: words('joghurt jogurt yoghurt yogurt skyr quark käse'),
  },
  { bases: words('erdnuss mandel cashew haselnuss kakao sesam pistazie pistazien shea'), foods: words('butter') },
  {
    bases: words('soja tofu seitan lupine lupinen tempeh erbse erbsen bohnen linsen kichererbsen gemüse grünkern'),
    foods: words(
      `fleisch hack hackfleisch gehacktes steak schnitzel gulasch geschnetzeltes filet braten frikadelle burger
      wurst wiener speck salami schinken bolognese bolognaise plätzli cervelat`,
    ),
  },
  {
    bases: words(
      `reis mais buchweizen mandel kokos kartoffel kichererbse kichererbsen linse linsen soja lupine lupinen hirse
      quinoa johannisbrotkern guarkern kastanie kastanien erbse erbsen teff konjak bohne bohnen amaranth`,
    ),
    foods: words('mehl nudel pasta grieß waffel knödel kloß cracker'),
  },
  { bases: words('soja lupine lupinen'), foods: words('eis') },
  // These hold gluten and no wheat.
  { bases: words('dinkel roggen gersten hafer'), foods: words('mehl nudel pasta grieß') },
]

/** Two words for the same food. The first one stands for all. */
export const SYNONYMS = [
  words('karotte möhre mohrrübe rüebli'),
  words('paprika paprikaschote'),
  words('sahne schlagsahne'),
  words('quark topfen speisequark'),
  words('tomate paradeiser'),
  words('kartoffel erdapfel'),
  words('lauch porree'),
  words('frühlingszwiebel lauchzwiebel'),
  words('brokkoli broccoli'),
  words('blumenkohl karfiol'),
  words('aubergine melanzani'),
  words('joghurt jogurt yoghurt yogurt naturjoghurt'),
  words('mozzarella mozarella'),
  words('hähnchenbrust hühnerbrust hähnchenbrustfilet hühnerbrustfilet'),
  words('aprikose marille'),
  words('pfifferling eierschwammerl'),
  words('sojasauce sojasoße'),
  words('speisestärke maisstärke'),
  words('heidelbeere blaubeere'),
  words('rucola ruccola rauke'),
  words('garnele shrimp crevette'),
  words('kirschwasser kirsch'),
  words('zucchini zucchetti'),
  words('wirsing wirz'),
  words('rotkohl rotkraut blaukraut'),
  words('weißkohl weißkraut weißkabis'),
  words('feldsalat nüsslisalat'),
  words('thunfisch thon'),
  words('walnuss baumnuss'),
  words('bete beete'),
]
