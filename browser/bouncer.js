(() => {
  "use strict";
  const ns = "http://www.w3.org/2000/svg";
  let serial = 0;
  const sheetCache = new WeakMap();

  const gloveCSS = `
    .bc-wagging-glove,.bc-stop-glove{transform-box:fill-box;transform-origin:50% 90%}
    @media(prefers-reduced-motion:no-preference){
      .bc-wagging-glove{animation:bc-mascot-wag 1.25s .35s ease-in-out}
      .bc-stop-glove{animation:bc-mascot-stop .85s .35s ease-in-out}
    }
    @keyframes bc-mascot-wag{15%,55%{transform:rotate(-8deg)}35%,75%{transform:rotate(8deg)}}
    @keyframes bc-mascot-stop{30%{transform:rotate(-6deg)}65%{transform:rotate(4deg)}}
  `;

  // Original vector artwork. Each instance owns its paint-server IDs, including
  // when several drawings share one document or appear in different shadow roots.
  function mascot(doc, {pose = "wag", sharedStyle = false} = {}) {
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
    if (!sharedStyle) node(svg,"style").textContent=gloveCSS;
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
  const cardCSS = gloveCSS + `
  :host{all:initial!important;display:block!important;position:absolute!important;inset:auto!important;
    top:var(--bc-y,0px)!important;left:var(--bc-x,0px)!important;width:var(--bc-w,100px)!important;height:var(--bc-h,100px)!important;
    overflow:hidden!important;pointer-events:none!important;z-index:auto!important;color-scheme:dark!important;contain:layout paint style!important;
    container-type:size!important;border-radius:var(--bc-radius,8px)!important;visibility:visible!important;opacity:1!important;direction:ltr!important}
  :host([hidden]){display:none!important}
  *,*::before,*::after{box-sizing:border-box}
  .stage{position:absolute;inset:0;isolation:isolate;overflow:hidden;border-radius:inherit;font:600 14px/1.15 "Segoe UI",system-ui,sans-serif;color:#fcf4df}
  .back{position:absolute;inset:0;background:#123338}
  .door{position:absolute;inset:0 auto 0 0;width:50.3%;overflow:hidden;transform-origin:100% 50%;background:repeating-linear-gradient(0deg,#ffffff04 0 1px,transparent 1px 5px),linear-gradient(130deg,#326a67,#224f50 35%,#183e42 68%,#1a3d41);box-shadow:inset 0 3px #77a49388,inset 0 -6px #0a252b,inset -3px 0 #102d34;border:1px solid #537b70}
  .right{inset:0 0 0 auto;transform-origin:0 50%;background:repeating-linear-gradient(0deg,#ffffff05 0 1px,transparent 1px 5px),linear-gradient(140deg,#244c4d,#183e41 55%,#1d4446);box-shadow:inset 0 3px #76918588,inset 0 -6px #0b252a,inset 3px 0 #78907a44}
  .door::before{content:"";position:absolute;inset:10px 7px;border:1px solid #86ad9157;box-shadow:0 1px #0b2c32,inset 0 1px #b4ceb214;border-radius:4px;background:linear-gradient(35deg,transparent 60%,#aec8af07 61%,transparent 84%)}
  .door::after{content:"";position:absolute;inset:9px;background:radial-gradient(circle at 2px 2px,#bbd7ac 0 1px,#123333 1.5px 2.7px,transparent 3px) left top/5px 5px no-repeat,radial-gradient(circle at 2px 2px,#94b6a1 0 1px,#163636 1.5px 2.7px,transparent 3px) right bottom/5px 5px no-repeat}
  .video .door{background:linear-gradient(#24172170,transparent 46%,#160d1980),repeating-linear-gradient(90deg,#351f2a 0%,#814044 9%,#68353b 17%,#351f2a 27%);border-color:#a88461;box-shadow:inset 0 -5px #281923,inset -2px 0 #efb77575}
  .video .right{background-position:0 0,100% 0;box-shadow:inset 0 -5px #281923,inset 2px 0 #241721}
  .video .door::before{background:none;border-color:#b48b6347;inset:14px 6px 8px}
  .clap{position:absolute;top:0;left:0;right:0;height:12px;background:repeating-linear-gradient(125deg,#d6dfbd 0 12px,#273c3d 12px 24px);border-block:2px solid #14292c;box-shadow:0 2px 3px #0d191b7a}
  .scene{position:absolute;inset:6px 4%;display:flex;align-items:center;justify-content:center;gap:clamp(6px,2cqw,18px);transform-origin:50% 90%;pointer-events:none}
  .actor{width:min(30cqw,98cqh,188px);height:auto;flex:none;transform:rotate(-4deg)}
  .video .actor{width:min(34cqw,95cqh,212px)}
  .copy{min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:clamp(7px,2cqh,13px)}
  .line{position:relative;margin:0;max-width:100%;background:linear-gradient(155deg,#fff9de,#f2e6ba);color:#203331;border:2px solid #172c2d;border-radius:14px 15px 14px 3px;padding:7px 12px;box-shadow:1px 3px 0 #102b2f;transform:rotate(-2deg);font:850 clamp(17px,4.8cqw,29px)/1.08 ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif;letter-spacing:-.035em;text-wrap:balance}
  .line::before{content:"";position:absolute;left:-7px;bottom:4px;width:10px;height:9px;background:#f4e9bd;border-left:2px solid #172c2d;border-bottom:2px solid #172c2d;transform:skewX(-35deg) rotate(12deg)}
  .meta,.hint{font-size:clamp(12px,2.8cqw,16px);text-shadow:0 1px 2px #142224}
  .meta{font-weight:750;color:#d8f59d}
  .video .meta{color:#ffe0a9}
  .go,.close{appearance:none;font:750 clamp(13px,3.3cqw,16px)/1.1 "Segoe UI",system-ui,sans-serif;white-space:nowrap;border:1px solid #192d27;border-radius:10px;background:linear-gradient(#e8fe9f,#bddf74);box-shadow:0 3px 0 #1d3932,inset 0 1px #f6ffd2;color:#142a24;padding:6px 12px;min-height:44px;pointer-events:auto;cursor:pointer;touch-action:manipulation}
  .go::before{content:"▶";font-size:.86em;margin-right:6px}
  button:hover{background:#efffbb}
  button:focus-visible{outline:3px solid #fffefa;outline-offset:2px}
  button:active{transform:translateY(1px);box-shadow:0 1px #1d3932}
  .watch{display:none;align-items:center;gap:10px;position:absolute;right:10px;bottom:10px;background:#112b2b;color:#f9f2d6;border:1px solid #aece89;border-radius:13px;padding:5px 5px 5px 12px;font:700 13px/1 system-ui,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap}
  .close{font-size:13px;box-shadow:none}
  .open .back{opacity:0}.open .left{transform:translateX(-102%) rotateY(7deg)}.open .right{transform:translateX(102%) rotateY(-7deg)}
  .open .door{transition:transform .38s cubic-bezier(.35,.03,.16,1)}.open .scene{visibility:hidden}.open .watch{display:flex}
  .slam .left{animation:bc-left .54s cubic-bezier(.2,.85,.2,1) backwards}.slam .right{animation:bc-right .54s cubic-bezier(.2,.85,.2,1) backwards}
  .slam .scene{animation:bc-pop .64s .035s backwards}
  @keyframes bc-left{0%{transform:translateX(-94%) rotateY(13deg)}52%{transform:translateX(2%) scaleX(1.02)}70%{transform:translateX(-2.5%)}86%{transform:translateX(.6%)}100%{transform:none}}
  @keyframes bc-right{0%{transform:translateX(94%) rotateY(-13deg)}52%{transform:translateX(-2%) scaleX(1.02)}70%{transform:translateX(2.5%)}86%{transform:translateX(-.6%)}100%{transform:none}}
  @keyframes bc-pop{0%{transform:translateY(21%) scale(.84,.72);opacity:0}34%{transform:translateY(-3%) scale(.94,1.1);opacity:1}59%{transform:scale(1.035,.955)}78%{transform:scale(.986,1.018)}100%{transform:none}}
  /* A portrait reel has room above the controls for a full-size usher. */
  @container (min-height:320px) and (max-aspect-ratio:4/5){
    .scene{flex-direction:column;gap:12px}
    .actor,.video .actor{width:min(62cqw,49cqh,244px)}
    .copy{align-items:center;text-align:center}
    .line{font-size:clamp(18px,6.5cqw,30px);border-radius:14px}
    .line::before{display:none}
  }
  @container (max-width:300px) or (max-height:154px){
    .scene{inset:5px;gap:4px}
    .copy{gap:6px}
    .line{font-size:clamp(14px,4cqw,20px);padding:4px 8px}
    .go,.close{font-size:12px;padding:4px 8px;min-height:clamp(38px,28cqh,44px)}
    .watch{right:5px;bottom:5px;gap:7px;padding:4px;font-size:12px}
  }
  /* Keep controls within the visible slice as a player scrolls out of view. */
  @container (max-width:240px) or (max-height:120px){
    .hint,.video .meta,.clap{display:none}
    .line{font-size:14px;padding:4px 6px;box-shadow:none}
    .video .actor{width:min(24cqw,90cqh,90px)}
    .go,.close{font-size:12px;padding:3px 6px;min-height:32px}
    .watch{right:3px;bottom:3px}
  }
  @container (max-width:210px) or (max-height:90px){
    .meta,.video .line,.door::before,.door::after{display:none}
    .scene{inset:2px;gap:2px}
    .actor,.video .actor{width:min(22cqw,95cqh,70px)}
    .line{transform:none;border-radius:6px;font-size:13px;padding:2px 5px}
    .line::before{display:none}
    .watch{right:2px;bottom:2px;padding:2px 3px;gap:4px}
    .go,.close{font-size:12px;padding:2px 5px;border-radius:6px}
    button:focus-visible{outline:2px solid #182c2b;outline-offset:-4px}
  }
  @container (max-width:198px){
    .go .preview,.clock .muted{display:none}
    .go::before{margin-right:3px}
    .watch{font-size:11px}
  }
  @container (max-height:52px){
    .line{font-size:12px;white-space:nowrap}
    .watch{bottom:0;right:0;border:0;padding:0 2px;border-radius:6px}
    .go,.close{min-height:min(100cqh,34px);box-shadow:none}
  }
  @container (max-width:185px) and (max-height:52px), (max-width:115px){
    .stage:not(.video) .copy{display:none}
    .stage:not(.video) .actor{width:min(90cqw,98cqh)}
  }
  @container (max-width:130px){
    .close span{display:none}
    .close::before{content:"×";font-size:16px}
    .close{min-width:min(32px,100cqw)}
  }
  @container (max-width:110px){
    .video .actor{display:none}
  }
  @container (max-width:85px){
    .scene{inset:0}
    .go span,.clock{display:none}
    .go::before{margin:0}
    .go{min-width:min(36px,100cqw)}
    .watch{padding:0;border:0}
  }
  @container (max-height:23px) or (max-width:23px){
    .video .go,.video .watch,.copy{display:none}
  }
  @container (min-width:125px) and (min-height:16px) and (max-height:23px){
    .stage:not(.video) .actor,.stage:not(.video) .line{display:none}
    .stage:not(.video) .copy,.stage:not(.video) .meta{display:block}
    .stage:not(.video) .meta{padding:0 6px;font:700 12px/1 system-ui;letter-spacing:0;background:#123338}
  }
  @media(forced-colors:active){
    .door,.line,.watch{background:Canvas;border-color:CanvasText}
    .go,.close{border-color:ButtonText}
    button:focus-visible{outline-color:Highlight}
  }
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
    host.lang="en";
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
    if (!video) {
      scene.setAttribute("role","img");
      scene.setAttribute("aria-label","Spoiler bounced");
    }
    const actor=mascot(doc,{pose:video?"stop":"wag",sharedStyle:true}); actor.setAttribute("class","actor"); scene.append(actor);
    const copy=add(scene,"div","copy");
    add(copy,"span","meta",video?"Reel locked":"Spoiler bounced");
    const lines=["No no, uh-uh!","Uh-uh! Spoiler blocked!","Nice try!"];
    const bubble=add(copy,"strong","line",video?"Hold up!":lines[line%3]);
    if (!video) add(copy,"span","hint",line%3===2?"Keep scrolling!":"Not before credits!");
    let go,watch,clock,close;
    if (video) {
      go=add(copy,"button","go"); go.type="button"; go.setAttribute("aria-label","Preview this video muted for 15 seconds");
      add(go,"span","preview","Preview "); add(go,"span","duration","15s muted");
      watch=add(stage,"div","watch");
      const timer=add(watch,"span","clock"); timer.setAttribute("role","timer"); timer.setAttribute("aria-label","Muted preview remaining");
      add(timer,"span","muted","Muted · "); clock=add(timer,"span","remaining","15s");
      close=add(watch,"button","close"); close.type="button"; close.setAttribute("aria-label","End muted preview and cover this video");
      add(close,"span","label","Cover now");
      for (const [el,fn] of [[go,onPreview],[close,onClose]]) el.addEventListener("click",event=>{
        if (!event.isTrusted) return;
        event.preventDefault(); event.stopPropagation(); fn?.();
      });
      // Preserve the full description on icon-only controls.
      go.title=go.getAttribute("aria-label");
      close.title=close.getAttribute("aria-label");
    }
    // Clear the entrance once it finishes so resting feeds have no ongoing work.
    scene.addEventListener("animationend",event=>{
      if (event.animationName==="bc-pop") stage.classList.remove("slam");
    });
    function replay() {
      if (stage.classList.contains("open")) return;
      if (stage.classList.contains("slam")) {
        for (const animation of stage.getAnimations({subtree:true})) animation.currentTime=0;
      } else stage.classList.add("slam");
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
    function countdown(seconds) { const text=seconds+"s"; if (clock && clock.textContent!==text) clock.textContent=text; }
    stage.classList.add("slam");
    return {host,replay,opened,shut,countdown};
  }
  globalThis.BeforeCreditsBouncer = {mascot,card};
})();
