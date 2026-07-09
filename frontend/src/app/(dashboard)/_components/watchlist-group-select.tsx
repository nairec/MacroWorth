"use client";

import {
  FloatingFocusManager,
  FloatingPortal,
  autoUpdate,
  flip,
  offset,
  shift,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useListNavigation,
  useRole,
  useTypeahead,
} from "@floating-ui/react";
import { useMemo, useRef, useState } from "react";

import type { WatchlistGroup } from "@/lib/watchlist";

type WatchlistGroupSelectProps = {
  groups: WatchlistGroup[];
  value: string | null;
  disabled?: boolean;
  onChange: (groupId: string) => void;
  ariaLabel: string;
};

export default function WatchlistGroupSelect({
  groups,
  value,
  disabled = false,
  onChange,
  ariaLabel,
}: WatchlistGroupSelectProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const listRef = useRef<Array<HTMLElement | null>>([]);
  const labelsRef = useRef<Array<string | null>>([]);

  const selectedGroup = useMemo(
    () => groups.find((group) => group.id === value) ?? groups[0],
    [groups, value],
  );

  const selectedIndex = useMemo(
    () => groups.findIndex((group) => group.id === value),
    [groups, value],
  );

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "bottom-end",
    whileElementsMounted: autoUpdate,
    middleware: [offset(6), flip({ padding: 8 }), shift({ padding: 8 })],
  });

  const click = useClick(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: "listbox" });
  const listNavigation = useListNavigation(context, {
    listRef,
    activeIndex,
    selectedIndex: selectedIndex >= 0 ? selectedIndex : 0,
    onNavigate: setActiveIndex,
    loop: true,
  });
  const typeahead = useTypeahead(context, {
    listRef: labelsRef,
    activeIndex,
    selectedIndex: selectedIndex >= 0 ? selectedIndex : 0,
    onMatch: setActiveIndex,
  });

  const { getReferenceProps, getFloatingProps, getItemProps } = useInteractions([
    click,
    dismiss,
    role,
    listNavigation,
    typeahead,
  ]);

  return (
    <>
      <button
        type="button"
        ref={refs.setReference}
        disabled={disabled}
        aria-label={ariaLabel}
        className="inline-flex max-w-[7.5rem] shrink-0 items-center gap-1 rounded-lg bg-white/[0.04] px-2 py-1 text-[10px] font-medium text-white/65 transition hover:bg-white/[0.08] hover:text-white/85 disabled:cursor-not-allowed disabled:opacity-40"
        {...getReferenceProps()}
      >
        <span className="truncate">{selectedGroup?.name ?? "Group"}</span>
        <svg
          viewBox="0 0 12 12"
          aria-hidden
          className={`h-2.5 w-2.5 shrink-0 text-white/35 transition ${open ? "rotate-180" : ""}`}
        >
          <path
            d="M2.5 4.5 6 8 9.5 4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open ? (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false}>
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              className="z-50 min-w-[9rem] overflow-hidden rounded-xl border border-white/10 bg-aura-800/95 py-1 shadow-[0_16px_48px_-16px_rgba(0,0,0,0.65)] backdrop-blur-xl"
              {...getFloatingProps()}
            >
              <ul className="max-h-48 overflow-y-auto">
                {groups.map((group, index) => {
                  const isSelected = group.id === value;
                  const isActive = activeIndex === index;

                  return (
                    <li
                      key={group.id}
                      ref={(node) => {
                        listRef.current[index] = node;
                        labelsRef.current[index] = group.name;
                      }}
                      role="option"
                      aria-selected={isSelected}
                      className={`cursor-pointer px-3 py-1.5 text-xs transition ${
                        isSelected
                          ? "bg-white/10 text-white"
                          : isActive
                            ? "bg-white/[0.06] text-white/90"
                            : "text-white/60 hover:bg-white/[0.05] hover:text-white/85"
                      }`}
                      {...getItemProps({
                        onClick() {
                          onChange(group.id);
                          setOpen(false);
                        },
                      })}
                    >
                      {group.name}
                    </li>
                  );
                })}
              </ul>
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      ) : null}
    </>
  );
}
