import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Manar Al Atabeh Carpets — سجاد وموكيت في نابلس';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image() {
  const origin = process.env.NEXT_PUBLIC_SITE_URL || 'https://atabeh.ps';
  let rug;
  try {
    const response = await fetch(new URL('/images/rug-1.png', origin), { cache: 'force-cache' });
    if (response.ok) rug = await response.arrayBuffer();
  } catch {}
  return new ImageResponse(
    <div style={{ display:'flex', position:'relative', width:'100%', height:'100%', background:'#fdfbe6', overflow:'hidden' }}>
      {rug && <img src={rug} alt="" style={{ position:'absolute', width:'100%', height:1200, top:-570, left:0, objectFit:'cover' }} />}
      <div style={{ position:'absolute', inset:0, background:'linear-gradient(90deg,rgba(43,27,23,.94) 0%,rgba(43,27,23,.82) 42%,rgba(43,27,23,.06) 100%)' }} />
      <div style={{ display:'flex', flexDirection:'column', justifyContent:'center', padding:'70px', width:'75%', color:'#fff', position:'relative' }}>
        <div style={{ fontSize:34, color:'#e9c776', marginBottom:22, fontWeight:700 }}>MANAR AL ATABEH CARPETS</div>
        <div style={{ fontSize:74, fontWeight:800, lineHeight:1.2, marginBottom:22 }}>Atabeh Carpets</div>
        <div style={{ fontSize:35, color:'#fff1d2' }}>Carpets & Rugs · Nablus, Palestine</div>
        <div style={{ marginTop:36, height:5, width:130, background:'#d4af4f' }} />
        <div style={{ fontSize:27, marginTop:20, color:'#fdfbe6' }}>atabeh.ps</div>
      </div>
    </div>, { ...size }
  );
}
