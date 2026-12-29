/** Which version of the app this is and when it was built: at the bottom of the sidebar, and where that's
 *  only a rail or a drawer, of the start screen. */
export function Version({ className }: { className: string }) {
  return (
    <p className={`text-gray-500 tabular-nums ${className}`}>
      <span>Version {__APP_VERSION__}{__APP_COMMIT__ && ` (${__APP_COMMIT__})`}</span>
      <span>Built <time dateTime={__APP_BUILT__}>{new Date(__APP_BUILT__).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</time></span>
    </p>
  );
}
