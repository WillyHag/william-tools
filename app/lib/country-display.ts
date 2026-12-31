import type {Country} from "./countries";

export type CountryNameDisplay="no"|"en"|"both";
export function countryDisplayName(country:Country,display:CountryNameDisplay){
  if(display==="en")return country.english;
  if(display==="both"&&country.norwegian!==country.english)return country.norwegian+" · "+country.english;
  return country.norwegian;
}
