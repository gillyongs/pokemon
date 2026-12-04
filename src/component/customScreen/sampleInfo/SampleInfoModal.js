import React, { useState, useRef, useMemo } from "react";
import styled from "styled-components";
import { abilObject } from "../../../entity/Ability";
import { itemText } from "../../../entity/Item";
import skillList from "../../../entity/Skill/skillList";
import { TYPE_COLORS } from "../../../entity/TypeData";
import { getMegaData } from "../../../entity/Pokemon/MegaData";
import { AUGMENT_LIST, AUGMENT_SYNERGY_MAP, getAugmentDesc, getSynergyThreshold, isSynergyComponentAugment } from "../../../entity/Augment/AugmentData";
import { AugmentIcon } from "../../battleScreen/augment/AugmentIcon";
import ItemSearchModal from "./ItemSearchModal";
import AbilSearchModal from "./AbilSearchModal";
import SkillSearchModal, { isOnlyPrioritySkillText } from "./SkillSearchModal";
import StatAdjustmentModal from "./StatAdjustmentModal";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../util/useKeyboardLayer";

const HexagonGraph = ({ origin }) => {
  const MAX_STAT = 250;
  const width = 130;
  const height = 130;
  const cx = width / 2;
  const cy = height / 2;
  const maxRadius = 39;

  const order = ["hp", "atk", "def", "speed", "cdef", "catk"];
  const angles = order.map((_, i) => (i * 60 - 90) * (Math.PI / 180));

  const getPoint = (stat, angle) => {
    let val = stat === "hp" ? origin.hp : origin.stat[stat];
    const r = (Math.min(val, MAX_STAT) / MAX_STAT) * maxRadius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const points = order.map((stat, i) => getPoint(stat, angles[i]));
  const polygonPoints = points.map((p) => `${p.x},${p.y}`).join(" ");

  const bgPolygons = [1, 0.66, 0.33].map((scale) => {
    return order
      .map((_, i) => {
        const x = cx + maxRadius * scale * Math.cos(angles[i]);
        const y = cy + maxRadius * scale * Math.sin(angles[i]);
        return `${x},${y}`;
      })
      .join(" ");
  });

  const labels = { hp: "HP", atk: "공격", def: "방어", speed: "스피드", cdef: "특방", catk: "특공" };

  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} style={{ overflow: "visible", maxWidth: `${width}px`, maxHeight: `${height}px` }}>
      {bgPolygons.map((pts, i) => (
        <polygon key={i} points={pts} fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth="1" />
      ))}
      {angles.map((a, i) => (
        <line key={i} x1={cx} y1={cy} x2={cx + maxRadius * Math.cos(a)} y2={cy + maxRadius * Math.sin(a)} stroke="rgba(0,0,0,0.1)" strokeWidth="1" />
      ))}
      <polygon points={polygonPoints} fill="rgba(76, 175, 80, 0.5)" stroke="#4caf50" strokeWidth="2" />
      {order.map((stat, i) => {
        const val = stat === "hp" ? origin.hp : (origin.stat?.[stat] ?? 0);
        const angle = angles[i];
        let x = cx + (maxRadius + 3) * Math.cos(angle);
        let y = cy + (maxRadius + 3) * Math.sin(angle);
        let textAnchor = "middle";
        if (Math.abs(Math.sin(angle)) < 0.8) {
          textAnchor = Math.cos(angle) > 0 ? "start" : "end";
        } else {
          y += Math.sin(angle) > 0 ? 7 : -4;
        }
        return (
          <text key={i} x={x} y={y} fill="#555" fontSize="8.0" fontWeight="bold" textAnchor={textAnchor} dominantBaseline="middle">
            <tspan x={x} dy="-0.55em">
              {labels[stat]}
            </tspan>
            <tspan x={x} dy="1.15em">{`(${val})`}</tspan>
          </text>
        );
      })}
    </svg>
  );
};

