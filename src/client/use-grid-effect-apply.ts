import { useLayoutEffect } from "@tanstack/redact";
import { storeMdCursor } from "#src/client/cursor-storage.ts";
import {
  snapScroll,
  type ScreenGeometry,
  type SnapScrollBox,
} from "#src/client/geometry.ts";
import type { GlideCursorEffect, GridEffect } from "#src/client/grid-state.ts";
import { storeHelpSeen } from "#src/client/help.ts";
import type { LinkBrowser } from "#src/client/links.ts";
import { toggleTheme } from "#src/client/theme.ts";

interface EffectsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface ThemeRoot {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
}

interface ApplyGridEffectsOptions {
  scroll: SnapScrollBox;
  cellH: number;
  scrollToOffset: (offset: number) => void;
  linkBrowser: LinkBrowser;
  toggleTheme: () => void;
  storage: EffectsStorage;
  reducedMotion: boolean;
  glideCursor: (effect: GlideCursorEffect) => void;
}

export function applyGridEffects(
  effects: GridEffect[],
  options: ApplyGridEffectsOptions,
): void {
  for (const effect of effects) {
    switch (effect.type) {
      case "snap-scroll":
        snapScroll(options.scroll, {
          offset: effect.scrollTop,
          reducedMotion: options.reducedMotion,
        });
        break;
      case "scroll-to-row":
        options.scrollToOffset(effect.topScreenRow * options.cellH);
        break;
      case "assign":
        options.linkBrowser.assign(effect.route);
        break;
      case "open-external":
        options.linkBrowser.openExternal(effect.url);
        break;
      case "toggle-theme":
        options.toggleTheme();
        break;
      case "persist-cursor":
        storeMdCursor({
          storage: options.storage,
          mdCursor: effect.mdCursor,
        });
        break;
      case "mark-help-seen":
        storeHelpSeen({ storage: options.storage });
        break;
      case "glide-cursor":
        options.glideCursor(effect);
        break;
    }
  }
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function defaultLinkBrowser(): LinkBrowser {
  return {
    assign: (route: string) => {
      window.location.assign(route);
    },
    openExternal: (url: string) => {
      window.open(url, "_blank", "noopener");
    },
  };
}

interface UseGridEffectApplyOptions {
  applyRef: { current: (effects: GridEffect[]) => void };
  geometry: ScreenGeometry | null;
  scrollRef: { current: HTMLDivElement | null };
  scrollToOffset: (offset: number) => void;
  glideCursor: (effect: GlideCursorEffect) => void;
  linkBrowser?: LinkBrowser;
  storage?: EffectsStorage;
  themeRoot?: ThemeRoot;
  reducedMotion?: () => boolean;
}

export function useGridEffectApply({
  applyRef,
  geometry,
  scrollRef,
  scrollToOffset,
  glideCursor,
  linkBrowser = defaultLinkBrowser(),
  storage = window.localStorage,
  themeRoot = document.documentElement,
  reducedMotion = prefersReducedMotion,
}: UseGridEffectApplyOptions): void {
  useLayoutEffect(() => {
    applyRef.current = (effects) => {
      if (geometry === null) return;
      const scroll = scrollRef.current;
      if (scroll === null) return;

      applyGridEffects(effects, {
        scroll,
        cellH: geometry.cellH,
        scrollToOffset,
        linkBrowser,
        toggleTheme: () => {
          toggleTheme({ root: themeRoot, storage });
        },
        storage,
        reducedMotion: reducedMotion(),
        glideCursor,
      });
    };
  });
}
