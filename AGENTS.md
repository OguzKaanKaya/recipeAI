# AGENTS.md — RecipeAI

This is the project's single technical document. If it conflicts with the code, **the code is right**; fix this file.
Update the relevant section whenever you change behavior, architecture, or versions. Don't keep a history log here; git does that.

## 1. Purpose

A mobile app (iOS and Android) with a Turkish (default) and English interface:

- **Recipes (Tarifler):** Shows recipes from a local database in four widgets: Popüler (Popular), Favoriler (Favorites), Sana Özel (For You), Hızlı Tarifler (Quick Recipes).
- **Home (Ana Sayfa):** The user types ingredients or a request, picks filters, and gets 3 recipe suggestions from Gemini.
- **Calorie analysis:** The user takes a photo or picks one from the gallery; Gemini returns a calorie and macro estimate.
- **Welcome:** Shown once, on first launch. Asks for the user's goal; losing or gaining weight opens a short form that calculates a daily calorie goal, and discovering recipes skips it.
- **Settings (Ayarlar):** Daily calorie goal, food preferences, default servings, language, privacy, and about pages. Preferences only affect AI suggestions.
- There are no user accounts and no cloud sync. The app does not use the backend in `server/` yet (section 9).

## 2. Technology and versions

Source: `package.json`

| Area | Package | Version |
|---|---|---|
| Framework | expo / react-native / react | ^58.0.0 / 0.88.2 / 19.3.0 |
| Language | typescript (`strict`) | ~6.0.3 |
| Navigation | expo-router (file-based) | ~58.1.2 |
| Animation | react-native-reanimated / react-native-worklets | 4.7.1 / 0.13.3 |
| Gestures | react-native-gesture-handler | ~3.3.0 |
| State / persistence | zustand / @react-native-async-storage/async-storage | ^5.0.12 / 2.2.0 |
| Database / files / assets | expo-sqlite / expo-file-system / expo-asset | ~58.0.20 / ~58.0.18 / ~58.0.21 |
| Camera and gallery | expo-image-picker | ~58.0.10 |
| Blur / haptics | expo-blur / expo-haptics | ~58.0.7 / ~58.0.8 |
| Icons | @expo/vector-icons | ^15.0.3 |
| Fonts | @expo-google-fonts/playfair-display, dm-sans | ^0.2.3 |

- AI: Gemini `gemini-2.5-flash`, called with plain `fetch`. No SDK. Google now routes this model to `gemini-3.5-flash-lite`.
- ESLint and automated tests are not set up.

## 3. Folder structure

| Path | Contents |
|---|---|
| `app/` | Root layout (`_layout.tsx`): fonts, splash screen, providers |
| `app/(tabs)/` | Tab layout and three screens: `recipes`, `index` (Home), `settings` |
| `components/home/` | Filters, AI search box, camera, loading screen, calorie result card |
| `components/calorie/` | Calorie counter, macro breakdown bars, macro cards |
| `components/recipes/` | Widget card, list and detail overlays, list row, favorite button |
| `components/navigation/` | Custom floating tab bar |
| `components/shared/` | `AnimatedPressable`, `GlassContainer`, and `RecipeImage` (photo from `imageUrl`, with a placeholder icon) |
| `constants/` | Color, spacing/radius, typography, and shadow constants |
| `services/` | Gemini and camera services; unused `mock*Service.ts` files |
| `services/db/` | SQLite setup (`database.ts`) and all recipe queries (`recipeRepository.ts`) |
| `store/` | Zustand stores: favorites, calories, filters |
| `hooks/` | `useFavorites`: access layer for the favorites store |
| `types/` | `Recipe`, `LLMResponse`, `CalorieResult`, and shared types |
| `data/` | The bundled `recipes.db` and the fallback `mockRecipes.ts` |
| `recipesai_db/` | Source copy of the database, edited in DataGrip |
| `utils/` | `calorieTarget` (daily calorie formula); `delay` is only used by the mock services |
| `assets/` | `brand/` (app icon, splash) and `screens/` (README images) |
| `server/` | Recipe API (section 9); has its own `package.json` and is excluded from the root `tsconfig.json` |

