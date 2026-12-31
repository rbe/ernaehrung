import type { Language } from './language'

const de = {
  heading: 'Der Tag insgesamt',
  hint: 'Einmal am Tag, am besten abends.',
  date: 'Datum',
  stoolType: 'Stuhlgang (Bristol-Typ)',
  stool: 'Stuhlgang',
  stoolHint:
    '1 harte Kügelchen · 2 klumpige Wurst · 3 Wurst mit Rissen · 4 glatt und weich · 5 weiche Stücke · 6 breiig · 7 flüssig',
  count: 'Wie oft?',
  countExample: 'Anzahl',
  sleepLastNight: 'Schlaf letzte Nacht',
  sleep: 'Schlaf',
  stressToday: 'Stress heute (0–3)',
  stress: 'Stress',
  exercise: 'Bewegung',
  exerciseExample: 'z. B. 30 min Spaziergang',
  medicine: 'Medikamente, Tees, Mittel',
  medicineExample: 'z. B. Fenchel-Anis-Kümmel-Tee, Simeticon',
  note: 'Notiz zum Tag',
  noteExample: 'Reise, Hotel, besondere Belastung, Erkältung …',
  save: 'Tag speichern',
  errors: {
    date: 'Bitte ein Datum wählen.',
    save: 'Speichern hat nicht geklappt. Bitte noch einmal versuchen.',
  },
}

export const TEXTS: Record<Language, typeof de> = {
  de,
  en: {
    heading: 'The whole day',
    hint: 'Once a day, best in the evening.',
    date: 'Date',
    stoolType: 'Bowel movement (Bristol type)',
    stool: 'Bowel movement',
    stoolHint:
      '1 hard pellets · 2 lumpy sausage · 3 sausage with cracks · 4 smooth and soft · 5 soft pieces · 6 mushy · 7 liquid',
    count: 'How often?',
    countExample: 'Number',
    sleepLastNight: 'Sleep last night',
    sleep: 'Sleep',
    stressToday: 'Stress today (0–3)',
    stress: 'Stress',
    exercise: 'Exercise',
    exerciseExample: 'For example a 30 min walk',
    medicine: 'Medicine, teas, remedies',
    medicineExample: 'For example fennel, anise and caraway tea, simeticone',
    note: 'Note about the day',
    noteExample: 'Travel, hotel, unusual strain, a cold …',
    save: 'Save day',
    errors: {
      date: 'Please choose a date.',
      save: 'Saving did not work. Please try again.',
    },
  },
}
