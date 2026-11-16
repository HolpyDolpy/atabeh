const PREFIX='__ATB_DETAIL__';
const CUSTOM_SIZE_PREFIX='__ATB_CUSTOM_SIZE__';
const PRODUCT_OPTIONS_PREFIX='__ATB_PRODUCT_OPTIONS__';
const ROOM_PREVIEW_PREFIX='__ATB_ROOM_PREVIEW__';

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

export function parseRoomPreview(gallery=[]){
  for(const item of Array.isArray(gallery)?gallery:[]){
    if(typeof item!=='string'||!item.startsWith(ROOM_PREVIEW_PREFIX))continue;
    try{
      const data=JSON.parse(item.slice(ROOM_PREVIEW_PREFIX.length));
      if(data&&typeof data.image==='string'&&data.image)return {image:data.image,source:String(data.source||'')};
    }catch{}
  }
  return null;
}

export function setRoomPreview(gallery=[],image='',source=''){
  const keep=(Array.isArray(gallery)?gallery:[]).filter(item=>typeof item!=='string'||!item.startsWith(ROOM_PREVIEW_PREFIX));
  if(image)keep.push(ROOM_PREVIEW_PREFIX+JSON.stringify({image:String(image),source:String(source||'')}));
  return keep;
}

export function parseCustomSizeConfig(gallery=[]){
  for(const item of Array.isArray(gallery)?gallery:[]){
    if(typeof item!=='string'||!item.startsWith(CUSTOM_SIZE_PREFIX))continue;
    try{
      const data=JSON.parse(item.slice(CUSTOM_SIZE_PREFIX.length));
      const minWidth=Number(data?.minWidth),maxWidth=Number(data?.maxWidth),minLength=Number(data?.minLength),maxLength=Number(data?.maxLength);
      const widthMode=data?.widthMode==='fixed'?'fixed':'flexible',lengthMode=data?.lengthMode==='fixed'?'fixed':'flexible',fixedWidth=Number(data?.fixedWidth),fixedLength=Number(data?.fixedLength);
      if(data?.enabled===true&&[minWidth,maxWidth,minLength,maxLength].every(Number.isFinite)&&minWidth>0&&minLength>0&&maxWidth>=minWidth&&maxLength>=minLength)return {enabled:true,minWidth,maxWidth,minLength,maxLength,widthMode,lengthMode,fixedWidth:Number.isFinite(fixedWidth)&&fixedWidth>0?fixedWidth:minWidth,fixedLength:Number.isFinite(fixedLength)&&fixedLength>0?fixedLength:minLength};
    }catch{}
  }
  return {enabled:false,minWidth:0.5,maxWidth:5,minLength:0.5,maxLength:50,widthMode:'flexible',lengthMode:'flexible',fixedWidth:1,fixedLength:1};
}

export function setCustomSizeConfig(gallery=[],config){
  const keep=(Array.isArray(gallery)?gallery:[]).filter(item=>typeof item!=='string'||!item.startsWith(CUSTOM_SIZE_PREFIX));
  if(config?.enabled)keep.push(CUSTOM_SIZE_PREFIX+JSON.stringify({enabled:true,minWidth:Number(config.minWidth),maxWidth:Number(config.maxWidth),minLength:Number(config.minLength),maxLength:Number(config.maxLength),widthMode:config.widthMode==='fixed'?'fixed':'flexible',lengthMode:config.lengthMode==='fixed'?'fixed':'flexible',fixedWidth:Number(config.fixedWidth),fixedLength:Number(config.fixedLength)}));
  return keep;
}

export function parseProductOptions(gallery=[]){
  for(const item of Array.isArray(gallery)?gallery:[]){
    if(typeof item!=='string'||!item.startsWith(PRODUCT_OPTIONS_PREFIX))continue;
    try{
      const data=JSON.parse(item.slice(PRODUCT_OPTIONS_PREFIX.length));
      const thicknesses=(Array.isArray(data?.thicknesses)?data.thicknesses:[]).map(x=>({label:String(x?.label||'').trim().slice(0,80),price:Number(x?.price)})).filter(x=>x.label&&Number.isFinite(x.price)&&x.price>=0).slice(0,20);
      return {patternEnabled:data?.patternEnabled!==false,thicknessEnabled:data?.thicknessEnabled===true&&thicknesses.length>0,thicknesses,simpleProductEnabled:data?.simpleProductEnabled===true,simpleVariantSku:String(data?.simpleVariantSku||'').slice(0,120)};
    }catch{}
  }
  return {patternEnabled:true,thicknessEnabled:false,thicknesses:[],simpleProductEnabled:false,simpleVariantSku:''};
}

export function setProductOptions(gallery=[],config){
  const keep=(Array.isArray(gallery)?gallery:[]).filter(item=>typeof item!=='string'||!item.startsWith(PRODUCT_OPTIONS_PREFIX));
  const thicknesses=(Array.isArray(config?.thicknesses)?config.thicknesses:[]).map(x=>({label:String(x?.label||'').trim().slice(0,80),price:Number(x?.price)})).filter(x=>x.label&&Number.isFinite(x.price)&&x.price>=0).slice(0,20);
  keep.push(PRODUCT_OPTIONS_PREFIX+JSON.stringify({patternEnabled:config?.patternEnabled!==false,thicknessEnabled:config?.thicknessEnabled===true&&thicknesses.length>0,thicknesses,simpleProductEnabled:config?.simpleProductEnabled===true,simpleVariantSku:String(config?.simpleVariantSku||'').slice(0,120)}));
  return keep;
}
