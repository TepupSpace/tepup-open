import NewStoryClient from './NewStoryClient';

export const metadata = { title: 'Thêm câu chuyện' };

export default async function Page({ searchParams }: { searchParams: Promise<{ characterId?: string }> }) {
  const { characterId } = await searchParams;
  return <NewStoryClient initialCharacterId={typeof characterId === 'string' ? characterId : undefined} />;
}
