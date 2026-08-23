/**
 * One-off helper so there's something to study before you've written your own
 * cards. Run seedSampleDeck() once from the Apps Script editor.
 *
 * Delete this file (and the tab) once you have real decks — nothing else
 * depends on it.
 */

var SAMPLE_DECK_NAME = 'Go';

// [front, back, hint]
var SAMPLE_CARDS = [
  ['What does a send or receive on a nil channel do?',
   'Blocks forever. Handy for disabling a case in a select.',
   'select'],
  ['When are the arguments to a deferred call evaluated?',
   'Immediately, at the defer statement. Only the call itself is delayed.',
   'a common gotcha'],
  ['What is the zero value of a map, and what can you do with it?',
   'nil. Reads return the zero value, len is 0, range does nothing — but any write panics.',
   ''],
  ['make vs new?',
   'make initializes a slice, map or channel and returns that type. new allocates zeroed storage and returns a pointer to it.',
   ''],
  ['Why must you always call the CancelFunc from context.WithCancel?',
   'It releases the resources tied to the derived context. Not calling it leaks the goroutine and timer until the parent is cancelled.',
   'defer cancel()'],
  ['When does append reuse its backing array?',
   'When the existing capacity is enough. Otherwise it allocates a new array — which is why you must always assign the result back.',
   ''],
  ['How do the method sets of T and *T differ?',
   'The method set of *T includes methods with value and pointer receivers; T has only the value-receiver methods. This decides which interfaces each satisfies.',
   'interfaces'],
  ['What does errors.Is do that == does not?',
   'It unwraps the error chain, so it still matches a sentinel that was wrapped with %w.',
   ''],
  ['What does t.Parallel() do?',
   'Marks the test as safe to run alongside other parallel tests. The parent test pauses and waits for them before it returns.',
   'testing'],
  ['With multiple senders, who closes the channel?',
   'Nobody closes it from a sender. Closing twice panics, so either close from a single owner or coordinate a WaitGroup and let one closer finish.',
   'concurrency']
];

function seedSampleDeck() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SAMPLE_DECK_NAME);

  if (!sheet) {
    // Reuse the default "Sheet1" if it's still pristine, rather than leaving
    // an empty tab lying around next to the new one.
    var sheets = ss.getSheets();
    if (sheets.length === 1 && sheets[0].getLastRow() === 0) {
      sheet = sheets[0].setName(SAMPLE_DECK_NAME);
    } else {
      sheet = ss.insertSheet(SAMPLE_DECK_NAME);
    }
  }

  if (sheet.getLastRow() > 0) {
    throw new Error('“' + SAMPLE_DECK_NAME + '” already has content — not overwriting it.');
  }

  sheet.getRange(1, 1, 1, DECK_HEADER.length)
    .setValues([DECK_HEADER])
    .setFontWeight('bold');
  sheet.setFrozenRows(1);

  // ID is left blank on purpose: the app backfills it on first read.
  var rows = SAMPLE_CARDS.map(function (card) {
    return ['', card[0], card[1], card[2]];
  });
  sheet.getRange(2, 1, rows.length, DECK_HEADER.length).setValues(rows);

  sheet.setColumnWidth(2, 340);
  sheet.setColumnWidth(3, 340);
  sheet.getRange(2, 2, rows.length, 2).setWrap(true);

  return SAMPLE_DECK_NAME + ': ' + rows.length + ' cards';
}