const SampleInfoModal = ({ pokemon, onClose, onAdd, isFull, submitText = "팀에 추가" }) => {
  const p = pokemon; // CustomScreen에서는 객체 자체가 origin 형태임
  const [infoText, setInfoText] = useState(p?.tip && p.tip.trim() !== "" ? "[TIP] " + p.tip : "특성, 아이템, 능력치, 기술배치를 클릭하여 수정할 수 있습니다.");
  const [selectedItem, setSelectedItem] = useState(p.item || "없음");
  const [selectedAbil, setSelectedAbil] = useState(p.abil?.name || p.abil || "");
  const [selectedSkills, setSelectedSkills] = useState({
    1: p.skill?.[1]?.name || "",
    2: p.skill?.[2]?.name || "",
    3: p.skill?.[3]?.name || "",
    4: p.skill?.[4]?.name || "",
  });
  const [customStats, setCustomStats] = useState({
    hp: p.hp,
    stat: { ...p.stat },
    evs: p.evs || { hp: 0, atk: 0, def: 0, catk: 0, cdef: 0, speed: 0 },
    nature: p.nature || { up: null, down: null },
    megaData: p.megaData,
  });
  const [isItemSearchOpen, setIsItemSearchOpen] = useState(false);
  const [isAbilSearchOpen, setIsAbilSearchOpen] = useState(false);
  const [isSkillModalOpen, setIsSkillModalOpen] = useState(false);
  const [isStatModalOpen, setIsStatModalOpen] = useState(false);
  const [isAugmentModalOpen, setIsAugmentModalOpen] = useState(false);
  const showFocus = useKeyboardFocus();
  const [focusKey, setFocusKey] = useState("submit"); // "abil" | "item" | "stat" | "skill1".."skill4" | "augment" | "submit" | "close"

  const presetAugmentInfo = useMemo(() => {
    const presetIds = Array.isArray(p?.presetAugments) ? p.presetAugments : [];
    const augs = presetIds.map((id) => AUGMENT_LIST.find((a) => a.id === id)).filter(Boolean);
    if (augs.length === 0) return null;

    const matchedSynergies = [];
    Object.entries(AUGMENT_SYNERGY_MAP || {}).forEach(([synId, reqIds]) => {
      const threshold = getSynergyThreshold(synId, reqIds);
      const count = reqIds.filter((reqId) => presetIds.includes(reqId)).length;
      if (count >= threshold) {
        const synAug = AUGMENT_LIST.find((a) => a.id === synId);
        if (synAug) matchedSynergies.push(synAug);
      }
    });

    return { augs, matchedSynergies };
  }, [p?.presetAugments]);

  const previewPokemonForAugment = {
    ...p,
    hp: customStats.hp,
    stat: customStats.stat,
    item: selectedItem === "없음" ? "" : selectedItem,
    abil: { name: selectedAbil },
    hasAugment: () => false,
    hasAugmentOnTeam: () => false,
  };

  const longPressRef = useRef({ timer: null, triggered: false, startX: 0, startY: 0 });

  const bindLongPress = (onClick, onLongPress) => {
    return {
      onMouseDown: (e) => {
        if (e.button !== 0) return;
        longPressRef.current.triggered = false;
        if (longPressRef.current.timer) clearTimeout(longPressRef.current.timer);
        longPressRef.current.timer = setTimeout(() => {
          longPressRef.current.triggered = true;
          onLongPress();
        }, 400);
      },
      onMouseUp: () => {
        if (longPressRef.current.timer) {
          clearTimeout(longPressRef.current.timer);
          longPressRef.current.timer = null;
        }
      },
      onMouseLeave: () => {
        if (longPressRef.current.timer) {
          clearTimeout(longPressRef.current.timer);
          longPressRef.current.timer = null;
        }
      },
      onTouchStart: (e) => {
        longPressRef.current.triggered = false;
        if (e.touches && e.touches[0]) {
          longPressRef.current.startX = e.touches[0].clientX;
          longPressRef.current.startY = e.touches[0].clientY;
        }
        if (longPressRef.current.timer) clearTimeout(longPressRef.current.timer);
        longPressRef.current.timer = setTimeout(() => {
          longPressRef.current.triggered = true;
          onLongPress();
        }, 400);
      },
      onTouchMove: (e) => {
        if (e.touches && e.touches[0]) {
          const dx = Math.abs(e.touches[0].clientX - longPressRef.current.startX);
          const dy = Math.abs(e.touches[0].clientY - longPressRef.current.startY);
          if (dx > 10 || dy > 10) {
            if (longPressRef.current.timer) {
              clearTimeout(longPressRef.current.timer);
              longPressRef.current.timer = null;
            }
          }
        }
      },
      onTouchEnd: () => {
        if (longPressRef.current.timer) {
          clearTimeout(longPressRef.current.timer);
          longPressRef.current.timer = null;
        }
      },
      onClick: (e) => {
        if (longPressRef.current.triggered) {
          longPressRef.current.triggered = false;
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (onClick) onClick(e);
      },
      onContextMenu: (e) => {
        if (longPressRef.current.triggered) {
          e.preventDefault();
        }
      },
    };
  };

  const showAbilDesc = () => {
    const currentName = p.abil?.name || p.abil;
    const desc = abilObject[selectedAbil]?.text || (selectedAbil === currentName ? p.abil?.text : "") || "설명이 없습니다.";
    setInfoText(`[${selectedAbil}] ${desc}`);
  };

  const showMegaAbilDesc = () => {
    const desc = (p.megaData?.abil && abilObject[p.megaData.abil]?.text) || "설명이 없습니다.";
    setInfoText(`[${p.megaData?.abil}] ${desc}`);
  };

  const showItemDesc = () => {
    const desc = itemText[selectedItem] || (selectedItem === "없음" ? "지닌 도구가 없습니다." : "설명이 없습니다.");
    setInfoText(`[${selectedItem}] ${desc}`);
  };

  const showSkillDesc = (skill) => {
    const isOnlyPriority = isOnlyPrioritySkillText(skill.text);
    const desc = isOnlyPriority || !skill.text ? "설명이 없습니다." : skill.text;
    setInfoText(`[${skill.name}] ${desc}`);
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.OVERLAY_MODAL,
    (e) => {
      if (isAugmentModalOpen) {
        if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setIsAugmentModalOpen(false);
        }
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
        return;
      }

      const order = [
        "close",
        "abil",
        "item",
        "stat",
        "skill1",
        "skill2",
        "skill3",
        "skill4",
        ...(presetAugmentInfo ? ["augment"] : []),
        "submit",
      ];
      const curIdx = Math.max(0, order.indexOf(focusKey));
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusKey(order[(curIdx - 1 + order.length) % order.length]);
      } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        setFocusKey(order[(curIdx + 1) % order.length]);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusKey === "close") onClose?.();
        else if (focusKey === "abil") setIsAbilSearchOpen(true);
        else if (focusKey === "item") setIsItemSearchOpen(true);
        else if (focusKey === "stat") setIsStatModalOpen(true);
        else if (focusKey.startsWith("skill")) {
          if (e.shiftKey) {
            const n = Number(focusKey.replace("skill", ""));
            const skName = selectedSkills[n] || p.skill?.[n]?.name;
            const sk = skName ? skillList.search(skName) : null;
            if (sk) showSkillDesc(sk);
          } else {
            setIsSkillModalOpen(true);
          }
        } else if (focusKey === "augment") setIsAugmentModalOpen(true);
        else if (focusKey === "submit") {
          if (!isFull) {
            onAdd?.(p, selectedItem, selectedAbil, selectedSkills, customStats);
            onClose?.();
          }
        }
      }
    },
    Boolean(!isItemSearchOpen && !isAbilSearchOpen && !isSkillModalOpen && !isStatModalOpen),
  );

  return (
    <ModalOverlay onClick={onClose}>
      <ModalBox onClick={(e) => e.stopPropagation()}>
        <CloseButton style={{ outline: showFocus && focusKey === "close" ? "2px solid #f59e0b" : "none", borderRadius: "6px" }} onClick={onClose} aria-label="닫기">
          ✕
        </CloseButton>

        <div style={{ display: "flex", alignItems: "stretch", marginBottom: "15px" }}>
          <div style={{ flex: "0 0 115px", minHeight: "115px", display: "flex", justifyContent: "center", alignItems: "center", backgroundColor: "#f5f5f5", borderRadius: "10px", padding: "6px", border: "1px solid #eee", boxSizing: "border-box", overflow: "hidden" }}>
            <img src={getPokemonImgSrc(p, selectedItem, selectedSkills)} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "contain", transform: "scale(1.2) translateY(-5px)" }} />
          </div>
          <div style={{ flex: "1", minWidth: 0, paddingLeft: "12px", textAlign: "left", display: "flex", flexDirection: "column", justifyContent: "center", gap: "6px" }}>
            <h2 style={{ color: "#333", margin: "0 0 2px 0", fontSize: "1.4rem", whiteSpace: "nowrap" }}>{p.name}</h2>
            <div style={{ display: "flex", gap: "6px", alignItems: "center", fontSize: "0.85rem", whiteSpace: "nowrap" }}>
              <span style={{ color: "#777", width: "48px" }}>타입:</span>
              <TypeBadge $type={p.type1}>{p.type1}</TypeBadge>
              {p.type2 && <TypeBadge $type={p.type2}>{p.type2}</TypeBadge>}
            </div>
            <div style={{ display: "flex", gap: "6px", alignItems: "center", fontSize: "0.85rem", whiteSpace: "nowrap" }}>
              <span style={{ color: "#777", width: "48px" }}>특성:</span>
              <ClickableBadge style={{ outline: showFocus && focusKey === "abil" ? "2px solid #f59e0b" : "none" }} {...bindLongPress(() => setIsAbilSearchOpen(true), showAbilDesc)} title="클릭하여 특성 변경 / 꾹 눌러서 설명 보기">
                {selectedAbil}
              </ClickableBadge>
              {(() => {
                const activeMega = getMegaData({ ...p, item: selectedItem, skill: selectedSkills });
                if (!activeMega) return null;
                const showActiveMegaAbilDesc = () => {
                  const desc = abilObject[activeMega.abil]?.text || "설명이 없습니다.";
                  setInfoText(`[${activeMega.abil}] ${desc}`);
                };
                return (
                  <ClickableBadge {...bindLongPress(showActiveMegaAbilDesc, showActiveMegaAbilDesc)} title="클릭 또는 꾹 눌러서 설명 보기">
                    {activeMega.abil}
                  </ClickableBadge>
                );
              })()}
            </div>
            <div style={{ display: "flex", gap: "6px", alignItems: "center", fontSize: "0.85rem", whiteSpace: "nowrap" }}>
              <span style={{ color: "#777", width: "48px" }}>아이템:</span>
              <ClickableBadge style={{ outline: showFocus && focusKey === "item" ? "2px solid #f59e0b" : "none" }} {...bindLongPress(() => setIsItemSearchOpen(true), showItemDesc)} title="클릭하여 아이템 변경 / 꾹 눌러서 설명 보기">
                {selectedItem}
              </ClickableBadge>
            </div>
          </div>
        </div>

        <hr style={{ borderColor: "#eee", margin: "10px 0" }} />

        <div style={{ display: "flex", alignItems: "stretch", gap: "8px", marginBottom: "15px" }}>
          <LeftCol>
            <GraphBox style={{ outline: showFocus && focusKey === "stat" ? "2px solid #f59e0b" : "none" }} onClick={() => setIsStatModalOpen(true)} title="클릭하여 능력치(노력치/성격) 조절">
              <HexagonGraph origin={{ ...p, hp: customStats.hp, stat: customStats.stat }} />
            </GraphBox>
            {presetAugmentInfo && (
              <AugmentCheckBtn
                type="button"
                style={{ outline: showFocus && focusKey === "augment" ? "2px solid #f59e0b" : "none" }}
                onClick={() => setIsAugmentModalOpen(true)}
                title="보유 증강 확인"
              >
                증강 확인
              </AugmentCheckBtn>
            )}
          </LeftCol>

          <SkillsBox>
            {[1, 2, 3, 4].map((num) => {
              const skillName = selectedSkills[num] || p.skill[num]?.name;
              if (!skillName) return null;
              const skill = skillList.search(skillName);
              return (
                <SkillButton
                  key={num}
                  style={{ outline: showFocus && focusKey === `skill${num}` ? "2px solid #f59e0b" : "none" }}
                  {...bindLongPress(
                    () => setIsSkillModalOpen(true),
                    () => showSkillDesc(skill)
                  )}
                  title="클릭하여 기술 변경 / 꾹 눌러서 설명 보기"
                >
                  <img src={`/pokemon/img/type/${skill.type}.svg`} alt={skill.name} style={{ width: "17px", height: "17px", marginRight: "5px", borderRadius: "3px", flexShrink: 0 }} />
                  <span
                    style={{
                      fontWeight: "bold",
                      fontSize: "0.70rem",
                      color: "#333",
                      whiteSpace: "nowrap",
                      flex: 1,
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      textAlign: "left",
                    }}
                  >
                    {skill.name}
                  </span>
                  <span
                    style={{
                      flexShrink: 0,
                      width: "38px",
                      textAlign: "right",
                      fontSize: "0.60rem",
                      color: "#888",
                      whiteSpace: "nowrap",
                    }}
                  >
                    PP {skill.pp}/{skill.pp}
                  </span>
                </SkillButton>
              );
            })}
          </SkillsBox>
        </div>

        <InfoBox>{infoText}</InfoBox>

        <ModalButtonContainer style={{ marginTop: "15px" }}>
          <ModalButton
            disabled={isFull}
            $disabled={isFull}
            style={{ outline: showFocus && focusKey === "submit" ? "2px solid #fde047" : "none", outlineOffset: "2px" }}
            onClick={() => {
              if (isFull) return;
              if (onAdd) {
                onAdd(p, selectedItem, selectedAbil, selectedSkills, customStats);
              }
              onClose();
            }}
          >
            {submitText}
          </ModalButton>
        </ModalButtonContainer>

        {isAbilSearchOpen && (
          <AbilSearchModal
            pokemon={p}
            currentAbil={selectedAbil}
            onSelect={(newAbil) => {
              setSelectedAbil(newAbil);
              const desc = abilObject[newAbil]?.text || "설명이 없습니다.";
              setInfoText(`[${newAbil}] ${desc}`);
            }}
            onClose={() => setIsAbilSearchOpen(false)}
          />
        )}

        {isItemSearchOpen && (
          <ItemSearchModal
            pokemon={{
              ...p,
              abil: selectedAbil,
              skill: {
                1: (selectedSkills[1] ? skillList.search(selectedSkills[1]) : null) || p.skill?.[1],
                2: (selectedSkills[2] ? skillList.search(selectedSkills[2]) : null) || p.skill?.[2],
                3: (selectedSkills[3] ? skillList.search(selectedSkills[3]) : null) || p.skill?.[3],
                4: (selectedSkills[4] ? skillList.search(selectedSkills[4]) : null) || p.skill?.[4],
              },
            }}
            currentItem={selectedItem}
            onSelect={(newItem) => {
              setSelectedItem(newItem);
              const desc = itemText[newItem] || (newItem === "없음" ? "지닌 도구가 없습니다." : "설명이 없습니다.");
              setInfoText(`[${newItem}] ${desc}`);
            }}
            onClose={() => setIsItemSearchOpen(false)}
          />
        )}

        {isSkillModalOpen && (
          <SkillSearchModal
            pokemon={p}
            equippedSkills={selectedSkills}
            onSave={(newSkills) => {
              setSelectedSkills(newSkills);
              setIsSkillModalOpen(false);
            }}
            onClose={() => setIsSkillModalOpen(false)}
          />
        )}

        {isStatModalOpen && (
          <StatAdjustmentModal
            pokemon={p}
            currentHp={customStats.hp}
            currentStat={customStats.stat}
            currentEvs={customStats.evs}
            currentNature={customStats.nature}
            onSave={(newStats) => {
              setCustomStats((prev) => ({
                ...prev,
                ...newStats,
              }));
              setIsStatModalOpen(false);
              setInfoText(`능력치가 변경되었습니다: HP ${newStats.hp}, 공격 ${newStats.stat.atk}, 방어 ${newStats.stat.def}, 특공 ${newStats.stat.catk}, 특방 ${newStats.stat.cdef}, 스피드 ${newStats.stat.speed}`);
            }}
            onClose={() => setIsStatModalOpen(false)}
          />
        )}

        {isAugmentModalOpen && presetAugmentInfo && (
          <ModalOverlay
            style={{ zIndex: 1200 }}
            onClick={(e) => {
              e.stopPropagation();
              setIsAugmentModalOpen(false);
            }}
          >
            <AugmentSubModalBox onClick={(e) => e.stopPropagation()}>
              <AugmentSubModalHeader>
                <AugmentSubModalHeaderTop>
                  <AugmentSubModalTitle>
                    {p.name} 증강{presetAugmentInfo.matchedSynergies.length > 0 ? " & 시너지" : ""}
                  </AugmentSubModalTitle>
                  <CloseButton
                    type="button"
                    style={{ position: "static" }}
                    onClick={() => setIsAugmentModalOpen(false)}
                    aria-label="닫기"
                  >
                    ✕
                  </CloseButton>
                </AugmentSubModalHeaderTop>
                <AugmentSubModalNotice>해당 증강을 지닌 상태로 시작합니다.</AugmentSubModalNotice>
              </AugmentSubModalHeader>

              <AugmentList>
                {presetAugmentInfo.augs.map((aug, idx) => (
                  <AugmentCard key={aug.id || idx}>
                    <AugmentIconCol>
                      <AugmentIcon id={aug.id} size={36} noGlow />
                      {aug.cost !== "-" && aug.cost !== undefined && <AugmentCostTag>{aug.cost} cost</AugmentCostTag>}
                    </AugmentIconCol>
                    <AugmentMeta>
                      <AugmentNameRow>
                        <AugmentName>{aug.name}</AugmentName>
                        {isSynergyComponentAugment(aug) && <SynergyComponentPill>시너지</SynergyComponentPill>}
                      </AugmentNameRow>
                      <AugmentDesc>{getAugmentDesc(aug, previewPokemonForAugment)}</AugmentDesc>
                    </AugmentMeta>
                  </AugmentCard>
                ))}
              </AugmentList>

              {presetAugmentInfo.matchedSynergies.length > 0 && (
                <>
                  <SynergyConnectorRow>
                    <SynergyConnectorLine />
                    <SynergyConnectorText>✨ 3종 공명 시너지 활성화 ✨</SynergyConnectorText>
                    <SynergyConnectorLine />
                  </SynergyConnectorRow>
                  {presetAugmentInfo.matchedSynergies.map((synAug) => (
                    <SynergyCard key={synAug.id}>
                      <AugmentIconCol>
                        <AugmentIcon id={synAug.id} size={38} noGlow />
                      </AugmentIconCol>
                      <AugmentMeta>
                        <AugmentNameRow>
                          <AugmentName style={{ color: "#92400e" }}>{synAug.name}</AugmentName>
                          <SynergyBadgePill>시너지</SynergyBadgePill>
                        </AugmentNameRow>
                        <AugmentDesc style={{ color: "#78350f" }}>{getAugmentDesc(synAug, previewPokemonForAugment)}</AugmentDesc>
                      </AugmentMeta>
                    </SynergyCard>
                  ))}
                </>
              )}

              <ModalButtonContainer style={{ marginTop: "10px" }}>
                <ModalButton type="button" onClick={() => setIsAugmentModalOpen(false)}>
                  확인
                </ModalButton>
              </ModalButtonContainer>
            </AugmentSubModalBox>
          </ModalOverlay>
        )}
      </ModalBox>
    </ModalOverlay>
  );
};

