function diceClassifyOptions() {
  return {
    includeSanityCritFumble: isCheckedOption('includeSanityCritFumble'),
    includePlainD100CritFumble: isCheckedOption('includePlainD100CritFumble'),
    detectedEdition: state.detectedEdition
  };
}

// 判定の分類は shared/session-log/dice-parser.js（共通部品）にある
function classifyRoll(roll) {
  return DiceLog.classifyRoll(roll, diceClassifyOptions());
}

function extractTargetNumber(line) {
  return DiceLog.extractTargetNumber(line);
}



function isCheckedOption(id) {
  const element = $(id);
  return !!element && !!element.checked;
}



function getOutcomeCounts(rolls) {
  const counts = {
    critical: 0,
    fumble: 0,
    success: 0,
    fail: 0,
    normal: 0
  };

  rolls.forEach(roll => {
    const label = classifyRoll(roll);

    if (label === 'Critical') {
      counts.critical++;
      counts.success++;
    } else if (label === 'Fumble') {
      counts.fumble++;
      counts.fail++;
    } else if (label === 'Success') {
      counts.success++;
    } else if (label === 'Fail') {
      counts.fail++;
    } else {
      counts.normal++;
    }
  });

  return counts;
}

function classificationOrder(label) {
  return {
    Critical: 1,
    Success: 2,
    Normal: 3,
    Fail: 4,
    Fumble: 5
  }[label] || 99;
}

function applyDefaultCharacterVisibility(rolls) {
  const characters = getDetectedCharactersFromRolls(rolls);
  const grouped = groupRollsByCharacter(rolls);
  const threshold = clamp(Number($('autoHideMaxRolls').value || 15), 0, 999);
  const hidden = new Set();

  characters.forEach(name => {
    const count = grouped[name] ? grouped[name].length : 0;
    if (count <= threshold) hidden.add(name);
  });

  state.hiddenCharacters = hidden;
}

function getVisibleRolls() {
  return state.rolls.filter(roll => !state.hiddenCharacters.has(roll.character || '不明'));
}

function getDetectedCharacters() {
  return getDetectedCharactersFromRolls(state.rolls);
}

function getDetectedCharactersFromRolls(rolls) {
  return [...new Set(rolls.map(roll => roll.character || '不明'))]
    .sort(compareCharacterNames);
}

function groupRollsByCharacter(rolls) {
  return rolls.reduce((acc, roll) => {
    const name = roll.character || '不明';
    (acc[name] ||= []).push(roll);
    return acc;
  }, {});
}

function compareCharacterNames(a, b) {
  if (a === '不明') return 1;
  if (b === '不明') return -1;
  return String(a).localeCompare(String(b), 'ja');
}
