"use client";

import NextImage from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

export default function Image({
  src,
  alt,
  className = "",
  fade = true,
  onLoad,
  ...props
}: React.ComponentProps<typeof NextImage> & { fade?: boolean }) {
  const source =
    typeof src === "string"
      ? src
      : "default" in src
        ? src.default.src
        : src.src;
  const [loadedSource, setLoadedSource] = useState<string>();

  return (
    <NextImage
      src={src}
      alt={alt}
      className={cn(
        fade && "motion-safe:transition-opacity motion-safe:duration-600",
        className,
        fade && loadedSource !== source && "motion-safe:opacity-0",
      )}
      onLoad={(event) => {
        if (fade) setLoadedSource(source);
        onLoad?.(event);
      }}
      {...props}
    />
  );
}
