import NewCourseClient from './NewCourseClient';

export const metadata = { title: 'Thêm khóa học' };

export default async function Page({ searchParams }: { searchParams: Promise<{ categoryId?: string }> }) {
  const { categoryId } = await searchParams;
  return <NewCourseClient initialCategoryId={typeof categoryId === 'string' ? categoryId : undefined} />;
}
