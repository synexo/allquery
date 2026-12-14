/** Stand-in for the bundler's virtual:allquery-packs module, for tests. */
import { readPackDir } from '../../tools/packs.js';
export default readPackDir().map(({ source, file }) => ({ source, file }));
