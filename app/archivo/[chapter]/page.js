import { notFound } from "next/navigation";
import Experience from "@/components/Experience";
import { levels } from "@/data/levels";

export function generateStaticParams() {
  return levels.map((chapter) => ({ chapter: chapter.id }));
}

export async function generateMetadata({ params }) {
  const { chapter: chapterId } = await params;
  const chapter = levels.find((item) => item.id === chapterId);

  if (!chapter) return {};

  return {
    title: chapter.title,
    description: `${chapter.title}: un desafío del Libro de los Cuentos.`,
  };
}

export default async function ChapterPage({ params }) {
  const { chapter: chapterId } = await params;
  const chapterExists = levels.some((item) => item.id === chapterId);

  if (!chapterExists) notFound();

  return <Experience key={chapterId} initialChapterId={chapterId} />;
}
