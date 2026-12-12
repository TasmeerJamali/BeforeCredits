using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace BeforeCredits
{
    internal static class Theme
    {
        internal static readonly Color Ink = Color.FromArgb(25,28,25), Paper = Color.FromArgb(248,247,238),
            Lime = Color.FromArgb(205,244,100), Quiet = Color.FromArgb(84,91,76);
        internal static Font Font(float size, bool bold) { return new Font("Segoe UI", size, bold ? FontStyle.Bold : FontStyle.Regular); }
        internal static Label Text(Control parent, string copy, int x, int y, int width, int height, float size, bool bold, Color color)
        {
            var label = new Label { Text = copy, Font = Font(size,bold), ForeColor = color, BackColor=Color.Transparent, UseMnemonic=false };
            label.SetBounds(x,y,width,height); parent.Controls.Add(label); return label;
        }
        internal static Button Button(Control parent, string copy, int x, int y, int width, int height, bool primary, EventHandler action)
        {
            var b = new Button { Text=copy, FlatStyle=FlatStyle.Flat, Font=Font(10,true), ForeColor=Ink,
                BackColor=primary ? Lime : Paper, Cursor=Cursors.Hand, UseVisualStyleBackColor=false };
            b.FlatAppearance.BorderColor=Ink; b.FlatAppearance.BorderSize=1;
            b.SetBounds(x,y,width,height); b.Click += action; parent.Controls.Add(b); return b;
        }
        internal static void Format(Form form, Size size)
        {
            form.AutoScaleMode=AutoScaleMode.Dpi; form.AutoScaleDimensions=new SizeF(96,96);
            form.Text="BeforeCredits"; form.BackColor=Paper; form.ForeColor=Ink; form.Font=Font(10,false);
            form.ClientSize=size; form.FormBorderStyle=FormBorderStyle.FixedSingle; form.MaximizeBox=false;
            form.StartPosition=FormStartPosition.CenterScreen; form.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            form.AutoScroll=true;
        }
        internal static Panel Masthead(Form form, int width, int height)
        {
            var band = new Panel { BackColor=Ink };
            band.SetBounds(0,0,width,height); form.Controls.Add(band);
            Theme.Text(band,"BeforeCredits",22,11,width-44,34,17,true,Lime);
            return band;
        }
    }

    internal sealed class Gate : Form
    {
        readonly ComboBox chooser = new ComboBox();
        readonly Label app;
        List<AppWindow> choices = new List<AppWindow>();
        readonly Action<AppWindow> reveal;
        internal Gate(Action<AppWindow> reveal, Action settings)
        {
            this.reveal = reveal;
            Theme.Format(this,new Size(460,263)); MinimizeBox=false;
            Theme.Masthead(this,460,52);
            app=Theme.Text(this,"Window covered",20,68,422,38,19,true,Theme.Ink);
            Theme.Text(this,"Reveal opens one window until you switch away.",22,113,418,27,10,false,Theme.Quiet);
            chooser.AccessibleName="Window to reveal";
            chooser.DropDownStyle=ComboBoxStyle.DropDownList; chooser.SetBounds(22,146,415,32); Controls.Add(chooser);
            var keep=Theme.Button(this,"Keep covered",22,195,135,39,true,delegate { Hide(); });
            Theme.Button(this,"Reveal once",165,195,131,39,false,delegate {
                if (chooser.SelectedIndex < 0 || chooser.SelectedIndex >= choices.Count) return;
                AppWindow picked=choices[chooser.SelectedIndex]; Hide(); this.reveal(picked);
            });
            Theme.Button(this,"Settings",304,195,133,39,false,delegate { Hide(); settings(); });
            AcceptButton=keep; CancelButton=keep;
            FormClosing += delegate(object sender,FormClosingEventArgs e) {
                if(e.CloseReason==CloseReason.UserClosing) { e.Cancel=true; Hide(); }
            };
        }
        internal void Offer(IEnumerable<AppWindow> available, bool activate)
        {
            var next=available.ToList(); if(next.Count==0) return;
            if (Visible && choices.Count==next.Count && choices.Zip(next,WindowGuard.Same).All(s=>s))
            {
                if (activate) { BringToFront(); Activate(); }
                return;
            }
            choices=next; app.Text=choices[0].App + " is covered"; app.AutoEllipsis=true;
            chooser.Items.Clear();
            for(int i=0;i<choices.Count;i++)
                chooser.Items.Add(choices[i].App+".exe" + (choices.Count>1 ? "  /  Window "+(i+1) : ""));
            chooser.SelectedIndex=0; chooser.Enabled=choices.Count>1;
            if (!Visible) Show(); if (activate) { BringToFront(); Activate(); }
        }
    }

    internal sealed class MainForm : Form
    {
        readonly Settings settings;
        readonly WindowGuard guard=new WindowGuard();
        readonly Playback playback=new Playback();
        readonly Gate gate;
        readonly System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer();
        readonly NotifyIcon tray=new NotifyIcon();
        readonly ListBox selected=new ListBox();
        readonly ComboBox picker=new ComboBox();
        readonly CheckBox mute=new CheckBox();
        readonly Label feedback;
        readonly Label status;
        readonly Button remove, open, cover;
        readonly Desktop.EventProc eventCallback;
        readonly List<IntPtr> hooks=new List<IntPtr>();
        bool running, queued;
        IntPtr attempted;
        string lastStatus;
        [DllImport("user32",CharSet=CharSet.Unicode)] internal static extern uint RegisterWindowMessage(string message);
        [DllImport("user32")] internal static extern bool PostMessage(IntPtr window,uint message,IntPtr w,IntPtr l);
        internal static readonly uint ShowSettings = RegisterWindowMessage("BeforeCredits.ShowSettings.2A87EC9D");

        internal MainForm(Settings saved)
        {
            settings=saved;
            Theme.Format(this,new Size(598,558));
            var band=Theme.Masthead(this,598,109);
            Theme.Text(band,"Windows spoiler shield",21,49,554,49,25,true,Theme.Paper);
            Theme.Text(this,"Protected apps",21,124,330,32,16,true,Theme.Ink);
            Theme.Text(this,"Choose a running app or enter its .exe name.",22,162,551,25,10,false,Theme.Quiet);
            picker.SetBounds(22,193,394,30); picker.AccessibleName="App or executable name";
            picker.IntegralHeight=false; picker.DropDownHeight=185;
            picker.DropDown += delegate { FillPicker(); }; Controls.Add(picker);
            picker.KeyDown += delegate(object s,KeyEventArgs e) { if(e.KeyCode==Keys.Enter) { e.SuppressKeyPress=true; AddApp(); } };
            Theme.Button(this,"Protect app",428,190,147,34,true,delegate { AddApp(); });
            selected.SetBounds(22,239,394,100); selected.IntegralHeight=false; selected.AccessibleName="Protected apps";
            selected.Font=Theme.Font(11,false); selected.HorizontalScrollbar=true; Controls.Add(selected);
            selected.KeyDown += delegate(object s,KeyEventArgs e) {
                if(e.KeyCode==Keys.Enter && selected.SelectedIndex>=0) { e.SuppressKeyPress=true; OfferSelected(); }
            };
            open=Theme.Button(this,"Open once…",428,239,147,36,false,delegate { OfferSelected(); });
            remove=Theme.Button(this,"Remove",428,284,147,36,false,delegate { RemoveApp(); });
            selected.SelectedIndexChanged += delegate { open.Enabled=remove.Enabled=selected.SelectedItem!=null; };
            feedback=Theme.Text(this,"",22,344,552,27,10,false,Theme.Quiet); feedback.AutoEllipsis=true;
            mute.Text="Mute selected apps, including during reveals"; mute.Font=Theme.Font(10,true);
            mute.AutoSize=false; mute.SetBounds(22,379,552,28); mute.Checked=settings.Mute;
            mute.CheckedChanged += delegate { settings.Mute=mute.Checked; SaveAndApply(); }; Controls.Add(mute);
            Theme.Text(this,"Sound can start before detection. For silence from the first instant, mute the app in Windows Volume mixer before opening media.",22,412,550,45,10,false,Theme.Quiet);
            Theme.Button(this,"Volume mixer",22,465,135,35,false,delegate { OpenMixer(); });
            Theme.Button(this,"Keep in tray",169,465,135,35,false,delegate { Hide(); });
            cover=Theme.Button(this,"Cover all",316,465,113,35,false,delegate { CoverAll(); });
            Theme.Button(this,"Quit shield",441,465,134,35,false,delegate { Close(); });
            status=Theme.Text(this,"",22,518,552,32,10,true,Theme.Quiet);
            gate=new Gate(delegate(AppWindow w) {
                if(!guard.Reveal(w)) { ShowSettingsWindow(); Feedback("That window has closed. Choose another window."); }
            },ShowSettingsWindow);
            guard.OnAttempt=delegate(AppWindow w) { gate.Offer(new [] { w },true); };
            tray.Text="BeforeCredits"; tray.Icon=Icon;
            var menu=new ContextMenuStrip();
            menu.Items.Add("Open settings",null,delegate { ShowSettingsWindow(); });
            menu.Items.Add("Cover all now",null,delegate { CoverAll(); });
            menu.Items.Add("Quit BeforeCredits",null,delegate { Close(); });
            tray.ContextMenuStrip=menu; tray.DoubleClick+=delegate { ShowSettingsWindow(); };
            eventCallback=EventArrived;
            timer.Interval=210; timer.Tick+=delegate { Scan(); };
            Shown+=delegate { running=true; tray.Visible=true; Apply(); };
            Resize+=delegate { if(WindowState==FormWindowState.Minimized) Hide(); };
            FormClosed+=delegate {
                running=false; timer.Stop(); RemoveHooks(); playback.Dispose();
                tray.Visible=false; tray.Dispose(); menu.Dispose(); gate.Dispose(); timer.Dispose();
            };
            RefreshSelected(null);
        }
        protected override void WndProc(ref Message m)
        {
            if (ShowSettings!=0 && m.Msg==ShowSettings && running) ShowSettingsWindow();
            base.WndProc(ref m);
        }
        void ShowSettingsWindow()
        {
            gate.Hide(); if(!Visible) Show(); WindowState=FormWindowState.Normal; BringToFront(); Activate();
        }
        void FillPicker()
        {
            string input=picker.Text;
            var candidates=Desktop.Windows().Select(w=>w.App)
                .Concat(new [] {"WhatsApp","Telegram","Discord","chrome","msedge","firefox","vlc"})
                .Distinct(StringComparer.OrdinalIgnoreCase).Where(n=>!settings.Apps.Contains(n))
                .OrderBy(n=>n,StringComparer.OrdinalIgnoreCase).Select(n=>n+".exe").ToArray();
            picker.BeginUpdate(); picker.Items.Clear(); picker.Items.AddRange(candidates); picker.Text=input; picker.EndUpdate();
        }
        void RefreshSelected(string keep)
        {
            selected.Items.Clear();
            foreach (var name in settings.Apps.OrderBy(n=>n,StringComparer.OrdinalIgnoreCase)) selected.Items.Add(name+".exe");
            if(keep!=null) selected.SelectedIndex=selected.FindStringExact(keep+".exe");
            if(selected.SelectedIndex<0 && selected.Items.Count>0) selected.SelectedIndex=0;
            cover.Enabled=selected.Items.Count>0;
            open.Enabled=remove.Enabled=selected.SelectedIndex>=0;
        }
        void AddApp()
        {
            string name=Settings.Normalize(picker.Text);
            if(name==null) { Feedback("Enter an executable name such as WhatsApp.exe."); return; }
            bool added=settings.Apps.Add(name);
            picker.Text=""; RefreshSelected(name); Feedback(added ? name+".exe is protected." : name+".exe is already protected.");
            SaveAndApply();
        }
        void RemoveApp()
        {
            string name=Settings.Normalize(selected.SelectedItem as string); if(name==null) return;
            gate.Hide(); settings.Apps.Remove(name); RefreshSelected(null); Feedback(name+".exe removed. Open it normally."); SaveAndApply();
        }
        void CoverAll()
        {
            gate.Hide(); guard.Cover(); attempted=IntPtr.Zero; Scan(false);
        }
        void OfferSelected()
        {
            string name=Settings.Normalize(selected.SelectedItem as string);
            var matches=Desktop.Windows().Where(w=>String.Equals(w.App,name,StringComparison.OrdinalIgnoreCase))
                .OrderBy(w=>w.Handle.ToInt64()).ToArray();
            if(matches.Length==0) Feedback("Launch "+name+".exe, then choose Open once.");
            else gate.Offer(matches,true);
        }
        void Feedback(string message) { feedback.Text=message; }
        void SaveAndApply()
        {
            try { settings.Save(); }
            catch (IOException) { Feedback("Applied for this run. Windows could not save your choices."); }
            catch (UnauthorizedAccessException) { Feedback("Applied for this run. Settings folder is read-only."); }
            Apply();
        }
        void Apply()
        {
            guard.Apps.Clear(); guard.Apps.UnionWith(settings.Apps);
            playback.Select(settings.Mute ? settings.Apps.ToArray() : new string[0]);
            if(!running) return;
            if(guard.Apps.Count==0)
            {
                timer.Stop(); RemoveHooks(); gate.Hide(); attempted=IntPtr.Zero;
                guard.Check(new List<AppWindow>(),IntPtr.Zero,IntPtr.Zero);
            }
            else if(!timer.Enabled)
            {
                AddHook(3); AddHook(0x17); AddHook(0x8002); // foreground, minimize-end, object-show
                timer.Start();
            }
            Scan();
        }
        void AddHook(uint type)
        {
            IntPtr hook=Desktop.SetWinEventHook(type,type,IntPtr.Zero,eventCallback,0,0,2);
            if(hook!=IntPtr.Zero) hooks.Add(hook);
        }
        void RemoveHooks() { foreach(var hook in hooks) Desktop.UnhookWinEvent(hook); hooks.Clear(); }
        void EventArrived(IntPtr hook,uint type,IntPtr w,int obj,int child,uint thread,uint tick)
        {
            if(!running || obj!=0 || child!=0 || w==IntPtr.Zero) return;
            if(type==3 || type==0x17) attempted=w;
            if(queued) return;
            queued=true;
            BeginInvoke((Action)delegate { queued=false; if(running) Scan(); });
        }
        void Scan(bool offer=true)
        {
            if(!running) return;
            IntPtr attempt=attempted; attempted=IntPtr.Zero;
            if(guard.Apps.Count>0) guard.Check(Desktop.Windows(guard.Apps),Desktop.GetForegroundWindow(),attempt,offer);
            string next=guard.Apps.Count==0 ? "No protected apps yet." :
                (guard.Apps.Count==1 ? "1 app protected" : guard.Apps.Count+" apps protected")+
                (guard.IncompleteCover ? "  ·  Windows could not cover a window" :
                 settings.Mute && playback.MixerUnavailable ? "  ·  Check sound in Volume mixer" :
                 guard.Revealed!=null ? "  ·  One window revealed" : "  ·  Guard active");
            if(next!=lastStatus) { status.Text=next; lastStatus=next; }
        }
        void OpenMixer()
        {
            try { Process.Start(new ProcessStartInfo("ms-settings:apps-volume") { UseShellExecute=true }); }
            catch (System.ComponentModel.Win32Exception) { Feedback("Open Windows Settings, then System > Sound > Volume mixer."); }
        }
    }

    internal static class Program
    {
        [STAThread] static void Main()
        {
            bool first;
            using(var single=new Mutex(true,@"Local\BeforeCredits-Windows-DAA4537A",out first))
            {
                if(!first) { MainForm.PostMessage(new IntPtr(0xffff),MainForm.ShowSettings,IntPtr.Zero,IntPtr.Zero); return; }
                Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
                var settings=new Settings(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"BeforeCredits","windows.ini"));
                try { settings.Load(); }
                catch(IOException) { }
                catch(UnauthorizedAccessException) { }
                using(var app=new MainForm(settings)) Application.Run(app);
            }
        }
    }
}
