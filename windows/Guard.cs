using System;
using System.Collections.Generic;
using System.Diagnostics;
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
        sealed class Request
        {
            internal AppWindow Window;
            internal long SentAt;
            internal bool Failed;
        }
        readonly Dictionary<IntPtr, Request> requests = new Dictionary<IntPtr, Request>();
        readonly Func<long> milliseconds;
        long restoreDeadline;
        bool foregroundReached;
        static readonly Stopwatch clock = Stopwatch.StartNew();
        internal WindowGuard() : this(() => clock.ElapsedMilliseconds) { }
        internal WindowGuard(Func<long> milliseconds) { this.milliseconds = milliseconds; }
        internal void Cover() { Revealed = null; foregroundReached = false; }

        internal bool Reveal(AppWindow requested)
        {
            if (requested == null || !Apps.Contains(requested.App)) return false;
            AppWindow current = Desktop.Windows().FirstOrDefault(w => Same(w, requested));
            if (current == null) return false;
            Revealed = current;
            foregroundReached = false;
            restoreDeadline = milliseconds() + 650;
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

        internal void Check(List<AppWindow> windows, IntPtr foreground, IntPtr attempted, bool offer = true)
        {
            IncompleteCover = false;
            if (Apps.Count == 0) { Cover(); requests.Clear(); return; }
            long now = milliseconds();
            if (Revealed != null)
            {
                var active = windows.FirstOrDefault(w => Same(w, Revealed));
                if (active == null || !Apps.Contains(active.App)) Cover();
                else if (active.Handle == foreground && !Desktop.IsIconic(active.Handle)) foregroundReached = true;
                else if (foregroundReached || now >= restoreDeadline) Cover();
            }
            if (requests.Count > 0)
            {
                var stale = new HashSet<IntPtr>(requests.Keys);
                foreach (var window in windows)
                    if (Apps.Contains(window.App)) stale.Remove(window.Handle);
                foreach (var handle in stale) requests.Remove(handle);
            }
            foreach (var window in windows)
            {
                if (!Apps.Contains(window.App) || Same(window, Revealed)) continue;
                if (Desktop.IsIconic(window.Handle)) { requests.Remove(window.Handle); continue; }
                Request last;
                bool pending = requests.TryGetValue(window.Handle, out last) && Same(last.Window, window);
                if (pending && now - last.SentAt < 160)
                {
                    if (last.Failed) IncompleteCover = true;
                    continue;
                }
                bool sent = Desktop.ShowWindowAsync(window.Handle, window.Handle == foreground ? 6 : 7);
                requests[window.Handle] = new Request { Window = window, SentAt = now, Failed = pending || !sent };
                if (pending || !sent) IncompleteCover = true;
                if (offer && sent && !pending && (window.Handle == foreground || window.Handle == attempted) && OnAttempt != null) OnAttempt(window);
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
