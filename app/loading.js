import HomeHeroContent from '../components/HomeHeroContent';

// A stable loading shell prevents the homepage header and full-screen hero
// from jumping when async settings resolve and the page streams in.
export default function Loading(){
  return <main id="main-content" className="clean-home">
    <section className="hero-full-v27 clean-home-hero" aria-label="منار العتبة للسجاد والموكيت" style={{backgroundImage:'url("/images/room-living.webp")'}}>
      <HomeHeroContent/>
    </section>
  </main>;
}