export default SampleInfoModal;

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1100;
  backdrop-filter: blur(2px);
`;

const ModalBox = styled.div`
  position: relative;
  background: white;
  border-radius: 12px;
  padding: 18px 14px;
  text-align: center;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
  width: 92vw;
  max-width: 480px;
  box-sizing: border-box;
  color: #333;
`;

const CloseButton = styled.button`
  position: absolute;
  top: 14px;
  right: 14px;
  background: transparent;
  border: none;
  font-size: 1.3rem;
  line-height: 1;
  color: #888;
  cursor: pointer;
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: all 0.2s;
  z-index: 10;

  &:hover {
    color: #111;
    background-color: #f0f0f0;
  }
`;

const TypeBadge = styled.span`
  background-color: ${({ $type }) => TYPE_COLORS[$type] || "#f0f0f0"};
  color: ${({ $type }) => (TYPE_COLORS[$type] ? "#ffffff" : "#555")};
  padding: 3px 8px;
  border-radius: 6px;
  font-weight: bold;
  font-size: 0.85rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
`;

const ClickableBadge = styled.div`
  background-color: rgba(76, 175, 80, 0.15);
  color: #4caf50;
  padding: 3px 7px;
  border-radius: 6px;
  font-weight: bold;
  cursor: pointer;
  border: 1px solid rgba(76, 175, 80, 0.3);
  transition: all 0.2s;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  font-size: 0.85rem;
  &:hover {
    background-color: rgba(76, 175, 80, 0.25);
  }
