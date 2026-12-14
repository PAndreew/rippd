# Pharaoh

An SVG sliding-memory game for 1–5 people on one device. Choose Top view or 3D view without restarting. Saves locally when browser storage is enabled. No account or server needed for play.

## Run and publish

Use Node 22. Run `npm ci`, then `npm run dev`. Run `npm test` for rules tests. `npm run build` makes a self-contained `dist/index.html` that also works offline.

Create an empty `PAndreew/pharaoh` repository. With GitHub authenticated and the remote configured, run `git push -u origin main`. In Vercel choose **Add New → Project**, import the repository, select **Vite**, and use `npm run build` with output directory `dist`. No environment variables required.

## Design

The supplied photos inform the 8×6 gold tray and 47 red, blue and gold pieces. Original vector artwork. Based on the [French rules](https://regle.escaleajeux.fr/rams2_rg.pdf), using the simplified variant with sandstorms only, plus solo play. This edition uses its own treasure designs, point distribution, storm timing and optional 12-card quick game. No duel, scorpion, strength or advanced token variants. No online multiplayer.

Fonts: Cinzel and DM Sans via Fontsource (SIL Open Font License).
