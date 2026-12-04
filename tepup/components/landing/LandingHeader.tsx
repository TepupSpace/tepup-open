'use client';

import { useEffect, useRef, useState } from 'react';
import Link from '@/components/ui/AppLink';
import { IconArrowUpRight } from './icons';

/**
 * Header pill nổi của landing v2 (Figma 140:5491 › Frame 1597880615).
 *
 * Chỉ dùng cho trang `/`. Các trang marketing khác vẫn dùng MarketingHeader —
 * header này nổi đè lên hero nền tối màu nên đặt ở trang nền trắng sẽ hụt nền.
 *
 * Nền: ở đầu trang header trong suốt (không có dải giấy sau lưng). Cuộn quá
 * SCROLLED_AT px thì dải nền giấy đặc hiện dần (.is-scrolled), để logo và menu
 * không chìm vào chữ/nhân vật trôi bên dưới.
 *
 * Menu mobile: luôn có trong DOM (ẩn bằng opacity/visibility + `inert`) để mở và
 * đóng có chuyển động. Khi mở: chạm ra ngoài menu thì đóng, Escape đóng,
 * khoá cuộn trang, focus vào link đầu; đóng thì focus trả về nút ☰.
 */

/** Cuộn quá bao nhiêu px thì bật nền cho header. */
const SCROLLED_AT = 8;

const NAV = [
  { href: '#gioi-thieu', label: 'Giới thiệu' },
  { href: '#cach-hoc', label: 'Cách học' },
  { href: '#dong-gop', label: 'Đóng góp' },
];

export default function LandingHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // setState với cùng giá trị thì React bỏ qua, nên mỗi lần cuộn chỉ tốn một phép so sánh.
    const onScroll = () => setScrolled(window.scrollY > SCROLLED_AT);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const backdrop = backdropRef.current;
    const burger = burgerRef.current;

    // Đóng và trả focus về nút ☰ (chỉ khi focus đang ở trong menu, để không
    // giật focus của người đang làm việc khác).
    const close = () => {
      if (menu?.contains(document.activeElement)) burger?.focus();
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };

    // Khoá cuộn trang phía sau trong lúc menu mở.
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = 'hidden';

    menu?.querySelector<HTMLElement>('a')?.focus({ preventScroll: true });
    document.addEventListener('keydown', onKey);
    // Lớp phủ trong suốt (aria-hidden) chỉ để bắt chạm ra ngoài menu; gắn listener thẳng thay vì
    // biến nó thành nút: Escape và nút ☰ đã là đường đóng cho bàn phím.
    backdrop?.addEventListener('click', close);
    return () => {
      root.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
      backdrop?.removeEventListener('click', close);
    };
  }, [open]);

  return (
    <>
      <header className={`lp-hdr${open ? ' is-open' : ''}${scrolled ? ' is-scrolled' : ''}`}>
        <button
          ref={burgerRef}
          type="button"
          className="lp-burger"
          aria-label={open ? 'Đóng menu' : 'Mở menu'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>

        <Link href="/" aria-label="Tépup — về trang chủ">
          {/* eslint-disable-next-line @next/next/no-img-element -- logo cố định 60px, next/image chỉ thêm wrapper thừa */}
          <img className="lp-hdr__logo" src="/landing/logo.webp" alt="Tépup" width={147} height={60} />
        </Link>

        <nav className="lp-hdr__nav" aria-label="Điều hướng trang giới thiệu">
          {NAV.map((item, i) => (
            <a key={item.href} href={item.href} className={i === 0 ? 'is-active' : undefined}>
              {item.label}
            </a>
          ))}
        </nav>

        <Link href="/courses" className="lp-cta">
          Bắt đầu học
          <span className="lp-cta__dot">
            <IconArrowUpRight />
          </span>
        </Link>

        {/* dropdown mobile: CSS ẩn/hiện có chuyển động theo .lp-hdr.is-open; `inert`
            khi đóng để link không nhận focus/tab. --i: thứ tự hiện nối tiếp. */}
        <div className="lp-mmenu" ref={menuRef} inert={!open}>
          {NAV.map((item, i) => (
            <a
              key={item.href}
              href={item.href}
              className={i === 0 ? 'is-active' : undefined}
              style={{ '--i': i } as React.CSSProperties}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <Link
            href="/courses"
            className="lp-cta"
            style={{ '--i': NAV.length } as React.CSSProperties}
            onClick={() => setOpen(false)}
          >
            Bắt đầu học
            <span className="lp-cta__dot">
              <IconArrowUpRight />
            </span>
          </Link>
        </div>
      </header>
      {/* lớp phủ trong suốt sau menu mobile: chạm ra ngoài thì đóng (≤640px) */}
      <div ref={backdropRef} className={`lp-mbackdrop${open ? ' is-open' : ''}`} aria-hidden="true" />
    </>
  );
}
