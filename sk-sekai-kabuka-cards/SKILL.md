---
name: sk-sekai-kabuka-cards
description: Generate a combined PNG of mini chart cards from sekai-kabuka.com. Use when Codex needs to extract Japanese market/index cards such as USD/JPY, All Country/Orcan, S&P500, FANG+, Nasdaq, or similar items from 世界の株価 and arrange them into one image.
---

# SK Sekai Kabuka Cards

## Workflow

Use `scripts/generate_cards.mjs` to create a site-like PNG from `https://sekai-kabuka.com/pc-index.html`.

Default output is arranged in a 3 x 3 layout with these cards:

- ドル円
- 全世界株式 / オルカン
- S&P500
- FANG+
- ナスダック
- サンデーゴールド
- 日経平均
- TOPIX
- 恐怖指数

Run from the skill directory or pass an absolute script path:

```bash
npm install
npm run generate
```

By default, save the generated image to the user's Downloads folder as `sekai-kabuka-summary.png`.
Use `--output` only when the user explicitly asks for a different destination.

To specify different cards, pass labels in display order:

```bash
npm run generate -- --labels "ドル円" "S&P500" "ナスダック"
```

## Implementation Notes

- Prefer the bundled script over manually recreating the image.
- The script uses Playwright to render the live page, finds cards by text or chart alt text, captures each card, and combines them with a light gray background in a browser canvas-like layout.
- If Chromium bundled with Playwright is unavailable, the script attempts installed Chrome or Edge channels.
- The site content is live and values change. Do not hard-code prices, percentages, or chart images.
- If a label is not found, inspect the candidate list printed by the script and retry with a label that appears on the site.

## Dependencies

Run `npm install` in the skill directory before first use. If the browser runtime is missing, install it once:

```bash
npx -y playwright install chromium
```
