import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GlideCursorEffect, GridEffect } from "#src/client/grid-state.ts";
import { applyGridEffects } from "#src/client/use-grid-effect-apply.ts";
import {
  fakeScrollBox,
  fakeStorage,
  fakeVisitor,
  type FakeScrollBox,
} from "#src/server/test-helpers.ts";

interface EffectsScene {
  scroll: FakeScrollBox;
  assigned: string[];
  opened: string[];
  themeToggles: string[];
  storage: ReturnType<typeof fakeStorage>;
  glides: GlideCursorEffect[];
  apply: (effects: GridEffect[]) => void;
}

function effectsScene(options: { reducedMotion: boolean }): EffectsScene {
  const scroll = fakeScrollBox(40);
  const assigned: string[] = [];
  const opened: string[] = [];
  const themeToggles: string[] = [];
  const storage = fakeStorage();
  const glides: GlideCursorEffect[] = [];

  return {
    scroll,
    assigned,
    opened,
    themeToggles,
    storage,
    glides,
    apply: (effects) => {
      applyGridEffects(effects, {
        route: "/long",
        scroll,
        cellH: 20,
        linkBrowser: {
          assign: (route) => {
            assigned.push(route);
          },
          openNewTab: (url) => {
            opened.push(url);
          },
        },
        toggleTheme: () => {
          themeToggles.push("toggle-theme");
        },
        visitor: fakeVisitor({ storage }),
        reducedMotion: options.reducedMotion,
        glideCursor: (effect) => {
          glides.push(effect);
        },
      });
    },
  };
}

describe("#applyGridEffects", () => {
  it("does nothing for an empty list", () => {
    const scene = effectsScene({ reducedMotion: false });

    scene.apply([]);

    assert.deepEqual(
      {
        scrollTop: scene.scroll.scrollTop,
        smoothScrolls: scene.scroll.smoothScrolls,
        assigned: scene.assigned,
        opened: scene.opened,
        themeToggles: scene.themeToggles,
        writes: scene.storage.writes,
        glides: scene.glides,
      },
      {
        scrollTop: 40,
        smoothScrolls: [],
        assigned: [],
        opened: [],
        themeToggles: [],
        writes: [],
        glides: [],
      },
    );
  });

  it("jumps the scroll box to the offset when motion is reduced", () => {
    const scene = effectsScene({ reducedMotion: true });

    scene.apply([{ type: "snap-scroll", scrollTop: 240 }]);

    assert.deepEqual(
      {
        scrollTop: scene.scroll.scrollTop,
        smoothScrolls: scene.scroll.smoothScrolls,
      },
      { scrollTop: 240, smoothScrolls: [] },
    );
  });

  it("scrolls the scroll box smoothly to the offset otherwise", () => {
    const scene = effectsScene({ reducedMotion: false });

    scene.apply([{ type: "snap-scroll", scrollTop: 240 }]);

    assert.deepEqual(
      {
        scrollTop: scene.scroll.scrollTop,
        smoothScrolls: scene.scroll.smoothScrolls,
      },
      { scrollTop: 240, smoothScrolls: [{ top: 240, behavior: "smooth" }] },
    );
  });

  it("jumps the scroll box to the ScreenRow's offset times the cell height", () => {
    const scene = effectsScene({ reducedMotion: false });

    scene.apply([{ type: "scroll-to-row", topScreenRow: 3 }]);

    assert.deepEqual(
      {
        scrollTop: scene.scroll.scrollTop,
        smoothScrolls: scene.scroll.smoothScrolls,
      },
      { scrollTop: 60, smoothScrolls: [] },
    );
  });

  it("assigns the link browser to the route", () => {
    const scene = effectsScene({ reducedMotion: false });

    scene.apply([{ type: "assign", route: "/blog" }]);

    assert.deepEqual(scene.assigned, ["/blog"]);
  });

  it("opens a url in a new tab", () => {
    const scene = effectsScene({ reducedMotion: false });

    scene.apply([{ type: "open-new-tab", url: "https://example.com" }]);

    assert.deepEqual(scene.opened, ["https://example.com"]);
  });

  it("toggles the theme", () => {
    const scene = effectsScene({ reducedMotion: false });

    scene.apply([{ type: "toggle-theme" }]);

    assert.deepEqual(scene.themeToggles, ["toggle-theme"]);
  });

  it("persists the MdCursor to storage", () => {
    const scene = effectsScene({ reducedMotion: false });

    scene.apply([
      {
        type: "persist-cursor",
        mdCursor: { mdRow: 1, mdCol: 2, desiredColumn: 2 },
      },
    ]);

    assert.deepEqual(scene.storage.writes, [
      ["cursor", '{"mdRow":1,"mdCol":2,"desiredColumn":2}'],
    ]);
  });

  it("persists the Viewport's top ScreenRow for its route", () => {
    const scene = effectsScene({ reducedMotion: false });

    scene.apply([{ type: "persist-top", top: { mdRow: 4, mdCol: 2 } }]);

    assert.deepEqual(scene.storage.writes, [
      ["top", '{"route":"/long","mdRow":4,"mdCol":2}'],
    ]);
  });

  it("hands a glide-cursor effect to the glide callback", () => {
    const scene = effectsScene({ reducedMotion: false });

    scene.apply([
      {
        type: "glide-cursor",
        from: { screenRow: 1, screenCol: 2 },
        to: { screenRow: 3, screenCol: 4 },
      },
    ]);

    assert.deepEqual(scene.glides, [
      {
        type: "glide-cursor",
        from: { screenRow: 1, screenCol: 2 },
        to: { screenRow: 3, screenCol: 4 },
      },
    ]);
  });
});
