// prettier-ignore
export class Skill { 
  constructor(name, type, power, accur, pp, prior, stype, text, skillEffectList, feature){
    this._validateParams(name, type, power, accur, pp, prior, stype, skillEffectList, text);

    this.name = name;
    this.power = power;
    this.type = type;
    this.accur = accur;
    let ppp = Math.floor(pp / 5) * 3 + pp;
    this.pp = ppp;
    this.prior = prior;
    this.stype = stype; 
    this.useCount = 0;
    this.fatalStrike = false; // [증강] 치명적인 일격
    //atk = 물리공격, catk = 특수공격, natk = 상대방 대상 변화기, buf = 자신 대상 변화기
    // natk = 상대방이 기절하면 실패, buf = 상대방이 기절해도 성공
    this.skillEffectList = skillEffectList;
    this.skillEffectList.push({ name: "공통" });
    const lateAct = ["유턴", "배턴터치"];  //공통(생명의구슬)보다 늦게 터지는거
    const moveItems = this.skillEffectList.filter(item => lateAct.includes(item.name));
    this.skillEffectList = this.skillEffectList.filter(item => !lateAct.includes(item.name));
    this.skillEffectList.push(...moveItems);
    // 생구 반동을 받고 유턴으로 들어가야함
    
    this.feature = feature
    if(!feature){
      this.feature = {}
    }
    let stypes;
    if (stype === "atk") {
      stypes = "물리";
    } else if (stype === "catk") {
      stypes = "특수";
    } else if (stype === "natk" || stype === "buf") {
      stypes = "변화";
    }
    if (stype === "atk" || stype === "catk") {
      this.text = "위력 " + power + " / 명중 " + accur + " / " + stypes;
    } else if (stype === "natk") {
      this.text = "명중 " + accur;
    }
    if (text !== "") {
      this.text += " / " + text;
    }

    if (stype === "buf") {
      this.text = text;
    }

    this.originText = text;
  }
  _validateParams(name, type, power, accur, pp, prior, stype, skillEffectList, text){
    if(name === '임시스킬'){return}
    if (typeof name !== "string") console.error("name must be a string", name);
    if (typeof type !== "string") console.error("type must be a string", type);
    if ((stype === "atk" || stype === "catk") && typeof power !== "number" && power !== '-' && power !== '*'){
      console.error("attack skill power must be a number", power);
      console.error(name)
    }
    if (stype !== "buf" && typeof accur !== "number" && accur !== '-'){
      console.error("attack skill accur must be a number", accur);
      console.error(name)
    }
    if (stype === "buf" && typeof power !== "string"){
      console.error("buf skill power must be NaN", power);
      console.error(name)
    }

    if (stype === "buf" && typeof accur !== "string"){
      console.error("buf skill accur must be NaN", accur);
      console.error(name)
    }

    if (typeof pp !== "number") {
      console.error("pp must be a number", pp);
      console.error(name)
    }
    if (typeof prior !== "number" && prior !== 'change'){
      console.error("prior must be a number or 'change'", prior);
      console.error(name)
    }
      
    if (!["atk", "catk", "natk", "buf"].includes(stype)){
      console.error("stype must be one of 'atk', 'catk', 'natk', 'buf'", stype);
      console.error(name)
    }
      
    if (!Array.isArray(skillEffectList)){
      console.error("skillEffectList must be an array", skillEffectList);
      console.error(name)
    }
      
    if (typeof text !== "string"){
        console.error(name)
      console.error("text must be a string", text);
    }
  }
}

export function isAttackSkill(skill) {
  if (!skill) return false;
  const isTypeValid = skill.stype === "atk" || skill.stype === "catk";
  const isPowerValid = skill.power === "*" || (skill.power !== "-" && typeof skill.power === "number" && !isNaN(skill.power));
  return isTypeValid && isPowerValid;
}

// 화면 표시용 기술명 반환 (displayName 우선, 없으면 원본 name)
export function getSkillDisplayName(skill) {
  return skill?.displayName || skill?.name || "";
}

// 해의 호흡(원무) 사용 시 순환하는 형 이름 목록
export const SUN_BREATHING_FORMS = [
  "원무",
  "푸른비단하늘",
  "열일홍경",
  "작골염양",
  "양화돌",
  "사양전신",
  "비륜양염",
  "휘휘은광",
  "화차",
  "환일홍",
  "염무",
];

// 해의 호흡 제13형(원무) 사용 후 stack +1 및 다음 형 displayName 갱신
export function advanceSunBreathingSkill(skill) {
  if (!skill || skill.name !== "원무") return skill;
  const nextStack = Number(skill.stack || 0) + 1;
  const nextName = SUN_BREATHING_FORMS[nextStack % SUN_BREATHING_FORMS.length];
  const nextPower = (Number(skill.power) || 100) + nextStack * 30;
  return {
    ...skill,
    stack: nextStack,
    displayName: nextName,
    text: `위력 ${nextPower} / 명중 ${skill.accur} / 특수${skill.originText ? ` / ${skill.originText}` : ""}`,
  };
}

// 다른 기술 사용 시 원무 스택 및 이름 초기화
export function resetSunBreathingSkill(skill) {
  if (!skill || skill.name !== "원무" || !skill.stack) return skill;
  const basePower = Number(skill.power) || 100;
  return {
    ...skill,
    stack: 0,
    displayName: "원무",
    text: `위력 ${basePower} / 명중 ${skill.accur} / 특수${skill.originText ? ` / ${skill.originText}` : ""}`,
  };
}
