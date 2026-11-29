import React, { useEffect, useState, useCallback } from "react";
import styled from "styled-components";
import {
  FEEDBACK_COOLDOWN_MS,
  FEEDBACK_MAX_CONTENT_LENGTH,
  FEEDBACK_MAX_NICKNAME_LENGTH,
  fetchFeedbackList,
  isFeedbackConfigured,
  submitFeedback,
} from "../../config/feedbackBoard";

const LAST_SUBMIT_STORAGE_KEY = "pokemon_feedback_last_submit_at";

const formatDate = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const FeedbackModal = ({ onClose }) => {
  const configured = isFeedbackConfigured();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState("");
  const [nickname, setNickname] = useState("ㅇㅇ");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const loadList = useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const list = await fetchFeedbackList();
      setItems(list);
    } catch (err) {
      setError(err?.message || "목록을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, [configured]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setStatusMsg("");

    if (!configured) {
      setError("Google Apps Script URL 설정 후 이용할 수 있습니다.");
      return;
    }

    const trimmed = content.trim();
    if (!trimmed) {
      setError("건의 내용을 입력해 주세요.");
      return;
    }

    const lastAt = Number(localStorage.getItem(LAST_SUBMIT_STORAGE_KEY) || 0);
    const remainMs = FEEDBACK_COOLDOWN_MS - (Date.now() - lastAt);
    if (remainMs > 0) {
      setError(`잠시 후 다시 작성해 주세요. (${Math.ceil(remainMs / 1000)}초)`);
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitFeedback({ nickname, content: trimmed });
      localStorage.setItem(LAST_SUBMIT_STORAGE_KEY, String(Date.now()));
      setContent("");
      setStatusMsg("의견이 등록되었습니다!");
      setItems((prev) => [created, ...prev]);
    } catch (err) {
      setError(err?.message || "등록에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Overlay onClick={onClose} data-testid="feedback-modal-overlay">
      <ModalBox onClick={(e) => e.stopPropagation()}>
        <Header>
          <HeaderLeft>
            <HeaderIcon src="/pokemon/img/ui/feedback_mailbox.png" alt="피드백" />
            <div>
              <Title>게시판</Title>
              <SubTitle>밸런스 의견, 버그 제보, 추가 희망 요소를 남겨주세요</SubTitle>
            </div>
          </HeaderLeft>
          <HeaderActions>
            <CloseBtn type="button" onClick={onClose} aria-label="닫기">
              ×
            </CloseBtn>
          </HeaderActions>
        </Header>

        {!configured && (
          <NoticeBanner>
            현재 Google Apps Script URL이 비어 있습니다. <code>src/config/feedbackBoard.js</code>의{" "}
            <code>FEEDBACK_SCRIPT_URL</code>에 배포된 웹 앱 URL을 입력하면 댓글 저장/조회가 동작합니다.
          </NoticeBanner>
        )}

        <Form onSubmit={handleSubmit}>
          <FormTopRow>
            <NicknameInput
              type="text"
              placeholder="ㅇㅇ"
              maxLength={FEEDBACK_MAX_NICKNAME_LENGTH}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
          </FormTopRow>
          <ContentTextarea
            placeholder="건의 내용이나 버그 제보를 자유롭게 남겨주세요."
            maxLength={FEEDBACK_MAX_CONTENT_LENGTH}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
          />
          <FormBottomRow>
            <FeedbackMessage>
              {error ? <ErrorText>{error}</ErrorText> : statusMsg ? <SuccessText>{statusMsg}</SuccessText> : null}
            </FeedbackMessage>
            <SubmitBtn type="submit" disabled={submitting || !configured}>
              {submitting ? "등록 중..." : "등록하기"}
            </SubmitBtn>
          </FormBottomRow>
        </Form>

        <ListSection>
          {loading ? (
            <EmptyState>댓글을 불러오는 중...</EmptyState>
          ) : items.length === 0 ? (
            <EmptyState>{configured ? "아직 등록된 건의가 없습니다. 첫 의견을 남겨보세요!" : "연동 후 등록된 건의 목록이 이곳에 표시됩니다."}</EmptyState>
          ) : (
            items.map((item, idx) => (
              <CommentCard key={item.id ?? `${item.createdAt}-${idx}`}>
                <CommentMeta>
                  <CommentAuthor>{item.nickname || "ㅇㅇ"}</CommentAuthor>
                  <CommentDate>{formatDate(item.createdAt)}</CommentDate>
                </CommentMeta>
                <CommentBody>{item.content}</CommentBody>
                {item.reply && (
                  <ReplyBox>
                    <ReplyBadge>개발자 답변</ReplyBadge>
                    <ReplyText>{item.reply}</ReplyText>
                  </ReplyBox>
                )}
              </CommentCard>
            ))
          )}
        </ListSection>
      </ModalBox>
    </Overlay>
  );
};

export default FeedbackModal;

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(10, 14, 23, 0.72);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 1000;
`;

const ModalBox = styled.div`
  width: 100%;
  max-width: 560px;
  max-height: 86vh;
  background: #141c2b;
  border: 1px solid rgba(148, 163, 184, 0.25);
  border-radius: 16px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #f1f5f9;
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  background: rgba(15, 23, 42, 0.9);
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
`;

const HeaderLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const HeaderIcon = styled.img`
  width: 36px;
  height: 36px;
  object-fit: contain;
`;

const Title = styled.h2`
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: #f8fafc;
`;

const SubTitle = styled.p`
  margin: 2px 0 0;
  font-size: 0.75rem;
  color: #94a3b8;
`;

const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const CloseBtn = styled.button`
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 1.4rem;
  line-height: 1;
  cursor: pointer;

  &:hover {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.08);
  }
`;

const NoticeBanner = styled.div`
  margin: 12px 18px 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.35);
  color: #fde68a;
  font-size: 0.78rem;
  line-height: 1.45;

  code {
    background: rgba(0, 0, 0, 0.3);
    padding: 1px 5px;
    border-radius: 4px;
  }