## 4. Data flow

### SQLite (recipes)
1. On first launch, `services/db/database.ts` copies `data/recipes.db` to the device's `SQLite/` folder. If the file already exists, it is **not** copied.
2. If `schema_meta` has no `version` row, the database is treated as invalid and `null` is returned.
3. The connection is a singleton; later calls get the same result.
4. Screens only call functions from `services/db/recipeRepository.ts`.
5. Tags, ingredients, and steps are added with three parallel `IN` queries (no N+1).

Tables: `recipes`, `recipe_tags`, `recipe_ingredients`, `recipe_steps`, `schema_meta`, `recipes_fts` (FTS5). Contents: 8 recipes, all in the `yemek` (food) category.

Widget sources (`app/(tabs)/recipes.tsx`):
- **Popüler:** `getPopularRecipes(20)`
- **Sana Özel:** `getRandomRecipes(5)`; random, not personalized
- **Hızlı Tarifler:** `getQuickRecipes(20, 20)`; the 20 fastest recipes that take 20 minutes or less
- **Favoriler:** `getRecipesByIds(favorites)` combined with `savedAiRecipes`

### Mock fallback
If the database **cannot be opened**, the repository silently falls back to `data/mockRecipes.ts`.
**Query errors** after the database has opened do not fall back to mock data. The only exception is `searchRecipes`, which tries `LIKE` if FTS5 fails.
Gemini has no mock fallback; it throws an error message.

### Zustand and AsyncStorage
| Store | Contents | Persistent? |
|---|---|---|
| `store/favoritesStore.ts` | `favorites` (list of IDs), `savedAiRecipes` (full recipes) | Yes, AsyncStorage key `favorites-storage` |
| `store/calorieStore.ts` | Analysis result, loading and error state | No |
| `store/filterStore.ts` | Selected filter IDs | No |
| `store/settingsStore.ts` | Language, servings, food preferences, goal, body details, `onboarded` | Yes, AsyncStorage key `settings-storage` |

### Gemini (`services/geminiService.ts`)
- **Recipe suggestions:** `RecipeSearchBox` → `suggestRecipes(text, filters)`. Filters, servings, and the food preferences from Settings go into the prompt; they are not used in database queries.
- **Calories:** `CameraCapture` → `cameraService` (base64) → `calorieStore.analyzeImage` → `analyzeFood`.
- `extractJson` pulls the JSON out of the response, and missing fields get default values.
- Suggestion IDs have the form `ai_<timestamp>_<index>` and do not collide between searches.
- The key is the `EXPO_PUBLIC_GEMINI_API_KEY` variable in `.env`.

## 5. Setup and commands

Requirements: Node.js 22.13+ (22.x), 24.3+ (24.x), or 26+; Expo Go with SDK 58 support, or a development build; macOS and Xcode for local iOS builds.

| Command | Purpose |
|---|---|
| `npm install` | Installs dependencies |
| `npx expo start --clear` | Starts the dev server with a clean cache |
| `npm run android` / `npm run ios` | Runs a local native build |
| `npx tsc --noEmit` | Type check |
| `npx expo-doctor@latest` | Checks dependencies and configuration |
| `npx expo install <package>` | Adds an SDK-compatible package |

- Create a `.env` file in the project root with `EXPO_PUBLIC_GEMINI_API_KEY=...`. It is not committed to git.
- `android/` and `ios/` are generated and not committed. Change native settings through `app.json`.
- `overrides.react-dom` in `package.json` prevents an npm React version conflict; don't remove it.
- If npm reports `ERESOLVE` during an SDK upgrade, delete `node_modules` and `package-lock.json`, then run `npm install`. Don't use `--legacy-peer-deps`.

