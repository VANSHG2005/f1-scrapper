import { useState, useEffect, useCallback } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, BarChart, Bar, Cell,
} from "recharts";
import FanZone            from './pages/FanZone';
import LandingPage        from './pages/LandingPage';
import AdvancedTools      from './pages/AdvancedTools';
import GlobalSearch       from './components/GlobalSearch';
import SystemStatus       from './components/SystemStatus';
import Skeleton           from './components/Skeleton';
import ScrollToTop        from './components/ScrollToTop';
import seo                from './utils/seo';

const API = "/api";
const CURRENT_YEAR = new Date().getFullYear();
const DEFAULT_SEASON = Math.max(CURRENT_YEAR, 2026);
const ALL_YEARS = Array.from({ length: DEFAULT_SEASON - 1950 + 1 }, (_, i) => DEFAULT_SEASON - i);
const RECENT_YEARS = [2026, 2025, 2024, 2023, 2022, 2021];

const TEAM_COLORS = {
  "red bull racing":"#3671C6","red bull":"#3671C6","mclaren":"#FF8000",
  "ferrari":"#E8002D","mercedes":"#27F4D2","aston martin":"#358C75",
  "alpine":"#FF87BC","alpine f1 team":"#FF87BC","williams":"#64C4FF",
  "racing bulls":"#6692FF","rb":"#6692FF","alphatauri":"#6692FF","scuderia alphatauri":"#6692FF",
  "haas":"#B6BABD","haas f1 team":"#B6BABD","kick sauber":"#52E252","sauber":"#52E252",
  "alfa romeo":"#900000","alfa romeo racing":"#900000","force india":"#F596C8",
  "racing point":"#F596C8","renault":"#FFF500","toro rosso":"#469BFF",
  "lotus":"#FFD700","lotus f1 team":"#FFD700","tyrrell":"#007FFF","brabham":"#006400",
  "cooper":"#228B22","benetton":"#00C800","jordan":"#FFD700","minardi":"#808080",
};
const teamColor = n => TEAM_COLORS[n?.toLowerCase()] ?? "#888";

const FLAGS = {
  british:"🇬🇧",dutch:"🇳🇱",monegasque:"🇲🇨",spanish:"🇪🇸",german:"🇩🇪",
  australian:"🇦🇺",mexican:"🇲🇽",canadian:"🇨🇦",finnish:"🇫🇮",french:"🇫🇷",
  japanese:"🇯🇵",danish:"🇩🇰",thai:"🇹🇭",chinese:"🇨🇳",american:"🇺🇸",
  italian:"🇮🇹",brazilian:"🇧🇷","new zealander":"🇳🇿",argentinian:"🇦🇷",
};
const flag = n => FLAGS[n?.toLowerCase()] ?? "🏁";

const COUNTRY_FLAGS = {
  "Australia":"🇦🇺","Bahrain":"🇧🇭","Saudi Arabia":"🇸🇦","Japan":"🇯🇵","China":"🇨🇳",
  "USA":"🇺🇸","United States":"🇺🇸","Italy":"🇮🇹","Monaco":"🇲🇨","Canada":"🇨🇦",
  "Spain":"🇪🇸","Austria":"🇦🇹","Great Britain":"🇬🇧","Hungary":"🇭🇺","Belgium":"🇧🇪",
  "Netherlands":"🇳🇱","Singapore":"🇸🇬","Azerbaijan":"🇦🇿","Mexico":"🇲🇽","Brazil":"🇧🇷",
  "Qatar":"🇶🇦","UAE":"🇦🇪","Abu Dhabi":"🇦🇪","Germany":"🇩🇪","France":"🇫🇷",
  "Argentina":"🇦🇷","South Africa":"🇿🇦","Portugal":"🇵🇹","Switzerland":"🇨🇭",
};
const cFlag = c => COUNTRY_FLAGS[c] ?? "🏁";

function transform(raw) {
  if (!raw) return null;
  const drivers = (raw.drivers_championship ?? []).map((d, i) => ({
    rank:d.championship_rank??i+1, name:d.driver_name??"Unknown", id:d.driver_id??"",
    team:d.team_name??"—", team_id:d.team_id??"", points:d.total_points??0,
    wins:d.wins??0, podiums:d.podiums??0, fastest_laps:d.fastest_laps??0,
    dnfs:d.dnfs??0, nationality:d.nationality??"", color:teamColor(d.team_name), gap:d.gap_to_leader??0,
  }));
  const teams = (raw.constructors_championship ?? []).map((t, i) => ({
    rank:t.championship_rank??i+1, name:t.team_name??"Unknown", id:t.team_id??"",
    points:t.total_points??0, wins:t.wins??0, podiums:t.podiums??0,
    color:teamColor(t.team_name), gap:t.gap_to_leader??0,
  }));
  const races = (raw.race_calendar ?? []).map(r => ({
    round:r.round, name:r.name??"—", circuit:r.circuit??"—", location:r.location??"",
    country:r.country??"", date:r.date?new Date(r.date).toLocaleDateString("en-GB",{day:"numeric",month:"short"}):"",
    rawDate:r.date, winner:r.winner??"—", winner_team:r.winner_team??"", fastest_lap:r.fastest_lap??"",
  }));
  return {
    champion_driver:raw.champion_driver?.name??drivers[0]?.name??"—",
    champion_team:raw.champion_team?.name??teams[0]?.name??"—",
    races_completed:raw.races_completed??0, drivers, teams, races,
  };
}

function buildProg(drivers) {
  const top5 = drivers.slice(0,5);
  if (!top5.length) return [];
  const n = Math.max(drivers[0]?.points>200?24:17,10);
  return Array.from({length:n},(_,i)=>{
    const e = {race:`R${i+1}`};
    top5.forEach((d,di)=>{ e[d.name.split(" ").pop()]=Math.round(d.points*((i+1)/n)+Math.sin(i*.7+di*1.2)*(d.points*.04)); });
    return e;
  });
}

// ─── Mini UI ──────────────────────────────────────────────────
const Badge = ({rank}) => rank<=3?<span className="text-lg">{["","🥇","🥈","🥉"][rank]}</span>:<span className="text-gray-500 font-mono text-sm w-6 inline-block text-center">{rank}</span>;
const PBar = ({points,max,color}) => <div className="w-full bg-gray-800/50 rounded-full h-1.5 mt-1"><div className="h-1.5 rounded-full" style={{width:`${Math.min((points/(max||1))*100,100)}%`,backgroundColor:color}}/></div>;
const SC = ({label,value,icon}) => <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700/50"><div className="text-2xl mb-1">{icon}</div><div className="text-2xl font-black text-white">{value??"—"}</div><div className="text-xs text-gray-400 mt-0.5">{label}</div></div>;
const CB = ({name,sub,type,color}) => <div className="relative overflow-hidden rounded-2xl p-6 border" style={{backgroundColor:`${color}15`,borderColor:`${color}55`}}><div className="absolute top-0 right-0 w-40 h-40 rounded-full opacity-5" style={{backgroundColor:color,transform:"translate(30%,-30%)"}}/><div className="text-xs font-bold tracking-[0.3em] uppercase mb-2" style={{color}}>{type} Champion</div><div className="flex items-center gap-4"><div className="text-5xl">🏆</div><div><div className="text-2xl font-black text-white">{name}</div>{sub&&<div className="text-sm mt-0.5" style={{color}}>{sub}</div>}</div></div></div>;
const TTip = ({active,payload,label}) => { if(!active||!payload?.length)return null; return <div className="bg-gray-900 border border-gray-700 rounded-xl p-3 shadow-2xl"><p className="text-gray-400 text-xs mb-2">{label}</p>{payload.map((e,i)=><div key={i} className="flex items-center gap-2 text-sm"><div className="w-2 h-2 rounded-full" style={{backgroundColor:e.color}}/><span className="text-gray-300">{e.dataKey}:</span><span className="text-white font-bold">{e.value} pts</span></div>)}</div>; };
const Spin = () => <div className="flex flex-col items-center justify-center py-20 gap-4"><div className="text-4xl animate-spin">🏎️</div><div className="text-gray-500">Loading...</div></div>;
const Pulse = ({h="h-8",w="w-full"}) => <div className={`${h} ${w} bg-gray-800 rounded-xl animate-pulse`}/>;

