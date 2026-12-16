import { notFound } from "next/navigation";
import { months, getMonthBySlug } from "@/data/months";
import MonthCardView from "@/components/MonthCardView";

type PageProps = {
  params: Promise<{ month: string }>;
};

export function generateStaticParams() {
  return months.map((m) => ({
    month: m.slug,
  }));
}

export async function generateMetadata({ params }: PageProps) {
  const { month } = await params;
  const data = getMonthBySlug(month);

  if (!data) {
    return { title: "Měsíc nenalezen" };
  }

  return {
    title: `${data.name} ${data.year} | Kalendář A+L`,
  };
}

export default async function MonthPage({ params }: PageProps) {
  const { month } = await params;
  const data = getMonthBySlug(month);

  if (!data) {
    notFound();
  }

  const currentIndex = months.findIndex((m) => m.slug === data.slug);
  const prevMonth = currentIndex > 0 ? months[currentIndex - 1] : null;
  const nextMonth =
    currentIndex < months.length - 1 ? months[currentIndex + 1] : null;

  return (
    <MonthCardView
      key={data.slug}
      month={data}
      prevMonth={prevMonth}
      nextMonth={nextMonth}
    />
  );
}