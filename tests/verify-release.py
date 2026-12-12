"""Validate a built release against this checkout. Usage: python tests/verify-release.py <release-directory>"""
import argparse
import base64
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from zipfile import ZipFile
from xml.etree import ElementTree

source = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("release",type=Path)
out = parser.parse_args().release.resolve()
browser = out / "BeforeCredits-Browser"

class Links(HTMLParser):
    def handle_starttag(self,tag,attributes):
        attr=dict(attributes)
        url=attr.get("href","")
        if url and "://" not in url and not url.startswith("#"):
            assert (out/url).is_file(),url

guide=(out/"BeforeCredits-Start.html").read_text("utf-8")
Links().feed(guide)
assert "script src=" not in guide and "connect-src 'none'" in guide
assert (source/"browser/bouncer.js").read_text("utf-8") in guide
assert base64.b64decode(re.search(r'data:image/png;base64,([^"]+)',guide)[1])==(source/"browser/icon128.png").read_bytes()
required_files={"BeforeCredits-Android.apk","BeforeCredits-Windows.exe","BeforeCredits-Practice.html","BeforeCredits-Start.html","BeforeCredits-Browser.zip","BeforeCredits-Firefox-Android.zip","BeforeCredits.user.js","BeforeCredits-Source.zip"}
assert required_files <= {p.name for p in out.iterdir()}, required_files-{p.name for p in out.iterdir()}
with ZipFile(out/"BeforeCredits-Source.zip") as bundle:
    assert bundle.testzip() is None
    names=set(bundle.namelist())
    assert {"LICENSE","README.md","VERIFICATION.md",".github/workflows/windows.yml","browser/bouncer.js","mobile-web/mobile.template.js","tests/practice.cjs","tests/selective.cjs","tests/live-feeds.cjs","tests/site-owners.cjs","tests/overlay-layout.cjs","android/tests/emulator_smoke.py"}<=names
    assert not any(n.lower().endswith((".p12",".jks",".env",".pem",".key",".log")) for n in names)
    for name in names: assert bundle.read(name)==(source/name).read_bytes(),name
with ZipFile(out/"BeforeCredits-Browser.zip") as bundle:
    assert bundle.testzip() is None
    expected={p.name for p in (source/"browser").iterdir() if p.is_file()}|{"LICENSE"}
    assert expected==set(bundle.namelist())=={p.name for p in browser.iterdir() if p.is_file()}
    for name in expected:
        src=source/"LICENSE" if name=="LICENSE" else source/"browser"/name
        assert bundle.read(name)==(browser/name).read_bytes()==src.read_bytes(),name
with ZipFile(out/"BeforeCredits-Firefox-Android.zip") as mobile:
    assert mobile.testzip() is None and mobile.namelist()==["BeforeCredits.user.js"]
    assert mobile.read(mobile.namelist()[0])==(out/"BeforeCredits.user.js").read_bytes()
with tempfile.TemporaryDirectory() as directory:
    subprocess.run([sys.executable, str(source/"mobile-web/build.py"), "--output", directory],check=True)
    assert (Path(directory)/"BeforeCredits.user.js").read_bytes()==(out/"BeforeCredits.user.js").read_bytes(), "Stale mobile bundle"
manifest=json.loads((browser/"manifest.json").read_text("utf-8"))
assert "Browser "+manifest["version"] in guide
assert re.search(r"^// @version\s+(\S+)", (out/"BeforeCredits.user.js").read_text("utf-8"), re.MULTILINE)[1]==manifest["version"]
assert "connect-src 'none'" in manifest["content_security_policy"]["extension_pages"]
for rule in manifest["content_scripts"]:
    for name in rule.get("js",[])+rule.get("css",[]):assert (browser/name).is_file(),name
for name in [*manifest["icons"].values(),manifest["action"]["default_popup"],manifest["background"]["service_worker"],"pass.js","pending.js","offscreen.html"]:
    assert (browser/name).is_file(),name
for script in [*browser.glob("*.js"),out/"BeforeCredits.user.js"]:
    js=script.read_text("utf-8")
    assert not re.search(r"\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource|RTCPeerConnection|WebTransport)\s*\(",js),script
    for imported in re.findall(r'importScripts\(["\']([^"\']+)["\']\)',js):
        assert "/" not in imported and (browser/imported).is_file(),imported
demo=(out/"BeforeCredits-Practice.html").read_text("utf-8")
assert "connect-src 'none'" in demo and "script src=" not in demo
assert base64.b64decode(re.search(r'data:video/webm;base64,([^"]+)',demo)[1])==(browser/"practice.webm").read_bytes()
ns="{http://schemas.android.com/apk/res/android}"
xml=ElementTree.parse(source/"android/src/main/AndroidManifest.xml")
permissions={p.get(ns+"name") for p in xml.findall("uses-permission")}
assert permissions=={"android.permission.MODIFY_AUDIO_SETTINGS"}
service=ElementTree.parse(source/"android/src/main/res/xml/service.xml").getroot()
assert service.get(ns+"canRetrieveWindowContent")=="false"
if (out/"BeforeCredits-Release.zip").is_file():
    with ZipFile(out/"BeforeCredits-Release.zip") as kit:
        assert kit.testzip() is None
        assert required_files | {"SHA256SUMS.txt","BeforeCredits-Demo.mp4","BeforeCredits-Browser/manifest.json"} <= set(kit.namelist())
        for name in kit.namelist():
            assert kit.read(name)==(out/name).read_bytes(),name
        for line in kit.read("SHA256SUMS.txt").decode("ascii").splitlines():
            sha, name=line.split("  ",1)
            assert hashlib.sha256(kit.read(name)).hexdigest()==sha,name
if (out/"BeforeCredits-Live-Smoke.zip").is_file():
    with ZipFile(out/"BeforeCredits-Live-Smoke.zip") as smoke:
        assert smoke.testzip() is None
        report_name="BeforeCredits-Live-Smoke.html"
        names=set(smoke.namelist())
        assert {report_name,"live-smoke/overview.jpg"} <= names
        for name in names:
            assert smoke.read(name)==(out/name).read_bytes(),name
        report=smoke.read(report_name).decode("utf-8")
        for image_name in re.findall(r'<img\b[^>]*\bsrc="([^"]+)"',report):
            assert image_name.startswith("live-smoke/") and image_name in names,image_name
print("PASS setup links, all named artifacts, source/unpacked/package byte equality, MIT license, extension CSP, local imports, static runtime egress audit, embedded clip, Android permission declarations")
