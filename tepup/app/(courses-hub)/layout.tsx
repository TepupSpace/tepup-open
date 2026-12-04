import type { Metadata } from 'next';
import { fraunces, beVietnam } from '@/lib/fonts/paper';
import PaperHeader from '@/components/paper/PaperHeader';
import BottomTabBar from '@/components/mobile/BottomTabBar';
import SiteFooter from '@/components/site-footer/SiteFooter';
import '../paper.css';
import './courses-hub.css';

/**
 * Layout riêng cho trang hub `/courses` (design demo-course-stories): nền giấy
 * (token chung trong app/paper.css), header pill. /story/**, /courses/[slug] (nhóm
 * paper) và /thu-vien/** (nhóm library) dùng cùng giao diện qua PaperShell.
 */

export const metadata: Metadata = {
  title: 'Khoá học — Tépup',
  description: 'Khám phá các khoá học của Tépup: học qua câu chuyện nhân vật và các môn nền tảng.',
};

export default function CoursesHubLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`paper ch ${fraunces.variable} ${beVietnam.variable}`}>
      <PaperHeader current="courses" />
      {/* Chừa chỗ cho thanh tab dính ở đáy trên mobile. */}
      <div className="ch-page pb-tab-bar md:pb-0">
        {children}
        <SiteFooter />
      </div>
      <BottomTabBar />
    </div>
  );
}
