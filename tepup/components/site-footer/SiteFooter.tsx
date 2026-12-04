import Link from '@/components/ui/AppLink';
import LicenceFooterLine from '@/components/LicenceFooterLine';
import './site-footer.css';

/**
 * Chân trang dùng chung cho các trang công khai — Figma "Web Design - Tepup"
 * 169:6225 › 518:90868.
 *
 * Có mặt ở: trang chủ (landing), /courses, /courses/[slug] + /story/** (PaperShell),
 * /thu-vien/** và các trang marketing. KHÔNG đặt trong player (đáy màn dành cho
 * nút Tiếp tục) hay /admin, /contributor.
 *
 * Server component, HTML giống nhau cho mọi người → an toàn với cache công khai.
 * Tự mang màu và font fallback riêng (site-footer.css), nên đặt trong .lp hay
 * .paper đều ra cùng một dáng; font Fraunces / Be Vietnam lấy từ biến mà các
 * layout đó đã nạp.
 */

const LINKS = [
  { href: '/#gioi-thieu', label: 'Giới thiệu' },
  { href: '/contributor-guide', label: 'Cách đóng góp' },
  { href: '/du-lieu', label: 'Dữ liệu thu thập' },
  { href: '/courses', label: 'Khoá học' },
  { href: '/thu-vien', label: 'Thư viện' },
];

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__grid">
          <div className="site-footer__id">
            <Link href="/" aria-label="Tépup — về trang chủ">
              {/* eslint-disable-next-line @next/next/no-img-element -- logo cố định 60px, next/image chỉ thêm wrapper thừa */}
              <img
                className="site-footer__logo"
                src="/landing/logo.webp"
                alt="Tépup"
                width={147}
                height={60}
              />
            </Link>
            <p className="site-footer__tagline">Mã nguồn mở · Miễn phí · Ẩn danh</p>
          </div>

          <nav className="site-footer__nav" aria-label="Liên kết chân trang">
            {LINKS.map((link) =>
              link.href.startsWith('/#') ? (
                <a key={link.href} href={link.href}>
                  {link.label}
                </a>
              ) : (
                <Link key={link.href} href={link.href}>
                  {link.label}
                </Link>
              )
            )}
          </nav>

          <div className="site-footer__legal">
            <p className="site-footer__copy">
              © {new Date().getFullYear()} Tépup. Kiến thức công dân thực dụng bằng tiếng Việt.
            </p>
            <LicenceFooterLine
              className="site-footer__licence"
              linkClassName="site-footer__licence-link"
            />
          </div>
        </div>
      </div>
    </footer>
  );
}
