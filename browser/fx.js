(() => {
  "use strict";
  let context, last=-Infinity;
  async function play(kind) {
    if (performance.now()-last<380) return {played:false};
    last=performance.now();
    try {
      context ||= new AudioContext();
      await Promise.race([context.resume(),new Promise(resolve=>setTimeout(resolve,450))]);
      if (context.state!=="running") return {played:false};
      const at=context.currentTime;
      function note(start,length,from,to,gain,type) {
        const voice=context.createOscillator(), level=context.createGain();
        voice.type=type;
        voice.frequency.setValueAtTime(from,start); voice.frequency.exponentialRampToValueAtTime(to,start+length);
        level.gain.setValueAtTime(.0001,start); level.gain.exponentialRampToValueAtTime(gain,start+.012);
        level.gain.exponentialRampToValueAtTime(.0001,start+length);
        voice.connect(level).connect(context.destination); voice.start(start); voice.stop(start+length+.01);
        voice.onended=()=>{voice.disconnect();level.disconnect();};
      }
      if (kind==="shutter" || kind==="slam") note(at,.19,135,43,.08,"sine");
      else { note(at,.10,510,380,.045,"triangle"); note(at+.12,.14,375,245,.045,"triangle"); }
      return {played:true};
    } catch { return {played:false}; }
  }
  globalThis.BeforeCreditsFX={play};
})();
