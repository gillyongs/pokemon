import React, { useState } from "react";
import styled from "styled-components";
import { RELEASE_NOTES } from "../../config/releaseNotes";
import { findAugmentById } from "../../entity/Augment/util/augmentRegistry";
import { AugmentIcon } from "../battleScreen/augment/AugmentIcon";
import { KEYBOARD_PRIORITY, useKeyboardLayer } from "../../util/useKeyboardLayer";

const ReleaseNotesModal = ({ onClose }) => {
  const [selectedRelease, setSelectedRelease] = useState(null);

  useKeyboardLayer(
    KEYBOARD_PRIORITY.GAME_OPTION_MODAL ?? 20,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (selectedRelease) {
          setSelectedRelease(null);
        } else {
          onClose?.();
        }
      }
    },
    true
  );

  const renderEntry = (entry, itemIdx) => {
    if (typeof entry === "string") {
      return (
        <ChangeItem key={itemIdx}>
          <Bullet>•</Bullet>
          <ChangeText>{entry}</ChangeText>
        </ChangeItem>
      );
    }

    const augId = entry?.id;
    const found = augId ? findAugmentById(augId) : null;
    const name = entry?.name || found?.name || augId || "";
    const rawDesc = entry?.desc !== undefined ? entry.desc : found?.desc;
    let desc = "";
    if (typeof rawDesc === "function") {
      try {
        desc = String(rawDesc(null, null) ?? "");
      } catch {
        desc = "";
      }
    } else if (rawDesc !== undefined && rawDesc !== null) {
      desc = String(rawDesc);
    }

    return (
      <AugmentEntryRow key={augId || itemIdx}>
        {augId && (
          <IconBox>
            <AugmentIcon id={augId} size={28} />
          </IconBox>
        )}
        <AugmentTextCol>
          <AugmentName>{name}</AugmentName>
          {desc && <AugmentDesc> : {desc.replace(/\n/g, " ")}</AugmentDesc>}
        </AugmentTextCol>
      </AugmentEntryRow>
    );
  };

  return (
    <Overlay onClick={onClose}>
      <ModalBox onClick={(e) => e.stopPropagation()}>
        <ModalHeader>
          <HeaderLeft>
            <ModalTitle>{selectedRelease ? `${selectedRelease.version} 변경 내역` : "릴리즈 노트"}</ModalTitle>
          </HeaderLeft>
          <CloseButton type="button" onClick={onClose} aria-label="닫기">
            ✕
          </CloseButton>
        </ModalHeader>

        <ModalBody>
          {!selectedRelease ? (
            <ReleaseList>
              {RELEASE_NOTES.map((release) => (
                <ReleaseItem key={release.version} type="button" onClick={() => setSelectedRelease(release)}>
                  <VersionText>{release.version}</VersionText>
                  <ArrowText>›</ArrowText>
                </ReleaseItem>
              ))}
            </ReleaseList>
          ) : (
            <DetailBox>
              <DetailMetaRow>
                <DetailVersion>{selectedRelease.version}</DetailVersion>
              </DetailMetaRow>
              <ChangeList>
                {(selectedRelease.changes || []).map((entry, idx) =>
                  typeof entry === "string" ? (
                    renderEntry(entry, idx)
                  ) : (
                    <SectionBlock key={entry.category || idx}>
                      <SectionTitle>{entry.category}</SectionTitle>
                      {(entry.items || []).map((item, itemIdx) => renderEntry(item, itemIdx))}
                    </SectionBlock>
                  )
                )}
              </ChangeList>
            </DetailBox>
          )}
        </ModalBody>
      </ModalBox>
    </Overlay>
  );
};

export default ReleaseNotesModal;

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1200;
  padding: 16px;
`;

const ModalBox = styled.div`
  width: 100%;
  max-width: 580px;
  height: 540px;
  max-height: 84vh;
  background: linear-gradient(160deg, #0f172a 0%, #1e293b 100%);
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 16px;
  box-shadow: 0 20px 45px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #f8fafc;
`;

const ModalHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.18);
`;

const HeaderLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const ModalTitle = styled.h2`
  margin: 0;
  font-size: 1.1rem;
  font-weight: 700;
  color: #f8fafc;
`;

const CloseButton = styled.button`
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(255, 255, 255, 0.06);
  color: #94a3b8;
  font-size: 14px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;

  &:hover {
    color: #ffffff;
    background: rgba(239, 68, 68, 0.5);
    border-color: rgba(239, 68, 68, 0.7);
  }
`;

const ModalBody = styled.div`
  padding: 16px 20px 20px;
  overflow-y: auto;
  flex: 1;
`;

const ReleaseList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const ReleaseItem = styled.button`
  width: 100%;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.55);
  color: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: space-between;
  text-align: left;
  cursor: pointer;
  font-family: inherit;
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;

  &:hover {
    background: rgba(56, 189, 248, 0.12);
    border-color: rgba(56, 189, 248, 0.5);
    transform: translateY(-1px);
  }
`;

const VersionText = styled.span`
  font-size: 0.98rem;
  font-weight: 700;
  color: #f8fafc;
`;

const ArrowText = styled.span`
  font-size: 1.35rem;
  color: #94a3b8;
  line-height: 1;
`;

const DetailBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const DetailMetaRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
`;

const DetailVersion = styled.span`
  font-size: 1rem;
  font-weight: 800;
  color: #7dd3fc;
`;

const ChangeList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 18px;
`;

const SectionBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const SectionTitle = styled.h3`
  margin: 0;
  font-size: 0.92rem;
  font-weight: 800;
  color: #38bdf8;
`;

const ChangeItem = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 0.88rem;
  line-height: 1.5;
  color: #e2e8f0;
`;

const Bullet = styled.span`
  color: #38bdf8;
  font-weight: 800;
`;

const ChangeText = styled.span`
  white-space: pre-line;
  word-break: keep-all;
`;

const AugmentEntryRow = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.42);
  border: 1px solid rgba(148, 163, 184, 0.12);
`;

const IconBox = styled.div`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 1px;
`;

const AugmentTextCol = styled.div`
  font-size: 0.86rem;
  line-height: 1.45;
  color: #e2e8f0;
  word-break: keep-all;
`;

const AugmentName = styled.span`
  font-weight: 800;
  color: #f8fafc;
`;

const AugmentDesc = styled.span`
  color: #cbd5e1;
`;
