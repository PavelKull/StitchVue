import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { StitchVueIcon } from "../../shared/icons/StitchVueIcon";
import styles from "./SettingsDialog.module.scss";

export type SettingsSelectOption = {
  value: string;
  label: string;
};

type SettingsSelectProps = {
  id: string;
  labelledBy: string;
  value: string;
  options: SettingsSelectOption[];
  disabled?: boolean;
  onChange: (value: string) => void;
};

type MenuBox = {
  left: number;
  top: number;
  width: number;
};

export function SettingsSelect({ id, labelledBy, value, options, disabled, onChange }: SettingsSelectProps) {
  const listId = useId();
  const valueId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [box, setBox] = useState<MenuBox | null>(null);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selected = options[selectedIndex];

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
    }
  }, [disabled, open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const dismiss = () => {
      setOpen(false);
      triggerRef.current?.focus();
    };
    window.addEventListener("settings-select-dismiss", dismiss);
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (rootRef.current?.contains(target) || listRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("settings-select-dismiss", dismiss);
      window.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) {
      return;
    }
    const update = () => {
      const trigger = triggerRef.current;
      const menu = listRef.current;
      if (!trigger || !menu) {
        return;
      }
      const rect = trigger.getBoundingClientRect();
      const gap = 6;
      const width = Math.max(rect.width, menu.scrollWidth);
      const height = menu.offsetHeight;
      const spaceBelow = window.innerHeight - rect.bottom - gap;
      const top =
        spaceBelow >= height || rect.top < height + gap
          ? Math.min(rect.bottom + gap, Math.max(8, window.innerHeight - height - 8))
          : Math.max(8, rect.top - gap - height);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      setBox((prev) => {
        if (prev && prev.left === left && prev.top === top && prev.width === width) {
          return prev;
        }
        return { left, top, width };
      });
    };
    update();
    listRef.current?.focus({ preventScroll: true });
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  function openMenu() {
    setActiveIndex(selectedIndex);
    setBox(null);
    setOpen(true);
  }

  function commit(index: number) {
    const option = options[index];
    if (option && option.value !== value) {
      onChange(option.value);
    }
    setOpen(false);
    triggerRef.current?.focus();
  }

  function onTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (disabled) {
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      openMenu();
    }
  }

  function onListKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(options.length - 1, index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(0, index - 1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      commit(activeIndex);
    } else if (event.key === "Tab") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
  }

  return (
    <div ref={rootRef} className={styles.select} data-open={open ? "true" : "false"}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        className={styles.selectTrigger}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={`${labelledBy} ${valueId}`}
        onClick={() => {
          if (disabled) {
            return;
          }
          if (open) {
            setOpen(false);
            return;
          }
          openMenu();
        }}
        onKeyDown={onTriggerKeyDown}
      >
        <span id={valueId} className={styles.selectValue}>
          {selected?.label ?? ""}
        </span>
        <StitchVueIcon name="chevron-down" className={styles.selectChevron} />
      </button>
      {open
        ? createPortal(
            <div
              ref={listRef}
              id={listId}
              className={styles.selectMenu}
              data-settings-select-menu=""
              role="listbox"
              tabIndex={-1}
              aria-labelledby={labelledBy}
              aria-activedescendant={`${listId}-option-${activeIndex}`}
              style={{
                left: box?.left ?? 0,
                top: box?.top ?? 0,
                width: box?.width,
                visibility: box ? "visible" : "hidden",
              }}
              onKeyDown={onListKeyDown}
            >
              {options.map((option, index) => (
                <div
                  key={option.value}
                  id={`${listId}-option-${index}`}
                  className={styles.selectOption}
                  role="option"
                  aria-selected={option.value === value}
                  data-active={index === activeIndex ? "true" : "false"}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => commit(index)}
                >
                  {option.label}
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