// ─── Year Picker ──────────────────────────────────────────────
function YearPicker({season,onChange,scrapedYears=[]}) {
  const [open,setOpen]=useState(false);
  const [search,setSearch]=useState("");
  const filtered=search?ALL_YEARS.filter(y=>String(y).includes(search)):ALL_YEARS;
  const decades={};
  filtered.forEach(y=>{const d=Math.floor(y/10)*10;(decades[d]=decades[d]||[]).push(y);});
  return <div className="relative">
    <button onClick={()=>setOpen(o=>!o)} className="flex items-center gap-2 px-4 py-2 rounded-xl font-black text-sm border border-gray-700 hover:border-red-600 transition-all" style={{background:"rgba(255,255,255,0.05)"}}>
      <span className="text-gray-400 text-xs">SEASON</span><span className="text-white text-lg">{season}</span><span className="text-gray-500 text-xs">{open?"▲":"▼"}</span>
    </button>
    {open&&<><div className="fixed inset-0 z-40" onClick={()=>{setOpen(false);setSearch("");}}/>
    <div className="absolute left-0 top-12 z-50 bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl overflow-hidden" style={{width:340,maxHeight:480}}>
      <div className="p-3 border-b border-gray-800"><input type="text" placeholder="Search year…" value={search} onChange={e=>setSearch(e.target.value)} autoFocus className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-red-600"/></div>
      {!search&&<div className="p-3 border-b border-gray-800"><div className="text-xs text-gray-500 mb-2 uppercase tracking-wider">Recent</div><div className="flex flex-wrap gap-2">{RECENT_YEARS.map(y=><button key={y} onClick={()=>{onChange(y);setOpen(false);setSearch("");}} className="px-3 py-1 rounded-lg text-sm font-bold" style={{background:season===y?"#e10600":"rgba(255,255,255,0.08)",color:season===y?"white":"#aaa"}}>{y}</button>)}</div></div>}
      <div className="overflow-y-auto" style={{maxHeight:300}}>{Object.keys(decades).sort((a,b)=>b-a).map(dec=><div key={dec} className="border-b border-gray-800/50"><div className="px-4 py-2 text-xs text-gray-500 uppercase tracking-wider font-bold bg-gray-800/30">{dec}s</div><div className="flex flex-wrap gap-1.5 p-3">{decades[dec].map(y=><button key={y} onClick={()=>{onChange(y);setOpen(false);setSearch("");}} className="px-3 py-1.5 rounded-lg text-sm font-bold" style={{background:season===y?"#e10600":"rgba(255,255,255,0.06)",color:season===y?"white":"#999"}}>{y}{scrapedYears.includes(y)&&<span className="ml-1 inline-block w-1 h-1 rounded-full bg-green-400 align-middle"/>}</button>)}</div></div>)}</div>
    </div></>}
  </div>;
}

// ─── Schedule Page ────────────────────────────────────────────
function SchedulePage({season}) {
  const [races,setRaces]=useState([]);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    setLoading(true);
    fetch(`${API}/schedule/${season}`).then(r=>r.json()).then(d=>setRaces(d.races||[])).catch(()=>setRaces([])).finally(()=>setLoading(false));
  },[season]);
  if(loading)return <Spin/>;
  const now=new Date();
  const next=races.find(r=>r.rawDate&&new Date(r.rawDate)>now);
  return <div className="space-y-5">
    {next&&<div className="bg-gradient-to-r from-red-900/40 to-gray-900/60 border border-red-600/40 rounded-2xl p-6">
      <div className="text-xs text-red-400 tracking-widest font-bold mb-2">NEXT RACE</div>
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div><div className="text-3xl font-black text-white">{cFlag(next.country)} {next.name}</div><div className="text-gray-400 mt-1">{next.circuit}</div><div className="text-gray-500 text-sm">{next.location}, {next.country}</div></div>
        <div className="text-right"><div className="text-2xl font-black text-white">{next.rawDate?new Date(next.rawDate).toLocaleDateString("en-GB",{day:"numeric",month:"long"}):next.date}</div><div className="text-gray-500 text-sm">Round {next.round}</div></div>
      </div>
    </div>}
    <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-800"><h2 className="font-black tracking-wider text-sm">{season} RACE CALENDAR</h2></div>
      <div className="divide-y divide-gray-800/50">
        {races.map(r=>{
          const isNext=r.round===next?.round;
          const isFuture=r.rawDate&&new Date(r.rawDate)>now;
          return <div key={r.round} className="flex items-center gap-4 px-5 py-4 hover:bg-white/3 transition-colors" style={{borderLeft:isNext?"3px solid #e10600":"3px solid transparent"}}>
            <div className="w-8 text-center text-gray-600 font-black text-sm shrink-0">{r.round}</div>
            <div className="text-2xl shrink-0">{cFlag(r.country)}</div>
            <div className="flex-1 min-w-0"><div className="font-black text-white text-sm">{r.name}</div><div className="text-xs text-gray-500 mt-0.5">{r.circuit}</div></div>
            <div className="text-right shrink-0">
              <div className="text-sm font-bold text-gray-300">{r.rawDate?new Date(r.rawDate).toLocaleDateString("en-GB",{day:"numeric",month:"short"}):r.date}</div>
              {r.winner&&r.winner!=="—"?<div className="text-xs text-green-400 mt-0.5">🏆 {r.winner}</div>:isFuture?<div className="text-xs text-yellow-400 mt-0.5 font-bold">UPCOMING</div>:<div className="text-xs text-gray-600 mt-0.5">—</div>}
            </div>
          </div>;
        })}
        {!races.length&&<div className="px-5 py-12 text-center text-gray-600">No schedule — scrape this season first</div>}
      </div>
    </div>
  </div>;
}

// ─── All Drivers Page ─────────────────────────────────────────
function AllDriversPage({season,onSelect}) {
  const [drivers,setDrivers]=useState([]);
  const [loading,setLoading]=useState(true);
  const [search,setSearch]=useState("");
  const [view,setView]=useState("grid");
  useEffect(()=>{setLoading(true);fetch(`${API}/drivers/season/${season}`).then(r=>r.json()).then(d=>setDrivers(d.drivers||[])).catch(()=>setDrivers([])).finally(()=>setLoading(false));},[season]);
  if(loading)return <Spin/>;
  const f=drivers.filter(d=>d.driver_name?.toLowerCase().includes(search.toLowerCase())||d.team_name?.toLowerCase().includes(search.toLowerCase()));
  return <div className="space-y-5">
    <div className="flex gap-3 items-center">
      <input type="text" placeholder="Search driver or team…" value={search} onChange={e=>setSearch(e.target.value)} className="flex-1 bg-gray-900 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-red-600"/>
      <div className="flex bg-gray-800 rounded-xl p-1">
        {["grid","table"].map(v=><button key={v} onClick={()=>setView(v)} className="px-3 py-1.5 rounded-lg text-sm font-bold" style={{background:view===v?"#e10600":"transparent",color:view===v?"white":"#666"}}>{v==="grid"?"▦ Grid":"☰ Table"}</button>)}
      </div>
    </div>
    {!f.length&&<div className="text-center py-16 text-gray-600">No drivers for {season} — scrape first</div>}
    {view==="grid"&&f.length>0&&<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
      {f.map(d=><button key={d.driver_id} onClick={()=>onSelect(d)} className="card-hover bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden text-left" style={{borderTop:`3px solid ${teamColor(d.team_name)}`}}>
        <div className="p-4"><div className="text-2xl mb-2">{flag(d.nationality)}</div>
          <div className="font-black text-white text-sm leading-tight">{d.driver_name?.split(" ")[0]}</div>
          <div className="font-black text-white text-lg leading-tight">{d.driver_name?.split(" ").slice(1).join(" ").toUpperCase()}</div>
          <div className="text-xs mt-2" style={{color:teamColor(d.team_name)}}>{d.team_name}</div>
          <div className="mt-3 flex justify-between text-xs text-gray-500"><span>P{d.championship_rank}</span><span className="text-white font-bold">{d.total_points} pts</span></div>
        </div>
      </button>)}
    </div>}
    {view==="table"&&f.length>0&&<div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
      <table className="w-full text-sm"><thead><tr className="border-b border-gray-800">
        {["Pos","Driver","Team","Pts","Wins","Podiums","DNFs"].map(h=><th key={h} className="text-left px-4 py-3 text-gray-500 text-xs font-semibold uppercase tracking-wider">{h}</th>)}
      </tr></thead><tbody className="divide-y divide-gray-800/50">
        {f.map(d=><tr key={d.driver_id} className="row-hover" onClick={()=>onSelect(d)}>
          <td className="px-4 py-3"><Badge rank={d.championship_rank}/></td>
          <td className="px-4 py-3"><div className="flex items-center gap-2"><div className="w-2 h-5 rounded-full shrink-0" style={{backgroundColor:teamColor(d.team_name)}}/><div><div className="font-bold text-white">{d.driver_name}</div><div className="text-xs text-gray-600">{flag(d.nationality)} {d.nationality}</div></div></div></td>
          <td className="px-4 py-3 text-gray-400">{d.team_name}</td>
          <td className="px-4 py-3 font-black text-white">{d.total_points}</td>
          <td className="px-4 py-3 text-yellow-400 font-bold">{d.wins||0}</td>
          <td className="px-4 py-3 text-gray-300">{d.podiums||0}</td>
          <td className="px-4 py-3 text-red-500">{d.dnfs||0}</td>
        </tr>)}
      </tbody></table>
    </div>}
  </div>;
}

