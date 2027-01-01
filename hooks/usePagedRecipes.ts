import { useCallback, useEffect, useRef, useState } from 'react';
import { Recipe } from '../types/recipe';
import { RecipeResult } from '../services/recipeService';

interface Options {
  /** Loads one page; pages start at 1. Must be a stable function. */
  loadPage: (page: number) => Promise<RecipeResult>;
  /** The list starts again from page 1 when this number changes. */
  attempt: number;
  onLoaded: (result: RecipeResult) => void;
  onError: (err: unknown) => void;
}

/** Loads a recipe list page by page. The old list stays visible while page 1 is loaded again. */
export const usePagedRecipes = ({ loadPage, attempt, onLoaded, onError }: Options) => {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  // `run` changes on every restart, so that answers to older requests can be ignored.
  const progress = useRef({ run: 0, nextPage: 1, hasMore: true, busy: false });

  const loadNext = useCallback(async () => {
    const current = progress.current;
    if (current.busy || !current.hasMore) return;
    const { run, nextPage } = current;
    current.busy = true;
    setLoading(true);
    try {
      const result = await loadPage(nextPage);
      if (progress.current.run !== run) return;
      progress.current = { run, nextPage: nextPage + 1, hasMore: result.hasMore, busy: false };
      setRecipes(prev => {
        if (nextPage === 1) return result.items;
        // A recipe can move to another page when the server's data changes in between.
        const known = new Set(prev.map(r => r.id));
        return [...prev, ...result.items.filter(r => !known.has(r.id))];
      });
      setLoading(false);
      onLoaded(result);
    } catch (err) {
      if (progress.current.run !== run) return;
      progress.current.busy = false;
      setLoading(false);
      onError(err);
    }
  }, [loadPage, onLoaded, onError]);

  useEffect(() => {
    progress.current = { run: progress.current.run + 1, nextPage: 1, hasMore: true, busy: false };
    loadNext();
  }, [attempt, loadNext]);

  return { recipes, loading, loadNext };
};
