import { useEffect, useMemo, useRef, useState } from "react";
import {
  drawAdaptiveAxes,
  drawAdaptiveFunction,
  drawPoint,
  drawSegment,
  getVisibleBounds,
  type Bounds2,
} from "../../visualizations/core/2d/plot2d";
import CanvasOverlay from "../framework/CanvasOverlay";
import CanvasViewport, {
  type CanvasViewportHandle,
} from "../framework/CanvasViewport";
import ExpandableDemo from "../framework/ExpandableDemo";
import KdeCard from "../framework/KdeCard";
import KdeCheckbox from "../framework/KdeCheckbox";
import KdeReadout from "../framework/KdeReadout";
import KdeTabs from "../framework/KdeTabs";
import KdeWindowShell from "../framework/KdeWindowShell";
import ParamSlider from "../framework/ParamSlider";

type TheoremMode = "ivt" | "mvt";

const MODE_OPTIONS: { id: TheoremMode; label: string }[] = [
  { id: "ivt", label: "介值定理（看高度）" },
  { id: "mvt", label: "拉格朗日中值定理（看斜率）" },
];

const INITIAL_BOUNDS: Bounds2 = {
  xMin: -2.4,
  xMax: 3.4,
  yMin: -2.0,
  yMax: 3.0,
};
const MARGIN = 26;

function smoothFn(x: number): number {
  return 0.25 * x * x * x - 0.35 * x * x - 0.5 * x + 0.6;
}

function smoothFnPrime(x: number): number {
  return 0.75 * x * x - 0.7 * x - 0.5;
}

/** Piecewise-linear continuous (non-differentiable) function for IVT demo. */
function jaggedFn(x: number): number {
  if (x < -0.5) return 0.8 * x + 0.2;
  if (x < 0.8) return -1.1 * x - 0.75;
  return 1.2 * x - 2.59;
}

function findRootsInInterval(
  fn: (x: number) => number,
  a: number,
  b: number,
  target: number,
): number[] {
  const steps = 400;
  const roots: number[] = [];
  for (let i = 0; i < steps; i++) {
    const x1 = a + ((b - a) * i) / steps;
    const x2 = a + ((b - a) * (i + 1)) / steps;
    const v1 = fn(x1) - target;
    const v2 = fn(x2) - target;
    if (v1 === 0) {
      roots.push(x1);
    } else if (v1 * v2 < 0) {
      // Bisection refine
      let lo = x1;
      let hi = x2;
      let vlo = v1;
      for (let iter = 0; iter < 24; iter++) {
        const mid = 0.5 * (lo + hi);
        const vmid = fn(mid) - target;
        if (vlo * vmid <= 0) {
          hi = mid;
        } else {
          lo = mid;
          vlo = vmid;
        }
      }
      roots.push(0.5 * (lo + hi));
    }
  }
  return roots;
}

/**
 * Side-by-side interactive explorer for Intermediate Value Theorem (height)
 * and Lagrange Mean Value Theorem (slope).
 */
