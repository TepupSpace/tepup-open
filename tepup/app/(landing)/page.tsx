import LandingHeader from '@/components/landing/LandingHeader';
import HeroScroller from '@/components/landing/HeroScroller';
import HowSection from '@/components/landing/sections/HowSection';
import OpenSection from '@/components/landing/sections/OpenSection';
import FinalCta from '@/components/landing/sections/FinalCta';
import SiteFooter from '@/components/site-footer/SiteFooter';

/**
 * Trang chủ v2.
 *
 * Hai section đầu port 1:1 từ tepup-demo-v2/demo-landing-v2.html (dải cuộn dính
 * 250vh, hai trang chồng nhau). Các section sau dựng theo Figma
 * "Web Design - Tepup" (kích thước rà lại theo node 169:6225). Footer là
 * SiteFooter dùng chung với các trang công khai khác.
 */

export default function LandingPage() {
  return (
    <>
      <LandingHeader />
      <main id="main-content">
        <HeroScroller />

        <div className="lp-flow">
          <div className="lp-sections">
            <HowSection />
            <OpenSection />
            <FinalCta />
          </div>
          <SiteFooter />
        </div>
      </main>
    </>
  );
}
