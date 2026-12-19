export const RELEASE_NOTES = [
  {
    version: "2026-12-19",
    changes: [
      {
        category: "시스템",
        items: ["증강 코스트 시스템이 삭제되었습니다.", "다음 라운드로 넘어갈 때 모든 증강이 일괄 이월됩니다.", "필드 위 포켓몬에게 증강 선택지가 하나 더 등장하며, 해당 선택지엔 필드 위 포켓몬에게만 등장하는 증강이 등장합니다.", "난이도 별 NPC 능력치 증가 배율이 이지(1.1), 노말(1.2), 하드(1.3)로 수정되었습니다. 이에 맞춰 대부분의 증강 성능이 대폭 상향됩니다."],
      },
      {
        category: "추가된 증강",
        items: [{ id: "attackWeight" }, { id: "spAtkSpecs" }, { id: "aeosCookie" }, { id: "driveLens" }, { id: "accelList" }, { id: "rapidFireScarf" }, { id: "healingCrown" }, { id: "slickSpoon" }, { id: "montyHall" }, { id: "bringItOn" }, { id: "zanhwataedo" }, { id: "graduationDuel" }, { id: "skyscraper" }, { id: "bestDefense" }, { id: "particleBarrier" }, { id: "nailPunch" }, { id: "seeIn3D" }, { id: "duel" }, { id: "soConfused" }, { id: "godfrey" }, { id: "godsProvidence" }, { id: "rememberPunishment" }, { id: "concussionPunch" }, { id: "concussionPunchUpgrade" }, { id: "unbreakableShield" }, { id: "jeabongchim" }, { id: "jeabongchim250000" }, { id: "godsGrace" }, { id: "bewareOneSoldier" }, { id: "sandevistan" }, { id: "toothFairy" }, { id: "avoidantPerson" }, { id: "iAmYourShield" }, { id: "mythicalBeastAmber" }, { id: "swordAndShield" }, { id: "allOut" }, { id: "speedIsWeight" }, { id: "palermoDuel" }, { id: "backAlleyRules" }, { id: "strongerAlone" }, { id: "doransBlade" }, { id: "doransRing" }, { id: "doransShield" }, { id: "refillablePotion" }, { id: "monolithFaith" }, { id: "graniteShield" }, { id: "seismicShard" }, { id: "brutalStrikes" }, { id: "unstoppableForce" }, { id: "galaxyImpact" }, { id: "funJustice" }, { id: "dieStanding" }, { id: "oneHitWonder" }, { id: "sunBreathingThirteenthForm" }, { id: "thunderclapAndFlash" }, { id: "cheonmaGunrimbo" }, { id: "rainbowAllOutAttack" }, { id: "monsterReborn" }, { id: "gemShop" }, { id: "potionShop" }],
      },
      {
        category: "삭제된 증강",
        items: [
          { id: "gentwihan", name: "겐트위한", desc: "겐트위한 증강 및 시너지가 삭제되었습니다." },
          { id: "annoyingDog", name: "짜증나는 개", desc: "삭제되었습니다." },
          { id: "nothingHappened", name: "아무일도 없었다...!", desc: "삭제되었습니다." },
          { id: "reverseCursedTechnique", name: "반전술식", desc: "삭제되었습니다." },
          { id: "letsPlayProperly", name: "제대로 놀아보자!", desc: "삭제되었습니다." },
        ],
      },
      {
        category: "수정된 증강",
        items: [
          { id: "spiritVisage", desc: "받는 보호막 효과 50% 증가가 추가되었으며, 치유/보호막 증강과 상호 가중치(+50)가 연동됩니다. (내가 그대들의 방패라네!와 상호 배타)" },
          { id: "overkill", desc: "초과 피해량만큼 HP 회복에서 보호막 획득으로 변경되었습니다." },
          { id: "choiceAndFocus", desc: "기술 단위에서 기술 슬롯 단위 강화로 변경되었습니다." },
          { id: "nimbleMoves", desc: "기술 단위에서 기술 슬롯 단위 강화로 변경되었습니다." },
          { id: "zeroSumGame", desc: "기술 슬롯 2개 우선도 +1 / 다른 2개 우선도 -1로 변경되었습니다." },
          { id: "revolution", desc: "영구 버프에서 라운드 한정 버프로 변경되었습니다." },
          { id: "swordEnhance", desc: "일반 증강으로 변경되고 기본 공격/특공 증가량이 100, 강화 단계당 증가량이 100으로 변경되었습니다. 강화 확률은 95%부터 5%p씩 감소하며 최소 1%입니다." },
          { id: "allOrNothing", desc: "해당 라운드에만 지속되는 버프로 변경되었습니다." },
          { id: "allInDefense", desc: "방어와 특수방어 배율이 2배에서 2.5배로 상향되었습니다." },
          { id: "temmieArmor", desc: "일반 증강으로 전환되고 시너지가 삭제되었습니다." },
          { id: "airmanGaTaosenai", desc: "일반 증강으로 전환되고 시너지가 삭제되었습니다." },
          { id: "mandoocornEndure", desc: "발동 확률이 70%로 고정되었습니다." },
          { id: "ampItUp", desc: "필드 위일 때 매 턴 아군 전체 HP 50 회복, 대기 시 아군 전체 스피드 +30% 효과로 변경되었습니다." },
          { id: "lostTechnologyPsychic", desc: "과거의 영광 (에스퍼)에서 에스퍼타입을 다시 위대하게로 개편되었습니다." },
          { id: "fatalStrike", desc: "치명적인 일격 효과가 상향 및 보완되었습니다." },
        ],
      },
    ],
  },
];

export const CURRENT_RELEASE = RELEASE_NOTES[0];
