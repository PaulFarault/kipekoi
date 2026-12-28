/** Style sheets for shadow trees are bundled as text: see scripts/build.ts. */
declare module "*.shadow.css" {
  const text: string;
  export default text;
}

/** What Firefox gives to content scripts, to act as the page itself. */
declare const content: { fetch: typeof fetch };
declare function cloneInto<T>(value: T, target: object): T;
