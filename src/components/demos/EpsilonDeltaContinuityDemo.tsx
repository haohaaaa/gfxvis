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
import KdeReadout from "../framework/KdeReadout";
import KdeTabs from "../framework/KdeTabs";
import KdeWindowShell from "../framework/KdeWindowShell";
import ParamSlider from "../framework/ParamSlider";

type CaseId = "continuous" | "jump" | "removable";

const CASE_OPTIONS: { id: CaseId; label: string }[] = [
  { id: "continuous", label: "连续函数" },
  { id: "jump", label: "跳跃间断" },
  { id: "removable", label: "空洞（可去间断）" },
];

const INITIAL_BOUNDS: Bounds2 = {
  xMin: -3.2,
  xMax: 3.2,
  yMin: -1.6,
  yMax: 3.8,
};
const MARGIN = 26;

function evalCase(caseId: CaseId, x: number): number {
  if (caseId === "continuous") {
    return 0.28 * x * x + 0.6;
  }
  if (caseId === "jump") {
    return x >= 0 ? 0.35 * x + 1.5 : 0.35 * x - 0.3;
  }
  // removable discontinuity at x = 1: limit is 1.5, value at 1 is 2.9
  if (Math.abs(x - 1) < 1e-6) return 2.9;
  return 0.5 * x + 1.0;
}

function getFixedX0(caseId: CaseId, userX0: number): number {
  if (caseId === "jump") return 0;
  if (caseId === "removable") return 1;
  return userX0;
}

/**
 * Interactive epsilon-delta game for continuity:
 * opponent picks tolerance epsilon, you shrink control radius delta.
 */
