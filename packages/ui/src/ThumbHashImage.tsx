import { useLayoutEffect, useRef, useState, type ImgHTMLAttributes } from "react";

interface ThumbHashImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "className"> {
  src: string;
  placeholderUrl?: string | null;
  className?: string;
  imageClassName?: string;
  placeholderImageClassName?: string;
}

/**
 * An image with a decoded ThumbHash shown until the real file has loaded. The preview is then taken
 * away (it doesn't stay behind the image, where a transparent one would show it), and neither image
 * is lifted above the page: badges over it and sticky bars stay on top. The preview can't be
 * dragged or long-pressed, so a touch lands on what holds it. `style` (e.g. an object-position)
 * is the preview's too, so both show the same part.
 */
export function ThumbHashImage({
  src,
  placeholderUrl,
  alt = "",
  className = "",
  imageClassName = "size-full object-cover",
  placeholderImageClassName = "size-full object-cover",
  onLoad,
  style,
  ...props
}: ThumbHashImageProps) {
  /** The address that has loaded (so a new `src` shows its preview again until it has). */
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const loaded = loadedSrc === src;

  // One the browser already has is shown at once, without a frame of its preview.
  useLayoutEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 0) setLoadedSrc(src);
  }, [src]);

  const previewing = !!placeholderUrl && !loaded;
  return (
    <span className={`relative inline-block overflow-hidden ${className}`}>
      {previewing && (
        <img
          src={placeholderUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          loading={props.loading}
          style={style}
          className={`pointer-events-none absolute inset-0 ${placeholderImageClassName}`}
        />
      )}
      <img
        {...props}
        style={style}
        ref={imageRef}
        src={src}
        alt={alt}
        onLoad={event => {
          setLoadedSrc(src);
          onLoad?.(event);
        }}
        className={`${imageClassName} ${previewing ? "opacity-0" : ""}`}
      />
    </span>
  );
}