### Updating the database
1. Edit `recipesai_db/recipeai.db`.
2. Run a WAL checkpoint; otherwise the latest changes stay in the `-wal` file.
3. Copy the file over `data/recipes.db` (the `db` asset extension in `metro.config.js` is required for bundling it). The `version` row in `schema_meta` must be present.
4. Delete and reinstall the app on the device (see Known issues, item 2).

## 6. Coding rules

Existing code has some exceptions. These rules apply to new and changed code; don't do bulk refactors just to satisfy them.

### General
- Make the smallest change that works. Don't change behavior or design unless asked.
- Interface text and errors live in `constants/strings.ts`, in Turkish and English. Use `useStrings()` in components and `getStrings()` elsewhere.
- `npx tsc --noEmit` must pass when you finish.
### TypeScript and React
- Each component has its own file, with a `Props` interface and `StyleSheet.create` at the end of the file.
- Wrap list items in `React.memo`, and give every `React.memo` component a `displayName`.
- Use `useCallback` for event handlers, with complete dependency lists.
- Don't use `any`. Add short JSDoc to complex functions.
- Keep the existing relative import style. The `@/` alias is defined but not used.
### Styling
- Color, spacing, radius, font, and shadow values come from `constants/`.
- Don't write fixed styles inline; only data-driven values (such as a recipe's color) may be inline.
- Import `SafeAreaView` from `react-native-safe-area-context`, not from `react-native`.
### Data
- Components don't access `database.ts` directly; they use the repository.
- Bind SQL values with `?`; never build SQL by joining strings. Don't run single-row queries in a loop.
- Access favorites through `hooks/useFavorites.ts`.
- `Recipe` represents both database and Gemini recipes. When adding a field, update both sources and `mockRecipes.ts` together.
- Catch service errors and show them on screen. Never write keys in code.
### Accessibility
- Every touchable element has a translated `accessibilityLabel` and an `accessibilityRole`.
- Report selected or active state with `accessibilityState`. Use `accessibilityViewIsModal` on modals.

## 7. Architecture and design decisions to keep

### Overlay structure
- `RecipeDetailOverlay` is rendered **inside the list `<Modal>`** in `ExpandedOverlay`.
- Don't make it a sibling of the Modal (fragment) or move it to `app/(tabs)/recipes.tsx`; the detail view ends up behind the list.
- The `selectedRecipe` state stays inside `ExpandedOverlay`. Don't expose an `onRecipePress` prop.
- `RecipeSearchBox` also opens `RecipeDetailOverlay` for AI suggestions. Don't write a second detail component.
- The detail view renders nothing when `recipe` is `null`; keep that guard.
- An open overlay updates when its list changes. Don't remove the syncing `useEffect` in `recipes.tsx`.

### Other decisions
- `app/_layout.tsx` waits for the saved settings, then opens `welcome` or the tabs with `Stack.Protected`. Add new root screens inside the `onboarded` group.
- The calorie goal (`utils/calorieTarget.ts`) uses Mifflin-St Jeor: 15% below need to lose, 10% above to gain. Keep the limits: no goal under 18, no deficit when underweight (BMI < 18.5), and a minimum of 1200/1500 kcal.
- Body details stay on the phone and are not sent to Gemini. The app does not track meals; users subtract calories themselves.
- The tab order is fixed: Tarifler, Ana Sayfa, Ayarlar.
- The tab bar uses the types from `expo-router/js-tabs` and the `emitter` / `navigateToTab` props. Don't add `@react-navigation/*`.
- Android uses a semi-transparent background instead of blur (`GlassContainer`), for performance.
- AI recipes are stored as full objects because they don't exist in the database.
- The filter color changes with `withTiming`. `withSpring` overshoots and makes the color flash.
- The recipe detail is full screen: photo on top with the close and heart buttons over it, macros in their own green strip.
- Recipe photos come from `Recipe.imageUrl` (the API field); `RecipeImage` prefixes relative paths with `EXPO_PUBLIC_API_URL`; `servings` is optional and hidden when missing.
- Recipes with a `mealdb-` ID show a TheMealDB source line in the detail view. Attribution is required; don't remove it.
- Error colors stay red and are not part of the green palette.
- There is no "Makrolar" (Macros) heading above the macro cards. The name of the analyzed food is shown in full, never truncated.
- The camera or gallery opens 350 ms after the bottom sheet starts closing, so the Modal can finish closing.
- `database.ts` uses `expo-file-system/legacy` for `documentDirectory`.
- Visual language: dark green (`#12352B`) and plate beige (`#E8DDC7`) on a cream background, serif headings (Playfair Display), DM Sans body text, photo cards. No emoji in the interface.

