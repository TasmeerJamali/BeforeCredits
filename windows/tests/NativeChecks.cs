using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace BeforeCredits
{
    internal static class NativeChecks
    {
        [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
        struct Startup
        {
            internal int size; internal string reserved, desktop, title;
            internal int x,y,xsize,ysize,xchars,ychars,fill,flags; internal short show, reservedSize;
            internal IntPtr reservedPointer,input,output,error;
        }
        [StructLayout(LayoutKind.Sequential)]
        struct Child { internal IntPtr process,thread; internal int pid,tid; }
        [DllImport("user32", CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr CreateDesktop(string name, IntPtr device, IntPtr mode, int flags, uint access, IntPtr security);
        [DllImport("user32")] static extern bool CloseDesktop(IntPtr desktop);
        [DllImport("user32")] static extern IntPtr GetThreadDesktop(uint thread);
        [DllImport("user32", CharSet=CharSet.Unicode)] static extern bool GetUserObjectInformation(IntPtr desktop,int index,StringBuilder output,int bytes,out int needed);
        [DllImport("kernel32")] static extern uint GetCurrentThreadId();
        [DllImport("kernel32", CharSet=CharSet.Unicode,SetLastError=true)] static extern bool CreateProcess(string exe,StringBuilder args,IntPtr p,IntPtr t,bool inherit,uint flags,IntPtr env,string dir,ref Startup start,out Child child);
        [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);
        static string report;
        static void Line(string line) { File.AppendAllText(report,line+Environment.NewLine); }
        static void Assert(bool ok,string label) { if(!ok) throw new Exception(label); Line("PASS  "+label); }
        static void Pump(int ms) { var watch=Stopwatch.StartNew(); while(watch.ElapsedMilliseconds<ms) { Application.DoEvents(); Thread.Sleep(10); } }
        static bool Until(Func<bool> test,int ms) { var w=Stopwatch.StartNew(); while(w.ElapsedMilliseconds<ms) { if(test()) return true; Pump(25); } return test(); }
        static Process Spawn(string exe,string args,string desk)
        {
            Startup si=new Startup { size=Marshal.SizeOf(typeof(Startup)), desktop=desk };
            Child info;
            if(!CreateProcess(exe,new StringBuilder("\""+exe+"\" "+args),IntPtr.Zero,IntPtr.Zero,false,0x08000000,IntPtr.Zero,Path.GetDirectoryName(exe),ref si,out info))
                throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
            try {
                var child = Process.GetProcessById(info.pid);
                // Keep a managed process handle while the native creation handle is still valid.
                // A PID-only Process cannot retrieve ExitCode once this child has exited.
                try { var openedHandle = child.Handle; return child; }
                catch { child.Dispose(); throw; }
            }
            finally { CloseHandle(info.thread); CloseHandle(info.process); }
        }
        static string DesktopName()
        {
            var text=new StringBuilder(256); int needed;
            if(!GetUserObjectInformation(GetThreadDesktop(GetCurrentThreadId()),2,text,512,out needed)) throw new Exception("Cannot verify test desktop");
            return text.ToString();
        }
        static void GuardDesktop(string name)
        {
            if(!name.StartsWith("BeforeCreditsQA_",StringComparison.Ordinal) || DesktopName()!=name) throw new Exception("Private desktop required");
        }
        [STAThread] static int Main(string[] args)
        {
            if(args.Length<2) return 2;
            report=args[1];
            try
            {
                if(args[0]=="harness")
                {
                    string name="BeforeCreditsQA_"+Guid.NewGuid().ToString("N");
                    IntPtr desk=CreateDesktop(name,IntPtr.Zero,IntPtr.Zero,0,0x01FF,IntPtr.Zero);
                    if(desk==IntPtr.Zero) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
                    try
                    {
                        using(var p=Spawn(Application.ExecutablePath,"worker \""+report+"\" "+name,name))
                        {
                            if(!p.WaitForExit(43000)) { p.Kill(); throw new Exception("QA timeout"); }
                            return p.ExitCode;
                        }
                    } finally { CloseDesktop(desk); }
                }
                string desktopName=args[2]; GuardDesktop(desktopName);
                Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
                if(args[0]=="fixture")
                {
                    var a=new Form { Text="Synthetic window one" };
                    var b=new Form { Text="Synthetic window two" };
                    a.Shown+=delegate { b.Show(); };
                    System.Windows.Forms.Timer life=new System.Windows.Forms.Timer { Interval=35000 };
                    life.Tick+=delegate { Application.Exit(); }; life.Start();
                    using(var silent=new SilentSession(Line)) Application.Run(a);
                    return 0;
                }
                string folder=Path.GetDirectoryName(report);
                string fixture=Path.Combine(folder,"BeforeCreditsFixture"+Guid.NewGuid().ToString("N")+".exe");
                File.Copy(Application.ExecutablePath,fixture);
                string app=Path.GetFileNameWithoutExtension(fixture);
                using(var p=Spawn(fixture,"fixture \""+report+"\" "+desktopName,desktopName))
                try
                {
                    Assert(Until(delegate { return Desktop.Windows().Count(w=>w.Pid==(uint)p.Id)==2; },5000),"Two real fixture windows enumerate on a private unswitched desktop");
                    var windows=Desktop.Windows().Where(w=>w.Pid==(uint)p.Id).ToList();
                    AppWindow one=windows[0], two=windows[1];
                    var g=new WindowGuard();
                    Assert(Desktop.Windows(g.Apps).Count==0,"Filtered scan omits unselected windows");
                    g.Check(windows,one.Handle,IntPtr.Zero); Pump(80);
                    Assert(!Desktop.IsIconic(one.Handle) && !Desktop.IsIconic(two.Handle),"Opt-in default leaves both windows visible");
                    int prompts=0; g.OnAttempt=delegate { prompts++; };
                    g.Apps.Add(app.ToUpperInvariant());
                    var matches=Desktop.Windows(g.Apps);
                    Assert(matches.Count==2 && matches.All(w=>w.Pid==(uint)p.Id),"Filtered scan finds both selected windows regardless of casing");
                    g.Check(matches,one.Handle,IntPtr.Zero);
                    Assert(Until(delegate { return windows.All(w=>Desktop.IsIconic(w.Handle)); },1000),"Foreground and background fixture windows both minimize");
                    Assert(prompts==1,"Only the foreground opening receives a reveal prompt");
                    Assert(g.Reveal(one),"One explicit reveal is accepted");
                    Assert(Until(delegate { return !Desktop.IsIconic(one.Handle); },1000) && Desktop.IsIconic(two.Handle),"Only the requested window is restored");
                    g.Check(windows,one.Handle,IntPtr.Zero);
                    Assert(g.Revealed!=null,"Visit stays open on the revealed foreground window");
                    g.Check(windows,two.Handle,IntPtr.Zero);
                    Assert(Until(delegate { return Desktop.IsIconic(one.Handle); },1000) && g.Revealed==null,"Moving focus away re-arms the revealed window");
                    Assert(g.Reveal(one),"Second explicit reveal is accepted");
                    Assert(Until(delegate { return !Desktop.IsIconic(one.Handle); },1000),"Second visit opens");
                    g.Cover(); g.Check(windows,one.Handle,IntPtr.Zero);
                    Assert(Until(delegate { return Desktop.IsIconic(one.Handle); },1000),"Manual cover ends the visit");
                    g.Apps.Clear(); Assert(!g.Reveal(one),"Removed app has no reveal permission");
                    var cfg=new Settings(Path.Combine(folder,"qa-settings.ini")); cfg.Apps.Add(app); cfg.Save();
                    cfg.Mute=true; cfg.Save(); var loaded=new Settings(Path.Combine(folder,"qa-settings.ini")); loaded.Load();
                    Assert(loaded.Apps.SetEquals(new [] {app}) && loaded.Mute,"Atomic config replacement preserves choices across restarts");
                    Assert(Settings.Normalize("  WhatsApp.exe  ")=="WhatsApp" && Settings.Normalize(@"C:\Windows\test.exe")==null,"Typed executable normalization and path rejection");
                    cfg.Mute=false; cfg.Save();
                    using(var ui=new MainForm(cfg))
                    {
                        ui.Show(); Pump(250);
                        var button=ui.Controls.OfType<Button>().Single(b=>b.Text=="Open once…");
                        button.PerformClick(); Pump(100);
                        var gate=Application.OpenForms.Cast<Form>().OfType<Gate>().Single();
                        Assert(gate.Visible && gate.Controls.OfType<ComboBox>().Single().Items.Count==2,"Settings Open once presents both covered windows without titles");
                        gate.Controls.OfType<Button>().Single(b=>b.Text=="Keep covered").PerformClick(); Pump(60);
                        Assert(!gate.Visible && windows.All(w=>Desktop.IsIconic(w.Handle)),"Keep covered dismisses without revealing either window");
                        button.PerformClick(); Pump(60);
                        gate.Controls.OfType<Button>().Single(b=>b.Text=="Reveal once").PerformClick();
                        Assert(Until(delegate { return windows.Count(w=>!Desktop.IsIconic(w.Handle))==1; },500),"Live reveal button restores exactly one window");
                        var cover=ui.Controls.OfType<Button>().Single(b=>b.Text=="Cover all");
                        cover.PerformClick();
                        Assert(Until(delegate { return windows.All(w=>Desktop.IsIconic(w.Handle)); },1000) && !gate.Visible,"Cover all ends the visit without another reveal prompt");
                        button.PerformClick(); Pump(60);
                        Assert(gate.Visible,"Open once still works after manual cover");
                        ui.Controls.OfType<Button>().Single(b=>b.Text=="Remove").PerformClick();
                        Assert(cfg.Apps.Count==0,"Settings removal disables guarding");
                        Assert(!gate.Visible && !cover.Enabled,"Removing the last app closes stale prompts and disables Cover all");
                        ui.Controls.OfType<Button>().Single(b=>b.Text=="Quit shield").PerformClick();
                        Assert(ui.IsDisposed,"Quit closes the shield");
                    }
                    SilentSession.CheckPlayback((uint)p.Id,app,Line,Assert,Until);
                }
                finally { if(!p.HasExited) { p.Kill(); p.WaitForExit(2000); } }
                File.Delete(fixture); Line("COMPLETE"); return 0;
            }
            catch(Exception e) { Line("FAIL  "+e); return 1; }
        }
    }
}
