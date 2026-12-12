"""Package the browser extension, offline trial, guide and source. Native binaries build independently."""
import argparse
import base64
import hashlib
import re
import shutil
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("output", type=Path, help="Release folder outside the source tree")
parser.add_argument("--bundle", action="store_true", help="Also collect the already-built native apps, mobile scripts and recorded demo into a shareable ZIP")
parser.add_argument("--smoke-evidence", action="store_true", help="Include a reviewed BeforeCredits-Live-Smoke.zip with this release")
options = parser.parse_args()
destination = options.output.resolve()
if destination == root or root in destination.parents:
    parser.error("Choose an output folder outside the source tree.")
destination.mkdir(parents=True, exist_ok=True)
browser = root / "browser"

def archive(directory, filename, files):
    with zipfile.ZipFile(destination / filename, "w", zipfile.ZIP_DEFLATED) as output:
        for file in sorted(files):
            entry=zipfile.ZipInfo(file.relative_to(directory).as_posix(), (2026,12,10,0,0,0))
            entry.external_attr=0o100644 << 16
            output.writestr(entry, file.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)

unpacked = destination / "BeforeCredits-Browser"
unpacked.mkdir(exist_ok=True)
browser_assets = [file for file in browser.iterdir() if file.is_file()]
for file in [*browser_assets, root / "LICENSE"]:
    shutil.copyfile(file, unpacked / file.name)
archive(unpacked, "BeforeCredits-Browser.zip", (unpacked / f.name for f in [*browser_assets, root/"LICENSE"]))
trial = (browser / "practice.html").read_text(encoding="utf-8")
trial = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: "<style>" + (browser / m[1]).read_text(encoding="utf-8") + "</style>", trial)
js_files = re.findall(r'<script src="([^"]+)" defer></script>', trial)
trial = re.sub(r'<script src="[^"]+" defer></script>', "", trial)
scripts = "\n".join("<script>\n" + (browser / name).read_text(encoding="utf-8") + "\n</script>" for name in js_files)
trial = trial.replace("</body>", scripts + "</body>")
trial = trial.replace("</html>", "<!--\n" + (root / "LICENSE").read_text(encoding="utf-8") + "\n-->\n</html>")
clip = base64.b64encode((browser / "practice.webm").read_bytes()).decode("ascii")
trial = trial.replace('src="practice.webm"', 'src="data:video/webm;base64,' + clip + '"')
(destination / "BeforeCredits-Practice.html").write_text(trial,encoding="utf-8")
guide = (root / "Start-here.html").read_text(encoding="utf-8")
icon = base64.b64encode((browser / "icon128.png").read_bytes()).decode("ascii")
guide = guide.replace('src="browser/icon128.png"', 'src="data:image/png;base64,' + icon + '"')
art = (browser / "bouncer.js").read_text(encoding="utf-8")
guide = guide.replace('<script src="browser/bouncer.js"></script>', "<script>\n" + art + "\n</script>")
(destination / "BeforeCredits-Start.html").write_text(guide, encoding="utf-8")
# Use a source-file allowlist so native signing keys, build caches and binaries are never bundled.
source_exts = {".md",".html",".css",".js",".cjs",".json",".xml",".py",".ps1",".cs",".csproj",".manifest",".java",".swift",".pbxproj",".entitlements",".xcprivacy",".xcscheme",".png",".webm",".yml",".svg"}
reviewed_images = {"docs/screenshots/" + image for image in ("youtube-search.jpg","instagram-reel.jpg","reddit-community.jpg","x-search.jpg")}
def include_source(file):
    relative = file.relative_to(root)
    if not file.is_file() or set(relative.parts) & {".git","node_modules","bin","obj","build","__pycache__"}:
        return False
    return file.suffix in source_exts or file.name in {"LICENSE",".gitignore",".gitattributes","CODEOWNERS"} or relative.as_posix() in reviewed_images
archive(root,"BeforeCredits-Source.zip",(file for file in root.rglob("*") if include_source(file)))

if options.bundle:
    files=[destination/name for name in (
        "BeforeCredits-Start.html","BeforeCredits-Practice.html","BeforeCredits-Demo.mp4",
        "BeforeCredits-Browser.zip","BeforeCredits-Android.apk","BeforeCredits-Windows.exe",
        "BeforeCredits-Firefox-Android.zip","BeforeCredits.user.js","BeforeCredits-Source.zip")]
    if options.smoke_evidence:
        files.append(destination/"BeforeCredits-Live-Smoke.zip")
    missing=[f.name for f in files if not f.is_file()]
    if missing: parser.error("First build or record: "+", ".join(missing))
    checksums=destination/"SHA256SUMS.txt"
    checksums.write_text("".join(hashlib.sha256(f.read_bytes()).hexdigest()+"  "+f.name+"\n" for f in files),encoding="ascii")
    archive(destination,"BeforeCredits-Release.zip",[*files,checksums,*(unpacked / f.name for f in [*browser_assets,root/"LICENSE"])])
