import { getPersons } from "@/lib/api";
import InfinitePersonGrid from "@/components/persons/InfinitePersonGrid";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface PersonsPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function PersonsPage({ searchParams }: PersonsPageProps) {
  const params = await searchParams;
  const page = typeof params.page === "string" ? parseInt(params.page) : 1;
  const search = typeof params.search === "string" ? params.search : undefined;

  const data = await getPersons(page, 20, search);
  const persons = data?.data || [];

  return (
    <div className="bg-[#141414] min-h-screen px-4 md:px-16 py-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-white border-r-4 border-[var(--primary)] pr-4">
          بازیگران و هنرمندان
        </h1>
      </div>

      <InfinitePersonGrid initialPersons={persons} search={search} />
    </div>
  );
}


