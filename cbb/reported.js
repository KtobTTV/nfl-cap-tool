/* Pay that has been reported in public, kept by hand. Everything else on the site is our estimate.
   teams: what CBS Sports found each big-conference roster can earn in 2026-27, in $M [low, high], as a range of tiers.
   players, by ESPN id: v is the figure in $K, x how to print it, k "rep" for news reports of what he's paid
   or "val" for On3's valuation (an outside estimate, not a contract), then a note and where it came from. */
(function(){
var CBS=["CBS Sports, October 21, 2026","https://www.cbssports.com/college-basketball/news/nil-roster-spending-value-tiers-ncaa-hoops-2026-27-season/"];
var ATH=["The Athletic, via Sportando, October 19, 2026","https://sportando.basketball/en/eighteen-college-basketball-players-will-earn-more-than-lebron-james-next-season/"];
var ON3=["On3 valuation, via 107.5 The Fan, December 18, 2026","https://1075thefan.com/736338/highest-nil-valuations-college-basketball/"];
var FOR=["On3 and The NIL Standard valuations, via Yahoo Sports, November 2, 2026","https://sports.yahoo.com/articles/breaking-down-top-25-college-130000588.html"];
function ath(on3,more){return {k:"rep",v:3900,x:"$3.9M+",n:"One of 18 players The Athletic reported will earn at least $3.9 million this season."+(more||""),s:on3?[ATH,ON3]:[ATH],on3:on3||0}}
function val(v,s){return {k:"val",v:v,x:"$"+v/1000+"M",n:"This is a valuation, an outside estimate of his market worth. It isn't a contract.",s:[s]}}
window.CBB_PAY={season:"2026–27",src:CBS,
tiers:[
  [20,24,"$20M or more","Duke|Florida|Kentucky|Illinois|Louisville|Michigan|North Carolina|St John's|Tennessee|Texas|Texas Tech"],
  [19,20,"just under $20M","Arkansas|UConn|Indiana|Kansas"],
  [15.1,17.5,"$15.1M to $17.5M","Arizona|Auburn|Cincinnati|Gonzaga|Houston|Miami|Michigan St|LSU|Missouri|Oklahoma|Oklahoma St|Ole Miss|South Carolina|Texas A&M|USC|Vanderbilt"],
  [12.1,15,"$12.1M to $15M","Alabama|Baylor|BYU|Creighton|Georgetown|Marquette|Maryland|Mississippi St|Ohio State|Oregon|Pitt|Providence|SMU|UCLA|Villanova|Virginia|West Virginia|Xavier"],
  [10,12,"$10M to $12M","Clemson|Georgia|Iowa State|Minnesota|NC State|Nebraska|Syracuse|TCU|Wisconsin"],
  [7.1,9.9,"$7.1M to $9.9M","Arizona St|Butler|California|DePaul|Florida St|Iowa|Northwestern|Penn State|Purdue|Rutgers|Seton Hall|UCF|Utah|Virginia Tech"],
  [5,7,"$5M to $7M","Boston College|Colorado|Georgia Tech|Kansas St|Notre Dame|Stanford|Wake Forest|Washington"]],
players:{
  4848637:{k:"rep",v:6000,x:"$6M+",n:"Reported at north of $6 million, per Adam Zagoria's sources.",s:[["Sports Illustrated, June 2, 2026","https://www.si.com/college/iowa-state/basketball/nil-price-tag-for-milan-momcilovic-to-kentucky-revealed"]],on3:6},
  5080489:{k:"rep",v:8000,x:"$8M+",n:"Reported at $8 million or more to skip the NBA draft. CBS Sports' Matt Norlander reported it could pass $10 million with outside deals.",s:[["Athletic Business, May 29, 2026","https://www.athleticbusiness.com/operations/personnel/article/15826341/by-forgoing-nba-draft-yessoufou-and-haugh-stand-to-make-7m-and-8m-respectively"],["Yahoo Sports, April 24, 2026","https://sports.yahoo.com/articles/report-thomas-haugh-nil-total-130129097.html"]],on3:5},
  5095152:{k:"rep",v:6000,x:"$6M+",n:"Reports differ: one said upward of $6 million, another upward of $7 million.",s:[["Sports Illustrated, June 2, 2026","https://www.si.com/college/iowa-state/basketball/nil-price-tag-for-milan-momcilovic-to-kentucky-revealed"],["Athletic Business, May 29, 2026","https://www.athleticbusiness.com/operations/personnel/article/15826341/by-forgoing-nba-draft-yessoufou-and-haugh-stand-to-make-7m-and-8m-respectively"]],on3:5},
  5369499:ath(0," A separate report of $12 million over two years was disputed by a UCLA staff member."),
  5044426:ath(6),5142731:ath(5),5311903:ath(5),5060705:ath(4),5106275:ath(4),5103630:ath(4),4873184:ath(4),5142609:ath(4),5164368:ath(4),5238184:ath(4),5311967:ath(4),5143604:ath(4),4845361:ath(3),5149078:ath(0),
  5238203:val(4000,ON3),5254159:val(3500,ON3),4873145:val(3200,ON3),5142722:val(3200,ON3),
  5196877:val(3000,FOR),5312258:val(3000,FOR),5107198:val(3000,FOR),5107804:val(3000,FOR),4683769:val(3000,FOR)
}};
window.CBB_PAY.players[5369499].s.push(["Eurohoops, on the dispute","https://www.eurohoops.net/en/ncaa/2011388/ucla-denies-nikola-kusturica-signing-a-12-million-deal/"]);
})();
