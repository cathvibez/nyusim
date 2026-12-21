import { studentFlight } from '../content/jfk';
import { aircraft } from '../flight/aircraft';
import type { baggageBoard } from '../game/arrivals';
import { openHandset } from './handset';
import './boardingPass.css';

export function mountFlightBoard(room:HTMLElement, rows:ReturnType<typeof baggageBoard>, onRead:()=>void, onOpen:()=>void) {
  const board=document.createElement('section');
  board.className='flight-board';
  board.setAttribute('aria-label','Baggage claim board');
  board.innerHTML=`
    <table>
      <thead><tr><th>Flight</th><th>From</th><th>Carousel</th></tr></thead>
      <tbody>${rows.map(row=>`<tr><th scope="row">${row.code}</th><td>${row.city}</td><td>${row.belt}</td></tr>`).join('')}</tbody>
    </table>
    <button type="button" class="pass-shortcut"><i aria-hidden="true">✈</i><span>Boarding pass</span></button>`;
  room.prepend(board);
  const shortcut=board.querySelector('button')!;
  function show() {
    const root=room.closest<HTMLElement>('.jfk')!;
    if(root.inert)return;
    onOpen();
    root.inert=true;
    const {screen,close}=openHandset('Boarding pass',()=>{
      root.inert=false;
      onRead();
      shortcut.focus({preventScroll:true});
    });
    screen.classList.add('pass-wallet');
    screen.innerHTML=`
      <article class="flight-pass">
        <header><b>Violet Air</b><span>Boarding pass</span></header>
        <div class="pass-sky"></div>
        <div class="pass-route">
          <div><b>${studentFlight.airport}</b><span>${studentFlight.city}</span></div>
          <span aria-hidden="true">✈</span>
          <div><b>JFK</b><span>New York</span></div>
        </div>
        <div class="pass-info">
          <div><span>Flight</span><strong>${studentFlight.code}</strong></div>
          <div><span>Suite</span><b>1A</b></div>
          <div><span>Passenger</span><b>LIN</b></div>
          <div><span>Cabin</span><b>First class</b></div>
        </div>
        <footer aria-hidden="true"><i></i></footer>
      </article>
      <button type="button">Find my flight →</button>`;
    screen.querySelector('.pass-sky')!.append(aircraft(2));
    const find=screen.querySelector('button')!;
    find.onclick=close;
    find.focus({preventScroll:true});
  }
  shortcut.onclick=show;
  return show;
}
