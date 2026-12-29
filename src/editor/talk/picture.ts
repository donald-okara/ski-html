import { PICTURE } from '../text/outline';

export interface Picture {
  alt: string;
  address: string;
  /** The words after the address, as written. */
  title: string;
}

export const readPicture = (line: string): Picture => {
  const [, alt = '', address = '', title = ''] = line.match(PICTURE) ?? [];
  return { alt: alt.replace(/\\([\\[\]])/g, '$1'), address: address.replace(/^<|>$/g, ''), title };
};
export const writePicture = ({ alt, address, title }: Picture) =>
  `![${alt.replace(/\s+/g, ' ').replace(/[\\[\]]/g, '\\$&')}](${/[\s()]/.test(address) ? `<${address}>` : address}${title})`;

/** "IMG_my-cat 2.png" is a start for a description: "IMG my cat 2". */
export const altFrom = (name: string) => name.replace(/\.[^.]*$/, '').replace(/[-_\s]+/g, ' ').trim();

/** Where the page finds it. The talk is served from the top, so "images/a.png" is too. */
export const pictureSource = (address: string) => (/^(https?:|data:|\/)/i.test(address) ? address : `/${address.replace(/^\.\//, '')}`);
