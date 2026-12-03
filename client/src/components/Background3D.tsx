/**
 * Full-viewport 3D perspective depth backdrop with an angled horizon grid
 * and softly floating 3D glass geometric planes behind the storefront.
 */
export function Background3D() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#060914]"
    >
      {/* Ambient volumetric lighting */}
      <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-indigo-600/20 blur-[120px]" />
      <div className="absolute -right-32 top-24 h-[460px] w-[460px] rounded-full bg-amber-500/10 blur-[120px]" />
      <div className="absolute bottom-0 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-sky-500/15 blur-[130px]" />

      {/* 3D Perspective Horizon Floor Grid */}
      <div className="scene-3d-floor-wrap">
        <div className="scene-3d-floor" />
      </div>

      {/* Floating 3D Geometric Glass Planes */}
      <div className="floating-3d-card left-[6%] top-[18%] h-28 w-28 border-indigo-400/20 bg-indigo-500/5" />
      <div className="floating-3d-card-alt right-[8%] top-[24%] h-36 w-36 border-amber-400/15 bg-amber-400/5" />
      <div className="floating-3d-card bottom-[18%] left-[14%] h-24 w-24 border-sky-400/20 bg-sky-500/5" />
      <div className="floating-3d-card-alt bottom-[14%] right-[12%] h-32 w-32 border-emerald-400/15 bg-emerald-500/5" />
    </div>
  );
}