`;

const LeftCol = styled.div`
  flex: 0 0 130px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-sizing: border-box;

  @media (max-width: 380px) {
    flex: 0 0 120px;
  }
`;

const GraphBox = styled.div`
  width: 100%;
  flex: 1;
  background-color: #fcfcfc;
  border: 1px solid #e0e0e0;
  border-radius: 10px;
  padding: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  box-sizing: border-box;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  transition: all 0.2s;

  &:hover {
    background-color: #f5faf5;
    border-color: #4caf50;
    box-shadow: 0 2px 8px rgba(76, 175, 80, 0.15);
  }
`;

const AugmentCheckBtn = styled.button`
  width: 100%;
  height: 28px;
  border-radius: 7px;
  font-size: 0.76rem;
  font-weight: 700;
  font-family: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  white-space: nowrap;
  transition: all 0.2s ease;
  cursor: ${({ $disabled }) => ($disabled ? "not-allowed" : "pointer")};
  background: ${({ $disabled }) => ($disabled ? "#f3f4f6" : "#e8f5e9")};
  color: ${({ $disabled }) => ($disabled ? "#9ca3af" : "#2e7d32")};
  border: 1px solid ${({ $disabled }) => ($disabled ? "#e5e7eb" : "#4caf50")};

  ${({ $disabled }) =>
    !$disabled &&
    `
    &:hover {
      background: #c8e6c9;
      box-shadow: 0 2px 6px rgba(76, 175, 80, 0.2);
    }
  `}
