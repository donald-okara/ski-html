import typescript from 'highlight.js/lib/languages/typescript';
import type { Grammar } from '../grammar';
import { more, NAMES, typeWords, withJsx } from './script';

export default {
  id: 'typescript', rules: withJsx(typescript), names: NAMES, words: typeWords,
  more: [[/(?<![\w$.])(?:keyof|infer|asserts|unique(?= symbol)|is(?= \w))(?=\s)/g, 'word'], ...more!],
} satisfies Grammar;
