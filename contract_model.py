"""Estimate what every player would sign for next offseason.

A model trained on every free agent deal and extension signed since 2015 (nflverse's copy of
Over The Cap's contract history), matched only to what was known before each deal was signed:
snap share, availability, production against the rest of the position (including coverage and
pressure numbers for defenders), All-Pro and Pro Bowl honors (honors.json), tracking data, size, age, draft slot, earlier pay, and the position's going rate.
Prices are a share of the salary cap, so old and new deals compare fairly.

Usage (after otc_scrape.py and profiles_build.py):
    python contract_model.py              writes estimates.json
    python contract_model.py --backtest   trains on earlier years only and checks each class since 2019, as it would look in
                                          December (that season's honors unknown). Add --march to include them,
                                          --save to refresh price_misses.csv, which the price ranges are built from

estimates.json: {"y": season priced, "e": {otc id: [share of cap, years, age, snap share last season,
snap share this season, production percentile, price range, length odds, percent guaranteed]}}
Price range: percent of the price at the edges of where 8 in 10 and 5 in 10 similar deals landed [low 8, low 5, high 5, high 8].
Length odds: percent chance of 1, 2, 3 and 4 or more years.
Defenders and linemen also get a quality score (tackling, coverage and pressure per snap; how the offense blocked in the
games a lineman played). It made those positions 2-4% closer on past deals and others worse, so only they use it.
Each run also saves the month's prices in price_history/, so they can be graded against real deals (grade_prices.py).
"""
import collections, datetime, io, json, os, pathlib, re, sys, unicodedata, urllib.request, warnings
from concurrent.futures import ThreadPoolExecutor
import numpy as np, pandas as pd
from sklearn.ensemble import ExtraTreesClassifier, ExtraTreesRegressor, HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.model_selection import GroupKFold
warnings.filterwarnings("ignore")
here = pathlib.Path(__file__).parent
REL = "https://github.com/nflverse/nflverse-data/releases/download/"
CACHE = os.environ.get("NFLVERSE_CACHE")   # optional folder, so repeat runs don't download again
BLOB = {}


def fetch(path):
    c = pathlib.Path(CACHE) / path.replace("/", "_") if CACHE else None
    if c and c.exists():
        return c.read_bytes()
    req = urllib.request.Request(REL + path, headers={"User-Agent": "nfl-cap-tool"})
    with urllib.request.urlopen(req, timeout=120) as r:
        d = r.read()
    if c:
        c.write_bytes(d)
    return d


def get(path):
    return io.BytesIO(BLOB[path])


G={"QB":"QB","RB":"RB","FB":"FB","WR":"WR","TE":"TE","LT":"OT","RT":"OT","LG":"IOL","RG":"IOL","C":"IOL","OL":"IOL","OT":"OT","G":"IOL",
 "ED":"EDGE","EDGE":"EDGE","IDL":"IDL","LB":"LB","CB":"CB","S":"S","K":"ST","P":"ST","LS":"LS"}
CAP={2011:120.4,2012:120.6,2013:123,2014:133,2015:143.28,2016:155.27,2017:167,2018:177.2,2019:188.2,2020:198.2,2021:182.5,2022:208.2,2023:224.8,2024:255.4,2025:279.2}
def load(last):
    hc=pd.read_parquet(get("contracts/historical_contracts.parquet")).sort_values("year_signed");pl=pd.read_csv(get("players/players.csv"),low_memory=False)
    for y in range(2015,last+1):
        if y not in CAP:
            z=hc[(hc.year_signed==y)&(hc.apy_cap_pct>.05)];CAP[y]=float((z.apy/z.apy_cap_pct).median())
    b=hc.groupby("otc_id").last().reset_index()
    pl["otc_id"]=pd.to_numeric(pl.otc_id,errors="coerce")
    m=pl.dropna(subset=["otc_id"]).drop_duplicates("otc_id").set_index("otc_id")
    b["gsis"]=b.gsis_id.where(b.gsis_id.notna(),b.otc_id.map(m.gsis_id))
    g2p=pl.dropna(subset=["gsis_id","pfr_id"]).drop_duplicates("gsis_id").set_index("gsis_id").pfr_id
    gb=pl.dropna(subset=["gsis_id"]).drop_duplicates("gsis_id").set_index("gsis_id")
    b["pfr"]=b.gsis.map(g2p);b["birth"]=pd.to_datetime(b.gsis.map(gb.birth_date),errors="coerce")
    b["rook"]=b.draft_year.fillna(b.gsis.map(gb.rookie_season));b["g"]=b.position.map(G)
    # contracts
    rows=[]
    for x in b.dropna(subset=["contract_history"]).itertuples():
        for c in x.contract_history:
            if c.get("year_signed") and c.get("apy"): rows.append((x.otc_id,int(c["year_signed"]),c["contract_type"],c["yrs"],c["total"],c["apy"],c["guarantees"],c["status"],c["team"]))
    c=pd.DataFrame(rows,columns=["otc_id","Y","type","yrs","total","apy","gtd","status","team"])
    c["share"]=c.apy/c.Y.map(CAP)
    # snaps by season
    S=[]
    for y in range(2013,last+1):
        d=pd.read_csv(get(f"snap_counts/snap_counts_{y}.csv"));d=d[d.game_type=="REG"]
        d["sn"]=d[["offense_snaps","defense_snaps"]].max(axis=1);d["pc"]=d[["offense_pct","defense_pct"]].max(axis=1)
        tg=d.groupby("team").week.nunique().median()
        a=d.groupby("pfr_player_id").agg(gp=("week","nunique"),pct=("pc","mean"),tot=("pc","sum"),st=("pc",lambda v:(v>=.5).sum()),stp=("st_pct","mean"),late=("pc",lambda v:v.tail(6).mean())).reset_index()
        a["gp"]/=tg;a["tot"]/=tg;a["st"]/=tg;a["season"]=y;a["sp"]=a.pfr_player_id.map(d.groupby("pfr_player_id").position.agg(lambda v:v.mode().iloc[0] if len(v.mode()) else None));S.append(a)
    S=pd.concat(S).rename(columns={"pfr_player_id":"pfr"})
    A={k:pd.read_csv(get(f"pfr_advstats/advstats_season_{k}.csv"),low_memory=False) for k in ["def","rec","rush","pass"]}
    T=[]
    for y in range(2012,last+1):
        d=pd.read_csv(get(f"stats_player/stats_player_reg_{y}.csv"),low_memory=False).rename(columns={"player_id":"gsis"});d["season"]=y;T.append(d)
    T=pd.concat(T)
    return b,c,S,A,T
