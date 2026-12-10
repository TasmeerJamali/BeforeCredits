"""Bundle the checked-in guard for Safari Userscripts and Violentmonkey."""

import argparse
import json
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


HERE = Path(__file__).resolve().parent


def build(output: Path) -> None:
    shared = HERE.parent / "browser"
    parts = {
        "GUARD_CSS": json.dumps((shared / "guard.css").read_text(encoding="utf-8")),
        "CONTROL_CSS": json.dumps((HERE / "control.css").read_text(encoding="utf-8")),
        "POLICY_JS": (shared / "policy.js").read_text(encoding="utf-8"),
        "BOUNCER_JS": (shared / "bouncer.js").read_text(encoding="utf-8"),
        "FX_JS": (shared / "fx.js").read_text(encoding="utf-8"),
        "MATCHER_JS": (shared / "matcher.js").read_text(encoding="utf-8"),
        "GUARD_JS": (shared / "guard.js").read_text(encoding="utf-8"),
    }
    template = (HERE / "mobile.template.js").read_text(encoding="utf-8")
    script = re.sub(r"/\* @bundle ([A-Z_]+) \*/", lambda match: parts[match[1]], template)
    license_text = (HERE.parent / "LICENSE").read_text(encoding="utf-8")
    payload = (script + "\n/*\n" + license_text + "\n*/\n").encode("utf-8")
    output.mkdir(parents=True, exist_ok=True)
    name = "BeforeCredits.user.js"
    (output / name).write_bytes(payload)
    archive = output / "BeforeCredits-Firefox-Android.zip"
    with ZipFile(archive, "w") as bundle:
        entry = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        bundle.writestr(entry, payload, compress_type=ZIP_DEFLATED)
    with ZipFile(archive) as bundle:
        if bundle.namelist() != [name] or bundle.testzip() or bundle.read(name) != payload:
            raise ValueError("Import ZIP failed its integrity check.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True, help="Destination for both phone packages")
    build(parser.parse_args().output)
