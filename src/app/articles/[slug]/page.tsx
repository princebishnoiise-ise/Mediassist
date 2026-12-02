import { articles, getArticle } from "@/lib/articles";
import { notFound } from "next/navigation";
import { ArticleContent } from "@/components/article-content";

export function generateStaticParams() {
  return articles.map((a) => ({ slug: a.slug }));
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();

  return <ArticleContent article={article} />;
}
