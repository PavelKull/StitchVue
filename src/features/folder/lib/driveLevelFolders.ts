import type { FolderShortcut } from "../../../entities/folder/types";
import { pathKey } from "../../selection/lib/selection.ts";

export type DriveLevelShortcut = FolderShortcut & {
    unavailable?: boolean;
};

/** Ярлыки избранных папок перед дисками. Один путь — одна плитка. Каталог не создаётся. */
export function driveLevelFolders(input: {
    drives: readonly FolderShortcut[];
    favorites: readonly FolderShortcut[];
    unavailableKeys?: ReadonlySet<string>;
}): DriveLevelShortcut[] {
    const driveKeys = new Set(input.drives.map((folder) => pathKey(folder.path)));
    const seen = new Set<string>();
    const shortcuts: DriveLevelShortcut[] = [];
    for (const folder of input.favorites) {
        const key = pathKey(folder.path);
        if (!key || seen.has(key) || driveKeys.has(key)) {
            continue;
        }
        seen.add(key);
        shortcuts.push({
            ...folder,
            unavailable: input.unavailableKeys?.has(key) === true,
        });
    }
    return [...shortcuts, ...input.drives];
}