def seasons(b,S,A,T):
    ids=b.dropna(subset=["gsis"]).sort_values("year_signed").drop_duplicates("gsis",keep="last")[["otc_id","gsis","pfr","g"]]
    s=ids.merge(S,on="pfr",how="left").dropna(subset=["season"])
    t=T.copy();n=t.games.clip(lower=1)
    f=lambda c:t[c].fillna(0) if c in t else 0
    o=pd.DataFrame({"gsis":t.gsis,"season":t.season,"n":n})
    o["tk"]=(f("def_tackles_solo")+f("def_tackles_with_assist")+f("def_tackle_assists"))/n
    for k,c in dict(sk="def_sacks",qh="def_qb_hits",tfl="def_tackles_for_loss",it="def_interceptions",pd="def_pass_defended",ff="def_fumbles_forced",ry="receiving_yards",rc="receptions",rt="receiving_tds",tg="targets",ru="rushing_yards",rutd="rushing_tds",py="passing_yards",pt="passing_tds",pi="passing_interceptions",repa="receiving_epa",ruepa="rushing_epa",pepa="passing_epa",yac="receiving_yards_after_catch",fd="receiving_first_downs").items(): o[k]=f(c)/n
    for k,c in dict(tsh="target_share",wopr="wopr",racr="racr",cpoe="passing_cpoe").items(): o[k]=t[c] if c in t else np.nan
    o["ypt"]=(f("receiving_yards")/f("targets").where(f("targets")>=15)) ; o["ypc"]=f("rushing_yards")/f("carries").where(f("carries")>=40)
    # Field goals made beyond what the league makes from the same distances, per try: plain percentage punishes long kicks
    ex=0
    for q in ("0_19","20_29","30_39","40_49","50_59","60_"):
        mk=f("fg_made_"+q);at=mk+f("fg_missed_"+q);ex=ex+at*(mk.groupby(t.season).transform("sum")/at.groupby(t.season).transform("sum").clip(lower=1))
    o["fgp"]=(f("fg_made")-ex)/f("fg_att").where(f("fg_att")>=8);o["pnt"]=f("pt_net_yards")/f("pt_att").where(f("pt_att")>=20)
    o["kl"]=((f("fg_made_50_59")+f("fg_made_60_"))/n).where(f("fg_att")>=8);o["kg"]=t.games.where((f("fg_att")>=8)|(f("pt_att")>=20))
    s=s.merge(o.drop_duplicates(["gsis","season"]),on=["gsis","season"],how="left")
    d=A["def"].rename(columns={"pfr_id":"pfr"})
    d=d.assign(c_ypt=(d.yds/d.tgt.where(d.tgt>=20)),c_rat=d.rat.where(d.tgt>=20),c_cmp=d.cmp_percent.where(d.tgt>=20),c_tgt=d.tgt/d.g,c_yds=d.yds/d.g,prs=d.prss/d.g,hur=d.hrry/d.g,mt=d.m_tkl_percent)[["pfr","season","c_ypt","c_rat","c_cmp","c_tgt","c_yds","prs","hur","mt"]].drop_duplicates(["pfr","season"])
    s=s.merge(d,on=["pfr","season"],how="left")
    r=A["rec"].rename(columns={"pfr_id":"pfr"});r=r.assign(drp=r.drop_percent.where(r.tgt>=20),r_rat=r.rat.where(r.tgt>=20),adot=r.adot)[["pfr","season","drp","r_rat","adot"]].drop_duplicates(["pfr","season"])
    s=s.merge(r,on=["pfr","season"],how="left")
    met=[c for c in s.columns if c not in("otc_id","gsis","pfr","g","season","n")]
    # production as a percentile among regulars at the position that season
    out=s[["otc_id","season","g","gp","pct","tot","st","stp","late","sp"]+KP].copy()
    reg=(s.tot>.2)
    USE={"QB":["py","pt","pepa","cpoe","ru"],"RB":["ru","rutd","ypc","ry","ruepa"],"FB":["ru","ry"],"WR":["ry","rc","wopr","ypt","rt","r_rat"],"TE":["ry","rc","tsh","ypt","rt"],"OT":[],"IOL":[],
     "EDGE":["sk","prs","qh","tfl","hur"],"IDL":["sk","prs","tfl","qh","tk"],"LB":["tk","tfl","sk","c_rat","pd"],"CB":["c_ypt","c_rat","c_yds","pd","it"],"S":["c_rat","c_ypt","tk","it","pd"],"ST":["fgp","pnt"],"LS":[]}
    inv={"c_ypt","c_rat","c_yds","c_cmp"}
    for i in range(6): out[f"m{i}"]=np.nan
    for g,ms in USE.items():
        for i,mm in enumerate(ms):
            k=(s.g==g)
            def rk(z):
                ref=z[mm][(z.tot>.2)|(g=="ST")].dropna().sort_values().values
                if len(ref)<8: return pd.Series(np.nan,index=z.index)
                q=np.searchsorted(ref,z[mm].values,side="right")/len(ref);q=np.where(z[mm].isna(),np.nan,q);return pd.Series(1-q if mm in inv else q,index=z.index)
            for y,z in s[k].groupby("season"): out.loc[z.index,f"m{i}"]=rk(z)
    out["mavg"]=out[[f"m{i}" for i in range(6)]].mean(axis=1)
    return out
