import React from "react";
import { getPreviewSkillPower, isPreviewVariablePowerSkill } from "../../../../calc/damageCalculate";

const INCREASED_POWER_COLOR = "#f87171"; // 빨간색 (위력 증가)
const DECREASED_POWER_COLOR = "#60a5fa"; // 파란색 (위력 감소)

/**
 * 기술 설명 표시 시 변동 위력 기술이면 기존 텍스트의 `위력 N` 부분을
 * 현재 battle.player / npc 상태 기준 위력으로 대체하고 증가 시 빨간색, 감소 시 파란색으로 표기한다.
 */
export const buildSkillDescriptionNode = (battle, atkPokemon, defPokemon, skill, { prefix = "", descText = null } = {}) => {
  const body = descText ?? skill?.text ?? "";
  if (!skill || !battle || !atkPokemon || !isPreviewVariablePowerSkill(skill, atkPokemon)) {
    return prefix ? `${prefix}${body}` : body;
  }

  const basePower = Number(skill.power);
  const currentPower = Number(getPreviewSkillPower(battle, atkPokemon, defPokemon || battle.npc, skill));
  if (!Number.isFinite(basePower) || !Number.isFinite(currentPower)) {
    return prefix ? `${prefix}${body}` : body;
  }

  const color = currentPower > basePower ? INCREASED_POWER_COLOR : currentPower < basePower ? DECREASED_POWER_COLOR : undefined;
  const powerSpan = <span style={color ? { color, fontWeight: 700 } : undefined}>{`위력 ${currentPower}`}</span>;

  const match = /위력\s*\d+/.exec(body);
  if (match) {
    const before = body.slice(0, match.index);
    const after = body.slice(match.index + match[0].length);
    return (
      <>
        {prefix}
        {before}
        {powerSpan}
        {after}
      </>
    );
  }

  return (
    <>
      {prefix}
      {powerSpan}
      {body ? ` / ${body}` : ""}
    </>
  );
};
