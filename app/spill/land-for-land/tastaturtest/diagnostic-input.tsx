"use client";

export type DiagnosticVariant = "baseline" | "standalone" | "neutral" | "search";

export function DiagnosticInput({variant}:{variant:DiagnosticVariant}){
  const baseline=variant==="baseline";
  const neutral=variant==="neutral"||variant==="search";
  const input=<>
    <label htmlFor={baseline?"quiz-answer":"game-entry"}>{neutral?"Svar i geografispillet":"Skriv et land"}</label>
    <input id={baseline?"quiz-answer":"game-entry"} name={neutral?undefined:"quiz-answer"}
      type={variant==="search"?"search":"text"} inputMode={variant==="search"?"search":"text"}
      lang="nb" enterKeyHint="done" autoComplete="off" autoCorrect="on" autoCapitalize="none"
      spellCheck placeholder={neutral?"Skriv svar":"Norge / Norway"} />
  </>;
  return baseline
    ? <form autoComplete="off" onSubmit={event=>event.preventDefault()}>{input}</form>
    : <div>{input}</div>;
}
