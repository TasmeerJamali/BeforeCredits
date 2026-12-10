(() => {
  "use strict";
  const ns = "http://www.w3.org/2000/svg";
  let serial = 0;
  const sheetCache = new WeakMap();

  // Original vector artwork. Each instance owns its paint-server IDs, including
  // when several drawings share one document or appear in different shadow roots.
  function mascot(doc, {pose = "wag"} = {}) {
    const prefix = "bc-mascot-" + (++serial) + "-";
    const svg = doc.createElementNS(ns, "svg");
    function node(parent, name, values) {
      const el = doc.createElementNS(ns, name);
      for (const [key,value] of Object.entries(values || {})) el.setAttribute(key, String(value));
      parent.append(el);
      return el;
    }
    function path(parent, d, fill, extra = {}) { return node(parent,"path",{d,fill,...extra}); }
    function oval(parent,cx,cy,rx,ry,fill) { return node(parent,"ellipse",{cx,cy,rx,ry,fill}); }
    const paint = name => "url(#" + prefix + name + ")";
    const ink = "#15272b";
    svg.setAttribute("viewBox","0 0 176 158");
    svg.setAttribute("xmlns",ns);
    svg.setAttribute("aria-hidden","true");
    svg.setAttribute("focusable","false");
    svg.setAttribute("data-bc-ui","mascot");
    svg.setAttribute("preserveAspectRatio","xMidYMid meet");
    const defs=node(svg,"defs");
    function gradient(name, colors, diagonal = false) {
      const grad=node(defs,"linearGradient",{id:prefix+name,x1:"0%",y1:"0%",x2:diagonal?"84%":"25%",y2:"100%"});
      for (const [offset,color] of colors) node(grad,"stop",{offset,"stop-color":color});
    }
    gradient("rim",[[0,"#f2ffb6"],[.24,"#d1ff72"],[.53,"#a7d74e"],[.76,"#5f973d"],[1,"#2c6155"]],true);
    gradient("shell",[[0,"#62b2a4"],[.18,"#387e76"],[.55,"#1d5559"],[.86,"#123e46"],[1,"#0e2d35"]],true);
    gradient("cap",[[0,"#59998c"],[.35,"#34766b"],[.67,"#225452"],[1,"#0e343b"]],true);
    gradient("gold",[[0,"#fff4a7"],[.23,"#ffdc70"],[.59,"#ffac4d"],[.82,"#ed8441"],[1,"#bd6032"]],true);
    gradient("shoe",[[0,"#537673"],[.37,"#2d5051"],[.75,"#163238"],[1,"#0b2129"]]);
    gradient("eye",[[0,"#ffffef"],[.62,"#fff4d1"],[1,"#d8cf9a"]]);
    gradient("lapel",[[0,"#61aa96"],[.54,"#467d6f"],[1,"#245352"]]);
    const style=node(svg,"style");
    style.textContent = ".bc-wagging-glove{transform-box:fill-box;transform-origin:48% 92%;animation:bc-mascot-wag 1.6s ease-in-out infinite}.bc-stop-glove{transform-box:fill-box;transform-origin:50% 85%;animation:bc-mascot-stop 3.2s ease-in-out infinite}@keyframes bc-mascot-wag{0%,36%,100%{transform:rotate(-7deg)}12%,57%{transform:rotate(8deg)}25%,73%{transform:rotate(-8deg)}}@keyframes bc-mascot-stop{0%,66%,100%{transform:rotate(-2deg)}78%{transform:rotate(4deg)}}@media(prefers-reduced-motion:reduce){.bc-wagging-glove,.bc-stop-glove{animation:none!important}}";
    const body=node(svg,"g",{"stroke-linecap":"round","stroke-linejoin":"round"});
    oval(body,83,147,51,6,"#071e26");
    // Two heavy-soled shoes anchor the curled lower point of the shield.
    for (const x of [45,89]) {
      path(body,"M"+x+" 126 q12 -8 22 1 l3 10 q6 2 6 7 q-5 7 -29 3 q-6 -4 -2 -10Z",paint("shoe"),{stroke:ink,"stroke-width":3.5});
      path(body,"M"+(x+2)+" 142 q12 3 24 -1","none",{stroke:"#64928a","stroke-width":2});
    }
    // Bent left arm, epaulet, and glove.
    path(body,"M43 77 Q26 76 20 92 Q14 106 30 115 L45 105 L43 94 L32 98 Q34 91 47 91Z",paint("shell"),{stroke:ink,"stroke-width":4});
    path(body,"M26 82 l12 -5 l5 8 l-15 7Z",paint("rim"),{stroke:ink,"stroke-width":2.5});
    path(body,"M26 104 Q22 99 26 95 Q30 91 35 96 L42 99 Q47 96 50 100 Q52 104 47 107 L37 114 Q31 118 26 111Z",paint("gold"),{stroke:ink,"stroke-width":3.4});
    // Beveled, slightly off-axis shield silhouette.
    path(body,"M40 43 Q66 32 87 23 Q109 37 135 39 L132 85 Q129 116 91 140 Q55 135 41 106 Q31 85 34 56Z","#163b3b",{stroke:ink,"stroke-width":5});
    path(body,"M36 41 Q61 35 83 22 Q107 36 131 38 L126 82 Q124 111 87 136 Q56 130 42 106 Q33 86 30 52Z",paint("rim"),{stroke:ink,"stroke-width":3});
    path(body,"M39 48 Q64 41 83 31 Q99 41 121 44 L117 83 Q114 105 87 125 Q62 119 50 101 Q41 83 39 48Z",paint("shell"),{stroke:"#294f43","stroke-width":2.3});
    path(body,"M35 53 Q38 92 53 105","none",{stroke:"#ecffab","stroke-width":3,opacity:.85});
    path(body,"M117 51 L114 73","none",{stroke:"#6ba799","stroke-width":2});
    // Ushers' lapels, brass button, and orange bow tie.
    path(body,"M51 95 L70 103 L83 121 L63 111Z",paint("lapel"));
    path(body,"M106 96 L91 106 L84 122 L104 108Z",paint("lapel"));
    path(body,"M66 99 Q63 97 64 105 L66 111 L78 106 L90 111 L94 101 L81 102Z",paint("gold"),{stroke:ink,"stroke-width":2.6});
    oval(body,79,105,4.0,4.2,"#cf7e37");
    oval(body,83,117,1.9,2.1,"#efd67c");
    // Distinct eyebrow heights, warm eye rims, pupils aimed at the viewer.
    oval(body,61,69,13,15.4,ink);
    oval(body,89,67,13.3,15.8,ink);
    oval(body,61.5,68.5,10.7,12.7,paint("eye"));
    oval(body,89.2,66.5,11.1,13.1,paint("eye"));
    for (const [x,y] of [[65.3,68.9],[89.9,67.6]]) {
      oval(body,x,y,5.6,8.3,"#183135"); oval(body,x+1.5,y-3.0,2.2,2.8,"#fffde7");
    }
    path(body,"M48 55 Q57 46 68 54","none",{stroke:ink,"stroke-width":6.4});
    path(body,"M78 51 Q89 42 101 48","none",{stroke:ink,"stroke-width":6.4});
    path(body,"M48 53 Q57 47 66 52 M79 49 Q88 43 98 46","none",{stroke:"#779785","stroke-width":1.8});
    path(body,"M69 89 Q78 94 92 84 Q90 97 76 97 Q71 96 69 89Z",ink);
    path(body,"M76 92 Q83 93 88 89","none",{stroke:"#f6e4af","stroke-width":2.6});
    path(body,"M49 85 l5 1 M95 81 l6 -2","none",{stroke:"#e9a26d","stroke-width":2.8});
    // Peaked cinema cap, glossy brim and a miniature clapperboard band.
    path(body,"M31 39 Q31 24 52 18 Q72 6 95 13 Q116 14 119 27 Q120 33 109 41 L63 48Z",paint("cap"),{stroke:ink,"stroke-width":4});
    path(body,"M39 30 Q62 12 89 16","none",{stroke:"#87ba9f","stroke-width":3,opacity:.85});
    path(body,"M32 36 Q62 37 108 25 L111 34 Q75 49 35 45Z","#142e32",{stroke:ink,"stroke-width":2.6});
    for (const [x,y] of [[41,38],[55,38],[69,36],[83,32.5],[98,29]]) {
      path(body,"M"+x+" "+y+" l6 -1 l-4 6 l-6 1Z","#dce8bc");
    }
    path(body,"M34 44 Q61 46 106 34 Q102 45 82 49 Q53 56 35 51 Q27 48 34 44Z",paint("shoe"),{stroke:ink,"stroke-width":3.3});
    path(body,"M39 47 Q63 49 87 43","none",{stroke:"#7ab09a","stroke-width":2.1});
    path(body,"M95 19 l5 -2 l5 3 l-1 6 l-6 4 l-5 -4Z",paint("gold"),{stroke:ink,"stroke-width":1.7});
    // Right sleeve is behind the expressive amber glove.
    path(body,"M114 91 Q124 81 133 76 L143 81 Q141 98 127 106 Q119 108 112 101Z",paint("shell"),{stroke:ink,"stroke-width":4});
    path(body,"M125 82 l8 -10 l13 8 l-6 13Z",paint("rim"),{stroke:ink,"stroke-width":3});
    const glove=node(body,"g",{class:pose==="stop"?"bc-stop-glove":"bc-wagging-glove"});
    if (pose === "stop") {
      path(glove,"M133 80 Q126 72 121 67 Q117 61 120 58 Q124 54 129 60 L133 64 L129 47 Q128 42 132 41 Q136 40 138 47 L140 55 L138 39 Q137 34 142 33 Q147 33 147 40 L148 54 L150 40 Q151 35 155 36 Q159 37 157 44 L156 56 L159 48 Q162 43 166 46 Q168 48 165 55 L161 69 Q160 78 148 86Z",paint("gold"),{stroke:ink,"stroke-width":3.6});
      path(glove,"M137 69 Q143 59 154 62 M132 48 l2 8","none",{stroke:"#cd773b","stroke-width":2.25});
      path(glove,"M143 40 l1 9 M152 42 l-1 7","none",{stroke:"#fff2b6","stroke-width":2.0});
    } else {
      path(glove,"M133 80 Q125 72 126 60 Q125 54 131 53 Q135 52 137 56 L136 37 Q136 31 141 30 Q147 29 148 36 L150 55 Q154 53 157 57 Q162 57 163 62 Q167 64 164 70 L159 78 Q157 84 146 87Z",paint("gold"),{stroke:ink,"stroke-width":3.7});
      path(glove,"M137 58 Q141 67 147 67 M150 57 l2 7 M157 60 l1 4","none",{stroke:"#c67737","stroke-width":2.2});
      path(glove,"M141 36 l1 12 M130 58 l2 3","none",{stroke:"#fff1ad","stroke-width":2.5});
    }
    return svg;
  }

  // Styles live inside the cover's shadow tree; the underlying page stays hidden
  // even while the decorative doors move from their starting positions.
  const cardCSS = `
  :host{all:initial!important;display:block!important;position:absolute!important;inset:auto!important;
    top:var(--bc-y,0px)!important;left:var(--bc-x,0px)!important;width:var(--bc-w,100px)!important;height:var(--bc-h,100px)!important;
    overflow:hidden!important;pointer-events:none!important;z-index:auto!important;color-scheme:dark!important;contain:layout paint style!important;
    container-type:size!important;border-radius:var(--bc-radius,8px)!important;visibility:visible!important;opacity:1!important}
  :host([hidden]){display:none!important}
  *,*::before,*::after{box-sizing:border-box}
  .stage{position:absolute;inset:0;isolation:isolate;overflow:hidden;border-radius:inherit;font:600 14px/1.15 system-ui,-apple-system,sans-serif;color:#fcf4df;perspective:650px}
  .back{position:absolute;inset:0;background:#123338}
  .door{position:absolute;inset:0 auto 0 0;width:50.3%;overflow:hidden;transform-origin:100% 50%;background:repeating-linear-gradient(0deg,#ffffff04 0 1px,transparent 1px 5px),linear-gradient(130deg,#326a67,#224f50 35%,#183e42 68%,#1a3d41);box-shadow:inset 0 3px #77a49388,inset 0 -6px #0a252b,inset -3px 0 #102d34;border:1px solid #537b70}
  .right{inset:0 0 0 auto;transform-origin:0 50%;background:repeating-linear-gradient(0deg,#ffffff05 0 1px,transparent 1px 5px),linear-gradient(140deg,#244c4d,#183e41 55%,#1d4446);box-shadow:inset 0 3px #76918588,inset 0 -6px #0b252a,inset 3px 0 #78907a44}
  .door::before{content:"";position:absolute;inset:10px 7px;border:1px solid #86ad9157;box-shadow:0 1px #0b2c32,inset 0 1px #b4ceb214;border-radius:4px;background:linear-gradient(35deg,transparent 60%,#aec8af07 61%,transparent 84%)}
  .door::after{content:"";position:absolute;inset:9px;background:radial-gradient(circle at 2px 2px,#bbd7ac 0 1px,#123333 1.5px 2.7px,transparent 3px) left top/5px 5px no-repeat,radial-gradient(circle at 2px 2px,#94b6a1 0 1px,#163636 1.5px 2.7px,transparent 3px) right bottom/5px 5px no-repeat}
  .video .door{background:repeating-linear-gradient(90deg,#462f30 0%,#814c46 8%,#5b3534 18%,#382a2e 27%);border-color:#a88461;box-shadow:inset 0 4px #c3906c88,inset 0 -7px #34292b,inset -2px 0 #c3a27888}
  .video .right{background:repeating-linear-gradient(90deg,#423033 0%,#694140 8%,#754944 18%,#362b2d 27%)}
  .video .door::before{background:none;border-color:#b48b6347;inset:14px 6px 8px}
  .clap{position:absolute;top:0;left:0;right:0;height:12px;background:repeating-linear-gradient(125deg,#d6dfbd 0 12px,#273c3d 12px 24px);border-block:2px solid #14292c;box-shadow:0 2px 3px #0d191b7a}
  .scene{position:absolute;inset:2% 3%;display:flex;align-items:center;justify-content:center;gap:clamp(3px,1.3cqw,17px);transform-origin:50% 90%;pointer-events:none}
  .actor{width:clamp(65px,25cqw,162px);height:91cqh;max-height:170px;flex:none;filter:drop-shadow(1px 4px 1px #06191dc2);transform:rotate(-4deg)}
  .video .actor{width:clamp(70px,31cqw,190px);height:86cqh;max-height:200px}
  .copy{min-width:0;display:grid;justify-items:start;gap:6px;perspective:400px}
  .line{position:relative;margin:0;display:inline-block;background:linear-gradient(155deg,#fff9de,#f2e6ba);color:#203331;border:2px solid #172c2d;border-radius:14px 15px 14px 3px;padding:7px 12px;box-shadow:1px 4px 0 #102b2f, inset 0 2px #fffefa;transform:rotate(-2deg);font:850 clamp(15px,4.5cqw,28px)/1.08 ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif;letter-spacing:-.045em;text-wrap:balance}
  .line::before{content:"";position:absolute;left:-7px;bottom:4px;width:10px;height:9px;background:#f4e9bd;border-left:2px solid #172c2d;border-bottom:2px solid #172c2d;transform:skewX(-35deg) rotate(12deg)}
  .meta{font:700 clamp(9px,2cqw,12px)/1.05 ui-monospace,Menlo,monospace;text-transform:uppercase;letter-spacing:.11em;color:#d8f59d;text-shadow:0 1px 2px #132c2d}
  .hint{font:650 clamp(10px,2.8cqw,16px)/1.16 system-ui,sans-serif;color:#fff1cc;text-shadow:0 2px #2b2526}
  .go,.close{appearance:none;font:790 clamp(11px,3cqw,15px)/1.1 system-ui,sans-serif;border:1.5px solid #192d27;border-radius:8px;background:linear-gradient(#e8fe9f,#bddf74);box-shadow:0 3px 0 #1d3932,inset 0 1px #f6ffd2;color:#1b322c;padding:8px 12px;min-height:32px;pointer-events:auto;cursor:pointer;touch-action:manipulation}
  button:focus-visible{outline:3px solid #fffefa;outline-offset:2px}.go:active,.close:active{transform:translateY(2px);box-shadow:0 1px #1d3932}
  .watch{display:none;align-items:center;gap:7px;position:absolute;right:8px;bottom:8px;background:#112b2bed;color:#f9f2d6;border:1px solid #aece89;border-radius:10px;padding:4px 6px;font:700 12px/1 system-ui,sans-serif;font-variant-numeric:tabular-nums;box-shadow:0 2px 5px #061b1b80}
  .close{font-size:12px;padding:5px 8px;min-height:26px;box-shadow:none}
  .open .back{opacity:0}.open .left{transform:translateX(-102%) rotateY(7deg)}.open .right{transform:translateX(102%) rotateY(-7deg)}
  .open .door{transition:transform .38s cubic-bezier(.35,.03,.16,1)}.open .scene{visibility:hidden}.open .watch{display:flex}
  .slam .left{animation:bc-left .54s cubic-bezier(.2,.85,.2,1) both}.slam .right{animation:bc-right .54s cubic-bezier(.2,.85,.2,1) both}
  .slam .scene{animation:bc-pop .64s .035s both}
  @keyframes bc-left{0%{transform:translateX(-94%) rotateY(13deg)}52%{transform:translateX(2%) scaleX(1.02)}70%{transform:translateX(-2.5%)}86%{transform:translateX(.6%)}100%{transform:none}}
  @keyframes bc-right{0%{transform:translateX(94%) rotateY(-13deg)}52%{transform:translateX(-2%) scaleX(1.02)}70%{transform:translateX(2.5%)}86%{transform:translateX(-.6%)}100%{transform:none}}
  @keyframes bc-pop{0%{transform:translateY(21%) scale(.84,.72);opacity:0}34%{transform:translateY(-3%) scale(.94,1.1);opacity:1}59%{transform:scale(1.035,.955)}78%{transform:scale(.986,1.018)}100%{transform:none}}
  @container(max-height:84px){.scene{gap:6px}.actor{height:90cqh;width:20cqw}.copy{gap:3px}.line{font-size:clamp(11px,4cqw,20px);padding:3px 7px}.hint{display:none}.go{padding:3px 7px;min-height:24px}.meta{font-size:8px}.clap{height:6px}}
  @container(max-height:45px){.actor,.video .actor{width:clamp(16px,10cqw,34px);height:85cqh}.meta,.hint{display:none}.copy{display:flex;align-items:center;gap:5px}.line{border-radius:6px;font-size:12px;padding:2px 6px;box-shadow:none}.line::before{display:none}.door::before,.door::after{display:none}.clap{display:none}}
  @container(max-width:200px){.scene{inset:4px;gap:2px}.actor{width:23%}.line{font-size:13px;padding:4px 6px}.meta{font-size:8px}.hint{display:none}.go{font-size:10px;padding:4px 6px}.watch{left:1px;right:auto;bottom:1px;padding:2px;font-size:10px;gap:3px}}
  @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
  `;
  function applyCSS(doc,shadow) {
    try {
      let sheet = sheetCache.get(doc);
      if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(cardCSS); sheetCache.set(doc,sheet); }
      shadow.adoptedStyleSheets = [sheet];
    } catch {
      const style=doc.createElement("style"); style.textContent=cardCSS; shadow.append(style);
    }
  }
  function card(doc, {video = false, line = 0, onPreview, onClose}) {
    const host=doc.createElement("div");
    host.setAttribute("data-bc-ui","bouncer");
    host.setAttribute("data-bc-card",video?"video":"post");
    const shadow=host.attachShadow({mode:"open"});
    applyCSS(doc,shadow);
    const add=(parent,tag,cls,text) => {
      const el=doc.createElement(tag); el.className=cls;
      if (text) el.textContent=text;
      parent.append(el); return el;
    };
    const stage=add(shadow,"div","stage"+(video?" video":""));
    add(stage,"div","back");
    for (const side of ["left","right"]) {
      const door=add(stage,"div","door "+side);
      if (video) add(door,"div","clap");
    }
    const scene=add(stage,"div","scene");
    const actor=mascot(doc,{pose:video?"stop":"wag"}); actor.setAttribute("class","actor"); scene.append(actor);
    const copy=add(scene,"div","copy");
    add(copy,"span","meta",video?"Reel locked":"Spoiler bounced");
    const lines=["No no, uh-uh!","Uh-uh! Spoiler blocked!","Nice try!"];
    const bubble=add(copy,"strong","line",video?"Hold up!":lines[line%3]);
    if (!video) add(copy,"span","hint",line%3===2?"Keep scrolling!":"Not before credits!");
    let go,watch,clock,close;
    if (video) {
      go=add(copy,"button","go","▶  Preview 15s muted"); go.type="button"; go.setAttribute("aria-label","Preview this video muted for 15 seconds");
      watch=add(stage,"div","watch"); clock=add(watch,"span","clock","Muted · 15s");
      close=add(watch,"button","close","Cover now"); close.type="button"; close.setAttribute("aria-label","End muted preview and cover this video");
      for (const [el,fn] of [[go,onPreview],[close,onClose]]) el.addEventListener("click",event=>{
        if (!event.isTrusted) return;
        event.preventDefault(); event.stopPropagation(); fn?.();
      });
    }
    function replay() {
      if (stage.classList.contains("open")) return;
      stage.classList.remove("slam");
      void stage.offsetWidth;
      stage.classList.add("slam");
    }
    function opened() {
      const hadFocus=shadow.activeElement===go;
      stage.classList.remove("slam"); stage.classList.add("open"); host.setAttribute("data-bc-open","");
      if (hadFocus) close.focus({preventScroll:true});
    }
    function shut(expired) {
      const hadFocus=shadow.activeElement===close;
      stage.classList.remove("open"); host.removeAttribute("data-bc-open");
      bubble.textContent=expired?"Time’s up, uh-uh!":"Hold up!";
      replay();
      if (hadFocus) go.focus({preventScroll:true});
    }
    function countdown(seconds) { const text="Muted · "+seconds+"s"; if (clock && clock.textContent!==text) clock.textContent=text; }
    stage.classList.add("slam");
    return {host,replay,opened,shut,countdown};
  }
  globalThis.BeforeCreditsBouncer = {mascot,card};
})();
