import { Skill } from "../Skill.js";

// buf = 자신 대상 변화기
// natk = 상대방이 기절하면 실패, buf = 상대방이 기절해도 성공

// prettier-ignore
export const bufSkills = [
  new Skill("튀어오르기", "노말", "-", "-", 40, 0, "buf", null, "공격도 하지 않고 팔딱팔딱 뛸 뿐 아무 일도 일어나지 않는다...", [{ name: "튀어오르기" }], {}),

  new Skill("길동무", "고스트", "-", "-", 5, 0, "buf", null, "다음 자신의 행동 전까지 상대의 공격으로 쓰러지면 공격한 상대도 함께 쓰러뜨린다.", [{ name: "길동무" }]),
  new Skill("방어", "노말", "-", "-", 10, 4, "buf", { name: "방어" }, "상대의 공격을 전혀 받지 않는다. 연속으로 쓰면 실패하기 쉽다. (우선도 +4)", [{ name: "방어" }], { protect: true }),
  new Skill("니들가드", "풀", "-", "-", 10, 4, "buf", { name: "방어" }, "상대의 공격을 막고 접촉 공격을 한 상대에게 데미지를 준다. 연속으로 쓰면 실패하기 쉽다. (우선도 +4)", [{ name: "니들가드" }], { protect: true }),
  new Skill("배턴터치", "노말", "-", "-", 40, 0, "buf", { name: "배턴터치" }, "다른 포켓몬과 교체한다. 능력 변화 등 일부 상태도 그대로 이어받는다.", [{ name: "배턴터치" }], {}),

  new Skill("대타출동", "노말", "-", "-", 10, 0, "buf", null, "자신의 HP를 ¼ 깎아서 분신을 만든다. 분신은 자신의 대타가 된다.", [{ name: "대타출동" }], {}),

  new Skill("트릭룸", "에스퍼", "-", "-", 5, -7, "buf", null, "이상한 공간을 만든다. 5턴 동안 느린 포켓몬부터 행동할 수 있다. (우선도 -7)", [{ name: "트릭룸" }]),

  //pp 서로 다른게 맞음
  new Skill("리플렉터", "에스퍼", "-", "-", 20, 0, "buf", null, "5턴 동안 상대의 물리 공격 데미지를 절반으로 줄여주는 장막을 친다.", [{ name: "리플렉터" }]),
  new Skill("빛의장막", "에스퍼", "-", "-", 30, 0, "buf", null, "5턴 동안 상대의 특수 공격 데미지를 절반으로 줄여주는 장막을 친다.", [{ name: "빛의장막" }]),
  new Skill("오로라베일", "얼음", "-", "-", 20, 0, "buf", null, "설경일 때만 사용할 수 있다. 5턴 동안 상대의 물리 공격과 특수 공격 데미지를 절반으로 줄여주는 장막을 친다.", [{ name: "오로라베일" }]),
  new Skill("순풍", "비행", "-", "-", 15, 0, "buf", null, "4턴 동안 자신 편의 포켓몬의 스피드를 2배로 올린다.", [{ name: "순풍" }]),

  // 장판 =================================================
  new Skill("스텔스록", "바위", "-", "-", 20, 0, "buf", null, "상대의 주위에 바위를 띄워 교체되어 나온 상대 포켓몬에게 데미지를 준다.", [{ name: "스텔스록" }], {}),
  new Skill("압정뿌리기", "땅", "-", "-", 20, 0, "buf", null, "상대의 발밑에 압정을 뿌려 교체로 나오는 상대 포켓몬에게 데미지를 준다. 최대 3번까지 깔 수 있다.", [{ name: "압정뿌리기" }], {}),
  new Skill("독압정", "독", "-", "-", 20, 0, "buf", null, "상대의 발밑에 독 압정을 뿌려 교체로 나온 상대 포켓몬에게 독을 퍼지게 한다. 2번 깔았을 경우 맹독을 퍼지게 한다.", [{ name: "독압정" }], {}),
  new Skill("끈적끈적네트", "벌레", "-", "-", 20, 0, "buf", null, "상대의 주위에 끈적끈적한 네트를 친다. 교체되어 나온 상대 포켓몬의 스피드를 1랭크 떨어뜨린다.", [{ name: "끈적끈적네트" }], {}),

  // 회복 =================================================

  new Skill("HP회복", "노말", "-", "-", 5, 0, "buf", null, "최대 HP의 절반만큼 회복한다.", [{ name: "회복" }], { heal: true }),
  new Skill("알낳기", "노말", "-", "-", 5, 0, "buf", null, "최대 HP의 절반만큼 회복한다.", [{ name: "회복" }], { heal: true }),
  new Skill("게으름피우기", "노말", "-", "-", 5, 0, "buf", null, "최대 HP의 절반만큼 회복한다.", [{ name: "회복" }], { heal: true }),
  new Skill("아침햇살", "노말", "-", "-", 5, 0, "buf", null, "사용자의 HP를 회복한다. 날씨에 따라 회복량이 변한다.", [{ name: "아침햇살" }], { heal: true }),
  new Skill("달빛", "페어리", "-", "-", 5, 0, "buf", null, "사용자의 HP를 회복한다. 날씨에 따라 회복량이 변한다.", [{ name: "아침햇살" }], { heal: true }),
  new Skill("광합성", "풀", "-", "-", 5, 0, "buf", null, "사용자의 HP를 회복한다. 날씨에 따라 회복량이 변한다.", [{ name: "아침햇살" }], { heal: true }),
  new Skill("날개쉬기", "비행", "-", "-", 5, 0, "buf", null, "최대 HP의 절반만큼 회복한다. 사용한 턴에 비행 타입이 없어진다.", [{ name: "날개쉬기" }, { name: "회복" }], { heal: true }),

  // 유사 회복 =================================================

  new Skill("치유소원", "에스퍼", "-", "-", 10, 0, "buf", null, "자신은 기절하지만 교대하여 나오는 포켓몬의 상태 이상과 HP를 회복한다.", [{ name: "치유소원" }], { heal: true }),
  new Skill("초승달춤", "에스퍼", "-", "-", 10, 0, "buf", null, "자신은 기절하지만 교대하여 나오는 포켓몬의 상태 이상과 HP, PP 회복한다.", [{ name: "초승달춤" }], { heal: true }),
  new Skill("희망사항", "노말", "-", "-", 10, 0, "buf", null, "다음 턴에 자신 또는 교체한 포켓몬의 HP를 최대 HP의 ½만큼 회복한다.", [{ name: "희망사항" }], { heal: true }),

  // 랭크업 =================================================

  // 2랭업
  new Skill("칼춤", "노말", "-", "-", 20, 0, "buf", null, "자신의 공격을 2랭크 올린다.", [{ name: "랭크변화", probability: 100, stat: "atk", target: "atk", value: 2 }]),
  new Skill("철벽", "강철", "-", "-", 20, 0, "buf", null, "자신의 방어를 2랭크 올린다.", [{ name: "랭크변화", probability: 100, stat: "def", target: "atk", value: 2 }]),
  new Skill("나쁜음모", "악", "-", "-", 20, 0, "buf", null, "자신의 특수공격을 2랭크 올린다.", [{ name: "랭크변화", probability: 100, stat: "catk", target: "atk", value: 2 }]),
  new Skill("고속이동", "에스퍼", "-", "-", 30, 0, "buf", null, "자신의 스피드를 2랭크 올린다.", [{ name: "랭크변화", probability: 100, stat: "speed", target: "atk", value: 2 }]),
  new Skill("바디퍼지", "강철", "-", "-", 15, 0, "buf", null, "자신의 스피드를 2랭크 올린다.", [{ name: "랭크변화", probability: 100, stat: "speed", target: "atk", value: 2 }]),

  // 1+1 랭업
  new Skill("용의춤", "드래곤", "-", "-", 20, 0, "buf", null, "자신의 공격과 스피드를 1랭크 올린다.", [{ name: "랭크다수변화", probability: 100, target: "atk", stats: [{ stat: "atk", value: 1 }, { stat: "speed", value: 1 }] }]),
  new Skill("벌크업", "격투", "-", "-", 20, 0, "buf", null, "자신의 공격과 방어를 1랭크 올린다.", [{ name: "랭크다수변화", probability: 100, target: "atk", stats: [{ stat: "atk", value: 1 }, { stat: "def", value: 1 }] }]),
  new Skill("명상", "에스퍼", "-", "-", 20, 0, "buf", null, "자신의 특수공격과 특수방어를 1랭크 올린다.", [{ name: "랭크다수변화", probability: 100, target: "atk", stats: [{ stat: "catk", value: 1 }, { stat: "cdef", value: 1 }] }]),
  new Skill("코스믹파워", "에스퍼", "-", "-", 20, 0, "buf", null, "자신의 방어와 특수방어를 1랭크 올린다.", [{ name: "랭크다수변화", probability: 100, target: "atk", stats: [{ stat: "def", value: 1 }, { stat: "cdef", value: 1 }] }]),

  // 3랭업 이상
  new Skill("기어체인지", "강철", "-", "-", 10, 0, "buf", null, "자신의 공격을 1랭크, 스피드를 2랭크 올린다.", [{ name: "랭크다수변화", probability: 100, target: "atk", stats: [{ stat: "atk", value: 1 }, { stat: "speed", value: 2 }] }]),
  new Skill("나비춤", "벌레", "-", "-", 20, 0, "buf", null, "자신의 특수공격, 특수방어, 스피드를 1랭크 올린다.", [{ name: "랭크다수변화", probability: 100, target: "atk", stats: [{ stat: "catk", value: 1 }, { stat: "cdef", value: 1 }, { stat: "speed", value: 1 }] }]),
  new Skill("껍질깨기", "노말", "-", "-", 15, 0, "buf", null, "자신의 방어와 특수방어를 1랭크 떨어뜨리고 공격과 특수공격, 스피드를 2랭크 올린다.", [{ name: "랭크다수변화", probability: 100, target: "atk", stats: [{stat: "def", value: -1}, {stat: "cdef", value: -1}, {stat: "atk", value: 2}, {stat: "catk", value: 2}, {stat: "speed", value: 2}] }], {}),
  new Skill("지오컨트롤", "페어리", "-", "-", 10, 0, "buf", null, "1턴째에 에너지를 흡수하여 2턴째에 특수공격, 특수방어, 스피드를 2랭크 올린다.", [{ name: "랭크다수변화", probability: 100, target: "atk", stats: [{stat: "catk", value: 2}, {stat: "cdef", value: 2}, {stat: "speed", value: 2}] }], { charge: { text: " 파워를 모으고 있다!", head: "names" } }),
  new Skill("배북", "노말", "-", "-", 10, 0, "buf", { name: "배북" }, "최대 HP의 절반을 깎아 공격을 최대치까지 올린다.", [{ name: "배북" }], {}),
  new Skill("전자부유", "전기", "-", "-", 10, 0, "buf", null, "5턴 동안 땅 타입 기술에 맞지 않게 된다.", [{ name: "전자부유" }]),
];
