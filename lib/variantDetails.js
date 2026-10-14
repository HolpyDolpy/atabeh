const PREFIX='__ATB_DETAIL__';
const CUSTOM_SIZE_PREFIX='__ATB_CUSTOM_SIZE__';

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

export function parseCustomSizeConfig(gallery=[]){
  for(const item of Array.isArray(gallery)?gallery:[]){
    if(typeof item!=='string'||!item.startsWith(CUSTOM_SIZE_PREFIX))continue;
    try{
      const data=JSON.parse(item.slice(CUSTOM_SIZE_PREFIX.length));
      const minWidth=Number(data?.minWidth),maxWidth=Number(data?.maxWidth),minLength=Number(data?.minLength),maxLength=Number(data?.maxLength);
      if(data?.enabled===true&&[minWidth,maxWidth,minLength,maxLength].every(Number.isFinite)&&minWidth>0&&minLength>0&&maxWidth>=minWidth&&maxLength>=minLength)return {enabled:true,minWidth,maxWidth,minLength,maxLength};
    }catch{}
  }
  return {enabled:false,minWidth:0.5,maxWidth:5,minLength:0.5,maxLength:50};
}

export function setCustomSizeConfig(gallery=[],config){
  const keep=(Array.isArray(gallery)?gallery:[]).filter(item=>typeof item!=='string'||!item.startsWith(CUSTOM_SIZE_PREFIX));
  if(config?.enabled)keep.push(CUSTOM_SIZE_PREFIX+JSON.stringify({enabled:true,minWidth:Number(config.minWidth),maxWidth:Number(config.maxWidth),minLength:Number(config.minLength),maxLength:Number(config.maxLength)}));
  return keep;
}
