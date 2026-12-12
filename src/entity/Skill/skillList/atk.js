import { Skill } from "../Skill.js";

// 물리 공격기
// prettier-ignore
export const atkSkills = [
  new Skill("임시스킬", "노말", 80 + "위력", 100 + "명중률", 15 + "pp", 0 + "우선도", "atk" + "물리특수", "임시스킬", [], {}),

  new Skill("탁쳐서떨구기", "악", 65, 100, 20, 0, "atk", "상대가 지닌 물건이 있으면 없애고 추가 데미지를 준다.", [{ name: "탁떨" }], { touch: true }),

  new Skill("카운터", "격투", "-", 100, 20, -5, "atk", "상대로부터 받은 물리 공격의 데미지를 2배로 만들어 돌려준다. (우선도-5)", [], { counter: true, counterStat: "atk", touch: true }),
  new Skill("메탈버스트", "강철", "-", 100, 10, 0, "atk", "상대에게 마지막으로 받은 공격의 데미지를 1.5배로 돌려준다.", [], { counter: true, counterStat: "all", counterMult: 1.5 }),

  new Skill("역린", "드래곤", 120, 100, 10, 0, "atk", "2~3턴 동안 마구 난동 부려서 공격한다. 난동 부린 뒤에는 혼란에 빠진다.", [{ name: "자동" }], { touch: true }),

  new Skill("대검돌격", "드래곤", 120, 100, 5, 0, "atk", "다음 상대 기술에 반드시 맞으며 2배의 피해를 입는다.", [{ name: "대검돌격" }], { touch: true }),

  new Skill("기가임팩트", "노말", 150, 90, 5, 0, "atk", "전력을 다해 돌격한다. 다음 턴에는 움직일 수 없다.", [{ name: "반동휴식" }], { touch: true }),

  new Skill("킬러스핀", "독", 30, 100, 15, 0, "atk", "상대를 독 상태로 만들고 아군 필드의 해로운 효과 및 구속, 씨뿌리기 효과를 제거한다", [{ name: "독", probability: 100 }, { name: "스핀" }], {}),

  new Skill("고속스핀", "노말", 50, 100, 40, 0, "atk", "회전하며 공격해 아군 필드의 해로운 효과 및 구속, 씨뿌리기 효과를 제거하고 스피드를 1랭크 올린다.", [{ name: "랭크변화", probability: 100, stat: "speed", target: "atk", value: 1 }, { name: "스핀" }], { touch: true }),

  // 고속스핀 필드정리랑 다름 일렉트릭/그래스 필드 파괴임
  new Skill("아이스스피너", "얼음", 80, 100, 15, 0, "atk", "얼음을 두르고 회전하며 부딪친다. 회전 운동에 의해 필드가 파괴된다.", [{ name: "필드파괴" }], { touch: true }), 

  new Skill("분노의주먹", "고스트", 50, 100, 10, 0, "atk", "공격받은 횟수에 따라 위력이 50씩 올라간다. (교체시 초기화)", [], { touch: true, punch: true }),

  new Skill("비검천중파", "악", 65, 90, 15, 0, "atk", "데미지를 준 후 상대의 발밑에 압정을 뿌린다.", [{ name: "압정뿌리기" }], { slice: true }),

  new Skill("암석액스", "바위", 65, 90, 15, 0, "atk", "바위의 도끼로 베어가른다. 흩어진 돌조각이 상대 주위에 떠다닌다.", [{ name: "암석액스" }], { touch: true, slice: true }),

  new Skill("기습", "악", 70, 100, 5, 2, "atk", "상대가 쓴 기술이 공격기술이 아니면 실패한다. (우선도 +1)", [], { touch: true }),

  new Skill("기습+", "악", 80, 100, 5, 2, "atk", "상대가 쓴 기술이 공격기술이 아니면 실패한다. (우선도 +1)", [], { touch: true }),

  new Skill("폴터가이스트", "고스트", 110, 90, 5, 0, "atk", "상대가 지닌 도구를 조종하여 공격한다. 도구가 없으면 실패한다.", [], {}),

  new Skill("페인트", "노말", 30, 100, 10, 2, "atk", "상대의 방어를 뚫고 공격하며 방어 상태를 해제한다. (우선도 +2)", [], { touch: true, feint: true }),

  new Skill("속이기", "노말", 40, 100, 10, 3, "atk", "배틀에 나온 첫 턴에만 쓸 수 있으며 상대를 반드시 풀죽게 만든다. (우선도 +3)", [{ name: "풀죽음", probability: 100 }], { touch: true }),

  new Skill("만나자마자", "벌레", 90, 100, 10, 2, "atk", "배틀에 나온 첫 턴에만 쓸 수 있다. (우선도 +2)", [], { touch: true }),

  new Skill("드래곤테일", "드래곤", 60, 90, 10, -6, "atk", "상대를 튕겨내어 교대할 포켓몬을 끌어낸다. (우선도 -6)", [{ name: "강제교체" }], { touch: true }),

  // 선공기
  new Skill("그래스슬라이더", "풀", 55, 100, 20, 0, "atk", "그래스필드일 때 우선도 +1", [], { touch: true }),
  new Skill("신속", "노말", 80, 100, 5, 2, "atk", "우선도 +2", [], { touch: true }),
  new Skill("얼음뭉치", "얼음", 40, 100, 30, 1, "atk", "우선도 +1", []),
  new Skill("야습", "고스트", 40, 100, 30, 1, "atk", "우선도 +1", [], { touch: true }),
  new Skill("아쿠아제트", "물", 40, 100, 20, 1, "atk", "우선도 +1", [], { touch: true }),
  new Skill("전광석화", "노말", 40, 100, 30, 1, "atk", "우선도 +1", [], { touch: true }),
  new Skill("불릿펀치", "강철", 40, 100, 30, 1, "atk", "우선도 +1", [], { touch: true, punch: true }),
  new Skill("마하펀치", "격투", 40, 100, 30, 1, "atk", "우선도 +1", [], { touch: true, punch: true }),

  // 연속기 
  new Skill("트리플악셀", "얼음", 20, 90, 10, 0, "atk", "최대 3회 연속으로 공격한다. 기술이 명중할 때마다 위력이 올라간다.", [], { serial: "triple", touch: true }),
  new Skill("수류연타", "물", 25, 100, 5, 0, "atk", "물 흐르듯 3회의 연격을 날린다. 반드시 급소에 맞는다.", [], { touch: true, punch: true, serial: "suru", mustCritical: true }),
  new Skill("고드름침", "얼음", 25, 100, 30, 0, "atk", "2-5회 동안 연속으로 쓴다", [], { serial: "twoFive" }),
  new Skill("록블라스트", "바위", 25, 90, 10, 0, "atk", "2-5회 동안 연속으로 쓴다", [], { serial: "twoFive" }),
  new Skill("씨기관총", "풀", 25, 100, 30, 0, "atk", "2-5회 동안 연속으로 쓴다", [], { serial: "twoFive" }),
  new Skill("스케일샷", "드래곤", 25, 90, 20, 0, "atk", "2-5회 동안 연속으로 쓴다. 스피드가 1랭크 올라가지만 방어가 1랭크 떨어진다.", [ { name: "랭크다수변화", probability: 100, target: "atk", stats: [{stat: "speed", value: 1}, {stat: "def", value: -1}] }], { serial: "twoFive" }),
  new Skill("더블윙", "비행", 40, 90, 10, 0, "atk", "날개로 상대를 내리쳐 공격한다. 2회 연속으로 데미지를 준다.", [], { serial: "double", touch: true }),
  new Skill("더블펀처", "강철", 60, 100, 5, 0, "atk", "2회 연속으로 공격한다. 30% 확률로 상대를 풀죽게 만든다.", [{ name: "풀죽음", probability: 30 }], { touch: true, punch: true, serial: "double" }),
  new Skill("드래곤애로", "드래곤", 50, 100, 10, 0, "atk", "드라꼰을 발사하여 2회 연속으로 데미지를 준다.", [], { serial: "double" }),
  new Skill("기어소서", "강철", 50, 85, 15, 0, "atk", "2개의 강철 기어로 상대를 2번 연속 공격한다.", [], { serial: "double", touch: true }),

  // 랭크 변화 (자신) 
  new Skill("개척하기", "풀", 50, 100, 20, 0, "atk", "자신의 스피드를 1랭크 올린다.", [{ name: "랭크변화", probability: 100, stat: "speed", target: "atk", value: 1 }], { touch: true }),
  new Skill("니트로차지", "불꽃", 50, 100, 20, 0, "atk", "자신의 스피드를 1랭크 올린다.", [{ name: "랭크변화", probability: 100, stat: "speed", target: "atk", value: 1 }], { touch: true }),
  new Skill("코멧펀치", "강철", 90, 90, 10, 0, "atk", "20% 확률로 자신의 공격을 1랭크 올린다.", [{ name: "랭크변화", probability: 20, stat: "atk", target: "atk", value: 1 }], { touch: true, punch: true }),
  new Skill("강철날개", "강철", 70, 90, 25, 0, "atk", "10% 확률로 자신의 방어가 1랭크 올라간다.", [{ name: "랭크변화", probability: 10, stat: "def", target: "atk", value: 1 }], { touch: true }),

  // 디메리트
  new Skill("인파이트", "격투", 120, 100, 5, 0, "atk", "사용 후 사용자의 방어와 특수방어가 1랭크 떨어진다.", [ { name: "랭크다수변화", probability: 100, target: "atk", stats: [ {stat: "def", value: -1}, {stat: "cdef", value: -1} ] }],{ touch: true }),
  new Skill("화룡점정", "비행", 120, 100, 5, 0, "atk", "사용 후 사용자의 방어와 특수방어가 1랭크 떨어진다.", [{ name: "랭크다수변화", probability: 100, target: "atk", stats: [{ stat: "def", value: -1 }, { stat: "cdef", value: -1 }] }], { touch: true }),
  new Skill("엄청난힘", "격투", 120, 100, 5, 0, "atk", "사용 후 사용자의 공격과 방어가 1랭크 떨어진다.", [{ name: "랭크다수변화", probability: 100, target: "atk", stats: [{ stat: "atk", value: -1 }, { stat: "def", value: -1 }] }], { touch: true }),
  new Skill("암해머", "격투", 100, 90, 10, 0, "atk", "사용 후 사용자의 스피드가 1랭크 떨어진다.", [{ name: "랭크변화", probability: 100, stat: "speed", target: "atk", value: -1 }], { touch: true, punch: true }),
  new Skill("대폭발", "노말", 250, 100, 5, 0, "atk", "큰 폭발로 주위에 있는 모든 것을 공격한다. 사용한 뒤에 기절한다.", [{ name: "자폭" }], {}),
  new Skill("자폭", "노말", 200, 100, 5, 0, "atk", "폭발하여 주위의 모든 것을 공격한다. 사용한 뒤에 기절한다.", [{ name: "자폭" }], {}),

  // 랭크 변화 (상대)
  new Skill("소울크래시", "페어리", 75, 100, 15, 0, "atk", "상대의 기를 꺾어 상대의 특수공격을 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 100, stat: "catk", target: "def", value: -1 }], { touch: true }),
  new Skill("로킥", "격투", 65, 100, 20, 0, "atk", "상대의 다리를 노려 공격하여 스피드를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 100, stat: "speed", target: "def", value: -1 }], { touch: true }),
  new Skill("암석봉인", "바위", 60, 95, 15, 0, "atk", "상대방의 스피드를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 100, stat: "speed", target: "def", value: -1 }], {}),
  new Skill("드럼어택", "풀", 80, 100, 10, 0, "atk", "상대의 스피드를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 100, stat: "speed", target: "def", value: -1 }]),
  new Skill("달려들기", "벌레", 50, 100, 20, 0, "atk", "상대의 스피드를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 100, stat: "speed", target: "def", value: -1 }], { touch: true }),

  new Skill("깨물어부수기", "악", 80, 100, 15, 0, "atk", "20% 확률로 상대의 방어를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 20, stat: "def", target: "def", value: -1 }], { touch: true, bite: true }),
  new Skill("아쿠아브레이크", "물", 85, 100, 10, 0, "atk", "20% 확률로 상대의 방어를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 20, stat: "def", target: "def", value: -1 }], { touch: true }),
  new Skill("셸블레이드", "물", 75, 95, 10, 0, "atk", "50% 확률로 상대의 방어를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 50, stat: "def", target: "def", value: -1 }], { touch: true, slice: true }),
  new Skill("치근거리기", "페어리", 90, 90, 10, 0, "atk", "10% 확률로 상대의 공격을 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 10, stat: "atk", target: "def", value: -1 }], { touch: true }),
  new Skill("덤벼들기", "벌레", 80, 100, 15, 0, "atk", "상대방의 공격을 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 100, stat: "atk", target: "def", value: -1 }], { touch: true }),

  // 위력 변화 
  new Skill("액셀브레이크", "격투", 100, 100, 5, 0, "atk", "약점인 상대에게는 위력이 1.3배 증가한다", [], { touch: true, weakBonus: true }),
  new Skill("속임수", "악", 95, 100, 15, 0, "atk", "상대방의 공격력으로 데미지를 계산한다.", []),
  new Skill("성묘", "고스트", 50, 100, 10, 0, "atk", "쓰러진 같은 편 포켓몬이 많을수록 기술의 위력이 올라간다.", [{}], {}),
  new Skill("아가미물기", "물", 85, 100, 10, 0, "atk", "상대보다 먼저 기술을 사용하면 위력이 2배가 된다.", [], { bite: true, touch: true }),
  new Skill("바디프레스", "격투", 80, 100, 15, 0, "atk", "몸을 부딪쳐서 공격한다. 방어가 높을수록 주는 데미지가 올라간다.", [], { touch: true }),
  new Skill("성스러운칼", "격투", 90, 100, 15, 0, "atk", "상대의 능력 변화에 상관없이 데미지를 준다.", [{ name: "천진" }], { touch: true, slice: true }),
  new Skill("DD래리어트", "악", 85, 100, 10, 0, "atk", "상대의 능력 변화에 상관없이 데미지를 준다.", [{ name: "천진" }], { touch: true }),
  new Skill("객기", "노말", 70, 100, 20, 0, "atk", "자신이 독, 마비, 화상 상태일 때 기술의 위력이 2배가 된다.", [], { touch: true }),
  new Skill("애크러뱃", "비행", 55, 100, 15, 0, "atk", "자신이 도구를 지니고 있지 않으면 위력이 2배가 된다.", [], { touch: true }),
  new Skill("자이로볼", "강철", "*", 100, 5, 0, "atk", "자신이 상대보다 느릴수록 위력이 올라간다.", [], { touch: true }),

  // 일격기
  new Skill("땅가르기", "땅", "-", 30, 5, 0, "atk", "땅이 갈라진 곳에 상대를 떨어뜨려 공격한다. 맞으면 일격에 기절한다.", [], { oneShot: true }),
  new Skill("절대영도", "얼음", "-", 30, 5, 0, "atk", "절대영도의 추위로 상대를 공격한다. 맞으면 일격에 기절한다.", [], { oneShot: true }),
  new Skill("가위자르기", "노말", "-", 30, 5, 0, "atk", "큰 집게로 상대를 베어 갈라 공격한다. 맞으면 일격에 기절한다.", [], { oneShot: true, touch: true }),
  new Skill("뿔드릴", "노말", "-", 30, 5, 0, "atk", "회전하는 뿔을 찔러 넣어 공격한다. 맞으면 일격에 기절한다.", [], { oneShot: true, touch: true }),

  // 데미지 고정
  new Skill("지구던지기", "격투", "-", 100, 20, 0, "atk", "자신의 레벨과 똑같은 데미지를 상대에게 준다.", [], { touch: true }),
  new Skill("죽기살기", "노말", "-", 100, 5, 0, "atk", "자신의 HP와 같은 수치가 되도록 상대의 HP를 줄인다.", [], { touch: true }),

  // 반동
  new Skill("양날박치기", "바위", 150, 80, 5, 0, "atk", "자신도 대상에게 준 피해의 ½만큼 반동 피해를 받는다.", [{ name: "반동", ratio: 2 }], { touch: true, rebound: true }),
  new Skill("브레이브버드", "비행", 120, 100, 15, 0, "atk", "자신도 대상에게 준 피해의 ⅓만큼 반동 피해를 받는다.", [{ name: "반동" }], { touch: true, rebound: true }),
  new Skill("이판사판태클", "노말", 120, 100, 15, 0, "atk", "자신도 대상에게 준 피해의 ⅓만큼 반동 피해를 받는다.", [{ name: "반동" }], { touch: true, rebound: true }),
  new Skill("웨이브태클", "물", 120, 100, 10, 0, "atk", "자신도 대상에게 준 피해의 ⅓만큼 반동 피해를 받는다.", [{ name: "반동" }], { touch: true, rebound: true }),
  new Skill("우드해머", "풀", 120, 100, 15, 0, "atk", "자신도 대상에게 준 피해의 ⅓만큼 반동 피해를 받는다.", [{ name: "반동" }], { touch: true, rebound: true }),
  new Skill("와일드볼트", "전기", 90, 100, 15, 0, "atk", "자신도 대상에게 준 피해의 ¼만큼 반동 피해를 받는다.", [{ name: "반동", ratio: 4 }], { touch: true, rebound: true }),
  
  // 빗나감 패널티
  // 이판사판 특성의 데미지 보정은 받지만 돌머리의 반동 무효는 적용되지 않는다
  new Skill("썬더다이브", "전기", 100, 95, 10, 0, "atk", "빗나가면 자신이 전체 HP ½의 데미지를 입는다.", [{ name: "빗나감패널티" }], { touch: true, rebound: true }),
  new Skill("무릎차기", "격투", 130, 90, 10, 0, "atk", "빗나가면 자신이 전체 HP ½의 데미지를 입는다.", [{ name: "빗나감패널티" }], { touch: true, rebound: true }),

  // 흡수
  new Skill("원념의칼", "불꽃", 90, 100, 10, 0, "atk", "준 데미지의 절반만큼 HP를 회복한다.", [{ name: "흡수", ratio: 0.5 }], { touch: true, slice: true }),
  new Skill("흡혈", "벌레", 80, 100, 10, 0, "atk", "준 데미지의 절반만큼 HP를 회복한다.", [{ name: "흡수", ratio: 0.5 }], { touch: true }),
  new Skill("드레인펀치", "격투", 75, 100, 10, 0, "atk", "준 데미지의 절반만큼 HP를 회복한다.", [{ name: "흡수", ratio: 0.5 }], { touch: true, punch: true }),
  new Skill("우드호른", "풀", 75, 100, 10, 0, "atk", "준 데미지의 절반만큼 HP를 회복한다.", [{ name: "흡수", ratio: 0.5 }], { touch: true }),

  // 유턴
  new Skill("유턴", "벌레", 70, 100, 20, 0, "atk", "공격 후 다른 포켓몬과 교체한다.", [{ name: "유턴" }], { touch: true, uturn: true }),
  new Skill("퀵턴", "물", 60, 100, 20, 0, "atk", "공격 후 다른 포켓몬과 교체한다.", [{ name: "유턴" }], { touch: true, uturn: true }),

  // 벽파괴
  new Skill("사이코팽", "에스퍼", 85, 100, 10, 0, "atk", "상대 진영에 빛의장막이나 리플렉터가 존재한다면 파괴할 수 있다.", [{ name: "벽부수기" }], { touch: true, bite: true, wallBreaker: true }),
  new Skill("깨트리기", "격투", 75, 100, 15, 0, "atk", "상대 진영에 빛의장막이나 리플렉터가 존재한다면 파괴할 수 있다.", [{ name: "벽부수기" }], { touch: true, wallBreaker: true }),


  // 상태이상 =================================================================================================================

  // 화상
  new Skill("화염볼", "불꽃", 120, 100, 5, 0, "atk", "10%의 확률로 상대를 화상 상태로 만든다.", [{ name: "화상", probability: 10 }], {}),
  new Skill("성스러운불꽃", "불꽃", 100, 95, 5, 0, "atk", "50%의 확률로 상대를 화상 상태로 만든다.", [{ name: "화상", probability: 50 }]),
  new Skill("플레어드라이브", "불꽃", 120, 100, 15, 0, "atk", "대상에게 준 피해의 ⅓만큼 반동 피해를 받는다. 10% 확률로 상대를 화상 상태로 만든다", [{ name: "반동" }, { name: "화상", probability: 10 }], { touch: true, rebound: true }),
  new Skill("불꽃펀치", "불꽃", 75, 100, 15, 0, "atk", "10% 확률로 상대를 화상 상태로 만든다.", [{ name: "화상", probability: 10 }], { touch: true, punch: true }),
  new Skill("블레이즈킥", "불꽃", 85, 90, 10, 0, "atk", "급소에 맞기 쉽고 10% 확률로 상대를 화상 상태로 만든다.", [{ name: "급소" }, { name: "화상", probability: 10 }], { touch: true }),
  new Skill("불꽃엄니", "불꽃", 65, 95, 15, 0, "atk", "10% 확률로 상대를 화상 상태로 만들거나 풀죽게 만든다.", [{ name: "화상", probability: 10 }, { name: "풀죽음", probability: 10 }], { touch: true, bite: true }),

  // 마비
  new Skill("번개펀치", "전기", 75, 100, 15, 0, "atk", "10% 확률로 상대를 마비 상태로 만든다.", [{ name: "마비", probability: 10 }], { touch: true, punch: true }),
  new Skill("번개엄니", "전기", 65, 95, 15, 0, "atk", "10% 확률로 상대를 마비 상태로 만들거나 풀죽게 만든다.", [{ name: "마비", probability: 10 }, { name: "풀죽음", probability: 10 }], { touch: true, bite: true }),

  // 얼음
  new Skill("냉동펀치", "얼음", 75, 100, 15, 0, "atk", "10% 확률로 상대를 얼음 상태로 만든다.", [{ name: "얼음", probability: 10 }], { touch: true, punch: true }),
  new Skill("얼음엄니", "얼음", 65, 95, 15, 0, "atk", "10% 확률로 상대를 얼음 상태로 만들거나 풀죽게 만든다.", [{ name: "얼음", probability: 10 }, { name: "풀죽음", probability: 10 }], { touch: true, bite: true }),

  // 독
  new Skill("페이탈클로", "독", 80, 100, 15, 0, "atk", "50% 확률로 상대를 독, 마비 또는 잠듦 상태로 만든다.", [{ name: "페이탈클로", probability: 50 }], { touch: true }),
  new Skill("독찌르기", "독", 80, 100, 20, 0, "atk", "30% 확률로 상대를 독 상태로 만든다.", [{ name: "독", probability: 30 }], { touch: true }),
  new Skill("더스트슈트", "독", 120, 80, 5, 0, "atk", "30% 확률로 상대를 독 상태로 만든다.", [{ name: "독", probability: 30 }], {}),
  new Skill("크로스포이즌", "독", 70, 100, 20, 0, "atk", "급소에 맞기 쉽다. 10% 확률로 상대를 독 상태로 만든다.", [{ name: "급소" }, { name: "독", probability: 10 }], { touch: true, slice: true }),

  // 풀죽음
  new Skill("아이언헤드", "강철", 80, 100, 15, 0, "atk", "30%의 확률로 상대를 풀죽게 만든다.", [{ name: "풀죽음", probability: 30 }], { touch: true }),
  new Skill("사념의박치기", "에스퍼", 80, 90, 15, 0, "atk", "20%의 확률로 상대를 풀죽게 만든다.", [{ name: "풀죽음", probability: 20 }], { touch: true }),
  new Skill("고드름떨구기", "얼음", 85, 90, 10, 0, "atk", "30%의 확률로 상대를 풀죽게 만든다.", [{ name: "풀죽음", probability: 30 }]),
  new Skill("폭포오르기", "물", 80, 100, 15, 0, "atk", "20%의 확률로 상대를 풀죽게 만든다.", [{ name: "풀죽음", probability: 20 }], { touch: true }),
  new Skill("스톤샤워", "바위", 75, 90, 10, 0, "atk", "30%의 확률로 상대를 풀죽게 만든다.", [{ name: "풀죽음", probability: 30 }], {}),

  // 소리 기술 금지
  new Skill("지옥찌르기", "악", 80, 100, 15, 0, "atk", "2턴 동안 상대가 소리 기술을 쓰지 못하게 한다.", [{ name: "소리기술금지" }], { touch: true }),

  // 기타 =================================================================================================================

  // 급소
  new Skill("섀도클로", "고스트", 70, 100, 15, 0, "atk", "급소에 맞을 확률이 높다.", [{ name: "급소" }], { touch: true }),
  new Skill("깜짝베기", "악", 70, 100, 15, 0, "atk", "급소에 맞기 쉽다.", [{ name: "급소" }], { touch: true, slice: true }),
  new Skill("사이코커터", "에스퍼", 70, 100, 20, 0, "atk", "급소에 맞기 쉽다.", [{ name: "급소" }], { slice: true }),
  new Skill("아쿠아커터", "물", 70, 100, 20, 0, "atk", "급소에 맞기 쉽다.", [{ name: "급소" }], { slice: true }),
  new Skill("드릴라이너", "땅", 80, 95, 10, 0, "atk", "급소에 맞기 쉽다.", [{ name: "급소" }], { touch: true }),
  new Skill("리프블레이드", "풀", 90, 100, 15, 0, "atk", "급소에 맞기 쉽다.", [{ name: "급소" }], { touch: true, slice: true }),
  new Skill("스톤에지", "바위", 100, 80, 5, 0, "atk", "급소에 맞기 쉽다.", [{ name: "급소" }], {}),

  // 확정급소
  new Skill("암흑강타", "악", 75, 100, 5, 0, "atk", "반드시 급소에 맞는다.", [], { touch: true, punch: true, mustCritical: true }),
  new Skill("트릭플라워", "풀", 70, "-", 10, 0, "atk", "반드시 명중하며 항상 급소에 맞는다.", [], { mustCritical: true }),

  // 필중
  new Skill("도각참", "악", 85, "-", 10, 0, "atk", "반드시 명중한다.", [], { touch: true, slice: true }),
  new Skill("스마트호른", "강철", 70, "-", 10, 0, "atk", "반드시 명중한다.", [], { touch: true }),
  new Skill("제비반환", "비행", 60, "-", 20, 0, "atk", "반드시 명중한다.", [], { touch: true, slice: true }),

  // 기타
  new Skill("파워휩", "풀", 120, 85, 10, 0, "atk", "세차게 휘둘러 상대를 후려쳐서 공격한다.", [], { touch: true }),
  new Skill("메가혼", "벌레", 120, 85, 10, 0, "atk", "단단한 뿔로 세차게 찔러서 공격한다.", [], { touch: true }),
  new Skill("씨폭탄", "풀", 80, 100, 15, 0, "atk", "단단한 껍질의 씨를 마구 떨어뜨려 공격한다.", [], {}),
  new Skill("아쿠아테일", "물", 90, 90, 10, 0, "atk", "세찬 파도처럼 꼬리를 휘둘러 공격한다.", [], { touch: true }),
  new Skill("지진", "땅", 100, 100, 10, 0, "atk", "지진을 일으켜 공격한다.", []),
  new Skill("블리자드랜스", "얼음", 120, 100, 5, 0, "atk", "얼음의 창을 상대에게 던져서 공격한다.", [], {}),
  new Skill("10만마력", "땅", 95, 95, 10, 0, "atk", "온몸을 써서 상대를 맹렬히 공격한다.", [], { touch: true }),
  new Skill("헤비봄버", "강철", "*", 100, 10, 0, "atk", "상대보다 무거울수록 위력이 올라간다.", [], { touch: true, weight: true }),
  new Skill("히트스탬프", "불꽃", "*", 100, 10, 0, "atk", "상대보다 무거울수록 위력이 올라간다.", [], { touch: true, weight: true }),
  new Skill("안다리걸기", "격투", "*", 100, 20, 0, "atk", "상대가 무거울수록 위력이 올라간다.", [], { touch: true, weight: true }),
  new Skill("단애의칼", "땅", 120, 85, 10, 0, "atk", "대지의 힘을 칼날로 바꾸어 상대를 공격한다.", [], {}),
  new Skill("드래곤클로", "드래곤", 80, 100, 15, 0, "atk", "날카로운 발톱으로 상대를 베어가른다.", [], { touch: true, slice: true }),
  new Skill("시저크로스", "벌레", 80, 100, 15, 0, "atk", "날카로운 낫이나 발톱으로 상대를 베어가른다.", [], { touch: true, slice: true }),
  new Skill("메가톤킥", "노말", 120, 75, 5, 0, "atk", "엄청난 힘을 담아 상대를 걷어찬다.", [], { touch: true }),
  new Skill("은혜갚기", "노말", 102, 100, 20, 0, "atk", "포켓몬과 친밀할수록 기술의 위력이 올라간다.", [], { touch: true }),
  new Skill("화풀이", "노말", 102, 100, 20, 0, "atk", "포켓몬과 친밀하지 않을수록 기술의 위력이 올라간다.", [], { touch: true }),
  new Skill("묵사발", "노말", 120, 100, 5, 0, "atk", "상대의 남은 HP가 많을수록 위력이 올라간다.", [], { touch: true }),

  // 일부 미구현
  new Skill("크로스썬더", "전기", 100, 100, 5, 0, "atk", "크로스플레임과 동시에 사용하면 데미지가 2배가 된다.", [], {}),
  new Skill("거수참", "강철", 100, 100, 5, 0, "atk", "다이맥스한 상대에게 2배 데미지를 준다.", [], { touch: true, slice: true, doubleDamageToDynamax: true }),
  new Skill("거수탄", "강철", 100, 100, 5, 0, "atk", "다이맥스한 상대에게 2배 데미지를 준다.", [], { touch: true, doubleDamageToDynamax: true }),
  new Skill("발버둥", "노말", 50, "-", 1, 0, "atk", "사용할 수 있는 기술이 없을 때 온 힘을 다해 공격한다. 자신도 최대 HP의 1/4만큼 반동 데미지를 입는다.", [{ name: "발버둥반동" }], { touch: true }),

  // [증강]
  new Skill("생츄어리", "격투", "-", 100, 5, 0, "atk", "적의 체력을 1로 만들지만 다음 턴 움직일 수 없다.", [{ name: "반동휴식" }], { onlyAugment: true }),
  new Skill("파이어펀치", "불꽃", 75, 100, 1, 0, "atk", "10% 확률로 상대를 화상 상태로 만든다. 공격과 특수공격 중 높은 쪽을 사용한다.", [{ name: "화상", probability: 10 }], { touch: true, punch: true, adaptiveAtk: true, onlyAugment: true }),
  new Skill("내려찍기", "노말", 50, 100, 10, 0, "atk", "상대를 힘껏 내려찍어 공격한다.", [], { touch: true, onlyAugment: true }),
  new Skill("천마신공", "악", 100, 100, 30, 0, "atk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { adaptiveAtk: true, onlyAugment: true }),

  new Skill("초절맹호살격난참", "격투", 300, "-", 1, 0, "atk", "호랑이와 같은 기세로 적은 마구 베어낸다", [], { touch: true, slice: true, once: true }),
  new Skill("히노카미카구라", "불꽃", 300, "-", 1, 0, "atk", "해의 신에 바치는 춤을 추며 상대를 베어낸다.", [], { touch: true, slice: true, once: true }),
  new Skill("뇌명팔괘", "드래곤", 300, "-", 1, 0, "atk", "용과 같이 방망이를 휘둘러 상대를 강하게 내리친다.", [], { touch: true, once: true }),
  new Skill("영역전개", "에스퍼", 300, "-", 1, 0, "atk", "자신의 영역을 전개하여 필중의 일격을 가한다.", [], { touch: true, once: true }),
  new Skill("화뢰신", "전기", 300, "-", 1, 0, "atk", "눈으로 쫓을 수 없는 번개 같은 일섬으로 상대를 베어낸다.", [], { touch: true, slice: true, once: true }),
  new Skill("무위전변", "고스트", 300, "-", 1, 0, "atk", "상대의 영혼에 직접 손을 대어 형체를 변형시켜 공격한다.", [], { touch: true, once: true }),
  new Skill("피니투라페투치아", "페어리", 300, "-", 1, 0, "atk", "전장의 아이돌의 화려한 리본으로 상대를 강하게 타격한다.", [], { touch: true, once: true }),
  new Skill("천마펀치", "악", 300, "-", 1, 0, "atk", "천마의 마기를 실은 강렬한 주먹으로 상대를 타격한다.", [], { touch: true, punch: true, once: true }),
  new Skill("만천화우", "독", 50, "-", 1, 0, "atk", "5회 연속으로 상대를 공격하며 반드시 맹독 상태로 만든다. 공격과 특수공격 중 높은 쪽을 사용한다.", [{ name: "맹독", probability: 100 }], { serial: "five", once: true, adaptiveAtk: true }),

];
