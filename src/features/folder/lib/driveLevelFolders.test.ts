import assert from "node:assert/strict";
import test from "node:test";
import type { FolderShortcut } from "../../../entities/folder/types";
import { driveLevelFolders } from "./driveLevelFolders.ts";

function folder(path: string, name = path): FolderShortcut {
    return { name, path, kind: "folder" };
}

test("one favorite path with different slashes appears once", () => {
    const tiles = driveLevelFolders({
        drives: [{ ...folder("C:\\", "C"), kind: "drive" }],
        favorites: [
            folder("D:/Photos/Trip", "Trip"),
            folder("D:\\Photos\\Trip", "Trip again"),
        ],
    });
    const shortcuts = tiles.filter((tile) => tile.kind === "folder");
    assert.equal(shortcuts.length, 1);
    assert.equal(shortcuts[0]?.name, "Trip");
    assert.equal(tiles[0]?.path, "D:/Photos/Trip");
    assert.equal(tiles[1]?.path, "C:\\");
});

test("a missing favorite stays on the drive screen and is unavailable", () => {
    const tiles = driveLevelFolders({
        drives: [{ ...folder("C:\\", "C"), kind: "drive" }],
        favorites: [folder("E:\\Gone", "Gone")],
        unavailableKeys: new Set(["e:\\gone"]),
    });
    assert.equal(tiles[0]?.unavailable, true);
    assert.equal(tiles[0]?.path, "E:\\Gone");
    assert.equal(tiles.length, 2);
});
