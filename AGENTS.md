# AGENTS.md
Android + iOS app: React Native + Expo, TypeScript (.tsx). Made on a phone in Termux.
- No package.json yet? `npx create-expo-app@latest . --template blank-typescript` (folder not empty: make it in a temp folder, copy here).
- Metro runs .ts/.tsx directly: no build step. `npx tsc --noEmit` checks types; don't let type errors block a working change.
- Stay Expo Go compatible. Add packages with `npx expo install <pkg>`. Keep react-dom, react-native-web, @expo/metro-runtime.
- Don't start dev servers: the app's Preview tab runs `npx expo start`.
- Expo SDK: Preview moves `expo` in package.json to the SDK of Expo Go on this phone (and runs `expo install --fix`). Keep that version; don't upgrade it.
- APK/AAB: never build it yourself. Tell the user to tap the green Build APK button at the top of this project's page; it builds on GitHub and gives the download link. Its failures come to you via Fix with AI: fix the code, commit, then ask the user to tap Build APK again. Don't edit `.github/workflows/pocketbunty-apk.yml` (the app rewrites it). It runs `expo prebuild` + Gradle on GitHub (never EAS). Keep `expo.android.package` in app.json. `android/` and `ios/` are generated: not in git.
- Git: stay on `main`. Commit each finished change with a clear message; push if there is a remote. No new branches, PRs or force-push unless the user asks.
