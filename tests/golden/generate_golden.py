"""Regenerate the golden fixtures. Run only on purpose, from the repo root:

    python tests/golden/generate_golden.py

Review the git diff afterwards: any change means pricing or export output
changed. The regression tests fail until the fixtures are updated on purpose.
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT), str(ROOT / "tests")]

import golden_support as gold  # noqa: E402


def main() -> None:
    gold.GOLDEN_DIR.mkdir(exist_ok=True)
    count = 0
    for preset in gold.PRESETS:
        for users in gold.USER_COUNTS:
            text = json.dumps(gold.build_json(preset, users), indent=2) + "\n"
            gold.json_path(preset, users).write_text(text, encoding="utf-8", newline="\n")
            md = gold.build_markdown(preset, users)
            gold.md_path(preset, users).write_text(md, encoding="utf-8", newline="\n")
            count += 2
    print(f"Wrote {count} fixture files to {gold.GOLDEN_DIR}")


if __name__ == "__main__":
    main()