`;

const Form = styled.form`
  padding: 14px 18px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const FormTopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
`;

const NicknameInput = styled.input`
  width: 66px;
  flex: 0 0 auto;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: #0f172a;
  color: #f8fafc;
  font-size: 0.85rem;
  font-family: inherit;
  outline: none;

  &:focus {
    border-color: #38bdf8;
  }
`;

const ContentTextarea = styled.textarea`
  width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: #0f172a;
  color: #f8fafc;
  font-size: 0.88rem;
  font-family: inherit;
  resize: vertical;
  min-height: 74px;
  outline: none;

  &:focus {
    border-color: #38bdf8;
  }
`;

const FormBottomRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
`;

const FeedbackMessage = styled.div`
  min-height: 18px;
  font-size: 0.78rem;
`;

const ErrorText = styled.span`
  color: #fda4af;
`;

const SuccessText = styled.span`
  color: #86efac;
`;

const SubmitBtn = styled.button`
  padding: 8px 16px;
  border-radius: 8px;
  border: none;
  background: linear-gradient(135deg, #38bdf8, #2563eb);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.85rem;
  font-family: inherit;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const ListSection = styled.div`
  flex: 0 1 auto;
  min-height: 0;
  max-height: 190px;
  overflow-y: auto;
  padding: 12px 18px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const EmptyState = styled.div`
  padding: 28px 12px;
  text-align: center;
  color: #94a3b8;
  font-size: 0.86rem;
`;

const CommentCard = styled.div`
  padding: 11px 13px;
  border-radius: 10px;
  background: rgba(30, 41, 59, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.16);
`;

const CommentMeta = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
`;

const CommentAuthor = styled.span`
  font-weight: 700;
  font-size: 0.85rem;
  color: #bae6fd;
`;

const CommentDate = styled.span`
  font-size: 0.73rem;
  color: #94a3b8;
`;

const CommentBody = styled.div`
  font-size: 0.87rem;
  line-height: 1.48;
  color: #e2e8f0;
  white-space: pre-wrap;
  word-break: break-word;
`;

const ReplyBox = styled.div`
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(56, 189, 248, 0.1);
  border-left: 3px solid #38bdf8;
`;

const ReplyBadge = styled.div`
  font-size: 0.72rem;
  font-weight: 700;
  color: #7dd3fc;
  margin-bottom: 3px;
`;

const ReplyText = styled.div`
  font-size: 0.82rem;
  color: #e0f2fe;
  white-space: pre-wrap;
`;
