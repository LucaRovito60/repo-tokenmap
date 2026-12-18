/** The browser code of the report, bundled by tsup.config.ts at build time. */
declare module 'virtual:report-client' {
  const script: string;
  export default script;
}

/** Markdown files are inlined as text at build time (see tsup.config.ts). */
declare module '*.md' {
  const text: string;
  export default text;
}
