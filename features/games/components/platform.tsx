"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { GeographyHistoryProvider } from "../geography/history-context";
import { GeographyMasteryProvider } from "../geography/mastery-context";
import { brand } from "../config/brand";
import { utcDay } from "../config/daily";
import { t } from "../i18n/messages";
import type { GameId,Difficulty } from "../config/registry";
import type { GameCompletion, GameResult, Player } from "../types";
import { complete, freshPlayer, markAssisted, markSeen, xpRules } from "../progression/progression";
import { CONSENT_KEY, STORAGE_KEY, deleteStorage, enableStorage, loadPlayer, mergePlayer, parsePlayer, savePlayer } from "../storage/player-storage";
import type { Board } from "../numerix/board";
import {useProgression} from "../progression/use-progression";
import {gameLevel,levelAt,total,type Event,type Ledger,type Outcome} from "../progression/balance";
import {DAILY_CONSENT_KEY,clearLedger} from "../progression/ledger-storage";
import {ProgressionCelebration} from "../feedback/progression-celebration";

type PlatformState = {
  dailyAttempts:Partial<Record<GameId,{day:string;state:"progress"|"interrupted"}>>; setDailyAttempt:(game:GameId,day:string,state:"progress"|"interrupted")=>void;
  progression:Ledger; award:(e:Event)=>Outcome; dismissCelebration:()=>void;
  player: Player; setPlayer: React.Dispatch<React.SetStateAction<Player>>;
  day: string; theme: "light" | "dark"; toggleTheme: () => void;
  persistent: boolean; dailyPersistent:boolean; setDailyStorage:(on:boolean)=>Promise<void>; storageNotice: string; enable: () => void; disable: () => void; reset: () => void;
  boards: Record<string, Board>; putBoard: (id: string, board: Board) => void;
  difficulty: Difficulty; setDifficulty: (d: Difficulty) => void;
  indices: Record<Difficulty, number>; ready: boolean;
  openPractice: (d: Difficulty, choose: () => { index: number; id: string }) => void;
  advance: (d: Difficulty, index: number, previous: string) => void;
  assist: (id: string, revealed?: boolean) => void; finish: (r: GameCompletion) => void;
  session: GameResult[]; begin: (id: string) => void;
  practiceReady: Partial<Record<Difficulty, boolean>>; claimNavigation: (id: string) => boolean;
};
const Context = createContext<PlatformState | null>(null);
export function usePlatform(): PlatformState {
  const value = useContext(Context);
  if (!value) throw new Error("Spillflaten mangler.");
  return value;
}