`;

const SkillsBox = styled.div`
  flex: 1;
  min-width: 0;
  background-color: #fcfcfc;
  border: 1px solid #e0e0e0;
  border-radius: 10px;
  padding: 5px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 4px;
  box-sizing: border-box;
`;

const SkillButton = styled.div`
  display: flex;
  align-items: center;
  background-color: #ffffff;
  border-radius: 6px;
  padding: 4px 5px;
  cursor: pointer;
  border: 1px solid #e0e0e0;
  transition: all 0.2s;
  overflow: hidden;
  box-sizing: border-box;
  min-width: 0;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
  &:hover {
    background-color: #f5faf5;
    border-color: #4caf50;
  }
`;

const InfoBox = styled.div`
  background-color: #f9f9f9;
  border-left: 4px solid #4caf50;
  padding: 12px 15px;
  border-radius: 4px;
  font-size: 0.95rem;
  line-height: 1.5;
  color: #333;
  min-height: 80px;
  display: flex;
  align-items: center;
  text-align: left;
`;

const ModalButtonContainer = styled.div`
  display: flex;
  justify-content: center;
`;

const ModalButton = styled.button`
  width: 100%;
  padding: 12px 0;
  font-size: 1.1rem;
  border: none;
  border-radius: 8px;
  cursor: ${({ $disabled }) => ($disabled ? "not-allowed" : "pointer")};
  background: ${({ $disabled }) => ($disabled ? "#ccc" : "#4caf50")};
  color: ${({ $disabled }) => ($disabled ? "#666" : "white")};
  font-weight: bold;
  transition: all 0.3s ease;

  ${({ $disabled }) =>
    !$disabled &&
    `
    &:hover {
      background: #45a049;
      box-shadow: 0 5px 15px rgba(76, 175, 80, 0.2);
    }
  `}
