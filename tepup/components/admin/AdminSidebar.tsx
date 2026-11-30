'use client';

import Link from '@/components/ui/AppLink';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  LayoutDashboard,
  BookOpen,
  Library,
  Users,
  BookMarked,
  Settings,
  ChevronLeft,
  Menu,
  X,
  CheckSquare,
  UserCog,
  Lightbulb,
  Puzzle,
  Bot,
  ClipboardCheck,
  History,
  Bell,
  ScrollText,
  BarChart3,
} from 'lucide-react';
import { useId, useRef, useState, useSyncExternalStore } from 'react';
import FocusTrap from 'focus-trap-react';
import { canReviewContent } from '@/lib/role-utils';
import type { UserRole } from '@prisma/client';

// Nhóm menu theo chức năng. `label: null` = nhóm không có tiêu đề (nằm trên cùng).
// `hidden: true` = ẩn khỏi sidebar nhưng route vẫn truy cập được trực tiếp.
const menuGroups = [
  {
    label: null,
    items: [
      {
        title: 'Bảng điều khiển',
        href: '/admin',
        icon: LayoutDashboard,
        minRole: 'LEARNER' as const,
      },
      {
        title: 'Duyệt nội dung',
        href: '/admin/reviews',
        icon: CheckSquare,
        minRole: 'REVIEWER' as const,
      },
      {
        title: 'Yêu cầu duyệt',
        href: '/admin/review-requests',
        icon: ClipboardCheck,
        minRole: 'REVIEWER' as const,
      },
      {
        title: 'Thay đổi gần đây',
        href: '/admin/recent-changes',
        icon: History,
        minRole: 'REVIEWER' as const,
      },
      {
        title: 'Thông báo',
        href: '/admin/notifications',
        icon: Bell,
        minRole: 'REVIEWER' as const,
      },
    ],
  },
  {
    label: 'Nội dung truyện',
    items: [
      {
        title: 'Nhân vật',
        href: '/admin/characters',
        icon: Users,
        minRole: 'ADMIN' as const,
      },
      {
        title: 'Câu chuyện',
        href: '/admin/stories',
        icon: BookMarked,
        minRole: 'ADMIN' as const,
      },
    ],
  },
  {
    label: 'Nội dung học',
    items: [
      {
        // Danh mục và khoá học quản lý chung một trang (sắp xếp, chuyển danh mục).
        title: 'Khóa học & danh mục',
        href: '/admin/courses',
        icon: BookOpen,
        minRole: 'ADMIN' as const,
        alsoMatches: ['/admin/categories'],
      },
      {
        // Một chỗ cho mọi loại mục: chủ đề, nguồn, thuật ngữ, viết tắt, công cụ, bài đọc
        // (tài liệu cũ ở /admin/library đã được xếp lại thành các loại này).
        title: 'Thư viện',
        href: '/admin/library-entries',
        icon: Library,
        minRole: 'ADMIN' as const,
      },
      {
        title: 'Dùng AI của bạn',
        href: '/contributor/ai-guide',
        icon: Bot,
        minRole: 'ADMIN' as const,
      },
      {
        title: 'Trình tạo block',
        href: '/admin/custom-blocks',
        icon: Puzzle,
        minRole: 'ADMIN' as const,
        hidden: true,
      },
    ],
  },
  {
    label: 'Hệ thống',
    items: [
      {
        title: 'Người dùng',
        href: '/admin/users',
        icon: UserCog,
        minRole: 'ADMIN' as const,
      },
      {
        title: 'Yêu cầu tính năng',
        href: '/admin/feature-requests',
        icon: Lightbulb,
        minRole: 'ADMIN' as const,
      },
      {
        title: 'Số liệu học',
        href: '/admin/analytics',
        icon: BarChart3,
        minRole: 'ADMIN' as const,
      },
      {
        title: 'Nhật ký quản trị',
        href: '/admin/audit-log',
        icon: ScrollText,
        minRole: 'ADMIN' as const,
      },
    ],
  },
];

/** Same breakpoint as Tailwind's `lg:`: from here the sidebar is always shown. */
const DESKTOP_QUERY = '(min-width: 1024px)';

function subscribeDesktop(onChange: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

/** Server render assumes desktop; phones correct it right after hydration. */
function useIsDesktop() {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true,
  );
}

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2';

/**
 * Admin sidebar.
 * - Desktop (lg+): always shown; the chevron collapses it to icons only (names stay as
 *   sr-only text and tooltips).
 * - Small screens: an off-canvas drawer. Closed, it is `inert`, so its links leave the
 *   Tab order. Open, focus moves in and is trapped; Escape, the close button or a click on
 *   the backdrop closes it and focus returns to the menu button.
 */
