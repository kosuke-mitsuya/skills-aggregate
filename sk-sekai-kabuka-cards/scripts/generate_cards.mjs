import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const DEFAULT_URL = "https://sekai-kabuka.com/pc-index.html";
const DEFAULT_LABELS = [
  "ドル円",
  "全世界株式",
  "S&P500",
  "FANG+",
  "ナスダック",
  "サンデーゴールド",
  "日経平均",
  "TOPIX",
  "恐怖指数",
];

const ALIASES = {
  "ドル円": ["ドル円", "USD\\s*/?\\s*JPY"],
  "全世界株式": ["全世界株式"],
  "オルカン": ["全世界株式\\s*オルカン", "オルカン"],
  "S&P500": ["S\\s*&\\s*P\\s*500", "S＆P500", "Ｓ＆Ｐ500"],
  "FANG+": ["FANG\\+", "FANG"],
  "ナスダック": ["ナスダック", "NASDAQ"],
  "サンデーゴールド": ["サンデーゴールド"],
  "日経平均": ["日経平均", "日経\\s*225", "NIKKEI"],
  "TOPIX": ["TOPIX"],
  "恐怖指数": ["恐怖指数", "VIX"],
};

function parseArgs(argv) {
  const args = {
    url: DEFAULT_URL,
    output: null,
    labels: [...DEFAULT_LABELS],
    columns: 3,
    gap: 4,
    background: "#e9e9e9",
    timeoutMs: 45000,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--url") args.url = argv[++i];
    else if (arg === "--output") args.output = argv[++i];
    else if (arg === "--columns") args.columns = Number(argv[++i]);
    else if (arg === "--gap") args.gap = Number(argv[++i]);
    else if (arg === "--background") args.background = argv[++i];
    else if (arg === "--timeout-ms") args.timeoutMs = Number(argv[++i]);
    else if (arg === "--labels") {
      args.labels = [];
      while (argv[i + 1] && !argv[i + 1].startsWith("--")) args.labels.push(argv[++i]);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return args;
}

function patternsFor(label) {
  return ALIASES[label] ?? [label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")];
}

async function launchBrowser() {
  for (const options of [{ channel: "chrome" }, { channel: "msedge" }, {}]) {
    try {
      return await chromium.launch({ headless: true, ...options });
    } catch {
      // Try the next available browser.
    }
  }
  throw new Error("Could not launch Chromium. Run: npx -y playwright install chromium");
}

async function findCards(page, labels, timeoutMs) {
  await page.waitForFunction(
    (items) => {
      const cards = Array.from(document.querySelectorAll("div.s-1, div.s-2"));
      if (cards.length < 10) return false;
      const text = cards.map((card) => `${card.innerText || ""} ${card.textContent || ""}`).join(" ");
      return items.some((item) =>
        item.patterns.some((pattern) => new RegExp(pattern, "iu").test(text)),
      );
    },
    labels.map((label) => ({ label, patterns: patternsFor(label) })),
    { timeout: timeoutMs },
  );
  await page.waitForTimeout(1200);

  return page.evaluate((items) => {
    const cards = Array.from(document.querySelectorAll("div.s-1, div.s-2"));
    const candidates = cards
      .map((card, index) => {
        const link = card.querySelector('a[href*="/c/"]');
        const img = card.querySelector("img");
        const text = [
          card.innerText,
          card.textContent,
          link?.getAttribute("aria-label"),
          link?.getAttribute("href"),
          img?.getAttribute("alt"),
        ]
          .filter(Boolean)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        card.setAttribute("data-skc-index", String(index));
        const rect = card.getBoundingClientRect();
        return { index, text, visible: rect.width > 40 && rect.height > 40 };
      })
      .filter((candidate) => candidate.visible);

    const selected = [];
    for (const item of items) {
      const found = candidates.find((candidate) =>
        item.patterns.some((pattern) => new RegExp(pattern, "iu").test(candidate.text)),
      );
      if (!found) {
        return {
          ok: false,
          missing: item.label,
          candidates: candidates.map((candidate) => candidate.text).slice(0, 80),
        };
      }
      selected.push({ label: item.label, index: found.index, text: found.text });
    }
    return { ok: true, selected };
  }, labels.map((label) => ({ label, patterns: patternsFor(label) })));
}

async function captureCards(page, selected) {
  const captures = [];
  for (const card of selected) {
    const locator = page.locator(`[data-skc-index="${card.index}"]`).first();
    const box = await locator.boundingBox();
    const png = await locator.screenshot({ type: "png" });
    captures.push({
      label: card.label,
      width: Math.ceil(box.width),
      height: Math.ceil(box.height),
      dataUrl: `data:image/png;base64,${png.toString("base64")}`,
    });
  }
  return captures;
}

async function removeChartGrayOverlay(page) {
  await page.evaluate(() => {
    for (const img of document.querySelectorAll('img[src^="data:image/svg+xml"]')) {
      const src = img.getAttribute("src");
      const prefix = "data:image/svg+xml,";
      if (!src?.startsWith(prefix)) continue;
      const svg = decodeURIComponent(src.slice(prefix.length));
      const cleaned = svg.replace(/\.shd\{fill:\s*rgba\(128,128,128,0\.5\);\}/g, ".shd{fill:rgba(0,0,0,0);}");
      if (cleaned !== svg) {
        img.setAttribute("src", `${prefix}${encodeURIComponent(cleaned)}`);
      }
    }
  });
}

async function compose(browser, captures, args) {
  const cardWidth = Math.max(...captures.map((capture) => capture.width));
  const cardHeight = Math.max(...captures.map((capture) => capture.height));
  const columns = Math.max(1, args.columns);
  const rows = Math.ceil(captures.length / columns);
  const width = columns * cardWidth + (columns - 1) * args.gap;
  const height = rows * cardHeight + (rows - 1) * args.gap;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });

  const images = captures
    .map(
      (capture, index) =>
        `<img src="${capture.dataUrl}" alt="${capture.label}" style="position:absolute;left:${
          (index % columns) * (cardWidth + args.gap)
        }px;top:${Math.floor(index / columns) * (cardHeight + args.gap)}px;width:${capture.width}px;height:${capture.height}px;">`,
    )
    .join("");

  await page.setContent(`<!doctype html>
    <html>
      <body style="margin:0;background:${args.background};">
        <div id="output" style="position:relative;width:${width}px;height:${height}px;background:${args.background};overflow:hidden;">${images}</div>
      </body>
    </html>`);
  const png = await page.locator("#output").screenshot({ type: "png" });
  await page.close();
  return png;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const output = args.output
    ? path.resolve(args.output)
    : path.join(os.homedir(), "Downloads", "sekai-kabuka-summary.png");
  const browser = await launchBrowser();

  try {
    const context = await browser.newContext({
      viewport: { width: 960, height: 1800 },
      deviceScaleFactor: 1,
      locale: "ja-JP",
    });
    const page = await context.newPage();
    await page.route("**/*", (route) => {
      const request = route.request();
      const url = request.url();
      if (
        request.resourceType() === "media" ||
        url.includes("doubleclick") ||
        url.includes("googlesyndication")
      ) {
        return route.abort();
      }
      return route.continue();
    });

    await page.goto(args.url, { waitUntil: "domcontentloaded", timeout: args.timeoutMs });
    await page.addStyleTag({
      content: ".雕,.綸{display:none!important;}",
    });
    const result = await findCards(page, args.labels, args.timeoutMs);
    if (!result.ok) {
      console.error(`Missing card: ${result.missing}`);
      console.error("Candidates:");
      for (const candidate of result.candidates) console.error(`- ${candidate}`);
      process.exitCode = 2;
      return;
    }

    await removeChartGrayOverlay(page);
    const captures = await captureCards(page, result.selected);
    const png = await compose(browser, captures, args);
    await writeFile(output, png);
    console.log(output);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
