import test from 'node:test';
import assert from 'node:assert/strict';
import {
    computeScrollJumpState,
    emptyScrollJumpState,
    scrollJumpStatesEqual,
    scrollTopAfterLayoutGrowth,
} from './galleryScrollJump.ts';

test('empty scroll jump state', () => {
    assert.deepEqual(emptyScrollJumpState(), {
        canScroll: false,
        pointUp: false,
    });
});

test('canScroll only when the hidden tail is more than a sliver', () => {
    assert.deepEqual(
        computeScrollJumpState({
            scrollHeight: 1000,
            clientHeight: 500,
            scrollTop: 0,
        }),
        { canScroll: true, pointUp: false },
    );
    assert.deepEqual(
        computeScrollJumpState({
            scrollHeight: 500,
            clientHeight: 500,
            scrollTop: 0,
        }),
        { canScroll: false, pointUp: false },
    );
    assert.deepEqual(
        computeScrollJumpState({
            scrollHeight: 650,
            clientHeight: 500,
            scrollTop: 0,
        }),
        { canScroll: false, pointUp: false },
    );
    assert.deepEqual(
        computeScrollJumpState({
            scrollHeight: 701,
            clientHeight: 500,
            scrollTop: 0,
        }),
        { canScroll: true, pointUp: false },
    );
});

test('pointUp after leaving the top, including a short folder bottom', () => {
    assert.deepEqual(
        computeScrollJumpState({
            scrollHeight: 800,
            clientHeight: 500,
            scrollTop: 300,
        }),
        { canScroll: true, pointUp: true },
    );
    assert.deepEqual(
        computeScrollJumpState({
            scrollHeight: 800,
            clientHeight: 500,
            scrollTop: 0,
        }),
        { canScroll: true, pointUp: false },
    );
    assert.deepEqual(
        computeScrollJumpState({
            scrollHeight: 2000,
            clientHeight: 500,
            scrollTop: 24,
        }),
        { canScroll: true, pointUp: false },
    );
});

test('scrollJumpStatesEqual', () => {
    assert.equal(
        scrollJumpStatesEqual(
            { canScroll: true, pointUp: false },
            { canScroll: true, pointUp: false },
        ),
        true,
    );
    assert.equal(
        scrollJumpStatesEqual(
            { canScroll: true, pointUp: true },
            { canScroll: true, pointUp: false },
        ),
        false,
    );
});

test('layout growth stays at the end while a downward jump is held', () => {
    assert.equal(
        scrollTopAfterLayoutGrowth({
            pinToEnd: true,
            scrollHeight: 2400,
            clientHeight: 800,
            anchorScrollTop: 900,
        }),
        1600,
    );
    assert.equal(
        scrollTopAfterLayoutGrowth({
            pinToEnd: false,
            scrollHeight: 2400,
            clientHeight: 800,
            anchorScrollTop: 900,
        }),
        900,
    );
});
