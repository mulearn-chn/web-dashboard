import { PublicInsights } from "@/components/EventInsights";

export const metadata = { title: "Event insights | μLearn CHN", robots: { index: false } };

export default async function InsightsPage({ params }: { params: Promise<{ slug: string }> }) {
  return <PublicInsights slug={(await params).slug} />;
}
