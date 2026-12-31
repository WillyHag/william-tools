"use client";

import { flushSync } from "react-dom";
import Link from "next/link";
import { Globe } from "../components/illustrations";
import "./atlas.css";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { continents, countries, isInContinent } from "../lib/countries";
import type { GeoRound, GeoObservation, GeoState } from "@/features/games/geography/history";
import { comparableRounds, GEO_RULES } from "@/features/games/geography/history";
import { GeographySettingsLink } from "@/features/games/geography/settings";
import { SuccessBurst } from "@/features/games/feedback/success-burst";
import WorldMap, { type MapStatus } from "./world-map";
import {useGameViewport,useMobileGame} from "./mobile-game";
import {MobileGameMenu} from "./mobile-game-menu";
import {IsolatedAnswer} from "./isolated-answer";
import type {InputVariant} from "@/features/games/geography/input-variants";

function AnswerContainer({compact,onSubmit,children}:{compact:boolean;onSubmit:(event:FormEvent<HTMLFormElement>)=>void;children:React.ReactNode}){
  const className="geo-answer-form flex min-w-0 flex-1 gap-1";
  return compact?<div className={className}>{children}</div>:
    <form onSubmit={onSubmit} autoComplete="off" className={className} role="search" aria-label="Svar i Verdensquiz">{children}</form>;
}
import type {MobileMapCommand} from "./mobile-map";
import { parseStored, useStoredValue, useUtcDay, writeStored } from "../lib/browser-store";
import { HISTORY_SETTING, deleteHistory, readHistory, setHistoryEnabled, writeHistory } from "../lib/quiz-history";

import { findAnswer, hasCountryContinuation, canExtendAnswer, elapsedSeconds } from "./quiz-core";
const labels: Record<string, string> = { "Africa": "AFRIKA", "Asia": "ASIA", "Europe": "EUROPA", "North America": "NORD-AMERIKA", "South America": "SØR-AMERIKA", "Oceania": "OSEANIA" };
type Split = { id: string; at: number };
type PaceRound = { splits: Split[]; seconds: number };
type MissStats = Record<string, { misses: number; rounds: number }>;
type LeaderboardEntry = { name: string; mode: string; found: number; total: number; percent: number; seconds: number; createdAt: string };

type ActiveGeoRound = { id:string; startedAt:string; mode:"text"|"map"; scope:string; available:number;
  practice:boolean; observations:GeoObservation[]; incorrect:number; target:string|null; targetAt:number|null; paused:boolean;
  activeMs:number; activeSince:number|null; limitMs:number };
