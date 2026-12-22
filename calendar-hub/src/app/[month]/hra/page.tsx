import { notFound } from "next/navigation";
import { months, getMonthBySlug } from "@/data/months";
import MonthGameRouter from "@/components/GamePlaceholder";

type PageProps = {
  params: Promise<{ month: string }>;
};

export function generateStaticParams() {
  return months.map((m) => ({
    month: m.slug,
  }));
}

export default async function MonthGamePage({ params }: PageProps) {
  const { month } = await params;
  const data = getMonthBySlug(month);

  if (!data) {
    notFound();
  }

  return <MonthGameRouter month={data} />;
}
