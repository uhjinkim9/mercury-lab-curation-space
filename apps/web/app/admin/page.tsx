import AppMetricsPage from "./apps/[app]/[metric]/page";

export default function AdminPage({ searchParams }: {
  searchParams: Promise<{ presence?: string | string[] }>;
}) {
  return <AppMetricsPage params={Promise.resolve({ app: "identity", metric: "presence" })} searchParams={searchParams} />;
}