export default function MeanAndIntermediateValueDemo({
  height,
}: {
  height?: string;
}) {
  const [mode, setMode] = useState<TheoremMode>("ivt");
  const [a, setA] = useState(-1.5);
  const [b, setB] = useState(2.4);
  const [useJagged, setUseJagged] = useState(false);
  const [cRatio, setCRatio] = useState(0.5);
  const vpRef = useRef<CanvasViewportHandle | null>(null);

  const leftX = Math.min(a, b - 0.25);
  const rightX = Math.max(b, leftX + 0.25);

  const fn = useMemo(() => {
    if (mode === "ivt" && useJagged) return jaggedFn;
    return smoothFn;
  }, [mode, useJagged]);

  const fa = fn(leftX);
  const fb = fn(rightX);
  const targetC = fa + (fb - fa) * cRatio;
  const secantSlope = (fb - fa) / (rightX - leftX);

  const solutions = useMemo(() => {
    if (mode === "ivt") {
      return findRootsInInterval(fn, leftX, rightX, targetC);
    }
    return findRootsInInterval(smoothFnPrime, leftX, rightX, secantSlope);
  }, [mode, fn, leftX, rightX, targetC, secantSlope]);

  useEffect(() => {
    vpRef.current?.redraw();
  }, [mode, leftX, rightX, useJagged, targetC, solutions]);

  return (
    <ExpandableDemo id="mean-and-intermediate-value" height={height}>
      <KdeWindowShell
        title="介值定理 vs 中值定理：高度必经与斜率复现"
        eyebrow="CALCULUS FOUNDATIONS · IVT & MVT"
        mark="IVT/MVT"
        modeTag={mode === "ivt" ? "介值定理 (IVT)" : "拉格朗日中值定理 (MVT)"}
        display={
          <div className="relative h-[var(--demo-height,20rem)] w-full overflow-hidden">
            <CanvasViewport
              ref={vpRef}
              initialBounds={INITIAL_BOUNDS}
              margin={MARGIN}
              heightClass="h-full"
              onReset={() => vpRef.current?.resetBounds()}
              onDraw={(ctx, plot, theme) => {
                drawAdaptiveAxes(ctx, plot, theme);
                const visible = getVisibleBounds(plot);

                // Shaded interval [a, b]
                const pxA = plot.toScreenX(leftX);
                const pxB = plot.toScreenX(rightX);
                ctx.save();
                ctx.fillStyle = "rgba(59, 130, 246, 0.08)";
                ctx.fillRect(pxA, 0, pxB - pxA, plot.height);
                ctx.restore();

                // Vertical dashed lines at a and b
                drawSegment(ctx, plot, leftX, 0, leftX, fa, {
                  color: theme.muted,
                  width: 1.2,
                  dash: [4, 4],
                });
                drawSegment(ctx, plot, rightX, 0, rightX, fb, {
                  color: theme.muted,
                  width: 1.2,
                  dash: [4, 4],
                });

                // Function curve
                drawAdaptiveFunction(ctx, plot, fn, {
                  color: theme.ink,
                  width: 2.2,
                  stepPx: 2,
                });

                if (mode === "ivt") {
                  // Horizontal line y = c
                  drawSegment(
                    ctx,
                    plot,
                    visible.xMin,
                    targetC,
                    visible.xMax,
                    targetC,
                    { color: "#10b981", width: 1.8, dash: [6, 4] },
                  );
                } else {
                  // Secant line between (a, f(a)) and (b, f(b))
                  drawSegment(ctx, plot, leftX, fa, rightX, fb, {
                    color: theme.accent,
                    width: 2,
                    dash: [6, 4],
                  });

                  // Parallel tangent lines at each solution xi
                  for (const xi of solutions) {
                    const yxi = smoothFn(xi);
                    const span = 1.1;
                    drawSegment(
                      ctx,
                      plot,
                      xi - span,
                      yxi - secantSlope * span,
                      xi + span,
                      yxi + secantSlope * span,
                      { color: "#ef4444", width: 2 },
                    );
                  }
                }

                // Endpoints
                drawPoint(ctx, plot, leftX, fa, {
                  radius: 4.5,
                  color: theme.accent,
                });
                drawPoint(ctx, plot, rightX, fb, {
                  radius: 4.5,
                  color: theme.accent,
                });

                // Found xi points
                for (const xi of solutions) {
                  drawPoint(ctx, plot, xi, fn(xi), {
                    radius: 5.2,
                    color: mode === "ivt" ? "#10b981" : "#ef4444",
                  });
                }
              }}
            />
            <CanvasOverlay position="top-left" variant="chips">
              <span className="text-xs font-medium">
                {mode === "ivt"
                  ? `在 f(a) 与 f(b) 之间任取高度 c，区间内找到 ${solutions.length} 个交点 ξ`
                  : `区间内找到 ${solutions.length} 个切点 ξ，其红色切线与蓝色割线严格平行`}
              </span>
            </CanvasOverlay>
          </div>
        }
        controls={
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <KdeTabs
                options={MODE_OPTIONS}
                value={mode}
                onChange={(id) => setMode(id as TheoremMode)}
              />
              {mode === "ivt" && (
                <KdeCheckbox
                  checked={useJagged}
                  onChange={setUseJagged}
                  label="切换为不可导连续折线（验证无需光滑）"
                />
              )}
            </div>

            <div className="space-y-3">
              <KdeCard title="区间与目标调节" variant="dense">
                <div className="space-y-2">
                  <ParamSlider
                    label="左端点 $a$"
                    value={a}
                    min={-2.0}
                    max={1.5}
                    step={0.05}
                    onChange={setA}
                    widthClass="w-full"
                    labelMode="adaptive"
                  />
                  <ParamSlider
                    label="右端点 $b$"
                    value={b}
                    min={-0.8}
                    max={2.9}
                    step={0.05}
                    onChange={setB}
                    widthClass="w-full"
                    labelMode="adaptive"
                  />
                  {mode === "ivt" && (
                    <ParamSlider
                      label="目标高度比例（$f(a)$ 到 $f(b)$ 之间）"
                      value={cRatio}
                      min={0.05}
                      max={0.95}
                      step={0.02}
                      onChange={setCRatio}
                      widthClass="w-full"
                      labelMode="adaptive"
                    />
                  )}
                </div>
              </KdeCard>

              <KdeCard title="定理验证读数" variant="dense">
                <div className="grid grid-cols-2 gap-2">
                  <KdeReadout
                    label="f(a) / f(b)"
                    value={`${fa.toFixed(2)} / ${fb.toFixed(2)}`}
                    dense
                  />
                  <KdeReadout
                    label={mode === "ivt" ? "目标高度 c" : "割线平均斜率"}
                    value={
                      mode === "ivt"
                        ? targetC.toFixed(2)
                        : secantSlope.toFixed(2)
                    }
                    variant="accent"
                    dense
                  />
                  <KdeReadout
                    label="满足条件的 ξ 数量"
                    value={`${solutions.length} 个`}
                    dense
                  />
                  <KdeReadout
                    label="首个 ξ 坐标"
                    value={
                      solutions.length > 0 ? solutions[0].toFixed(3) : "无"
                    }
                    dense
                  />
                </div>
              </KdeCard>
            </div>
          </div>
        }
      />
    </ExpandableDemo>
  );
}