### Animation constants
Don't change these without an explicit request.

| Animation | Value | File |
|---|---|---|
| Overlay spring | mass 0.7, damping 18, stiffness 180 | both overlays |
| Overlay backdrop | 300 ms, ease-out quad | both overlays |
| Overlay content | translateY 60→0, 50 ms delay | both overlays |
| List stagger | 150 ms + 50 ms per item | both overlays |
| Swipe to close | translationY > 100 or velocityY > 500 | both overlays |
| Overlay close | 200 ms | both overlays |
| Favorite heart | 1→1.4→1; mass 0.3, damping 8 | `FavoriteButton`, `RecipeDetailOverlay` |
| Press effect | 0.96 scale; mass 0.3, damping 10, stiffness 300 | `AnimatedPressable` |
| Active tab | 1.15 scale, 4 px dot | `CustomBottomTab` |
| Filter color | 200 ms | `FilterChip` |
| Bottom sheet | mass 0.6, damping 18, stiffness 200; closes in 220 ms | `CameraCapture` |
| Calorie counter | 800 ms, ease-out cubic | `TotalCaloriesHeader` |
| Breakdown bars | 800 ms cubic; 100 ms + 150 ms per row | `CalorieBreakdownList` |
| Macro cards | mass 0.5, damping 12, stiffness 200; 100 ms per card | `NutrientCard` |

## 8. Known issues (in priority order)

Priority: 1–4 high, 5–9 medium, 10–16 low.

1. **The Gemini key can be extracted from the app.** `EXPO_PUBLIC_` variables are bundled into it. Move the calls to a server before release (planned, section 9). → `services/geminiService.ts`
2. **New recipes don't reach existing users.** The file isn't copied if one already exists on the device, and `version` is never compared. → `services/db/database.ts`
3. **Database recipes are saved to the wrong favorites list.** Their ID should go into `favorites`, but a full copy goes into `savedAiRecipes`; if the recipe is updated later, the favorite keeps the old version. → `components/recipes/FavoriteButton.tsx`, `components/recipes/RecipeDetailOverlay.tsx` (`AiHeartButton`)
4. **Calorie analysis errors are not shown.** The error is written to the store, but no screen reads it. → `store/calorieStore.ts`, `components/home/CameraCapture.tsx`
5. **SDK 58 has not been tested on a real device.** Priorities: swiping overlays closed, the database on first install, the camera, and the Android release build (R8 is on by default).
6. **The swipe code uses an old API.** `PanGestureHandler` is deprecated, and there is no separate `GestureHandlerRootView` inside the Modals; verify on Android. → `components/recipes/ExpandedOverlay.tsx`, `components/recipes/RecipeDetailOverlay.tsx`
7. **Query errors are not caught.** The repository calls have no `catch`, so the widget stays empty. → `app/(tabs)/recipes.tsx`
8. **No message appears if the AI returns an empty list.** → `components/home/RecipeSearchBox.tsx`
9. **The mock fallback is invisible.** Database errors are swallowed without being logged. → `services/db/database.ts`
10. **No recipe has a photo until the API is connected;** a placeholder icon is shown. AI suggestions never have one. → `components/shared/RecipeImage.tsx`
11. **The large widget shows one recipe but opens the whole list.** → `components/recipes/WidgetCard.tsx`
12. **Raw Gemini responses are logged to the console.** → `services/geminiService.ts`
13. **Some recipe texts contain stray line breaks.** → `data/recipes.db`
14. **`npm run build:db` doesn't work;** `data/seed/build-db.js` is not in the repository. → `package.json`
15. **Unused code:** `services/mock*Service.ts`, `utils/delay.ts`, `types/common.ts`, `clearFilters`, the `initialLayout` prop of `ExpandedOverlay`, and the repository's search, tag, category, single-recipe, all-recipes, and exclusion queries.
16. **Outdated comments:** the import comment in `ExpandedOverlay.tsx` mentions a fragment, and `mockRecipes.ts` says it is no longer used. Neither matches the code.

