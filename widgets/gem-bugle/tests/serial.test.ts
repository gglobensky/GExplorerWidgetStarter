import { test } from 'node:test'
import assert from 'node:assert/strict'
import { daysBetween, htmlUrl, instalmentPieces, instalments, looksLikeHeading, makeSerial, mirrorFolder, nextBook, piecesFromText, SERIAL_BOOKS, splitParagraph, textUrls, todaysInstalment } from '../serial.ts'

const para = (n: number, word = 'word') => `${Array.from({ length: n }, () => word).join(' ')}.`

test('the mirror\'s folders', () => {
  assert.equal(mirrorFolder(46), 'https://gutenberg.pglaf.org/4/46')
  assert.equal(mirrorFolder(1342), 'https://gutenberg.pglaf.org/1/3/4/1342')
  assert.equal(mirrorFolder(5), 'https://gutenberg.pglaf.org/0/5')
  assert.equal(htmlUrl(46), 'https://gutenberg.pglaf.org/4/46/46-h/46-h.htm')
  assert.deepEqual(textUrls(11), ['https://gutenberg.pglaf.org/1/11/11-0.txt', 'https://gutenberg.pglaf.org/1/11/11.txt'])
})

test('headings', () => {
  for (const h of ['CHAPTER IV.', 'STAVE I.', 'Chapter 2: The Mail', 'IV.', "MARLEY'S GHOST"]) assert.ok(looksLikeHeading(h), h)
  for (const p of ['Marley was dead: to begin with.', 'OK.', para(30)]) assert.ok(!looksLikeHeading(p), p)
})

test('a long paragraph in parts at sentence ends, nothing lost', () => {
  const text = Array.from({ length: 30 }, (_, i) => `Sentence number ${i} has a few more words in it here.`).join(' ')
  const parts = splitParagraph(text)
  assert.ok(parts.length > 1)
  assert.equal(parts[0].k, 'p')
  assert.ok(parts.slice(1).every(p => p.k === 'c'))
  assert.equal(parts.map(p => p.t).join(' ').replace(/\s+/g, ' '), text)
  assert.equal(splitParagraph('Short one.').length, 1)
})

test('a plain text book: licence left out, title page and contents skipped, chapters kept', () => {
  const raw = [
    'The Project Gutenberg eBook of A Test', '', 'License stuff.', '',
    '*** START OF THE PROJECT GUTENBERG EBOOK A TEST ***', '',
    'A TEST', '', 'CONTENTS', '', 'CHAPTER I.', '', 'CHAPTER II.', '',
    'CHAPTER I.', '', para(60, 'once'), '', '[Illustration: a cat]', '', para(40, 'then'), '',
    'CHAPTER II.', '', para(50, 'later'), '',
    '*** END OF THE PROJECT GUTENBERG EBOOK A TEST ***', '', 'More license.',
  ].join('\r\n')
  const pieces = piecesFromText(raw)
  assert.deepEqual(pieces.map(p => p.k), ['h', 'p', 'p', 'h', 'p'])
  assert.equal(pieces[0].t, 'CHAPTER I.')
  assert.ok(!pieces.some(p => /license|Illustration/i.test(p.t)))
  assert.throws(() => piecesFromText('no markers here'), /isn’t a Project Gutenberg book/)
})

test('instalments: about 1,500 words, a chapter starting one after 600, a short last one joined', () => {
  const pieces = [
    { k: 'h' as const, t: 'CHAPTER I.' },
    ...Array.from({ length: 20 }, () => ({ k: 'p' as const, t: para(100) })),   // 2,000 words
    { k: 'img' as const, t: 'A picture', src: 'x' },
    { k: 'h' as const, t: 'CHAPTER II.' },
    ...Array.from({ length: 8 }, () => ({ k: 'p' as const, t: para(100) })),
    { k: 'p' as const, t: para(100) },
  ]
  const cuts = instalments(pieces)
  assert.equal(cuts[0], 0)
  assert.equal(pieces[cuts[1]].k, 'p')               // 1,500 words in chapter I: a new instalment at a paragraph
  assert.equal(pieces[cuts[2]].k, 'img')             // chapter II with its picture
  assert.equal(cuts.length, 3)
})

test('the day\'s instalment; the book over, the next one', () => {
  const pieces = [{ k: 'h' as const, t: 'STAVE I.' }, ...Array.from({ length: 60 }, () => ({ k: 'p' as const, t: para(100) }))]
  const doc = makeSerial(0, pieces, '2026-12-07', 'text')
  assert.equal(doc.title, SERIAL_BOOKS[0].title)
  assert.equal(doc.cuts.length, 4)
  assert.equal(daysBetween('2026-12-07', '2027-01-02'), 26)
  assert.equal(todaysInstalment(doc, '2026-12-07'), 0)
  assert.equal(todaysInstalment(doc, '2026-12-09'), 2)
  assert.equal(todaysInstalment(doc, '2026-12-11'), -1)
  assert.equal(todaysInstalment(doc, '2026-12-01'), 0)
  assert.equal(instalmentPieces(doc, 0)[0].t, 'STAVE I.')
  assert.equal(nextBook(doc), 1)
  assert.equal(nextBook({ ...doc, book: SERIAL_BOOKS.length - 1 }), 0)
  assert.throws(() => makeSerial(0, pieces.slice(0, 5), 'd', 'text'), /couldn’t be read/)
})
