import { useLayoutEffect } from "@tanstack/redact";
import {
  snapScroll,
  type ScreenGeometry,
  type SnapScrollBox,
} from "#src/client/geometry.ts";
import type { GlideCursorEffect, GridEffect } from "#src/client/grid-state.ts";
import type { LinkBrowser } from "#src/client/links.ts";
import { toggleTheme } from "#src/client/theme.ts";
import type { Visitor } from "#src/client/visitor.ts";

interface ThemeRoot {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
}

interface ApplyGridEffectsOptions {
  route: string;
  scroll: SnapScrollBox;
  cellH: number;
  linkBrowser: LinkBrowser;
  toggleTheme: () => void;
  visitor: Visitor;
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
        options.scroll.scrollTop = effect.topScreenRow * options.cellH;
        break;
      case "assign":
        options.linkBrowser.assign(effect.route);
        break;
      case "open-new-tab":
        options.linkBrowser.openNewTab(effect.url);
        break;
      case "toggle-theme":
        options.toggleTheme();
        break;
      case "persist-cursor":
        options.visitor.rememberCursor({ mdCursor: effect.mdCursor });
        break;
      case "persist-top":
        options.visitor.rememberTop({
          route: options.route,
          top: effect.top,
        });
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
    openNewTab: (url: string) => {
      window.open(url, "_blank", "noopener");
    },
  };
}

interface UseGridEffectApplyOptions {
  applyRef: { current: (effects: GridEffect[]) => void };
  route: string;
  geometry: ScreenGeometry;
  scrollRef: { current: HTMLDivElement | null };
  glideCursor: (effect: GlideCursorEffect) => void;
  visitor: Visitor;
  linkBrowser?: LinkBrowser;
  themeRoot?: ThemeRoot;
  reducedMotion?: () => boolean;
}

export function useGridEffectApply({
  applyRef,
  route,
  geometry,
  scrollRef,
  glideCursor,
  visitor,
  linkBrowser = defaultLinkBrowser(),
  themeRoot = document.documentElement,
  reducedMotion = prefersReducedMotion,
}: UseGridEffectApplyOptions): void {
  useLayoutEffect(() => {
    applyRef.current = (effects) => {
      const scroll = scrollRef.current;
      if (scroll === null) return;

      applyGridEffects(effects, {
        route,
        scroll,
        cellH: geometry.cellH,
        linkBrowser,
        toggleTheme: () => {
          toggleTheme({ root: themeRoot, themeMemory: visitor });
        },
        visitor,
        reducedMotion: reducedMotion(),
        glideCursor,
      });
    };
  });
}
