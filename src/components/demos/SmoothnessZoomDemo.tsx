import { useEffect, useRef, useState } from "react";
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

type SmoothCaseId = "c_inf" | "c_0" | "c_1";

const SMOOTH_OPTIONS: { id: SmoothCaseId; label: string }[] = [
  { id: "c_inf", label: "C∞ 光滑" },
  { id: "c_0", label: "C⁰ 尖角（不可导）" },
  { id: "c_1", label: "C¹ 可导（曲率突变）" },
];

const MARGIN = 26;

function makeZoomBounds(zoom: number): Bounds2 {
  const halfX = 2.8 / zoom;
  const halfY = 1.6 / zoom;
  return {
    xMin: -halfX,
    xMax: halfX,
    yMin: -halfY,
    yMax: halfY,
  };
}

function evalSmoothCase(id: SmoothCaseId, x: number): number {
  if (id === "c_inf") {
    return Math.sin(x) + 0.45 * x * x;
  }
  if (id === "c_0") {
    return Math.abs(x);
  }
  // C^1 but not C^2 at x = 0: x|x|
  return x * Math.abs(x);
}

/**
 * Microscope zoom demo showing the geometric essence of differentiability:
 * differentiable functions flatten into a straight line under magnification,
 * whereas corners (C^0) remain sharp at every zoom level.
 */
export default function SmoothnessZoomDemo({ height }: { height?: string }) {
  const [caseId, setCaseId] = useState<SmoothCaseId>("c_inf");
  const [zoom, setZoom] = useState(1);
  const [showTangent, setShowTangent] = useState(true);
  const vpRef = useRef<CanvasViewportHandle | null>(null);

  useEffect(() => {
    vpRef.current?.setBounds(makeZoomBounds(zoom));
  }, [zoom]);

  useEffect(() => {
    vpRef.current?.redraw();
  }, [caseId, showTangent]);

  const meta =
    caseId === "c_inf"
      ? {
          level: "C^∞",
          leftSlope: "1.00",
          rightSlope: "1.00",
          desc: "放大后曲线与红色切线几乎重合：可微 = 局部像一条直线。",
        }
      : caseId === "c_0"
        ? {
            level: "C^0（不可导）",
            leftSlope: "-1.00",
            rightSlope: "+1.00",
            desc: "无论放大多少倍，原点永远是尖角，左右斜率始终无法统一。",
          }
        : {
            level: "C^1（二阶不连续）",
            leftSlope: "0.00",
            rightSlope: "0.00",
            desc: "一阶可微（放大后变平直，切线是水平的），但两侧弯曲方向相反。",
          };

  return (
    <ExpandableDemo id="smoothness-zoom" height={height}>
      <KdeWindowShell
        title="局部线性化放大镜：连续、可微与光滑等级"
        eyebrow="CALCULUS FOUNDATIONS · SMOOTHNESS"
        mark="Cᵏ"
        modeTag={`${zoom.toFixed(0)}x 放大`}
        display={
          <div className="relative h-[var(--demo-height,20rem)] w-full overflow-hidden">
            <CanvasViewport
              ref={vpRef}
              initialBounds={makeZoomBounds(1)}
              margin={MARGIN}
              heightClass="h-full"
              onReset={() => setZoom(1)}
              onDraw={(ctx, plot, theme) => {
                drawAdaptiveAxes(ctx, plot, theme);
                const visible = getVisibleBounds(plot);

                drawAdaptiveFunction(
                  ctx,
                  plot,
                  (x) => evalSmoothCase(caseId, x),
                  { color: theme.ink, width: 2.3, stepPx: 2 },
                );

                if (showTangent) {
                  if (caseId === "c_inf") {
                    // f(x) = sin(x) + 0.45 x^2 => f'(0) = 1
                    drawSegment(
                      ctx,
                      plot,
                      visible.xMin,
                      visible.xMin,
                      visible.xMax,
                      visible.xMax,
                      { color: "#ef4444", width: 1.7, dash: [5, 4] },
                    );
                  } else if (caseId === "c_1") {
                    // f'(0) = 0
                    drawSegment(ctx, plot, visible.xMin, 0, visible.xMax, 0, {
                      color: "#ef4444",
                      width: 1.7,
                      dash: [5, 4],
                    });
                  } else {
                    // Left & right one-sided tangents for |x|
                    drawSegment(ctx, plot, visible.xMin, -visible.xMin, 0, 0, {
                      color: "#f59e0b",
                      width: 1.6,
                      dash: [5, 4],
                    });
                    drawSegment(ctx, plot, 0, 0, visible.xMax, visible.xMax, {
                      color: "#ef4444",
                      width: 1.6,
                      dash: [5, 4],
                    });
                  }
                }

                drawPoint(ctx, plot, 0, 0, {
                  radius: 4.8,
                  color: caseId === "c_0" ? "#f59e0b" : "#ef4444",
                });
              }}
            />
            <CanvasOverlay position="top-left" variant="chips">
              <span className="text-xs font-medium">{meta.desc}</span>
            </CanvasOverlay>
          </div>
        }
        controls={
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <KdeTabs
                options={SMOOTH_OPTIONS}
                value={caseId}
                onChange={(id) => setCaseId(id as SmoothCaseId)}
              />
              <KdeCheckbox
                checked={showTangent}
                onChange={setShowTangent}
                label="显示局部线性近似（切线）"
              />
            </div>

            <div className="space-y-3">
              <KdeCard title="显微镜倍率控制" variant="dense">
                <ParamSlider
                  label="以原点为中心的放大倍率"
                  value={zoom}
                  min={1}
                  max={40}
                  step={1}
                  onChange={setZoom}
                  widthClass="w-full"
                  labelMode="adaptive"
                  display={`${zoom.toFixed(0)}x`}
                />
              </KdeCard>
              <KdeCard title="原点处局部特征" variant="dense">
                <div className="grid grid-cols-2 gap-2">
                  <KdeReadout
                    label="左导数 f'₋(0)"
                    value={meta.leftSlope}
                    dense
                  />
                  <KdeReadout
                    label="右导数 f'₊(0)"
                    value={meta.rightSlope}
                    dense
                  />
                  <div className="col-span-2">
                    <KdeReadout
                      label="光滑等级"
                      value={`$${meta.level}$`}
                      variant="formula"
                      dense
                    />
                  </div>
                </div>
              </KdeCard>
            </div>
          </div>
        }
      />
    </ExpandableDemo>
  );
}
