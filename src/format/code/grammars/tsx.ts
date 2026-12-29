import type { Grammar } from '../grammar';
import typescript from './typescript';

export default { ...typescript, id: 'tsx' } satisfies Grammar;