KP=["fgp","kl","pnt","kg"]   # kickers and punters play no offensive or defensive snaps, so they get their own numbers
MK=["gp","pct","tot","st","stp","late"]+[f"m{i}" for i in range(6)]+["mavg"]
THEN={"T":"OT","G":"IOL","C":"IOL","S":"S","FS":"S","SS":"S","CB":"CB","TE":"TE","WR":"WR"}
def market(c,b):
    v=c[c.type.isin(["UFA","Extension","SFA"])].merge(b[["otc_id","g","position"]],on="otc_id").drop_duplicates(["otc_id","Y","apy"])
    v["g"]=v.g.where(v.g!="ST",v.position)   # kickers and punters are separate markets
    lv={}
    for Y in range(2015,2029):
        for g,z in v[(v.Y<Y)&(v.Y>=Y-3)].groupby("g"):
            a=np.sort(z.share.values)[::-1];lv[(Y,g)]=(a[:5].mean(),a[:15].mean(),a[:40].mean())
    return lv
def frame(keys,b,c,sea,lv):
    """keys: otc_id, Y -> one row of what was known before Y"""
    k=keys.merge(b[["otc_id","player","g","position","birth","rook","draft_overall"]],on="otc_id").reset_index(drop=True)
    k["age"]=k.Y+.2-(k.birth.dt.year+k.birth.dt.dayofyear/365);k["exp"]=k.Y-k.rook
    k["age"]=k.age.fillna(k.exp+22.7);k["pick"]=k.draft_overall.fillna(280)
    sx=sea.set_index(["otc_id","season"]);sx=sx[~sx.index.duplicated()]
    for l in (1,2,3):
        z=sx.reindex(pd.MultiIndex.from_arrays([k.otc_id,k.Y-l]))
        for m in MK: k[f"{m}_{l}"]=z[m].values
        if l==1: then=z.sp.map(THEN)
        if l<3:
            for m in KP: k[f"{m}_{l}"]=np.where(k.g=="ST",z[m].values.astype(float),np.nan)
        for m in ["gp","tot","st"]: k[f"{m}_{l}"]=k[f"{m}_{l}"].fillna(0).where(k.exp>=l)
    # He is paid as what he played then, not what he plays today. Only clear labels: "end" and "tackle" mean different things by scheme
    then=pd.Series(then.values,index=k.index,dtype=object);k["g"]=k.g.where(~(then.notna()&k.g.isin(set(THEN.values()))),then)
    w=np.array([.5,.3,.2])
    for m in ["tot","st","mavg","m0","m1"]:
        a=k[[f"{m}_{l}" for l in(1,2,3)]].values;ww=np.where(np.isnan(a),0,w);k[m+"_w"]=np.nansum(a*w,axis=1)/np.where(ww.sum(1)>0,ww.sum(1),np.nan);k[m+"_mx"]=np.nanmax(np.where(np.isnan(a),-1,a),axis=1)
    k["prod"]=k.mavg_w*k.tot_w
    p=c[~c.type.isin(["Practice"])].sort_values(["Y","apy"])
    p2=p.rename(columns={"Y":"pY"});kk=k.reset_index()[["index","otc_id","Y"]].merge(p2,on="otc_id");kk=kk[kk.pY<kk.Y].groupby("index").last()
    # How long his last deal was, and whether it still had time left when the new one was signed
    k["pyrs"]=kk.yrs.reindex(k.index);k["left"]=((kk.pY+kk.yrs).reindex(k.index)-k.Y).clip(-3,5);k["held"]=(k.left>0).astype(float)
    k["psh"]=kk.share.reindex(k.index);k["pago"]=k.Y-kk.pY.reindex(k.index);k["prk"]=kk.type.isin(["Drafted","UDFA"]).reindex(k.index).astype(float)
    mx=k.reset_index()[["index","otc_id","Y"]].merge(p2[~p2.type.isin(["Drafted","UDFA"])],on="otc_id");mx=mx[mx.pY<mx.Y].groupby("index").share.max();k["pmax"]=mx.reindex(k.index)
    lp=c[c.Y.notna()].sort_values("Y",kind="stable");lp=k.reset_index()[["index","otc_id","Y"]].merge(lp[["otc_id","Y","type"]].rename(columns={"Y":"pY"}),on="otc_id");lp=lp[lp.pY<lp.Y].groupby("index").last()
    k["psq"]=((lp.type=="Practice")&(lp.pY==lp.Y-1)).reindex(k.index).fillna(False).astype(float)   # ended last season on a practice squad
    L=np.array([lv.get((y,g),(np.nan,)*3) for y,g in zip(k.Y,k.g.where(k.g!="ST",k.position))]);k["l5"],k["l15"],k["l40"]=L[:,0],L[:,1],L[:,2]
    k["psr"]=k.psh/k.l15;k["pmr"]=k.pmax/k.l15
    return k
