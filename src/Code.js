/**
 * Web app entry points and the RPC surface the client calls through
 * google.script.run. Sheet access lives in Sheets.js, progress in Progress.js.
 */

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Flipcards')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Inlines another HTML file. Used as <?!= include('Styles') ?> in Index.html. */
function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/**
 * Every deck with its card count and how much of it this user has studied.
 *
 * Counting goes through readCards_ rather than getLastRow() so blank-but-
 * formatted rows don't inflate the number, and so IDs get backfilled the first
 * time the app is opened.
 */
function getDecks(anonId, refresh) {
  var progress = readAllProgress_(userKey_(anonId));
  return deckSheets_().map(function (sheet) {
    var deckId = sheet.getSheetId();
    var seen = progress[deckId] || {};
    var cards = readCards_(sheet, refresh === true);
    return {
      id: deckId,
      name: sheet.getName(),
      count: cards.length,
      studied: cards.filter(function (card) {
        return seen[card.id] && seen[card.id].seen > 0;
      }).length
    };
  });
}

/**
 * One deck's cards plus this user's progress on them, in a single round trip.
 *
 * anonId is only used when the visitor's email is unavailable (out-of-domain
 * viewers) — see userKey_.
 */
function getDeck(deckId, anonId, refresh) {
  var id = Number(deckId);
  var sheet = deckSheetById_(id);
  return {
    id: id,
    name: sheet.getName(),
    cards: readCards_(sheet, refresh === true),
    progress: readProgress_(userKey_(anonId), id)
  };
}

/**
 * Records a batch of grades. grades is [{cardId, correct}], oldest first;
 * repeats of the same card within one batch are counted individually.
 */
function saveProgress(deckId, grades, anonId) {
  if (!grades || !grades.length) {
    return 0;
  }
  writeProgress_(userKey_(anonId), Number(deckId), grades);
  return grades.length;
}
