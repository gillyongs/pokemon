import { Skill } from "../Skill.js";

// 특수 공격기
// prettier-ignore
export const catkSkills = [
  new Skill("볼트체인지", "전기", 70, 100, 20, 0, "catk", "공격 후 다른 포켓몬과 교체한다.", [{ name: "유턴" }], { uturn: true }), //접촉아님
  new Skill("미러코트", "에스퍼", "-", 100, 20, -5, "catk", "상대에게 받은 특수공격의 데미지를 2배로 만들어 그 상대에게 돌려준다. (우선도-5)", [], { counter: true, counterStat: "catk" }),
  new Skill("클리어스모그", "독", 50, "-", 15, 0, "catk", "상대의 능력 변화를 원래대로 돌린다.", [{ name: "능력치초기화" }], {}),
  new Skill("메테오빔", "바위", 120, 90, 10, 0, "catk", "1턴째에 특수공격을 1랭크 올리고 2턴째에 상대를 공격한다.", [], { charge: { head: "name", text: "에게서 우주의 힘이 넘쳐난다!", rankUpStat: "catk" } }),
  new Skill("솔라빔", "풀", 120, 100, 10, 0, "catk", "1턴째에 빛을 모으고 2턴째에 상대를 공격한다. 쾌청이면 즉시 공격한다.", [], { charge: { head: "names", text: " 빛을 흡수했다!", weatherSkip: "sunny" } }),
  new Skill("일렉트로빔", "전기", 130, 100, 10, 0, "catk", "1턴째에 특수공격을 올리고 2턴째에 상대를 공격한다. 비가 내리면 즉시 공격한다.", [], { charge: { head: "names", text: " 전기를 모으고 있다!", rankUpStat: "catk", weatherSkip: "rain" } }),
  new Skill("물거품아리아", "물", 90, 100, 10, 0, "catk", "노래 부르는 것으로 많은 벌룬을 방출한다. 기술에 맞으면 화상이 낫는다.", [{ name: "화상치료" }], { sound: true }),
  new Skill("마그마스톰", "불꽃", 100, 75, 5, 0, "catk", "불꽃 속에 4~5턴 동안 상대를 가두어 공격한다. 상대는 교체할 수 없고 매 턴 HP의 ⅛의 피해를 입는다.", [{ name: "구속", skillName: "마그마스톰", text: "마그마의 소용돌이에 갇혔다!" }], {}),
  new Skill("회오리불꽃", "불꽃", 35, 85, 15, 0, "catk", "불꽃 속에 4~5턴 동안 상대를 가두어 공격한다. 상대는 교체할 수 없고 매 턴 HP의 ⅛의 피해를 입는다.", [{ name: "구속", skillName: "회오리불꽃", text: "불꽃의 소용돌이에 갇혔다!" }], {}),
  new Skill("카타스트로피", "악", "-", 90, 10, 0, "catk", "파멸적인 재앙에 휩쓸리게 하여 상대의 HP를 절반으로 만든다.", [], {}),
  new Skill("자연의분노", "페어리", "-", 90, 10, 0, "catk", "자연의 분노를 상대에게 부딪쳐 상대의 HP를 절반으로 만든다.", [], {}),
  new Skill("목숨걸기", "격투", "-", 100, 5, 0, "catk", "자신은 기절하지만 자신의 현재 HP만큼 상대에게 데미지를 준다.", [{ name: "목숨걸기" }], {}),
  new Skill("웨더볼", "노말", 50, 100, 10, 0, "catk", "날씨에 따라 기술의 타입과 위력이 바뀐다.", [], {}),
  new Skill("어시스트파워", "에스퍼", 20, 100, 10, 0, "catk", "자신의 능력이 올라가 있는 만큼 위력이 오른다.", [], {}),
  new Skill("일렉트릭볼", "전기", "*", 100, 10, 0, "catk", "자신이 상대보다 빠를수록 위력이 올라간다.", [], {}),
  new Skill("블러드문", "노말", 140, 100, 5, 0, "catk", "이 기술은 2회 연속으로 사용할 수 없다.", [], { noDouble: true }),
  new Skill("사이코쇼크", "에스퍼", 80, 100, 10, 0, "catk", "물리적인 데미지를 준다.", [], {}),
  new Skill("사이코브레이크", "에스퍼", 100, 100, 10, 0, "catk", "물리적인 데미지를 준다.", [], {}),
  new Skill("미래예지", "에스퍼", 120, 100, 10, 0, "catk", "기술을 사용한 2턴 뒤에 상대에게 염동력의 덩어리를 보내어 공격한다. 방어 계열 기술을 무시한다.", [], { futureSight: true }),
  new Skill("미래호떡", "에스퍼", 500, 100, 10, 0, "catk", "기술을 사용한 2턴 뒤에 상대에게 염동력의 덩어리를 보내어 공격한다. 방어 계열 기술을 무시한다.", [], { futureSight: true, onlyAugment: true }),
  new Skill("테라버스트", "노말", 80, 100, 10, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용하여 데미지를 준다.", [], { adaptiveAtk: true }),
  new Skill("잠재파워", "노말", 60, 100, 15, 0, "catk", "원하는 타입의 특수 공격을 날린다.", [], {}),

  // 흡수
  new Skill("데스윙", "비행", 80, 100, 10, 0, "catk", "준 데미지의 ¾만큼 HP를 회복한다.", [{ name: "흡수", ratio: 0.75 }]),
  new Skill("드레인키스", "페어리", 50, 100, 10, 0, "catk", "준 데미지의 ¾만큼 HP를 회복한다.", [{ name: "흡수", ratio: 0.75 }], { touch: true }),
  new Skill("기가드레인", "풀", 75, 100, 10, 0, "catk", "준 데미지의 절반만큼 HP를 회복한다.", [{ name: "흡수", ratio: 0.5 }], {}),
  new Skill("파라볼라차지", "전기", 65, 100, 20, 0, "catk", "준 데미지의 절반만큼 HP를 회복한다.", [{ name: "흡수", ratio: 0.5 }], {}),

  // 선공기
  new Skill("진공파", "격투", 40, 100, 30, 1, "catk", "우선도 +1", []),
  new Skill("물수리검", "물", 15, 100, 20, 1, "catk", "물수리검을 2-5회 연속으로 던진다. (우선도 +1)", [], { serial: "twoFive" }),
  new Skill("물수리검+", "물", 20, 100, 20, 1, "catk", "물수리검을 3번 연속으로 던진다. (우선도 +1)", [], { serial: "suru" }),

  // 랭크 변화 (상대)
  new Skill("바크아웃", "악", 55, 95, 15, 0, "catk", "상대의 특수공격을 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 100, stat: "catk", target: "def", value: -1 }], { sound: true }),
  new Skill("매지컬플레임", "불꽃", 75, 100, 10, 0, "catk", "상대의 특수공격을 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 100, stat: "catk", target: "def", value: -1 }], {}),
  new Skill("얼어붙은바람", "얼음", 55, 95, 15, 0, "catk", "상대의 스피드를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 100, stat: "speed", target: "def", value: -1 }], {}),
  new Skill("머드샷", "땅", 55, 95, 15, 0, "catk", "상대의 스피드를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 100, stat: "speed", target: "def", value: -1 }], {}),
  new Skill("루미나콜리전", "에스퍼", 80, 100, 10, 0, "catk", "상대의 특수방어를 2랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 100, stat: "cdef", target: "def", value: -2 }], {}),
  new Skill("러스터퍼지", "에스퍼", 95, 100, 5, 0, "catk", "50% 확률로 상대의 특수방어를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 50, stat: "cdef", target: "def", value: -1 }], {}),
  
  new Skill("문포스", "페어리", 95, 100, 15, 0, "catk", "30% 확률로 상대의 특수공격을 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 30, stat: "catk", target: "def", value: -1 }], {}),
  new Skill("파멸의빛", "페어리", 140, 90, 5, 0, "catk", "자신도 대상에게 준 피해의 ½만큼 반동 피해를 받는다.", [{ name: "반동", ratio: 2 }], { rebound: true }),
  new Skill("섀도볼", "고스트", 80, 100, 15, 0, "catk", "20% 확률로 상대의 특수방어를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 20, stat: "cdef", target: "def", value: -1 }], {}),
  new Skill("기합구슬", "격투", 120, 70, 5, 0, "catk", "10%의 확률로 상대의 특수방어를 떨어뜨린다.", [{ name: "랭크변화", probability: 10, stat: "cdef", target: "def", value: -1 }], {}),
  new Skill("대지의힘", "땅", 90, 100, 10, 0, "catk", "10%의 확률로 상대의 특수방어를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 10, stat: "cdef", target: "def", value: -1 }]),
  new Skill("사이코키네시스", "에스퍼", 90, 100, 10, 0, "catk", "10% 확률로 상대의 특수방어를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 10, stat: "cdef", target: "def", value: -1 }], {}),
  new Skill("에너지볼", "풀", 90, 100, 10, 0, "catk", "10% 확률로 상대의 특수방어를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 10, stat: "cdef", target: "def", value: -1 }], {}),
  new Skill("러스터캐논", "강철", 80, 100, 10, 0, "catk", "10% 확률로 상대의 특수방어를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 10, stat: "cdef", target: "def", value: -1 }], {}),
  new Skill("벌레의야단법석", "벌레", 90, 100, 10, 0, "catk", "10% 확률로 상대의 특수방어를 1랭크 떨어뜨린다.", [{ name: "랭크변화", probability: 10, stat: "cdef", target: "def", value: -1 }], { sound: true }),

  // 랭크 변화 (자신)
  new Skill("오버히트", "불꽃", 130, 90, 5, 0, "catk", "사용 후 사용자의 특수공격이 2랭크 떨어진다.", [{ name: "랭크변화", probability: 100, stat: "catk", target: "atk", value: -2 }]),
  new Skill("용성군", "드래곤", 130, 90, 5, 0, "catk", "사용 후 사용자의 특수공격이 2랭크 떨어진다.", [{ name: "랭크변화", probability: 100, stat: "catk", target: "atk", value: -2 }]),
  new Skill("리프스톰", "풀", 130, 90, 5, 0, "catk", "사용 후 사용자의 특수공격이 2랭크 떨어진다.", [{ name: "랭크변화", probability: 100, stat: "catk", target: "atk", value: -2 }]),

  new Skill("불꽃춤", "불꽃", 80, 100, 10, 0, "catk", "50% 확률로 자신의 특수공격을 1랭크 올린다.", [{ name: "랭크변화", probability: 50, stat: "catk", target: "atk", value: 1 }], {}),
  new Skill("원시의힘", "바위", 60, 100, 5, 0, "catk", "10% 확률로 자신의 모든 능력을 1랭크씩 올린다.", [{name: "랭크변화",probability: 10,target: "atk",stat: "all",value: 1,},]),

  // 상태이상 =======================================================================================
  new Skill("트라이어택", "노말", 80, 100, 10, 0, "catk", "20% 확률로 상대를 마비, 화상 또는 얼음 상태로 만든다.", [{ name: "트라이어택", probability: 20 }], {}),
  // 화상
  new Skill("불대문자", "불꽃", 110, 80, 5, 0, "catk", "10% 확률로 상대를 화상 상태로 만든다.", [{ name: "화상", probability: 10 }], {}),
  new Skill("열풍", "불꽃", 95, 90, 10, 0, "catk", "10% 확률로 상대를 화상 상태로 만든다.", [{ name: "화상", probability: 10 }], {}),
  new Skill("화염방사", "불꽃", 90, 100, 15, 0, "catk", "10% 확률로 상대를 화상 상태로 만든다.", [{ name: "화상", probability: 10 }], {}),
  new Skill("열탕", "물", 80, 100, 15, 0, "catk", "30% 확률로 상대를 화상 상태로 만든다.", [{ name: "화상", probability: 30 }], {}),
  new Skill("분연", "불꽃", 80, 100, 15, 0, "catk", "30% 확률로 상대를 화상 상태로 만든다.", [{ name: "화상", probability: 30 }], {}),
  new Skill("열사의대지", "땅", 70, 100, 10, 0, "catk", "30% 확률로 상대를 화상 상태로 만든다.", [{ name: "화상", probability: 30 }], {}),
  // 독
  new Skill("오물폭탄", "독", 90, 100, 10, 0, "catk", "30% 확률로 상대를 독 상태로 만든다.", [{ name: "독", probability: 30 }], {}),
  new Skill("오물웨이브", "독", 95, 100, 10, 0, "catk", "10% 확률로 상대를 독 상태로 만든다.", [{ name: "독", probability: 10 }], {}),
  // 마비
  new Skill("10만볼트", "전기", 90, 100, 15, 0, "catk", "10%의 확률로 상대를 마비 상태로 만든다.", [{ name: "마비", probability: 10 }], {}),
  new Skill("방전", "전기", 80, 100, 15, 0, "catk", "30% 확률로 상대를 마비 상태로 만든다.", [{ name: "마비", probability: 30 }], {}),
  new Skill("번개", "전기", 110, 70, 10, 0, "catk", "30%의 확률로 상대를 마비 상태로 만든다. 비가 내리면 반드시 명중한다.", [{ name: "마비", probability: 30 }]),
  // 혼란
  new Skill("폭풍", "비행", 110, 70, 10, 0, "catk", "30% 확률로 상대를 혼란 상태로 만든다.", [{ name: "혼란", probability: 30 }], {}),
  // 얼음
  new Skill("냉동빔", "얼음", 90, 100, 10, 0, "catk", "10% 확률로 상대를 얼음 상태로 만든다.", [{ name: "얼음", probability: 10 }]),
  new Skill("눈보라", "얼음", 110, 70, 5, 0, "catk", "10% 확률로 상대를 얼음 상태로 만든다.", [{ name: "얼음", probability: 10 }], {}),
  new Skill("프리즈드라이", "얼음", 70, 100, 20, 0, "catk", "급격히 냉각시켜 공격한다. 10% 확률로 상대를 얼음 상태로 만들며, 물타입 포켓몬에게도 효과가 굉장하다.", [{ name: "얼음", probability: 10 }], {}),
  // 풀죽음
  new Skill("에어슬래시", "비행", 75, 95, 15, 0, "catk", "30%의 확률로 상대를 풀죽게 만든다.", [{ name: "풀죽음", probability: 30 }], { slice: true }),
  new Skill("악의파동", "악", 80, 100, 15, 0, "catk", "20%의 확률로 상대를 풀죽게 만든다.", [{ name: "풀죽음", probability: 20 }], {}),


  // HP 비례 위력
  new Skill("해수스파우팅", "물", 150, 100, 5, 0, "catk", "자신의 HP가 적을수록 기술의 위력이 떨어진다.", [], { hpScale: true }),
  new Skill("드래곤에너지", "드래곤", 150, 100, 5, 0, "catk", "자신의 HP가 적을수록 기술의 위력이 떨어진다.", [], { hpScale: true }),
  new Skill("분화", "불꽃", 150, 100, 5, 0, "catk", "자신의 HP가 적을수록 기술의 위력이 떨어진다.", [], { hpScale: true }),

  // 위력변화
  new Skill("라이트닝드라이브", "전기", 100, 100, 5, 0, "catk", "약점인 상대에게는 위력이 1.3배 증가한다", [], { touch: true, weakBonus: true }),
  new Skill("병상첨병", "고스트", 65, 100, 10, 0, "catk", "상태이상인 상대에게 위력이 2배가 된다.", [], {}),

  // 반동 휴식
  new Skill("파괴광선", "노말", 150, 90, 5, 0, "catk", "빛의 광선으로 상대를 공격한다. 다음 턴에는 움직일 수 없다.", [{ name: "반동휴식" }]),
  new Skill("하이드로캐논", "물", 150, 90, 5, 0, "catk", "물 대포로 상대를 공격한다. 다음 턴에는 움직일 수 없다.", [{ name: "반동휴식" }]),
  new Skill("블라스트번", "불꽃", 150, 90, 5, 0, "catk", "폭발의 불꽃으로 상대를 공격한다. 다음 턴에는 움직일 수 없다.", [{ name: "반동휴식" }]),
  new Skill("하드플랜트", "풀", 150, 90, 5, 0, "catk", "뿌리를 내뻗어 공격한다. 다음 턴에는 움직일 수 없다.", [{ name: "반동휴식" }]),

  // 반동
  new Skill("철제광선", "강철", 140, 95, 5, 0, "catk", "자신의 최대 HP의 절반을 깎아 공격한다.", [{ name: "철제광선반동" }], {}),

  // 기타 =========================================================================
  new Skill("하이드로펌프", "물", 110, 80, 5, 0, "catk", "맹렬한 기세로 대량의 물을 상대에게 발사하여 공격한다.", []),
  new Skill("파동탄", "격투", 80, "-", 20, 0, "catk", "반드시 명중하는 파동탄을 발사한다.", [], {}),
  new Skill("파도타기", "물", 90, 100, 15, 0, "catk", "큰 파도로 자기 주위에 있는 모든 포켓몬을 공격한다.", [], {}),
  new Skill("근원의파동", "물", 110, 85, 10, 0, "catk", "파랗게 빛나는 무수한 광선으로 모든 상대를 공격한다.", []),
  new Skill("용의파동", "드래곤", 85, 100, 10, 0, "catk", "커다란 입에서 충격파를 일으켜 상대를 공격한다.", [], {}),
  new Skill("다이맥스포", "드래곤", 100, 100, 5, 0, "catk", "상대가 다이맥스 중이면 데미지가 2배가 된다.", [], { doubleDamageToDynamax: true }),
  new Skill("파워젬", "바위", 80, 100, 20, 0, "catk", "보석처럼 반짝이는 빛을 발사하여 상대를 공격한다.", [], {}),
  new Skill("풀묶기", "풀", "*", 100, 20, 0, "catk", "상대가 무거울수록 위력이 올라간다.", [], { weight: true }),
  new Skill("매지컬샤인", "페어리", 80, 100, 10, 0, "catk", "강력한 빛을 내어 상대에게 데미지를 준다.", []),
  new Skill("아스트랄비트", "고스트", 120, 100, 5, 0, "catk", "수많은 작은 영체를 상대에게 부딪쳐서 공격한다.", [], {}),
  new Skill("하이퍼보이스", "노말", 90, 100, 10, 0, "catk", "시끄럽게 울리는 큰 진동을 상대에게 전달하여 공격한다.", [], { sound: true }),
  new Skill("전자포", "전기", 120, 50, 5, 0, "catk", "대포처럼 전격을 발사하여 공격한다. 상대를 반드시 마비 상태로 만든다.", [{ name: "마비", probability: 100 }], {}),
  new Skill("에어로블라스트", "비행", 100, 95, 5, 0, "catk", "공기의 소용돌이를 발사하여 공격한다. 급소에 맞기 쉽다.", [{ name: "급소" }], {}),
  new Skill("사이코노이즈", "에스퍼", 75, 100, 10, 0, "catk", "상대에게 불쾌한 음파를 날려 공격한다. 2턴 동안 상대는 회복할 수 없게 된다.", [{ name: "회복봉인", probability: 100 }], { sound: true }),
  new Skill("하이드로스팀", "물", 80, 100, 15, 0, "catk", "끓어오르는 물을 상대에게 발사하여 공격한다. 햇살이 강할 때는 위력이 떨어지지 않고 1.5배가 된다.", [], {}),
  new Skill("플레어송", "불꽃", 80, 100, 10, 0, "catk", "노랫소리와 함께 불꽃을 발사하여 공격한다. 자신의 특수공격을 1랭크 올린다.", [{ name: "랭크변화", probability: 100, stat: "catk", target: "atk", value: 1 }], { sound: true }),
  new Skill("폭음파", "노말", 140, 100, 10, 0, "catk", "폭발적인 굉음으로 파동을 일으켜 상대를 공격한다.", [], { sound: true }),

  // [증강] ====================================================
  new Skill("생츄어리", "격투", "-", 100, 5, 0, "catk", "적의 체력을 1로 만들지만 다음 턴 움직일 수 없다.", [{ name: "반동휴식" }], { onlyAugment: true }),
  new Skill("파이어펀치", "불꽃", 150, 100, 30, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { touch: true, punch: true, adaptiveAtk: true, onlyAugment: true }),
  new Skill("내려찍기", "노말", 50, 100, 10, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { touch: true, adaptiveAtk: true, onlyAugment: true }),
  new Skill("천마펀치", "악", 150, 100, 30, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { touch: true, punch: true, adaptiveAtk: true, onlyAugment: true }),
  new Skill("벽력일섬", "전기", 100, 100, 30, 1, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. (우선도 +1)", [], { touch: true, slice: true, adaptiveAtk: true, onlyAugment: true }),
  new Skill("원무", "불꽃", 100, 100, 30, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. 기술을 사용할 때마다 위력이 30 증가하고 다른 기술을 사용하면 초기화된다.", [], { touch: true, slice: true, adaptiveAtk: true, onlyAugment: true }),
  new Skill("지진의파편", "바위", 100, 100, 30, 0, "catk", "3턴간 상대방을 30% 둔화시키고 그만큼 자신의 스피드가 증가한다.", [{ name: "지진의파편" }], { adaptiveAtk: true, onlyAugment: true }),
  new Skill("혜성의창", "강철", 200, 100, 30, -1, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. (우선도 -1)", [], { adaptiveAtk: true, onlyAugment: true }),
  new Skill("순애포", "노말", 50, 100, 30, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. 해당 포켓몬과 라운드를 승리할 때마다 위력이 50 증가한다.", [], { adaptiveAtk: true, onlyAugment: true }),
  new Skill("에네르기파", "노말", 300, 100, 30, 1, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. 다음 턴 움직일 수 없지만 적을 쓰러뜨리면 반동을 받지 않는다. (우선도 +1)", [{ name: "반동휴식" }], { adaptiveAtk: true, onlyAugment: true }),
  new Skill("암흑물질", "악", 150, 100, 10, 0, "catk", "극악무도 중첩이 10 이상이면 우선도가 1 증가한다.", [], { onlyAugment: true }),
  new Skill("오염된대형식칼", "강철", 10, 100, 10, 0, "catk", "상대 최대 HP의 35%만큼 추가 데미지를 입힌다.", [], { adaptiveAtk: true, onlyAugment: true }),

 // 1회성 강화기
  new Skill("청천대정", "격투", 300, "-", 1, 1, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. 상대의 능력 변화에 상관없이 데미지를 준다. (우선도 +1)", [{ name: "천진" }], { once: true, adaptiveAtk: true }),
  new Skill("버드미사일", "비행", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { once: true, adaptiveAtk: true }),
  new Skill("무량공처", "에스퍼", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { once: true, adaptiveAtk: true }),
  // new Skill("초절맹호살격난참", "격투", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { touch: true, slice: true, once: true, adaptiveAtk: true }),
  new Skill("근육파괴술", "격투", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { touch: true, once: true, adaptiveAtk: true }),
  new Skill("공포의쓴맛", "격투", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { touch: true, once: true, adaptiveAtk: true }),
  new Skill("화뢰신", "전기", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { touch: true, slice: true, once: true, adaptiveAtk: true }),
  new Skill("천마데스빔", "악", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { once: true, adaptiveAtk: true }),
  new Skill("무라사키", "고스트", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { once: true, adaptiveAtk: true, onlyAugment: true }),
  new Skill("피니투라페투치아", "페어리", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { touch: true, once: true, adaptiveAtk: true }),
  new Skill("용의콧물", "드래곤", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { once: true, adaptiveAtk: true }),
  new Skill("갤럭시임팩트", "노말", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { punch: true, once: true, adaptiveAtk: true }),
  new Skill("백족사복", "벌레", 500, "-", 1, 1, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. 상대를 반드시 독 상태로 만든다. (우선도 +1)", [{ name: "독", probability: 100 }], { touch: true, once: true, adaptiveAtk: true }),
  new Skill("썰렁포", "얼음", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { once: true, adaptiveAtk: true }),
  new Skill("바지락조개", "물", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { once: true, adaptiveAtk: true }),
  new Skill("천애진성", "바위", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { once: true, adaptiveAtk: true }),
  new Skill("매화만리향", "풀", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { slice: true, once: true, adaptiveAtk: true }),
  new Skill("대지진", "땅", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { once: true, adaptiveAtk: true }),
  new Skill("히노카미카구라", "불꽃", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. 상대를 반드시 화상 상태로 만든다.", [{ name: "화상", probability: 100 }], { touch: true, slice: true, once: true, adaptiveAtk: true }),
  new Skill("기가드릴브레이크", "강철", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다.", [], { touch: true, once: true, adaptiveAtk: true }),
  new Skill("베놈데몬", "독", 500, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. 상대를 반드시 맹독 상태로 만든다.", [{ name: "맹독", probability: 100 }], { once: true, adaptiveAtk: true }),
  new Skill("태초의폭발", "악", 500, "-", 1, 0, "catk", "극악무도 중첩 1당 위력이 10 증가한다.", [], { once: true }),
  // 연속기
  new Skill("만천화우", "독", 100, "-", 1, 0, "catk", "5회 연속으로 상대를 공격하며 반드시 맹독 상태로 만든다. 공격과 특수공격 중 높은 쪽을 사용한다.", [{ name: "맹독", probability: 100 }], { serial: "five", once: true, adaptiveAtk: true }),
  new Skill("에볼루션리절트버스트", "강철", 100, "-", 1, 0, "catk", "5회 연속으로 강철의 폭격을 쏟아 붓는다. 공격과 특수공격 중 높은 쪽을 사용한다.", [], { serial: "five", once: true, adaptiveAtk: true }),
  new Skill("포화", "불꽃", 100, "-", 1, 0, "catk", "5회 연속으로 미사일을 퍼부어 상대를 공격한다. 공격과 특수공격 중 높은 쪽을 사용한다.", [], { serial: "five", once: true, adaptiveAtk: true }),
  new Skill("카오스번개검", "전기", 100, "-", 1, 0, "catk", "5회 연속으로 혼돈의 전격을 휘둘러 상대를 공격한다. 공격과 특수공격 중 높은 쪽을 사용한다.", [], { serial: "five", once: true, adaptiveAtk: true }),
  new Skill("메테오", "바위", 100, "-", 1, 0, "catk", "5회 연속으로 운석을 떨어뜨려 상대를 공격한다. 공격과 특수공격 중 높은 쪽을 사용한다.", [], { serial: "five", once: true, adaptiveAtk: true }),
  new Skill("북두백렬권", "격투", 100, "-", 1, 0, "catk", "5회 연속으로 격투의 연격을 퍼부어 상대를 공격한다. 공격과 특수공격 중 높은 쪽을 사용한다.", [], { touch: true, punch: true, serial: "five", once: true, adaptiveAtk: true }),
  new Skill("니비루", "바위", 300, "-", 1, 0, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. 공격 후 상대 필드가 스텔스록 상태가 된다.", [{ name: "암석액스" }], { once: true, adaptiveAtk: true, onlyAugment: true }),
  new Skill("세계를가르는참격", "노말", 100, "-", 1, 0, "catk", "5회 연속으로 공간을 베어내 상대를 공격한다. 공격과 특수공격 중 높은 쪽을 사용한다.", [], { slice: true, serial: "five", once: true, adaptiveAtk: true }),
  new Skill("무위전변", "고스트", 100, "-", 1, 0, "catk", "5회 연속으로 상대를 공격한다. 공격과 특수공격 중 높은 쪽을 사용한다.", [], { touch: true, serial: "five", once: true, adaptiveAtk: true }),
  new Skill("아오", "불꽃", 300, "-", 1, 1, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. 공격 후 아군 포켓몬과 교체한다. (우선도 +1)", [{ name: "유턴" }], { once: true, adaptiveAtk: true, onlyAugment: true }),
  new Skill("아카", "물", 300, "-", 1, 1, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. 공격 후 상대 포켓몬을 교체시킨다. (우선도 +1)", [{ name: "강제교체" }], { once: true, adaptiveAtk: true, onlyAugment: true }),
  new Skill("멈출수없는힘", "바위", 300, "-", 1, 1, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. 상대를 반드시 풀죽게 만든다. (우선도 +1)", [{ name: "풀죽음", probability: 100 }], { touch: true, once: true, adaptiveAtk: true }),
  new Skill("그림자의맹습", "고스트", 300, "-", 1, 1, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. 상대를 반드시 풀죽게 만든다. (우선도 +1)", [{ name: "풀죽음", probability: 100 }], { touch: true, once: true, adaptiveAtk: true }),
  new Skill("벽력일섬「육연」", "전기", 100, "-", 1, 0, "catk", "6회 연속으로 번개 같은 일섬을 가해 상대를 공격한다. 공격과 특수공격 중 높은 쪽을 사용한다.", [], { touch: true, slice: true, serial: "six", once: true, adaptiveAtk: true, onlyAugment: true }),
  new Skill("거대유성", "강철", 500, "-", 1, -1, "catk", "공격과 특수공격 중 높은 쪽을 사용한다. (우선도 -1)", [], { once: true, adaptiveAtk: true, onlyAugment: true }),
  new Skill("필멸자의일격", "강철", 300, "-", 1, 1, "catk", "방어와 특수방어 중 높은 쪽을 사용하여 공격한다. 상대를 반드시 풀죽게 만든다. (우선도 +1)", [{ name: "풀죽음", probability: 100 }], { touch: true, once: true, adaptiveDef: true, onlyAugment: true }),
];
