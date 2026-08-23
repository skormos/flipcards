/**
 * Deck discovery and card reading.
 *
 * A deck is any tab whose name does not start with "_". Tabs that do are
 * internal bookkeeping (currently just _Progress).
 */

var RESERVED_PREFIX = '_';
var DECK_HEADER = ['ID', 'Front', 'Back', 'Hint'];
var COL_ID = 0;
var COL_FRONT = 1;
var COL_BACK = 2;
var COL_HINT = 3;

var CACHE_SECONDS = 60;
var CACHE_MAX_BYTES = 90 * 1024; // CacheService rejects values over 100KB.

function deckSheets_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheets().filter(function (sheet) {
    return sheet.getName().indexOf(RESERVED_PREFIX) !== 0;
  });
}

function deckSheetById_(deckId) {
  var matches = deckSheets_().filter(function (sheet) {
    return sheet.getSheetId() === deckId;
  });
  if (!matches.length) {
    throw new Error('That deck no longer exists. Go back and refresh.');
  }
  return matches[0];
}

/**
 * Reads a deck's cards, backfilling any missing IDs.
 *
 * IDs are stable strings rather than row numbers on purpose: rows get sorted,
 * inserted and deleted, and progress has to survive all of that.
 */
function readCards_(sheet, refresh) {
  var key = 'deck:' + sheet.getSheetId();
  var cache = CacheService.getScriptCache();

  if (!refresh) {
    var hit = cache.get(key);
    if (hit) {
      return JSON.parse(hit);
    }
  }

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return [];
  }

  var values = sheet.getRange(2, 1, lastRow - 1, DECK_HEADER.length).getValues();
  var cards = [];
  var backfill = [];

  values.forEach(function (row, i) {
    var front = String(row[COL_FRONT]).trim();
    var back = String(row[COL_BACK]).trim();
    if (!front && !back) {
      return; // blank row inside the range
    }
    var id = String(row[COL_ID]).trim();
    if (!id) {
      id = newCardId_();
      backfill.push({ offset: i, id: id });
    }
    cards.push({ id: id, front: front, back: back, hint: String(row[COL_HINT]).trim() });
  });

  if (backfill.length) {
    writeIds_(sheet, values, backfill);
  }

  var payload = JSON.stringify(cards);
  if (payload.length < CACHE_MAX_BYTES) {
    cache.put(key, payload, CACHE_SECONDS);
  }
  return cards;
}

/** Writes generated IDs back in one setValues call, non-contiguous rows included. */
function writeIds_(sheet, values, backfill) {
  var column = values.map(function (row) {
    return [row[COL_ID]];
  });
  backfill.forEach(function (item) {
    column[item.offset][0] = item.id;
  });
  sheet.getRange(2, COL_ID + 1, column.length, 1).setValues(column);
}

function newCardId_() {
  return 'c' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
}

/**
 * Fills the ID column for every deck right now, ignoring the read cache.
 *
 * The app already does this whenever it loads a deck; this is just a way to
 * trigger it on demand from the editor without opening the web app.
 */
function backfillCardIds() {
  var summary = deckSheets_().map(function (sheet) {
    return sheet.getName() + ': ' + readCards_(sheet, true).length + ' cards';
  }).join('\n');
  Logger.log(summary);
  return summary;
}

/**
 * Adds the header row to any deck tab missing one. Run it from the Apps Script
 * editor after adding a tab, or just type the four headers by hand.
 *
 * A tab that already has data starting in row 1 gets a row inserted above it,
 * so nothing you typed is overwritten.
 */
function setUpDeckHeaders() {
  deckSheets_().forEach(function (sheet) {
    var firstRow = sheet.getRange(1, 1, 1, DECK_HEADER.length).getValues()[0];
    if (String(firstRow[COL_ID]).trim() === DECK_HEADER[COL_ID]) {
      return; // already set up
    }
    var occupied = firstRow.some(function (cell) {
      return String(cell).trim() !== '';
    });
    if (occupied) {
      sheet.insertRowBefore(1);
    }
    sheet.getRange(1, 1, 1, DECK_HEADER.length).setValues([DECK_HEADER]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  });
}
