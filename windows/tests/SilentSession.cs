using System;
using System.Runtime.InteropServices;

namespace BeforeCredits
{
    internal sealed class SilentSession : IDisposable
    {
        [StructLayout(LayoutKind.Sequential,Pack=2)] struct WaveFormat { internal ushort format,channels; internal uint rate,bytes; internal ushort align,bits,extra; }
        [StructLayout(LayoutKind.Sequential)] struct WaveHeader { internal IntPtr data; internal uint length,recorded; internal IntPtr user; internal uint flags,loops; internal IntPtr next,reserved; }
        [DllImport("winmm")] static extern int waveOutOpen(out IntPtr device,int id,ref WaveFormat format,IntPtr callback,IntPtr instance,int flags);
        [DllImport("winmm")] static extern uint waveOutGetNumDevs();
        [DllImport("winmm")] static extern int waveOutPrepareHeader(IntPtr device,IntPtr header,int size);
        [DllImport("winmm")] static extern int waveOutWrite(IntPtr device,IntPtr header,int size);
        [DllImport("winmm")] static extern int waveOutReset(IntPtr device);
        [DllImport("winmm")] static extern int waveOutUnprepareHeader(IntPtr device,IntPtr header,int size);
        [DllImport("winmm")] static extern int waveOutClose(IntPtr device);
        IntPtr device, data, header; readonly int size=Marshal.SizeOf(typeof(WaveHeader));
        internal SilentSession(Action<string> log)
        {
            var format=new WaveFormat { format=1,channels=2,rate=48000,bytes=192000,align=4,bits=16 };
            uint devices=waveOutGetNumDevs();
            log("INFO  WinMM playback devices: "+devices);
            for (int id=-1; id<(int)devices; id++) {
                int result=waveOutOpen(out device,id,ref format,IntPtr.Zero,IntPtr.Zero,0);
                log("INFO  Silent render open, device "+id+", result "+result);
                if(result==0) break;
            }
            if(device==IntPtr.Zero) return;
            byte[] zeros=new byte[192000*30]; data=Marshal.AllocHGlobal(zeros.Length); Marshal.Copy(zeros,0,data,zeros.Length);
            header=Marshal.AllocHGlobal(size); var value=new WaveHeader { data=data,length=(uint)zeros.Length };
            Marshal.StructureToPtr(value,header,false);
            if(waveOutPrepareHeader(device,header,size)==0) waveOutWrite(device,header,size);
        }
        public void Dispose()
        {
            if(device!=IntPtr.Zero) { waveOutReset(device); if(header!=IntPtr.Zero) waveOutUnprepareHeader(device,header,size); waveOutClose(device); }
            if(header!=IntPtr.Zero) Marshal.FreeHGlobal(header); if(data!=IntPtr.Zero) Marshal.FreeHGlobal(data);
        }
        static bool? FixtureMute(uint pid,bool? write)
        {
            IDevices all=null; IDevicesList list=null;
            try
            {
                all=(IDevices)new DeviceEnumerator(); all.EnumAudioEndpoints(0,1,out list);
                uint n; list.GetCount(out n);
                for(uint k=0;k<n;k++)
                {
                    IDevice device=null; object manager=null; ISessionList sessions=null;
                    try
                    {
                        list.Item(k,out device); Guid iid=typeof(ISessions).GUID;
                        device.Activate(ref iid,23,IntPtr.Zero,out manager); ((ISessions)manager).GetSessionEnumerator(out sessions);
                        int count; sessions.GetCount(out count);
                        for(int j=0;j<count;j++)
                        {
                            object session=null;
                            try
                            {
                                sessions.GetSession(j,out session); uint owner;
                                if(((IPlaybackSession)session).GetProcessId(out owner)!=0 || owner!=pid) continue;
                                var vol=(IVolume)session;
                                if(write.HasValue) { Guid ctx=Guid.Empty; vol.SetMute(write.Value,ref ctx); }
                                bool muted; vol.GetMute(out muted); return muted;
                            }
                            finally { Playback.Release(session); }
                        }
                    }
                    finally { Playback.Release(sessions); Playback.Release(manager); Playback.Release(device); }
                }
                return null;
            }
            finally { Playback.Release(list); Playback.Release(all); }
        }
        internal static void CheckPlayback(uint pid,string app,Action<string> line,Action<bool,string> assert,Func<Func<bool>,int,bool> until)
        {
            if(!FixtureMute(pid,null).HasValue) { line("SKIP  No render session available for the silent fixture"); return; }
            FixtureMute(pid,false);
            using(var audio=new Playback())
            {
                audio.Select(new [] { app });
                assert(until(delegate {return FixtureMute(pid,null)==true;},3000),"Opt-in muting reaches the fixture's real silent Core Audio session");
                audio.Select(new string[0]);
                assert(until(delegate {return FixtureMute(pid,null)==false;},3000),"Disabling app muting restores its original state");
                FixtureMute(pid,true); audio.Select(new [] {app}); System.Threading.Thread.Sleep(800);
            }
            assert(FixtureMute(pid,null)==true,"A previously muted fixture stays muted after quit");
            FixtureMute(pid,false);
        }
    }
}
