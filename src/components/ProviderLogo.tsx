"use client";

import { useEffect, useRef, useState } from "react";

const SIZES = {
  xs: { box: "size-5 rounded-md", img: "size-3.5", text: "text-[10px]" },
  sm: { box: "size-7 rounded-lg", img: "size-4.5", text: "text-xs" },
  md: { box: "size-9 rounded-xl", img: "size-6", text: "text-sm" },
  lg: { box: "size-14 rounded-2xl", img: "size-9", text: "text-2xl" },
};

/**
 * The company's favicon, loaded from its own site, on a white tile so dark or
 * transparent icons stay visible in dark mode. Falls back to the first letter
 * when there is no URL or the image fails to load.
 */
export function ProviderLogo({ name, src, size = "md" }: { name: string; src?: string | null; size?: keyof typeof SIZES }) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const s = SIZES[size];

  /* An image can fail before hydration, when onError isn't attached yet. */
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth === 0) setFailed(true);
  }, [src]);

  if (!src || failed) {
    return (
      <span aria-hidden className={`grid shrink-0 place-items-center bg-gradient-to-br from-accent to-accent-2 font-semibold text-white ${s.box} ${s.text}`}>
        {name.charAt(0)}
      </span>
    );
  }
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center bg-white ring-1 ring-line ring-inset ${s.box}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a remote favicon from the provider's own site; next/image would need every host allow-listed */}
      <img ref={img} src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={`object-contain ${s.img}`} />
    </span>
  );
}