## 9. Planned: Backend (Planlanan: Backend)

**Status: Phase 1 is approved. The Phase 2 code is in `server/`, but it is not deployed and the ~700-recipe database is not imported. Phases 3 and 4 are NOT built.** Sections 1–8 describe the app, which still uses local SQLite and calls Gemini directly.

### Structure
- Railway (Hobby plan), in a `server/` folder in this repository. Images go in a Railway Bucket.
- Node.js, TypeScript, Hono, Railway Postgres.
- Check the current Railway documentation before each phase. `railway.json` is no longer supported; settings live in the dashboard.
- In `server/`: `npm run dev` (in-memory database), `npm test`, `npm run typecheck`, `npm run migrate`, `npm run import -- <file.db> [--dry-run]`.
### Phase 1 — Plan
- Done: the table schema (`server/migrations/`), endpoint list, and migration plan are approved.
### Phase 2 — API and database
- `GET /recipes`: 20 per page; `page`, `q`, `category`, `tag`, `maxPrepTime`, `sort=popular|quick`. `?ids=` fetches up to 100 recipes in order (for favorites).
- `GET /recipes/:id`, `GET /recipes/random?limit=`, `GET /images/:key` (redirects to a signed Bucket link), `GET /health`.
- The import updates by ID and never changes the source file. Recipe IDs must not change. `imageUrl` is `null` until there are images.
- The ~700-recipe file goes in `data/full/` (not in git). Report on its contents and get approval before importing it.
### Phase 3 — Gemini
- `POST /ai/suggest` and `POST /ai/analyze`. The key lives only on the server (`GEMINI_API_KEY`).
- Limits, adjustable through Railway variables: 20 requests per hour per IP, 200 per day in total, 10 MB per request.
- Use `gemini-3.5-flash-lite`; `gemini-2.5-flash` is retired. The free plan is used for now. **Switch to the paid plan before release:** on the free plan, Google uses submitted content, including photos, to improve its products.
### Phase 4 — App
- Load recipes and send AI requests through the API (`EXPO_PUBLIC_API_URL`).
- Fix known issue 3 first. Load page by page, with loading, error, and empty states.
- Offline: show the last loaded recipes, or the bundled 8-recipe `recipes.db` if there are none.
- Remove `EXPO_PUBLIC_GEMINI_API_KEY`.
### Rules
- Don't break favorites or animations. Favorites stay on the phone for now.
- Never write secrets to the repository; list variables in `server/.env.example`.
- Stop at the end of each phase and write down how to test it and what to do in the Railway dashboard.

## 10. Next steps

1. Finish Phase 2 (deploy, import the ~700 recipes), then build Phases 3 and 4. This covers known issues 1 and 2.
2. Fix the other high-priority issues (3 and 4), and test the SDK 58 version on iOS and Android devices.
3. Extend Settings: feedback address (`constants/links.ts`), food log (optional), reminders, dark theme. Update the privacy text when the backend goes live.
4. **Decision pending:** a separate `userdata.db` for user interactions (`user_signals` and `recipe_interactions` tables). It is not settled whether this will be built.
5. A signal-based recommendation engine for "Sana Özel"; depends on item 4.
6. UX candidate: users can mistake the widget card for the recipe list; a short recipe preview could be added to the card.
7. Connect search and tag filtering to the interface (API filters come in Phase 2) or remove the unused local queries; add drink recipes.
