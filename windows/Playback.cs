using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;

namespace BeforeCredits
{
    // Core Audio session controls only. No capture clients, endpoint volume writes or audio buffers.
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] internal class DeviceEnumerator { }
    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IDevices { void EnumAudioEndpoints(int flow, uint mask, out IDevicesList list); }
    [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IDevicesList { void GetCount(out uint count); void Item(uint n, out IDevice device); }
    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IDevice { void Activate(ref Guid iid, uint context, IntPtr args, [MarshalAs(UnmanagedType.IUnknown)] out object value); }
    [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface ISessions
    {
        void GetAudioSessionControl(); void GetSimpleAudioVolume();
        void GetSessionEnumerator(out ISessionList list);
    }
    [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface ISessionList
    {
        void GetCount(out int count);
        void GetSession(int index, [MarshalAs(UnmanagedType.IUnknown)] out object session);
    }
    [ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IPlaybackSession
    {
        void GetState(out int state); void GetDisplayName(); void SetDisplayName(); void GetIconPath(); void SetIconPath();
        void GetGroupingParam(); void SetGroupingParam(); void RegisterAudioSessionNotification(); void UnregisterAudioSessionNotification();
        void GetSessionIdentifier();
        void GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string id);
        [PreserveSig] int GetProcessId(out uint pid);
    }
    [ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IVolume
    {
        void SetMasterVolume(); void GetMasterVolume();
        void SetMute([MarshalAs(UnmanagedType.Bool)] bool muted, ref Guid context);
        void GetMute([MarshalAs(UnmanagedType.Bool)] out bool muted);
    }

    internal sealed class Playback : IDisposable
    {
        readonly object sync = new object();
        readonly AutoResetEvent changed = new AutoResetEvent(false);
        readonly Thread worker;
        bool stopping;
        HashSet<string> selected = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        readonly Dictionary<string, Entry> held = new Dictionary<string, Entry>();
        static readonly Guid contextId = new Guid("203842EC-5EE8-4C93-B118-6BC9A39B52A1");
        internal volatile bool MixerUnavailable;
        sealed class Entry { internal string App; internal object Session; }
        internal Playback()
        {
            worker = new Thread(Run) { IsBackground = true, Name = "Selected app playback" };
            worker.SetApartmentState(ApartmentState.MTA);
            worker.Start();
        }
        internal void Select(IEnumerable<string> apps)
        {
            lock (sync) selected = new HashSet<string>(apps, StringComparer.OrdinalIgnoreCase);
            changed.Set();
        }
        internal static void Release(object value) { if (value != null && Marshal.IsComObject(value)) Marshal.ReleaseComObject(value); }
        static void SetMute(object session, bool muted)
        {
            Guid context = contextId;
            ((IVolume)session).SetMute(muted, ref context);
        }
        bool ReleaseEntry(string key)
        {
            var entry = held[key];
            try { SetMute(entry.Session, false); }
            catch (COMException) { return false; }
            finally { Release(entry.Session); held.Remove(key); }
            return true;
        }
        void Run()
        {
            while (true)
            {
                HashSet<string> apps;
                bool quit;
                lock (sync) { quit = stopping; apps = selected; }
                bool error = false;
                foreach (var key in held.Keys.Where(k => quit || !apps.Contains(held[k].App)).ToArray())
                    if (!ReleaseEntry(key)) error = true;
                if (quit) return;
                if (apps.Count > 0)
                {
                    try { if (!Scan(apps)) error = true; }
                    catch (COMException) { error = true; }
                    catch (InvalidCastException) { error = true; }
                }
                MixerUnavailable = error;
                changed.WaitOne(apps.Count == 0 ? Timeout.Infinite : 550);
            }
        }
        bool Scan(HashSet<string> apps)
        {
            IDevices devices = null;
            IDevicesList list = null;
            bool success = true;
            try
            {
                devices = (IDevices)new DeviceEnumerator();
                devices.EnumAudioEndpoints(0, 1, out list); // active playback devices
                uint count;
                list.GetCount(out count);
                if (count == 0) success = false;
                for (uint n = 0; n < count; n++)
                {
                    IDevice device = null;
                    object manager = null;
                    ISessionList sessions = null;
                    try
                    {
                        list.Item(n, out device);
                        Guid iid = typeof(ISessions).GUID;
                        device.Activate(ref iid, 23, IntPtr.Zero, out manager);
                        ((ISessions)manager).GetSessionEnumerator(out sessions);
                        int total;
                        sessions.GetCount(out total);
                        for (int j = 0; j < total; j++)
                        {
                            object session = null;
                            try
                            {
                                sessions.GetSession(j, out session);
                                var control = (IPlaybackSession)session;
                                uint pid;
                                if (control.GetProcessId(out pid) != 0) continue; // skip cross-process sessions
                                string app = Desktop.ProcessName(pid);
                                if (app == null || !apps.Contains(app)) continue;
                                int state;
                                control.GetState(out state);
                                if (state == 2) continue; // expired
                                bool muted;
                                ((IVolume)session).GetMute(out muted);
                                if (muted) continue; // deliberately preserve pre-muted sessions
                                string key;
                                control.GetSessionInstanceIdentifier(out key);
                                SetMute(session, true);
                                if (!held.ContainsKey(key))
                                {
                                    held.Add(key, new Entry { App = app, Session = session });
                                    session = null; // held until the user's mute choice is released
                                }
                            }
                            catch (COMException) { success = false; }
                            finally { Release(session); }
                        }
                    }
                    catch (COMException) { success = false; }
                    finally { Release(sessions); Release(manager); Release(device); }
                }
            }
            finally { Release(list); Release(devices); }
            return success;
        }
        public void Dispose()
        {
            lock (sync) stopping = true;
            changed.Set();
            if (worker.Join(2500)) changed.Dispose();
        }
    }
}
