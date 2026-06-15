---
name: x-index-fund-post
description: Draft Japanese X/Twitter posts for index-fund forecast updates by gathering current market values and fund reference data, then back up the final post text. Use when the user wants Codex to fill an X post with retrieved values for USD/JPY, オルカン, S&P500, NAS100, FANG+, Japanese mutual-fund NAV forecasts, record-high NAV references, or similar daily investment-trust market posts.
---

# X Index Fund Post

## Overview

Create a concise Japanese X post for daily index-fund forecast updates. Retrieve current values, verify dates and sources, avoid invented numbers, then format the result in the user's preferred emoji-rich style.

## Workflow

1. Confirm the target timestamp in Japan time. If the user gives a relative date such as "today", resolve it to an absolute date.
2. Retrieve current USD/JPY and any requested market or fund values with web access. Prefer official fund pages, asset-manager NAV histories, exchange/index providers, or reputable finance data pages.
3. For each requested fund, distinguish between:
   - **confirmed value**: published NAV, official historical NAV, or official record high.
   - **forecast value**: estimated daily movement based on underlying market and FX data.
4. Do not fill missing values by guesswork. Use `取得不可` for unavailable fields and briefly note the missing source if the user asks for explanation.
5. Check record-high NAV values from historical NAV data when possible. Treat a value as "史上最高値" only when it is confirmed from the fund's history.
6. Draft the X post in Japanese. Keep it concise, readable, and close to 280 characters unless the user requests a longer version.
7. Save the final post text as a UTF-8 `.txt` backup in `C:\Users\user\Desktop\X\post` unless the user explicitly says not to. Create the directory if missing and never overwrite an existing backup.
8. If exact source details are useful, provide a short note outside the post. If the user asks for "投稿文だけ", output only the post in chat, but still save the backup.

## Calculation Guidance

- Use the same calculation basis consistently within one post.
- For Japanese mutual-fund forecast posts, calculate or summarize expected percentage movement only when the underlying index movement, FX movement, and fund exposure are available enough to support it.
- Label values as forecast by wording such as `予想`, and keep the disclaimer.
- If a fund has currency hedging, dividends, corporate actions, non-US holdings, valuation timing differences, or other mechanics that materially affect the estimate, mention that the forecast may deviate.
- Preserve signs and full-width/half-width readability: use `+0.41%`, `-0.84%`, or `±0.00%`.
- For weather-style reaction emoji, use:
  - `🚀` for strong gains, usually `+1.00%` or above.
  - `🌤️` for moderate gains.
  - `🟦` or `😐` for near-flat values.
  - `🌧️` for moderate losses.
  - `☔` for larger losses.

## Output Style

Use this default template unless the user supplies another one:

```text
予想（{time_jst}）🔔 {date_label} インデックス投信

ドル円 🇺🇸/🇯🇵 {usd_jpy}円 {usd_jpy_change} {usd_jpy_emoji}

✨投資信託
🌐 オルカン　{all_country_pct} {all_country_emoji}
🗽 S&P500　{sp500_pct} {sp500_emoji}
💻 NAS100　{nas100_pct} {nas100_emoji}
⚡ FANG＋　{fang_pct} {fang_emoji}

📌参考
【史上最高値】
🌐 オルカン　{all_country_high}（{all_country_high_date}）
🗽 S&P500　{sp500_high}（{sp500_high_date}）
💻 NAS100　{nas100_high}（{nas100_high_date}）
⚡ FANG＋　{fang_high}（{fang_high_date}）

※予想であり、外れる可能性もあります
```

Keep emoji elegant and consistent. Prefer `🌐`, `🗽`, `💻`, and `⚡` for the four fund rows unless the user asks for a different tone.

## Backup Behavior

- Use `C:\Users\user\Desktop\X\post` as the default backup directory.
- Save only the final X post body, not source notes or internal reasoning.
- Use descriptive filenames such as `20260613_070000_index-fund-post.txt`. If a filename already exists, append `_2`, `_3`, and so on.
- When using `scripts/format_post.py`, rely on its default backup behavior or pass `--backup-dir` to override the location.

## Resources

- Read `references/data-sources.md` when choosing data sources, checking what counts as confirmed versus forecast data, or explaining limitations.
- Use `scripts/format_post.py` when the values are already gathered and a deterministic post formatter plus backup is useful.
