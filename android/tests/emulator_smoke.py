"""Exercise the release on a disposable Pixel 2, API 28 Google APIs, in portrait.

Python 3.9+ and Pillow. All ADB commands target the explicit test serial.
The host emulator console captures its own synthetic display for motion checks.
"""
import argparse
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import time
import xml.etree.ElementTree as ET

from PIL import Image, ImageChops

PACKAGE = "app.beforecredits.shield"
MAIN = PACKAGE + "/.MainActivity"
SERVICE = PACKAGE + "/.ShieldService"
CLOCK = "com.google.android.deskclock/com.android.deskclock.DeskClock"


class Emulator:
    def __init__(self, adb, serial):
        if not re.fullmatch(r"emulator-\d+", serial):
            raise ValueError("Use the emulator's explicit console serial.")
        self.command = [adb, "-s", serial]
        name = self.shell("getprop", "ro.kernel.qemu.avd_name")
        if name != "BeforeCredits_Bouncer_QA" or self.shell("getprop", "ro.kernel.qemu") != "1":
            raise ValueError("This script uses only a disposable AVD named BeforeCredits_Bouncer_QA.")
        if "1080x1920" not in self.shell("wm", "size") or "420" not in self.shell("wm", "density"):
            raise ValueError("The button-position checks require the documented Pixel 2 display.")
        if self.shell("getprop", "ro.build.version.sdk") != "28":
            raise ValueError("Use the API 28 Google APIs image for this fixture.")

    def adb(self, *args):
        run = subprocess.run(self.command + list(args), capture_output=True, text=True, timeout=60)
        if run.returncode:
            raise RuntimeError(run.stderr.strip() or run.stdout.strip())
        return run.stdout.strip()

    def shell(self, *args):
        return self.adb("shell", *args)

    def window(self, covered, pkg):
        for _ in range(65):
            dump = self.shell("dumpsys", "window", "windows")
            overlay = bool(re.search(r"Window #\d+ Window\{[^\n]+BeforeCredits app cover\}", dump))
            focus = next((line for line in dump.splitlines() if "mCurrentFocus=" in line), "")
            if overlay == covered and pkg in focus:
                print(f"PASS {'covered' if covered else 'uncovered'} / {pkg or 'system'}", flush=True)
                return
            time.sleep(.12)
        raise AssertionError(f"Unexpected foreground: {focus.strip()}, cover={overlay}")

    def open(self, activity):
        self.shell("am", "start", "-W", "-n", activity)
        time.sleep(.6)

    def tap(self, x, y):
        self.shell("input", "tap", str(x), str(y))
        time.sleep(.5)

    def home(self):
        self.shell("input", "keyevent", "KEYCODE_HOME")
        self.window(False, "launcher")

    def control(self, prefix, scroll=False):
        # Read only our own settings UI. Never dump another app or the live cover.
        self.window(False, PACKAGE)
        for attempt in range(5):
            focus = self.shell("dumpsys", "window", "windows")
            if not re.search(r"mCurrentFocus=[^\n]+" + re.escape(PACKAGE), focus):
                raise AssertionError("Expected the BeforeCredits settings screen.")
            path = "/data/local/tmp/beforecredits-ui.xml"
            self.shell("rm", "-f", path)
            self.shell("uiautomator", "dump", path)
            try:
                nodes = ET.fromstring(self.shell("cat", path)).iter("node")
            except (RuntimeError, ET.ParseError):
                time.sleep(.3)
                continue
            for node in nodes:
                if node.get("text", "").startswith(prefix):
                    x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds", "")))
                    if y2 > y1 and x2 > x1:
                        return node, (x1 + x2) // 2, (y1 + y2) // 2
            if scroll and attempt:
                self.shell("input", "swipe", "510", "1440", "510", "640", "320")
            time.sleep(.45)
        raise AssertionError(f"Control missing: {prefix}")

    def click(self, prefix, scroll=False):
        _, x, y = self.control(prefix, scroll)
        self.tap(x, y)

    def screenshot(self, path):
        result = self.adb("emu", "screenrecord", "screenshot", str(path.resolve()))
        if "OK" not in result:
            raise AssertionError(result)
        with Image.open(path) as image:
            return image.convert("RGB").crop((120, 354, 960, 918))


