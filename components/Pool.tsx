import type { CSSProperties } from "react";

/*
  The animated 3D pool from the design: tiled floor and walls, rippling water,
  a coral/white/sun lane rope, a sand deck, a beach umbrella and three kids
  bobbing in swim rings. Pure CSS 3D; it all stops under reduced motion.
*/

const KIDS = [
  { left: 44, top: 30, delay: "0s", src: "/kids/kid-teal.svg" },
  { left: 138, top: 44, delay: "-1.1s", src: "/kids/kid-orange.svg" },
  { left: 92, top: 100, delay: "-0.6s", src: "/kids/kid-violet.svg" },
];

const abs = (s: CSSProperties): CSSProperties => ({ position: "absolute", ...s });
const tile = (color: string): CSSProperties => ({
  backgroundColor: color,
  backgroundImage:
    "linear-gradient(rgba(255,255,255,.4) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.4) 1px,transparent 1px)",
  backgroundSize: "11px 11px",
});
const side: CSSProperties = { background: "linear-gradient(#FFE2B0 0 9px,#E9A95A 9px)" };
const sideY: CSSProperties = { background: "linear-gradient(90deg,#FFE2B0 0 9px,#D9934A 9px)" };
const flatX: CSSProperties = { transformOrigin: "50% 0", transform: "rotateX(-90deg)" };
const flatY: CSSProperties = { transformOrigin: "0 50%", transform: "rotateY(90deg)" };
const lane: CSSProperties = { width: 168, height: 5, borderRadius: 3, background: "rgba(14,74,90,.55)", left: 16 };
const deck = "#FFE9C2";

export function Pool() {
  return (
    <div className="pool" aria-hidden="true" dir="ltr">
      <div className="pool-scene">
        {/* outer deck edges */}
        <div style={abs({ left: -28, top: 152, width: 256, height: 50, ...flatX, ...side })} />
        <div style={abs({ left: -28, top: -28, width: 256, height: 50, ...flatX, ...side })} />
        <div style={abs({ left: -28, top: -28, width: 50, height: 180, ...flatY, ...sideY })} />
        <div style={abs({ left: 228, top: -28, width: 50, height: 180, ...flatY, ...sideY })} />

        {/* floor with lane lines */}
        <div style={abs({ left: 0, top: 0, width: 200, height: 124, transform: "translateZ(-42px)", ...tile("#2AA7BE") })}>
          <div style={abs({ ...lane, top: 39 })} />
          <div style={abs({ ...lane, top: 81 })} />
        </div>

        {/* walls */}
        <div style={abs({ left: 0, top: 0, width: 200, height: 42, ...flatX, ...tile("#7FD6E4") })} />
        <div style={abs({ left: 0, top: 124, width: 200, height: 42, ...flatX, ...tile("#7FD6E4") })} />
        <div style={abs({ left: 0, top: 0, width: 42, height: 124, ...flatY, ...tile("#5CC6D8") })} />
        <div style={abs({ left: 200, top: 0, width: 42, height: 124, ...flatY, ...tile("#5CC6D8") })} />

        {/* water, lane rope and the floating kids */}
        <div className="pool-water">
          <div className="pool-rope" />
          {KIDS.map((k) => (
            <div key={k.src} style={abs({ left: k.left, top: k.top, transformStyle: "preserve-3d" })}>
              <div className="pool-wake" style={{ animationDelay: k.delay }} />
              <div className="pool-floaty" style={{ animationDelay: k.delay }}>
                <div style={abs({ left: -24, top: -55, width: 48, height: 55, transformOrigin: "50% 100%", transform: "rotateX(-90deg)" })}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={k.src} width={48} height={55} alt="" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* sand deck with white coping */}
        <div style={abs({ left: -28, top: -28, width: 256, height: 28, background: deck, boxShadow: "inset 0 -6px 0 #fff" })} />
        <div style={abs({ left: -28, top: 124, width: 256, height: 28, background: deck, boxShadow: "inset 0 6px 0 #fff" })} />
        <div style={abs({ left: -28, top: 0, width: 28, height: 124, background: deck, boxShadow: "inset -6px 0 0 #fff" })} />
        <div style={abs({ left: 200, top: 0, width: 28, height: 124, background: deck, boxShadow: "inset 6px 0 0 #fff" })} />

        {/* beach umbrella */}
        <div style={abs({ left: 212, top: -12, transformStyle: "preserve-3d" })}>
          <div style={abs({ left: -24, top: -66, width: 48, height: 66, transformOrigin: "50% 100%", transform: "rotateX(-90deg)" })}>
            <svg width="48" height="66" viewBox="0 0 48 70">
              <line x1="24" y1="20" x2="24" y2="70" stroke="#1F2A37" strokeWidth="3" />
              <path d="M2 24Q24-8 46 24z" fill="#FF7A8A" stroke="#1F2A37" strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M24 24L15 2.6Q24 0 33 2.6z" fill="#FFFFFF" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
