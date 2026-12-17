/** The browser code of the report, bundled by tsup.config.ts at build time. */
declare module 'virtual:report-client' {
  const script: string;
  export default script;
}
