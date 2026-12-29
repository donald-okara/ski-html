import { sql, WORDS } from './sqlRules';

export default sql('sqlite', WORDS.sqlite, { dollars: false });
