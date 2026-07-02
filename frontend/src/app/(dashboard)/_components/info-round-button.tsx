"use client";

import {
  FloatingArrow,
  FloatingPortal,
  arrow,
  autoUpdate,
  flip,
  offset,
  shift,
  useDismiss,
  useFloating,
  useFocus,
  useHover,
  useInteractions,
  useRole,
} from "@floating-ui/react";
import { useRef, useState, type ReactNode } from "react";

interface InfoRoundButtonProps {
  className?: string;
  tooltip: ReactNode;
}

/** Inline paths from `src/public/svgs/info-round-button.svg` */
export default function InfoRoundButton({
  className,
  tooltip,
}: InfoRoundButtonProps) {
  const [open, setOpen] = useState(false);
  const arrowRef = useRef<SVGSVGElement>(null);

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "top",
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(8),
      flip({ fallbackAxisSideDirection: "start" }),
      shift({ padding: 8 }),
      arrow({ element: arrowRef }),
    ],
  });

  const hover = useHover(context, { move: false, delay: { open: 100, close: 0 } });
  const focus = useFocus(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: "tooltip" });

  const { getReferenceProps, getFloatingProps } = useInteractions([
    hover,
    focus,
    dismiss,
    role,
  ]);

  return (
    <>
      <button
        type="button"
        ref={refs.setReference}
        className="inline-flex shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 leading-none"
        aria-label="Metric information"
        {...getReferenceProps()}
      >
        <svg
          viewBox="0 0 488.484 488.484"
          xmlns="http://www.w3.org/2000/svg"
          fill="currentColor"
          aria-hidden
          className={className}
        >
          <path d="M244.236,0.002C109.562,0.002,0,109.565,0,244.238c0,134.679,109.563,244.244,244.236,244.244 c134.684,0,244.249-109.564,244.249-244.244C488.484,109.566,378.92,0.002,244.236,0.002z M244.236,413.619 c-93.4,0-169.38-75.979-169.38-169.379c0-93.396,75.979-169.375,169.38-169.375s169.391,75.979,169.391,169.375 C413.627,337.641,337.637,413.619,244.236,413.619z" />
          <path d="M244.236,206.816c-14.757,0-26.619,11.962-26.619,26.73v118.709c0,14.769,11.862,26.735,26.619,26.735 c14.769,0,26.62-11.967,26.62-26.735V233.546C270.855,218.778,259.005,206.816,244.236,206.816z" />
          <path d="M244.236,107.893c-19.949,0-36.102,16.158-36.102,36.091c0,19.934,16.152,36.092,36.102,36.092 c19.929,0,36.081-16.158,36.081-36.092C280.316,124.051,264.165,107.893,244.236,107.893z" />
        </svg>
      </button>

      {open && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            className="z-50 max-w-[220px] rounded-md border border-white/10 bg-[#0a0e17]/95 px-2.5 py-1.5 text-xs leading-snug text-white/75 shadow-lg backdrop-blur-sm"
            {...getFloatingProps()}
          >
            {tooltip}
            <FloatingArrow
              ref={arrowRef}
              context={context}
              className="fill-[#0a0e17] [&>path:first-of-type]:stroke-white/10"
              width={10}
              height={5}
            />
          </div>
        </FloatingPortal>
      )}
    </>
  );
}
