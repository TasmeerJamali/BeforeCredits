// Compile with Guard.cs only. This test double provides window metadata, never real user content.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;

namespace BeforeCredits
{
    internal sealed class AppWindow { internal IntPtr Handle; internal uint Pid; internal string App; }
    internal static class Desktop
    {
        internal const string OwnName="BeforeCredits-Windows";
        internal static readonly List<AppWindow> State=new List<AppWindow>();
        internal static readonly HashSet<IntPtr> Minimized=new HashSet<IntPtr>();
        internal static bool Deny;
        internal static List<AppWindow> Windows() { return State; }
        internal static bool IsIconic(IntPtr h) { return Minimized.Contains(h); }
        internal static bool SetForegroundWindow(IntPtr h) { return !Deny; }
        internal static bool ShowWindowAsync(IntPtr h,int op)
        {
            if(Deny) return false;
            if(op==9) Minimized.Remove(h); else Minimized.Add(h);
            return true;
        }
    }
    internal static class GuardChecks
    {
        static int count;
        static void Assert(bool condition,string text)
        {
            if(!condition) throw new Exception(text);
            Console.WriteLine("PASS  "+text); count++;
        }
        static AppWindow New(int h,uint pid,string name) { return new AppWindow { Handle=new IntPtr(h),Pid=pid,App=name }; }
        static void Main()
        {
            var a=New(10,5,"WhatsApp"); var b=New(11,5,"WhatsApp"); var other=New(22,9,"unselected");
            Desktop.State.AddRange(new [] {a,b,other});
            var guard=new WindowGuard(); var windows=Desktop.State;
            int offered=0; guard.OnAttempt=delegate { offered++; };
            guard.Check(windows,a.Handle,IntPtr.Zero);
            Assert(Desktop.Minimized.Count==0,"Empty opt-in list leaves windows alone");
            guard.Apps.Add("WHATSAPP"); guard.Check(windows,a.Handle,IntPtr.Zero);
            Assert(Desktop.Minimized.SetEquals(new [] {a.Handle,b.Handle}),"Matching foreground and background windows covered; unrelated window unaffected");
            Assert(offered==1,"A background window cannot request its own reveal");
            Assert(!guard.Reveal(other) && !guard.Reveal(null),"Unselected and missing windows reject reveal");
            Assert(guard.Reveal(a) && !Desktop.IsIconic(a.Handle) && Desktop.IsIconic(b.Handle),"Reveal is scoped to one window");
            guard.Check(windows,a.Handle,IntPtr.Zero); guard.Check(windows,other.Handle,IntPtr.Zero);
            Assert(guard.Revealed==null && Desktop.IsIconic(a.Handle),"Switching away immediately re-arms");
            Assert(guard.Reveal(a),"Subsequent explicit reveal is accepted");
            Thread.Sleep(710); guard.Check(windows,other.Handle,IntPtr.Zero);
            Assert(guard.Revealed==null && Desktop.IsIconic(a.Handle),"Failed foreground transfer times out closed");
            guard.Reveal(a); guard.Cover(); guard.Check(windows,a.Handle,IntPtr.Zero);
            Assert(guard.Revealed==null && Desktop.IsIconic(a.Handle),"Manual cover ends visit");
            guard.Reveal(a); guard.Check(windows,a.Handle,IntPtr.Zero);
            windows[0]=New(10,8,"WhatsApp"); guard.Check(windows,a.Handle,IntPtr.Zero);
            Assert(guard.Revealed==null && !guard.Reveal(a),"Recycled handle cannot inherit previous process permission");
            Desktop.Deny=true; Assert(!guard.Reveal(b) && guard.Revealed==null,"Failed OS restore revokes reveal");
            Desktop.Minimized.Remove(b.Handle); guard.Check(windows,b.Handle,IntPtr.Zero);
            Assert(guard.IncompleteCover,"A refused minimize is surfaced to the user");
            Desktop.Deny=false; guard.Apps.Clear(); guard.Check(windows,b.Handle,IntPtr.Zero);
            Assert(!Desktop.IsIconic(b.Handle),"Removing protection stops minimizing");
            string dir=Path.Combine(Path.GetTempPath(),"BeforeCreditsSettings-"+Guid.NewGuid());
            try
            {
                var file=Path.Combine(dir,"windows.ini"); var settings=new Settings(file);
                settings.Load(); Assert(settings.Apps.Count==0 && !settings.Mute,"First run has no app or audio opt-ins");
                settings.Apps.Add("WhatsApp"); settings.Save(); settings.Mute=true; settings.Save();
                var loaded=new Settings(file); loaded.Load();
                Assert(loaded.Apps.SetEquals(new [] {"WhatsApp"}) && loaded.Mute,"Reopening restores app and mute choices after atomic replacement");
                Assert(Settings.Normalize("  WhatsApp.exe ")=="WhatsApp" && Settings.Normalize("BeforeCredits-Windows.exe")==null,"Names normalize and the shield cannot target itself");
            }
            finally { if(Directory.Exists(dir)) Directory.Delete(dir,true); }
            Console.WriteLine(count+" state and storage checks passed.");
        }
    }
}
