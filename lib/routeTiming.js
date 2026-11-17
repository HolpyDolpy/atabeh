import 'server-only';

let sequence=0;

export function beginRouteTiming(route){
  sequence=(sequence+1)%1_000_000;
  const label=`route:${route}:${sequence}`;
  console.time(label);
  let ended=false;
  return ()=>{
    if(ended)return;
    ended=true;
    console.timeEnd(label);
  };
}
