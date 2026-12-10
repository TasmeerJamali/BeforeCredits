"use strict";
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if (message?.type!=="bc-fx-play" || sender.id!==chrome.runtime.id || sender.tab) return;
  BeforeCreditsFX.play(message.kind).then(reply,()=>reply({played:false}));
  return true;
});
