'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
  FALLBACK_PRODUCT_IMAGE,
  isExternalImageSrc,
  isOptimizableImageSrc,
  isValidImageUrl,
} from '@/lib/product-image';

type ProductImageProps = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  sizes?: string;
  preload?: boolean;
  className?: string;
  fallbackSrc?: string;
};

export function ProductImage({
  src,
  alt,
  width,
  height,
  fill,
  sizes,
  preload,
  className,
  fallbackSrc = FALLBACK_PRODUCT_IMAGE,
}: ProductImageProps) {
  const safeSrc = isValidImageUrl(src) ? src.trim() : fallbackSrc;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const effectiveSrc = failedSrc === safeSrc ? fallbackSrc : safeSrc;
  const unoptimized = !isOptimizableImageSrc(effectiveSrc);
  const external = isExternalImageSrc(effectiveSrc);

  return (
    <Image
      src={effectiveSrc}
      alt={alt}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      fill={fill}
      sizes={sizes}
      preload={preload}
      unoptimized={unoptimized}
      referrerPolicy={external ? 'no-referrer' : undefined}
      className={className}
      onError={() => {
        if (effectiveSrc !== fallbackSrc) {
          setFailedSrc(safeSrc);
        }
      }}
    />
  );
}
