/**
 * Markdown chapters are bundled as text modules.
 * See the `[[rules]]` block in wrangler.toml.
 */
declare module "*.md" {
  const content: string;
  export default content;
}