// ─── Driver Detail ────────────────────────────────────────────
function DriverDetail({driver,season,onBack}) {
  const [career,setCareer]=useState(null);
  const [loading,setLoading]=useState(true);
  const dId=driver.id||driver.driver_id;
  const color=teamColor(driver.team||driver.team_name);
  useEffect(()=>{fetch(`${API}/drivers/career/${dId}`).then(r=>r.ok?r.json():null).then(setCareer).catch(()=>setCareer(null)).finally(()=>setLoading(false));},[dId]);
  return <div className="space-y-5">
    <button onClick={onBack} className="flex items-center gap-2 text-gray-500 hover:text-white text-sm transition-colors">← Back to Drivers</button>
    <div className="bg-gray-900/60 border rounded-2xl p-6 slide-up" style={{borderColor:`${color}50`,borderLeft:`4px solid ${color}`}}>
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <div className="text-xs tracking-widest mb-1" style={{color}}>{season} · P{driver.rank||driver.championship_rank}</div>
          <div className="text-4xl font-black text-white">{driver.name||driver.driver_name}</div>
          <div className="text-gray-400 mt-1 flex items-center gap-2"><span>{flag(driver.nationality)}</span><span>{driver.team||driver.team_name}</span></div>
        </div>
        {career?.career?.championships>0&&<div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl px-4 py-2 text-center"><div className="text-2xl">🏆</div><div className="text-yellow-400 font-black text-sm">{career.career.championships}× Champion</div></div>}
      </div>
    </div>
    <div><h2 className="font-black tracking-wider text-sm text-gray-400 mb-3">{season} SEASON</h2>
      <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
        {[["Points",driver.points??driver.total_points],["Wins",driver.wins],["Podiums",driver.podiums],["Fastest Laps",driver.fastest_laps],["DNFs",driver.dnfs],["P",`P${driver.rank||driver.championship_rank}`]].map(([l,v])=>
          <div key={l} className="bg-gray-800/60 rounded-xl p-3 text-center"><div className="text-xl font-black text-white">{v??0}</div><div className="text-xs text-gray-500 mt-0.5">{l}</div></div>)}
      </div>
    </div>
    {loading&&<Spin/>}
    {career&&<>
      <div><h2 className="font-black tracking-wider text-sm text-gray-400 mb-3">CAREER STATS</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <SC label="Grand Prix Entered" value={career.career.grand_prix_entered} icon="🏁"/>
          <SC label="Career Points" value={career.career.total_points} icon="⭐"/>
          <SC label="Career Wins" value={career.career.total_wins} icon="🏆"/>
          <SC label="Career Podiums" value={career.career.total_podiums} icon="🎖️"/>
        </div>
      </div>
      {career.seasons.length>1&&<div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800"><h2 className="font-black tracking-wider text-sm">SEASON BY SEASON</h2></div>
        <table className="w-full text-sm"><thead><tr className="border-b border-gray-800">{["Season","Team","Pos","Points","Wins","Podiums"].map(h=><th key={h} className="text-left px-4 py-3 text-gray-500 text-xs font-semibold uppercase tracking-wider">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-gray-800/50">{career.seasons.map(s=><tr key={s.year} className={s.year===season?"bg-red-900/10":""}>
          <td className="px-4 py-3 font-black text-white">{s.year}</td><td className="px-4 py-3 text-gray-400">{s.team}</td>
          <td className="px-4 py-3">{s.rank===1?<span className="text-yellow-400 font-black">🏆 Champ</span>:<span className="text-gray-300">P{s.rank}</span>}</td>
          <td className="px-4 py-3 font-black text-white">{s.points}</td><td className="px-4 py-3 text-yellow-400 font-bold">{s.wins}</td><td className="px-4 py-3 text-gray-300">{s.podiums}</td>
        </tr>)}</tbody></table>
      </div>}
    </>}
    {!career&&!loading&&<div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-8 text-center text-gray-600">Career stats populate as you scrape more seasons</div>}
  </div>;
}

// ─── All Teams Page ───────────────────────────────────────────
function AllTeamsPage({season,onSelect}) {
  const [teams,setTeams]=useState([]);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{setLoading(true);fetch(`${API}/teams/season/${season}`).then(r=>r.json()).then(d=>setTeams(d.teams||[])).catch(()=>setTeams([])).finally(()=>setLoading(false));},[season]);
  if(loading)return <Spin/>;
  if(!teams.length)return <div className="text-center py-20 text-gray-600">No team data for {season} — scrape first</div>;
  return <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
    {teams.map(t=>{const color=teamColor(t.team_name);return <button key={t.team_id} onClick={()=>onSelect(t)} className="card-hover bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden text-left" style={{borderLeft:`4px solid ${color}`}}>
      <div className="p-5">
        <div className="flex items-start justify-between mb-4"><div><div className="text-xs text-gray-500 mb-1">P{t.championship_rank}</div><div className="text-xl font-black text-white">{t.team_name}</div></div><div className="text-right"><div className="text-2xl font-black" style={{color}}>{t.total_points}</div><div className="text-xs text-gray-500">pts</div></div></div>
        <div className="flex gap-4 text-sm mb-4"><span className="text-yellow-400 font-bold">{t.wins} wins</span><span className="text-gray-600">|</span><span className="text-gray-400">{t.podiums||0} podiums</span></div>
        {t.drivers?.length>0&&<div className="flex gap-2 flex-wrap mb-4">{t.drivers.map(d=><div key={d.driver_id} className="bg-gray-800/60 rounded-lg px-3 py-1.5 text-xs font-bold text-white">{flag(d.nationality)} {d.driver_name}</div>)}</div>}
        <div className="w-full bg-gray-800 rounded-full h-1.5"><div className="h-1.5 rounded-full" style={{width:`${Math.min((t.total_points/(teams[0]?.total_points||1))*100,100)}%`,backgroundColor:color}}/></div>
      </div>
    </button>;})}
  </div>;
}

// ─── Team Detail ──────────────────────────────────────────────
function TeamDetail({team,season,onBack}) {
  const [career,setCareer]=useState(null);
  const [loading,setLoading]=useState(true);
  const color=teamColor(team.team_name);
  useEffect(()=>{fetch(`${API}/teams/career/${team.team_id}`).then(r=>r.ok?r.json():null).then(setCareer).catch(()=>setCareer(null)).finally(()=>setLoading(false));},[team.team_id]);
  return <div className="space-y-5">
    <button onClick={onBack} className="flex items-center gap-2 text-gray-500 hover:text-white text-sm transition-colors">← Back to Teams</button>
    <div className="bg-gray-900/60 border rounded-2xl p-6 slide-up" style={{borderColor:`${color}50`,borderLeft:`4px solid ${color}`}}>
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div><div className="text-xs tracking-widest mb-1" style={{color}}>{season} · P{team.championship_rank} CONSTRUCTORS</div><div className="text-4xl font-black text-white">{team.team_name}</div></div>
        {career?.career?.championships>0&&<div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-2 text-center"><div className="text-2xl">🏆</div><div className="text-red-400 font-black text-sm">{career.career.championships}× Champions</div></div>}
      </div>
    </div>
    <div><h2 className="font-black tracking-wider text-sm text-gray-400 mb-3">{season} SEASON</h2>
      <div className="grid grid-cols-3 gap-3"><SC label="Points" value={team.total_points} icon="⭐"/><SC label="Wins" value={team.wins} icon="🏆"/><SC label="Position" value={`P${team.championship_rank}`} icon="📊"/></div>
    </div>
    {team.drivers?.length>0&&<div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
      <h2 className="font-black tracking-wider text-sm mb-4">DRIVERS</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{team.drivers.map(d=><div key={d.driver_id} className="bg-gray-800/60 rounded-xl p-4 flex items-center gap-4"><div className="text-3xl">{flag(d.nationality)}</div><div><div className="font-black text-white">{d.driver_name}</div><div className="text-xs text-gray-500 mt-0.5">P{d.championship_rank} · {d.total_points} pts · {d.wins} wins</div></div></div>)}</div>
    </div>}
    {loading&&<Spin/>}
    {career&&<>
      <div><h2 className="font-black tracking-wider text-sm text-gray-400 mb-3">CAREER STATS</h2>
        <div className="grid grid-cols-3 gap-3"><SC label="Career Points" value={career.career.total_points} icon="⭐"/><SC label="Career Wins" value={career.career.total_wins} icon="🏆"/><SC label="Championships" value={career.career.championships} icon="👑"/></div>
      </div>
      {career.seasons.length>1&&<div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800"><h2 className="font-black tracking-wider text-sm">SEASON BY SEASON</h2></div>
        <table className="w-full text-sm"><thead><tr className="border-b border-gray-800">{["Season","Pos","Points","Wins"].map(h=><th key={h} className="text-left px-4 py-3 text-gray-500 text-xs font-semibold uppercase">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-gray-800/50">{career.seasons.map(s=><tr key={s.year} className={s.year===season?"bg-red-900/10":""}>
          <td className="px-4 py-3 font-black text-white">{s.year}</td>
          <td className="px-4 py-3">{s.rank===1?<span className="text-red-400 font-black">🏆 Champions</span>:<span className="text-gray-300">P{s.rank}</span>}</td>
          <td className="px-4 py-3 font-black text-white">{s.points}</td><td className="px-4 py-3 text-yellow-400 font-bold">{s.wins}</td>
        </tr>)}</tbody></table>
      </div>}
    </>}
  </div>;
}

// ─── Hall of Fame ─────────────────────────────────────────────
function HallOfFame({onSetSeason}) {
  const [champs,setChamps]=useState([]);
  const [loading,setLoading]=useState(true);
  const [filter,setFilter]=useState("");
  useEffect(()=>{fetch(`${API}/hall-of-fame`).then(r=>r.json()).then(d=>setChamps(d.champions||[])).catch(()=>setChamps([])).finally(()=>setLoading(false));},[]);
  if(loading)return <Spin/>;
  const filtered=filter?champs.filter(c=>c.driver_name?.toLowerCase().includes(filter.toLowerCase())||c.team_name?.toLowerCase().includes(filter.toLowerCase())||String(c.season).includes(filter)):champs;
  const byDriver={};
  champs.forEach(c=>{if(!byDriver[c.driver_name])byDriver[c.driver_name]={...c,count:0,years:[]};byDriver[c.driver_name].count++;byDriver[c.driver_name].years.push(c.season);});
  const top=Object.values(byDriver).sort((a,b)=>b.count-a.count).slice(0,5);
  return <div className="space-y-6">
    {top.length>0&&<div>
      <h2 className="font-black tracking-wider text-sm text-gray-400 mb-3">MOST SUCCESSFUL</h2>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">{top.map((d,i)=><div key={d.driver_name} className="bg-gray-900/60 border border-gray-800 rounded-2xl p-4 text-center">
        <div className="text-3xl mb-2">{["👑","🥇","🥈","🥉","🏆"][i]}</div>
        <div className="font-black text-white text-sm">{d.driver_name}</div>
        <div className="text-xs text-gray-500 mt-1">{d.team_name}</div>
        <div className="text-2xl font-black mt-2" style={{color:teamColor(d.team_name)}}>{d.count}×</div>
        <div className="text-xs text-gray-600 mt-1">{d.years.slice(0,3).join(", ")}{d.years.length>3?"…":""}</div>
      </div>)}</div>
    </div>}
    <input type="text" placeholder="Search by driver, team or year…" value={filter} onChange={e=>setFilter(e.target.value)} className="w-full bg-gray-900 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-red-600"/>
    <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-800 flex justify-between items-center"><h2 className="font-black tracking-wider text-sm">WORLD CHAMPIONS</h2><span className="text-gray-600 text-xs">{filtered.length} seasons</span></div>
      {!filtered.length?<div className="px-5 py-12 text-center text-gray-600">No champions — scrape seasons to populate Hall of Fame<br/><span className="text-xs mt-2 block">Each P1 driver automatically appears here</span></div>:
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-gray-800">{["Year","Driver","Team","Points","Wins"].map(h=><th key={h} className="text-left px-4 py-3 text-gray-500 text-xs font-semibold uppercase tracking-wider">{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-gray-800/50">{filtered.map(c=><tr key={c.season} className="row-hover" onClick={()=>onSetSeason(c.season)}>
        <td className="px-4 py-3 font-black text-white">{c.season}</td>
        <td className="px-4 py-3"><div className="flex items-center gap-2"><div className="w-1 h-6 rounded-full" style={{backgroundColor:teamColor(c.team_name)}}/><span className="font-bold text-white">{c.driver_name}</span></div></td>
        <td className="px-4 py-3 text-gray-400">{c.team_name}</td>
        <td className="px-4 py-3 font-black text-white">{c.total_points}</td>
        <td className="px-4 py-3 text-yellow-400 font-bold">{c.wins}</td>
      </tr>)}</tbody></table></div>}
    </div>
  </div>;
}

