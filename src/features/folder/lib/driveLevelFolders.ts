import type { FolderShortcut } from "../../../entities/folder/types";
import { pathKey } from "../../selection/lib/selection.ts";

export type DriveLevelShortcut = FolderShortcut & {
    unavailable?: boolean;
    favoriteShortcut?: boolean;
};

/** Системные папки, затем избранные, затем диски. Один путь — одна плитка. */
export function driveLevelFolders(input: {
    drives: readonly FolderShortcut[];
    favorites: readonly FolderShortcut[];
    unavailableKeys?: ReadonlySet<string>;
}): DriveLevelShortcut[] {
    const places = input.drives.filter((folder) => folder.kind !== "drive");
    const disks = input.drives.filter((folder) => folder.kind === "drive");
    const diskKeys = new Set(disks.map((folder) => pathKey(folder.path)));
    const seen = new Set<string>();
    const shortcuts: DriveLevelShortcut[] = [];
    for (const folder of input.favorites) {
        const key = pathKey(folder.path);
        if (!key || seen.has(key) || diskKeys.has(key)) {
            continue;
        }
        seen.add(key);
        shortcuts.push({
            ...folder,
            kind: "folder",
            favoriteShortcut: true,
            unavailable: input.unavailableKeys?.has(key) === true,
        });
    }
    const system = places.filter((folder) => !seen.has(pathKey(folder.path)));
    return [...system, ...shortcuts, ...disks];
}
