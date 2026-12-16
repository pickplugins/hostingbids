import Image from "next/image";

// The HostingBids logo: public/brand/hostingbids-logo.svg, traced from the logo PNG
// (viewBox 1603×370, transparent background). The navy lettering needs a light
// background, so in dark mode it sits on a white tile.
export function Logo({ height = 32 }: { height?: number }) {
  const width = Math.round((1603 / 370) * height);
  return (
    <span className="inline-flex rounded-md dark:bg-white dark:px-1.5 dark:py-0.5">
      <Image src="/brand/hostingbids-logo.svg" alt="HostingBids" width={width} height={height} priority unoptimized />
    </span>
  );
}
