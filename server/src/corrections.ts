/** Fixes for broken sentences in the source data, applied while reading it. Keys are recipe IDs. */
export const STEP_CORRECTIONS: Record<string, { from: string; to: string }[]> = {
  'mealdb-53025': [{ from: 'kırmızı mercimek at díğer.', to: 'kırmızı mercimek atmaktır.' }],
  'mealdb-53500': [
    {
      from: 'genleşmesine izin verecek şekilde çok sıkı olmayacak sıkı وفي bir şekilde bağlayın.',
      to: 'genleşmesine izin verecek şekilde, çok sıkmadan bağlayın.',
    },
  ],
};
