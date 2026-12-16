import Image from "next/image";

// The HostingBids logo, traced from the logo PNG into public/brand/hostingbids-logo.svg
// (viewBox 1603×370). The site is dark only, so it uses hostingbids-logo-dark.svg: the same
// drawing with the navy "hosting" lettering and gavel made light.
export function Logo({ height = 32 }: { height?: number }) {
  const width = Math.round((1603 / 370) * height);
  return <Image src="/brand/hostingbids-logo-dark.svg" alt="HostingBids" width={width} height={height} priority unoptimized />;
}
