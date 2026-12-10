using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace BeforeCredits
{
    internal sealed class WindowGuard
    {
        internal readonly HashSet<string> Apps = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        internal AppWindow Revealed { get; private set; }
        internal bool IncompleteCover { get; private set; }
        internal Action<AppWindow> OnAttempt;
        readonly Dictionary<IntPtr, DateTime> requests = new Dictionary<IntPtr, DateTime>();
        DateTime restoreDeadline;
        bool foregroundReached;
        internal void Cover() { Revealed = null; foregroundReached = false; }

        internal bool Reveal(AppWindow requested)
        {
            if (requested == null || !Apps.Contains(requested.App)) return false;
            AppWindow current = Desktop.Windows().FirstOrDefault(w => Same(w, requested));
            if (current == null) return false;
            Revealed = current;
            foregroundReached = false;
            restoreDeadline = DateTime.UtcNow.AddMilliseconds(650);
            requests.Remove(current.Handle);
            if (!Desktop.ShowWindowAsync(current.Handle, 9)) { Cover(); return false; }
            Desktop.SetForegroundWindow(current.Handle);
            return true;
        }

        internal static bool Same(AppWindow a, AppWindow b)
        {
            return a != null && b != null && a.Handle == b.Handle && a.Pid == b.Pid
                && String.Equals(a.App, b.App, StringComparison.OrdinalIgnoreCase);
        }

        internal void Check(List<AppWindow> windows, IntPtr foreground, IntPtr attempted)
        {
            IncompleteCover = false;
            if (Apps.Count == 0) { Cover(); requests.Clear(); return; }
            var now = DateTime.UtcNow;
            if (Revealed != null)
            {
                var active = windows.FirstOrDefault(w => Same(w, Revealed));
                if (active == null || !Apps.Contains(active.App)) Cover();
                else if (active.Handle == foreground && !Desktop.IsIconic(active.Handle)) foregroundReached = true;
                else if (foregroundReached || now >= restoreDeadline) Cover();
            }
            var stillExists = new HashSet<IntPtr>(windows.Select(w => w.Handle));
            foreach (var stale in requests.Keys.Where(w => !stillExists.Contains(w)).ToArray()) requests.Remove(stale);
            foreach (var window in windows)
            {
                if (!Apps.Contains(window.App) || Same(window, Revealed)) continue;
                if (Desktop.IsIconic(window.Handle)) { requests.Remove(window.Handle); continue; }
                DateTime last;
                bool pending = requests.TryGetValue(window.Handle, out last);
                if (pending && (now - last).TotalMilliseconds < 160) continue;
                if (pending) IncompleteCover = true;
                requests[window.Handle] = now;
                bool sent = Desktop.ShowWindowAsync(window.Handle, window.Handle == foreground ? 6 : 7);
                if (!sent) IncompleteCover = true;
                if (sent && !pending && (window.Handle == foreground || window.Handle == attempted) && OnAttempt != null) OnAttempt(window);
            }
        }
    }

    internal sealed class Settings
    {
        internal readonly HashSet<string> Apps = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        internal bool Mute;
        readonly string path;
        internal Settings(string path) { this.path = path; }
        internal static string Normalize(string input)
        {
            string app = (input ?? "").Trim();
            if (app.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) app = app.Substring(0, app.Length-4).TrimEnd();
            if (app.Length == 0 || app.Length > 200 || app == "." || app == ".." || app.EndsWith(".") ||
                app.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
                String.Equals(app, Desktop.OwnName, StringComparison.OrdinalIgnoreCase) ||
                String.Equals(app, "BeforeCredits-Windows", StringComparison.OrdinalIgnoreCase)) return null;
            return app;
        }
        internal void Load()
        {
            if (!File.Exists(path)) return;
            foreach (var line in File.ReadAllLines(path))
            {
                if (line == "mute=on") Mute = true;
                if (!line.StartsWith("app=", StringComparison.Ordinal)) continue;
                string app = Normalize(line.Substring(4));
                if (app != null) Apps.Add(app);
            }
        }
        internal void Save()
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            string tmp = path + ".new";
            File.WriteAllLines(tmp, new [] { "version=1", Mute ? "mute=on" : "mute=off" }
                .Concat(Apps.OrderBy(s => s, StringComparer.OrdinalIgnoreCase).Select(s => "app=" + s)).ToArray());
            if (File.Exists(path)) File.Replace(tmp, path, null); else File.Move(tmp, path);
        }
    }
}
