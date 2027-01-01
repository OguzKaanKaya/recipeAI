import { Recipe } from '../types/recipe';
import { ApiError, apiGet, apiUrl, ConnectionProblem } from './apiClient';
import * as local from './db/recipeRepository';

const PAGE_SIZE = 20; // Fixed by the server.
const MAX_IDS_PER_REQUEST = 100;
const QUICK_MAX_MINUTES = 20;
/** After a failure the phone's recipes are used directly for this long, without waiting again. */
const RETRY_AFTER_MS = 30_000;

export interface RecipeResult {
  items: Recipe[];
  hasMore: boolean;
  /** Why the recipes came from the phone instead of the server; null when they didn't. */
  problem: ConnectionProblem | null;
}

interface ApiPage {
  items: Recipe[];
  hasMore?: boolean;
}

let lastFailure: { problem: ConnectionProblem; at: number } | null = null;

/** Makes the next request try the server again. */
export function retryConnection(): void {
  lastFailure = null;
}

async function fetchRecipes(path: string): Promise<ApiPage> {
  const page = await apiGet<ApiPage>(path);
  if (!Array.isArray(page?.items)) throw new ApiError('server', 'The answer has no recipes.');
  return {
    items: page.items.map(r => ({ ...r, imageUrl: r.imageUrl ? apiUrl(r.imageUrl) : null })),
    hasMore: page.hasMore,
  };
}

/** Loads from the server, or from the database on the phone when the server can't be used. */
async function load(
  fromApi: () => Promise<ApiPage>,
  fromPhone: () => Promise<ApiPage>
): Promise<RecipeResult> {
  if (!lastFailure || Date.now() - lastFailure.at >= RETRY_AFTER_MS) {
    try {
      const page = await fromApi();
      lastFailure = null;
      return { items: page.items, hasMore: page.hasMore ?? false, problem: null };
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      console.warn('[recipes] Using the recipes on the phone:', err.message);
      lastFailure = { problem: err.problem, at: Date.now() };
    }
  }
  const { problem } = lastFailure;
  const page = await fromPhone();
  return { items: page.items, hasMore: page.hasMore ?? false, problem };
}

/** Pages start at 1. Both sources use the same order, so a list can change source between pages. */
function loadPage(
  query: string,
  page: number,
  fromPhone: (limit: number, offset: number) => Promise<Recipe[]>
): Promise<RecipeResult> {
  return load(
    () => fetchRecipes(`/recipes?${query}&page=${page}`),
    async () => {
      // One extra recipe shows whether there is another page.
      const items = await fromPhone(PAGE_SIZE + 1, (page - 1) * PAGE_SIZE);
      return { items: items.slice(0, PAGE_SIZE), hasMore: items.length > PAGE_SIZE };
    }
  );
}

export function getPopularRecipes(page: number): Promise<RecipeResult> {
  return loadPage('sort=popular', page, local.getPopularRecipes);
}

export function getQuickRecipes(page: number): Promise<RecipeResult> {
  return loadPage(`sort=quick&maxPrepTime=${QUICK_MAX_MINUTES}`, page, (limit, offset) =>
    local.getQuickRecipes(QUICK_MAX_MINUTES, limit, offset)
  );
}

export function getRandomRecipes(limit: number): Promise<RecipeResult> {
  return load(
    () => fetchRecipes(`/recipes/random?limit=${limit}`),
    async () => ({ items: await local.getRandomRecipes(limit) })
  );
}

/** Returns the recipes in the order of `ids`; IDs that no longer exist are left out. */
export function getRecipesByIds(ids: string[]): Promise<RecipeResult> {
  return load(
    async () => {
      const requests: Promise<ApiPage>[] = [];
      for (let i = 0; i < ids.length; i += MAX_IDS_PER_REQUEST) {
        const part = ids.slice(i, i + MAX_IDS_PER_REQUEST).map(encodeURIComponent).join(',');
        requests.push(fetchRecipes(`/recipes?ids=${part}`));
      }
      return { items: (await Promise.all(requests)).flatMap(page => page.items) };
    },
    async () => ({ items: await local.getRecipesByIds(ids) })
  );
}