`;

// 조건(가이오가-쪽빛구슬, 그란돈-주홍구슬, 레쿠쟈-화룡점정, 메진몬-megaData+나이트)에 따라 이미지 경로를 반환하는 함수
function getPokemonImgSrc(pokemon, selectedItem, selectedSkills) {
  if (!pokemon) return "/pokemon/img/pokemon/0000.webp";
  if (pokemon.img_id) return `/pokemon/img/pokemon/${pokemon.img_id}.webp`;
  const baseKey = pokemon.uniqueKey;
  const skillNames = Object.values(selectedSkills || {});

  // 1. 가이오가 - 쪽빛구슬
  if (baseKey === "0382" && selectedItem === "쪽빛구슬") {
    return "/pokemon/img/pokemon/0382-m.webp";
  }
  // 2. 그란돈 - 주홍구슬
  if (baseKey === "0383" && selectedItem === "주홍구슬") {
    return "/pokemon/img/pokemon/0383-m.webp";
  }
  // 3. 레쿠쟈 - 화룡점정
  if (baseKey === "0384" && skillNames.includes("화룡점정")) {
    return "/pokemon/img/pokemon/0384-m.webp";
  }
  // 4. 메진몬 - megaData + 나이트
  const targetMega = getMegaData({ ...pokemon, item: selectedItem, skill: selectedSkills });
  if (targetMega && targetMega.stone && selectedItem === targetMega.stone) {
    return `/pokemon/img/pokemon/${targetMega.megaFormId}.webp`;
  }
  if (pokemon.megaData && pokemon.megaData.stone && selectedItem === pokemon.megaData.stone) {
    return `/pokemon/img/pokemon/${pokemon.megaData.uniqueKey}.webp`;
  }

  return `/pokemon/img/pokemon/${baseKey}.webp`;
}

const AugmentSubModalBox = styled.div`
  position: relative;
  background: #ffffff;
  border-radius: 14px;
  padding: 16px;
  width: 92vw;
  max-width: 440px;
  max-height: 85vh;
  overflow-y: auto;
  box-sizing: border-box;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.28);
  color: #333;
  text-align: left;
