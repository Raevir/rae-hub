import { useEffect, useState, type ImgHTMLAttributes } from "react";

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

  useEffect(() => setLoaded(false), [src]);

  return (
    <span className={`relative inline-block overflow-hidden ${className}`}>
      {placeholderUrl && <img src={placeholderUrl} alt="" aria-hidden="true" className={`absolute inset-0 ${placeholderImageClassName}`} />}
      <img
        {...props}
        src={src}
        alt={alt}
        onLoad={event => {
          setLoaded(true);
          onLoad?.(event);
        }}
        className={`${imageClassName} ${placeholderUrl && !loaded ? "opacity-0" : "opacity-100"}`}
      />
    </span>
  );
}
