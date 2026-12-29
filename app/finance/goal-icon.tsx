import { GOAL_ICONS, type GoalIcon } from "./finance-core";

const labels: Record<GoalIcon,string> = {
  target:"Mål", shield:"Buffer", plane:"Reise", home:"Bolig", car:"Bil",
  education:"Utdanning", gift:"Gave", investment:"Investering"
};
const paths: Record<GoalIcon,React.ReactNode> = {
  target:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></>,
  shield:<path d="M12 3 4 6v6c0 4.5 3.3 7.5 8 9 4.7-1.5 8-4.5 8-9V6zM8 12l3 3 5-6"/>,
  plane:<path d="m21 3-7 18-3-8-8-3zM11 13 21 3"/>,
  home:<path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7"/>,
  car:<><path d="m4 11 2-6h12l2 6M3 12l2-2h14l2 2v6H3zM6 18v3m12-3v3"/><path d="M6 14h3m6 0h3"/></>,
  education:<path d="m2 9 10-5 10 5-10 5zM6 11v6c4 3 8 3 12 0v-6m4-2v7"/>,
  gift:<><path d="M3 9h18v4H3zM5 13v8h14v-8M12 9v12"/><path d="M12 9C5 9 5 3 8 3c3 0 4 6 4 6zm0 0c7 0 7-6 4-6-3 0-4 6-4 6z"/></>,
  investment:<path d="M3 20h18M5 16l5-5 4 3 7-10m-5 0h5v5"/>
};
export function GoalSymbol({icon="target"}:{icon?:GoalIcon}) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[icon]}</svg>;
}
export function GoalIconPicker({value,onChange}:{value:GoalIcon;onChange:(v:GoalIcon)=>void}) {
  return <fieldset className="finance-icon-picker"><legend>Ikon for sparemålet</legend>
    <div>{GOAL_ICONS.map(icon=><button type="button" key={icon} aria-pressed={value===icon}
      onClick={()=>onChange(icon)}><GoalSymbol icon={icon}/><span>{labels[icon]}</span></button>)}</div>
  </fieldset>;
}
