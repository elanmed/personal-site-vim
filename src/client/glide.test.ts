import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fakeVisitor } from "#src/server/test-helpers.ts";
import {
  glideDuration,
  glideOffset,
  glideTransform,
  shouldGlide,
} from "#src/client/glide.ts";

describe("#glideDuration", () => {
  it("takes 4 ms a cell on a one-axis move", () => {
    assert.equal(
      glideDuration(
        { screenRow: 4, screenCol: 2 },
        { screenRow: 9, screenCol: 2 },
      ),
      20,
    );
    assert.equal(
      glideDuration(
        { screenRow: 4, screenCol: 2 },
        { screenRow: 4, screenCol: 6 },
      ),
      16,
    );
  });

  it("measures the larger of the ScreenRow delta and the screen-column delta", () => {
    assert.equal(
      glideDuration(
        { screenRow: 0, screenCol: 0 },
        { screenRow: 3, screenCol: 9 },
      ),
      36,
    );
  });

  it("caps at 120 ms", () => {
    assert.equal(
      glideDuration(
        { screenRow: 0, screenCol: 0 },
        { screenRow: 30, screenCol: 0 },
      ),
      120,
    );
    assert.equal(
      glideDuration(
        { screenRow: 40, screenCol: 0 },
        { screenRow: 0, screenCol: 0 },
      ),
      120,
    );
  });
});

describe("#glideOffset", () => {
  const geometry = {
    cellW: 10,
    cellH: 20,
    cols: 23,
    rows: 3,
    gutterCols: 4,
  };

  it("puts a ScreenCursor at its cell's content-pixel corner", () => {
    assert.deepEqual(
      glideOffset({ screenRow: 2, screenCol: 3 }, { geometry }),
      { x: 70, y: 40 },
    );
  });

  it("counts the Gutter and its padding cell in the x offset", () => {
    assert.deepEqual(
      glideOffset({ screenRow: 0, screenCol: 0 }, { geometry }),
      { x: 40, y: 0 },
    );
  });
});

describe("#glideTransform", () => {
  it("is a pixel translate", () => {
    assert.equal(glideTransform({ x: 70, y: 40 }), "translate(70px, 40px)");
  });
});

describe("#shouldGlide", () => {
  it("glides for a key-driven visitor when motion is allowed", () => {
    assert.equal(
      shouldGlide({ visitor: fakeVisitor(), reducedMotion: false }),
      true,
    );
  });

  it("is false under reduced motion", () => {
    assert.equal(
      shouldGlide({ visitor: fakeVisitor(), reducedMotion: true }),
      false,
    );
  });

  it("is false for a visitor who is not key-driven", () => {
    assert.equal(
      shouldGlide({
        visitor: fakeVisitor({ coarse: true }),
        reducedMotion: false,
      }),
      false,
    );
  });
});
