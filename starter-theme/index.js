// The name of this theme, and the one it starts from. Colours and fonts are in theme.css.
import { alpenglow } from 'ski-html/alpenglow';
import 'ski-html/alpenglow/talk.css';

export default {
  ...alpenglow,
  id: 'ID', // theme.css uses the same word
  base: 'ski',
  name: 'NAME', // what people see in the editor
};
