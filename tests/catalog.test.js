import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { exhibitionFiles } from '../tools/catalog.js';

const photo = {
  id: 'river_7', category: 'night', filename: 'shore.webp', status: 'finished',
  width: 3000, height: 2000, alt: 'Lights reflected on the river', featured: true,
  space: '/photos/river_7-space.webp', thumb: '/photos/river_7-thumb.webp',
  src: '/photos/river_7-view.webp',
};

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'gallery-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'photos'));
  const put = (name, body = 'fixture') => writeFileSync(join(root, name), body);
  const catalog = rows => put('photos.json', JSON.stringify(rows));
  put('.nojekyll', '');
  put('favicon.svg');
  for (const key of ['space', 'thumb', 'src']) put(photo[key]);
  catalog([photo]);
  return { root, put, catalog, files: () => exhibitionFiles(root) };
}

test('the site receives only its listed renditions and fixed public files', t => {
  const { put, files } = fixture(t);
  put('photos/retired-view.webp');
  put('notes.txt');
  assert.deepEqual(files(), [
    '.nojekyll', 'favicon.svg', 'photos.json',
    'photos/river_7-space.webp', 'photos/river_7-thumb.webp', 'photos/river_7-view.webp',
  ]);
});

test('no empty, unapproved, ambiguous or private records', t => {
  const { catalog, files } = fixture(t);
  for (const rows of [[], [photo, { ...photo, id: 'RIVER_7' }], [photo, photo]]) {
    catalog(rows);
    assert.throws(files);
  }
  for (const change of [
    { status: 'draft' }, { status: undefined }, { editNote: 'not for display' },
    { alt: {} }, { featured: 'false' }, { filename: 'folder/a.jpg' }, { filename: 'folder\\a.jpg' },
    { id: '../outside' }, { category: 'unsorted' }, { height: 0 }, { width: 3.5 },
    { src: '/photos/retired-view.webp' }, { space: photo.thumb }, { thumb: undefined },
  ]) {
    catalog([{ ...photo, ...change }]);
    assert.throws(files, Error, JSON.stringify(change));
  }
});

test('a missing or empty rendition is a build error', t => {
  const { root, files, put } = fixture(t);
  put(photo.thumb, '');
  assert.throws(files, /Invalid asset/);
  rmSync(join(root, photo.thumb));
  assert.throws(files, /ENOENT/);
});
