import { useEffect, useState } from "@tanstack/redact";
import {
  NOTICE_DURATION_MS,
  shouldShowNotice,
  storeNoticeSeen,
  type NoticeShowOptions,
} from "#src/client/notice.ts";

interface NoticeEvents {
  addEventListener: (
    type: "keydown" | "click",
    listener: () => void,
    capture: boolean,
  ) => void;
  removeEventListener: (
    type: "keydown" | "click",
    listener: () => void,
    capture: boolean,
  ) => void;
  setTimeout: (callback: () => void, delayMs: number) => number;
  clearTimeout: (id: number) => void;
}

export function noticeDismissListeners(
  target: NoticeEvents,
  onDismiss: () => void,
): () => void {
  target.addEventListener("keydown", onDismiss, true);
  target.addEventListener("click", onDismiss, true);
  const timer = target.setTimeout(onDismiss, NOTICE_DURATION_MS);

  return () => {
    target.removeEventListener("keydown", onDismiss, true);
    target.removeEventListener("click", onDismiss, true);
    target.clearTimeout(timer);
  };
}

export function useNotice({
  storage,
  matchMedia,
  route,
}: NoticeShowOptions): boolean {
  const [shown, setShown] = useState(() =>
    shouldShowNotice({ storage, matchMedia, route }),
  );

  useEffect(() => {
    if (!shown) return;

    return noticeDismissListeners(window, () => {
      setShown(false);
      storeNoticeSeen({ storage });
    });
  }, [shown, storage]);

  return shown;
}
