# RecipeAI

A mobile app for discovering recipes and tracking calorie intake. Browse curated recipe collections, get recipe ideas from Google Gemini by typing your ingredients, and estimate the calories in your food from a photo. The app's interface is in Turkish.

Built with Expo SDK 58 and React Native 0.88.

---

## Screenshots

<table>
  <tr>
    <td align="center"><img src="assets/2.jpeg" width="200" alt="Recipes screen"/></td>
    <td align="center"><img src="assets/1.jpeg" width="200" alt="Recipe list overlay"/></td>
    <td align="center"><img src="assets/5.JPG" width="200" alt="Recipe detail overlay"/></td>
  </tr>
  <tr>
    <td align="center">Recipes</td>
    <td align="center">Recipe List</td>
    <td align="center">Recipe Detail</td>
  </tr>
  <tr>
    <td align="center"><img src="assets/3.jpeg" width="200" alt="Home screen"/></td>
    <td align="center"><img src="assets/4.JPG" width="200" alt="AI recipe suggestions"/></td>
    <td align="center"><img src="assets/6.JPG" width="200" alt="Calorie result"/></td>
  </tr>
  <tr>
    <td align="center">Home</td>
    <td align="center">AI Suggestions</td>
    <td align="center">Calorie Result</td>
  </tr>
</table>

---

## Getting Started

**Requirements**

- Node.js 22.13+ (22.x), 24.3+ (24.x), or 26+
- Expo Go with SDK 58 support, a development build, or an iOS/Android simulator
- The recipe server from `server/`, for recipe suggestions, calorie analysis, and photos

**Install dependencies**

```bash
npm install
```

**Set the server address**

Create a `.env` file in the project root:

```
EXPO_PUBLIC_API_URL=https://your-server.example.com
```

`EXPO_PUBLIC_` values are bundled into the app and can be extracted from it, so never put a secret there. The Gemini key belongs only on the server; see `server/.env.example`. Without the server, the app shows its bundled recipes.

**Start the development server**

```bash
npx expo start --clear
```

Then press `i` for the iOS simulator, `a` for Android, or scan the QR code with Expo Go.

---

## Folder Structure

```
recipeAI/
├── app/             # Screens and layouts (expo-router)
├── components/      # UI: home, recipes, calorie, navigation, shared
├── constants/       # Colors, spacing, typography, shadows
├── data/            # Bundled SQLite recipe database
├── hooks/           # useFavorites, usePagedRecipes
├── recipesai_db/    # Old test database (unused)
├── server/          # Recipe and AI server (Hono, Postgres)
├── services/        # Server API, AI, camera, and SQLite access (services/db)
├── store/           # Zustand stores: favorites, calories, filters
└── types/           # Shared TypeScript types
```

See [AGENTS.md](AGENTS.md) for architecture, coding rules, and known issues.

---

## Tech Stack

| Category | Library |
|---|---|
| Framework | Expo SDK 58, React Native 0.88, React 19.3 |
| Language | TypeScript 6.0 |
| Navigation | expo-router 58 (file-based) |
| Animation | react-native-reanimated 4.7 |
| Gestures | react-native-gesture-handler 3.3 |
| State management | Zustand 5 |
| Database | expo-sqlite |
| Storage | @react-native-async-storage/async-storage |
| AI | Google Gemini, called only by the server |
| Camera, gallery, images | expo-image-picker, expo-image-manipulator, expo-image |
| Fonts | Playfair Display, DM Sans (expo-google-fonts) |
| UI effects | expo-blur (glassmorphism) |
| Icons | @expo/vector-icons |

---

## Features

**Recipes screen**

- Four expandable widget cards: Popular, Favorites, For You (a random selection), and Quick Recipes
- Tapping a widget opens an overlay with its recipe list; tapping a recipe opens ingredients, steps, and macros
- Overlays close by swiping down, tapping outside, or using the close button
- Recipes and photos come from the server; a bundled SQLite database keeps all recipes available offline
- Favorites, including AI suggestions, persist across sessions

**Home screen**

- Multi-select filter chips (quick, vegan, gluten-free, and more)
- AI search box: type ingredients or a meal idea to get recipe suggestions from Gemini
- Take a photo or pick one from the gallery to get a calorie estimate from Gemini
- Calorie result card with an animated total, macro breakdown bars, and protein, carbs, and fat cards

**Settings screen**

- Placeholder, ready for future profile, language, and notification settings

**General**

- Custom floating bottom tab bar with a glassmorphism effect (semi-transparent background on Android)
- Spring-based animations
- Warm cream color palette with a serif display font

---

## Notes

- Recipe suggestions and calorie analysis need an internet connection.
- Calorie and macro values are AI estimates.
- Without internet, recipes come from the bundled database, and only photos seen before are shown.

Made by Demokan Turan and Oğuz Kaan Kaya