export default function EpsilonDeltaContinuityDemo({
  height,
}: {
  height?: string;
}) {
  const [caseId, setCaseId] = useState<CaseId>("continuous");
  const [userX0, setUserX0] = useState(1.0);
  const [epsilon, setEpsilon] = useState(0.7);
  const [delta, setDelta] = useState(0.6);
  const vpRef = useRef<CanvasViewportHandle | null>(null);

  const x0 = getFixedX0(caseId, userX0);
  const fx0 = evalCase(caseId, x0);

  const checkResult = useMemo(() => {
    const samples = 240;
    let maxDiff = 0;
    for (let i = 0; i <= samples; i++) {
      const x = x0 - delta + (2 * delta * i) / samples;
      // Check both sides very close to discontinuity
      const diff = Math.abs(evalCase(caseId, x) - fx0);
      if (diff > maxDiff) maxDiff = diff;
    }
    // Also probe just left/right of x0 to catch jump/removable discontinuity
    const probeLeft = Math.abs(evalCase(caseId, x0 - 1e-4) - fx0);
    const probeRight = Math.abs(evalCase(caseId, x0 + 1e-4) - fx0);
    maxDiff = Math.max(maxDiff, probeLeft, probeRight);

    return {
      maxDiff,
      passed: maxDiff < epsilon,
    };
  }, [caseId, x0, fx0, delta, epsilon]);

  useEffect(() => {
    vpRef.current?.redraw();
  }, [caseId, x0, epsilon, delta]);

  const handleCaseChange = (id: CaseId): void => {
    setCaseId(id);
    if (id === "continuous") {
      setUserX0(1.0);
      setEpsilon(0.7);
      setDelta(0.6);
    } else if (id === "jump") {
      setEpsilon(0.7);
      setDelta(0.45);
    } else {
      setEpsilon(0.7);
      setDelta(0.45);
    }
  };

  return (
    <ExpandableDemo id="epsilon-delta-continuity" height={height}>
      <KdeWindowShell
        title="连续性的 ε-δ 博弈：误差控制盒"
        eyebrow="CALCULUS FOUNDATIONS · CONTINUITY"
        mark="ε-δ"
        modeTag={checkResult.passed ? "误差达标 (PASS)" : "超出误差 (FAIL)"}
        display={
          <div className="relative h-[var(--demo-height,20rem)] w-full overflow-hidden">
            <CanvasViewport
              ref={vpRef}
              initialBounds={INITIAL_BOUNDS}
              margin={MARGIN}
              heightClass="h-full"
              onReset={() => vpRef.current?.resetBounds()}
              onDraw={(ctx, plot, theme) => {
                const visible = getVisibleBounds(plot);

                // 1. Horizontal epsilon-band: [fx0 - eps, fx0 + eps]
                const yTopPx = plot.toScreenY(fx0 + epsilon);
                const yBotPx = plot.toScreenY(fx0 - epsilon);
                ctx.save();
                ctx.fillStyle = "rgba(16, 185, 129, 0.12)";
                ctx.fillRect(0, yTopPx, plot.width, yBotPx - yTopPx);

                // 2. Vertical delta-band: [x0 - delta, x0 + delta]
                const xLeftPx = plot.toScreenX(x0 - delta);
                const xRightPx = plot.toScreenX(x0 + delta);
                ctx.fillStyle = "rgba(245, 158, 11, 0.12)";
                ctx.fillRect(xLeftPx, 0, xRightPx - xLeftPx, plot.height);

                // 3. Intersection target box
                ctx.strokeStyle = checkResult.passed ? "#10b981" : "#ef4444";
                ctx.lineWidth = 1.8;
                ctx.setLineDash([5, 4]);
                ctx.strokeRect(
                  xLeftPx,
                  yTopPx,
                  xRightPx - xLeftPx,
                  yBotPx - yTopPx,
                );
                ctx.restore();

                // Axes
                drawAdaptiveAxes(ctx, plot, theme);

                // Band boundary lines
                drawSegment(
                  ctx,
                  plot,
                  visible.xMin,
                  fx0 + epsilon,
                  visible.xMax,
                  fx0 + epsilon,
                  { color: "#10b981", width: 1.1, dash: [4, 4] },
                );
                drawSegment(
                  ctx,
                  plot,
                  visible.xMin,
                  fx0 - epsilon,
                  visible.xMax,
                  fx0 - epsilon,
                  { color: "#10b981", width: 1.1, dash: [4, 4] },
                );
                drawSegment(
                  ctx,
                  plot,
                  x0 - delta,
                  visible.yMin,
                  x0 - delta,
                  visible.yMax,
                  { color: "#f59e0b", width: 1.1, dash: [4, 4] },
                );
                drawSegment(
                  ctx,
                  plot,
                  x0 + delta,
                  visible.yMin,
                  x0 + delta,
                  visible.yMax,
                  { color: "#f59e0b", width: 1.1, dash: [4, 4] },
                );

                // Function curve
                if (caseId === "continuous") {
                  drawAdaptiveFunction(
                    ctx,
                    plot,
                    (x) => evalCase("continuous", x),
                    { color: theme.ink, width: 2.2, stepPx: 2 },
                  );
                } else if (caseId === "jump") {
                  drawAdaptiveFunction(
                    ctx,
                    plot,
                    (x) => (x < 0 ? evalCase("jump", x) : Number.NaN),
                    { color: theme.ink, width: 2.2, stepPx: 2 },
                  );
                  drawAdaptiveFunction(
                    ctx,
                    plot,
                    (x) => (x >= 0 ? evalCase("jump", x) : Number.NaN),
                    { color: theme.ink, width: 2.2, stepPx: 2 },
                  );
                  // Open circle on left limit at x = 0
                  drawPoint(ctx, plot, 0, evalCase("jump", -1e-4), {
                    radius: 4.5,
                    filled: false,
                    color: theme.ink,
                    width: 2,
                  });
                } else {
                  drawAdaptiveFunction(
                    ctx,
                    plot,
                    (x) =>
                      Math.abs(x - 1) > 0.02 ? 0.5 * x + 1.0 : Number.NaN,
                    { color: theme.ink, width: 2.2, stepPx: 2 },
                  );
                  // Open circle at (1, 1.5)
                  drawPoint(ctx, plot, 1, 1.5, {
                    radius: 4.5,
                    filled: false,
                    color: theme.ink,
                    width: 2,
                  });
                }

                // Highlight escaping points in red inside (x0 - delta, x0 + delta)
                const segCount = 100;
                for (let i = 0; i < segCount; i++) {
                  const xa = x0 - delta + (2 * delta * i) / segCount;
                  const xb = x0 - delta + (2 * delta * (i + 1)) / segCount;
                  if (caseId === "jump" && xa < 0 && xb >= 0) continue;
                  if (caseId === "removable" && Math.abs(xa - 1) < 0.03)
                    continue;
                  const ya = evalCase(caseId, xa);
                  const yb = evalCase(caseId, xb);
                  const outA = Math.abs(ya - fx0) >= epsilon;
                  const outB = Math.abs(yb - fx0) >= epsilon;
                  if (outA || outB) {
                    drawSegment(ctx, plot, xa, ya, xb, yb, {
                      color: "#ef4444",
                      width: 3,
                    });
                  }
                }

                // Target point (x0, f(x0))
                drawPoint(ctx, plot, x0, fx0, {
                  radius: 5,
                  color: checkResult.passed ? "#10b981" : "#ef4444",
                });
              }}
            />
            <CanvasOverlay position="top-left" variant="chips">
              <span className="text-xs font-medium">
                {checkResult.passed
                  ? "绿色误差盒完全包住邻域曲线：连续条件局部满足"
                  : "红色部分冲出 ε 横带：请继续缩小 δ（若缩到极小仍冲出，则此处不连续）"}
              </span>
            </CanvasOverlay>
          </div>
        }
        controls={
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <KdeTabs
                options={CASE_OPTIONS}
                value={caseId}
                onChange={handleCaseChange}
              />
            </div>

            <div className="space-y-3">
              <KdeCard title="博弈双方参数" variant="dense">
                <div className="space-y-2">
                  <ParamSlider
                    label="对方要求：误差上限 $\varepsilon$"
                    value={epsilon}
                    min={0.12}
                    max={1.5}
                    step={0.02}
                    onChange={setEpsilon}
                    widthClass="w-full"
                    labelMode="adaptive"
                  />
                  <ParamSlider
                    label="你的应战：控制半径 $\delta$"
                    value={delta}
                    min={0.05}
                    max={1.8}
                    step={0.02}
                    onChange={setDelta}
                    widthClass="w-full"
                    labelMode="adaptive"
                  />
                  {caseId === "continuous" && (
                    <ParamSlider
                      label="观察点 $x_0$"
                      value={userX0}
                      min={-2.0}
                      max={2.0}
                      step={0.05}
                      onChange={setUserX0}
                      widthClass="w-full"
                      labelMode="adaptive"
                    />
                  )}
                </div>
              </KdeCard>

              <KdeCard title="实时判定读数" variant="dense">
                <div className="grid grid-cols-2 gap-2">
                  <KdeReadout
                    label="中心值 f(x₀)"
                    value={fx0.toFixed(2)}
                    dense
                  />
                  <KdeReadout
                    label="邻域最大偏差"
                    value={checkResult.maxDiff.toFixed(2)}
                    variant={checkResult.passed ? "accent" : "default"}
                    dense
                  />
                  <KdeReadout
                    label="允许误差 ε"
                    value={epsilon.toFixed(2)}
                    dense
                  />
                  <KdeReadout
                    label="判定结果"
                    value={checkResult.passed ? "通过 (PASS)" : "越界 (FAIL)"}
                    variant={checkResult.passed ? "accent" : "default"}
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