def plain(n):
    n=unicodedata.normalize("NFKD",str(n)).encode("ascii","ignore").decode().lower();return re.sub(r"[^a-z]","",re.sub(r"\b(jr|sr|ii|iii|iv|v)\b","",n))
def honors(b,c):
    """honors.json, matched by name and position to the player active that season: {season: {otc id: score}}"""
    f=here/"honors.json"
    if not f.exists(): return {}
    last=c.groupby("otc_id").Y.max();idx=collections.defaultdict(list)
    for r in b.itertuples(): idx[plain(r.player)].append(r)
    H={}
    for y,L in json.loads(f.read_text(encoding="utf-8")).items():
        y=int(y);o=H.setdefault(y,{})
        for n,g,s in L:
            z=[r for r in idx.get(plain(n),[]) if r.g in g.split() and (r.rook!=r.rook or r.rook<=y) and last.get(r.otc_id,0)>=y-6]
            if z: i=int(max(z,key=lambda r:(last.get(r.otc_id,0)>=y-1,r.apy or 0)).otc_id);o[i]=max(s,o.get(i,0))
    return H
def addhon(X,H):
    for l in (1,2,3): X[f"h_{l}"]=[H[int(y)-l].get(int(i),0) if int(y)-l in H else np.nan for i,y in zip(X.otc_id,X.Y)]
    X["h_old"]=[sum(z.get(int(i),0) for q,z in H.items() if q<y-1) for i,y in zip(X.otc_id,X.Y)];return hsum(X)
def hsum(X):
    X["h_best"]=X[["h_1","h_2","h_3"]].max(axis=1);X["h_sum"]=X[["h_1","h_2","h_3"]].sum(axis=1);X["h_car"]=X.h_old+X.h_1.fillna(0);return X
FIX=["EDGE","IDL","LB","S","CB","OT","IOL"]
def linegames(season):
    """Each team's pass protection and running by game. Past seasons are saved in line_games.csv, the rest comes from play-by-play"""
    f=here/"line_games.csv";old=pd.read_csv(f) if f.exists() else pd.DataFrame();o=[old]
    for y in range(2016,season+1):
        if len(old) and (old.season==y).any(): continue
        p=pd.read_parquet(io.BytesIO(fetch(f"pbp/play_by_play_{y}.parquet")),columns=["game_id","season_type","posteam","qb_dropback","sack","qb_hit","rush","epa","success","play_type","two_point_attempt"])
        p=p[(p.season_type=="REG")&p.play_type.isin(["pass","run"])&(p.two_point_attempt!=1)];p["db"]=(p.qb_dropback==1).astype(int);p["hit"]=((p.sack==1)|(p.qb_hit==1)).astype(int)
        p["ru"]=((p["rush"]==1)&(p.db==0)).astype(int);p["suc"]=p.success.where(p.ru==1);p["ey"]=p.epa.where(p.ru==1)
        o.append(p.groupby(["game_id","posteam"])[["db","hit","ru","suc","ey"]].sum().round(4).reset_index().assign(season=y))
    return pd.concat(o,ignore_index=True)
def quality(b,S,A,T,last,LG):
    """One 0-1 score a season for defenders and linemen: the average of their ranks among regulars at the position"""
    ids=b.sort_values("year_signed").drop_duplicates("gsis",keep="last").dropna(subset=["gsis"])[["otc_id","gsis","pfr","g"]]
    M=ids[ids.g.isin(FIX)].merge(S[["pfr","season","tot"]],on="pfr").drop_duplicates(["otc_id","season"]).reset_index(drop=True)
    N=pd.concat([pd.read_csv(get(f"snap_counts/snap_counts_{y}.csv")) for y in range(2013,last+1)]);N=N[N.game_type=="REG"];N["sn"]=N[["offense_snaps","defense_snaps"]].max(axis=1)
    kp,kg=[pd.MultiIndex.from_arrays([M[k],M.season]) for k in ("pfr","gsis")]
    sn=N.groupby(["pfr_player_id","season"]).sn.sum().reindex(kp).values.astype(float);sn=np.where(sn>=150,sn,np.nan)
    t=T.dropna(subset=["gsis"]).drop_duplicates(["gsis","season"]).set_index(["gsis","season"]);f=lambda c:t[c].reindex(kg).fillna(0).values.astype(float)
    d=A["def"].drop_duplicates(["pfr_id","season"]).set_index(["pfr_id","season"])
    def a(c,mn=None,on=None): z=pd.to_numeric(d[c],errors="coerce").reindex(kp).values.astype(float);return z if mn is None else np.where(d[on].reindex(kp).values.astype(float)>=mn,z,np.nan)
    q=N[(N.season>=2016)&(N.offense_snaps>0)].merge(LG.drop(columns="season"),left_on=["game_id","team"],right_on=["game_id","posteam"])
    for c in ("db","hit","ru","suc","ey"): q[c]=q[c]*q.offense_pct
    z=q.groupby(["pfr_player_id","season"])[["db","hit","ru","suc","ey"]].sum().reindex(kp);z=z.where(z.db>=100)
    DL,CV=["EDGE","IDL"],["S","CB"];BK=["LB"]+CV;OL=["OT","IOL"];cmp=a("cmp");cmp=np.where(cmp>0,cmp,np.nan)
    R=[(BK+DL,-a("m_tkl_percent",20,"comb")),(CV,a("dadot",20,"tgt")),(["LB","S"],a("bltz")/sn),(BK,-a("yac",15,"tgt")/cmp),(DL,a("bats")/sn),
       (DL+["LB"],a("prss")/sn),(DL,(f("def_sacks")+f("def_qb_hits"))/sn),(DL+["LB"],f("def_tackles_for_loss")/sn),(["LB","S","IDL"],(f("def_tackles_solo")+f("def_tackle_assists")+f("def_tackles_with_assist"))/sn),
       (CV+["LB"],-a("yds")/sn),(CV,-a("tgt")/sn),(CV,(f("def_pass_defended")+f("def_interceptions"))/sn),
       (OL,-f("penalty_yards")/sn),(OL,(-z.hit/z.db).values),(OL,(z.suc/z.ru).values),(OL,(z.ey/z.ru).values)]
    O=np.full((len(M),len(R)),np.nan);reg=M.tot.values>.2
    for i,(gs,v) in enumerate(R):
        v=np.where(np.isfinite(v),v,np.nan)
        for (g,y),ix in M.groupby(["g","season"]).indices.items():
            if g not in gs: continue
            x=v[ix];ref=np.sort(x[reg[ix]&~np.isnan(x)])
            if len(ref)>=8: O[ix,i]=np.where(np.isnan(x),np.nan,np.searchsorted(ref,x,side="right")/len(ref))
    return pd.Series(np.nanmean(O,axis=1),index=pd.MultiIndex.from_arrays([M.otc_id,M.season]))
