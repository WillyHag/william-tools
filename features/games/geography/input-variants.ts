import {gamePreviewEnabled} from "../config/release";
export type InputVariant="a"|"b"|"c"|"d";
export function previewInputVariant(value:string|string[]|undefined,env:Parameters<typeof gamePreviewEnabled>[0]):InputVariant{
  return gamePreviewEnabled(env)&&(value==="b"||value==="c"||value==="d")?value:"a";
}
