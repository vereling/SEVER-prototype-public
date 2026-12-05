import { Vector3 } from "three";
type Cover={x:number;z:number;r:number};
/** Small visibility graph, computed only when a carrier takes a new route. */
export function carrierRoute(from:Vector3,to:Vector3,covers:Cover[],radius:number,pit:number):Vector3[] {
  const clear=(a:Vector3,b:Vector3)=>{
    const dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;
    return covers.every(o=>{const t=Math.max(0,Math.min(1,((o.x-a.x)*dx+(o.z-a.z)*dz)/(d2||1)));return Math.hypot(a.x+dx*t-o.x,a.z+dz*t-o.z)>=o.r+radius+.08;});
  };
  if(clear(from,to))return[to.clone()];
  const nodes=[from.clone(),to.clone()];
  for(const o of covers)for(let i=0;i<12;i++){
    const a=i*Math.PI/6,r=(o.r+radius+.14)/Math.cos(Math.PI/12),v=new Vector3(o.x+Math.sin(a)*r,0,o.z+Math.cos(a)*r);
    if(Math.hypot(v.x,v.z)<pit-radius-.1&&clear(v,v))nodes.push(v);
  }
  const cost=nodes.map(()=>Infinity),previous=nodes.map(()=>-1),done=new Set<number>();cost[0]=0;
  for(let n=0;n<nodes.length;n++) {
    let best=-1;for(let i=0;i<nodes.length;i++)if(!done.has(i)&&(best<0||cost[i]<cost[best]))best=i;
    if(best<0||cost[best]===Infinity)break;if(best===1)break;done.add(best);
    for(let i=0;i<nodes.length;i++)if(!done.has(i)&&clear(nodes[best],nodes[i])) {
      const candidate=cost[best]+nodes[best].distanceTo(nodes[i]);if(candidate<cost[i]){cost[i]=candidate;previous[i]=best;}
    }
  }
  if(previous[1]<0)return[];
  const path:Vector3[]=[];for(let i=1;i>0;i=previous[i])path.unshift(nodes[i]);return path;
}
