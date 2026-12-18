import { layer, atmosphere } from './sky';
import { belt, camera, ease, wake } from './suite';

export function cabin(plate:HTMLCanvasElement) {
  const outside=atmosphere(1620,630,698);
  const view=layer(1620,630);
  return (c:CanvasRenderingContext2D,t:number) => {
    const narrow=c.canvas.width/c.canvas.height<1.3;
    if(t<23) {
      const p=ease((t-12.6)/7.55);
      const width=290+(1672-290)*p;
      // Reveal the ledge as the aisle comes into view.
      camera(c,1042-206*p-205*Math.sin(Math.PI*p),267+203*p,width,(narrow?422:163)+(940-(narrow?422:163))*p);
    } else {
      const p=ease((t-23)/5.2);
      const width=(narrow?710:1000)-110*p;
      camera(c,width/2,367-15*p,width,narrow?664:width*9/16);
    }
    // Keep the sky moving on one continuous clock through both camera angles.
    const flight=(t-12)*.67;
    outside.draw(view,flight);
    [624,1043,1471].forEach((x,i)=>c.drawImage(view.canvas,600*i,0,420,630,x-128,94,256,352));
    c.drawImage(plate,0,0);
    // A slight rise of her hand, bear and quilt with each breath.
    const lift=Math.round(2+2*Math.sin(t*1.53));
    if(lift) {
      c.save();
      c.beginPath();
      c.moveTo(418,485); c.lineTo(704,483); c.lineTo(835,669);
      c.lineTo(720,759); c.lineTo(429,789); c.lineTo(349,732);
      c.closePath();
      c.clip();
      c.drawImage(plate,0,-lift);
      c.restore();
    }
    wake(c,t);
    belt(c,t>=21.8);
    c.restore();
  };
}
