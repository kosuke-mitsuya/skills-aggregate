#!/usr/bin/env python3
r"""Format and back up a Japanese X post for index-fund forecast data.

Input JSON can be passed as a file path argument or through stdin.
By default, the final post body is saved to C:\Users\user\Desktop\X\post.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")


DEFAULT_BACKUP_DIR = Path(r"C:\Users\user\Desktop\X\post")
DEFAULT_FUNDS = [
    ("all_country", "オルカン", "🌐"),
    ("sp500", "S&P500", "🗽"),
    ("nas100", "NAS100", "💹"),
    ("fang", "FANG＋", "⚡"),
]


def as_text(value: Any, fallback: str = "未取得") -> str:
    if value is None:
        return fallback
    text = str(value).strip()
    return text if text else fallback


def pct_text(value: Any) -> str:
    text = as_text(value)
    if text == "未取得":
        return text
    normalized = text.replace("％", "%").replace("−", "-").replace("竏・", "-")
    if normalized.endswith("%"):
        normalized = normalized[:-1]
    try:
        number = Decimal(normalized)
    except (InvalidOperation, ValueError):
        return text
    if number == 0:
        return f"0.00%"
    if number > 0:
        return f"+{number:.2f}%"
    return f"{number:.2f}%"


def mood_emoji(value: Any) -> str:
    try:
        text = str(value).replace("%", "").replace("+", "").replace("−", "-")
        number = Decimal(text)
    except (InvalidOperation, ValueError):
        return "🌤"
    if number >= Decimal("1.00"):
        return "☀"
    if number > Decimal("0.05"):
        return "🌤"
    if number >= Decimal("-0.05"):
        return "⛅"
    if number > Decimal("-1.00"):
        return "🌧"
    return "⛈"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", nargs="?", help="JSON input file. Reads stdin when omitted.")
    parser.add_argument(
        "--backup-dir",
        default=str(DEFAULT_BACKUP_DIR),
        help="Directory for UTF-8 .txt backups.",
    )
    parser.add_argument("--filename", help="Optional backup filename.")
    parser.add_argument("--no-backup", action="store_true", help="Print only; do not save a backup.")
    return parser.parse_args()


def load_payload(input_path: str | None) -> dict[str, Any]:
    if input_path:
        return json.loads(Path(input_path).read_text(encoding="utf-8"))
    return json.load(sys.stdin)


def build_post(data: dict[str, Any]) -> str:
    funds = data.get("funds", {})
    lines = [
        f"予想（{as_text(data.get('time_jst'))}） {as_text(data.get('date_label'))} インデックス投信",
        "",
        (
            f"ドル円 / {as_text(data.get('usd_jpy'))}円 "
            f"{pct_text(data.get('usd_jpy_change', 0))} "
            f"{as_text(data.get('usd_jpy_emoji'), '⛅')}"
        ),
        "",
        "✨投資信託",
    ]

    for key, label, icon in DEFAULT_FUNDS:
        item = funds.get(key, {})
        pct = pct_text(item.get("pct"))
        emoji = as_text(item.get("emoji"), mood_emoji(pct))
        lines.append(f" {icon} {label}\u3000{pct} {emoji}")

    lines.extend(["", "📌史上最高値", ""])

    for key, label, icon in DEFAULT_FUNDS:
        item = funds.get(key, {})
        high = as_text(item.get("high"))
        high_date = as_text(item.get("high_date"))
        lines.append(f" {icon} {label}\u3000{high}（{high_date}）")

    lines.extend(["", "※予想であり、外れる可能性もあります"])
    return "\n".join(lines)


def safe_filename(name: str) -> str:
    sanitized = re.sub(r'[<>:"/\\\\|?*\\x00-\\x1f]', "-", name).strip(" .")
    return sanitized or "index-fund-post.txt"


def backup_filename(data: dict[str, Any], filename: str | None) -> str:
    if filename:
        name = safe_filename(filename)
        return name if name.lower().endswith(".txt") else f"{name}.txt"

    now = datetime.now()
    time_text = as_text(data.get("time_jst"), now.strftime("%H:%M:%S"))
    digits = re.sub(r"\D", "", time_text)
    if len(digits) == 3:
        digits = f"0{digits}"
    if len(digits) == 4:
        digits = f"{digits}00"
    if len(digits) != 6:
        digits = now.strftime("%H%M%S")
    return f"{now:%Y%m%d}_{digits}_index-fund-post.txt"


def unique_path(directory: Path, filename: str) -> Path:
    path = directory / filename
    if not path.exists():
        return path
    stem = path.stem
    suffix = path.suffix
    counter = 2
    while True:
        candidate = directory / f"{stem}_{counter}{suffix}"
        if not candidate.exists():
            return candidate
        counter += 1


def save_backup(post: str, data: dict[str, Any], backup_dir: str, filename: str | None) -> Path:
    directory = Path(backup_dir)
    directory.mkdir(parents=True, exist_ok=True)
    path = unique_path(directory, backup_filename(data, filename))
    path.write_text(post + "\n", encoding="utf-8")
    return path


def main() -> int:
    args = parse_args()
    data = load_payload(args.input)
    post = build_post(data)
    print(post)

    if not args.no_backup:
        path = save_backup(post, data, args.backup_dir, args.filename)
        print(f"Backup saved: {path}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