def run(device, apk, screenshot):
    device.adb("install", "-r", str(apk))
    package = device.shell("dumpsys", "package", PACKAGE)
    assert "versionCode=3 " in package and "versionName=1.2" in package
    assert "android.permission.INTERNET" not in package
    # API 28's uiautomator dump temporarily disconnects accessibility services.
    # Use it only during setup, before verifying the connected dashboard.
    enabled = device.shell("settings", "get", "secure", "enabled_accessibility_services")
    if enabled not in ("null", "", SERVICE):
        raise ValueError("Use a fresh QA emulator with no third-party services enabled.")
    if enabled == SERVICE:
        device.shell("settings", "delete", "secure", "enabled_accessibility_services")
    device.shell("input", "keyevent", "KEYCODE_WAKEUP")
    device.shell("wm", "dismiss-keyguard")
    device.home()
    device.open(MAIN)
    device.click("Choose apps")
    row, x, y = device.control("Clock")
    if row.get("checked") != "true":
        device.tap(x, y)
    device.click("Selected only")
    device.click("Search app")
    device.shell("input", "text", "deskclock")
    device.home()
    device.open(MAIN)
    assert device.control("Selected only")[0].get("checked") == "true"
    device.control("deskclock")
    assert device.control("Clock")[0].get("checked") == "true"
    print("PASS saved selection, selected-only filter and package search after returning", flush=True)
    device.click("Done")
    device.shell("media", "volume", "--stream", "3", "--set", "4")
    device.home()
    device.open(MAIN)
    device.click("Mute media")
    assert "volume is 0 " in device.shell("media", "volume", "--stream", "3", "--get")
    print("PASS manual media mute", flush=True)
    device.control("Enable your shield")
    with tempfile.TemporaryDirectory(prefix="beforecredits-status-") as temp:
        path = Path(temp) / "dashboard.png"
        before = device.screenshot(path)
        device.shell("settings", "put", "secure", "enabled_accessibility_services", SERVICE)
        device.shell("settings", "put", "secure", "accessibility_enabled", "1")
        for _ in range(30):
            if "Service[label=BeforeCredits app cover" in device.shell("dumpsys", "accessibility"):
                time.sleep(.6)
                break
            time.sleep(.3)
        else:
            raise AssertionError("Accessibility did not connect.")
        assert ImageChops.difference(before, device.screenshot(path)).getbbox(), "Dashboard status stayed stale."
    # Tap Open Clock on the connected Pixel 2 dashboard without triggering a disconnect.
    device.tap(540, 1550)
    device.window(True, "deskclock")
    print("PASS dashboard enabled its shortcut without reopening or changing focus", flush=True)
    time.sleep(5.2)
    device.window(True, "deskclock")

    old_scale = device.shell("settings", "get", "global", "animator_duration_scale")
    try:
        with tempfile.TemporaryDirectory(prefix="beforecredits-test-") as temp:
            path = Path(temp) / "frame.png"
            device.shell("settings", "put", "global", "animator_duration_scale", "1")
            time.sleep(.85)
            first = device.screenshot(path)
            if screenshot:
                screenshot.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(path, screenshot)
            assert first.getextrema()[1][1] > 200, "The bouncer should be visible to the emulator host."
            for _ in range(5):
                time.sleep(.17)
                if ImageChops.difference(first, device.screenshot(path)).getbbox():
                    break
            else:
                raise AssertionError("The enabled bouncer never moved.")
            device.shell("settings", "put", "global", "animator_duration_scale", "0")
            time.sleep(.95)
            still = device.screenshot(path)
            for _ in range(3):
                time.sleep(.27)
                assert ImageChops.difference(still, device.screenshot(path)).getbbox() is None
            print("PASS animated finger movement and static reduced-motion frame", flush=True)
    finally:
        if old_scale == "null":
            device.shell("settings", "delete", "global", "animator_duration_scale")
        else:
            device.shell("settings", "put", "global", "animator_duration_scale", old_scale)

    device.tap(540, 1510)  # Reveal anyway
    device.window(False, "deskclock")
    device.home()
    device.open(CLOCK)
    device.window(True, "deskclock")
    device.tap(540, 1340)  # Back to safety
    device.window(False, "launcher")
    device.open(CLOCK)
    device.window(True, "deskclock")
    device.tap(540, 1510)
    device.window(False, "deskclock")
    device.shell("input", "keyevent", "KEYCODE_SLEEP")
    time.sleep(.9)
    device.shell("input", "keyevent", "KEYCODE_WAKEUP")
    time.sleep(.8)
    device.shell("wm", "dismiss-keyguard")
    device.window(True, "deskclock")
    device.shell("cmd", "statusbar", "expand-notifications")
    time.sleep(1.4)
    device.shell("cmd", "statusbar", "collapse")
    device.window(False, "launcher")
    device.open(CLOCK)
    device.window(True, "deskclock")
    device.open("com.android.settings/.Settings")
    device.window(False, "settings")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--adb", default="adb")
    parser.add_argument("--serial", required=True)
    parser.add_argument("--apk", type=Path, required=True)
    parser.add_argument("--screenshot", type=Path)
    args = parser.parse_args()
    run(Emulator(args.adb, args.serial), args.apk, args.screenshot)