export default function GamePlatform({ children, initialDay }: { children: React.ReactNode; initialDay: string }) {
  const path = usePathname();
  const [player, setPlayer] = useState<Player>(freshPlayer);
  const syncedPlayer=useRef<Player|null>(null);
  const [day, setDay] = useState(initialDay);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [persistent, setPersistent] = useState(false);
  const [ready, setReady] = useState(false);
  const [storageNotice, setStorageNotice] = useState("");
  const progression=useProgression(player,persistent,ready);
  const awardProgression=progression.award;
  const [celebration,setCelebration]=useState<Outcome|null>(null);
  const dismissCelebration=useCallback(()=>setCelebration(null),[]);
  const award=useCallback((event:Event)=>{
    const o=awardProgression(event);
    const globalUp=levelAt(o.after).level>levelAt(o.before).level;
    const gameUp=gameLevel(o.gameAfter).level>gameLevel(o.gameBefore).level;
    if(o.unlocked.length||globalUp||gameUp||o.daily&&o.bonus===5&&o.ledger.daily.length===2)setCelebration(o);
    return o;
  },[awardProgression]);
  const [dailyAttempts,setAttempts]=useState<PlatformState["dailyAttempts"]>({});
  const setDailyAttempt=useCallback((game:GameId,date:string,state:"progress"|"interrupted")=>{
    setAttempts(p=>({...p,[game]:{day:date,state}}));
  },[]);
  const [boards, setBoards] = useState<Record<string, Board>>({});
  const [session, setSession] = useState<GameResult[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [indices, setIndices] = useState({ easy: 0, medium: 0, hard: 0, expert: 0 });
  const opened = useRef(new Set<Difficulty>());
  const initialPath = useRef(path);
  const navigationClaimed = useRef<{ id:string; interrupted:boolean } | null>(null);
  const claimNavigation = useCallback((id: string) => {
    if (navigationClaimed.current) return navigationClaimed.current.id === id && navigationClaimed.current.interrupted;
    const nav=performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    let sameOrigin=false;
    try { sameOrigin=Boolean(document.referrer) && new URL(document.referrer).origin === location.origin; } catch { /* No usable referrer. */ }
    const interrupted=initialPath.current === "/spill/numerix" &&
      (nav?.type === "reload" || nav?.type === "back_forward" || sameOrigin);
    navigationClaimed.current={ id, interrupted };
    return interrupted;
  }, []);
  const [practiceReady,setPracticeReady]=useState<Partial<Record<Difficulty, boolean>>>({});

  useEffect(() => {
    // Browser storage is available only after hydration.
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const loaded = loadPlayer(window.localStorage);
        syncedPlayer.current=loaded.player;
        setPlayer(loaded.player); setPersistent(loaded.enabled); setStorageNotice(loaded.warning);
      } catch { setStorageNotice("Lokal lagring er utilgjengelig. Fremdriften beholdes i økten."); }
      setReady(true);
    });
    let timer:number;
    function refreshDay(){
      const now=new Date();setDay(utcDay(now));
      window.clearTimeout(timer);
      const midnight=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+1);
      timer=window.setTimeout(refreshDay,Math.max(1,midnight-now.getTime()+5));
    }
    refreshDay();
    window.addEventListener("focus",refreshDay);
    document.addEventListener("visibilitychange",refreshDay);
    return () => { active = false; window.clearTimeout(timer);window.removeEventListener("focus",refreshDay);
      document.removeEventListener("visibilitychange",refreshDay); };
  }, []);
  useEffect(() => {
    if (!ready || !persistent) return;
    if(!navigator.locks){queueMicrotask(()=>setStorageNotice("Sikker lagring mellom faner støttes ikke i denne nettleseren."));return;}
    const previous=syncedPlayer.current;
    if(previous===player)return;
    let active=true;
    void navigator.locks.request(STORAGE_KEY,()=>{
      if(!active||localStorage.getItem(CONSENT_KEY)!=="yes")return;
      const raw=localStorage.getItem(STORAGE_KEY),stored=raw===null?null:parsePlayer(raw);
      if(!stored)throw new Error("Ukjent spillprofil");
      const merged=mergePlayer(stored,player,previous??stored);
      if(!savePlayer(localStorage,merged))throw new Error("Lagring mislyktes");
      syncedPlayer.current=merged;
      setPlayer(p=>p===player?merged:p);
    }).catch(()=>setStorageNotice("Kunne ikke lagre spillprofilen sikkert. Den beholdes i økten."));
    return ()=>{active=false;};
  }, [player, persistent, ready]);
  useEffect(()=>{
    if(!persistent)return;
    function sync(e:StorageEvent){
      if(e.key===CONSENT_KEY&&e.newValue!=="yes"){setPersistent(false);setStorageNotice("Lokal lagring er slått av i en annen fane.");}
      if(e.key!==STORAGE_KEY||!e.newValue)return;
      try {
        if(localStorage.getItem(CONSENT_KEY)!=="yes"||localStorage.getItem(STORAGE_KEY)!==e.newValue)return;
        const stored=parsePlayer(e.newValue);
        if(!stored)return;
        const previous=syncedPlayer.current;
        syncedPlayer.current=stored;
        // A storage event is not a local edit. Preserve any pending local input.
        setPlayer(p=>!previous||p===previous?stored:mergePlayer(stored,p,previous));
      }catch{setStorageNotice("Kunne ikke lese spillprofilen fra en annen fane.");}
    }
    window.addEventListener("storage",sync);return ()=>window.removeEventListener("storage",sync);
  },[persistent]);

  function enable() {
    try {
      if (!enableStorage(window.localStorage, player)) {
        setStorageNotice("Kunne ikke aktivere lagring. En tidligere kopi kan finnes. Slett lokal kopi før du prøver igjen."); return;
      }
      syncedPlayer.current=player;
      setPersistent(true); setStorageNotice("Fremdriften lagres på denne enheten.");
    } catch { setStorageNotice("Lokal lagring er utilgjengelig."); }
  }
  function disable() {
    try {
      window.localStorage.removeItem(DAILY_CONSENT_KEY);
      if (!deleteStorage(window.localStorage) || !clearLedger(window.localStorage)) { setStorageNotice("Kunne ikke slette den lokale kopien."); return; }
      setPersistent(false); setStorageNotice("Lokal kopi er slettet. Øktens fremdrift beholdes.");
    } catch { setStorageNotice("Kunne ikke slette den lokale kopien."); }
  }
  function reset() {
    try {
      window.localStorage.removeItem(DAILY_CONSENT_KEY);
      if (!deleteStorage(window.localStorage) || !clearLedger(window.localStorage)) { setStorageNotice("Kunne ikke slette den lokale kopien."); return; }
    } catch { setStorageNotice("Kunne ikke slette den lokale kopien."); return; }
    progression.reset(); dismissCelebration();
    setPersistent(false); setAttempts({}); setPlayer(freshPlayer()); setBoards({}); setSession([]); opened.current.clear(); setPracticeReady({});
    setIndices({ easy: 0, medium: 0, hard: 0, expert: 0 }); setDifficulty("easy");
    setStorageNotice("Spillprofilen og den lokale kopien er nullstilt.");
  }
  const putBoard = useCallback((id: string, board: Board) => setBoards(prev => ({ ...prev, [id]: board })), []);
  const assist = useCallback((id: string, revealed = false) => setPlayer(p => markAssisted(p, id, revealed)), []);
  const begin = useCallback((id: string) => setPlayer(p => (p.active ?? []).includes(id) ? p :
    { ...markSeen(p,id), active:[...(p.active ?? []),id] }), []);
  const finish = useCallback((r: GameCompletion) => {
    setPlayer(p => complete(p, r));
    if (!player.results.some(x => x.id === r.id))
      setSession(s => s.some(x => x.id === r.id) ? s : [...s,{ ...r, xp:r.usedHint ? 0 : xpRules[r.difficulty] }]);
  }, [player.results]);
  const openPractice = useCallback((d: Difficulty, choose: () => { index: number; id: string }) => {
    if (opened.current.has(d)) return;
    opened.current.add(d);
    setPracticeReady(p=>({...p,[d]:true}));
    const next=choose();
    setIndices(p => ({ ...p, [d]:next.index }));
  }, []);
  const advance = useCallback((d: Difficulty, index: number, previous: string) => {
    setIndices(p => ({ ...p, [d]:index }));
    setBoards(p => { const rest={ ...p }; delete rest[previous]; return rest; });
  }, []);
  const value: PlatformState = { dailyAttempts,setDailyAttempt,progression:progression.ledger,award,dismissCelebration,player, setPlayer, day, theme,
    dailyPersistent:progression.dailyPersistent,setDailyStorage:progression.setDailyStorage,
    toggleTheme: () => setTheme(t => t === "light" ? "dark" : "light"), persistent, storageNotice,
    enable, disable, reset, boards, putBoard, difficulty, setDifficulty, indices, ready:ready&&progression.loaded, openPractice, advance, assist, finish, session, begin, practiceReady, claimNavigation };
  const globalLevel=levelAt(total(progression.ledger)).level;
  const nav = [["/spill", t.today], ["/spill/arkade", t.arcade], ["/spill/min-profil", t.profile]];
  return <Context.Provider value={value}>
    <GeographyHistoryProvider><GeographyMasteryProvider><div className="game-platform" data-theme={theme}>
      <a className="gp-skip" href="#innhold">Hopp til spillinnhold</a>
      <header className="gp-header"><div className="gp-header-inner">
        <Link href="/spill" prefetch={false} className="gp-brand">
          {brand.shortName}<b aria-hidden="true">.</b>
        </Link>
        <nav className="gp-nav" aria-label="Spillnavigasjon">
          {nav.map(([href, label]) => <Link key={href} href={href} prefetch={false} aria-current={path === href || (href === "/spill/arkade" && (path.startsWith("/spill/numerix") || path.startsWith("/spill/land-for-land"))) ? "page" : undefined}>{label}</Link>)}
        </nav>
        <div className="gp-header-tools">
          <Link href="/spill/min-profil" prefetch={false} className="gp-level" aria-label={"Nivå " + globalLevel}>
            Nivå {globalLevel}
          </Link>
          <button type="button" className="gp-icon-button" onClick={value.toggleTheme}
            aria-label={theme === "light" ? "Bytt til mørk modus" : "Bytt til lys modus"} title="Bytt tema">
            {theme === "light" ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/></svg> :
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3M20 4l-3 3M7 17l-3 3"/></svg>}
          </button>
        </div>
      </div></header>
      <div className="gp-content">{ready&&progression.loaded?children:<p role="status">Laster spillflaten …</p>}</div>
      {progression.notice&&<p className="gp-note" role="status">{progression.notice}</p>}
      {celebration&&<ProgressionCelebration outcome={celebration} onDismiss={dismissCelebration}/>}
      <footer className="gp-footer"><span>{brand.name} · {brand.tagline}</span>
        <nav aria-label="Andre sider">
          {!path.startsWith("/spill/land-for-land") && !path.startsWith("/spill/numerix") &&
            <a href="https://www.williamhagen.no">William Hagen</a>}
          <Link href="/" prefetch={false}>Alle verktøy</Link>
          <Link href="/personvern" prefetch={false}>Personvern</Link>
        </nav>
      </footer>
    </div></GeographyMasteryProvider></GeographyHistoryProvider>
  </Context.Provider>;
}
