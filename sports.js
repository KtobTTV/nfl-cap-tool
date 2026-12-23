/* The row of sports at the top of every game. Each page loads this one file:
   the NFL page with <script src="sports.js" defer></script>, the others with ../sports.js.
   A sport shows up by itself once its folder is on the site, so nothing here changes when one is added. */
(function(){
  var SPORTS=[["NFL",""],["NBA","nba/"],["MLB","mlb/"],["NHL","nhl/"],["College football","cfb/"],["College basketball","cbb/"]];
  var me=document.currentScript,base=new URL(".",me.src).href,KEY="gm-sports";
  var here=location.href.split(/[?#]/)[0].replace(/index\.html$/,"");
  var seen={};try{seen=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
  var css=document.createElement("style");
  css.textContent=".sports{display:flex;justify-content:safe center;gap:4px;padding:6px 12px 0;overflow-x:auto;scrollbar-width:none;font-family:'Barlow',system-ui,sans-serif}"
    +".sports::-webkit-scrollbar{display:none}"
    +".sports a{flex:none;display:inline-flex;align-items:center;min-height:36px;padding:0 12px;border-radius:9px;color:#9aa8ba;font-size:14px;font-weight:600;text-decoration:none;white-space:nowrap}"
    +".sports a:hover{color:#eaf0f6;background:#151c26}"
    +".sports a[aria-current]{color:#eaf0f6;background:#151c26;box-shadow:inset 0 0 0 1px #243040}"
    +".sports a:focus-visible{outline:2px solid #fff;outline-offset:-2px}";
  var nav=document.createElement("nav");nav.className="sports";nav.setAttribute("aria-label","Sports");
  function at(s){return here===base+s[1]}
  function draw(){
    var on=SPORTS.filter(function(s){return !s[1]||at(s)||seen[s[1]]});
    nav.hidden=on.length<2;nav.style.display=on.length<2?"none":"";
    nav.innerHTML=on.map(function(s){return '<a href="'+base+s[1]+'"'+(at(s)?' aria-current="page"':"")+">"+s[0]+"</a>"}).join("");
  }
  function start(){
    document.head.appendChild(css);document.body.insertBefore(nav,document.body.firstChild);draw();
    if(location.protocol==="file:")return;
    Promise.all(SPORTS.map(function(s){
      if(!s[1]||at(s))return;
      return fetch(base+s[1],{method:"HEAD"}).then(function(r){if(r.ok)seen[s[1]]=1;else if(r.status===404)delete seen[s[1]]}).catch(function(){});
    })).then(function(){try{localStorage.setItem(KEY,JSON.stringify(seen))}catch(e){}draw()});
  }
  if(document.body)start();else document.addEventListener("DOMContentLoaded",start);
})();
