import Numerix from "@/features/games/numerix/game";
export const metadata = { title: "Numerix" };
export default async function Page({ searchParams }: { searchParams: Promise<{ modus?: string | string[] }> }) {
  const { modus } = await searchParams;
  return <Numerix daily={modus === "dagens"} />;
}