function observe(g:ActiveGeoRound, observation:Omit<GeoObservation,"utcDate">) {
  if(g.observations.length<1000) g.observations.push({...observation,utcDate:new Date().toISOString().slice(0,10)});
}
export default function WorldQuiz({ initialDaily = false, showArcadeLink = false, integrated=false, platformTheme, platformStreak, onRound, previousRounds, onDailyStart,inputVariant="a" }: {
  initialDaily?: boolean; showArcadeLink?: boolean; integrated?:boolean; platformTheme?:"light"|"dark"; platformStreak?:number; onRound?:(r:GeoRound)=>void; previousRounds?:GeoRound[]; onDailyStart?:(day:string)=>void; inputVariant?:InputVariant;
}) {
  const compact=useMobileGame();
  const geoRound=useRef<ActiveGeoRound|null>(null);
  const lastGeo=useRef<GeoRound|null>(null);
  const roundCallback=useRef(onRound);
  const retained=useRef("");
  useEffect(()=>{roundCallback.current=onRound;},[onRound]);
  function finishGeo(state:GeoState, count:number, ms:number, eligible:boolean) {
    const g=geoRound.current;
    if (!g) return;
    geoRound.current=null;
    const durationMs=Math.max(0,Math.min(86400000,Math.round(ms)));
    const activeMs=Math.max(0,Math.min(g.limitMs-penalties.current*1000,g.activeMs+(g.activeSince===null?0:Date.now()-g.activeSince)));
    const result:GeoRound={version:1,rules:GEO_RULES,id:g.id,mode:g.mode,scope:g.scope,
      startedAt:g.startedAt,completedAt:new Date().toISOString(),durationMs,activeMs,available:g.available,
      correct:count,incorrect:g.incorrect,state,assistance:g.practice?"practice":"none",
      recordEligible:eligible&&!g.practice&&state!=="abandoned",xpEligible:state==="complete"&&!g.practice&&eligible,
      observations:g.observations.slice(0,1000)};
    lastGeo.current=result;
    roundCallback.current?.(result);
  }
  useEffect(()=>()=>{const g=geoRound.current;if(g)finishGeo("abandoned",g.mode==="map"
    ? new Set(g.observations.filter(o=>o.kind==="identified").map(o=>o.countryId)).size
    : new Set(g.observations.filter(o=>o.kind==="recalled"||o.kind==="assisted").map(o=>o.countryId)).size,
    Date.now()-Date.parse(g.startedAt),false);},[]);

  const splits=useRef<Split[]>([]);
  const penalties=useRef(0);
  const missedTargets=useRef(new Set<string>());
  const completed=useRef(false);
  const offered=useRef(new Set<string>());
  const [paceRound,setPaceRound]=useState<PaceRound|null>(null);
  const historyEnabled = useStoredValue(HISTORY_SETTING) === "yes";
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [historyNotice, setHistoryNotice] = useState("");
  const rawMissStats=useStoredValue("william-quiz-misses-v1", historyEnabled);
  const missStats=useMemo(()=>parseStored<MissStats | null>(rawMissStats,{}) ?? {},[rawMissStats]);
  const [dailyEligible,setDailyEligible]=useState(false);
  const [dailyPending,setDailyPending]=useState(false);
  const [dailyNotice,setDailyNotice]=useState("");
  const dailyToken=useRef<string|null>(null);
  const dailyRequest=useRef(0);
  const wrongTimer=useRef<number|null>(null);
  useEffect(()=>()=>{if(wrongTimer.current!==null) window.clearTimeout(wrongTimer.current);},[]);
  const [selection, setSelection] = useState<string>(initialDaily ? "Daily" : "World");
  const legacyTheme = useStoredValue("william-world-quiz-theme") === "dark" ? "dark" : "light";
  const theme = integrated ? platformTheme ?? "light" : legacyTheme;
  const [mapStatus, setMapStatus] = useState<MapStatus>("loading");
  const [gameMode, setGameMode] = useState<"type" | "map">("type");
  const [mapViewport,setMapViewport]=useState<string|null>(null);
  const [mapTargetIds, setMapTargetIds] = useState<string[]>([]);
  const [wrongCountryId, setWrongCountryId] = useState<string | null>(null);
  const today = useUtcDay();
  const [roundDate, setRoundDate] = useState("");
  const [practiceCountries, setPracticeCountries] = useState<typeof countries | null>(null);
  const [phase, setPhase] = useState<"ready" | "running" | "paused" | "finished">("ready");
  const gameRoot=useGameViewport(compact&&(phase==="running"||phase==="paused"));
  const [confirmEnd,setConfirmEnd]=useState(false);
  const [mobileCommand,setMobileCommand]=useState<{type:MobileMapCommand;sequence:number}|null>(null);
  const commandSequence=useRef(0);
  // Keep results, practice and the personal best attached to the original
  // UTC challenge. A new start always takes a fresh day, even after pause.
  const dailyDate = phase === "ready" ? today : roundDate;
  const expired = selection === "Daily" && phase !== "ready" && dailyDate !== today;
  const canSubmit = selection !== "Daily" || (dailyEligible && !expired);
  const displayLanguage = useStoredValue("william-world-quiz-language") === "en" ? "en" : "no";
  const [answers, setAnswers] = useState<string[]>([]);
  const registered = useRef(new Set<string>());
  const [mapReview,setMapReview]=useState<{id:string;sequence:number}|null>(null);
  const [guess, setGuess] = useState("");
  const [message, setMessage] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);



  const [newRecord, setNewRecord] = useState(false);
  const [combo, setCombo] = useState(0);
  const [milestone, setMilestone] = useState<number | null>(null);

  const [playerName, setPlayerName] = useState("");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  const [leaderboardNotice, setLeaderboardNotice] = useState("");
  const [savingScore, setSavingScore] = useState(false);
  const [scoreSaved, setScoreSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [peak,setPeak] = useState(0);
  const elapsedBeforePause = useRef(0);
  const boardRef = useRef<HTMLElement>(null);
  const lastAnswerAt = useRef<number | null>(null);
  const [penaltySeconds,setPenaltySeconds]=useState(0);

  const streak = parseStored<{lastDate?: string; streak?: number}>(useStoredValue("william-world-quiz-daily-streak-v1", historyEnabled), {});
  const dayDifference = dailyDate && streak.lastDate ? Date.parse(dailyDate)-Date.parse(streak.lastDate) : NaN;
  const dailyStreak = [0,86400000].includes(dayDifference) && Number.isInteger(streak.streak) ? Math.max(0,streak.streak ?? 0) : 0;
  useEffect(() => {
    if (milestone === null) return;
    const timeout = window.setTimeout(() => setMilestone(null), 1800);
    return () => window.clearTimeout(timeout);
  }, [milestone]);
  const dailyCountries = useMemo(() => {
    if (!dailyDate) return [];
    const score = (value: string) => {
      let hash = 2166136261;
      for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
      return hash >>> 0;
    };
    return continents.slice(1).flatMap((continent) => countries
      .filter((country) => country.continent === continent.id)
      .sort((left, right) => score(dailyDate + left.id) - score(dailyDate + right.id))
      .slice(0, 5))
      .sort((left, right) => score(dailyDate + left.id) - score(dailyDate + right.id));
  }, [dailyDate]);
  const isPractice = practiceCountries !== null;

  const activeCountries = useMemo(() => {
    if (practiceCountries) return practiceCountries;
    if (selection === "World") return countries;
    if (selection === "Daily") return dailyCountries;
    return countries.filter((country) => isInContinent(country, selection));
  }, [selection, dailyCountries, practiceCountries]);
  const isMapMode = gameMode === "map";
  const leaderboardMode = isMapMode ? "Map60" : selection === "Daily" ? "Daily-" + dailyDate : selection;
  const found = new Set(answers);
  const limit = isMapMode ? 60 : selection === "Daily" ? 90 : selection === "World" ? 15 * 60 : 6 * 60;
  const bestKey = practiceCountries ? "william-world-quiz-practice-"+practiceCountries.map(c=>c.id).sort().join(",") : isMapMode ? "william-world-quiz-best-map-v2" : `william-world-quiz-best${["World", "Asia", "Europe", "Daily"].includes(selection) ? "-v2" : ""}-${selection}${selection === "Daily" ? "-" + dailyDate : ""}${isPractice ? "-practice" : ""}`;
  const remaining = Math.max(0, limit - seconds);
  const percent = activeCountries.length ? Math.round((answers.length / activeCountries.length) * 100) : 0;
  const nextMilestone = [25, 50, 75, 100].find((milestone) => answers.length*100 < activeCountries.length*milestone) ?? 100;
  const countriesToMilestone = Math.max(1, Math.ceil(activeCountries.length * nextMilestone / 100) - answers.length);
  const currentMapTarget = isMapMode ? activeCountries.find((country) => country.id === mapTargetIds[answers.length]) ?? null : null;
  const formatDuration = (value: number) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;

  const paceDelta=historyEnabled && paceRound?answers.length-paceRound.splits.filter(split=>split.at<=seconds*1000).length:null;
  const worstCountries=useMemo(()=>countries.filter(country=>(missStats[country.id]?.misses??0)>0)
    .sort((a,b)=>(missStats[b.id]?.misses??0)-(missStats[a.id]?.misses??0) || a.id.localeCompare(b.id)).slice(0,10),[missStats]);
  const readNumber = (raw: string | null) => {
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  };
  const bestCount=readNumber(useStoredValue(bestKey+"-count", historyEnabled));
  const best=readNumber(useStoredValue(bestKey, historyEnabled));
  const bestTime=readNumber(useStoredValue(bestKey+"-time", historyEnabled));
  const storedPace=useStoredValue(bestKey+"-pace", historyEnabled);
  useEffect(()=>{
    if(phase==="running" && currentMapTarget) {
      offered.current.add(currentMapTarget.id);
      const g=geoRound.current;
      if(g && g.target!==currentMapTarget.id) {
        g.target=currentMapTarget.id;g.targetAt=performance.now();g.paused=false;
        observe(g,{countryId:currentMapTarget.id,kind:"presented"});
      }
    }
  },[phase,currentMapTarget]);

  function saveRoundLearning(finalAnswers: string[]){
    if(completed.current)return;
    completed.current=true;
    if (!historyEnabled) return;
    // Free recall never presents the missing countries as questions.
    if (integrated && !isMapMode) return;
    const candidates=isMapMode?activeCountries.filter(country=>offered.current.has(country.id)):activeCountries;
    if(!candidates.length)return;
    const stats=parseStored<MissStats>(readHistory("william-quiz-misses-v1"), {}) ?? {};
    for(const country of candidates){
      const previous=stats[country.id];
      stats[country.id]={misses:(Number(previous?.misses)||0)+(finalAnswers.includes(country.id)&&!missedTargets.current.has(country.id)?0:1),rounds:(Number(previous?.rounds)||0)+1};
    }
    writeHistory("william-quiz-misses-v1",JSON.stringify(stats));
  }

  function completeRound(finalAnswers: string[], elapsed: number) {
    const finalSeconds=Math.min(elapsed,limit);
    finishGeo(finalAnswers.length===activeCountries.length?"complete":elapsed>=limit?"timeout":"ended",
      finalAnswers.length,finalSeconds*1000,canSubmit);
    setSeconds(finalSeconds);
    setPhase("finished");
    saveRoundLearning(finalAnswers);
    const score=Math.round(finalAnswers.length / Math.max(activeCountries.length,1)*100);
    let record=false;
    if(historyEnabled && finalAnswers.length>(bestCount??0) && score>=(best??0)){
      if(bestCount!==null && !isPractice) record=true;
      writeHistory(bestKey+"-count",String(finalAnswers.length));
    }
    if(historyEnabled && (best===null || score>best)){
      if(best!==null && !isPractice) record=true;
      writeHistory(bestKey,String(score));
    }
    if(historyEnabled && score===100 && (bestTime===null || finalSeconds<bestTime)){
      writeHistory(bestKey+"-time",String(finalSeconds));
      record=true;
    }
    setNewRecord(record);
    const round={splits:[...splits.current],seconds:finalSeconds};
    if(historyEnabled && round.splits.length && (!paceRound || round.splits.length>paceRound.splits.length ||
      (round.splits.length===paceRound.splits.length && round.seconds<paceRound.seconds))){
      writeHistory(bestKey+"-pace",JSON.stringify(round));
    }
    if(!integrated && historyEnabled && selection==="Daily" && !isPractice && finalAnswers.length && dailyDate && (!streak.lastDate || streak.lastDate < dailyDate)){
      const next=dayDifference===86400000 ? (streak.streak??0)+1 : 1;
      writeHistory("william-world-quiz-daily-streak-v1",JSON.stringify({lastDate:dailyDate,streak:next}));
    }
  }
  const onKeyboard = useEffectEvent((event: KeyboardEvent) => {
    if(event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey)return;
    const target=event.target as HTMLElement;
    if(target.closest("input,textarea,select,button,a,[contenteditable=true]") && event.key!=="Escape")return;
    if(event.key==="Escape" && (phase==="running"||phase==="paused")){
      event.preventDefault();
      if(phase==="running") pause(); else resume();
    }
    if(event.key==="Enter" && phase==="finished"){event.preventDefault();start();}
  });
  useEffect(()=>{
    const listener=(event: KeyboardEvent)=>onKeyboard(event);
    window.addEventListener("keydown",listener);
    return()=>window.removeEventListener("keydown",listener);
  },[]);
  useEffect(() => {
    if (phase === "finished" || phase === "paused") {
      if(compact&&phase==="paused")return;
      boardRef.current?.querySelector<HTMLElement>(phase === "paused" ? "button" : ".round-summary")?.focus({preventScroll:true});
      boardRef.current?.scrollIntoView({block:"start",behavior:"instant"});
    }
  }, [phase,compact]);

  function enterRound() {
    flushSync(() => setPhase("running"));
    if (!isMapMode) inputRef.current?.focus({preventScroll:true});
    if(!compact)boardRef.current?.scrollIntoView({behavior:"instant",block:"start"});
  }
  function practiceMissing() {
    setLeaderboardNotice("");
    setPracticeCountries(activeCountries.filter(country=>!found.has(country.id)));
    setAnswers([]);
    setGuess("");
    setMessage("");
    setSeconds(0);
    setPhase("ready");
  }
  function practiceMapMisses() {
    setLeaderboardNotice("");
    setPracticeCountries(activeCountries.filter(country=>missedTargets.current.has(country.id)));
    setGameMode("type");
    setAnswers([]);
    setGuess("");
    setMessage("");
    setSeconds(0);
    setPhase("ready");
  }
  function resetCombo() {
    lastAnswerAt.current=null;
    setCombo(0);
  }
  function skipTarget() {
    if (!currentMapTarget || phase !== "running") return;
    if(geoRound.current) observe(geoRound.current,{countryId:currentMapTarget.id,kind:"skipped"});
    resetCombo();
    missedTargets.current.add(currentMapTarget.id);
    setWrongCountryId(null);
    setMapTargetIds(ids=>[...ids.slice(0,answers.length),...ids.slice(answers.length+1),currentMapTarget.id]);
    setMessage(countryName(currentMapTarget)+" flyttet bakerst i køen.");
  }

  const [loadedMode,setLoadedMode]=useState<string|null>(null);
  const leaderboardLoading=!isPractice && loadedMode!==leaderboardMode;
  useEffect(() => {
    if (isPractice || !dailyDate && selection === "Daily") return;
    const controller = new AbortController();
    fetch("/api/leaderboard?mode=" + encodeURIComponent(leaderboardMode), { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Topplisten er ikke tilgjengelig.");
        if (!controller.signal.aborted) {
          setLeaderboard(data.entries as LeaderboardEntry[]);
          setLeaderboardNotice("");
          setLoadedMode(leaderboardMode);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLeaderboard([]);
          setLeaderboardNotice(error instanceof Error ? error.message : "Topplisten er ikke tilgjengelig.");
          setLoadedMode(leaderboardMode);
        }
      });
    return () => controller.abort();
  }, [selection, leaderboardMode, isPractice, dailyDate]);

  const tick = useEffectEvent(() => {
    if (startedAt===null) return;
    const elapsed=elapsedSeconds(Date.now(),startedAt,penalties.current);
    if(elapsed>=limit){completeRound(answers,limit);return;}
    setSeconds(elapsed);
    if(lastAnswerAt.current!==null && Date.now()-lastAnswerAt.current>8000){
      lastAnswerAt.current=null;
      setCombo(0);
    }
  });
  useEffect(() => {
    if(phase!=="running" || startedAt===null)return;
    const interval=window.setInterval(()=>tick(),250);
    return()=>window.clearInterval(interval);
  },[phase,startedAt]);

  function reviewCountry(id:string) {
    setMapReview(previous=>({id,sequence:(previous?.sequence??0)+1}));
    document.getElementById("quiz-review-map")?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
  }

  function start() {
    if(dailyPending || (isMapMode && mapStatus !== "ready"))return;
    if(phase==="running"||phase==="paused") {
      saveRoundLearning(answers);
      finishGeo("abandoned",answers.length,seconds*1000,false);
    }
    completed.current=false;
    setMapViewport(null);
    retained.current="";
    if(integrated) geoRound.current={
      id:"geo:"+(globalThis.crypto?.randomUUID?.() ?? Date.now()+"-"+Math.random().toString(36).slice(2)),
      startedAt:new Date().toISOString(),mode:isMapMode?"map":"text",scope:selection,
      available:activeCountries.length,practice:isPractice,observations:[],incorrect:0,target:null,targetAt:null,paused:false,
      activeMs:0,activeSince:Date.now(),limitMs:limit*1000
    };
    registered.current.clear();
    offered.current.clear();
    missedTargets.current.clear();
    splits.current=[];
    penalties.current=0;
    if(wrongTimer.current!==null) window.clearTimeout(wrongTimer.current);
    wrongTimer.current=null;
    dailyToken.current=null;
    setDailyEligible(false);
    setDailyNotice("");
    const request=++dailyRequest.current;
    const startDate = new Date().toISOString().slice(0, 10);
    setRoundDate(startDate);
    if(selection==="Daily"&&!isPractice)onDailyStart?.(startDate);
    if(selection==="Daily" && !isPractice){
      setDailyPending(true);
      fetch("/api/leaderboard",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"daily-start",mode:"Daily-"+startDate})})
        .then(async response=>{const data=await response.json();if(!response.ok)throw Error(data.error??"Topplisten er utilgjengelig.");return data;})
        .then(data=>{
          if(request!==dailyRequest.current)return;
          dailyToken.current=data.attemptToken;
          setDailyEligible(data.eligible===true);
          setDailyNotice(data.eligible?"Første forsøk · teller på dagens toppliste":"Øvingsforsøk · første forsøk er brukt");
        })
        .catch(()=>{if(request===dailyRequest.current)setDailyNotice("Øvingsforsøk · kunne ikke registrere tellende forsøk");})
        .finally(()=>{if(request===dailyRequest.current)setDailyPending(false);});
    }
    try{
      const pace = selection === "Daily" && !isPractice
        ? readHistory("william-world-quiz-best-v2-Daily-" + startDate + "-pace") : storedPace;
      const saved=parseStored<PaceRound|null>(historyEnabled ? pace : null,null);
      setPaceRound(saved && Array.isArray(saved.splits)?saved:null);
    }catch{setPaceRound(null);}
    setMapReview(null);
    setAnswers([]);
    setGuess("");
    setMessage("");
    setWrongCountryId(null);
    if (isMapMode) {
      const shuffled = [...activeCountries].map((country) => country.id);
      for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
      }
      setMapTargetIds(shuffled);
    } else {
      setMapTargetIds([]);
    }
    setScoreSaved(false);
    setLeaderboardNotice("");
    setSeconds(0);
    setCombo(0);
    setMilestone(null);
    lastAnswerAt.current = null;
    setPenaltySeconds(0);
    setNewRecord(false);
    setPeak(0);
    setStartedAt(Date.now());
    enterRound();
  }

  function openMobileMenu(){
    setConfirmEnd(false);pause();
  }
  function pause() {
    if (phase !== "running" || startedAt === null) return;
    const elapsed = elapsedSeconds(Date.now(),startedAt,penalties.current);
    if(geoRound.current) {
      const g=geoRound.current;
      g.paused=true;
      if(g.activeSince!==null) g.activeMs+=Date.now()-g.activeSince;
      g.activeSince=null;
    }
    setSeconds(Math.min(elapsed, limit));
    elapsedBeforePause.current=Date.now()-startedAt;
    resetCombo();
    if(elapsed>=limit) completeRound(answers,limit); else setPhase("paused");
  }

  function finishRound() {
    if (phase === "paused") { completeRound(answers,seconds); return; }
    if (phase !== "running") return;
    const elapsed = startedAt === null ? seconds : elapsedSeconds(Date.now(),startedAt,penalties.current);
    completeRound(answers,elapsed);
  }

  function resume() {
    if (phase !== "paused") return;
    setConfirmEnd(false);
    if(geoRound.current) geoRound.current.activeSince=Date.now();
    setStartedAt(Date.now() - elapsedBeforePause.current);
    enterRound();
  }


  function chooseDisplayLanguage(language: "no" | "en") {
    writeStored("william-world-quiz-language", language);
  }

  async function saveScore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingScore || !playerName.trim() || !canSubmit || dailyPending) return;
    if (selection === "Daily" && dailyDate !== new Date().toISOString().slice(0,10)) {
      setLeaderboardNotice("Døgnet er over. Resultatet gjelder bare lokalt.");
      return;
    }
    setSavingScore(true);
    setLeaderboardNotice("");
    try {
      const response = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: playerName.trim(), mode: leaderboardMode, attemptToken:dailyToken.current, found: answers.length, total: activeCountries.length, seconds }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kunne ikke lagre resultatet.");
      setLeaderboard(data.entries as LeaderboardEntry[]);
      setScoreSaved(true);
    } catch (error) {
      setLeaderboardNotice(error instanceof Error ? error.message : "Kunne ikke lagre resultatet.");
    } finally {
      setSavingScore(false);
    }
  }
  function countryName(country: (typeof countries)[number]) {
    return displayLanguage === "no" ? country.norwegian : country.english;
  }
  function regionName(region: string) {
    if (displayLanguage === "no") return labels[region] ?? region;
    return region;
  }

  function acceptAnswer(country: (typeof countries)[number]) {
    const now = Date.now();
    if (startedAt === null || registered.current.has(country.id)) return;
    if (now - startedAt + penalties.current*1000 >= limit * 1000) { completeRound(answers,limit); return; }
    registered.current.add(country.id);
    const g=geoRound.current;
    if(g) observe(g,isMapMode
      ? {countryId:country.id,kind:"identified",...(!g.paused && g.targetAt!==null?{responseMs:Math.round(performance.now()-g.targetAt)}:{})}
      : {countryId:country.id,kind:isPractice?"assisted":"recalled"});
    const nextCombo = lastAnswerAt.current !== null && now - lastAnswerAt.current <= 8000 ? combo + 1 : 1;
    lastAnswerAt.current = now;
    setCombo(nextCombo);
    setPeak(previous=>Math.max(previous,nextCombo));
    splits.current.push({id:country.id,at:now-startedAt+penalties.current*1000});
    const nextPercent = (answers.length+1)*100/activeCountries.length;
    const reachedMilestone = [100,75,50,25].find(value => answers.length*100 < activeCountries.length*value && nextPercent >= value);
    if (reachedMilestone) setMilestone(reachedMilestone);
    setAnswers((current) => current.includes(country.id) ? current : [...current, country.id]);
    setMessage("✓ " + countryName(country));
    setGuess("");
    if(answers.length+1===activeCountries.length) completeRound([...answers,country.id],elapsedSeconds(now,startedAt,penalties.current));
  }

  const composing = useRef(false);

  function checkGuess(value: string, explicit: boolean) {
    if (phase !== "running" || composing.current) return;
    if(!integrated&&!compact) {
      const match=findAnswer(activeCountries,value);
      if(!match) { if(explicit && value.trim()) setMessage("Det landet fant jeg ikke. Prøv et annet navn."); }
      else if(registered.current.has(match.id)) {
        if(!explicit && hasCountryContinuation(activeCountries,value,match.id)) return;
        setMessage(countryName(match)+(displayLanguage==="no"?" er allerede med!":" is already in!"));setGuess("");
      } else acceptAnswer(match);
      return;
    }
    const prefix=retained.current;
    if(prefix && !value.startsWith(prefix)) {
      const combined=prefix+value;
      const match=findAnswer(activeCountries,combined);
      if(canExtendAnswer(activeCountries,combined,registered.current) ||
        (compact&&hasCountryContinuation(activeCountries,combined,"")) || (match && !registered.current.has(match.id))) {
        value=combined;setGuess(value);
      } else retained.current="";
    } else if(prefix && value.length>prefix.length &&
      !canExtendAnswer(activeCountries,value,registered.current) &&
      !(compact&&hasCountryContinuation(activeCountries,value,"")) && !findAnswer(activeCountries,value)) {
      value=value.slice(prefix.length).trimStart();retained.current="";setGuess(value);
    }
    const match = findAnswer(activeCountries, value);
    if (!match) {
      if (explicit && value.trim()) setMessage("Det landet fant jeg ikke. Prøv et annet navn.");
      return;
    }
    if (registered.current.has(match.id)) {
      if (!explicit && (canExtendAnswer(activeCountries,value,registered.current) ||
        (compact&&hasCountryContinuation(activeCountries,value,match.id)))) {
        retained.current=value;setMessage(countryName(match)+" er allerede med. Fortsett å skrive for et lengre navn.");return;
      }
      setMessage(countryName(match) + (displayLanguage === "no" ? " er allerede med!" : " is already in!"));
      retained.current="";setGuess("");return;
    }
    acceptAnswer(match);
    if(!explicit && canExtendAnswer(activeCountries,value,registered.current)) {
      retained.current=value;setGuess("");
    } else retained.current="";
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    checkGuess(guess, true);
    inputRef.current?.focus();
  }

  function chooseGameMode(mode: "type" | "map") {
    if (phase === "running" || phase === "paused") return;
    setGameMode(mode);
    setMapViewport(null);
    setPracticeCountries(null);
    if (mode === "map") setSelection("World");
    setAnswers([]);
    setMapTargetIds([]);
    setGuess("");
    setMessage("");
    setSeconds(0);
    setPhase("ready");
  }

  function chooseMapCountry(countryId: string | null) {
    if (phase !== "running" || !isMapMode || !currentMapTarget) return;
    if (!countryId) {
      setMessage(displayLanguage === "no" ? "Du trykket på havet. Velg et land på kartet." : "That was water. Tap a country on the map.");
      return;
    }
    const chosen = activeCountries.find((country) => country.id === countryId);
    if (!chosen) {
      setMessage(displayLanguage === "no" ? "Dette landet er ikke med i runden." : "That country is not part of this round.");
      return;
    }
    if (countryId === currentMapTarget.id) {
      setWrongCountryId(null);
      acceptAnswer(chosen);
      return;
    }
    resetCombo();
    if(geoRound.current) {
      geoRound.current.incorrect++;
      observe(geoRound.current,{countryId:currentMapTarget.id,kind:"incorrect",selectedId:countryId});
    }
    missedTargets.current.add(currentMapTarget.id);
    penalties.current+=2;
    setPenaltySeconds(penalties.current);
    const elapsed=Math.min(limit,elapsedSeconds(Date.now(),startedAt??Date.now(),penalties.current));
    setSeconds(elapsed);
    if(elapsed>=limit)completeRound(answers,limit);
    setWrongCountryId(countryId);
    if(wrongTimer.current!==null) window.clearTimeout(wrongTimer.current);
    wrongTimer.current=window.setTimeout(() => {
      setWrongCountryId(null);
      wrongTimer.current=null;
    }, 900);
    const chosenName = countryName(chosen);
    setMessage(displayLanguage === "no" ? `−2 sek · du valgte ${chosenName}. Prøv igjen.` : `−2 sec · you chose ${chosenName}. Try again.`);
  }

  function pickContinent(id: string) {
    if (phase === "running" || phase === "paused") return;
    setPracticeCountries(null);
    setMapViewport(null);
    setSelection(id);
    setAnswers([]);
    setSeconds(0);
    setMessage("");
    setPhase("ready");
  }

  const dailyStatus = expired ? "Døgnet er over. Runden gjelder bare lokalt for " + dailyDate + "." : dailyNotice;
  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");
  const progressLabel = phase === "paused" ? "Pauset — tiden står stille." : phase === "finished" ? (isMapMode ? `Du fant ${answers.length} av ${activeCountries.length} land.` : percent === 100 ? (newRecord ? "Ny rekord! Hele utfordringen er din." : "Hele utfordringen er din.") : `Du manglet ${activeCountries.length - answers.length} land.`) : isMapMode ? "Trykk på mållandet på kartet." : "Skriv navn på norsk eller engelsk.";
  const currentResult=integrated && phase==="finished" ? lastGeo.current : null;
  const earlier=currentResult?.recordEligible ? comparableRounds(previousRounds??[],currentResult) : [];
  const previousBest=earlier.reduce<GeoRound|null>((best,r)=>!best || r.correct>best.correct ||
    r.correct===best.correct && r.state==="complete" && r.durationMs<best.durationMs ? r : best,null);
  const displayRecord=integrated
    ? Boolean(currentResult?.recordEligible && previousBest && (currentResult.correct>previousBest.correct ||
      currentResult.state==="complete" && previousBest.state==="complete" && currentResult.durationMs<previousBest.durationMs))
    : newRecord;

  return (
    <div ref={gameRoot} className={"atlas"+(integrated?" geo-quiz":"")+
      (integrated&&phase==="running"?" geo-playing":"")+
      (phase==="running"?" geo-mobile-playing":phase==="paused"?" geo-mobile-paused":"")} data-theme={theme}>
      <section className="quiz wrap">
        {showArcadeLink && <nav aria-label="Spillplattform" className="mb-3">
          <Link href="/spill/arkade" prefetch={false} className="inline-flex min-h-10 items-center rounded border border-rule px-3 text-sm font-semibold text-rust hover:border-ink">← Til Arkade</Link>
        </nav>}
        <div className={phase === "running" || phase === "paused" ? "sr-only" : "game-intro"}>
          <Globe />
          <div>
            <h1>Land <em>for land</em></h1>
            <p>{isMapMode ? "Finn landet som vises på skjermen. Zoom inn for å se små land." : "Hvor mange land husker du? Skriv svarene på norsk eller engelsk. Riktige svar registreres automatisk."}</p>
          </div>
        </div>
        <div className={phase === "running" || phase === "paused" ? "hidden" : "settings"}>
          <div>
            <div className="challenge">
              <div><p className="text-xs tracking-wide text-muted">Din utfordring</p><p className="subhead">{isMapMode ? "Finn landet på kartet" : isPractice ? "Øvingsrunde" : selection === "Daily" ? "Dagens utfordring" : selection === "World" ? "Hele verden" : continents.find((item) => item.id === selection)?.norwegian}</p><p className="mt-1 text-sm text-muted">{activeCountries.length} land · {isMapMode ? "60 sekunder" : selection === "Daily" ? "90 sekunder" : selection === "World" ? "15 minutter" : "6 minutter"}</p>{selection === "Daily" && <p className="mt-2 inline-flex items-center gap-1.5 border border-ink bg-sage px-2 py-1 text-xs text-ink"><span aria-hidden="true">✦</span>{integrated ? ((platformStreak??0)>0 ? "Dagsrekke · "+platformStreak : "Spill dagens utfordring for å starte") :
          dailyStreak > 0 ? dailyStreak + (dailyStreak === 1 ? " dag på rad" : " dager på rad") : "Spill dagens utfordring for å starte"}</p>}</div>
              <div className="text-right"><p className="text-xs tracking-wide text-muted">Personlig rekord</p><p className="mt-2 whitespace-nowrap text-lg sm:text-2xl tabular-nums text-rust">{bestCount !== null ? bestCount+" land" : best === null ? "—" : `${best}%`}</p>{best === 100 && bestTime !== null && <p className="mt-1 text-xs text-muted">Raskeste tid · {formatDuration(bestTime)}</p>}</div>
            </div>
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-rule pt-4">
              <span className="text-xs tracking-wide text-muted">Vis land som</span>
              <div role="group" aria-label="Språk på landnavn" className="flex border border-rule">
                <button type="button" onClick={() => chooseDisplayLanguage("no")} aria-pressed={displayLanguage === "no"} className={"px-3 py-1.5 text-xs font-semibold transition " + (displayLanguage === "no" ? "bg-ink text-paper" : "text-muted hover:text-ink")}>Norsk</button>
                <button type="button" onClick={() => chooseDisplayLanguage("en")} aria-pressed={displayLanguage === "en"} className={"px-3 py-1.5 text-xs font-semibold transition " + (displayLanguage === "en" ? "bg-ink text-paper" : "text-muted hover:text-ink")}>English</button>
              </div>
            </div>
            {!integrated && <div className="mt-4 border-t border-rule pt-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p id="history-label" className="text-sm font-semibold">Husk resultatene mine</p>
                  <p id="history-description" className="mt-1 text-xs text-muted">Lagre personlige rekorder, spillhistorikk og øvingsstatistikk på denne enheten.</p>
                </div>
                <button type="button" role="switch" aria-checked={historyEnabled} aria-labelledby="history-label" aria-describedby="history-description"
                  onClick={() => { setHistoryEnabled(!historyEnabled); if (historyEnabled) setPaceRound(null); setHistoryNotice(""); }}
                  className={`relative inline-flex h-11 w-14 shrink-0 items-center justify-center rounded focus-visible:outline focus-visible:outline-2 ${historyEnabled ? "text-ink" : "text-muted"}`}>
                  <span aria-hidden="true" className={`relative h-6 w-11 rounded-full border ${historyEnabled ? "border-ink bg-ink" : "border-rule bg-panel"}`}>
                    <span className={`absolute top-0.5 h-4 w-4 rounded-full ${historyEnabled ? "right-0.5 bg-paper" : "left-0.5 bg-muted"}`} />
                  </span>
                </button>
              </div>
              {confirmDelete ? <div className="mt-2" role="group" aria-label="Bekreft sletting av spillhistorikk">
                <p className="text-xs">{integrated ? "Slette de eldre quizrekordene og øvingsdataene? Detaljert geografihistorikk slettes separat. Dette kan ikke angres." : "Slette all lagret spillhistorikk på denne enheten? Dette kan ikke angres."}</p>
                <button type="button" className="mr-3 min-h-11 text-xs underline" onClick={() => {
                  const success = deleteHistory();
                  setPaceRound(null); setConfirmDelete(false);
                  setHistoryNotice(success ? "Spillhistorikken er slettet." : "Kunne ikke slette all spillhistorikk.");
                }}>Ja, slett spillhistorikk</button>
                <button type="button" className="min-h-11 text-xs underline" onClick={() => setConfirmDelete(false)}>Avbryt</button>
              </div> : <button type="button" className="min-h-11 text-xs text-muted underline" onClick={() => { setConfirmDelete(true); setHistoryNotice(""); }}>{integrated?"Slett eldre rekorder og øvingsdata":"Slett lagret spillhistorikk"}</button>}
              <p role="status" className="text-xs text-muted">{historyNotice}</p>
            </div>}
            {!integrated && selection==="Daily" && !isMapMode && <p className="mt-3 text-xs text-muted">Første start per nettleser og UTC-døgn teller på topplisten. Senere forsøk er øving. Ved start lagres en nettleser-ID i en informasjonskapsel til neste UTC-midnatt og forsøket på serveren i 48 timer. Innsending stenger ved UTC-midnatt.</p>}
            <div className="mode-choice" role="group" aria-label="Velg spillmodus">
              <button type="button" onClick={() => chooseGameMode("type")} aria-pressed={!isMapMode} disabled={phase === "running" || phase === "paused"} className={`relative min-h-20 overflow-hidden border px-3 py-2.5 text-left transition ${!isMapMode ? "border-ink bg-sage text-ink" : "border-rule bg-panel text-muted hover:border-rule"} disabled:opacity-45`}>
                <span aria-hidden="true" className={`hidden lg:block absolute right-3 top-2 text-lg ${!isMapMode ? "text-rust" : "text-muted"}`}>⌨</span><span className="block text-xs font-semibold">Skriv land</span><span className="mt-1 block text-xs text-muted">Norsk eller engelsk</span>
              </button>
              <button type="button" onClick={() => chooseGameMode("map")} aria-pressed={isMapMode} disabled={phase === "running" || phase === "paused"} className={`relative min-h-20 overflow-hidden border px-3 py-2.5 text-left transition ${isMapMode ? "border-ink bg-sage text-ink" : "border-rule bg-panel text-muted hover:border-rule"} disabled:opacity-45`}>
                <span aria-hidden="true" className={`hidden lg:block absolute right-3 top-2 text-lg ${isMapMode ? "text-rust" : "text-muted"}`}>◎</span><span className="block text-xs font-semibold">Finn landet på kartet</span><span className="mt-1 block text-xs text-muted">60 sekunder · hele verden</span>
              </button>
            </div>
            {isMapMode ? <p className="mt-3 border-t border-rule pt-3 text-xs text-muted">Ett land om gangen. Feil land trekker 2 sekunder. Hopp over for å komme tilbake senere.</p> : <div className="regions">
              <button onClick={() => pickContinent("Daily")} disabled={phase === "running" || phase === "paused"} aria-pressed={selection === "Daily"} className={`rounded-md border px-1 py-2 text-xs transition ${selection === "Daily" ? "border-ink bg-ink text-paper" : "border-rule bg-panel text-muted hover:border-rule hover:text-ink"} disabled:opacity-40`}><span className="mr-1.5" aria-hidden="true">✦</span>Dagens utfordring</button>
              {continents.map((item) => <button key={item.id} onClick={() => pickContinent(item.id)} disabled={phase === "running" || phase === "paused"} aria-pressed={selection === item.id} className={`rounded-md border px-1 py-2 text-xs transition ${selection === item.id ? "border-ink bg-ink text-paper" : "border-rule bg-panel text-muted hover:border-rule hover:text-ink"} disabled:opacity-40`}>
                <span className="mr-1.5" aria-hidden="true">{item.symbol}</span>{item.norwegian}
              </button>)}
            </div>}
          </div>
        </div>

        {(phase==="ready"||phase==="finished") && worstCountries.length>0 && <div className="my-4 rounded-lg border border-rule bg-panel p-4">
          <p className="text-sm">Land du ofte mangler · basert på rundene dine på denne enheten</p>
          <button type="button" onClick={()=>{setGameMode("type");setSelection("World");setPracticeCountries(worstCountries);setAnswers([]);setGuess("");setMessage("");setSeconds(0);setMapReview(null);setPhase("ready");requestAnimationFrame(()=>boardRef.current?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",block:"start"}));}} className="mt-2 min-h-10 rounded border border-ink px-3 text-sm text-rust">Øv på de {worstCountries.length} vanskeligste ↗</button>
        </div>}
        <section id="spillbrett" ref={boardRef} aria-label="Spillbrett" className="board scroll-mt-3">
          {phase === "running" ? (
            <div className="hud sticky top-0 z-30 border-y border-rule bg-paper px-3 py-2 sm:border sm:px-5 sm:py-3">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs tabular-nums">
                <span className="tabular-nums"><strong className="text-base">{answers.length}</strong> / {activeCountries.length} · {percent}%</span>
                <span role="status" aria-label="Tempo mot personlig rekord" className={paceDelta === null ? "hidden sm:inline" : "text-xs"} style={{color:paceDelta===null?undefined:paceDelta>=0?"var(--sea)":"var(--rust)"}}>{paceDelta===null?"Sett et referansetempo":(paceDelta>0?"+":"")+paceDelta+" mot rekord"}</span>
                {combo >= 3 && <strong key={combo} className="motion-safe:animate-[pop_.2s_ease-out] text-rust">✦ {combo} på rad</strong>}
                {milestone && <strong className="motion-safe:animate-[milestone-pop_.35s_ease-out] text-rust">{milestone}%!</strong>}
                <span className="hidden sm:inline">{isMapMode ? "Neste mål · " + Math.min(activeCountries.length, (Math.floor(answers.length/5)+1)*5) + " land" : countriesToMilestone + " land til " + nextMilestone + "%"}</span>
                <strong role="timer" className={remaining <= 10 ? "tabular-nums text-xl text-rust" : "tabular-nums text-xl"}>{minutes}:{secs}</strong>
                {integrated && <div className="geo-desktop-control"><GeographySettingsLink/></div>}
                <button type="button" className="geo-mobile-control geo-icon-control" aria-label="Pause"
                  onClick={openMobileMenu}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>
                </svg></button>
              </div>
              <div className="my-1.5 flex items-center gap-2 sm:gap-4">
                {isMapMode ? (
                  <div className="min-w-0 flex-1" aria-live="polite">
                    {currentMapTarget && <><span className="block text-xs uppercase tracking-widest text-muted">{regionName(currentMapTarget.continent)}</span>
                      <strong key={currentMapTarget.id} className="block text-base leading-tight motion-safe:animate-[target-arrive_.2s_ease-out] sm:text-2xl">{countryName(currentMapTarget)}</strong></>}
                  </div>
                ) : (
                  <AnswerContainer compact={compact} onSubmit={submit}>
                    {(() => {
                      const search=!compact||inputVariant==="b"||inputVariant==="d";
                      const isolated=compact&&(inputVariant==="c"||inputVariant==="d");
                      const field=<>
                    <label htmlFor={compact?"game-entry":"quiz-answer"} className="sr-only">{compact?"Svar i geografispillet":"Skriv et land"}</label>
                    <input ref={inputRef} id={compact?"game-entry":"quiz-answer"} name={compact?undefined:"quiz-answer"} type={search?"search":"text"} inputMode={search?"search":"text"} lang={compact?"nb":undefined}
                      enterKeyHint="done" autoComplete="off" autoCorrect={compact?"on":"off"} autoCapitalize="none" spellCheck={compact} value={guess} onCompositionStart={()=>{composing.current=true;}}
                      onKeyDown={event=>{
                        if(isolated&&event.key==="Escape"){event.preventDefault();event.stopPropagation();pause();}
                        if(compact&&event.key==="Enter"&&!event.nativeEvent.isComposing){event.preventDefault();checkGuess(guess,true);}
                      }}
                      onCompositionEnd={event=>{composing.current=false;setGuess(event.currentTarget.value);checkGuess(event.currentTarget.value,false);}}
                      onChange={event=>{setGuess(event.target.value);checkGuess(event.target.value,false);}} placeholder={compact?"Skriv svar":"Norge / Norway"} className="min-w-0 w-full rounded-md border border-rule bg-panel px-3 py-2 text-base focus:border-ink"/>
                      </>;
                      return isolated?<IsolatedAnswer inputRef={inputRef}>{field}</IsolatedAnswer>:field;
                    })()}
                    {compact&&<button type="button" className="geo-clear-answer" aria-label="Tøm svarfelt"
                      onMouseDown={e=>e.preventDefault()} onClick={()=>{retained.current="";setGuess("");inputRef.current?.focus({preventScroll:true});}}>×</button>}
                  </AnswerContainer>
                )}
                {isMapMode && answers.length + 1 < activeCountries.length && <button type="button" onClick={skipTarget} className="geo-map-skip min-h-10 shrink-0 px-1 text-xs underline underline-offset-4">Hopp over</button>}
                <button type="button" disabled={dailyPending} onClick={start} aria-label="Start på nytt" title="Start på nytt" className="geo-desktop-control min-h-10 shrink-0 rounded-md border border-rule px-2 text-xs">↻ <span className="hidden sm:inline">Start på nytt</span></button>
                <button type="button" onClick={pause} className="geo-desktop-control min-h-10 shrink-0 rounded-md border border-rule px-2 text-xs sm:px-5">Pause</button>
              </div>
              <div className="geo-desktop-feedback flex min-h-8 items-center justify-between gap-2 text-xs">
                <p role="status" aria-atomic="true" className={wrongCountryId || message.startsWith("Det landet") ? "text-rust" : "text-sea"}>{message || progressLabel}</p>
                <button type="button" onClick={finishRound} className="min-h-8 shrink-0 underline underline-offset-4">Avslutt runden</button>
              </div>
              {selection==="Daily" && !isPractice && <p className="py-1 text-xs">{dailyPending?"Registrerer dagens forsøk…":dailyStatus}</p>}
              <div role="progressbar" aria-label="Land funnet" aria-valuenow={percent} className="absolute inset-x-0 bottom-0 h-1 bg-sage"><div className="h-full bg-ink motion-safe:transition-all" style={{width: percent+"%"}}/></div>
            </div>
          ) : (
            <div className={"geo-standard-pause mx-3 grid gap-3 sm:mx-0"+(compact&&phase==="paused"?" hidden":"")}>
              {phase === "finished" && <section role="status" className="round-summary" tabIndex={-1}>
                <p className="text-xs uppercase tracking-widest text-rust">
                  {integrated && (displayRecord || answers.length===activeCountries.length) && <span className="geo-result-mark" aria-hidden="true">✓<SuccessBurst tier={displayRecord || selection==="World"?2:1}/></span>}
                  {displayRecord ? "Ny personlig rekord!" : answers.length===activeCountries.length ? "Alle land funnet!" : "Runden er over"}</p>
                <h2 className="subhead my-2">{answers.length} av {activeCountries.length} land · {percent}%</h2>
                <p className="text-sm">Tid {formatDuration(seconds)} · Beste serie {peak} · Tidsstraff {penaltySeconds} sek · {activeCountries.length-answers.length} igjen</p>
                {integrated && <p className="text-sm">{isPractice ? "Øvingsrunde" : percent===100 ? "Fullført runde" : remaining===0 ? "Tiden er ute" : "Avsluttet runde"} · {penaltySeconds/2} feilvalg</p>}
                {currentResult && previousBest && <p className="text-sm">Mot beste sammenlignbare runde · {currentResult.correct-previousBest.correct>0?"+":""}{currentResult.correct-previousBest.correct} land
                  {currentResult.state==="complete" && previousBest.state==="complete" && <> · {Math.abs(Math.round((currentResult.durationMs-previousBest.durationMs)/1000))} sek {currentResult.durationMs<=previousBest.durationMs?"raskere":"langsommere"}</>}</p>}
                {!isPractice && canSubmit && <a className="mt-3 inline-block text-sm underline underline-offset-4" href="#resultat">Legg inn resultat på topplisten ↓</a>}
              </section>}
              {phase==="finished" && <p className="text-xs text-muted">Enter starter en ny runde · Esc pauser eller fortsetter</p>}
              {phase === "paused" && <p>Runden er pauset · {minutes}:{secs} igjen · {answers.length} funnet</p>}
              {isPractice && phase === "ready" && <section aria-label="Land i øvingsrunden" className="rounded-lg border border-ink bg-panel p-4">
                <h2 className="text-base font-semibold text-rust">Se landene før du starter</h2>
                <p className="mt-1 text-sm text-muted">Landnavnene skjules når du starter runden.</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {activeCountries.map(country => <li key={country.id} className="rounded border border-rule bg-panel px-3 py-2 text-sm">{countryName(country)}</li>)}
                </ul>
              </section>}
              {isMapMode && mapStatus !== "ready" && <p id="map-load-state" tabIndex={-1} role="status" className="text-sm">
                {mapStatus === "loading" ? "Laster kartet. Klokken venter." : <>Kartet er utilgjengelig. <a className="underline" href="#retry-atlas">Gå til nytt forsøk</a> eller velg «Skriv land».</>}
              </p>}
              <button type="button" disabled={!activeCountries.length || (isMapMode && mapStatus !== "ready") || dailyPending} onClick={phase === "paused" ? resume : start} className="w-full rounded-lg bg-ink px-5 py-4 text-base font-semibold text-paper transition enabled:hover:bg-rust disabled:opacity-60">{phase === "ready" ? "Start quizzen" : phase === "paused" ? "Fortsett runden" : "Én runde til"} ↗</button>
              {phase === "paused" && <button onClick={finishRound} className="py-2 text-sm underline">Avslutt runden</button>}
              {integrated && phase==="finished" && <div className="gp-actions">
                <button type="button" className="gp-secondary" onClick={()=>{setPhase("ready");setPracticeCountries(null);setAnswers([]);setSeconds(0);}}>{isMapMode?"Velg spillmodus":"Velg ny region"}</button>
                <Link className="gp-secondary" href="/spill/min-profil#land-for-land-statistikk" prefetch={false}>Se statistikk</Link>
                <Link className="gp-secondary" href="/spill/arkade" prefetch={false}>Til Arkade</Link>
              </div>}
              {phase === "finished" && !isPractice && !isMapMode && percent < 100 && <button onClick={practiceMissing} className="rounded-lg border border-rule py-3 text-sm">Øv på de {activeCountries.length-answers.length} du manglet ↗</button>}
              {integrated && phase==="finished" && isMapMode && missedTargets.current.size>0 && <button type="button" onClick={practiceMapMisses} className="gp-secondary">Øv på land du bommet på eller hoppet over ↗</button>}
            </div>
          )}
            {compact&&phase==="paused"&&<MobileGameMenu active={activeCountries} found={found} timeLabel={minutes+":"+secs}
            confirm={confirmEnd} setConfirm={setConfirmEnd} onResume={resume} onEnd={finishRound} onRestart={start}
            onMap={type=>{setMobileCommand({type,sequence:++commandSequence.current});resume();}}
            language={displayLanguage} onLanguage={chooseDisplayLanguage}
            settingsHref={integrated?"/spill/min-profil#innstillinger":undefined}/>}
            <div id="quiz-review-map" className="scroll-mt-3">
              {compact&&phase==="running"&&message&&<p key={message} className="geo-mobile-feedback" role="status" aria-atomic="true">{message}</p>}
              <WorldMap compact={compact&&(phase==="running"||phase==="paused")} mobileCommand={mobileCommand} status={mapStatus} onStatus={setMapStatus} focusRequest={phase === "finished" ? mapReview : null} reveal={phase === "finished"} activeCountries={activeCountries} found={found} language={displayLanguage} scope={((phase==="running" || phase==="paused") && mapViewport) || (isMapMode && phase !== "finished" && currentMapTarget ? currentMapTarget.continent : selection === "World" || selection === "Daily" ? "World" : selection)} theme={theme} onCountrySelect={isMapMode && phase === "running" ? chooseMapCountry : undefined} incorrectCountryId={wrongCountryId}
              onNavigate={integrated && phase==="running" && selection==="World" && !isPractice ? (scope,pointer)=>{
                setMapViewport(scope);
                if(pointer && !isMapMode) inputRef.current?.focus({preventScroll:true});
              } : undefined}/></div>
            {phase === "finished" && <p className="mx-3 mt-3 text-sm text-muted">Trykk på et landnavn nedenfor for å se hvor det ligger på kartet.</p>}
            {((!integrated&&(!compact||phase!=="running"&&phase!=="paused")) || phase==="finished") && <>
            <h2 className="sr-only">Land etter verdensdel</h2>
            <div className="mx-3 sm:mx-0 mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(selection === "World" || selection === "Daily" ? continents.slice(1) : continents.filter((item) => item.id === selection)).map((continent) => {
                const list = activeCountries.filter((country) => selection === "World" || selection === "Daily" ? country.continent === continent.id : isInContinent(country, continent.id));
                const count = list.filter((country) => found.has(country.id)).length;
                if (!list.length) return null;
                return <section key={continent.id} className="rounded-lg border border-rule bg-panel p-3">
                  <div className="mb-3 flex items-center justify-between"><h3 className="text-xs tracking-wide text-rust">{regionName(continent.id)} {count === list.length && "✓"}</h3><span className="tabular-nums text-xs text-muted">{count}/{list.length}</span></div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((country) => phase === "finished" ? <button key={country.id} type="button" onClick={()=>reviewCountry(country.id)} aria-pressed={mapReview?.id===country.id} aria-label={countryName(country)+" · vis på kartet"} className={"min-h-9 rounded border px-2 py-1 text-xs underline decoration-dotted underline-offset-4 hover:brightness-125 focus-visible:outline focus-visible:outline-2 " + (mapReview?.id===country.id ? "border-sea bg-sea text-paper" : found.has(country.id) ? "border-ink bg-sage text-ink" : "border-rule bg-panel text-rust")}>{countryName(country)}</button> : found.has(country.id) ? <span key={country.id} className="animate-[pop_.22s_ease-out] border border-ink bg-sage px-2 py-1 text-xs text-ink">{countryName(country)}</span> : <span key={country.id} aria-hidden="true" className="h-[22px] min-w-7 border border-rule bg-panel px-2 py-1 text-xs text-transparent">•••</span>)}
                  </div>
                </section>;
              })}
            </div></>}
        </section>
        {phase==="finished" && selection==="Daily" && !isPractice && !canSubmit && <p className="mt-4 rounded-lg border border-rule p-4 text-sm">{dailyPending?"Kontrollerer om forsøket teller…":dailyStatus}</p>}
        {phase === "finished" && isPractice && <section className="mt-5 border border-ink bg-panel p-5 sm:p-7"><p className="text-xs tracking-wide text-rust">Øvingsrunde ferdig</p><h2 className="mt-2 text-2xl font-medium">{answers.length === activeCountries.length ? "Nå sitter de!" : `Du lærte ${answers.length} av ${activeCountries.length} land.`}</h2><p className="mt-1 text-sm text-muted">Ta en ny runde når du vil teste hele kartet igjen.</p></section>}
        {phase === "finished" && !isPractice && canSubmit && <section id="resultat" className="relative mt-5 overflow-hidden border border-rule bg-panel p-5 sm:p-7">
          {!integrated && percent === 100 && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-44 overflow-hidden motion-reduce:hidden">{Array.from({ length: 28 }, (_, index) => <span key={index} className="motion-safe:animate-[confetti-fall_1.35s_ease-out_forwards] absolute top-0 h-2 w-1.5 rounded-sm opacity-0" style={{ left: `${(index * 37) % 97}%`, animationDelay: `${(index % 7) * 35}ms`, backgroundColor: ["#49735a", "#d7754d", "#e6b664", "#849976"][index % 4] }} />)}</div>}
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
            <div><p className="text-xs tracking-wide text-rust">Global toppliste · {isMapMode ? "Finn landet på kartet · 60 sekunder" : selection === "Daily" ? "Dagens utfordring" : selection === "World" ? "Hele verden" : continents.find((item) => item.id === selection)?.norwegian}</p><h2 className="subhead mt-2">Sett navnet ditt på kartet.</h2><p className="mt-1 text-xs text-muted">Frivillig deling. Bruk et kallenavn. Ved å velge «Legg til resultat» samtykker du til offentlig visning av kallenavn, spillmodus, resultat og tidspunkt i opptil 12 måneder. Bruk et kallenavn uten personopplysninger. Kontakt eieren for å trekke samtykket tilbake og få resultatet slettet tidligere.</p></div>
            <span className="tabular-nums text-3xl text-rust">{percent}%</span>
          </div>
          <form onSubmit={saveScore} className="mt-5 flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="leaderboard-name">Navn på topplisten</label>
            <input id="leaderboard-name" maxLength={24} value={playerName} onChange={(event) => setPlayerName(event.target.value)} placeholder="Velg et kallenavn" className="min-w-0 flex-1 border border-rule bg-panel px-3 py-3 text-sm placeholder:text-muted focus:border-ink"/>
            <button type="submit" disabled={savingScore || scoreSaved || dailyPending || !playerName.trim()} className="bg-ink px-5 py-3 text-sm font-semibold text-paper disabled:opacity-40">{scoreSaved ? "Resultat lagt til ✓" : savingScore ? "Lagrer…" : "Legg til resultat"}</button>
          </form>
          {leaderboardNotice && <p role="status" className="mt-3 text-xs text-rust">{leaderboardNotice}</p>}
          <div className="mt-6 border-t border-rule">
            {leaderboardLoading ? <p className="py-5 text-sm text-muted" role="status">Laster topplisten…</p> : leaderboard.length ? leaderboard.slice(0, 20).map((entry, index) => <div key={entry.name + entry.createdAt + index} className="grid grid-cols-[30px_1fr_auto] items-center gap-3 border-b border-rule py-3 text-sm"><span className="tabular-nums text-muted">{String(index + 1).padStart(2, "0")}</span><span className="truncate">{entry.name}<small className="ml-2 text-xs text-muted">{entry.found}/{entry.total} land{entry.percent === 100 ? ` · ${formatDuration(entry.seconds)}` : ""}</small></span><span className="tabular-nums tabular-nums text-rust">{entry.percent}%</span></div>) : !leaderboardNotice && <p className="py-5 text-sm text-muted">Ingen resultater ennå. Bli den første på lista!</p>}
          </div>
        </section>}
      </section>
    </div>
  );
}
