// Checks a tag before a release, and writes the notes for it.
//   node scripts/release.mjs v0.2.0 [file for the notes]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** What the changelog says about a version, or undefined if it isn't there. */
export const notesFor = (changelog, version) => {
  const parts = changelog.split(/^## /m).slice(1);
  return parts.find((part) => part.split(/\s/, 1)[0] === version)?.replace(/^.*\n?/, '').trim();
};

/** Everything that is wrong with a release. `published` and `onMain` say what npm and git know. */
export const problemsWith = ({ tag, version, lock, changelog, published, onMain }) => {
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) return [`"${tag}" is not a version. Write it like v0.2.0.`];
  const wanted = tag.slice(1);
  return [
    ...(version === wanted ? [] : [`package.json has version ${version}, not ${wanted}.`]),
    ...(lock.version === wanted && lock.packages[''].version === wanted ? [] : [`package-lock.json has another version than ${wanted}.`]),
    ...(notesFor(changelog, wanted) ? [] : [`CHANGELOG.md says nothing under "## ${wanted}".`]),
    ...(onMain ? [] : ['This commit is not on main.']),
    ...(published ? [`${wanted} is on npm already.`] : []),
  ];
};

const main = async (tag = '', notes) => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const read = (file) => readFileSync(join(root, file), 'utf8');
  const { name, version } = JSON.parse(read('package.json'));
  const changelog = read('CHANGELOG.md');

  let onMain = true;
  try {
    // The commit of the tag itself, and only the main of the repository on GitHub.
    execFileSync('git', ['merge-base', '--is-ancestor', `refs/tags/${tag}^{commit}`, 'refs/remotes/origin/main'], { cwd: root, stdio: 'ignore' });
  } catch {
    onMain = false;
  }
  const reply = await fetch(`https://registry.npmjs.org/${name}/${tag.slice(1)}`);
  // Not knowing is a reason to stop too.
  if (![200, 404].includes(reply.status)) throw new Error(`npm answered with ${reply.status}. Try again later.`);

  const problems = problemsWith({ tag, version, lock: JSON.parse(read('package-lock.json')), changelog, published: reply.status === 200, onMain });
  for (const problem of problems) console.error(`✗ ${problem}`);
  if (problems.length) process.exit(1);
  if (notes) writeFileSync(notes, `${notesFor(changelog, tag.slice(1))}\n`);
  console.log(`✓ ${tag} is ready to publish.`);
};
if (process.argv[1] === fileURLToPath(import.meta.url)) await main(...process.argv.slice(2));
