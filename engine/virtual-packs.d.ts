declare module 'virtual:allquery-packs' {
  import type { PackFile } from './packs.js';
  const files: { source: string; file: PackFile }[];
  export default files;
}
