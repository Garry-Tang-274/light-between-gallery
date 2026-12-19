import { readFileSync, lstatSync } from 'node:fs';
import { resolve } from 'node:path';

const sizes = { space: 'space', thumb: 'thumb', src: 'view' };
const categories = new Set(['wild', 'street', 'city', 'night', 'nature']);
const fields = new Set([
  'id', 'category', 'filename', 'width', 'height', 'featured', 'status',
  'alt', 'date', 'camera', ...Object.keys(sizes),
]);

// Never copy the public directory wholesale: it may contain earlier exports.
export function exhibitionFiles(publicDir) {
  const catalog = JSON.parse(readFileSync(resolve(publicDir, 'photos.json'), 'utf8'));
  if (!Array.isArray(catalog) || !catalog.length) throw new Error('No finished photographs.');
  const names = ['.nojekyll', 'favicon.svg', 'photos.json'];
  const seen = new Set();
  if (!lstatSync(resolve(publicDir, 'photos')).isDirectory()) {
    throw new Error('Use a local photos directory, not a link.');
  }
  for (const row of catalog) {
    const { id, category, filename, status, width, height } = row;
    if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(id) || seen.has(id.toLowerCase())) {
      throw new Error('Invalid or duplicate photo ID.');
    }
    seen.add(id.toLowerCase());
    if (status !== 'finished') throw new Error('Only finished photographs can be built.');
    if ('featured' in row && typeof row.featured !== 'boolean') throw new Error('Invalid featured flag: ' + id);
    if (!categories.has(category) || ![width, height].every(n => Number.isSafeInteger(n) && n > 0)) {
      throw new Error('Invalid category or dimensions: ' + id);
    }
    if (Object.keys(row).some(key => !fields.has(key))) throw new Error('Unexpected catalog field: ' + id);
    if (!filename || typeof filename !== 'string' || /[/\\:\u0000-\u001F]/.test(filename)) {
      throw new Error('A filename must be a public label, not a path: ' + id);
    }
    for (const key of ['alt', 'camera', 'date']) {
      if (row[key] !== undefined && typeof row[key] !== 'string') throw new Error('Invalid ' + key + ': ' + id);
    }
    for (const [key, suffix] of Object.entries(sizes)) {
      const path = 'photos/' + id + '-' + suffix + '.webp';
      if (row[key] !== '/' + path) throw new Error('Unexpected image path: ' + id);
      names.push(path);
    }
  }
  for (const name of names) {
    const info = lstatSync(resolve(publicDir, name));
    if (!info.isFile() || (!info.size && name !== '.nojekyll')) throw new Error('Invalid asset: ' + name);
  }
  return names;
}
