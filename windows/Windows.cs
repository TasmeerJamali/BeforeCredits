using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;

namespace BeforeCredits
{
    internal sealed class AppWindow
    {
        internal IntPtr Handle;
        internal uint Pid;
        internal string App;
        public override string ToString() { return App + ".exe"; }
    }

    internal static class Desktop
    {
        internal delegate bool EnumProc(IntPtr window, IntPtr state);
        internal delegate void EventProc(IntPtr hook, uint type, IntPtr window, int obj, int child, uint thread, uint tick);
        [DllImport("user32")] internal static extern bool EnumWindows(EnumProc callback, IntPtr state);
        [DllImport("user32")] static extern bool EnumChildWindows(IntPtr parent, EnumProc callback, IntPtr state);
        [DllImport("user32")] internal static extern IntPtr GetForegroundWindow();
        [DllImport("user32")] internal static extern bool SetForegroundWindow(IntPtr window);
        [DllImport("user32")] internal static extern bool ShowWindowAsync(IntPtr window, int show);
        [DllImport("user32")] internal static extern bool IsIconic(IntPtr window);
        [DllImport("user32")] internal static extern bool IsWindowVisible(IntPtr window);
        [DllImport("user32")] static extern IntPtr GetShellWindow();
        [DllImport("user32")] internal static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
        [DllImport("user32", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder name, int capacity);
        [DllImport("user32", EntryPoint="GetWindowLongW")] static extern int GetStyle(IntPtr window, int index);
        [DllImport("user32")] internal static extern IntPtr SetWinEventHook(uint min, uint max, IntPtr module, EventProc proc, uint process, uint thread, uint flags);
        [DllImport("user32")] internal static extern bool UnhookWinEvent(IntPtr hook);
        [DllImport("user32")] internal static extern IntPtr GetAncestor(IntPtr window, uint flag);
        [DllImport("dwmapi")] static extern int DwmGetWindowAttribute(IntPtr w, int attribute, out int value, int size);
        [DllImport("kernel32")] static extern IntPtr OpenProcess(uint access, bool inheritable, uint pid);
        [DllImport("kernel32", CharSet=CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr process, uint flags, StringBuilder path, ref int length);
        [DllImport("kernel32")] static extern bool CloseHandle(IntPtr handle);
        static readonly uint ownPid = (uint)Process.GetCurrentProcess().Id;
        internal static readonly string OwnName = Process.GetCurrentProcess().ProcessName;
        static readonly HashSet<string> systemClasses = new HashSet<string>(StringComparer.OrdinalIgnoreCase) {
            "Progman","WorkerW","Shell_TrayWnd","Shell_SecondaryTrayWnd","MultitaskingViewFrame","Windows.UI.Core.CoreWindow.System"
        };

        internal static string ProcessName(uint pid)
        {
            return ProcessName(pid, new StringBuilder(2048));
        }
        static string ProcessName(uint pid, StringBuilder path)
        {
            if (pid == 0 || pid == ownPid) return null;
            IntPtr process = OpenProcess(0x1000, false, pid);
            if (process == IntPtr.Zero) return null;
            try
            {
                path.Clear();
                int length = path.Capacity;
                return QueryFullProcessImageName(process, 0, path, ref length)
                    ? Path.GetFileNameWithoutExtension(path.ToString()) : null;
            }
            finally { CloseHandle(process); }
        }

        internal static List<AppWindow> Windows(HashSet<string> selected = null)
        {
            var result = new List<AppWindow>();
            var names = new Dictionary<uint, string>();
            var path = new StringBuilder(2048);
            var cls = new StringBuilder(256);
            Func<uint, string> nameOf = delegate(uint pid) {
                string name;
                if (!names.TryGetValue(pid, out name)) names[pid] = name = ProcessName(pid, path);
                return name;
            };
            IntPtr shell = GetShellWindow();
            EnumWindows(delegate(IntPtr w, IntPtr unused) {
                if (w == shell || !IsWindowVisible(w)) return true;
                uint pid;
                GetWindowThreadProcessId(w, out pid);
                if (pid == ownPid || pid == 0) return true;
                // Poll only the chosen apps. A Store app may still be hidden behind a host.
                string app = nameOf(pid);
                bool storeHost = String.Equals(app, "ApplicationFrameHost", StringComparison.OrdinalIgnoreCase);
                if (app == null || (!storeHost && selected != null && !selected.Contains(app))) return true;
                int cloaked;
                if (DwmGetWindowAttribute(w, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
                cls.Clear();
                GetClassName(w, cls, cls.Capacity);
                string className = cls.ToString();
                if (systemClasses.Contains(className) || (GetStyle(w, -20) & 0x08000000) != 0) return true;
                // Older Store apps put their real process inside an ApplicationFrameHost window.
                if (storeHost)
                {
                    uint host = pid;
                    EnumChildWindows(w, delegate(IntPtr child, IntPtr ignored) {
                        var childClass = new StringBuilder(128);
                        GetClassName(child, childClass, childClass.Capacity);
                        if (childClass.ToString() != "Windows.UI.Core.CoreWindow") return true;
                        uint childPid;
                        GetWindowThreadProcessId(child, out childPid);
                        if (childPid == host || nameOf(childPid) == null) return true;
                        pid = childPid;
                        app = nameOf(pid);
                        return false;
                    }, IntPtr.Zero);
                    if (pid == host || (selected != null && !selected.Contains(app))) return true;
                }
                result.Add(new AppWindow { Handle = w, App = app, Pid = pid });
                return true;
            }, IntPtr.Zero);
            return result;
        }
    }

}
