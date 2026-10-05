const PREFIX='__ATB_DETAIL__';

export function detailKey(color='',pattern=''){
  return `${String(color||'').trim()}\u0000${String(pattern||'').trim()}`;
}

export function parseDetailEntries(gallery=[]){
  const map=new Map();
  for(const item of Array.isArray(gallery)?gallery:[]){
    if(typeof item!=='string'||!item.startsWith(PREFIX))continue;
    try{
      const data=JSON.parse(item.slice(PREFIX.length));
      if(data&&typeof data.image==='string'&&data.image)map.set(detailKey(data.color,data.pattern),data.image);
    }catch{}
  }
  return map;
}

export function setDetailEntry(gallery=[],color='',pattern='',image=''){
  const keep=(Array.isArray(gallery)?gallery:[]).filter(item=>{
    if(typeof item!=='string'||!item.startsWith(PREFIX))return true;
    try{const data=JSON.parse(item.slice(PREFIX.length));return detailKey(data?.color,data?.pattern)!==detailKey(color,pattern)}catch{return false}
  });
  if(image)keep.push(PREFIX+JSON.stringify({color:String(color||''),pattern:String(pattern||''),image}));
  return keep;
}
