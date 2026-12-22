// The icons are imported as their address (Vite's assets).
declare module "*.webp" {
  const src: string;
  export default src;
}
