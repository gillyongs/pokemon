import React from "react";
import { render, fireEvent, act } from "@testing-library/react";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../util/useKeyboardLayer";

const DummyLayer = ({ priority, active = true, onKey }) => {
  useKeyboardLayer(priority, onKey, active);
  return null;
};

const FocusProbe = () => {
  const showFocus = useKeyboardFocus();
  return <div data-testid="focus-probe" data-show={String(showFocus)} />;
};

test("useKeyboardLayer dispatches only to highest-priority active layer", () => {
  const lowSpy = jest.fn();
  const highSpy = jest.fn();

  const { rerender } = render(
    <>
      <DummyLayer priority={KEYBOARD_PRIORITY.BOTTOM_SKILL} active={true} onKey={lowSpy} />
      <DummyLayer priority={KEYBOARD_PRIORITY.BAG_MODAL} active={true} onKey={highSpy} />
    </>,
  );

  fireEvent.keyDown(window, { key: "1" });
  expect(highSpy).toHaveBeenCalledTimes(1);
  expect(lowSpy).not.toHaveBeenCalled();

  highSpy.mockClear();
  lowSpy.mockClear();

  rerender(
    <>
      <DummyLayer priority={KEYBOARD_PRIORITY.BOTTOM_SKILL} active={true} onKey={lowSpy} />
      <DummyLayer priority={KEYBOARD_PRIORITY.BAG_MODAL} active={false} onKey={highSpy} />
    </>,
  );

  fireEvent.keyDown(window, { key: "1" });
  expect(lowSpy).toHaveBeenCalledTimes(1);
  expect(highSpy).not.toHaveBeenCalled();
});

test("useKeyboardLayer ignores shortcuts when an input element is focused", () => {
  const spy = jest.fn();
  const { getByTestId } = render(
    <>
      <input data-testid="search-input" />
      <DummyLayer priority={KEYBOARD_PRIORITY.AUGMENT_SELECT_MODAL} active={true} onKey={spy} />
    </>,
  );

  const input = getByTestId("search-input");
  fireEvent.keyDown(input, { key: "a" });
  expect(spy).not.toHaveBeenCalled();
});

test("useKeyboardFocus hides focus highlight on mobile/coarse-pointer and touchstart", () => {
  const originalMatchMedia = window.matchMedia;
  let coarse = false;
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: coarse && query.includes("pointer: coarse"),
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));

  const { getByTestId, unmount } = render(<FocusProbe />);
  expect(getByTestId("focus-probe").getAttribute("data-show")).toBe("true");

  act(() => {
    fireEvent.touchStart(window);
  });
  expect(getByTestId("focus-probe").getAttribute("data-show")).toBe("false");

  act(() => {
    fireEvent.keyDown(window, { key: "ArrowDown" });
  });
  expect(getByTestId("focus-probe").getAttribute("data-show")).toBe("true");

  unmount();
  coarse = true;
  const mobileRender = render(<FocusProbe />);
  expect(mobileRender.getByTestId("focus-probe").getAttribute("data-show")).toBe("false");

  window.matchMedia = originalMatchMedia;
});
