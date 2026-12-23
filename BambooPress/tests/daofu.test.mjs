import assert from 'node:assert/strict';
import {books} from '../books.js';
import {findBook, loadBook, searchLibrary} from '../library.js';
import {search} from '../search.js';

assert.equal(new Set(books.map(book => book.id)).size, books.length);
const novel = await loadBook(findBook('daofu'));
assert.equal(novel.chapters.length, 1);
const [chapter] = novel.chapters;
assert.equal(chapter.paragraphs.length, 71);
assert.deepEqual(chapter.sceneBreaks, [10, 18, 37, 41, 64, 65]);
const ids = chapter.parts.map(part => part.id);
assert.equal(new Set(ids).size, 14);
assert.deepEqual([...new Set(chapter.paragraphs.flat().map(segment => segment.part))], ids);
assert.deepEqual(chapter.parts.map(part => part.author),
  ['纯鹿人', '开着', '#', '纯鹿人', '直升机', '开着', '直升机', '蛙男', '直升机', '开着', '直升机', '开着', '直升机', '开着']);
const {results} = await searchLibrary('这将成为我的课桌', search);
assert.ok(results.some(result => result.book.id === 'daofu' && result.index === 70));