`;

const AugmentSubModalHeader = styled.div`
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #e5e7eb;
`;

const AugmentSubModalHeaderTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const AugmentSubModalTitle = styled.h3`
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
  color: #1f2937;
`;

const AugmentSubModalNotice = styled.p`
  margin: 5px 0 0 0;
  font-size: 0.78rem;
  color: #6b7280;
  line-height: 1.4;
`;

const AugmentList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 8px;
`;

const AugmentCard = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 10px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
`;

const AugmentIconCol = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  width: 44px;
  min-width: 44px;
  flex-shrink: 0;
`;

const AugmentCostTag = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  font-size: 0.65rem;
  font-weight: 700;
  color: #2e7d32;
  background: #e8f5e9;
  border-radius: 4px;
  padding: 1px 0;
  white-space: nowrap;
`;

const AugmentMeta = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
`;

const AugmentNameRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 2px;
`;

const AugmentName = styled.span`
  font-size: 0.88rem;
  font-weight: 700;
  color: #111827;
`;

const SynergyComponentPill = styled.span`
  font-size: 0.66rem;
  font-weight: 700;
  color: #1d4ed8;
  background: #dbeafe;
  border: 1px solid #93c5fd;
  padding: 1px 6px;
  border-radius: 4px;
  white-space: nowrap;
`;

const AugmentDesc = styled.p`
  margin: 0;
  font-size: 0.76rem;
  color: #4b5563;
  line-height: 1.4;
  white-space: pre-line;
  word-break: keep-all;
`;

const SynergyConnectorRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 0;
`;

const SynergyConnectorLine = styled.div`
  flex: 1;
  height: 1px;
  background: #fcd34d;
`;

const SynergyConnectorText = styled.span`
  font-size: 0.74rem;
  font-weight: 700;
  color: #b45309;
  white-space: nowrap;
`;

const SynergyCard = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: 10px;
  background: #fffbeb;
  border: 1.5px solid #f59e0b;
  margin-bottom: 4px;
`;

const SynergyBadgePill = styled.span`
  font-size: 0.66rem;
  font-weight: 700;
  color: #b45309;
  background: #fef3c7;
  border: 1px solid #f59e0b;
  padding: 1px 6px;
  border-radius: 4px;
  white-space: nowrap;
`;