def addq(X,Q):
    X=X.copy();v=np.column_stack([np.where(X.g.isin(FIX),Q.reindex(pd.MultiIndex.from_arrays([X.otc_id,X.Y-l])).values,np.nan) for l in (1,2,3)])
    w=np.where(np.isnan(v),0,[.5,.3,.2]);X["q_1"],X["q_2"]=v[:,0],v[:,1];X["q_w"]=np.where(w.sum(1)>0,(np.nan_to_num(v)*w).sum(1)/np.maximum(w.sum(1),1e-9),np.nan);return X
def tracking(X,b):
    """NFL tracking numbers (separation, yards over expected), ESPN's QBR, 40-yard time and weight"""
    rd=lambda p,**k: pd.read_csv(get(p),low_memory=False,**k)
    one=lambda f,cols: f.rename(columns={"player_gsis_id":"gsis","gsis_id":"gsis"})[["gsis","season"]+cols].dropna(subset=["gsis"]).drop_duplicates(["gsis","season"]).set_index(["gsis","season"])
    ng=lambda p: (lambda f: f[(f.week==0)&(f.season_type=="REG")])(rd(p,compression="gzip"))
    q=rd("espn_data/qbr_season_level.csv");q=q[q.season_type.astype(str).str.lower().str.startswith("reg")]
    t=[one(ng("nextgen_stats/ngs_receiving.csv.gz"),["avg_separation","avg_yac_above_expectation","avg_cushion"]),one(ng("nextgen_stats/ngs_rushing.csv.gz"),["rush_yards_over_expected_per_att"]),one(q,["qbr_total"])]
    B=b.drop_duplicates("otc_id").set_index("otc_id");gs=X.otc_id.map(B.gsis)
    for l in (1,2):
        ix=pd.MultiIndex.from_arrays([gs,X.Y-l])
        for f in t:
            z=f.reindex(ix)
            for c in z.columns: X[f"x_{c}_{l}"]=z[c].values
    cb=rd("combine/combine.csv").dropna(subset=["pfr_id"]).drop_duplicates("pfr_id").set_index("pfr_id")
    X["x_forty"]=X.otc_id.map(B.pfr).map(cb.forty);X["x_wt"]=pd.to_numeric(X.otc_id.map(B.weight),errors="coerce");return X
def early(X):
    """Only stars get a new deal before their fourth season is over, so the model must not read "third-year player" as "star" """
    # Same for years left: nearly every rookie deal replaced with two or more years to go belonged to a player who was cut
    k=(X.prk==1)&(X.exp<4);X.loc[k,"left"]-=4-X.exp[k];X["held"]=(X.left>0).astype(float)
    X.loc[k,"pago"]+=4-X.exp[k];X.loc[k,"exp"]=4.;return X
def targets(c,first=2015,types=("UFA","Extension","SFA","Transition")):
    v=c[c.type.isin(types)&(c.Y>=first)].copy()
    v=v.sort_values("apy").drop_duplicates(["otc_id","Y"],keep="last");return v

DROP={"otc_id","Y","type","yrs","share","apy","gtd","player","g","position","birth","rook","draft_overall","h_old"}
def extra(X):
    X["lt"]=(X.position=="LT").astype(float);X["ctr"]=(X.position=="C").astype(float);X["punter"]=(X.position=="P").astype(float)
    X["snapsum"]=X[["tot_1","tot_2","tot_3"]].sum(axis=1);X["yng"]=((X.age<=27.5)&(X.exp<=5)).astype(float);return X
def matrix(X,F,GS):
    Z=X[F].astype(float).copy()
    for g in GS: Z["g_"+g]=(X.g==g).astype(float)
    return Z
