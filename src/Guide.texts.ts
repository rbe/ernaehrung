import type { Language } from './language'

const de = {
  stepsHeading: 'So gehst du vor',
  steps: [
    'Zwei bis drei Wochen lang jede Mahlzeit eintragen, möglichst direkt danach. Auch Snacks, Soßen, Gewürzmischungen und Getränke.',
    'Beschwerden nach 3 bis 4 Stunden und abends nachtragen. Trag auch „Keine Beschwerden“ ein. Die guten Mahlzeiten braucht die Auswertung genauso wie die schlechten.',
    'Einmal täglich den Tag eintragen: Stuhlgang, Schlaf, Stress.',
    'In der ersten Woche normal essen und nichts weglassen. Danach gezielt testen, immer nur eine Änderung auf einmal und mit 2 bis 3 Tagen Abstand.',
  ],
  organsHeading: 'Magen oder Darm?',
  organsIntro: 'Die beiden Beschwerdegruppen haben meist unterschiedliche Ursachen. Deshalb trennt die Auswertung sie.',
  stomach: 'Magen',
  bowel: 'Darm',
  organs: [
    ['Gefühl', 'Völlegefühl, Druck im Oberbauch, „liegt schwer“, Sodbrennen', 'Blähbauch, Winde, Krämpfe'],
    ['Beginn', 'meist innerhalb von 30 min bis 2 h', 'meist nach 2 bis 6 h'],
    [
      'Typische Auslöser',
      'große Portion, schnelles Essen, sehr fettreich, Stress',
      'vergärbare Kohlenhydrate (FODMAPs), z. B. Zwiebel, Lauch, Weizen, Roggen, Hülsenfrüchte',
    ],
  ],
  questionsHeading: 'Drei Fragen, die sich testen lassen',
  onionHeading: '1. Zwiebel und Lauch: Liegt es an der Menge?',
  onion:
    'Koch dasselbe Gericht noch einmal und ändere nur eine Sache: einmal ohne Lauch, einmal mit nur einer halben Zwiebel. Kommen die Winde nur bei der vollen Kombination, war es die Gesamtmenge an Fructanen.',
  breakfastHeading: '2. Frühstück: Uhrzeit oder Inhalt?',
  breakfast:
    'Iss ein Frühstück, das du gut verträgst, an mehreren Tagen bewusst früh. Bleibt es dabei gut, liegt es nicht an der Uhrzeit, sondern an dem, was du früher morgens gegessen hast. Danach das alte Frühstück einmal zur späteren Uhrzeit testen.',
  breadHeading: '3. Backwaren: Welche genau?',
  breadIntro:
    'Teste über zwei Wochen verschiedene Sorten je zwei- bis dreimal, jeweils zum sonst gleichen Frühstück, und trag Herkunft und Teig ein:',
  breads: [
    'Weizenbrötchen vom Bäcker',
    'Aufbackbrötchen aus dem Supermarkt',
    'Misch-, Roggen- oder Vollkornbrot',
    'Sauerteigbrot mit langer Teigführung',
    'Croissant, Kuchen oder anderes Süßgebäck',
  ],
  breadBackground:
    'Hintergrund: Beim Brotbacken bauen Hefe und Milchsäurebakterien einen Teil der Fructane ab. In einer Laborstudie sank der Fructangehalt mit direktem Hefeteig um weniger als die Hälfte, mit klassischem Sauerteig um 65 bis 70 Prozent. Quelle: Li, Loponen & Gänzle 2020,',
  coeliacHeading: 'Bevor du Brot dauerhaft weglässt',
  coeliac:
    'Lass ärztlich eine Zöliakie ausschließen (Bluttest auf Antikörper). Der Test ist nur zuverlässig, solange du noch regelmäßig glutenhaltig isst. Viele Menschen, die Brot schlecht vertragen, reagieren laut einer Fachübersicht eher auf die Fructane im Weizen als auf das Gluten (Brouns et al. 2022,',
  doctorHeading: 'Ärztlich abklären lassen',
  doctor: [
    'ungewollter Gewichtsverlust',
    'Blut im Stuhl oder schwarzer Stuhl',
    'Schluckbeschwerden oder wiederholtes Erbrechen',
    'Beschwerden, die dich nachts wecken, oder Fieber',
    'Beschwerden, die erst ab etwa 50 neu auftreten, oder Darmkrebs in der Familie',
    'wenn die Beschwerden über Wochen regelmäßig auftreten',
  ],
  dataHeading: 'Daten mitnehmen',
  data: 'Unter „Daten“ speicherst du das Tagebuch als CSV für Ärztin, Arzt oder Ernährungsberatung, oder als JSON zur Sicherung. Dort lässt sich auch der CSV-Export aus dem Claude-Artefakt übernehmen.',
  disclaimer:
    'Dieses Tagebuch ersetzt keine ärztliche Untersuchung. Die Auswertung zeigt Zusammenhänge, keine Ursachen.',
}

