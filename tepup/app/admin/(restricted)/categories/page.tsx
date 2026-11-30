import { redirect } from 'next/navigation';

// Danh mục được quản lý chung với khoá học ở /admin/courses (trang gộp).
export default function Page() {
  redirect('/admin/courses');
}
