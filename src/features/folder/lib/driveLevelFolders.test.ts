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

test("favorites sit between system folders and drives", () => {
    const tiles = driveLevelFolders({
        drives: [
            { ...folder("C:\\Users\\Desktop", "Desktop"), kind: "place" },
            { ...folder("C:\\Users\\Documents", "Documents"), kind: "place" },
            { ...folder("D:\\", "D"), kind: "drive" },
        ],
        favorites: [
            folder("C:\\Users\\Documents", "Documents"),
            folder("E:\\Photos", "Photos"),
        ],
    });
    assert.deepEqual(
        tiles.map((tile) => tile.name),
        ["Desktop", "Documents", "Photos", "D"],
    );
    assert.equal(tiles[1]?.favoriteShortcut, true);
    assert.equal(tiles[2]?.favoriteShortcut, true);
    assert.equal(tiles[0]?.favoriteShortcut, undefined);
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
