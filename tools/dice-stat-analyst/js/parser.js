// 解析部分は shared/session-log/dice-parser.js（共通部品）へ移した。ここでは同じ名前で呼べるようにする。
const DiceLog = window.TrpgSessionLog.dice;
const {
  diceCommands,
  includedTabs,
  excludedTabs,
  prepareText,
  extractHtmlLogLines,
  extractHtmlLogLine,
  normalizeInlineLogText,
  shouldKeepTabLine,
  isIncludedTab,
  extractRollData,
  extractStructuredLineParts,
  extractCharacterName,
  extractRollsFromLine,
  extractStandardD100Rolls,
  splitMultiRollSegments,
  isCbrCommand,
  extractCbrRolls,
  extractCbrTargets,
  extractCbrSharedResult,
  buildRollObject,
  isSanityRollText,
  isPlainD100Command,
  isUntargetedD100Roll,
  detectOutcomeFromText,
  detectRollEdition,
  extractDiceCommandName,
  extractTargetNumberFromText,
  normalizeD100ResultNumbers,
  extractD100ListValues,
  findDiceCommandIndex,
  extractNumbersAfterResultMarkers,
  readRollResultNumberFrom,
  isValidRollResultTail,
  extractNumbersAfterWords,
  looksLikeHtml,
  looksLikeD100Roll,
  hasRollResultMarker,
  isExcludedD100Command,
  isRuleExplanationLine,
  isTabLabel,
  extractLeadingTab,
  normalizeTabName,
  removeLeadingTab,
  trimTrailingSeparators,
  trimTrailingRollPrefix,
  cleanCharacterName,
  isUsableCharacterName,
} = DiceLog;

function filterLines(lines) {
  const dropTabs = $('dropTabs');
  const onlyD100 = $('onlyD100');
  return DiceLog.filterLines(lines, {
    dropTabs: !dropTabs || dropTabs.checked,
    onlyD100: !onlyD100 || onlyD100.checked
  });
}
