import { arrivals, carousels, studentFlight } from '../content/jfk';

// Save the flight codes in carousel order. Re-entering the hall should
// never change the assignment, including after June's coffee conversation.
export function baggageBoard(saved?:unknown, legacyClaim=false) {
  const flights=[...arrivals];
  if(Array.isArray(saved) && saved.length===flights.length &&
     flights.every(f=>saved.includes(f.code))) {
    flights.sort((a,b)=>saved.indexOf(a.code)-saved.indexOf(b.code));
  } else if(legacyClaim) {
    // Previous versions sent every player to 04.
    [flights[0],flights[1]]=[flights[1],flights[0]];
  } else {
    for(let i=flights.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [flights[i],flights[j]]=[flights[j],flights[i]];
    }
  }
  return flights.map((flight,i)=>({...flight,belt:carousels[i],ours:flight===studentFlight}));
}