export const TEXTS: Record<Language, typeof de> = {
  de,
  en: {
    stepsHeading: 'How to do it',
    steps: [
      'Enter every meal for two to three weeks, if possible right after it. Also snacks, sauces, spice mixes and drinks.',
      'Add the symptoms after 3 to 4 hours and in the evening. Also enter “No symptoms”. The analysis needs the good meals as much as the bad ones.',
      'Enter the day once a day: bowel movement, sleep, stress.',
      'Eat as usual in the first week and leave nothing out. Then test on purpose, only one change at a time and 2 to 3 days apart.',
    ],
    organsHeading: 'Stomach or bowel?',
    organsIntro: 'The two groups of symptoms usually have different causes. So the analysis keeps them apart.',
    stomach: 'Stomach',
    bowel: 'Bowel',
    organs: [
      ['Feeling', 'Fullness, pressure in the upper belly, “sits heavy”, heartburn', 'Bloating, wind, cramps'],
      ['Start', 'mostly within 30 min to 2 h', 'mostly after 2 to 6 h'],
      [
        'Typical triggers',
        'large portion, eating fast, very fatty food, stress',
        'fermentable carbohydrates (FODMAPs), for example onion, leek, wheat, rye, pulses',
      ],
    ],
    questionsHeading: 'Three questions you can test',
    onionHeading: '1. Onion and leek: is it the amount?',
    onion:
      'Cook the same dish again and change only one thing: once without leek, once with only half an onion. If the wind only comes with the full mix, it was the total amount of fructans.',
    breakfastHeading: '2. Breakfast: the time or the food?',
    breakfast:
      'On several days, eat a breakfast that you know is fine, early on purpose. If it stays fine, the time is not the reason. The reason is what you ate early before. Then test the old breakfast once at a later time.',
    breadHeading: '3. Bread and pastry: which ones exactly?',
    breadIntro:
      'Over two weeks, test different kinds two or three times each, with an otherwise equal breakfast. Enter where the bread is from and its dough:',
    breads: [
      'Wheat rolls from a bakery',
      'Bake-off rolls from the supermarket',
      'Mixed, rye or wholemeal bread',
      'Sourdough bread with a long rise',
      'Croissant, cake or other sweet pastry',
    ],
    breadBackground:
      'Background: when bread is made, yeast and lactic acid bacteria break down part of the fructans. In a laboratory study, plain yeast dough lost less than half of its fructans. Classic sourdough lost 65 to 70 percent. Source: Li, Loponen & Gänzle 2020,',
    coeliacHeading: 'Before you stop eating bread for good',
    coeliac:
      'Ask a doctor to rule out coeliac disease (a blood test for antibodies). The test is only reliable while you still eat gluten often. A review says that many people who do not get on with bread react to the fructans in wheat, not to the gluten (Brouns et al. 2022,',
    doctorHeading: 'See a doctor about',
    doctor: [
      'weight loss that you did not want',
      'blood in the stool or black stool',
      'trouble swallowing or vomiting again and again',
      'symptoms that wake you at night, or fever',
      'symptoms that are new from about age 50, or bowel cancer in your family',
      'symptoms that come back often for weeks',
    ],
    dataHeading: 'Take your data with you',
    data: 'Under “Data” you save the diary as CSV for your doctor or dietitian, or as JSON as a backup. There you can also import the CSV export of the Claude artifact.',
    disclaimer: 'This diary does not replace a medical check. The analysis shows links, not causes.',
  },
}
