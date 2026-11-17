import HomeHeroContent from '../components/HomeHeroContent';

// A stable loading shell prevents the homepage header and full-screen hero
// from jumping when async settings resolve and the page streams in.
export default function Loading(){
  return <main id="main-content">
    <section className="hero-full-v27 atabeh-hero-original-v31" aria-label="Manar Al Atabeh Carpets" style={{backgroundImage:'url("/images/room-living.webp")'}}>
      <HomeHeroContent/>
    </section>
  </main>;
}
