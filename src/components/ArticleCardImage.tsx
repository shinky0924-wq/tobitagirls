import { useState, useEffect, memo, FC } from 'react';
import { BookOpen } from 'lucide-react';
import { getWebpUrlIfAvailable } from '../utils/webpManifest';

interface ArticleCardImageProps {
  src?: string;
  alt?: string;
  categoryLabel?: string;
  category?: string;
  className?: string;
  isDetailHero?: boolean;
}

const DEFAULT_FALLBACK_IMAGE = '/images/col_beginner_guide_art_1787803245812.jpg';

const normalizeUrl = (originalUrl?: string): string => {
  if (!originalUrl) return DEFAULT_FALLBACK_IMAGE;
  const trimmed = originalUrl.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const filename = trimmed.split('/').pop()?.split('?')[0] || '';
  if (!filename) return DEFAULT_FALLBACK_IMAGE;
  return `/images/${filename}`;
};

export const ArticleCardImage: FC<ArticleCardImageProps> = memo(({
  src,
  alt = '',
  categoryLabel,
  className = '',
  isDetailHero = false,
}) => {
  const normalizedInitial = normalizeUrl(src);
  const [imgSrc, setImgSrc] = useState<string>(normalizedInitial);
  const [disableWebp, setDisableWebp] = useState<boolean>(false);
  const [retryCount, setRetryCount] = useState<number>(0);
  const [failed, setFailed] = useState<boolean>(false);
  const [triedFallback, setTriedFallback] = useState<boolean>(false);

  useEffect(() => {
    setImgSrc(normalizeUrl(src));
    setDisableWebp(false);
    setRetryCount(0);
    setFailed(false);
    setTriedFallback(false);
  }, [src]);

  const webpSrc = !disableWebp && !triedFallback ? getWebpUrlIfAvailable(imgSrc) : null;

  const handleError = () => {
    // 1. If <source type="image/webp"> was active, first retry the exact original raster file without WebP
    if (webpSrc && !disableWebp) {
      setDisableWebp(true);
      return;
    }

    // 2. Transient proxy/network blip: retry the exact article image once with cache-busting query
    if (!triedFallback && retryCount < 1) {
      setRetryCount(1);
      const base = imgSrc.split('?')[0];
      setImgSrc(`${base}?v=retry1`);
      return;
    }

    // 3. Fallback to default editorial image (plain raster, no WebP source)
    if (!triedFallback) {
      setTriedFallback(true);
      setDisableWebp(true);
      setImgSrc(DEFAULT_FALLBACK_IMAGE);
      return;
    }

    // 4. True last-resort placeholder
    setFailed(true);
  };

  if (failed) {
    return (
      <div className={`relative w-full h-full overflow-hidden bg-gradient-to-br from-rose-100 to-pink-200 flex flex-col items-center justify-center text-secondary p-4 ${className}`}>
        <BookOpen className="w-8 h-8 opacity-70 mb-1" />
        <span className="text-xs font-bold">{categoryLabel || 'お仕事コラム'}</span>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#FAF4F6] flex items-center justify-center ${className}`}>
      <picture className="w-full h-full block">
        {webpSrc && <source srcSet={webpSrc} type="image/webp" />}
        <img
          src={imgSrc}
          alt={alt}
          loading={isDetailHero ? 'eager' : 'lazy'}
          fetchPriority={isDetailHero ? 'high' : undefined}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={handleError}
          className={`w-full h-full object-cover transition-transform duration-300 ${
            !isDetailHero ? 'group-hover:scale-[1.02]' : ''
          }`}
        />
      </picture>
    </div>
  );
});

ArticleCardImage.displayName = 'ArticleCardImage';

