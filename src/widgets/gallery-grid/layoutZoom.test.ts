import assert from "node:assert/strict";
import test from "node:test";
import { layoutGallery } from "./layout.ts";

test("one mosaic photo follows zoom when its full-width height already fits the viewport", () => {
  const aspect = 1.5;
  const width = 1600;
  const viewport = 1080;
  const steps = [8, 6, 4, 2, 1];
  const heights = steps.map(
    (rows) => layoutGallery([aspect], width, viewport, rows, 0, "mosaic").rows[0].height,
  );
  for (let index = 1; index < heights.length; index += 1) {
    assert.ok(heights[index] > heights[index - 1], `${steps[index]} should be taller than ${steps[index - 1]}`);
  }
  const natural = width / aspect;
  for (const height of heights) {
    assert.ok(height <= viewport);
    assert.ok(height <= natural + 1);
  }
});

test("one photo keeps the four-photo row height when full width would exceed the viewport", () => {
  const aspect = 0.67;
  const width = 1600;
  const viewport = 800;
  assert.ok(width / aspect > viewport);
  const four = layoutGallery([aspect, aspect, aspect, aspect], width, viewport, 4, 0, "mosaic").rows[0];
  const one = layoutGallery([aspect], width, viewport, 4, 0, "mosaic").rows[0];
  assert.equal(one.height, four.height);
  assert.equal(layoutGallery([aspect], width, viewport, 8, 0, "mosaic").rows[0].height, one.height);
  assert.equal(one.tiles.length, 1);
  assert.equal(one.tiles[0].x, 0);
  assert.equal(one.top, 0);
  assert.ok(one.tiles[0].width < width);
  assert.ok(one.tiles[0].width <= Math.round(one.height * aspect) + 1);
});

test("three photos keep the four-photo row height instead of shrinking", () => {
  const aspect = 0.5;
  const width = 1600;
  const viewport = 800;
  const rowOf = (count: number, rows = 4) =>
    layoutGallery(Array.from({ length: count }, () => aspect), width, viewport, rows, 0, "mosaic").rows[0];
  const six = rowOf(6).height;
  const five = rowOf(5).height;
  const four = rowOf(4);
  const three = rowOf(3);
  const two = rowOf(2);
  const one = rowOf(1);
  assert.ok(five > six);
  assert.ok(four.height > five);
  assert.equal(three.height, four.height);
  assert.equal(two.height, four.height);
  assert.equal(one.height, four.height);
  assert.equal(two.tiles.length, 2);
  assert.equal(rowOf(2, 8).height, two.height);
  const twoSpan = two.tiles[1].x + two.tiles[1].width;
  assert.ok(twoSpan < width);
  assert.ok(twoSpan > width * 0.4);
  assert.equal(three.tiles.length, 3);
  assert.equal(three.tiles[0].x, 0);
  assert.equal(three.top, 0);
  assert.equal(rowOf(3, 8).height, three.height);
  const span = three.tiles[2].x + three.tiles[2].width;
  assert.ok(span < width);
  assert.ok(span > width * 0.7);
  for (const tile of three.tiles) {
    assert.ok(tile.x + tile.width <= width);
  }
});

test("a multi-photo mosaic row stays full width", () => {
  const laid = layoutGallery([1.5, 1.2, 0.8, 1.6], 1600, 1080, 4, 0, "mosaic");
  assert.equal(laid.rows.length, 1);
  assert.equal(laid.rows[0].height, 314);
  const width = laid.rows[0].tiles.reduce((sum, tile) => sum + tile.width, 0);
  assert.equal(width, 1600);
});
