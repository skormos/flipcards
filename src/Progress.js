/**
 * Per-user grading history, stored in the _Progress tab.
 *
 * The web app runs as its owner, so viewers never touch the spreadsheet
 * directly — every write funnels through here, guarded by a script lock.
 */

var PROGRESS_SHEET = '_Progress';
var PROGRESS_HEADER = ['User', 'DeckId', 'CardId', 'Seen', 'Correct', 'LastSeen'];
var P_USER = 0;
var P_DECK = 1;
var P_CARD = 2;
var P_SEEN = 3;
var P_CORRECT = 4;
var P_LAST = 5;

var LOCK_TIMEOUT_MS = 15000;

/**
 * Who to file progress under.
 *
 * getEmail() is populated for viewers in the owner's domain. Anyone else gets
 * an id their browser generated, so a missing email degrades to per-browser
 * progress instead of an error.
 */
function userKey_(anonId) {
  try {
    var email = Session.getActiveUser().getEmail();
    if (email) {
      return email;
    }
  } catch (err) {
    // Scope unavailable for this viewer; fall through to the anonymous id.
  }
  return 'anon:' + (anonId || 'unknown');
}

function progressSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(PROGRESS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(PROGRESS_SHEET);
    sheet.getRange(1, 1, 1, PROGRESS_HEADER.length)
      .setValues([PROGRESS_HEADER])
      .setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function progressRows_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return [];
  }
  return sheet.getRange(2, 1, lastRow - 1, PROGRESS_HEADER.length).getValues();
}

/** This user's whole history, as {deckId: {cardId: {seen, correct}}}. */
function readAllProgress_(userKey) {
  var out = {};
  progressRows_(progressSheet_()).forEach(function (row) {
    if (row[P_USER] !== userKey) {
      return;
    }
    var deckId = Number(row[P_DECK]);
    if (!out[deckId]) {
      out[deckId] = {};
    }
    out[deckId][String(row[P_CARD])] = {
      seen: Number(row[P_SEEN]) || 0,
      correct: Number(row[P_CORRECT]) || 0
    };
  });
  return out;
}

/** This user's history for one deck, as {cardId: {seen, correct}}. */
function readProgress_(userKey, deckId) {
  return readAllProgress_(userKey)[deckId] || {};
}

/**
 * Applies a batch of grades: increments Seen always, Correct on a hit, and
 * stamps LastSeen. New (user, deck, card) triples are appended.
 */
function writeProgress_(userKey, deckId, grades) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_TIMEOUT_MS)) {
    throw new Error('The progress sheet is busy. Your next batch will retry.');
  }
  try {
    var sheet = progressSheet_();
    var rows = progressRows_(sheet);

    var index = {};
    rows.forEach(function (row, i) {
      if (row[P_USER] === userKey && Number(row[P_DECK]) === deckId) {
        index[String(row[P_CARD])] = i;
      }
    });

    var now = new Date();
    grades.forEach(function (grade) {
      var cardId = String(grade.cardId);
      var hit = grade.correct ? 1 : 0;
      var i = index[cardId];
      if (i === undefined) {
        index[cardId] = rows.length;
        rows.push([userKey, deckId, cardId, 1, hit, now]);
        return;
      }
      rows[i][P_SEEN] = (Number(rows[i][P_SEEN]) || 0) + 1;
      rows[i][P_CORRECT] = (Number(rows[i][P_CORRECT]) || 0) + hit;
      rows[i][P_LAST] = now;
    });

    if (!rows.length) {
      return;
    }
    var needed = rows.length + 1; // + header
    if (needed > sheet.getMaxRows()) {
      sheet.insertRowsAfter(sheet.getMaxRows(), needed - sheet.getMaxRows());
    }
    sheet.getRange(2, 1, rows.length, PROGRESS_HEADER.length).setValues(rows);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}
