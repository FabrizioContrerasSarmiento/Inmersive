"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";

export default function StoryCursor() {
  const ring = useRef(null);
  const dot = useRef(null);
  const label = useRef(null);
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
      () => {
        const x = gsap.quickTo(ring.current, "x", {
          duration: 0.16,
          ease: "power2.out",
        });
        const y = gsap.quickTo(ring.current, "y", {
          duration: 0.16,
          ease: "power2.out",
        });
        let magnet = null;
        const changed = new Set();
        function clearMagnet() {
          if (magnet)
            gsap.to(magnet, { x: 0, y: 0, duration: 0.2, overwrite: true });
          magnet = null;
        }
        function move(event) {
          if (event.pointerType === "touch") return;
          document.documentElement.classList.add("story-cursor-active");
          ring.current.style.opacity = "1";
          dot.current.style.opacity = "1";
          x(event.clientX);
          y(event.clientY);
          gsap.set(dot.current, { x: event.clientX, y: event.clientY });
          label.current.textContent =
            event.target.closest?.("[data-cursor]")?.dataset.cursor || "";
          const target = event.target.closest?.("[data-magnetic]");
          if (target !== magnet) clearMagnet();
          if (target && !target.disabled) {
            magnet = target;
            changed.add(target);
            const rect = target.getBoundingClientRect();
            gsap.to(target, {
              x: gsap.utils.clamp(
                -5,
                5,
                (event.clientX - rect.left - rect.width / 2) * 0.1,
              ),
              y: gsap.utils.clamp(
                -4,
                4,
                (event.clientY - rect.top - rect.height / 2) * 0.1,
              ),
              duration: 0.2,
              overwrite: true,
            });
          }
        }
        function clearLabel() {
          if (label.current) {
            label.current.textContent = "";
          }
        }

        function hide() {
          if (ring.current) {
            ring.current.style.opacity = "0";
          }

          if (dot.current) {
            dot.current.style.opacity = "0";
          }

          clearLabel();
          clearMagnet();
          document.documentElement.classList.remove("story-cursor-active");
        }
        document.addEventListener("pointermove", move);
        document.addEventListener("pointerup", clearLabel);
        document.addEventListener("pointerleave", hide);
        document.addEventListener("keydown", hide);
        return () => {
          document.removeEventListener("pointermove", move);
          document.removeEventListener("pointerup", clearLabel);
          document.removeEventListener("pointerleave", hide);
          document.removeEventListener("keydown", hide);
          hide();
          x.tween.kill();
          y.tween.kill();
          changed.forEach((element) => {
            gsap.killTweensOf(element);
            gsap.set(element, { clearProps: "transform" });
          });
        };
      },
    );
    return () => media.revert();
  }, []);
  return (
    <div className="story-cursor" aria-hidden="true">
      <div ref={ring} className="cursor-ring">
        <span ref={label} />
      </div>
      <i ref={dot} className="cursor-dot" />
    </div>
  );
}