UP={"tot_1","tot_2","st_1","tot_w","st_w","mavg_1","mavg_w","prod","psr","pmr","pmax","h_1","h_2","h_3","h_best","h_sum","h_car","late_1","pct_1"}
def model(tr,te):
    """Price as a multiple of the position's going rate (average of its 15 biggest deals of the last three years)"""
    # A released player whose old team still pays him signs for the minimum: that isn't his price
    tr=tr[~((tr.type=="SFA")&(tr.share<.0065)&(tr.psh>.03))].reset_index(drop=True)
    # Until January nobody knows this season's honors, so half the lessons are given without them
    z=tr.copy();z["h_1"]=np.nan;tr=pd.concat([tr,hsum(z)],ignore_index=True)
    F=[c for c in tr.columns if c not in DROP];GS=sorted(tr.g.unique());A,B=matrix(tr,F,GS),matrix(te,F,GS)
    y=np.log(tr.share/tr.l15);w=(.25+np.clip(tr.share*330/8,0,6))*np.where(tr.type=="SFA",.6,1)*.93**(tr.Y.max()-tr.Y)
    kw=dict(learning_rate=.04,max_iter=350,max_leaf_nodes=14,min_samples_leaf=24,l2_regularization=4,max_features=.35)
    kw["monotonic_cst"]={**{c:1 for c in A.columns if c in UP},"pick":-1}   # more playing time, production or honors never lowers a price
    h=np.mean([np.log(HistGradientBoostingRegressor(loss="gamma",random_state=s,**kw).fit(A,np.exp(y),sample_weight=w).predict(B)) for s in range(3)],axis=0)
    et=ExtraTreesRegressor(300,min_samples_leaf=4,max_features=.4,n_jobs=-1,random_state=1).fit(A.fillna(-1),y,sample_weight=w)
    big=np.clip((np.exp(h)*te.l15.values*330-2)/3,0,1);a=.6-.45*big   # the first model is better on real contracts, the average of both on minimum deals
    p=np.exp((1-a)*h+a*et.predict(B.fillna(-1)))*te.l15.values
    v=(tr.type!="SFA")&tr.yrs.between(1,6)
    A2,B2=A[v].assign(pr=tr.share[v]/tr.l15[v]),B.assign(pr=p/te.l15.values)
    n=HistGradientBoostingRegressor(random_state=0,learning_rate=.05,max_iter=150,max_leaf_nodes=10,min_samples_leaf=25).fit(A2,tr.yrs[v].clip(upper=5)).predict(B2)
    return p,n

def priced(X,te,Q):
    """The model for everyone, then again with the quality score for the positions it helps"""
    p,n=model(X,te);k=te.g.isin(FIX).values
    if k.any(): p[k],n[k]=model(addq(X,Q),addq(te[k],Q))
    return p,n
def guaranteed(X,P,p,n):
    """Share of the whole deal that is guaranteed, from price, length, position, age and record. Learned from deals of $2M+ a year"""
    t=X[X.type.isin(["UFA","Extension"])&(X.apy>=2)&X.yrs.between(1,7)].copy();t["r"]=t.gtd/(t.apy*t.yrs);t=t[t.r.between(0,1.01)].reset_index(drop=True)
    C=["share","psr","yy","age","Y","tot_1","tot_2","mavg_1","h_best","l15","exp"];GS=sorted(t.g.unique())
    f=lambda z:matrix(z.assign(rel=z.share/z.l15),C+["rel"],GS)
    A,B=f(t.assign(yy=t.yrs.clip(upper=5))),f(P.assign(share=p,yy=np.clip(np.round(n),1,5)));w=.85**(t.Y.max()-t.Y);y=t.r.clip(upper=1)
    h=np.mean([HistGradientBoostingRegressor(loss="absolute_error",random_state=s,learning_rate=.05,max_iter=150,max_leaf_nodes=8,min_samples_leaf=25,l2_regularization=5,max_features=.5).fit(A,y,sample_weight=w).predict(B) for s in range(3)],axis=0)
    e=ExtraTreesRegressor(300,min_samples_leaf=5,max_features=.5,n_jobs=-1,random_state=0).fit(A.fillna(-1),y,sample_weight=w).predict(B.fillna(-1))
    return np.clip((h+e)/2,0,1)
def snapshot(nxt,ids,raw,p,n,g):
    """This month's prices as published: [model alone, final price, years, percent guaranteed]. The last run of a month is kept"""
    t=datetime.date.today();f=here/"price_history"/str(nxt)/f"{t:%Y-%m}.json";f.parent.mkdir(parents=True,exist_ok=True)
    f.write_text(json.dumps({"saved":t.isoformat(),"y":nxt,"e":{str(i):[round(float(a),5),round(float(b),5),int(np.clip(round(c),1,5)),int(round(d*100))] for i,a,b,c,d in zip(ids,raw,p,n,g)}},separators=(",",":")),encoding="utf-8")

def restricted(X,RX,te):
    """A three-year player whose deal is up can only be offered a tender or matched, which is worth less than an open market"""
    return model(pd.concat([X.assign(rights=0.),RX.assign(rights=1.)],ignore_index=True),te.assign(rights=1.))
