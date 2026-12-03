import type { ImgHTMLAttributes } from 'react';
import { getWebpUrlIfAvailable } from '../utils/webpManifest';

interface WebpPictureProps extends ImgHTMLAttributes<HTMLImageElement> {
  pictureClassName?: string;
}

export default function WebpPicture({
  src,
  pictureClassName = 'block w-full h-full',
  decoding = 'async',
  ...imgProps
}: WebpPictureProps) {
  const webpSrc = getWebpUrlIfAvailable(src);
  return (
    <picture className={pictureClassName}>
      {webpSrc && <source srcSet={webpSrc} type="image/webp" />}
      <img src={src} decoding={decoding} {...imgProps} />
    </picture>
  );
}
