import { Vector3 } from "three";

/** Shape-preserving cubic Hermite interpolation. Interior keys keep velocity;
 * only a real direction reversal or an explicit endpoint comes to rest. */
export function slapCurve(t:number, times:readonly number[], values:readonly number[], impact=false) {
  const last=times.length-1;
  if(t<=times[0])return values[0];if(t>=times[last])return values[last];
  const slope=(i:number)=>(values[i+1]-values[i])/(times[i+1]-times[i]);
  const tangent=(i:number)=>{
    if(i===0)return 0;
    if(i===last)return impact?slope(last-1):0;
    const a=slope(i-1),b=slope(i);if(a*b<=0)return 0;
    const h0=times[i]-times[i-1],h1=times[i+1]-times[i],w0=2*h1+h0,w1=h1+2*h0;
    return (w0+w1)/(w0/a+w1/b);
  };
  let i=0;while(t>times[i+1])i++;
  const h=times[i+1]-times[i],u=(t-times[i])/h,u2=u*u,u3=u2*u;
  return (2*u3-3*u2+1)*values[i]+(u3-2*u2+u)*h*tangent(i)+(-2*u3+3*u2)*values[i+1]+(u3-u2)*h*tangent(i+1);
}
export function slapPath(out:Vector3,t:number,times:readonly number[],points:readonly Vector3[],impact=false) {
  return out.set(slapCurve(t,times,points.map(p=>p.x),impact),slapCurve(t,times,points.map(p=>p.y),impact),slapCurve(t,times,points.map(p=>p.z),impact));
}
