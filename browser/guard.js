(() => {
  "use strict";
  const youtube = /(^|\.)youtube\.com$/i.test(location.hostname);
  const reddit = /(^|\.)reddit\.com$/i.test(location.hostname);
  const instagram = /(^|\.)instagram\.com$/i.test(location.hostname);
  const ytRich = "ytd-rich-item-renderer,ytm-rich-item-renderer";
  const ytRenderers = "ytd-video-renderer,ytd-compact-video-renderer,ytd-grid-video-renderer,ytd-playlist-video-renderer,ytd-playlist-panel-video-renderer,ytd-universal-watch-card-renderer,ytd-watch-card-compact-video-renderer,ytd-reel-item-renderer,ytd-reel-video-renderer,ytd-reel-video-renderer-cow,ytm-reel-video-renderer,ytm-video-with-context-renderer,ytm-compact-video-renderer,ytm-video-card-renderer";
  const ytLockups = "yt-lockup-view-model,ytm-shorts-lockup-view-model,ytm-shorts-lockup-view-model-v2,.ytLockupViewModelHost,.shortsLockupViewModelHost";
  const ytCards = [ytRich,ytRenderers,ytLockups].join(",");
  const shelves = "ytd-reel-shelf-renderer,ytd-rich-shelf-renderer,ytm-reel-shelf-renderer,grid-shelf-view-model,yt-horizontal-list-renderer,aside,[role=complementary]";
  const socialCards = 'article,[role="article"],[data-testid="tweet"],.message-in,.message-out,[data-message-id],[data-pre-plain-text],shreddit-post,[data-e2e="recommend-list-item-container"]';
  const redditResult = 'search-telemetry-tracker[data-testid="search-sdui-post"][data-thingid]';
  const cardUnits = socialCards + (youtube ? ","+ytCards : "") + (reddit ? ","+redditResult : "") + (instagram ? ",[data-virtualized]" : "");
  const layoutOnly = 'html,body,main,[role=main],[role=application],[role=feed],[role=list],[role=grid],shreddit-app,ytd-app,ytd-search,ytd-item-section-renderer'
    + (reddit ? ',search-telemetry-tracker:not([data-testid="search-sdui-post"][data-thingid])' : '');
  const listUnits = '[role="row"],[role="listitem"],li';
  const units = cardUnits+","+listUnits;
  const smallBlocks = "p,blockquote,figcaption,button,a,h1,h2,h3,h4,h5,h6,label,summary,dt,dd";
  const ignored = 'head,meta,link,base,title,script,style,template,noscript,textarea,input,[contenteditable]:not([contenteditable="false"]),[data-bc-ui],nav,search,[role=navigation],[role=banner],[role=search],[role=searchbox],[role=tablist]'
    + (reddit ? ",shreddit-title,screen-reader-alert-outlet,faceplate-screen-reader-content" : "")
    + (youtube ? ",ytd-masthead,ytm-mobile-topbar-renderer,ytd-searchbox,yt-searchbox,yt-searchbox-component,ytd-guide-renderer,ytd-mini-guide-renderer,ytd-search-header-renderer,ytd-feed-filter-chip-bar-renderer" : "");
  const media = "video,audio";
  const attributes = ["title", "aria-label", "alt", "data-pre-plain-text"];
  function start(options = {}) {
    let filter = {terms:options.terms,presets:options.presets,titles:options.titles,coverAllMedia:options.coverAllMedia===true};
    const matcher = () => globalThis.BeforeCreditsMatcher.createMatcher(filter.terms,filter.presets,filter.titles);
    let matches = matcher();
    let youtubeChildren = new WeakMap(), containsCards = new WeakMap();
    let revealed = false, destroyed = false, scheduled = 0, newlyCaught = 0, sequence = 0;
    const blocked = new Set();
    const addedInert = new WeakSet();
    const quieted = new Map();
    const players = new Set(), entries = new Map(), counted = new WeakSet();
    const shadowGuards = new Map();
    const hydratingHosts = new Set();
    let hydrationTimer = 0;
    const lifecycle = new AbortController();
    let observedWatchPlayer=null, watchAdShowing=false;
    const watchChanges=youtube ? new MutationObserver(()=>{
      const showing=observedWatchPlayer?.matches(".ad-showing,.ad-interrupting") || false;
      if (showing!==watchAdShowing && !filter.coverAllMedia && !revealed && !destroyed) complete(new Set());
    }) : null;
    let preview = null, previewTimer = 0, previewTick = 0, deadline = 0, originallyInline;
    let previewGroup = null, previewSource = "", previewStream = null;
    const visibleEntries = new Set();
    // A long feed can retain thousands of posts. Keep a small scroll-back cache
    // of drawings, while the lightweight protection markers stay on every match.
    const parked = new Set();
    const retainedDrawings = 12;
    const root = () => document.documentElement;
    function silence(el) {
      if (revealed) return;
      if (!quieted.has(el)) quieted.set(el, {muted:el.muted,playing:!el.paused});
      if (!el.muted) el.muted = true;
      if (el !== preview && !el.paused) el.pause();
    }
    function releaseMedia(el, original, restorePlayback=false) {
      el.removeAttribute("data-bc-media");
      if (el.muted) el.muted = original.muted;
      if (restorePlayback && original.playing && el.isConnected && el.paused && !document.hidden &&
          (el.localName==="audio" || geometry(el))) el.play().catch(()=>{});
    }
    // Rich-grid wrappers, custom lockup elements and their inner host div can
    // represent a single YouTube card. A shelf with multiple tiles is a collection.
    function ytChildren(owner) {
      if (!youtubeChildren.has(owner)) {
        const children=[];
        for (const item of owner.querySelectorAll(cardUnits)) {
          if (item.parentElement.closest(cardUnits)===owner) children.push(item);
          if (children.length===2) break;
        }
        youtubeChildren.set(owner,children);
      }
      return youtubeChildren.get(owner);
    }
    function cardFor(el) {
      if (reddit) {
        const result=el.closest(redditResult);
        if (result && !result.querySelector(redditResult)) return result;
        if (result===el) return null;
      }
      let owner=el.closest(cardUnits);
      if (!youtube || !owner || !owner.matches(ytCards)) return owner;
      if (owner.matches(ytRich) && (ytChildren(owner).length>1 || owner.querySelector(shelves))) return null;
      while (owner.parentElement) {
        const outer=owner.parentElement.closest(cardUnits);
        if (!outer || !outer.matches(ytCards)) break;
        if (!outer.matches(ytRich) && !owner.matches(ytLockups)) break;
        const shelf=owner.parentElement.closest(shelves);
        if ((shelf && outer.contains(shelf)) || ytChildren(outer)[0]!==owner || ytChildren(outer).length!==1) break;
        owner=outer;
      }
      return owner;
    }
    function hasCards(el) {
      if (!containsCards.has(el)) containsCards.set(el,Boolean(el.querySelector(cardUnits)));
      return containsCards.get(el);
    }
    function unitFor(el) {
      if (!el || el.closest(ignored)) return null;
      const card=cardFor(el);
      if (card && !card.matches(layoutOnly)) return card;
      if (el.matches(layoutOnly) || el.closest("header")) return null;
      const listItem=el.closest(listUnits);
      if (listItem && !hasCards(listItem)) return listItem;
      const fallback=el.closest(smallBlocks) || el.closest("div,section,footer,main") || el;
      // A feed/search collection can carry the query in its own aria-label.
      // Its label must never hide all its independent result cards or players.
      return fallback.matches(layoutOnly) || hasCards(fallback) ? null : fallback;
    }
    function matchUnit(unit) {
      // Isolate composers, extension controls and script/style source from readable feed text.
      const fragments = [], labels = [];
      const grouped = unit.matches(units + "," + smallBlocks);
      const separate = units + "," + smallBlocks + ",div,section,main,header,footer";
      const collectAttrs = elem => {
        for (const name of attributes) if (elem.hasAttribute(name)) labels.push(elem.getAttribute(name));
      };
      collectAttrs(unit);
      const walker = document.createTreeWalker(unit, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
        acceptNode(n) {
          if (n.nodeType === 1 && (n.matches(ignored) ||
              (n.matches(cardUnits) && cardFor(n)!==unit) ||
              (!grouped && n.matches(separate)) ||
              (n.localName==="header" && !cardFor(n)))) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.nodeType === 3) fragments.push(node.data);
        else collectAttrs(node);
      }
      return labels.some(matches) || matches(fragments.join(" ")) ||
        (fragments.length>1 && matches(fragments.join("")));
    }
    function clearBlock(el) {
      el.removeAttribute("data-bc-block");
      if (addedInert.has(el)) { el.inert = false; addedInert.delete(el); }
      blocked.delete(el);
    }
    function classify(el) {
      if (!el.isConnected || unitFor(el)!==el || !matchUnit(el)) {
        if (blocked.has(el)) { clearBlock(el); counted.delete(el); }
        return;
      }
      const newlyBlocked = !blocked.has(el);
      blocked.add(el);
      if (!el.hasAttribute("data-bc-block")) el.setAttribute("data-bc-block", "");
      if (!el.inert) { el.inert = true; addedInert.add(el); }
      if (newlyBlocked && !filter.coverAllMedia) {
        // A nested quote is independent for matching, but it must stay quiet
        // when the enclosing card covers the whole region.
        discoverShadow(el);
        el.querySelectorAll("*").forEach(discoverShadow);
      }
    }
    function discoverShadow(el) {
      if (el.shadowRoot) {
        if (!el.closest(ignored)) guardShadow(el.shadowRoot);
      } else if (el.localName.includes("-")) {
        // Attaching a shadow root does not emit a light-DOM mutation. Give
        // custom elements one delayed check without polling the whole page.
        hydratingHosts.add(el);
        if (!hydrationTimer) hydrationTimer=setTimeout(checkHydration,400);
      }
    }
    function checkHydration() {
      hydrationTimer=0;
      const before=shadowGuards.size;
      const hosts=[...hydratingHosts];
      hydratingHosts.clear();
      for (const el of hosts) {
        if (!el.isConnected || !el.shadowRoot || composedClosest(el,ignored)) continue;
        if (filter.coverAllMedia || composedClosest(el,"[data-bc-block]")) guardShadow(el.shadowRoot);
      }
      if (shadowGuards.size!==before) { syncCards(); emit(); }
    }
    function inspect(el, pending) {
      if (el.matches(media)) players.add(el);
      if (filter.coverAllMedia || ((el.shadowRoot || el.localName.includes("-")) && el.closest("[data-bc-block]"))) discoverShadow(el);
      if (el.matches(units) || attributes.some(name => el.hasAttribute(name))) {
        const unit = unitFor(el);
        if (unit) pending.add(unit);
      }
    }
    function guardShadow(tree) {
      if (shadowGuards.has(tree)) return;
      // Document CSS cannot cross a component boundary. Mask its actual media
      // and listen for playback there, without blanking the component's controls.
      const style=document.createElement("style");
      style.setAttribute("data-bc-ui","shadow-media");
      style.textContent=`
        :is(img,picture,video,audio,canvas,iframe,object,embed,model-viewer),
        :is(svg,[role="img"]):not([aria-hidden="true"]):not(:where(button,[role="button"],nav,[role="navigation"]) *)
          {opacity:0!important;pointer-events:none!important}
        video[data-bc-preview]{opacity:1!important;visibility:visible!important;pointer-events:none!important}
        :where([style*="url(" i],figure,[role="img"]):not(:where(button,[role="button"],nav,[role="navigation"],[data-bc-ui])):not(:where(button,[role="button"],nav,[role="navigation"],[data-bc-ui]) *)
          {background-image:none!important}`;
      let sheet;
      try {
        sheet=new CSSStyleSheet(); sheet.replaceSync(style.textContent);
        tree.adoptedStyleSheets=[...tree.adoptedStyleSheets,sheet];
      } catch { sheet=null; tree.append(style); }
      const events=new AbortController();
      for (const type of ["play","playing","volumechange","loadedmetadata"])
        tree.addEventListener(type,intercept,{capture:true,signal:events.signal});
      tree.addEventListener("emptied",onEmptied,{capture:true,signal:events.signal});
      tree.addEventListener("scroll",scheduleLayout,{capture:true,signal:events.signal});
      function add(el) {
        if (el.closest(ignored)) return;
        if (el.matches(media)) players.add(el);
        discoverShadow(el);
      }
      const changes=new MutationObserver(records=>{
        let changed=false;
        for (const record of records) {
          if (record.target.closest?.(ignored)) continue;
          if (record.type==="attributes" && !["src","poster"].includes(record.attributeName)) { scheduleLayout(); continue; }
          if (preview && preview.contains(record.target)) stopPreview(true);
          for (const node of [...record.addedNodes,...record.removedNodes]) {
            if (node.nodeType!==1 || node.hasAttribute("data-bc-ui")) continue;
            changed=true;
            if (node.isConnected) { add(node); node.querySelectorAll("*").forEach(add); }
          }
        }
        if (changed) { removeShadowGuards(); syncCards(); emit(); }
      });
      shadowGuards.set(tree,()=>{
        changes.disconnect(); events.abort();
        if (sheet) tree.adoptedStyleSheets=tree.adoptedStyleSheets.filter(s=>s!==sheet);
        else style.remove();
      });
      tree.querySelectorAll("*").forEach(add);
      changes.observe(tree,{childList:true,subtree:true,attributes:true,attributeFilter:["src","poster","style","class","slot"]});
    }
    function composedClosest(el,selector) {
      for (let node=el; node; node=node.getRootNode().host) {
        const owner=node.closest(selector);
        if (owner) return owner;
      }
      return null;
    }
    function removeShadowGuards(all=false) {
      for (const [tree,remove] of shadowGuards) if (all || !tree.host.isConnected ||
          (!filter.coverAllMedia && !composedClosest(tree.host,"[data-bc-block]"))) {
        remove(); shadowGuards.delete(tree);
      }
    }
    function collect(node, pending) {
      if (node.nodeType === 3) {
        const unit = unitFor(node.parentElement);
        if (unit && node.data.trim()) pending.add(unit);
        return;
      }
      if (node.nodeType !== 1 || node.closest(ignored)) return;
      inspect(node, pending);
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode(n) {
          return n.nodeType === 1 && n.matches(ignored) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        }
      });
      while (walker.nextNode()) {
        const n = walker.currentNode;
        if (n.nodeType === 1) inspect(n, pending);
        else if (n.data.trim()) { const unit = unitFor(n.parentElement); if (unit) pending.add(unit); }
      }
    }
    function state() {
      return {revealed, covered:entries.size, preview:Boolean(preview)};
    }
    function emit() { options.onUpdate?.(state()); }
    function listen(target,type,listener,capture=false) {
      target?.addEventListener(type,listener,{capture,signal:lifecycle.signal});
    }
    function scheduleLayout() {
      if (!scheduled && !revealed && !destroyed) scheduled=requestAnimationFrame(layout);
    }
    const resize = typeof ResizeObserver === "function" ? new ResizeObserver(scheduleLayout) : null;
    const nearby = typeof IntersectionObserver === "function" ? new IntersectionObserver(changes=>{
      for (const change of changes) {
        const entry = entries.get(change.target);
        if (!entry) continue;
        if (change.isIntersecting && change.intersectionRect.width>0 && change.intersectionRect.height>0) {
          visibleEntries.add(change.target);
          parked.delete(entry);
        } else {
          visibleEntries.delete(change.target);
          if (!entry.view) continue;
          entry.view.host.hidden = true;
          parked.add(entry);
          if (parked.size>retainedDrawings) {
            const oldest = parked.values().next().value;
            parked.delete(oldest);
            oldest.view.host.remove();
            oldest.view = null;
            oldest.key = "";
            oldest.placement = null;
          }
        }
      }
      scheduleLayout();
    // An absolutely positioned video keeps its own size as its clipping player
    // collapses. At a touching edge isIntersecting can stay true with zero area.
    // A positive threshold wakes the shutter when the player expands again.
    },{rootMargin:"64px",threshold:[0,0.000001,1]}) : null;

    const composedParent=el=>el.assignedSlot || el.parentElement || el.getRootNode().host;
    function geometry(el) {
      const rect=el.getBoundingClientRect();
      if (rect.width<2 || rect.height<2) return null;
      let left=Math.max(0,rect.left), top=Math.max(0,rect.top);
      let right=Math.min(innerWidth,rect.right), bottom=Math.min(innerHeight,rect.bottom);
      let containingBlock=getComputedStyle(el).position==="absolute" ? el.offsetParent : null;
      for (let parent=composedParent(el); parent && parent!==document.body && parent!==root(); parent=composedParent(parent)) {
        // An out-of-flow box is not clipped by overflow on static wrappers
        // between it and its containing block. Its containing block still clips.
        if (containingBlock && parent!==containingBlock) continue;
        const style=getComputedStyle(parent);
        containingBlock=style.position==="absolute" ? parent.offsetParent : null;
        if (style.overflowX!=="visible" || style.overflowY!=="visible") {
          const box=parent.getBoundingClientRect();
          const sx=parent.offsetWidth ? box.width/parent.offsetWidth : 1;
          const sy=parent.offsetHeight ? box.height/parent.offsetHeight : 1;
          const x=box.left+parent.clientLeft*sx, y=box.top+parent.clientTop*sy;
          if (style.overflowX!=="visible") { left=Math.max(left,x); right=Math.min(right,x+parent.clientWidth*sx); }
          if (style.overflowY!=="visible") { top=Math.max(top,y); bottom=Math.min(bottom,y+parent.clientHeight*sy); }
        }
      }
      if (right<=left || bottom<=top) return null;
      return {rect,left,top,right,bottom};
    }
    function canPreview(el,box) {
      if (!el || !box || !el.isConnected || el.closest("[hidden]")) return false;
      for (let n=el; n; n=composedParent(n)) if (n.inert && !addedInert.has(n)) return false;
      if (!composedClosest(el,"[data-bc-block]") && getComputedStyle(el).visibility!=="visible") return false;
      return box.right-box.left>=Math.min(24,box.rect.width) && box.bottom-box.top>=Math.min(24,box.rect.height);
    }
    function mountSibling(el) {
      // Escape our own inert subtree and links, but stay in the real feed's
      // scrolling and stacking contexts. No wrapper becomes a grid or flex item.
      let anchor=el;
      for (let n=el; n && n!==document.body; n=composedParent(n)) {
        if (n.hasAttribute("data-bc-block") || n.matches("a[href],button")) anchor=n;
      }
      return anchor;
    }
    function position(entry,box) {
      if (!box) {
        if (entry.view) entry.view.host.hidden=true;
        return;
      }
      if (!entry.view && globalThis.BeforeCreditsBouncer) {
        entry.view=globalThis.BeforeCreditsBouncer.card(document,{
          video:entry.video, line:entry.line,
          onPreview:()=>{ void beginPreview(entry.el); },
          onClose:()=>stopPreview(false)
        });
        entry.view.host.hidden=true;
        if (entry.video && preview===entry.el) entry.view.opened();
      }
      if (!entry.view) return;
      const {host}=entry.view;
      const anchor=mountSibling(entry.el);
      // A player can be a named light-DOM child of a shadow-root carousel.
      // Sharing its slot keeps wheel/touch input inside the same native scroller.
      if (host.slot!==anchor.slot) host.slot=anchor.slot;
      if (host.parentNode!==anchor.parentNode) anchor.after(host);
      if (host.hidden) host.hidden=false;
      const {left,top,right,bottom}=box;
      // Measure the local coordinate system, including scroll, translation and
      // scale from transformed feed ancestors. Keep controls in the visible slice.
      const old=entry.placement || {x:0,y:0,w:100,h:100};
      const painted=host.getBoundingClientRect();
      const sx=painted.width/old.w || 1, sy=painted.height/old.h || 1;
      const round=n=>Math.round(n*100)/100;
      const x=round(old.x+(left-painted.left)/sx), y=round(old.y+(top-painted.top)/sy);
      const w=round((right-left)/sx), h=round((bottom-top)/sy);
      const px=n=>Math.round(n*100)/100+"px";
      const values=[x,y,w,h].map(px);
      const key=values.join(";");
      if (entry.key!==key) {
        const names=["--bc-x","--bc-y","--bc-w","--bc-h"];
        for (let i=0;i<names.length;i++) host.style.setProperty(names[i],values[i]);
        const radius=getComputedStyle(entry.el).borderTopLeftRadius;
        host.style.setProperty("--bc-radius",parseFloat(radius)>0?radius:(entry.video?"6px":"9px"));
        entry.key=key;
      }
      entry.placement={x,y,w,h};
    }
    function layout() {
      scheduled=0;
      if (destroyed || revealed) return;
      if (preview && !visibleEntries.has(preview) && !canPreview(preview,geometry(preview))) stopPreview(true);
      for (const el of visibleEntries) {
        const entry=entries.get(el);
        if (!entry) continue;
        const box=geometry(el);
        if (el===preview && !canPreview(el,box)) stopPreview(true);
        position(entry,box);
      }
    }
    function forgetEntry(el) {
      const entry=entries.get(el); if (!entry) return;
      if (el===preview) stopPreview(true);
      nearby?.unobserve(el); resize?.unobserve(el);
      visibleEntries.delete(el);
      parked.delete(entry);
      entry.view?.host.remove(); entries.delete(el);
    }
    function track(el,video) {
      if (entries.has(el)) return;
      const entry={el,video,view:null,line:video?0:sequence++,key:""};
      entries.set(el,entry); nearby?.observe(el); resize?.observe(el);
      if (!nearby) visibleEntries.add(el);
      if (!counted.has(el)) { counted.add(el); newlyCaught++; }
    }
    function postId(pathname) {
      return pathname.match(/^\/(?:[^/]+\/)?(?:p|reel|reels)\/([\w-]+)(?:\/|$)/)?.[1];
    }
    function observeWatchPlayer(player) {
      if (player!==observedWatchPlayer) {
        watchChanges?.disconnect(); observedWatchPlayer=player;
        if (player) watchChanges?.observe(player,{attributes:true,attributeFilter:["class"]});
      }
      watchAdShowing=player?.matches(".ad-showing,.ad-interrupting") || false;
    }
    function watchId(value) {
      try {
        const url=new URL(value,location.href);
        return /(^|\.)youtube\.com$/i.test(url.hostname) && url.pathname==="/watch" ? url.searchParams.get("v") : null;
      } catch { return null; }
    }
    function shortId(value) {
      try {
        const url=new URL(value,location.href);
        return /(^|\.)youtube\.com$/i.test(url.hostname) ? url.pathname.match(/^\/shorts\/([\w-]+)\/?$/)?.[1] : null;
      } catch { return null; }
    }
    function primaryVideo(player) {
      if (!player) return null;
      const visible=Array.from(player.querySelectorAll("video")).filter(v=>!v.closest("[hidden],.ytp-ad-player-overlay"));
      const main=visible.filter(v=>v.classList.contains("html5-main-video"));
      return main.length===1 ? main[0] : visible.length===1 ? visible[0] : null;
    }
    function metadataIds(identify) {
      return Array.from(document.head?.querySelectorAll('link[rel~="canonical"],meta[property="og:url"]') || [])
        .map(tag=>identify(tag.href || tag.content)).filter(Boolean);
    }
    function linkedShortPlayer(id) {
      const identify=link=>shortId(link) || watchId(link);
      const ids=metadataIds(identify);
      // The hydrated Shorts player has an actual link to the current video even
      // in renderer variants with no is-active marker or local caption.
      const candidates=[];
      if (ids.includes(id) && ids.every(value=>value===id)) {
        for (const player of document.querySelectorAll("#shorts-player")) {
          if (player.closest("[hidden]") || !player.closest("ytd-reel-video-renderer-cow,ytd-reel-video-renderer,ytm-reel-video-renderer")) continue;
          const titleLinks=player.querySelectorAll("a.ytp-title-link[href],.ytp-title-text a[href]");
          const links=titleLinks.length ? titleLinks : player.querySelectorAll("a[href]");
          const ownedIds=Array.from(links).map(a=>identify(a.href)).filter(Boolean);
          if (ownedIds.includes(id) && ownedIds.every(value=>value===id)) candidates.push(player);
        }
      }
      const player=candidates.length===1 ? candidates[0] : null;
      observeWatchPlayer(player);
      const title=document.head?.querySelector('meta[property="og:title"]')?.content || document.title;
      return player && !watchAdShowing && matches(title) ? primaryVideo(player) : null;
    }
    // Watch metadata and its primary player are siblings. Never inherit the
    // document title for every video on the page (recommendations can also play).
    function linkedYouTubePlayer() {
      const short=shortId(location.href);
      if (short) return linkedShortPlayer(short);
      const current=watchId(location.href);
      const hosts=current ? Array.from(document.querySelectorAll("ytd-watch-flexy[video-id]")) : [];
      const host=hosts.find(el=>!el.closest("[hidden]") && el.getAttribute("video-id")===current);
      const player=host?.querySelector("#primary #player #movie_player, #primary ytd-player #movie_player");
      observeWatchPlayer(player || null);
      if (!player || watchAdShowing) return null;
      const video=primaryVideo(player);
      if (!video) return null;
      const head=document.head;
      const urls=metadataIds(watchId);
      // SPA navigation updates route, renderer, and metadata in separate steps.
      if (urls.some(id=>id!==current)) return null;
      const titles=host.querySelectorAll("#primary ytd-watch-metadata h1, #primary #above-the-fold #title h1, #primary ytd-video-primary-info-renderer h1");
      const local=Array.from(titles).filter(el=>!el.closest("[hidden],#related,#comments"))
        .map(el=>el.textContent.trim() || el.getAttribute("aria-label")?.trim()).filter(Boolean);
      if (local.length) return local.some(matches) ? video : null;
      if (!urls.includes(current)) return null;
      const title=head.querySelector('meta[property="og:title"]')?.content || document.title;
      return matches(title) ? video : null;
    }
    // Instagram's standalone player and caption can be in separate DOM branches.
    // Only trust metadata for the current post and only for its primary player.
    function linkedPostPlayer() {
      if (!instagram) return null;
      const id=postId(location.pathname);
      if (!id) return null;
      const identity=document.querySelector('meta[property="og:url"]')?.content || document.querySelector('link[rel="canonical"]')?.href;
      if (!identity) return null;
      try {
        const ref=new URL(identity,location.href);
        if (!/(^|\.)instagram\.com$/i.test(ref.hostname) || postId(ref.pathname)!==id) return null;
      } catch { return null; }
      if (![...document.querySelectorAll('meta[property="og:description"],meta[name="description"],meta[property="og:title"]')].some(m=>matches(m.content))) return null;
      const dialog=[...document.querySelectorAll('[role="dialog"]')].find(d=>d.querySelector("video"));
      return (dialog || document.querySelector('main,[role="main"]'))?.querySelector("video") || null;
    }
    function shouldLock(el, primary) {
      if (filter.coverAllMedia || el===primary || composedClosest(el,"[data-bc-block]")) return true;
      const group=cardFor(el);
      // An independently matched quote or recommendation inside a neutral post
      // does not describe the neutral parent's player.
      return Boolean(group && [...group.querySelectorAll("[data-bc-block]")].some(label=>cardFor(label)===group));
    }
    function syncBlock(el,hasShadowVideo=false) {
      // Text under a matched post is hidden, but its own video can still have its
      // dedicated safe control. A single overlay over the whole post would cover it.
      if (el.localName==="video") return;
      if (blocked.has(el) && !hasShadowVideo && !el.querySelector("video") && !el.parentElement?.closest("[data-bc-block]")) track(el,false);
      else forgetEntry(el);
    }
    function syncPlayer(el,primary) {
      if (!el.isConnected || el.closest(ignored) ||
          (el.getRootNode().host && !shadowGuards.has(el.getRootNode()))) players.delete(el);
      else if (shouldLock(el,primary)) {
        if (!el.hasAttribute("data-bc-media")) el.setAttribute("data-bc-media","");
        silence(el);
        if (el.localName==="video") track(el,true);
        return;
      }
      if (entries.has(el)) { forgetEntry(el); counted.delete(el); }
      const original=quieted.get(el);
      if (original) { quieted.delete(el); releaseMedia(el,original,true); }
    }
    function finishSync() {
      if (newlyCaught) { const amount=newlyCaught; newlyCaught=0; options.onBounce?.(amount); }
      scheduleLayout();
    }
    function syncCards() {
      const shadowVideoOwners = new Set();
      if (shadowGuards.size) for (const el of players) {
        if (el.isConnected && el.localName==="video" && el.getRootNode().host) {
          shadowVideoOwners.add(composedClosest(el,"[data-bc-block]"));
        }
      }
      for (const el of blocked) {
        if (!el.isConnected || unitFor(el)!==el) { clearBlock(el); continue; }
        syncBlock(el,shadowVideoOwners.has(el));
      }
      const primary=filter.coverAllMedia ? null : youtube ? linkedYouTubePlayer() : linkedPostPlayer();
      for (const el of players) syncPlayer(el,primary);
      for (const [el,entry] of entries) if (!(entry.video ? quieted : blocked).has(el)) forgetEntry(el);
      finishSync();
    }
    // Text and label edits cannot change the ownership of sibling cards.
    // Cross-branch metadata and nested cards still need the full reconciliation.
    function updateCaptions(pending) {
      if (shadowGuards.size || (youtube && /^\/(watch|shorts)(\/|$)/.test(location.pathname)) ||
          (instagram && postId(location.pathname))) return false;
      for (const el of pending) {
        if (!el.matches(cardUnits) || el.parentElement?.closest(cardUnits) || el.querySelector(cardUnits)) return false;
      }
      for (const el of pending) {
        const wasBlocked = blocked.has(el);
        classify(el);
        if (shadowGuards.size) return false;
        if (wasBlocked === blocked.has(el)) continue;
        syncBlock(el);
        for (const player of el.querySelectorAll(media)) syncPlayer(player,null);
      }
      finishSync();
      emit();
      return true;
    }
    function stopPreview(expired=false) {
      clearTimeout(previewTimer); clearInterval(previewTick);
      if (!preview) return;
      const previous=preview;
      preview=null; deadline=0; previewGroup=null; previewSource=""; previewStream=null;
      previous.removeAttribute("data-bc-preview");
      previous.pause();
      if (!originallyInline) previous.playsInline=false;
      entries.get(previous)?.view?.shut(expired===true);
      options.onSlam?.();
      emit();
    }
    function tickPreview() {
      if (!preview) return;
      const remaining=deadline-performance.now();
      if (remaining<=0 || (previewSource && preview.currentSrc && preview.currentSrc!==previewSource) ||
          preview.srcObject!==previewStream || composedClosest(preview,units)!==previewGroup ||
          !canPreview(preview,geometry(preview))) { stopPreview(true); return; }
      entries.get(preview)?.view?.countdown(Math.ceil(remaining/1000));
      if (!preview.muted) preview.muted=true;
    }
    function visibleVideo() {
      let closest=null,distance=Infinity;
      for (const [el,entry] of entries) {
        if (!entry.video) continue;
        const box=geometry(el);
        if (!canPreview(el,box)) continue;
        const d=Math.abs((box.top+box.bottom-innerHeight)/2);
        if (d<distance) { distance=d; closest=el; }
      }
      return closest;
    }
    async function beginPreview(el) {
      if (destroyed || revealed || !el || !quieted.has(el) || !canPreview(el,geometry(el))) return false;
      if (preview) stopPreview(false);
      silence(el); preview=el; originallyInline=el.playsInline;
      previewGroup=composedClosest(el,units); previewSource=el.currentSrc; previewStream=el.srcObject;
      el.playsInline=true; el.muted=true;
      el.setAttribute("data-bc-preview","");
      deadline=performance.now()+15000;
      const view=entries.get(el)?.view;
      view?.countdown(15); view?.opened();
      previewTimer=setTimeout(()=>stopPreview(true),15000);
      const session=previewTimer;
      previewTick=setInterval(tickPreview,150);
      emit();
      try { await el.play(); return preview===el && session===previewTimer; }
      catch {
        // An old play request can reject after a second tap starts a new preview.
        if (preview===el && session===previewTimer) stopPreview(false);
        return false;
      }
    }
    function complete(pending) {
      // Virtual collections can turn a former single-card wrapper into a shelf
      // when a second item arrives. Reassign its existing first child in this scan.
      for (const el of blocked) if (el.isConnected && unitFor(el)!==el) collect(el,pending);
      for (const el of pending) classify(el);
      removeShadowGuards();
      if (preview && !preview.isConnected) stopPreview(true);
      for (const [el,original] of quieted) {
        if (!el.isConnected) { releaseMedia(el,original); quieted.delete(el); }
      }
      syncCards(); emit();
    }
    function refresh() {
      if (!root() || revealed || destroyed) return;
      youtubeChildren=new WeakMap(); containsCards=new WeakMap();
      root().toggleAttribute("data-bc-all-media",filter.coverAllMedia === true);
      const pending=new Set(blocked);
      collect(document.body || root(),pending);
      complete(pending);
      root().setAttribute("data-bc-mode","guard");
      root().removeAttribute("data-bc-pending");
    }
    const observer=new MutationObserver(records=>{
      if (!root() || revealed || destroyed) return;
      youtubeChildren=new WeakMap(); containsCards=new WeakMap();
      const pending=new Set();
      let change=false, captionsOnly=true;
      for (const record of records) {
        const target=record.target.nodeType===1 ? record.target : record.target.parentElement;
        if (!target) { if (record.target===document) { change=true; captionsOnly=false; } continue; }
        if (target.closest(ignored)) {
          if ((instagram || youtube) && target.closest("head") && (target.matches("head,meta,link") || target.closest("title"))) {
            change=true;
            captionsOnly=false;
          }
          continue;
        }
        if (record.type==="attributes" && ["style","class","slot"].includes(record.attributeName)) {
          scheduleLayout();
          continue;
        }
        if (record.type==="childList" && [...record.addedNodes,...record.removedNodes].every(n=>n.nodeType===1 && n.hasAttribute("data-bc-ui"))) continue;
        change=true;
        if (record.type==="childList" && [...record.addedNodes,...record.removedNodes].some(n=>n.nodeType===1)) captionsOnly=false;
        if (record.type==="attributes" && !["title","aria-label","alt"].includes(record.attributeName)) captionsOnly=false;
        if (preview && (record.attributeName==="src" || record.attributeName==="poster" || record.type==="childList") && (target===preview || preview.contains(target))) stopPreview(true);
        if (preview && previewGroup && previewGroup.contains(target) &&
            !target.closest("time,button,[role=timer],[role=progressbar],[role=button],.ytp-chrome-controls")) {
          // Virtual feeds can reuse both the video node and its enclosing post.
          // A changed caption, identity or removed/replaced subtree revokes that clip's preview.
          const newPost = (record.type==="characterData" && /\p{L}/u.test(record.target.data)) ||
            ["data-message-id","video-id","data-thingid"].includes(record.attributeName) ||
            ((target===previewGroup || target===preview) && attributes.includes(record.attributeName)) ||
            (record.type==="childList" && [...record.removedNodes].some(n =>
              n===preview || (n.nodeType===1 && n.contains(preview)) || /\p{L}/u.test(n.textContent || "")));
          if (newPost) stopPreview(true);
        }
        if (record.type==="childList") {
          if (target!==document.body && target!==root()) {
            const unit=unitFor(target);
            if (unit) pending.add(unit);
          }
          for (const node of record.addedNodes) collect(node,pending);
        } else {
          const unit=unitFor(target);
          if (unit) pending.add(unit);
        }
      }
      if (!change) return;
      // During document_start the root may not exist yet. Re-run the initial scan
      // when the parser creates it, so pending is released only after classification.
      if (!root().hasAttribute("data-bc-mode")) { refresh(); return; }
      if (captionsOnly && updateCaptions(pending)) return;
      complete(pending);
    });
    function observe() {
      observer.observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:[...attributes,"src","poster","data-message-id","data-thingid","content","href","video-id","style","class","slot"]});
    }
    function intercept(event) {
      const el=event.target;
      if (!revealed && !destroyed && el?.matches?.(media) && (el.hasAttribute("data-bc-media") || filter.coverAllMedia)) silence(el);
    }
    for (const type of ["play","playing","volumechange","loadedmetadata"]) listen(document,type,intercept,true);
    function onEmptied(event) { if (event.target===preview) stopPreview(true); }
    listen(document,"emptied",onEmptied,true);
    for (const type of ["pagehide","hashchange","popstate"]) listen(window,type,()=>stopPreview(true));
    listen(window.navigation,"navigate",()=>stopPreview(true));
    listen(window.navigation,"navigatesuccess",refresh);
    listen(window,"popstate",refresh);
    listen(document,"visibilitychange",()=>{ if (document.hidden) stopPreview(true); });
    listen(document,"scroll",scheduleLayout,true);
    listen(document,"transitionend",scheduleLayout,true);
    listen(window,"scroll",scheduleLayout,true);
    listen(window,"resize",scheduleLayout);
    listen(window.visualViewport,"scroll",scheduleLayout);
    listen(window.visualViewport,"resize",scheduleLayout);
    function reset(restorePlayback=false) {
      observeWatchPlayer(null);
      clearTimeout(hydrationTimer);
      hydrationTimer=0;
      hydratingHosts.clear();
      removeShadowGuards(true);
      observer.disconnect();
      if (scheduled) cancelAnimationFrame(scheduled);
      scheduled=0;
      for (const el of [...entries.keys()]) forgetEntry(el);
      for (const el of blocked) clearBlock(el);
      for (const [el,original] of quieted) releaseMedia(el,original,restorePlayback);
      quieted.clear(); players.clear(); visibleEntries.clear();
    }
    function setRevealed(next) {
      if (destroyed) return state();
      stopPreview();
      revealed=Boolean(next);
      if (revealed) {
        reset();
        root()?.setAttribute("data-bc-mode","revealed");
        root()?.removeAttribute("data-bc-pending");
        emit();
      } else {
        root()?.setAttribute("data-bc-pending","");
        observe(); refresh();
      }
      return state();
    }
    function setFilter(update={}) {
      filter={...filter,...update}; matches=matcher(); refresh();
    }
    function replay() {
      if (destroyed || revealed) return;
      const closedPreview=Boolean(preview);
      if (closedPreview) stopPreview(true);
      layout();
      for (const {view} of entries.values()) if (view && !view.host.hidden) view.replay();
      if (!closedPreview) options.onSlam?.();
    }
    function destroy() {
      if (destroyed) return;
      destroyed=true; lifecycle.abort(); stopPreview(); reset(true);
      nearby?.disconnect(); resize?.disconnect();
      root()?.removeAttribute("data-bc-mode"); root()?.removeAttribute("data-bc-pending");
      root()?.removeAttribute("data-bc-all-media");
    }
    root()?.setAttribute("data-bc-pending","");
    observe(); refresh();
    listen(document,"DOMContentLoaded",refresh);
    return {setRevealed,refresh,state,previewVideo:()=>beginPreview(visibleVideo()),stopPreview,
      hasVisibleVideo:()=>Boolean(visibleVideo()),setFilter,setTerms:terms=>setFilter({terms}),replay,destroy};
  }
  globalThis.BeforeCreditsGuard = {start};
})();
