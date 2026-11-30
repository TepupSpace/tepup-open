import { redirect } from 'next/navigation';

// Nhân vật được quản lý chung với câu chuyện ở /admin/stories (trang gộp).
export default function Page() {
  redirect('/admin/stories');
}
