import assert from 'node:assert/strict';
import { test } from 'node:test';
import { altFrom, readPicture, writePicture } from './picture';
import { outline } from '../text/outline';
import { splitLines } from '../text/lines';

test('a picture line can be taken apart and put back', () => {
  for (const line of ['![A cat](images/cat.png)', '![](a.png "Title")', '![a \\[b\\] \\\\](<my cat.png>)']) assert.equal(writePicture(readPicture(line)), line);
  assert.equal(readPicture('![a \\[b\\]](x.png)').alt, 'a [b]');
  const odd = writePicture({ alt: 'x](y) [\\', address: 'a (1).png', title: '' });
  assert.equal(outline(splitLines(`:: scene A\n${odd}`)).slides[0].steps[0].items[0].kind, 'picture');
  assert.equal(readPicture(odd).alt, 'x](y) [\\');
  assert.equal(altFrom('my_cat-photo.final.PNG'), 'my cat photo.final');
});
