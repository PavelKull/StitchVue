import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { folderDisplayName } from "../../entities/folder/folderDisplayName";
import { serviceFolderHint } from "../../entities/folder/serviceFolder";
import type { FolderShortcut } from "../../entities/folder/types";
import { useTranslation } from "react-i18next";
import { StitchVueIcon } from "../../shared/icons/StitchVueIcon";
import { Tooltip } from "../../shared/ui/Tooltip";
import styles from "./FolderViewTile.module.scss";

type FolderViewTileProps = {
  folder: FolderShortcut;
  tipClassName?: string;
  entering?: boolean;
  exiting?: boolean;
  pendingCreate?: boolean;
  unavailable?: boolean;
  favorite?: boolean;
  onToggleFavorite?: () => void;
  onOpen: (path: string) => void;
  onContextMenu?: (event: MouseEvent, folder: FolderShortcut) => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  children: ReactNode;
};

function labelTruncated(label: HTMLElement): boolean {
  return label.scrollHeight > label.clientHeight + 1 || label.scrollWidth > label.clientWidth + 1;
}

export function FolderViewTile({
  folder,
  tipClassName,
  entering = false,
  exiting = false,
  pendingCreate = false,
  unavailable = false,
  favorite = false,
  onToggleFavorite,
  onOpen,
  onContextMenu,
  onPointerEnter,
  onPointerLeave,
  children,
}: FolderViewTileProps) {
  const { i18n, t } = useTranslation();
  const labelRef = useRef<HTMLSpanElement>(null);
  const [truncated, setTruncated] = useState(false);
  const [hideStarUntilLeave, setHideStarUntilLeave] = useState(false);
  const hint = unavailable
    ? t("gallery.folderShortcutUnavailable")
    : serviceFolderHint(folder.serviceRole);
  const displayName = folderDisplayName(folder);
  const tipEnabled = unavailable || Boolean(hint) || truncated;
  const serviceTile = folder.serviceRole === "favorites" || folder.serviceRole === "trash";

  useLayoutEffect(() => {
    const label = labelRef.current;
    if (!label) {
      return;
    }
    const check = () => {
      setTruncated(labelTruncated(label));
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(label);
    const frame = window.requestAnimationFrame(check);
    return () => {
      window.cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [displayName, i18n.language]);

  const openFolder = () => {
    if (pendingCreate || unavailable) {
      return;
    }
    onOpen(folder.path);
  };

  return (
    <Tooltip text={hint ?? displayName} enabled={tipEnabled} className={tipClassName}>
      <div
        className={serviceTile ? `${styles.tile} ${styles.tileService}` : styles.tile}
        data-service={folder.serviceRole ?? undefined}
        data-folder-path={folder.path}
        data-enter={entering ? "true" : undefined}
        data-exit={exiting ? "true" : undefined}
        data-pending-create={pendingCreate ? "true" : undefined}
        data-unavailable={unavailable ? "true" : undefined}
        data-favorite={favorite ? "true" : undefined}
        role="button"
        tabIndex={pendingCreate || unavailable ? -1 : 0}
        aria-disabled={unavailable || undefined}
        onClick={openFolder}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openFolder();
          }
        }}
        onContextMenu={(event) => onContextMenu?.(event, folder)}
        onPointerEnter={onPointerEnter}
        onPointerLeave={() => {
          setHideStarUntilLeave(false);
          onPointerLeave?.();
        }}
      >
        {onToggleFavorite && !hideStarUntilLeave ? (
          <button
            type="button"
            className={favorite ? styles.starOn : styles.star}
            aria-label={favorite ? t("sidebar.favoriteRemoveAria") : t("sidebar.favoriteAddAria")}
            aria-pressed={favorite}
            onClick={(event) => {
              event.stopPropagation();
              if (favorite) {
                setHideStarUntilLeave(true);
              }
              onToggleFavorite();
            }}
          >
            <StitchVueIcon name="favorite" className={favorite ? styles.starGlyphOn : styles.starGlyph} />
          </button>
        ) : null}
        {children}
        <span ref={labelRef} className={styles.tileLabel}>
          {displayName}
        </span>
      </div>
    </Tooltip>
  );
}
