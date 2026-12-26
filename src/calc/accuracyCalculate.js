// 명중률 계산
export function getAccuracy(bt, skill, attacker) {
  let accur = skill.accur;

  // 필중
  if (accur === "-") {
    return 100;
    //ai 가중치 계산에서 명중률 * 최소데미지로 점수를 계산하므로 true가 아닌 100을 리턴
  }

  // 대검돌격 필중 보정
  const defender = bt[bt.turn?.def];
  if (defender?.tempStatus?.glaiveRush) {
    return 100;
  }
  // [증강] 영역전개: 이번 라운드 동안 필드 위 두 포켓몬의 모든 기술 필중
  if (bt?.domainExpansionRoundActive) {
    return 100;
  }

  // [증강] 레디투다이
  if (defender?.hasAugment("readyToDie")) {
    return 100;
  }

  // 노가드 특성: 공격자 또는 방어자가 노가드면 필중
  if (attacker?.abil?.name === "노가드" || defender?.abil?.name === "노가드") {
    return 100;
  }

  // [증강] 억까 방지 : 일격기가 아닌 모든 기술 필중
  if (attacker?.hasAugment?.("noUnfairMiss") && !skill?.feature?.oneShot) {
    return 100;
  }

  // 설경 눈보라 필중
  if (skill.name === "눈보라" && bt.isSnow) {
    return 100;
  }

  // 비바라기 번개 폭풍 필중
  const weatherSkill = ["번개", "폭풍"];
  if (weatherSkill.includes(skill.name) && bt.isRainy) {
    return 100;
  }

  // 쾌청 번개 폭풍 보정
  if (weatherSkill.includes(skill.name) && bt.isSunny) {
    accur = 50;
  }

  // 복안 명중률 1.3배 보정
  // 일격기엔 적용되지 않는다
  if (attacker.abil?.name === "복안" && typeof accur === "number" && !skill.feature?.oneShot) {
    accur = Math.floor(accur * 1.3);
  }

  return accur;
}
