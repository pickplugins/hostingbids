import type { Metadata } from "next";
import { ArchivePage, archiveMetadata } from "@/components/ArchivePage";

export const generateMetadata = ({ searchParams }: PageProps<"/hosting">): Promise<Metadata> => archiveMetadata(searchParams);

/* Every type; one type has its own page at /hosting/[type]. Old ?type= links are redirected in src/proxy.ts. */
export default function HostingPage({ searchParams }: PageProps<"/hosting">) {
  return <ArchivePage searchParams={searchParams} />;
}
