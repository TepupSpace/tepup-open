import Link from '@/components/ui/AppLink';
import { IconArrowUpRight } from '../icons';

/**
 * Banner CTA "Sẵn sàng bắt đầu" — Figma 169:6225 › 518:90908.
 *
 * Khối pill tối 1040×240 bên trái, tấm bưu thiếp cam (nghiêng -4°) đè lên mép
 * phải và tràn ra ngoài khối. Rê chuột vào chính bưu thiếp thì nó nghiêng nhẹ
 * sang phải và nhấc lên. Mobile: bưu thiếp lên trên, đè lên mép trên của khối tối.
 */

export default function FinalCta() {
  return (
    <section className="lp-final">
      <div className="lp-final__card">
        <div className="lp-final__head">
          <h2 className="lp-h2">
            <span className="lp-b">Sẵn sàng</span> bắt đầu
          </h2>
          <p className="lp-final__sub">
            Học thử 1 bài đầu tiên — chỉ mất <strong>5 phút.</strong>
          </p>
        </div>
        <Link href="/courses" className="lp-cta">
          Bắt đầu học
          <span className="lp-cta__dot">
            <IconArrowUpRight />
          </span>
        </Link>
      </div>
      {/* Khung đứng yên làm vùng rê chuột, chỉ ảnh bên trong nghiêng (xem CSS). */}
      <div className="lp-final__postcard" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- minh hoạ trang trí cố định, đã nén sẵn */}
        <img src="/landing/cta-postcard.webp" alt="" width={940} height={653} loading="lazy" />
      </div>
    </section>
  );
}