def odds(tr,te,p):
    """Chance of 1, 2, 3 and 4+ years. Learns from prices the model would have guessed, because a guess is all it gets later"""
    tr=tr[(tr.type!="SFA")&tr.yrs.between(1,6)].reset_index(drop=True);F=[c for c in tr.columns if c not in DROP];GS=sorted(tr.g.unique());A,B=matrix(tr,F,GS),matrix(te,F,GS)
    y=tr.yrs.clip(upper=5).astype(int).values;w=.9**(tr.Y.max()-tr.Y.values);o=np.zeros(len(tr));t=tr.share/tr.l15
    for a,b in GroupKFold(5).split(A,groups=tr.otc_id):
        o[b]=HistGradientBoostingRegressor(loss="gamma",learning_rate=.05,max_iter=220,max_leaf_nodes=14,min_samples_leaf=24,l2_regularization=4,max_features=.35,random_state=0).fit(A.iloc[a],t.iloc[a]).predict(A.iloc[b])
    A,B=A.assign(pr=o),B.assign(pr=p/te.l15.values)
    def pr(M,A,B): z=np.zeros((len(B),5));q=M.fit(A,y,sample_weight=w).predict_proba(B);z[:,M.classes_-1]=q;return z
    h=np.mean([pr(HistGradientBoostingClassifier(random_state=s,learning_rate=.05,max_iter=70,max_leaf_nodes=8,min_samples_leaf=30,l2_regularization=10,max_features=.35),A,B) for s in (0,1)],axis=0)
    q=(h+pr(ExtraTreesClassifier(400,min_samples_leaf=8,max_features=.4,n_jobs=-1,random_state=0),A.fillna(-1),B.fillna(-1)))/2
    return np.column_stack([q[:,:3],q[:,3]+q[:,4]])
QS=(.1,.25,.75,.9);KN=np.log([1.3,2,3.5,6,10,16,25,45])
def missrow(X,p):
    """What the size of a miss depends on: the price (in 2026 dollars) and how settled the player's case is"""
    return pd.DataFrame({"lp":np.log(np.asarray(p,float)*301.2),"tot1":X.tot_1,"tot2":X.tot_2,"mavg":X.mavg_1,"hon":X.h_best,"age":X.age,"psr":X.psr,"held":X.held,"qb":X.g=="QB","ol":X.g.isin(["OT","IOL"]),"prk":X.prk}).astype(float)
def spread(past,X,p):
    """Price ranges from how far this model missed on past free agent deals and extensions (price_misses.csv)"""
    F,r=past.drop(columns=["r","Y"]),past.r.values;N=missrow(X,p)
    f=HistGradientBoostingRegressor(max_iter=60,max_leaf_nodes=6,min_samples_leaf=60,learning_rate=.05,random_state=0).fit(F,np.abs(r))
    z=r/f.predict(F).clip(.05);n=f.predict(N).clip(.05);o=np.argsort(z);lp=F.lp.values
    def wq(c,q): w=np.exp(-.5*((lp[o]-c)/.3)**2)+1e-9;k=np.cumsum(w)/w.sum();return z[o][min(np.searchsorted(k,q),len(z)-1)]
    return np.exp(np.column_stack([np.interp(N.lp,KN,[wq(c,q) for c in KN])*n for q in QS]))
def three(X): return (X.Y-X.rook==3)&(X.held==0)
def report(R):
    """Accuracy by price, position and kind of deal, in the salary cap dollars of each year"""
    R=R[~((R.type=="SFA")&(R.share<.0065)&(R.psh>.03))].copy();cap=R.Y.map(CAP);R["est"]=R.p*cap;R["miss"]=(R.est-R.apy).abs();R["ok"]=(R.est/R.apy-1).abs()<=.25;big=R[R.apy>=5]
    print("deals %d, correlation %.2f, average miss $%.2fM"%(len(R),np.corrcoef(R.est,R.apy)[0,1],R.miss.mean()))
    print("deals of $5M+: %d, correlation %.2f, median miss $%.1fM, within 25%%: %d%%, within 40%%: %d%%"%(len(big),np.corrcoef(big.est,big.apy)[0,1],big.miss.median(),100*big.ok.mean(),100*((big.est/big.apy-1).abs()<=.4).mean()))
    q=big[big.type!="SFA"];print("length, $5M+: average miss %.2f years"%(q.n.round().clip(1,5)-q.yrs).abs().mean())
    N=R[R.type.isin(["UFA","Extension"])]
    for nm,z,k in(("free agents and extensions, by estimated price",N,pd.cut(N.est,[0,2,5,10,20,999])),("$5M+ on either side, by position",R,R.g),("$5M+ on either side, by kind of deal",R,R.type),("all deals, by year",R,R.Y)):
        if nm.startswith("$5M"): s=z[["est","apy"]].max(axis=1)>=5;z,k=z[s],k[s]
        print("\n"+nm);print(z.groupby(k,observed=True).apply(lambda v:pd.Series({"deals":len(v),"estimate":v.est.mean(),"real":v.apy.mean(),"bias %":(v.est.sum()/v.apy.sum()-1)*100,"avg miss":v.miss.mean(),"within 25%":v.ok.mean()*100})).round(1).to_string())
