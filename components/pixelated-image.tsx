import Image from "next/image";
import { cn } from "@/lib/utils";

export function PixelatedImage({
  src,
  alt,
  width,
  height,
  className,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      unoptimized
      className={cn("[image-rendering:pixelated]", className)}
    />
  );
}