export default function AdminSidebar() {
  const pathname = usePathname();
  const isDesktop = useIsDesktop();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: session } = useSession();
  const userRole = (session?.user?.role || 'LEARNER') as UserRole;
  const asideId = useId();
  const navId = useId();
  const groupId = useId();
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  // Icons-only mode exists on desktop only; the phone drawer always shows names.
  const iconsOnly = isDesktop && collapsed;
  const drawerOpen = !isDesktop && mobileOpen;

  const visibleGroups = menuGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if ('hidden' in item && item.hidden) return false;
        if (item.minRole === 'ADMIN') return userRole === 'ADMIN';
        if (item.minRole === 'REVIEWER') return canReviewContent(userRole);
        return true;
      }),
    }))
    .filter((group) => group.items.length > 0);

  const linkClass = (isActive: boolean) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-full transition-colors ${focusRing} ${
      isActive ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-gray-700 hover:bg-white'
    }`;

  // Following a link on a phone closes the drawer (the page changes underneath it).
  const closeDrawer = () => setMobileOpen(false);

  return (
    <>
      {/* Mobile backdrop: purely visual. A click on it closes the drawer through the focus
          trap's clickOutsideDeactivates. */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 bg-black/50 z-40 lg:hidden transition-opacity ${
          mobileOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Mobile menu button */}
      <button
        ref={menuButtonRef}
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Mở menu quản trị"
        aria-expanded={drawerOpen}
        aria-controls={asideId}
        className={`fixed top-3 left-4 z-50 lg:hidden p-2 bg-white text-gray-700 rounded-full shadow-md ${focusRing}`}
      >
        <Menu className="w-5 h-5" aria-hidden="true" />
      </button>

      <FocusTrap
        active={drawerOpen}
        focusTrapOptions={{
          escapeDeactivates: true,
          clickOutsideDeactivates: true,
          returnFocusOnDeactivate: true,
          setReturnFocus: () => menuButtonRef.current ?? false,
          onDeactivate: closeDrawer,
          fallbackFocus: () => menuButtonRef.current ?? document.body,
        }}
      >
        <aside
          id={asideId}
          aria-label="Menu quản trị"
          // Closed drawer on a small screen is off-screen: keep it out of the Tab order and
          // the accessibility tree (WCAG 2.4.3, 2.4.11).
          inert={!isDesktop && !mobileOpen}
          className={`fixed top-0 left-0 h-full w-64 flex flex-col staff-side border-r z-50 transition-all duration-300 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          } lg:translate-x-0 ${collapsed ? 'lg:w-20' : ''}`}
        >
          {/* Logo */}
          <div className="h-16 flex-shrink-0 flex items-center justify-between px-4">
            <Link
              href="/admin"
              onClick={closeDrawer}
              className={`staff-logo rounded-xl ${focusRing}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- biểu tượng cố định, next/image chỉ thêm wrapper thừa */}
              <img src="/paper/favicon.svg" alt="" width={36} height={36} />
              <span className={iconsOnly ? 'sr-only' : undefined}>
                <span className="staff-logo__name">Tépup</span>
                <span className="staff-logo__area">Quản trị</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
              aria-expanded={!collapsed}
              aria-controls={navId}
              title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
              className={`hidden lg:flex p-1.5 hover:bg-gray-100 rounded-lg transition-colors ${focusRing}`}
            >
              <ChevronLeft
                aria-hidden="true"
                className={`w-5 h-5 text-gray-500 transition-transform ${collapsed ? 'rotate-180' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Đóng menu"
              className={`lg:hidden p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors ${focusRing}`}
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Navigation */}
          <nav
            id={navId}
            aria-label="Quản trị"
            className="flex-1 min-h-0 p-4 space-y-4 overflow-y-auto"
          >
            {visibleGroups.map((group, groupIndex) => {
              const labelId = `${groupId}-${groupIndex}`;
              return (
                <div key={group.label ?? `group-${groupIndex}`} className="space-y-1">
                  {group.label && (
                    <>
                      {iconsOnly && <div aria-hidden="true" className="mx-3 border-t border-gray-200" />}
                      <p
                        id={labelId}
                        className={
                          iconsOnly
                            ? 'sr-only'
                            : 'px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-gray-500'
                        }
                      >
                        {group.label}
                      </p>
                    </>
                  )}

                  <ul className="space-y-1" aria-labelledby={group.label ? labelId : undefined}>
                    {group.items.map((item) => {
                      const isActive =
                        pathname === item.href ||
                        (item.href !== '/admin' && pathname.startsWith(item.href)) ||
                        ('alsoMatches' in item && (item.alsoMatches as string[]).some((p) => pathname.startsWith(p)));
                      const Icon = item.icon;

                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={closeDrawer}
                            aria-current={isActive ? 'page' : undefined}
                            className={linkClass(isActive)}
                            title={iconsOnly ? item.title : undefined}
                          >
                            <Icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
                            <span className={iconsOnly ? 'sr-only' : 'font-medium'}>
                              {item.title}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </nav>

          {/* Settings at bottom - all users. In normal flow after the scrolling nav, so they never overlap. */}
          <div className="flex-shrink-0 p-4 border-t border-gray-200">
            <Link
              href="/admin/settings"
              onClick={closeDrawer}
              aria-current={pathname === '/admin/settings' ? 'page' : undefined}
              className={linkClass(pathname === '/admin/settings')}
              title={iconsOnly ? 'Cài đặt' : undefined}
            >
              <Settings className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
              <span className={iconsOnly ? 'sr-only' : 'font-medium'}>Cài đặt</span>
            </Link>
          </div>
        </aside>
      </FocusTrap>
    </>
  );
}
