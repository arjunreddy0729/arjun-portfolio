"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";

const GRAVITY = 1.2;
const ROPE_LENGTH = 180;
const DAMPING = 0.995;

/** An ID badge on a string. It swings, and it can be dragged. */
export function HangingProfile({ photo, name, caption }: { photo: string; name: string; caption: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const ropeRef = useRef<SVGLineElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const state = useRef({
    angle: 0.12,
    velocity: 0,
    isDragging: false,
    dragX: 0,
    dragY: 0,
    currentLength: ROPE_LENGTH
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let frame = 0;

    const updatePhysics = () => {
      const s = state.current;
      if (!s.isDragging) {
        s.currentLength += (ROPE_LENGTH - s.currentLength) * 0.1;
        s.velocity += (-GRAVITY / s.currentLength) * Math.sin(s.angle);
        s.velocity *= DAMPING;
        s.angle += s.velocity;
      } else {
        const dx = s.dragX;
        const dy = Math.max(s.dragY, 10);
        const targetAngle = Math.atan2(dx, dy);
        let targetLength = Math.sqrt(dx * dx + dy * dy);

        if (targetLength > ROPE_LENGTH) {
          targetLength = ROPE_LENGTH + (targetLength - ROPE_LENGTH) * 0.2;
        } else if (targetLength < ROPE_LENGTH * 0.3) {
          targetLength = ROPE_LENGTH * 0.3;
        }

        s.angle += (targetAngle - s.angle) * 0.4;
        s.currentLength += (targetLength - s.currentLength) * 0.4;
        s.velocity = 0;
      }

      if (boxRef.current && ropeRef.current) {
        const x = s.currentLength * Math.sin(s.angle);
        const y = s.currentLength * Math.cos(s.angle);
        ropeRef.current.setAttribute("x2", (150 + x).toString());
        ropeRef.current.setAttribute("y2", y.toString());
        boxRef.current.style.transform = `translate(${x}px, ${y}px) rotate(${-s.angle}rad)`;
      }

      frame = requestAnimationFrame(updatePhysics);
    };

    // Only swings while it is on screen.
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(updatePhysics);
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    state.current.isDragging = true;
    if (boxRef.current) {
      boxRef.current.style.cursor = "grabbing";
    }

    const updateMousePos = (ev: PointerEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      state.current.dragX = ev.clientX - rect.left - rect.width / 2;
      state.current.dragY = ev.clientY - rect.top;
    };

    const handlePointerUp = () => {
      state.current.isDragging = false;
      if (boxRef.current) {
        boxRef.current.style.cursor = "grab";
      }
      window.removeEventListener("pointermove", updateMousePos);
      window.removeEventListener("pointerup", handlePointerUp);
    };

    updateMousePos(e.nativeEvent as PointerEvent);

    window.addEventListener("pointermove", updateMousePos);
    window.addEventListener("pointerup", handlePointerUp);
  };

  return (
    <div ref={containerRef} className="relative w-[300px] h-[400px] flex justify-center">
      <svg aria-hidden className="absolute top-0 left-0 w-full h-full pointer-events-none overflow-visible">
        <line
          ref={ropeRef}
          x1="150"
          y1="0"
          x2="150"
          y2="180"
          stroke="currentColor"
          strokeWidth="3"
          className="text-foreground/25"
          strokeLinecap="round"
        />
        <circle cx="150" cy="0" r="5" fill="currentColor" className="text-foreground/50" />
        <circle cx="150" cy="0" r="2" fill="currentColor" className="text-background" />
      </svg>

      <div
        ref={boxRef}
        onPointerDown={handlePointerDown}
        className="absolute top-0 flex w-[172px] cursor-grab select-none flex-col items-center gap-3 rounded-2xl border border-border bg-card p-3 pb-4 shadow-2xl"
        style={{
          left: "50%",
          marginLeft: "-86px",
          transform: "translate(0px, 180px)",
          transformOrigin: "center top",
          touchAction: "none"
        }}
      >
        <span aria-hidden className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-foreground/30 bg-background" />
        <Image
          src={photo}
          alt={`${name}, smiling, with the New York skyline at night behind`}
          width={320}
          height={320}
          sizes="150px"
          draggable={false}
          className="pointer-events-none aspect-square w-full rounded-xl object-cover"
        />
        <div className="pointer-events-none flex flex-col items-center leading-tight">
          <span className="font-semibold text-foreground">{name}</span>
          <span className="text-sm text-muted-foreground">{caption}</span>
        </div>
      </div>
    </div>
  );
}