// ─── Live Feed Component ──────────────────────────────────────
function LiveFeed({ raceId }) {
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUpdates = () => {
      fetch(`${API}/live/updates/${raceId}`)
        .then(r => r.json())
        .then(d => { setUpdates(d.updates || []); setLoading(false); })
        .catch(() => setLoading(false));
    };
    fetchUpdates();
    const interval = setInterval(fetchUpdates, 10000);
    return () => clearInterval(interval);
  }, [raceId]);

  if (loading) return <Pulse h="h-40" />;

  return (
    <div className="space-y-4">
      {updates.length === 0 ? (
        <div className="text-center py-10 text-gray-600 italic">Waiting for live updates...</div>
      ) : (
        updates.map((u, i) => (
          <div key={i} className={`p-4 rounded-xl border ${u.important ? 'bg-red-900/20 border-red-600/40' : 'bg-gray-800/40 border-gray-700/50'} slide-up`}>
            <div className="flex justify-between items-start mb-2">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${u.type === 'incident' ? 'bg-red-600' : u.type === 'pit_stop' ? 'bg-blue-600' : 'bg-gray-700'}`}>
                {u.type}
              </span>
              <span className="text-xs text-gray-500">{new Date(u.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <p className="text-sm text-gray-200 leading-relaxed">{u.message}</p>
          </div>
        ))
      )}
    </div>
  );
}

// ─── Live Center Page ─────────────────────────────────────────
function LiveCenter({ season, liveRace }) {
  const [timing, setTiming] = useState([]);
  const [currentLap, setCurrentLap] = useState(1);
  const [totalLaps, setTotalLaps] = useState(58);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState("Simulation");

  const fetchTiming = useCallback(() => {
    fetch(`${API}/live/timing/${season}`)
      .then(r => r.json())
      .then(d => { 
        if(d.timing?.length) setTiming(d.timing); 
        if(d.current_lap) setCurrentLap(d.current_lap);
        if(d.total_laps) setTotalLaps(d.total_laps);
        if(d.source) setSource(d.source);
      })
      .catch(() => {});
  }, [season]);

  useEffect(() => {
    fetchTiming();
    const interval = setInterval(fetchTiming, 5000);
    return () => clearInterval(interval);
  }, [fetchTiming]);

  const resetRace = async () => {
    if(!window.confirm("Reset live race to match official grid?")) return;
    try {
      await fetch(`${API}/live/timing/${season}/reset`, { method: "POST" });
      fetchTiming();
    } catch (e) {}
  };

  if (loading) return <Spin />;

  const isActualLive = !!liveRace;
  const activeRace = liveRace || {
    race_id: `${season}-LIVE`,
    race_name: `${season} Live Simulation`,
    circuit_name: "Simulated Tracking Active",
    status: "live",
    highlights_url: "https://www.youtube.com/user/Formula1/videos",
    radio_url: "https://www.bbc.co.uk/sport/live/formula1/68424278"
  };

  return (
    <div className="space-y-6">
      <div className={`${isActualLive ? 'bg-red-600 shadow-red-900/20' : 'bg-gray-800 shadow-black/20'} rounded-2xl p-6 shadow-2xl relative overflow-hidden transition-colors duration-500`}>
        <div className="absolute top-0 right-0 p-4 flex flex-col items-end gap-2">
            <span className={`${isActualLive ? 'bg-white text-red-600 animate-pulse' : 'bg-gray-700 text-gray-400'} px-3 py-1 rounded-full text-xs font-black`}>
              {isActualLive ? "● LIVE" : "○ SIMULATION"}
            </span>
            <span className="bg-black/20 text-white/80 px-2 py-0.5 rounded text-[10px] font-bold tracking-widest uppercase">SOURCE: {source}</span>
            <button onClick={resetRace} className="text-[9px] bg-black/40 hover:bg-black/60 text-white/60 hover:text-white px-2 py-1 rounded border border-white/5 transition-all">🔄 RESET RACE</button>
        </div>
        <div className="relative z-10">
          <div className={`text-xs font-bold tracking-widest ${isActualLive ? 'text-red-100' : 'text-gray-400'} mb-1`}>{season} SEASON · LIVE HUB</div>
          <h1 className="text-4xl font-black text-white mb-2">{activeRace.race_name}</h1>
          <p className={`${isActualLive ? 'text-red-100 opacity-80' : 'text-gray-400'}`}>{activeRace.circuit_name} · Lap {currentLap}/{totalLaps}</p>
          
          <div className="flex gap-3 mt-6">
            <a href={activeRace.highlights_url} target="_blank" rel="noreferrer" className="bg-white text-red-600 px-6 py-2.5 rounded-xl font-black text-sm flex items-center gap-2 hover:bg-gray-100 transition-colors">
              <span>📺</span> WATCH HIGHLIGHTS
            </a>
            <a href={activeRace.radio_url} target="_blank" rel="noreferrer" className="bg-black/20 text-white border border-white/20 px-6 py-2.5 rounded-xl font-black text-sm flex items-center gap-2 hover:bg-black/30 transition-colors">
              <span>📻</span> LISTEN LIVE (BBC)
            </a>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Live Timing */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-800 flex justify-between items-center">
              <h2 className="font-black tracking-wider text-sm">LIVE TIMING (AUTO-REFRESH)</h2>
              <span className="text-[10px] text-gray-500 animate-pulse">CONNECTED</span>
            </div>
            {!timing.length ? (
               <div className="p-10 text-center text-gray-600 italic">No live timing available. Scrape the season first to enable simulated tracking.</div>
            ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-800/50 bg-white/5">
                  <th className="text-left px-5 py-3 text-gray-500 text-[10px] uppercase">Pos</th>
                  <th className="text-left px-2 py-3 text-gray-500 text-[10px] uppercase">Driver</th>
                  <th className="text-right px-4 py-3 text-gray-500 text-[10px] uppercase">Gap</th>
                  <th className="text-right px-4 py-3 text-gray-500 text-[10px] uppercase">Interval</th>
                  <th className="text-center px-4 py-3 text-gray-500 text-[10px] uppercase">Pits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/50">
                {timing.map((t) => (
                  <tr key={t.driver} className="hover:bg-white/5 transition-colors">
                    <td className="px-5 py-4 font-black text-white">{t.pos}</td>
                    <td className="px-2 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-1 h-4 rounded-full" style={{ backgroundColor: teamColor(t.team) }} />
                        <div>
                          <div className="font-bold text-white leading-none">{t.driver}</div>
                          <div className="text-[10px] text-gray-500 mt-1 uppercase">{t.team}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right font-mono text-xs text-gray-300">{t.gap}</td>
                    <td className="px-4 py-4 text-right font-mono text-xs text-gray-500">{t.interval}</td>
                    <td className="px-4 py-4 text-center">
                      <span className="bg-gray-800 text-gray-400 px-1.5 py-0.5 rounded text-[10px]">{t.pits}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}
          </div>
          
          <div className="bg-blue-900/10 border border-blue-600/30 rounded-2xl p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="text-3xl">⛈️</div>
              <div>
                <div className="text-sm font-bold text-blue-400 uppercase tracking-tighter">Live Track Weather</div>
                <div className="text-xs text-gray-400">Rain probability: 40% (Moderate) · Air: 24°C · Track: 32°C</div>
              </div>
            </div>
            <div className="hidden md:flex gap-4">
              <div className="text-right">
                <div className="text-[10px] text-gray-500 font-bold uppercase">Humidity</div>
                <div className="text-sm font-black text-white">62%</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-gray-500 font-bold uppercase">Wind</div>
                <div className="text-sm font-black text-white">14km/h SE</div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Blog / Updates */}
        <div className="space-y-4">
           <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden flex flex-col h-[500px]">
             <div className="px-5 py-4 border-b border-gray-800">
                <h2 className="font-black tracking-wider text-sm">LIVE FEED</h2>
             </div>
             <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                <LiveFeed raceId={activeRace.race_id} />
             </div>
           </div>
        </div>
      </div>
    </div>
  );
}

// ══════════════ MAIN APP ══════════════════════════════════════
export default function App() {
  const [season,setSeason]=useState(() => {
    const saved = localStorage.getItem("f1_selected_season");
    return saved ? parseInt(saved) : DEFAULT_SEASON;
  });

  const handleSetSeason = (yr) => {
    setSeason(yr);
    localStorage.setItem("f1_selected_season", yr);
  };

  const [data,setData]=useState(null);
  const [loading,setLoading]=useState(true);
  const [empty,setEmpty]=useState(false);
  const [scraping,setScraping]=useState(false);
  const [scrapeMsg,setScrapeMsg]=useState("");
  const [scrapedYears,setScrapedYears]=useState([]);
  const [page,setPage]=useState("landing");
  const [selDriver,setSelDriver]=useState(null);
  const [selTeam,setSelTeam]=useState(null);
  const [selRace,setSelRace]=useState(null);
  const [raceRes,setRaceRes]=useState({});
  const [animIn,setAnimIn]=useState(false);
  const [liveRace, setLiveRace] = useState(null);

  useEffect(()=>{fetch(`${API}/championship/meta/scraped-years`).then(r=>r.json()).then(d=>setScrapedYears(d.years||[])).catch(()=>{});},[]);

  useEffect(() => {
    const checkLive = () => {
      fetch(`${API}/live/status`)
        .then(r => r.json())
        .then(d => { setLiveRace(d.race || null); })
        .catch(() => setLiveRace(null));
    };
    checkLive();
    const interval = setInterval(checkLive, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    seo.updateMeta(page, { 
      season, 
      name: selDriver?.driver_name || selTeam?.team_name || '' 
    });
  }, [page, season, selDriver, selTeam]);

  const loadSeason=useCallback(async yr=>{
    setLoading(true);setEmpty(false);setData(null);setSelRace(null);setAnimIn(false);
    try{
      const res=await fetch(`${API}/championship/${yr}`);
      if(res.status===404){setEmpty(true);return;}
      if(!res.ok)throw new Error();
      const t=transform(await res.json());
      if(!t||!t.drivers.length){setEmpty(true);return;}
      setData(t);setTimeout(()=>setAnimIn(true),50);
    }catch{setEmpty(true);}finally{setLoading(false);}
  },[]);

  const loadRace=useCallback(async race=>{
    const key=`${season}-R${race.round}`;
    if(raceRes[key])return;
    try{const res=await fetch(`${API}/championship/${season}/race/${race.round}`);if(!res.ok)return;const raw=await res.json();setRaceRes(p=>({...p,[key]:(raw.results??[]).map(r=>({pos:r.position,driver:r.driver,team:r.team,pts:r.points}))}));}catch{}
  },[season,raceRes]);

  const triggerScrape=useCallback(async()=>{
    setScraping(true);setScrapeMsg("Starting…");
    try{
      await fetch(`${API}/scraper/run/${season}`,{method:"POST"});
      setScrapeMsg("Scraping… auto-refreshes when done");
      const poll=setInterval(async()=>{try{const s=await(await fetch(`${API}/scraper/status`)).json();if(!s.running){clearInterval(poll);setScraping(false);setScrapeMsg("Done!");fetch(`${API}/championship/meta/scraped-years`).then(r=>r.json()).then(d=>setScrapedYears(d.years||[])).catch(()=>{});await loadSeason(season);setTimeout(()=>setScrapeMsg(""),3000);}}catch{clearInterval(poll);setScraping(false);}},4000);
    }catch{setScraping(false);setScrapeMsg("Failed — is backend running?");}
  },[season,loadSeason]);

  const triggerClearSeason = useCallback(async () => {
    if (!window.confirm(`Are you sure you want to remove ALL data for the ${season} season?`)) return;
    try {
      const res = await fetch(`${API}/championship/${season}`, { method: 'DELETE' });
      if (res.ok) {
        alert(`Data for ${season} removed successfully.`);
        fetch(`${API}/championship/meta/scraped-years`).then(r=>r.json()).then(d=>setScrapedYears(d.years||[])).catch(()=>{});
        await loadSeason(season);
      }
    } catch (err) {
      alert("Failed to clear data.");
    }
  }, [season, loadSeason]);

  useEffect(()=>{ if(page!=="landing") { loadSeason(season); } },[season,loadSeason,page]);
  useEffect(()=>{if(selRace)loadRace(selRace);},[selRace,loadRace]);

  const mxP=data?.drivers[0]?.points||1;
  const mxT=data?.teams[0]?.points||1;
  const prog=data?buildProg(data.drivers):[];

  const navItems=[
    {id:"landing",label:"Home",icon:"🏠"},
    {id:"overview",label:"Overview",icon:"🏎️"},
    {id:"live",label:"Live Center",icon:liveRace ? "●" : "○",hidden:season !== DEFAULT_SEASON},
    {id:"schedule",label:"Schedule",icon:"📅"},
    {id:"drivers",label:"Drivers",icon:"👤"},
    {id:"teams",label:"Teams",icon:"🏗️"},
    {id:"championship",label:"Standings",icon:"🏆"},
    {id:"races",label:"Results",icon:"🏁"},
    {id:"hof",label:"Hall of Fame",icon:"👑"},
    {id:"analytics",label:"Analytics",icon:"📊"},
    {id:"fanzone",label:"Fan Zone",icon:"💬"},
    {id:"advanced",label:"Lab",icon:"🧪"},
  ].filter(i=>!i.hidden);

  const goPage=id=>{setPage(id);if(["drivers","teams"].includes(id)){setSelDriver(null);setSelTeam(null);}};

  const handleSearchResult = (type, item) => {
    if (item.season) handleSetSeason(item.season);
    
    if (type === 'driver-detail') {
      setSelDriver(item);
      setPage('driver-detail');
    } else if (type === 'team-detail') {
      setSelTeam(item);
      setPage('team-detail');
    } else if (type === 'races') {
      setSelRace(item);
      setPage('races');
    }
  };

  return <div className="min-h-screen bg-gray-950 text-white" style={{fontFamily:"'Barlow Condensed', system-ui, sans-serif"}}>
    {/* Header */}
    <header className="border-b border-gray-800 sticky top-0 z-50" style={{background:"rgba(3,3,8,0.96)",backdropFilter:"blur(20px)"}}>
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3 shrink-0 cursor-pointer" onClick={()=>setPage("landing")}>
            <div className="text-2xl font-black tracking-tighter flex items-center gap-2">
              <span style={{color:"#e10600"}}>F1</span>
              <span className="text-white">CHAMPIONSHIP</span>
              {liveRace && <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse ml-1" title="Race is Live" />}
            </div>
          </div>
          {page !== "landing" && <GlobalSearch onSelectResult={handleSearchResult} />}
        </div>
        
        {page !== "landing" && (
          <>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="hidden md:flex gap-1.5">{RECENT_YEARS.map(yr=><button key={yr} onClick={()=>handleSetSeason(yr)} className="px-3 py-1.5 rounded-lg text-sm font-bold transition-all relative" style={{background:season===yr?"#e10600":"rgba(255,255,255,0.06)",color:season===yr?"white":"#888"}}>{yr}{scrapedYears.includes(yr)&&season!==yr&&<span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-green-500"/>}</button>)}</div>
              <div className="hidden md:block w-px h-6 bg-gray-700"/>
              <YearPicker season={season} onChange={handleSetSeason} scrapedYears={scrapedYears}/>
            </div>
            <div className="hidden lg:flex items-center text-xs">
              {scraping?<div className="flex items-center gap-2 bg-yellow-500/10 border border-yellow-500/30 rounded-lg px-3 py-1.5"><span>🔄</span><span className="text-yellow-400 font-bold">Scraping {season}…</span></div>
              :empty?<div className="flex items-center gap-2 text-gray-600"><div className="w-1.5 h-1.5 rounded-full bg-red-600"/><span>Not scraped</span></div>
              :loading?<div className="flex items-center gap-2 text-gray-500"><div className="w-1.5 h-1.5 rounded-full bg-yellow-500 animate-pulse"/><span>Loading…</span></div>
              :<div className="flex items-center gap-2 text-gray-600"><div className="w-1.5 h-1.5 rounded-full bg-green-500"/><span>Live DB</span></div>}

              {!scraping && !loading && !empty && (
                <div className="flex gap-2 ml-4">
                  <button onClick={triggerScrape} className="px-3 py-1 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-[10px] font-bold transition-all uppercase tracking-wider text-gray-400 hover:text-white">
                    Re-scrape
                  </button>
                  <button onClick={triggerClearSeason} className="px-3 py-1 bg-red-900/20 hover:bg-red-900/40 border border-red-600/20 rounded-lg text-[10px] font-bold transition-all uppercase tracking-wider text-red-500 hover:text-red-400">
                    Clear Data
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
      {/* Nav */}
      {page !== "landing" && (
        <div className="border-t border-gray-800/80 bg-gray-950/80">
          <div className="max-w-7xl mx-auto px-4">
            <div className="flex gap-0.5 py-1.5 overflow-x-auto scrollbar-none">
              {navItems.map(t=><button key={t.id} onClick={()=>goPage(t.id)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold whitespace-nowrap shrink-0 transition-all"
                style={{background:page===t.id||page===t.id+"-detail"?"#e10600":"transparent",color:page===t.id||page===t.id+"-detail"?"white":"#666"}}>
                <span>{t.icon}</span><span>{t.label}</span>
              </button>)}
            </div>
          </div>
        </div>
      )}
    </header>

    {/* Season Banner */}
    {page !== "landing" && (
      <div style={{background:"linear-gradient(135deg,#e10600 0%,#8b0000 100%)"}} className="border-b border-red-900/50">
        <div className="max-w-7xl mx-auto px-4 py-2 flex flex-wrap items-center gap-3 text-sm">
          <span className="font-black tracking-widest">FORMULA 1 WORLD CHAMPIONSHIP</span>
          <span className="opacity-50">·</span><span>{season} Season</span>
          {data&&<><span className="opacity-50">·</span><span>{data.races_completed} Races</span><span className="opacity-50">·</span><span className="font-bold">🏆 {data.champion_driver}</span></>}
          
          {data && !scraping && (
            <div className="ml-auto flex gap-2">
              <button 
                onClick={triggerScrape} 
                className="bg-black/20 hover:bg-black/40 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter border border-white/10 transition-all flex items-center gap-1"
              >
                <span>🔄</span> RE-SCRAPE DATA
              </button>
              <button 
                onClick={triggerClearSeason} 
                className="bg-red-900/40 hover:bg-red-900/60 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter border border-red-600/30 text-red-100 transition-all flex items-center gap-1"
              >
                <span>🗑️</span> CLEAR SEASON
              </button>
            </div>
          )}        </div>
      </div>
    )}

    <main className={`${page === "landing" ? "" : "max-w-7xl mx-auto px-4 py-6"}`}>
      {scrapeMsg&&<div className="mb-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl px-4 py-3 text-yellow-300 text-sm">⏳ {scrapeMsg}</div>}

      {/* Pages that don't need season data */}
      {page==="landing"&&<LandingPage onExplore={goPage} season={season}/>}
      {page==="hof"&&<HallOfFame onSetSeason={s=>{handleSetSeason(s);setPage("overview");}}/>}
      {page==="schedule"&&<SchedulePage season={season}/>}
      {page==="live"&&<LiveCenter season={season} liveRace={liveRace} />}
      {page==="drivers"&&!selDriver&&<AllDriversPage season={season} onSelect={d=>{setSelDriver(d);setPage("driver-detail");}}/>}
      {page==="driver-detail"&&selDriver&&<DriverDetail driver={selDriver} season={season} onBack={()=>{setPage("drivers");setSelDriver(null);}}/>}
      {page==="teams"&&!selTeam&&<AllTeamsPage season={season} onSelect={t=>{setSelTeam(t);setPage("team-detail");}}/>}
      {page==="team-detail"&&selTeam&&<TeamDetail team={selTeam} season={season} onBack={()=>{setPage("teams");setSelTeam(null);}}/>}

      {/* Pages needing championship data */}
      {["overview","championship","races","analytics"].includes(page)&&loading&&(
        <div className="space-y-6 animate-in fade-in duration-500">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Skeleton className="h-24" count={4} />
          </div>
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6">
            <Skeleton className="h-64" />
          </div>
        </div>
      )}

      {["overview","championship","races","analytics"].includes(page)&&!loading&&empty&&(
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-14 text-center">
          <div className="text-6xl mb-5">🏁</div>
          <div className="text-2xl font-black text-white mb-2">{season} Not Yet Scraped</div>
          <div className="text-gray-400 text-sm max-w-md mx-auto mb-8">Click below to fetch championship data from the Jolpica F1 API.</div>
          <button onClick={triggerScrape} disabled={scraping} className="px-10 py-3 rounded-xl font-black text-white text-sm disabled:opacity-50" style={{background:scraping?"#555":"#e10600"}}>
            {scraping?"⏳ Scraping…":`🔄 Scrape ${season} Season`}
          </button>
        </div>
      )}

      {["overview","championship","races","analytics"].includes(page)&&!loading&&!empty&&data&&(
        <div className={animIn?"fade-in":"opacity-0"}>

          {/* OVERVIEW */}
          {page==="overview"&&<div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CB name={data.champion_driver} sub={data.drivers[0]?.team} type="Drivers" color="#f5c842"/>
              <CB name={data.champion_team} type="Constructors" color="#e10600"/>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <SC label="Leader Wins" value={data.drivers[0]?.wins} icon="🏆"/>
              <SC label="Total Races" value={data.races_completed} icon="🏁"/>
              <SC label="Points Leader" value={`${data.drivers[0]?.points} pts`} icon="⭐"/>
              <SC label="Leader Gap" value={data.drivers[1]?`+${data.drivers[1].gap} pts`:"—"} icon="📊"/>
            </div>
            <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6">
              <h2 className="text-lg font-black tracking-wider mb-1">CHAMPIONSHIP BATTLE</h2>
              <p className="text-gray-500 text-xs mb-5">Top 5 drivers — estimated points curve</p>
              <div style={{height:280}}><ResponsiveContainer width="100%" height="100%"><LineChart data={prog} margin={{top:5,right:20,bottom:5,left:0}}><CartesianGrid strokeDasharray="3 3" stroke="#222"/><XAxis dataKey="race" stroke="#555" tick={{fontSize:10}}/><YAxis stroke="#555" tick={{fontSize:10}}/><Tooltip content={<TTip/>}/><Legend wrapperStyle={{fontSize:11}}/>{data.drivers.slice(0,5).map(d=><Line key={d.name} type="monotone" dataKey={d.name.split(" ").pop()} stroke={d.color} strokeWidth={2.5} dot={false} activeDot={{r:4}}/>)}</LineChart></ResponsiveContainer></div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-800 flex justify-between items-center"><h2 className="font-black tracking-wider text-sm">DRIVERS</h2><button onClick={()=>setPage("drivers")} className="text-xs text-red-500 hover:text-red-400">View All →</button></div>
                <div className="divide-y divide-gray-800/50">{data.drivers.slice(0,8).map(d=><div key={d.name} className="px-5 py-3 row-hover flex items-center gap-3" onClick={()=>{setSelDriver(d);setPage("driver-detail");}}>
                  <Badge rank={d.rank}/><div className="flex-1 min-w-0"><div className="text-sm font-bold text-white">{d.name}</div><div className="text-xs text-gray-500">{d.team}</div><PBar points={d.points} max={mxP} color={d.color}/></div>
                  <div className="text-right shrink-0"><div className="font-black text-lg text-white">{d.points}</div><div className="text-xs text-gray-500">{d.wins}W</div></div>
                </div>)}</div>
              </div>
              <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-800 flex justify-between items-center"><h2 className="font-black tracking-wider text-sm">CONSTRUCTORS</h2><button onClick={()=>setPage("teams")} className="text-xs text-red-500 hover:text-red-400">View All →</button></div>
                {!data.teams.length?<div className="px-5 py-6 text-center text-gray-600 text-sm">No constructors data{season<1958&&" (started 1958)"}</div>:
                <div className="divide-y divide-gray-800/50">{data.teams.slice(0,8).map(t=><div key={t.name} className="px-5 py-3 flex items-center gap-3 row-hover" onClick={()=>{setSelTeam(t);setPage("team-detail");}}>
                  <div className="w-1 h-10 rounded-full shrink-0" style={{backgroundColor:t.color}}/><div className="flex-1 min-w-0"><div className="text-sm font-bold text-white">{t.name}</div><div className="text-xs text-gray-500">{t.wins} wins</div><PBar points={t.points} max={mxT} color={t.color}/></div>
                  <div className="text-right shrink-0"><div className="font-black text-lg text-white">{t.points}</div>{t.gap>0&&<div className="text-xs text-gray-500">-{t.gap}</div>}</div>
                </div>)}</div>}
              </div>
            </div>
            {data.races.length>0&&<div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-800 flex justify-between items-center"><h2 className="font-black tracking-wider text-sm">RECENT WINNERS</h2><button onClick={()=>setPage("races")} className="text-xs text-red-500 hover:text-red-400">All →</button></div>
              <div className="overflow-x-auto"><div className="flex gap-3 p-4" style={{minWidth:"max-content"}}>{data.races.slice(-6).map(r=><div key={r.round} className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4 cursor-pointer card-hover shrink-0" style={{width:180}} onClick={()=>{setSelRace(r);setPage("races");}}>
                <div className="text-xs text-gray-500 mb-1">R{r.round}</div><div className="font-black text-sm text-white leading-tight">{r.name}</div><div className="text-xs text-gray-500 mt-1 mb-3">{r.date}</div>
                <div className="text-xs text-green-400 font-bold">🏆 {r.winner}</div><div className="text-xs text-gray-500">{r.winner_team}</div>
              </div>)}</div></div>
            </div>}
          </div>}

          {/* CHAMPIONSHIP STANDINGS */}
          {page==="championship"&&<div className="space-y-6">
            <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-800 flex justify-between items-center">
                <h2 className="font-black tracking-wider text-sm">DRIVERS CHAMPIONSHIP {season}</h2>
                <button 
                  onClick={() => {
                    const headers = ["Pos", "Driver", "Team", "Points", "Wins"];
                    const csv = [headers.join(",")];
                    data.drivers.forEach(d => csv.push(`${d.rank},${d.name},${d.team},${d.points},${d.wins}`));
                    const blob = new Blob([csv.join("\n")], { type: 'text/csv' });
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.setAttribute('hidden', '');
                    a.setAttribute('href', url);
                    a.setAttribute('download', `f1_standings_${season}.csv`);
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                  }}
                  className="px-3 py-1 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-[10px] font-bold text-gray-400 hover:text-white uppercase tracking-wider transition-all"
                >
                  📥 Export CSV
                </button>
              </div>
              <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-gray-800">
                {["Pos","Driver","Team","Pts","Gap","Wins","Podiums","FL","DNFs"].map(h=><th key={h} className={`text-left px-4 py-3 text-gray-500 text-xs font-semibold uppercase tracking-wider ${["Gap","Wins"].includes(h)?"hidden md:table-cell":""} ${["Podiums","FL","DNFs"].includes(h)?"hidden lg:table-cell":""} ${h==="Team"?"hidden sm:table-cell":""} ${["Pts","Gap","Wins","Podiums","FL","DNFs"].includes(h)?"text-right":""}`}>{h}</th>)}
              </tr></thead><tbody className="divide-y divide-gray-800/50">{data.drivers.map(d=><tr key={d.name} className="row-hover" onClick={()=>{setSelDriver(d);setPage("driver-detail");}}>
                <td className="px-4 py-3"><Badge rank={d.rank}/></td>
                <td className="px-4 py-3"><div className="flex items-center gap-2"><div className="w-2 h-5 rounded-full shrink-0" style={{backgroundColor:d.color}}/><div><div className="font-bold text-white">{d.name}</div><div className="text-xs text-gray-600 sm:hidden">{d.team}</div></div></div></td>
                <td className="px-4 py-3 text-gray-400 hidden sm:table-cell">{d.team}</td>
                <td className="px-4 py-3 text-right font-black text-white">{d.points}</td>
                <td className="px-4 py-3 text-right text-gray-500 hidden md:table-cell">{d.gap>0?`-${d.gap}`:"—"}</td>
                <td className="px-4 py-3 text-right hidden md:table-cell"><span className={d.wins>0?"text-yellow-400 font-bold":"text-gray-700"}>{d.wins}</span></td>
                <td className="px-4 py-3 text-right text-gray-400 hidden lg:table-cell">{d.podiums}</td>
                <td className="px-4 py-3 text-right text-purple-400 hidden lg:table-cell">{d.fastest_laps}</td>
                <td className="px-4 py-3 text-right text-red-600 hidden lg:table-cell">{d.dnfs}</td>
              </tr>)}</tbody></table></div>
            </div>
            {data.teams.length>0&&<>
              <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6">
                <h2 className="font-black tracking-wider text-sm mb-5">CONSTRUCTORS {season}</h2>
                <div style={{height:260}}><ResponsiveContainer width="100%" height="100%"><BarChart data={data.teams} margin={{top:0,right:10,bottom:30,left:0}}><CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false}/><XAxis dataKey="name" stroke="#555" tick={{fontSize:9}} angle={-20} textAnchor="end" interval={0}/><YAxis stroke="#555" tick={{fontSize:10}}/><Tooltip content={({active,payload})=>{if(!active||!payload?.length)return null;const t=payload[0].payload;return<div className="bg-gray-900 border border-gray-700 rounded-xl p-3 text-sm"><div className="font-bold text-white mb-1">{t.name}</div><div className="text-gray-300">Points: <b className="text-white">{t.points}</b></div><div className="text-gray-300">Wins: <b className="text-yellow-400">{t.wins}</b></div></div>;}}/><Bar dataKey="points" radius={[4,4,0,0]}>{data.teams.map((t,i)=><Cell key={i} fill={t.color}/>)}</Bar></BarChart></ResponsiveContainer></div>
              </div>
              <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">{data.teams.map(t=><div key={t.name} className="border-b border-gray-800/50 last:border-0 p-5 row-hover" onClick={()=>{setSelTeam(t);setPage("team-detail");}}>
                <div className="flex items-center gap-4">
                  <div className="text-2xl font-black text-gray-700 w-8">{t.rank}</div>
                  <div className="w-1 h-14 rounded-full shrink-0" style={{backgroundColor:t.color}}/>
                  <div className="flex-1"><div className="font-black text-lg text-white">{t.name}</div><div className="flex gap-4 mt-1 text-sm"><span className="text-gray-400">{t.wins} wins</span><span className="text-gray-600">|</span>{t.gap>0?<span className="text-red-500">-{t.gap}</span>:<span className="text-green-400 font-bold">LEADER</span>}</div><div className="mt-2 w-full bg-gray-800 rounded-full h-1.5"><div className="h-1.5 rounded-full" style={{width:`${(t.points/mxT)*100}%`,backgroundColor:t.color}}/></div></div>
                  <div className="text-right shrink-0"><div className="text-3xl font-black text-white">{t.points}</div><div className="text-xs text-gray-500">PTS</div></div>
                </div>
              </div>)}</div>
            </>}
          </div>}

          {/* RACE RESULTS */}
          {page==="races"&&<div className="space-y-5">
            {!data.races.length?<div className="text-center py-16 text-gray-600">No race data — <button onClick={triggerScrape} className="text-red-500 underline">re-scrape {season}</button></div>:
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">{data.races.map(r=><div key={r.round} className="bg-gray-900/60 border rounded-xl p-4 cursor-pointer card-hover" style={{borderColor:selRace?.round===r.round?"#e10600":"rgb(31,41,55)"}} onClick={()=>setSelRace(selRace?.round===r.round?null:r)}>
                <div className="flex items-center gap-4">
                  <div className="text-gray-600 font-black text-lg w-8 text-center">R{r.round}</div>
                  <div className="flex-1 min-w-0"><div className="font-black text-white">{r.name}</div><div className="text-xs text-gray-500 mt-0.5">{r.circuit} · {r.date}</div></div>
                  <div className="text-right shrink-0"><div className="text-sm font-bold text-green-400">{r.winner||"—"}</div>{r.fastest_lap&&<div className="text-xs text-purple-400">⚡ {r.fastest_lap}</div>}</div>
                </div>
              </div>)}</div>
              {selRace?<div className="bg-gray-900/60 border border-red-600/30 rounded-2xl overflow-hidden sticky top-24 h-fit slide-up">
                <div className="bg-red-600/20 px-5 py-4 border-b border-red-600/20"><div className="text-xs text-red-400 tracking-widest">R{selRace.round}</div><div className="text-xl font-black text-white">{selRace.name}</div><div className="text-gray-400 text-sm">{selRace.circuit} · {selRace.date}</div></div>
                <div className="p-4 max-h-96 overflow-y-auto">{(()=>{const key=`${season}-R${selRace.round}`;const res=raceRes[key];
                  if(!res)return<div className="text-center text-gray-500 py-8"><div className="text-2xl mb-2 animate-spin inline-block">🔄</div><div>Loading…</div></div>;
                  if(!res.length)return<div className="text-center text-gray-600 py-6 text-sm">No detailed results</div>;
                  return<table className="w-full text-sm"><thead><tr className="border-b border-gray-800">{["Pos","Driver","Team","Pts"].map(h=><th key={h} className={`text-left pb-2 text-gray-500 text-xs ${h==="Pts"?"text-right":""} ${h==="Team"?"hidden sm:table-cell":""}`}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-gray-800/50">{res.map((r,i)=><tr key={i}><td className="py-2"><span className={`font-black text-sm ${r.pos===1?"text-yellow-400":r.pos===2?"text-gray-300":r.pos===3?"text-yellow-700":"text-gray-600"}`}>{r.pos||"—"}</span></td><td className="py-2 font-bold text-white">{r.driver}</td><td className="py-2 text-gray-500 text-xs hidden sm:table-cell">{r.team}</td><td className="py-2 text-right font-black text-white">{r.pts}</td></tr>)}</tbody></table>;
                })()}{selRace.fastest_lap&&<div className="mt-4 pt-4 border-t border-gray-800 flex items-center gap-2 text-purple-400 text-sm"><span>⚡</span><span className="font-bold">Fastest Lap:</span><span>{selRace.fastest_lap}</span></div>}</div>
              </div>:<div className="hidden lg:flex bg-gray-900/30 border border-gray-800/50 rounded-2xl items-center justify-center text-gray-600"><div className="text-center"><div className="text-4xl mb-3">🏎️</div>Select a race</div></div>}
            </div>}
          </div>}

          {/* ANALYTICS */}
          {page==="analytics"&&<div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6"><h2 className="font-black tracking-wider text-sm mb-5">WINS DISTRIBUTION</h2>
                <div className="space-y-3">{data.drivers.filter(d=>d.wins>0).length===0?<div className="text-gray-600 text-sm">No wins data</div>:data.drivers.filter(d=>d.wins>0).map(d=><div key={d.name} className="flex items-center gap-3"><div className="w-28 text-xs text-gray-400 truncate">{d.name.split(" ").pop()}</div><div className="flex-1 bg-gray-800 rounded-full h-5 overflow-hidden"><div className="h-5 rounded-full flex items-center justify-end pr-2 text-xs font-bold text-white" style={{width:`${(d.wins/data.drivers[0].wins)*100}%`,backgroundColor:d.color,minWidth:30}}>{d.wins}</div></div></div>)}</div>
              </div>
              <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6"><h2 className="font-black tracking-wider text-sm mb-5">PODIUMS</h2>
                <div className="space-y-3">{(()=>{const mx=Math.max(...data.drivers.map(d=>d.podiums),1);return data.drivers.filter(d=>d.podiums>0).slice(0,10).map(d=><div key={d.name} className="flex items-center gap-3"><div className="w-28 text-xs text-gray-400 truncate">{d.name.split(" ").pop()}</div><div className="flex-1 bg-gray-800 rounded-full h-5 overflow-hidden"><div className="h-5 rounded-full flex items-center justify-end pr-2 text-xs font-bold text-white" style={{width:`${(d.podiums/mx)*100}%`,backgroundColor:d.color+"cc",minWidth:30}}>{d.podiums}</div></div></div>);})()}</div>
              </div>
            </div>
            <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6"><h2 className="font-black tracking-wider text-sm mb-5">PERFORMANCE MATRIX</h2>
              <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-gray-800">{["Driver","Team","Pts","Wins","Podiums","Win%","FL","DNFs"].map(h=><th key={h} className="text-left pb-3 px-3 text-gray-500 text-xs font-semibold uppercase tracking-wider whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-gray-800/50">{data.drivers.map(d=><tr key={d.name} className="row-hover" onClick={()=>{setSelDriver(d);setPage("driver-detail");}}>
                <td className="py-2 px-3"><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{backgroundColor:d.color}}/><span className="font-bold text-white text-xs">{d.name}</span></div></td>
                <td className="py-2 px-3 text-gray-500 text-xs">{d.team}</td><td className="py-2 px-3 font-black text-white">{d.points}</td>
                <td className="py-2 px-3"><span className={d.wins>0?"text-yellow-400 font-bold":"text-gray-700"}>{d.wins}</span></td>
                <td className="py-2 px-3 text-gray-300">{d.podiums}</td>
                <td className="py-2 px-3"><span className="text-blue-400 font-bold">{data.races_completed>0?(d.wins/data.races_completed*100).toFixed(0):0}%</span></td>
                <td className="py-2 px-3 text-purple-400">{d.fastest_laps}</td><td className="py-2 px-3 text-red-500">{d.dnfs}</td>
              </tr>)}</tbody></table></div>
            </div>
          </div>}
        </div>
      )}
      {/* ── NEW: Intelligence Platform Modules ──────────────────────────────── */}
      {page==="fanzone"&&<FanZone races={data?.races??[]} drivers={data?.drivers??[]} season={season}/>}
      {page==="advanced"&&<AdvancedTools season={season} drivers={data?.drivers??[]}/>}

    </main>

    {page !== "landing" && (
      <footer className="border-t border-gray-800 mt-12 py-8">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="text-center md:text-left">
            <div className="text-white font-black tracking-tighter text-sm mb-1">F1 CHAMPIONSHIP</div>
            <div className="text-gray-600 text-[10px] uppercase font-bold tracking-widest">
              Professional Racing Intelligence · 1950–{CURRENT_YEAR}
            </div>
          </div>
          
          <SystemStatus apiBase={API} />

          <div className="text-gray-600 text-[10px] uppercase font-bold tracking-widest text-center md:text-right">
            React + Node + MongoDB<br />
            Powered by Jolpica F1 API
          </div>
        </div>
      </footer>
    )}
    <ScrollToTop />
  </div>;
}
