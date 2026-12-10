import Image from "next/image";
import { cn } from "@/lib/utils";

export function PixelatedImage({
  src,
  alt,
  width,
  height,
  className,
  pixelated = true,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  pixelated?: boolean;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      unoptimized
      className={cn(pixelated && "[image-rendering:pixelated]", className)}
    />
  );
}
