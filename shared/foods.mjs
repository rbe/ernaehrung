// The German food words that the planner knows (docs/adr/ADR-2026-12-25-qth.md, rule 13).
//
// A kind is a group of foods. `names` are the words with which a profile excludes the whole kind, and a name of one
// word is a word of the kind too. `words` are foods of the kind. `within` names the wider kinds. `category` is the food
// group of the contract. `weak` words, such as Filet, count only when no other food stands before them.
//
// A word is found inside a longer one: `lachs` finds Räucherlachs and Lachsfilet. So a food needs its own word only
// when a shorter word would give a wrong answer: `kokosmilch` hides `milch`. Write the word with umlauts, in the
// singular.

const words = (text) => text.trim().split(/\s+/)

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
  // Meat
  { id: 'meat', category: 'redMeat', names: ['Fleisch', 'Fleischprodukte'], words: [] },
  { id: 'redMeat', within: ['meat'], category: 'redMeat', names: ['Rotes Fleisch'], words: [] },
  {
    id: 'cut',
    within: ['redMeat'],
    category: 'redMeat',
    names: [],
    words: [],
    weak: words(
      'fleisch hack gehacktes steak schnitzel gulasch geschnetzeltes filet braten kotelett roulade keule frikadelle',
    ),
  },
  {
    id: 'beef',
    within: ['redMeat'],
    category: 'redMeat',
    names: ['Rind', 'Rindfleisch'],
    words: words('rind kalb ochse tafelspitz entrecote rumpsteak roastbeef tatar beef'),
  },
  {
    id: 'pork',
    within: ['redMeat'],
    category: 'redMeat',
    names: ['Schwein', 'Schweinefleisch'],
    words: words('schwein kasseler spanferkel kassler mett hackepeter eisbein schmalz'),
  },
  {
    id: 'curedPork',
    within: ['pork', 'sausage'],
    category: 'processedMeat',
    names: ['Schinken', 'Speck'],
    words: words(
      'schinken speck bacon pancetta prosciutto guanciale salami chorizo lachsschinken bierschinken mettwurst',
    ),
  },
  {
    id: 'sausage',
    within: ['meat'],
    category: 'processedMeat',
    names: ['Wurst', 'Wurstwaren'],
    words: words(
      `wurst wiener cabanossi landjäger leberkäse fleischkäse mortadella pastrami corned aufschnitt
       geflügelsalami putensalami rindersalami putenschinken geflügelschinken hähnchenschinken rinderschinken
       putenspeck putenbacon`,
    ),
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
      'wildschwein wildfleisch wildgulasch wildragout hirsch reh rehrücken rehkeule rehfleisch hase kaninchen',
    ),
  },
  {
    id: 'offal',
    within: ['meat'],
    category: 'redMeat',
    names: ['Innereien'],
    words: words('leber kalbsniere schweineniere'),
  },
  { id: 'gelatine', within: ['meat'], category: 'other', names: ['Gelatine'], words: words('gelatine') },
  {
    id: 'poultry',
    within: ['meat'],
    category: 'poultry',
    names: ['Geflügel', 'Geflügelfleisch'],
    words: words('geflügel pute truthahn ente gans wachtel strauß'),
  },
  {
    id: 'chicken',
    within: ['poultry'],
    category: 'poultry',
    names: ['Huhn', 'Hähnchen', 'Hühnchen', 'Hühnerfleisch'],
    words: words('huhn hähnchen hühnchen hendl poularde chicken'),
  },

  // Fish and seafood
  {
    id: 'fish',
    category: 'fish',
    names: ['Fisch'],
    words: words(
      `fisch lachs wildlachs seelachs forelle thunfisch kabeljau dorsch hering matjes makrele sardine sardelle anchovis zander
       karpfen scholle seezunge heilbutt butt pangasius barsch rotbarsch aal räucheraal dorade seeteufel tilapia kaviar
       rogen surimi rollmops bückling sprotte hecht saibling schellfisch worcestersauce worcestershiresauce
       worcestersoße`,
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
    words: words('muschel auster tintenfisch calamari calamares kalmar oktopus pulpo sepia krake schnecke'),
  },

  // Milk and eggs
  { id: 'lactose', category: 'dairy', names: ['Laktose', 'Lactose', 'Milchzucker'], words: [] },
  {
    id: 'dairy',
    within: ['lactose'],
    category: 'dairy',
    names: ['Milchprodukte', 'Milcherzeugnisse', 'Molkereiprodukte'],
    words: words(
      `sahne rahm schmand fraîche molke kefir ayran skyr joghurt jogurt yoghurt yogurt quark topfen mascarpone pudding
       vanilleeis speiseeis milcheis`,
    ),
  },
  {
    id: 'milk',
    within: ['dairy'],
    category: 'dairy',
    names: ['Milch', 'Kuhmilch'],
    words: words('milch buttermilch'),
  },
  { id: 'butter', within: ['dairy'], category: 'dairy', names: ['Butter'], words: words('butter butterschmalz ghee') },
  {
    id: 'cheese',
    within: ['dairy'],
    category: 'dairy',
    names: ['Käse'],
    words: words(
      `käse gouda emmentaler edamer parmesan parmigiano grana pecorino mozzarella ricotta camembert brie gorgonzola
       halloumi burrata raclette gruyère cheddar manchego feta tilsiter roquefort obatzda`,
    ),
  },
  { id: 'pesto', within: ['cheese'], category: 'condiments', names: [], words: words('pesto') },
  {
    id: 'eggs',
    category: 'eggs',
    names: ['Ei', 'Eier', 'Hühnerei'],
    words: words(
      'ei eier hühnerei wachtelei entenei eigelb eiweiß eiklar eidotter vollei rührei spiegelei omelett baiser',
    ),
  },
  {
    id: 'eggSauces',
    within: ['eggs'],
    category: 'condiments',
    names: ['Mayonnaise'],
    words: words('mayonnaise majonäse mayo aioli remoulade hollandaise'),
  },
  { id: 'honey', category: 'sweets', names: ['Honig'], words: words('honig') },

  // Cereals
  {
    id: 'gluten',
    category: 'grains',
    names: ['Gluten'],
    words: words(
      `dinkel urdinkel roggen gerste graupe hafer grünkern emmer einkorn bulgur couscous grieß nudel pasta spaghetti
       penne fusilli farfalle tagliatelle linguine rigatoni makkaroni lasagne tortellini ravioli spätzle maultasche
       gnocchi knödel brot brötchen baguette ciabatta toast semmel laugenbrezel brezel breze paniermehl panko crouton
       zwieback knäckebrot mehl teig kuchen flammkuchen keks croissant tortilla wrap pita müsli malz waffel
       muschelnudel tortelloni`,
    ),
  },
  {
    id: 'wheat',
    within: ['gluten'],
    category: 'grains',
    names: ['Weizen'],
    words: words('weizen seitan'),
  },
  {
    id: 'glutenFree',
    category: 'grains',
    names: [],
    words: words(
      'reis wildreis milchreis mais polenta hirse quinoa amaranth buchweizen teff glasnudel stärke speisestärke tapioka sago',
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
    words: words('nuss haselnuss walnuss mandel cashew pistazie pekannuss macadamia paranuss'),
  },
  {
    id: 'nutSweets',
    within: ['nuts'],
    category: 'sweets',
    names: ['Marzipan', 'Nougat'],
    words: words('marzipan nougat nugat nutella krokant'),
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
    words: words('sonnenblumenkern kürbiskern pinienkern leinsamen chiasamen mohn flohsamen'),
  },
  {
    id: 'sesame',
    category: 'other',
    names: ['Sesam'],
    words: words('sesam tahin tahini'),
  },

  // Vegetables and fruits
  {
    id: 'vegetables',
    category: 'vegetables',
    names: ['Gemüse'],
    words: words(
      `gemüse kartoffel süßkartoffel tomate fleischtomate paprika gurke zucchini aubergine karotte möhre mohrrübe
       pastinake petersilienwurzel rettich radieschen rübe steckrübe bete fenchel spinat mangold salat feldsalat
       kopfsalat rucola rauke chicorée radicchio endivie spargel artischocke artischockenherz kürbis butternut
       butternusskürbis butterkürbis avocado olive kaper mehligkochend bambussprosse sprosse alge zuckermais
       zuckerschote zuckererbse zuckerrübe zuckerhut buttersalat weinblatt eisbergsalat okra topinambur schwarzwurzel tamarillo`,
    ),
  },
  {
    id: 'cabbage',
    within: ['vegetables'],
    category: 'vegetables',
    names: ['Kohl', 'Kohlgemüse'],
    words: words('kohl brokkoli broccoli wirsing sauerkraut weißkraut rotkraut romanesco choi kohlrabi'),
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
       seitling morchel trüffel portobello`,
    ),
  },
  {
    id: 'fruits',
    category: 'fruits',
    names: ['Obst', 'Früchte'],
    words: words(
      `obst frucht fruchtfleisch apfel birne banane traube weintraube zuckermelone wassermelone rosine sultanine korinthe kirsche pfirsich nektarine aprikose
       pflaume zwetschge mango ananas kiwi papaya melone feige dattel granatapfel maracuja litschi rhabarber quitte
       tamarinde kokos kokosnuss kokosmilch cranberry passionsfrucht`,
    ),
  },
  {
    id: 'berries',
    within: ['fruits'],
    category: 'fruits',
    names: ['Beeren'],
    words: words('beere erdbeere himbeere brombeere heidelbeere blaubeere johannisbeere stachelbeere preiselbeere'),
  },
  {
    id: 'citrus',
    within: ['fruits'],
    category: 'fruits',
    names: ['Zitrusfrüchte'],
    words: words('zitrone orange limette mandarine clementine grapefruit pampelmuse'),
  },

  // Herbs, spices, and what gives taste
  {
    id: 'herbsSpices',
    category: 'herbsSpices',
    names: ['Gewürze', 'Kräuter'],
    words: words(
      `gewürz kräuter wildkräuter petersilie basilikum oregano thymian rosmarin salbei dill minze koriander estragon majoran kerbel
       kresse schnittlauch bärlauch liebstöckel lorbeer pfeffer salz zimt zimtrinde muskat muskatnuss nelke kümmel
       kreuzkümmel kurkuma curry safran kardamom anis ingwer chili peperoni vanille wacholder cayennepfeffer piment
       zitronengras zitronenmelisse bohnenkraut holunderblüte`,
    ),
  },
  { id: 'mustard', category: 'condiments', names: ['Senf'], words: words('senf') },
  {
    id: 'condiments',
    category: 'condiments',
    names: [],
    words: words(
      'essig weinessig balsamico ketchup brühe bouillon hefe bierhefe sambal harissa tabasco backpulver natron meerrettich',
    ),
  },
  {
    id: 'oils',
    category: 'oils',
    names: ['Öl', 'Öle'],
    words: words(
      `öl olivenöl rapsöl sonnenblumenöl pflanzenöl speiseöl bratöl leinöl distelöl maiskeimöl margarine kokosfett
       kakaobutter`,
    ),
  },
  {
    id: 'sugar',
    category: 'sweets',
    names: ['Zucker', 'raffinierter Zucker', 'Haushaltszucker'],
    words: words('zucker glukosesirup'),
  },
  {
    id: 'sweets',
    category: 'sweets',
    names: ['Süßigkeiten'],
    words: words('schokolade kuvertüre kakao sirup marmelade konfitüre bonbon gummibärchen'),
  },
  {
    id: 'alcohol',
    category: 'beverages',
    names: ['Alkohol', 'alkoholische Getränke'],
    words: words(
      `wein bier sekt prosecco champagner rum gin wodka likör sherry portwein cognac weinbrand whisky whiskey marsala
       amaretto schnaps kirschwasser wermut sake aperol grappa`,
    ),
  },
  {
    id: 'beverages',
    category: 'beverages',
    names: ['Getränke'],
    words: words('kaffee espresso tee saft limonade cola mineralwasser wasser'),
  },

  // Words that hold the name of another food and are none of it. They have no food group that could be wrong.
  {
    id: 'lookalikes',
    category: 'other',
    names: [],
    words: words('weinstein kaffeebohne kakaobohne kohlensäure holzkohle sahnesteif'),
  },
]

/**
 * A plant word directly before an animal word, or a cereal without gluten before a flour: Hafermilch, Sojahack,
 * Reismehl. The second word then does not count.
 */
export const PLANT_BASES = [
  {
    bases: words('soja hafer mandel kokos reis dinkel cashew erbse erbsen hanf lupine lupinen haselnuss'),
    foods: words('milch sahne joghurt jogurt yoghurt yogurt skyr quark fraîche käse'),
  },
  { bases: words('erdnuss mandel cashew haselnuss kakao sesam pistazie pistazien shea'), foods: words('butter') },
  {
    bases: words('soja tofu seitan lupine lupinen tempeh erbse erbsen'),
    foods: words(
      'fleisch hack gehacktes steak schnitzel gulasch geschnetzeltes filet braten wurst wiener speck salami',
    ),
  },
  {
    bases: words(
      `reis mais buchweizen mandel kokos kartoffel kichererbse kichererbsen linse linsen soja lupine lupinen hirse
       quinoa johannisbrotkern guarkern kastanie kastanien erbse erbsen teff konjak bohne bohnen amaranth`,
    ),
    foods: words('mehl nudel pasta grieß waffel knödel'),
  },
]

/** Two words for the same food. The first one stands for all. */
export const SYNONYMS = [
  words('karotte möhre mohrrübe'),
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
  words('hähnchenbrust hühnerbrust hähnchenbrustfilet hühnerbrustfilet'),
  words('aprikose marille'),
  words('pfifferling eierschwammerl'),
  words('sojasauce sojasoße'),
  words('speisestärke maisstärke'),
  words('heidelbeere blaubeere'),
  words('rucola rauke'),
]
