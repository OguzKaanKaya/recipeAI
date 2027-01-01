import type { SourceRecipe } from '../src/source.ts';

const base: SourceRecipe = {
  id: 't000',
  name: 'Örnek Tarif',
  original_name: null,
  description: 'Test için uydurulmuş bir tarif.',
  calories: 300,
  prep_time: 30,
  servings: 4,
  protein: 10,
  carbs: 35.5,
  fat: 12,
  thumbnail: '#E8D5B7',
  category: 'yemek',
  popularity: 0,
  cuisine: 'turkish',
  cuisine_name: 'Türk',
  source: 'Test',
  source_url: null,
  tags: [],
  contains: [],
  ingredients: ['1 adet soğan', '2 yemek kaşığı zeytinyağı'],
  steps: ['Soğanı doğrayın.', 'Zeytinyağında kavurun.'],
};

/** Invented recipes, so the tests don't depend on the real data. */
export const fixture: SourceRecipe[] = [
  {
    ...base,
    id: 't001',
    name: 'Ezogelin Çorbası',
    original_name: 'Ezogelin Soup',
    prep_time: 40,
    popularity: 90,
    source_url: 'https://example.com/ezogelin',
    tags: ['düşük-kalori', 'vegan'],
    contains: ['gluten'],
    ingredients: ['1 su bardağı kırmızı mercimek', '2 yemek kaşığı bulgur'],
  },
  { ...base, id: 't002', name: 'Izgara Köfte', prep_time: 20, popularity: 80, contains: ['meat'] },
  { ...base, id: 't003', name: 'Limonata', prep_time: 10, popularity: 70, category: 'icecek', tags: ['vegan'] },
  ...Array.from({ length: 42 }, (_, i) => ({
    ...base,
    id: `t1${String(i).padStart(2, '0')}`,
    name: `Sıradan Tarif ${i + 1}`,
  })),
];
