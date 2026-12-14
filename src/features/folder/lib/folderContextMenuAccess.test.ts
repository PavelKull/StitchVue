import assert from "node:assert/strict";
import test from "node:test";
import {
  canLoadFolderMenuOptions,
  folderShortcutFromPath,
  homeFolderFavoriteAction,
} from "./folderContextMenuAccess.ts";

test("drive roots skip rename/delete IPC", () => {
  assert.equal(canLoadFolderMenuOptions({ kind: "drive" }, "C:"), false);
  assert.equal(canLoadFolderMenuOptions({ kind: "folder" }, "C:\\Photos"), true);
  assert.equal(canLoadFolderMenuOptions({ kind: "place" }, ""), false);
});

test("home screen folders can be added or removed from favorites", () => {
  assert.equal(homeFolderFavoriteAction({ path: "C:\\Photos", serviceRole: null, kind: "folder" }, "", false), "add");
  assert.equal(homeFolderFavoriteAction({ path: "C:\\Photos", serviceRole: null, kind: "folder" }, "", true), "remove");
  assert.equal(homeFolderFavoriteAction({ path: "C:\\Photos\\Album", serviceRole: null, kind: "folder" }, "C:\\Photos", false), "add");
  assert.equal(homeFolderFavoriteAction({ path: "C:\\", serviceRole: null, kind: "drive" }, "", false), null);
  assert.equal(homeFolderFavoriteAction({ path: "C:\\Users\\Desktop", serviceRole: null, kind: "place" }, "", false), null);
  assert.equal(homeFolderFavoriteAction({ path: "C:\\Fav", serviceRole: "favorites", kind: "folder" }, "", false), null);
});

test("folderShortcutFromPath marks drive roots", () => {
  assert.deepEqual(folderShortcutFromPath("C:\\"), {
    name: "C:",
    path: "C:\\",
    kind: "drive",
  });
  assert.deepEqual(folderShortcutFromPath("C:\\Photos\\Album"), {
    name: "Album",
    path: "C:\\Photos\\Album",
    kind: "folder",
  });
});
