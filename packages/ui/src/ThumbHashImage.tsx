import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";

interface ThumbHashImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "className"> {
  src: string;
  placeholderUrl?: string | null;
  className?: string;
  imageClassName?: string;
  placeholderImageClassName?: string;
}

/** An image with a decoded ThumbHash shown until the real file has loaded. */
export function ThumbHashImage({
  src,
  placeholderUrl,
  alt = "",
  className = "",
  imageClassName = "size-full object-cover",
  placeholderImageClassName = "size-full object-cover",
  onLoad,
  ...props
}: ThumbHashImageProps) {
  const [loaded, setLoaded] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setLoaded(false);
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 0) setLoaded(true);
  }, [src]);

  return (
    <span className={`relative inline-block overflow-hidden ${className}`}>
      {placeholderUrl && <img src={placeholderUrl} alt="" aria-hidden="true" className={`absolute inset-0 ${placeholderImageClassName}`} />}
      <img
        {...props}
        ref={imageRef}
        src={src}
        alt={alt}
        onLoad={event => {
          setLoaded(true);
          onLoad?.(event);
        }}
        className={`relative z-10 ${imageClassName} ${placeholderUrl && !loaded ? "opacity-0" : "opacity-100"}`}
      />
    </span>
  );
}