def main():
    season=json.loads((here/"profiles"/"meta.json").read_text(encoding="utf-8"))["season"];nxt=season+1
    paths=["contracts/historical_contracts.parquet","players/players.csv"]+[f"pfr_advstats/advstats_season_{k}.csv" for k in ("def","rec","rush","pass")]+["nextgen_stats/ngs_receiving.csv.gz","nextgen_stats/ngs_rushing.csv.gz","combine/combine.csv","espn_data/qbr_season_level.csv"]
    paths+=[f"snap_counts/snap_counts_{y}.csv" for y in range(2013,season+1)]+[f"stats_player/stats_player_reg_{y}.csv" for y in range(2012,season+1)]
    with ThreadPoolExecutor(8) as ex: BLOB.update(zip(paths,ex.map(fetch,paths)))
    b,c,S,A,T=load(season);sea=seasons(b,S,A,T);lv=market(c,b);tg=targets(c);H=honors(b,c);Q=quality(b,S,A,T,season,linegames(season));prep=lambda k:tracking(early(addhon(extra(k),H)),b)
    X=prep(frame(tg[["otc_id","Y"]],b,c,sea,lv).merge(tg[["otc_id","Y","type","yrs","share","apy","gtd"]],on=["otc_id","Y"]))
    X=X[X.g.notna()&(X.g!="LS")&X.l15.notna()].reset_index(drop=True)
    RT=targets(c,types=("RFA",));RX=prep(frame(RT[["otc_id","Y"]],b,c,sea,lv).merge(RT[["otc_id","Y","type","yrs","share","apy","gtd"]],on=["otc_id","Y"]));RX=RX[RX.g.notna()&(RX.g!="LS")&RX.l15.notna()].reset_index(drop=True)
    if "--backtest" in sys.argv:
        def year(Y):
            te=X[X.Y==Y].copy()
            if "--march" not in sys.argv: te["h_1"]=np.nan;te=hsum(te)
            te["p"],te["n"]=priced(X[X.Y<Y],te,Q);return te
        with ThreadPoolExecutor(4) as ex: R=pd.concat(ex.map(year,range(2019,season+1)))
        report(R)
        if "--save" in sys.argv:
            N=R[R.type.isin(["UFA","Extension"])].reset_index(drop=True);missrow(N,N.p).assign(r=np.log(N.share/N.p),Y=N.Y).round(4).to_csv(here/"price_misses.csv",index=False)
        if os.environ.get("BT_OUT"): R.to_pickle(os.environ["BT_OUT"])
        return
    teams=json.loads((here/"otc.json").read_text(encoding="utf-8"));ids=sorted({int(r[4]) for t in teams.values() for r in t["pl"]})
    P=prep(frame(pd.DataFrame({"otc_id":ids,"Y":nxt}),b,c,sea,lv));P=P[P.g.notna()&P.l15.notna()&(P.g!="LS")].reset_index(drop=True)
    p,n=priced(X,P,Q);raw=p.copy()
    # Still under contract past this season: the market priced him recently, so that deal counts too (weights checked on past re-signings)
    thru={int(r[4]):r[3] for t in teams.values() for r in t["pl"]}
    for ab in teams:   # void years aren't real seasons: the contract ends the year before the first one
        g=here/"profiles"/f"{ab}.json"
        for i,r in (json.loads(g.read_text(encoding="utf-8")) if g.exists() else {}).items():
            v=[int(y) for y,d in ((r.get("d") or {}) if isinstance(r,dict) else {}).items() if len(d)>15 and d[15]==1]
            if v and i.isdigit() and int(i) in thru: thru[int(i)]=min(thru[int(i)],min(v)-1)
    # Restricted free agents (three seasons played, deal up): priced on what restricted players really got
    r=(three(P)&(P.otc_id.map(thru)==season)).values;od=odds(X,P,p)
    if r.any():
        pr,nr=restricted(X,RX,P[r]);p[r]=np.minimum(p[r],pr);n[r]=nr
        od[r]=odds(pd.concat([X.assign(rights=0.),RX.assign(rights=1.)],ignore_index=True),P[r].assign(rights=1.),p[r])
    held=(P.otc_id.map(thru)>season)&(P.prk==0)&(P.psh>=.04)&(P.pago<=3);a=np.where(held,np.where(P.pago<=1,.6,.35),0)
    p=np.exp((1-a)*np.log(p)+a*np.log(P.psh.fillna(1).clip(lower=1e-4)))
    # Upcoming free agents: weigh in published projections, which know about injuries, roles and reported asks (market_check.json, kept by hand)
    f=here/"market_check.json";mc=json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    if mc.get("y")==nxt: p=p*np.array([float(np.clip(mc["f"][str(i)][1],.4,2.5)) if str(i) in mc["f"] and thru.get(int(i))==season else 1. for i in P.otc_id])
    gt=guaranteed(X,P,p,n)
    f=here/"price_misses.csv";sp=spread(pd.read_csv(f),P,p) if f.exists() else None
    out={};q=lambda v:None if v!=v else round(float(v),2)
    for i,r in enumerate(P.itertuples()):
        out[str(r.otc_id)]=[round(float(p[i]),5),int(np.clip(round(n[i]),1,5)),int(r.age) if r.age==r.age else None,q(r.pct_2),q(r.pct_1),q(r.mavg_1 if r.mavg_1==r.mavg_1 else r.mavg_2)]
        if sp is not None:
            k=np.round(od[i]*100).astype(int);k[k.argmax()]+=100-k.sum();s=np.round(sp[i]*100).astype(int);out[str(r.otc_id)]+=[[int(min(s[0],100)),int(min(s[1],100)),int(max(s[2],100)),int(max(s[3],100))],[int(v) for v in k],int(round(gt[i]*100))]
    assert len(out)>1500 and .1<max(v[0] for v in out.values())<.35, "estimates look wrong, keeping the old file"
    (here/"estimates.json").write_text(json.dumps({"y":nxt,"e":out},separators=(",",":"),ensure_ascii=False),encoding="utf-8")
    snapshot(nxt,P.otc_id,raw,p,n,gt)
    print("estimates:",len(out))


if __name__ == "__main__":
    main()
