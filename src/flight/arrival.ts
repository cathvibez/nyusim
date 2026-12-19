import { camera, ease } from './suite';
import { layer, atmosphere } from './sky';
import { pixels, ivory, ink } from './pixels';

export function arrival(window:HTMLCanvasElement,city:HTMLCanvasElement,plane:HTMLCanvasElement) {
  // The upright pane spans x=695…1220, y=61…814 on the cabin artwork.
  // Center the shade and camera on the glass, leaving the view at 1:1 scale.
  const paneX=958, paneY=438;
  const sky=atmosphere(840,800,280);
  const glass=layer(840,800);
  const bay=layer(840,800);
  const {rect,round}=pixels(glass);
  return (c:CanvasRenderingContext2D,t:number)=>{
    const narrow=c.canvas.width/c.canvas.height<1.3;
    if (t<38.2) {
      const lean=ease((t-32.8)/5.4);
      const width=(narrow?1280:1672)-(narrow?620:896)*lean;
      const startX=narrow?790:836;
      camera(c,startX+(paneX-startX)*lean,470+(paneY-470)*lean,width,
        narrow?940-220*lean:width*9/16);
      sky.draw(glass,t-28);
      // Let the last wisp disappear with the cloud bank as the coast clears.
      sky.pass(glass,t-27.15);
      // Descend out of cloud. The shore comes into view first, then the towers.
      const coast=ease((t-34.4)/3.9);
      const clear=ease((t-34)/2.6);
      if(clear>0) {
        // Keep both towers inside the narrower opening as the shore passes.
        bay.drawImage(city,276+60*coast,20-20*coast,966,920,0,0,840,800);
        const edge=840-1160*clear;
        const haze=bay.createLinearGradient(edge,0,edge+320,0);
        haze.addColorStop(0,'transparent');
        haze.addColorStop(1,'white');
        bay.globalCompositeOperation='destination-in';
        bay.fillStyle=haze;
        bay.fillRect(0,0,840,800);
        bay.globalCompositeOperation='source-over';
        glass.drawImage(bay.canvas,0,0);
        glass.fillStyle=`rgba(255,237,218,${.78*Math.sin(Math.PI*clear)})`;
        glass.fillRect(0,0,840,800);
      }
      const shade=Math.round(301-295*ease((t-29.7)/2.4));
      rect('#815456',0,0,840,shade);
      rect('#e3aa83',0,0,840,shade-8);
      rect('#ffd6a4',0,shade-21,840,10);
      round('#a46554',325,shade-59,190,30,14);
      round('#ffdb97',332,shade-52,176,20,9);
      c.drawImage(glass.canvas,paneX-420,paneY-400);
      c.drawImage(window,0,0,1672,941);
      c.fillStyle=`rgba(49,23,50,${.25*(1-ease((t-29.7)/2.4))})`;
      c.fillRect(0,0,1672,941);
      c.restore();
      return;
    }
    // Track the aircraft from outside. Far skyline drifts more slowly
    // than the near jet. Keep the title clear of the buildings.
    const u=t-38.2;
    camera(c,320,180,narrow?470:640,360);
    c.drawImage(city,-Math.round(u*6),-9,686,386);
    const x=Math.round(78+u*39),y=Math.round(56+u*14);
    if(u>2) {
      const {rect,round}=pixels(c);
      const drop=Math.round(15*ease((u-2)/1.25));
      for(const dx of [50,96]) {
        rect(ink,x+dx,y+32,2,drop);
        if(drop>3) round(ink,x+dx-2,y+30+drop,7,6,3);
      }
    }
    c.imageSmoothingEnabled=true;
    c.imageSmoothingQuality='high';
    c.drawImage(plane,x,y,126,59);
    c.globalAlpha=ease((u-1.2)/1.1);
    c.textAlign='center';
    c.font='bold 51px Georgia, serif';
    c.fillStyle='#553654';
    c.fillText('NYU SIM',320,75);
    c.fillStyle=ivory;
    c.fillText('NYU SIM',320,72);
    c.font='bold 15px system-ui';
    c.fillStyle='#492e52';
    c.fillText('Survive the Square',320,96);
    c.restore();
    c.fillStyle=`rgba(0,0,0,${ease((t-43.05)/1.08)})`;
    c.fillRect(0,0,c.canvas.width,c.canvas.height);
  };
}
