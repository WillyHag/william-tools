"use client";

import { flushSync } from "react-dom";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { continents, countries, isInContinent } from "../lib/countries";
import WorldMap from "./world-map";

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
const labels: Record<string, string> = { "Africa": "AFRIKA", "Asia": "ASIA", "Europe": "EUROPA", "North America": "NORD-AMERIKA", "South America": "SØR-AMERIKA", "Oceania": "OSEANIA" };
type Split = { id: string; at: number };
type PaceRound = { splits: Split[]; seconds: number };
type MissStats = Record<string, { misses: number; rounds: number }>;
type LeaderboardEntry = { name: string; mode: string; found: number; total: number; percent: number; seconds: number; createdAt: string };

export default function WorldQuiz() {
  const splits=useRef<Split[]>([]);
  const penalties=useRef(0);
  const missedTargets=useRef(new Set<string>());
  const completed=useRef(false);
  const offered=useRef(new Set<string>());
  const [paceRound,setPaceRound]=useState<PaceRound|null>(null);
  const [missStats,setMissStats]=useState<MissStats>({});
  const [dailyEligible,setDailyEligible]=useState(false);
  const [dailyPending,setDailyPending]=useState(false);
  const [dailyNotice,setDailyNotice]=useState("");
  const dailyToken=useRef<string|null>(null);
  const dailyRequest=useRef(0);
  const [selection, setSelection] = useState<string>("World");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [gameMode, setGameMode] = useState<"type" | "map">("type");
  const [mapTargetIds, setMapTargetIds] = useState<string[]>([]);
  const [wrongCountryId, setWrongCountryId] = useState<string | null>(null);
  const [dailyDate, setDailyDate] = useState("");
  const [practiceCountries, setPracticeCountries] = useState<typeof countries | null>(null);
  const [phase, setPhase] = useState<"ready" | "running" | "paused" | "finished">("ready");
  const [displayLanguage, setDisplayLanguage] = useState<"no" | "en">("no");
  const [answers, setAnswers] = useState<string[]>([]);
  const [mapReview,setMapReview]=useState<{id:string;sequence:number}|null>(null);
  const [guess, setGuess] = useState("");
  const [message, setMessage] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [bestCount,setBestCount]=useState<number|null>(null);
  const [best, setBest] = useState<number | null>(null);
  const [bestTime, setBestTime] = useState<number | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  const [combo, setCombo] = useState(0);
  const [milestone, setMilestone] = useState<number | null>(null);
  const [dailyStreak, setDailyStreak] = useState(0);
  const [playerName, setPlayerName] = useState("");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardNotice, setLeaderboardNotice] = useState("");
  const [savingScore, setSavingScore] = useState(false);
  const [scoreSaved, setScoreSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [peak,setPeak] = useState(0);
  const elapsedBeforePause = useRef(0);
  const boardRef = useRef<HTMLElement>(null);
  const lastAnswerAt = useRef<number | null>(null);
  const finishTimeRef = useRef<number | null>(null);

  useEffect(() => setDailyDate(new Date().toISOString().slice(0, 10)), []);
  useEffect(() => {
    if (!dailyDate) return;
    try {
      const saved = JSON.parse(window.localStorage.getItem("william-world-quiz-daily-streak-v1") || "{}") as { lastDate?: string; streak?: number };
      setDailyStreak(saved.lastDate && [0,86400000].includes(Date.parse(dailyDate)-Date.parse(saved.lastDate)) && Number.isInteger(saved.streak) ? Math.max(0, saved.streak ?? 0) : 0);
    } catch {
      setDailyStreak(0);
    }
  }, [dailyDate]);
  useEffect(() => {
    if (phase !== "finished" || selection !== "Daily" || practiceCountries || !answers.length || !dailyDate) return;
    let saved: { lastDate?: string; streak?: number } = {};
    try {
      saved = JSON.parse(window.localStorage.getItem("william-world-quiz-daily-streak-v1") || "{}") as { lastDate?: string; streak?: number };
    } catch {
      saved = {};
    }
    if (saved.lastDate === dailyDate) {
      setDailyStreak(saved.streak ?? 1);
      return;
    }
    const yesterdayDate = new Date(dailyDate + "T00:00:00.000Z");
    yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
    const nextStreak = saved.lastDate === yesterdayDate.toISOString().slice(0, 10) ? (saved.streak ?? 0) + 1 : 1;
    window.localStorage.setItem("william-world-quiz-daily-streak-v1", JSON.stringify({ lastDate: dailyDate, streak: nextStreak }));
    setDailyStreak(nextStreak);
  }, [phase, selection, dailyDate, practiceCountries, answers.length]);
  useEffect(() => {
    if (milestone === null) return;
    const timeout = window.setTimeout(() => setMilestone(null), 1800);
    return () => window.clearTimeout(timeout);
  }, [milestone]);
  useEffect(() => {
    if (window.localStorage.getItem("william-world-quiz-theme") === "light") setTheme("light");
  }, []);
  useEffect(() => {
    if (window.localStorage.getItem("william-world-quiz-language") === "en") setDisplayLanguage("en");
  }, []);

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

  const paceDelta=paceRound?answers.length-paceRound.splits.filter(split=>split.at<=seconds*1000).length:null;
  const worstCountries=useMemo(()=>countries.filter(country=>(missStats[country.id]?.misses??0)>0)
    .sort((a,b)=>(missStats[b.id]?.misses??0)-(missStats[a.id]?.misses??0) || a.id.localeCompare(b.id)).slice(0,10),[missStats]);
  useEffect(()=>{
    try{const saved=JSON.parse(localStorage.getItem("william-quiz-misses-v1")??"{}");if(saved&&typeof saved==="object")setMissStats(saved);}catch{}
  },[]);
  useEffect(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem(bestKey+"-pace")??"null");
      setPaceRound(saved && Array.isArray(saved.splits) && saved.splits.every((s:Split)=>typeof s.id==="string"&&Number.isFinite(s.at)) && Number.isFinite(saved.seconds)?saved:null);
    }catch{setPaceRound(null);}
  },[bestKey]);
  useEffect(()=>{if(phase==="running" && currentMapTarget)offered.current.add(currentMapTarget.id);},[phase,currentMapTarget]);
  function saveRoundLearning(){
    if(completed.current)return;
    completed.current=true;
    const candidates=isMapMode?activeCountries.filter(country=>offered.current.has(country.id)):activeCountries;
    if(!candidates.length)return;
    let stats:MissStats={};
    try{stats=JSON.parse(localStorage.getItem("william-quiz-misses-v1")??"{}")??{};}catch{}
    for(const country of candidates){
      const previous=stats[country.id];
      stats[country.id]={misses:(Number(previous?.misses)||0)+(answers.includes(country.id)&&!missedTargets.current.has(country.id)?0:1),rounds:(Number(previous?.rounds)||0)+1};
    }
    localStorage.setItem("william-quiz-misses-v1",JSON.stringify(stats));
    setMissStats(stats);
  }
  useEffect(()=>{
    if(phase!=="finished")return;
    saveRoundLearning();
    const round={splits:[...splits.current],seconds:finishTimeRef.current??seconds};
    if(round.splits.length && (!paceRound || round.splits.length>paceRound.splits.length ||
      (round.splits.length===paceRound.splits.length&&round.seconds<paceRound.seconds))){
      localStorage.setItem(bestKey+"-pace",JSON.stringify(round));
    }
  },[phase]); // Snapshot only once. Keep the previous record as this round's opponent.
  const keyboardActions=useRef({phase,start:()=>{},pause:()=>{},resume:()=>{}});
  keyboardActions.current={phase,start,pause,resume};
  useEffect(()=>{
    function keys(event:KeyboardEvent){
      if(event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey)return;
      const target=event.target as HTMLElement;
      if(target.closest("input,textarea,select,button,a,[contenteditable=true]") && event.key!=="Escape")return;
      const current=keyboardActions.current;
      if(event.key==="Escape" && (current.phase==="running"||current.phase==="paused")){
        event.preventDefault();current.phase==="running"?current.pause():current.resume();
      }
      if(event.key==="Enter" && current.phase==="finished"){event.preventDefault();current.start();}
    }
    window.addEventListener("keydown",keys);
    return()=>window.removeEventListener("keydown",keys);
  },[]);

  useEffect(() => {
    const value = Number(window.localStorage.getItem(bestKey));
    const time = Number(window.localStorage.getItem(bestKey + "-time"));
    const count = Number(window.localStorage.getItem(bestKey + "-count"));
    setBestCount(count > 0 ? count : null);
    setBest(value > 0 ? value : null);
    setBestTime(time > 0 ? time : null);
  }, [bestKey]);

  useEffect(() => {
    if (phase === "finished" || phase === "paused") boardRef.current?.scrollIntoView({block:"start",behavior:"instant"});
  }, [phase]);

  function enterRound() {
    flushSync(() => setPhase("running"));
    inputRef.current?.focus({preventScroll:true});
    boardRef.current?.scrollIntoView({behavior:"instant",block:"start"});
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
  function resetCombo() {
    lastAnswerAt.current=null;
    setCombo(0);
  }
  function skipTarget() {
    if (!currentMapTarget || phase !== "running") return;
    resetCombo();
    missedTargets.current.add(currentMapTarget.id);
    setWrongCountryId(null);
    setMapTargetIds(ids=>[...ids.slice(0,answers.length),...ids.slice(answers.length+1),currentMapTarget.id]);
    setMessage(countryName(currentMapTarget)+" flyttet bakerst i køen.");
  }

  useEffect(() => {
    if (isPractice || !dailyDate && selection === "Daily") {
      setLeaderboard([]);
      setLeaderboardLoading(false);
      return;
    }
    const controller = new AbortController();
    setLeaderboardLoading(true);
    setLeaderboardNotice("");
    fetch("/api/leaderboard?mode=" + encodeURIComponent(leaderboardMode), { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Topplisten er ikke tilgjengelig.");
        setLeaderboard(data.entries as LeaderboardEntry[]);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLeaderboardNotice(error instanceof Error ? error.message : "Topplisten er ikke tilgjengelig.");
      })
      .finally(() => { if (!controller.signal.aborted) setLeaderboardLoading(false); });
    return () => controller.abort();
  }, [selection, leaderboardMode, isPractice, dailyDate]);
  useEffect(() => {
    if (phase !== "running" || startedAt === null) return;
    const interval = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000)+penalties.current;
      setSeconds(Math.min(elapsed,limit));
      if (lastAnswerAt.current !== null && Date.now() - lastAnswerAt.current > 8000) {
        lastAnswerAt.current = null;
        setCombo(0);
      }
      if (elapsed >= limit) setPhase("finished");
    }, 250);
    return () => window.clearInterval(interval);
  }, [phase, startedAt, limit]);

  useEffect(() => {
    if (phase === "running" && answers.length === activeCountries.length) setPhase("finished");
  }, [answers.length, activeCountries.length, phase]);

  useEffect(() => {
    if (phase === "finished") {
      const score = Math.round((answers.length / Math.max(activeCountries.length, 1)) * 100);
      if (answers.length > (bestCount ?? 0) && score >= (best ?? 0)) {
        if (bestCount !== null && !isPractice) setNewRecord(true);
        setBestCount(answers.length);
        window.localStorage.setItem(bestKey + "-count", String(answers.length));
      }
      if (best === null || score > best) {
        if (best !== null && !isPractice) setNewRecord(true);
        setBest(score);
        window.localStorage.setItem(bestKey, String(score));
      }
      if (score === 100 && startedAt !== null) {
        const finishTime = finishTimeRef.current ?? Math.floor((Date.now() - startedAt) / 1000)+penalties.current;
        finishTimeRef.current = finishTime;
        setSeconds(finishTime);
        if (bestTime === null || finishTime < bestTime) {
          setBestTime(finishTime);
          setNewRecord(true);
          window.localStorage.setItem(bestKey + "-time", String(finishTime));
        }
      }
    }
  }, [phase, answers.length, activeCountries.length, bestCount, best, bestKey, bestTime, startedAt]);

  function reviewCountry(id:string) {
    setMapReview(previous=>({id,sequence:(previous?.sequence??0)+1}));
    document.getElementById("quiz-review-map")?.scrollIntoView({block:"start",behavior:"smooth"});
  }

  function start() {
    if(dailyPending)return;
    if(phase==="running"||phase==="paused")saveRoundLearning();
    completed.current=false;
    offered.current.clear();
    missedTargets.current.clear();
    splits.current=[];
    penalties.current=0;
    dailyToken.current=null;
    setDailyEligible(false);
    setDailyNotice("");
    const request=++dailyRequest.current;
    if(selection==="Daily" && !isPractice){
      setDailyPending(true);
      fetch("/api/leaderboard",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"daily-start",mode:leaderboardMode})})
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
      const saved=JSON.parse(localStorage.getItem(bestKey+"-pace")??"null");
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
    finishTimeRef.current = null;
    setNewRecord(false);
    setPeak(0);
    setStartedAt(Date.now());
    enterRound();
  }

  function pause() {
    if (phase !== "running" || startedAt === null) return;
    const elapsed = Math.floor((Date.now() - startedAt) / 1000)+penalties.current;
    setSeconds(Math.min(elapsed, limit));
    elapsedBeforePause.current=Date.now()-startedAt;
    resetCombo();
    setPhase(elapsed >= limit ? "finished" : "paused");
  }

  function finishRound() {
    if (phase === "paused") { setPhase("finished"); return; }
    if (phase !== "running") return;
    const elapsed = startedAt === null ? seconds : Math.floor((Date.now() - startedAt) / 1000)+penalties.current;
    setSeconds(Math.min(elapsed, limit));
    setPhase("finished");
  }

  function resume() {
    if (phase !== "paused") return;
    setStartedAt(Date.now() - elapsedBeforePause.current);
    enterRound();
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    window.localStorage.setItem("william-world-quiz-theme", next);
  }

  function chooseDisplayLanguage(language: "no" | "en") {
    setDisplayLanguage(language);
    window.localStorage.setItem("william-world-quiz-language", language);
  }

  async function saveScore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingScore || !playerName.trim() || (selection==="Daily" && (!dailyEligible||dailyPending))) return;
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
  function canContinueCountryName(value: string, currentCountryId: string) {
    return activeCountries.some((country) => country.id !== currentCountryId && [country.english, country.norwegian, ...(country.aliases ?? [])].some((name) => normalize(name).startsWith(value)));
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
    if (startedAt === null || now - startedAt + penalties.current*1000 >= limit * 1000) { setSeconds(limit); setPhase("finished"); return; }
    if (answers.length + 1 === activeCountries.length) {
      finishTimeRef.current = Math.floor((now-startedAt)/1000)+penalties.current;
      setSeconds(finishTimeRef.current);
    }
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
  }

  function handleGuessChange(value: string) {
    setGuess(value);
    if (phase !== "running") return;
    const normalized = normalize(value);
    if (!normalized) return;
    const match = activeCountries.find((country) => [country.english, country.norwegian, ...(country.aliases ?? [])].some((name) => normalize(name) === normalized));
    if (!match) return;
    if (answers.includes(match.id)) {
      const canContinue = canContinueCountryName(normalized, match.id);
      setMessage(countryName(match) + (displayLanguage === "no" ? " er allerede med!" : " is already in!") + (canContinue ? (displayLanguage === "no" ? " Fortsett å skrive." : " Keep typing.") : ""));
      if (!canContinue) setGuess("");
      return;
    }
    acceptAnswer(match);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase !== "running") return;
    const value = normalize(guess);
    if (!value) return;
    const match = activeCountries.find((country) => [country.english, country.norwegian, ...(country.aliases ?? [])].some((name) => normalize(name) === value));
    if (!match) {
      setMessage("Det landet fant jeg ikke. Prøv et annet navn.");
      return;
    }
    if (found.has(match.id)) {
      const canContinue = canContinueCountryName(value, match.id);
      setMessage(countryName(match) + (displayLanguage === "no" ? " er allerede med!" : " is already in!") + (canContinue ? (displayLanguage === "no" ? " Fortsett å skrive." : " Keep typing.") : ""));
      if (!canContinue) setGuess("");
      return;
    }
    acceptAnswer(match);
  }

  function chooseGameMode(mode: "type" | "map") {
    if (phase === "running" || phase === "paused") return;
    setGameMode(mode);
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
    missedTargets.current.add(currentMapTarget.id);
    penalties.current+=2;
    const elapsed=Math.min(limit,Math.floor((Date.now()-(startedAt??Date.now()))/1000)+penalties.current);
    setSeconds(elapsed);
    if(elapsed>=limit)setPhase("finished");
    setWrongCountryId(countryId);
    window.setTimeout(() => setWrongCountryId((current) => current === countryId ? null : current), 900);
    const chosenName = countryName(chosen);
    setMessage(displayLanguage === "no" ? `−2 sek · du valgte ${chosenName}. Prøv igjen.` : `−2 sec · you chose ${chosenName}. Try again.`);
  }

  function pickContinent(id: string) {
    if (phase === "running" || phase === "paused") return;
    setPracticeCountries(null);
    setSelection(id);
    setAnswers([]);
    setSeconds(0);
    setMessage("");
    setPhase("ready");
  }

  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");
  const progressLabel = phase === "paused" ? "Pauset — tiden står stille." : phase === "finished" ? (isMapMode ? `Du fant ${answers.length} av ${activeCountries.length} land.` : percent === 100 ? (newRecord ? "Ny rekord! Hele utfordringen er din." : "Hele utfordringen er din.") : `Du manglet ${activeCountries.length - answers.length} land.`) : isMapMode ? "Trykk på mållandet på kartet." : "Skriv navn på norsk eller engelsk.";

  return (
    <main data-theme={theme} className={`min-h-screen overflow-x-clip ${theme === "light" ? "bg-[#f5f2e8] text-[#14272a]" : "bg-[#081316] text-[#f1efe4]"}`}>
      <div className={`pointer-events-none fixed inset-0 ${theme === "light" ? "opacity-[.06]" : "opacity-[.13]"} [background-image:linear-gradient(rgba(167,193,164,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(167,193,164,.12)_1px,transparent_1px)] [background-size:46px_46px]`} />
      <div className="pointer-events-none fixed -right-40 -top-48 h-[560px] w-[560px] rounded-full bg-[#365f53]/20 blur-[100px]" />
      <div className={`pointer-events-none fixed left-1/2 top-[28%] h-[520px] w-[520px] -translate-x-1/2 rounded-full blur-[130px] transition-all duration-1000 ${phase === "running" && combo >= 5 ? "bg-[#c5f06b]/[.08] opacity-100" : "bg-[#365f53]/[.06] opacity-50"}`} />
      <header className="relative z-10 mx-auto flex flex-wrap gap-2 min-h-[60px] w-[min(100%-36px,1180px)] items-center justify-between border-b border-white/10">
        <Link href="/" className="text-sm font-semibold tracking-[-.04em]">WILLIAM<span className="text-[#c5f06b]">TOOLS</span></Link>
        <span className="hidden text-[10px] uppercase tracking-[.22em] text-white/45 sm:inline">Geography arcade · 01</span>
        <nav className="flex items-center gap-2 text-xs"><button type="button" onClick={toggleTheme} aria-label={theme === "dark" ? "Bytt til lys modus" : "Bytt til mørk modus"} aria-pressed={theme === "light"} className="border border-white/15 px-2.5 py-2 text-white/65 transition hover:border-[#c5f06b]/50 hover:text-[#c5f06b]">{theme === "dark" ? "☼ Lys" : "☾ Mørk"}</button><Link href="/verdensquiz/toppliste" className="text-[#c5f06b] underline underline-offset-4">Toppliste</Link><Link href="/" className="text-white/65 underline underline-offset-4">Tilbake</Link></nav>
      </header>

      <section className="relative z-10 mx-auto w-[min(100%-36px,1180px)] pb-12 pt-3 sm:pt-6">
        <div className={phase === "running" || phase === "paused" ? "hidden" : "grid gap-5 lg:grid-cols-[1.1fr_.9fr] lg:items-center"}>
          <div>
            <p className="text-[10px] uppercase tracking-[.3em] text-[#c5f06b]">Verdensquiz</p>
            <h1 className="mt-4 text-[clamp(2.7rem,9vw,7rem)] font-semibold leading-[.82] tracking-[-.095em]">LAND <br className="hidden lg:block"/><span className="font-serif font-normal italic text-[#c5f06b]">for land.</span></h1>
          </div>
          <div className="relative overflow-hidden border border-white/10 bg-[#101e20]/85 rounded-xl p-4 sm:p-6">
            <div className="pointer-events-none absolute -right-8 -top-14 h-52 w-52 rounded-full border border-[#c5f06b]/20 shadow-[0_0_80px_rgba(197,240,107,.08)]" />
            <div className="pointer-events-none absolute -right-1 -top-7 h-40 w-40 rounded-full border border-dashed border-[#c5f06b]/15" />
            <div className="relative flex items-start justify-between gap-3">
              <div><p className="text-[10px] uppercase tracking-[.2em] text-white/45">Din utfordring</p><p className="mt-2 text-xl sm:text-2xl font-medium tracking-[-.04em]">{isMapMode ? "Finn landet på kartet" : isPractice ? "Øvingsrunde" : selection === "Daily" ? "Dagens utfordring" : selection === "World" ? "Hele verden" : continents.find((item) => item.id === selection)?.norwegian}</p><p className="mt-1 text-sm text-white/50">{activeCountries.length} land · {isMapMode ? "60 sekunder" : selection === "Daily" ? "90 sekunder" : selection === "World" ? "15 minutter" : "6 minutter"}</p>{selection === "Daily" && <p className="mt-2 inline-flex items-center gap-1.5 border border-[#c5f06b]/20 bg-[#c5f06b]/[.05] px-2 py-1 text-[10px] text-[#c5f06b]"><span aria-hidden="true">✦</span>{dailyStreak > 0 ? dailyStreak + (dailyStreak === 1 ? " dag på rad" : " dager på rad") : "Spill dagens utfordring for å starte"}</p>}</div>
              <div className="text-right"><p className="text-[10px] uppercase tracking-[.2em] text-white/45">Personlig rekord</p><p className="mt-2 whitespace-nowrap font-mono text-lg sm:text-2xl tabular-nums text-[#c5f06b]">{bestCount !== null ? bestCount+" land" : best === null ? "—" : `${best}%`}</p>{best === 100 && bestTime !== null && <p className="mt-1 text-[10px] text-white/40">Raskeste tid · {formatDuration(bestTime)}</p>}</div>
            </div>
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
              <span className="text-[10px] uppercase tracking-[.16em] text-white/40">Vis land som</span>
              <div role="group" aria-label="Språk på landnavn" className="flex border border-white/15">
                <button type="button" onClick={() => chooseDisplayLanguage("no")} aria-pressed={displayLanguage === "no"} className={"px-3 py-1.5 text-[10px] font-semibold transition " + (displayLanguage === "no" ? "bg-[#c5f06b] text-[#081316]" : "text-white/55 hover:text-white")}>Norsk</button>
                <button type="button" onClick={() => chooseDisplayLanguage("en")} aria-pressed={displayLanguage === "en"} className={"px-3 py-1.5 text-[10px] font-semibold transition " + (displayLanguage === "en" ? "bg-[#c5f06b] text-[#081316]" : "text-white/55 hover:text-white")}>English</button>
              </div>
            </div>
            {selection==="Daily" && !isMapMode && <p className="mt-3 text-xs text-white/65">Første start per nettleser og UTC-døgn teller på topplisten. Senere forsøk er øving.</p>}
            <div className="mt-5 grid grid-cols-2 gap-2" role="group" aria-label="Velg spillmodus">
              <button type="button" onClick={() => chooseGameMode("type")} aria-pressed={!isMapMode} disabled={phase === "running" || phase === "paused"} className={`relative min-h-20 overflow-hidden border px-3 py-2.5 text-left transition ${!isMapMode ? "border-[#c5f06b]/70 bg-[#c5f06b]/[.08] text-[#f1efe4] shadow-[0_8px_24px_rgba(197,240,107,.08)]" : "border-white/15 bg-white/[.025] text-white/65 hover:border-white/35"} disabled:opacity-45`}>
                <span aria-hidden="true" className={`hidden sm:block absolute right-3 top-2 text-lg ${!isMapMode ? "text-[#c5f06b]" : "text-white/25"}`}>⌨</span><span className="block text-xs font-semibold">Skriv land</span><span className="mt-1 block text-[10px] text-white/45">Norsk eller engelsk</span>
              </button>
              <button type="button" onClick={() => chooseGameMode("map")} aria-pressed={isMapMode} disabled={phase === "running" || phase === "paused"} className={`relative min-h-20 overflow-hidden border px-3 py-2.5 text-left transition ${isMapMode ? "border-[#c5f06b]/70 bg-[#c5f06b]/[.08] text-[#f1efe4] shadow-[0_8px_24px_rgba(197,240,107,.08)]" : "border-white/15 bg-white/[.025] text-white/65 hover:border-white/35"} disabled:opacity-45`}>
                <span aria-hidden="true" className={`hidden sm:block absolute right-3 top-2 text-lg ${isMapMode ? "text-[#c5f06b]" : "text-white/25"}`}>◎</span><span className="block text-xs font-semibold">Finn landet på kartet</span><span className="mt-1 block text-[10px] text-white/45">60 sekunder · hele verden</span>
              </button>
            </div>
            {isMapMode ? <p className="mt-3 border-t border-white/10 pt-3 text-xs text-white/50">Ett land om gangen. Feil land trekker 2 sekunder. Hopp over for å komme tilbake senere.</p> : <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              <button onClick={() => pickContinent("Daily")} disabled={phase === "running" || phase === "paused"} aria-pressed={selection === "Daily"} className={`rounded-md border px-1 py-2 text-xs transition ${selection === "Daily" ? "border-[#c5f06b] bg-[#c5f06b] text-[#081316]" : "border-white/15 bg-white/[.03] text-white/65 hover:border-white/40 hover:text-white"} disabled:opacity-40`}><span className="mr-1.5" aria-hidden="true">✦</span>Dagens utfordring</button>
              {continents.map((item) => <button key={item.id} onClick={() => pickContinent(item.id)} disabled={phase === "running" || phase === "paused"} aria-pressed={selection === item.id} className={`rounded-md border px-1 py-2 text-xs transition ${selection === item.id ? "border-[#c5f06b] bg-[#c5f06b] text-[#081316]" : "border-white/15 bg-white/[.03] text-white/65 hover:border-white/40 hover:text-white"} disabled:opacity-40`}>
                <span className="mr-1.5" aria-hidden="true">{item.symbol}</span>{item.norwegian}
              </button>)}
            </div>}
          </div>
        </div>

        {(phase==="ready"||phase==="finished") && worstCountries.length>0 && <div className="my-4 rounded-lg border border-white/15 bg-[#101e20] p-4">
          <p className="text-sm">Land du ofte mangler · basert på rundene dine på denne enheten</p>
          <button type="button" onClick={()=>{setGameMode("type");setSelection("World");setPracticeCountries(worstCountries);setAnswers([]);setGuess("");setMessage("");setSeconds(0);setMapReview(null);setPhase("ready");requestAnimationFrame(()=>boardRef.current?.scrollIntoView({behavior:"smooth",block:"start"}));}} className="mt-2 min-h-10 rounded border border-[#c5f06b]/40 px-3 text-sm text-[#c5f06b]">Øv på de {worstCountries.length} vanskeligste ↗</button>
        </div>}
        <section ref={boardRef} aria-label="Spillbrett" className="-mx-[18px] mt-5 min-w-0 scroll-mt-1 sm:mx-0">
          {phase === "running" ? (
            <div className="sticky top-0 z-30 border-y border-white/15 bg-[#081316] px-3 py-2 shadow-lg sm:border sm:px-5 sm:py-3">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs tabular-nums">
                <span className="font-mono"><strong className="text-base">{answers.length}</strong> / {activeCountries.length} · {percent}%</span>
                <span role="status" aria-label="Tempo mot personlig rekord" className="text-xs" style={{color:paceDelta===null?undefined:paceDelta>=0?"#72d8cf":"#ffad99"}}>{paceDelta===null?"Sett et referansetempo":(paceDelta>0?"+":"")+paceDelta+" mot rekord"}</span>
                {combo >= 3 && <strong key={combo} className="motion-safe:animate-[pop_.2s_ease-out] text-[#c5f06b]">✦ {combo} på rad</strong>}
                {milestone && <strong className="motion-safe:animate-[milestone-pop_.35s_ease-out] text-[#c5f06b]">{milestone}%!</strong>}
                <span className="hidden sm:inline">{isMapMode ? "Neste mål · " + Math.min(activeCountries.length, (Math.floor(answers.length/5)+1)*5) + " land" : countriesToMilestone + " land til " + nextMilestone + "%"}</span>
                <strong role="timer" className={remaining <= 10 ? "font-mono text-xl text-[#ffad99]" : "font-mono text-xl"}>{minutes}:{secs}</strong>
              </div>
              <div className="my-1.5 flex items-center gap-2 sm:gap-4">
                {isMapMode ? (
                  <div className="min-w-0 flex-1" aria-live="polite">
                    {currentMapTarget && <><span className="block text-[10px] uppercase tracking-widest text-white/65">{regionName(currentMapTarget.continent)}</span>
                      <strong key={currentMapTarget.id} className="block text-base leading-tight motion-safe:animate-[target-arrive_.2s_ease-out] sm:text-2xl">{countryName(currentMapTarget)}</strong></>}
                  </div>
                ) : (
                  <form onSubmit={submit} autoComplete="off" className="min-w-0 flex-1" role="search" aria-label="Svar i Verdensquiz">
                    <label htmlFor="quiz-answer" className="sr-only">Skriv et land</label>
                    <input ref={inputRef} id="quiz-answer" name="quiz-answer" type="search" inputMode="search" enterKeyHint="done" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} value={guess} onChange={event=>handleGuessChange(event.target.value)} placeholder="Norge / Norway" className="w-full rounded-md border border-white/20 bg-[#071113] px-3 py-2 text-base focus:border-[#c5f06b]"/>
                  </form>
                )}
                {isMapMode && answers.length + 1 < activeCountries.length && <button type="button" onClick={skipTarget} className="min-h-10 shrink-0 px-1 text-xs underline underline-offset-4">Hopp over</button>}
                <button type="button" disabled={dailyPending} onClick={start} aria-label="Start på nytt" title="Start på nytt" className="min-h-10 shrink-0 rounded-md border border-white/20 px-2 text-xs">↻ <span className="hidden sm:inline">Start på nytt</span></button>
                <button type="button" onClick={pause} className="min-h-10 shrink-0 rounded-md border border-white/20 px-2 text-xs sm:px-5">Pause</button>
              </div>
              <div className="flex min-h-8 items-center justify-between gap-2 text-xs">
                <p role="status" aria-atomic="true" className={wrongCountryId ? "text-[#ffad99]" : ""}>{message || progressLabel}</p>
                <button type="button" onClick={finishRound} className="min-h-8 shrink-0 underline underline-offset-4">Avslutt runden</button>
              </div>
              {selection==="Daily" && !isPractice && <p className="py-1 text-xs">{dailyPending?"Registrerer dagens forsøk…":dailyNotice}</p>}
              <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10"><div className="h-full bg-[#c5f06b] motion-safe:transition-all" style={{width: percent+"%"}}/></div>
            </div>
          ) : (
            <div className="mx-3 grid gap-3 sm:mx-0">
              {phase === "finished" && <section role="status" className="rounded-lg border border-white/15 bg-[#101e20] p-5">
                <p className="text-xs uppercase tracking-widest text-[#c5f06b]">{newRecord ? "Ny personlig rekord!" : percent === 100 ? "Alle land funnet!" : "Runden er over"}</p>
                <h2 className="my-2 text-3xl font-semibold tracking-tight">{answers.length} av {activeCountries.length} land · {percent}%</h2>
                <p className="text-sm">Tid {formatDuration(seconds)} · Beste serie {peak} · Tidsstraff {penalties.current} sek · {activeCountries.length-answers.length} igjen</p>
                {!isPractice && (selection!=="Daily"||dailyEligible) && <a className="mt-3 inline-block text-sm underline underline-offset-4" href="#resultat">Legg inn resultat på topplisten ↓</a>}
              </section>}
              {phase==="finished" && <p className="text-xs text-white/65">Enter starter en ny runde · Esc pauser eller fortsetter</p>}
              {phase === "paused" && <p>Runden er pauset · {minutes}:{secs} igjen · {answers.length} funnet</p>}
              {isPractice && phase === "ready" && <section aria-label="Land i øvingsrunden" className="rounded-lg border border-[#c5f06b]/25 bg-[#101e20] p-4">
                <h2 className="text-base font-semibold text-[#c5f06b]">Se landene før du starter</h2>
                <p className="mt-1 text-sm text-white/65">Landnavnene skjules når du starter runden.</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {activeCountries.map(country => <li key={country.id} className="rounded border border-white/15 bg-white/[.04] px-3 py-2 text-sm">{countryName(country)}</li>)}
                </ul>
              </section>}
              <button type="button" disabled={!activeCountries.length} onClick={phase === "paused" ? resume : start} className="w-full rounded-lg bg-[#c5f06b] px-5 py-4 text-base font-semibold text-[#081316] transition hover:bg-[#d6ff7d]">{phase === "ready" ? "Start quizzen" : phase === "paused" ? "Fortsett runden" : "Én runde til"} ↗</button>
              {phase === "paused" && <button onClick={finishRound} className="py-2 text-sm underline">Avslutt runden</button>}
              {phase === "finished" && !isPractice && !isMapMode && percent < 100 && <button onClick={practiceMissing} className="rounded-lg border border-white/20 py-3 text-sm">Øv på de {activeCountries.length-answers.length} du manglet ↗</button>}
            </div>
          )}
            <div id="quiz-review-map" className="scroll-mt-3"><WorldMap focusRequest={phase === "finished" ? mapReview : null} reveal={phase === "finished"} activeCountries={activeCountries} found={found} language={displayLanguage} scope={isMapMode && phase !== "finished" && currentMapTarget ? currentMapTarget.continent : selection === "World" || selection === "Daily" ? "World" : selection} theme={theme} onCountrySelect={isMapMode && phase === "running" ? chooseMapCountry : undefined} incorrectCountryId={wrongCountryId}/></div>
            {phase === "finished" && <p className="mx-3 mt-3 text-sm text-white/65">Trykk på et landnavn nedenfor for å se hvor det ligger på kartet.</p>}
            <div className="mx-3 sm:mx-0 mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(selection === "World" || selection === "Daily" ? continents.slice(1) : continents.filter((item) => item.id === selection)).map((continent) => {
                const list = activeCountries.filter((country) => selection === "World" || selection === "Daily" ? country.continent === continent.id : isInContinent(country, continent.id));
                const count = list.filter((country) => found.has(country.id)).length;
                if (!list.length) return null;
                return <section key={continent.id} className="rounded-lg border border-white/[.08] bg-white/[.025] p-3">
                  <div className="mb-3 flex items-center justify-between"><h3 className="text-[10px] uppercase tracking-[.16em] text-[#c5f06b]/80">{regionName(continent.id)} {count === list.length && "✓"}</h3><span className="font-mono text-[10px] text-white/45">{count}/{list.length}</span></div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((country) => phase === "finished" ? <button key={country.id} type="button" onClick={()=>reviewCountry(country.id)} aria-pressed={mapReview?.id===country.id} aria-label={countryName(country)+" · vis på kartet"} className={"min-h-9 rounded border px-2 py-1 text-xs underline decoration-dotted underline-offset-4 hover:brightness-125 focus-visible:outline focus-visible:outline-2 " + (mapReview?.id===country.id ? "border-[#72d8cf] bg-[#72d8cf]/15 text-[#72d8cf]" : found.has(country.id) ? "border-[#c5f06b]/35 bg-[#c5f06b]/10 text-[#d7f6a2]" : "border-[#ffad99]/30 bg-[#ffad99]/[.08] text-[#ffc1b1]")}>{countryName(country)}</button> : found.has(country.id) ? <span key={country.id} className="animate-[pop_.22s_ease-out] border border-[#c5f06b]/35 bg-[#c5f06b]/10 px-2 py-1 text-[10px] text-[#d7f6a2]">{countryName(country)}</span> : <span key={country.id} aria-hidden="true" className="h-[22px] min-w-7 border border-white/[.06] bg-white/[.025] px-2 py-1 text-[10px] text-transparent">•••</span>)}
                  </div>
                </section>;
              })}
            </div>
        </section>
        {phase==="finished" && selection==="Daily" && !isPractice && !dailyEligible && <p className="mt-4 rounded-lg border border-white/15 p-4 text-sm">{dailyPending?"Kontrollerer om forsøket teller…":dailyNotice}</p>}
        {phase === "finished" && isPractice && <section className="mt-5 border border-[#c5f06b]/20 bg-[#101e20]/90 p-5 sm:p-7"><p className="text-[10px] uppercase tracking-[.2em] text-[#c5f06b]">Øvingsrunde ferdig</p><h2 className="mt-2 text-2xl font-medium">{answers.length === activeCountries.length ? "Nå sitter de!" : `Du lærte ${answers.length} av ${activeCountries.length} land.`}</h2><p className="mt-1 text-sm text-white/50">Ta en ny runde når du vil teste hele kartet igjen.</p></section>}
        {phase === "finished" && !isPractice && (selection!=="Daily"||dailyEligible) && <section id="resultat" className="relative mt-5 overflow-hidden border border-white/10 bg-[#101e20]/90 p-5 sm:p-7">
          {percent === 100 && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-44 overflow-hidden motion-reduce:hidden">{Array.from({ length: 28 }, (_, index) => <span key={index} className="motion-safe:animate-[confetti-fall_1.35s_ease-out_forwards] absolute top-0 h-2 w-1.5 rounded-sm opacity-0" style={{ left: `${(index * 37) % 97}%`, animationDelay: `${(index % 7) * 35}ms`, backgroundColor: ["#c5f06b", "#72d8cf", "#ffc17a", "#f1efe4"][index % 4] }} />)}</div>}
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
            <div><p className="text-[10px] uppercase tracking-[.2em] text-[#c5f06b]">Global toppliste · {isMapMode ? "Finn landet på kartet · 60 sekunder" : selection === "Daily" ? "Dagens utfordring" : selection === "World" ? "Hele verden" : continents.find((item) => item.id === selection)?.norwegian}</p><h2 className="mt-2 text-3xl font-medium tracking-[-.05em]">Sett navnet ditt på kartet.</h2><p className="mt-1 text-xs text-white/45">{isMapMode ? "Resultatet lagres på topplisten for kartmodusen." : "Navn og resultat vises for alle som spiller."}</p></div>
            <span className="font-mono text-3xl text-[#c5f06b]">{percent}%</span>
          </div>
          <form onSubmit={saveScore} className="mt-5 flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="leaderboard-name">Navn på topplisten</label>
            <input id="leaderboard-name" maxLength={24} value={playerName} onChange={(event) => setPlayerName(event.target.value)} placeholder="Skriv navnet ditt" className="min-w-0 flex-1 border border-white/15 bg-[#071113] px-3 py-3 text-sm outline-none placeholder:text-white/30 focus:border-[#c5f06b]/70"/>
            <button type="submit" disabled={savingScore || scoreSaved || dailyPending || !playerName.trim()} className="bg-[#c5f06b] px-5 py-3 text-sm font-semibold text-[#081316] disabled:opacity-40">{scoreSaved ? "Resultat lagt til ✓" : savingScore ? "Lagrer…" : "Legg til resultat"}</button>
          </form>
          {leaderboardNotice && <p role="status" className="mt-3 text-xs text-[#ffad99]">{leaderboardNotice}</p>}
          <div className="mt-6 border-t border-white/10">
            {leaderboardLoading ? <p className="py-5 text-sm text-white/45">Laster topplisten…</p> : leaderboard.length ? leaderboard.slice(0, 20).map((entry, index) => <div key={entry.name + entry.createdAt + index} className="grid grid-cols-[30px_1fr_auto] items-center gap-3 border-b border-white/[.07] py-3 text-sm"><span className="font-mono text-white/35">{String(index + 1).padStart(2, "0")}</span><span className="truncate">{entry.name}<small className="ml-2 text-[10px] text-white/35">{entry.found}/{entry.total} land{entry.percent === 100 ? ` · ${formatDuration(entry.seconds)}` : ""}</small></span><span className="font-mono tabular-nums text-[#c5f06b]">{entry.percent}%</span></div>) : !leaderboardNotice && <p className="py-5 text-sm text-white/45">Ingen resultater ennå. Bli den første på lista!</p>}
          </div>
        </section>}
        <p className="mt-5 text-center text-[10px] tracking-[.12em] text-white/30">COUNTRIES · {countries.length} · NORWEGIAN + ENGLISH · WILLIAM TOOLS</p>
      </section>
      <style jsx global>{`[data-theme="light"] [class*="text-white"] { color: rgba(20,39,42,.62) !important; }
        [data-theme="light"] [class*="text-[#f1efe4]"] { color: #14272a !important; }
        [data-theme="light"] [class*="border-white/"] { border-color: rgba(20,39,42,.16) !important; }
        [data-theme="light"] [class*="bg-[#081316]"] { background-color: rgba(245,242,232,.96) !important; }
        [data-theme="light"] [class*="bg-[#101e20]"], [data-theme="light"] [class*="bg-[#0d1b1d]"], [data-theme="light"] [class*="bg-[#071113]"] { background-color: #fffdf6 !important; }
        [data-theme="light"] [class*="bg-[#081416]"] { background-color: #f5f8f2 !important; }
        [data-theme="light"] [class*="bg-white/[.025]"], [data-theme="light"] [class*="bg-white/[.03]"] { background-color: rgba(20,39,42,.035) !important; }
        [data-theme="light"] [class*="text-white/30"] { color: rgba(20,39,42,.4) !important; }
        [data-theme="light"] [class*="text-white/35"] { color: rgba(20,39,42,.44) !important; }
        [data-theme="light"] [class*="text-white/40"] { color: rgba(20,39,42,.5) !important; }
        [data-theme="light"] [class*="text-white/45"] { color: rgba(20,39,42,.55) !important; }
        [data-theme="light"] [class*="text-white/50"] { color: rgba(20,39,42,.6) !important; }
        [data-theme="light"] [class*="text-white/55"] { color: rgba(20,39,42,.64) !important; }
        [data-theme="light"] [class*="text-white/60"] { color: rgba(20,39,42,.7) !important; }
        [data-theme="light"] [class*="text-white/65"] { color: rgba(20,39,42,.74) !important; }
        [data-theme="light"] [class*="text-white/75"] { color: rgba(20,39,42,.82) !important; }
        [data-theme="light"] [class*="text-[#c5f06b]"], [data-theme="light"] [class*="text-[#d7f6a2]"] { color:#176041 !important; }
        [data-theme="light"] [class*="text-[#ff"], [data-theme="light"] [class*="text-[#ffc"] { color:#a53222 !important; }
        [data-theme="light"] [class*="text-[#081316]"] { color:#081316 !important; }
        [data-theme="light"] [class*="border-[#c5f06b]"] { border-color:#679665 !important; }
        [data-theme="light"] [class*="text-white/"] { color:#455b59 !important; }
        [data-theme="light"] input::placeholder { color:#536761; }
        [data-theme] button:disabled { cursor:default; }
        [data-theme] button { font-size:14px; }
        [data-theme] [aria-pressed] { font-size:12px; }
        [data-theme] [aria-label="Spillbrett"] input { font-size:16px; }
        [data-theme] button:hover:not(:disabled) { filter:brightness(1.08); }
        [data-theme] [aria-label="Spillbrett"] button { border-radius:6px; }
        [data-theme] [aria-label="Spillbrett"] button:disabled { opacity:.55; }
        [data-theme] [aria-label="Spillbrett"] [role="timer"] { letter-spacing:.02em; }
        @media (prefers-reduced-motion: reduce) { [data-theme] * { animation:none !important; transition:none !important; } }
        @keyframes pop { from { opacity: 0; transform: scale(.8); } to { opacity: 1; transform: scale(1); } }
        @keyframes milestone-pop { 0% { opacity: 0; transform: scale(.65) translateY(3px); } 65% { transform: scale(1.08); } 100% { opacity: 1; transform: scale(1); } }
        @keyframes score-pop { 0% { transform: scale(.82); color: #c5f06b; } 100% { transform: scale(1); } }
        @keyframes target-arrive { from { opacity: .5; transform: translateY(5px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes country-reveal { 0% { filter: brightness(.7); } 55% { filter: brightness(2.1); } 100% { filter: brightness(1.15); } }
        @keyframes confetti-fall { 0% { opacity: 0; transform: translateY(-12px) rotate(0deg); } 15% { opacity: 1; } 100% { opacity: 0; transform: translateY(190px) rotate(520deg); } }`}</style>
    </main>
  );
}
