"use client";

import { Download, ImageDown } from "lucide-react";
import { useId } from "react";
import type { MindMapData } from "@/types/study";

const width = 1400;
const height = 900;
const center = { x: width / 2, y: height / 2 };
const branchWidth = 270;
const branchHeight = 74;
const childWidth = 235;
const childHeight = 54;
const palette = ["#245b66", "#d86b4f", "#506a5a", "#d8a236", "#6a4c93"];

type LayoutBranch = {
  title: string;
  children: string[];
  color: string;
  side: "left" | "right";
  x: number;
  y: number;
};

function normalizeMap(map: MindMapData) {
  return {
    central: map.central || "Tema central",
    branches: map.branches
      .filter((branch) => branch.title)
      .slice(0, 6)
      .map((branch) => ({
        title: branch.title,
        children: branch.children.filter(Boolean).slice(0, 4)
      }))
  };
}

function layoutBranches(map: MindMapData): LayoutBranch[] {
  const normalized = normalizeMap(map);
  const right = normalized.branches.filter((_, index) => index % 2 === 0);
  const left = normalized.branches.filter((_, index) => index % 2 === 1);

  function yFor(index: number, total: number) {
    const gap = Math.min(190, 560 / Math.max(total, 1));
    return center.y - ((total - 1) * gap) / 2 + index * gap;
  }

  return normalized.branches.map((branch, index) => {
    const side = index % 2 === 0 ? "right" : "left";
    const sideItems = side === "right" ? right : left;
    const sideIndex = sideItems.findIndex((item) => item.title === branch.title);

    return {
      ...branch,
      side,
      color: palette[index % palette.length],
      x: side === "right" ? 1015 : 385,
      y: yFor(sideIndex, sideItems.length)
    };
  });
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function splitText(text: string, maxChars: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines.slice(0, 3);
}

function SvgText({
  text,
  x,
  y,
  maxChars,
  size,
  color = "#172026",
  weight = 800
}: {
  text: string;
  x: number;
  y: number;
  maxChars: number;
  size: number;
  color?: string;
  weight?: number;
}) {
  const lines = splitText(text, maxChars);
  const lineHeight = size + 5;
  const startY = y - ((lines.length - 1) * lineHeight) / 2 + size * 0.35;

  return (
    <text
      fill={color}
      fontFamily="Inter, Segoe UI, Arial, sans-serif"
      fontSize={size}
      fontWeight={weight}
      letterSpacing="0"
      textAnchor="middle"
    >
      {lines.map((line, index) => (
        <tspan key={`${line}-${index}`} x={x} y={startY + index * lineHeight}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

function TextMarkup({
  text,
  x,
  y,
  maxChars,
  size,
  color,
  weight
}: {
  text: string;
  x: number;
  y: number;
  maxChars: number;
  size: number;
  color: string;
  weight: number;
}) {
  const lines = splitText(text, maxChars);
  const lineHeight = size + 5;
  const startY = y - ((lines.length - 1) * lineHeight) / 2 + size * 0.35;

  return `<text x="${x}" y="${startY}" text-anchor="middle" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${size}" font-weight="${weight}" letter-spacing="0" fill="${color}">
    ${lines
      .map(
        (line, index) =>
          `<tspan x="${x}" y="${startY + index * lineHeight}">${escapeXml(line)}</tspan>`
      )
      .join("")}
  </text>`;
}

function childLayout(branch: LayoutBranch, index: number, total: number) {
  const childGap = 68;
  const x =
    branch.side === "right"
      ? branch.x + branchWidth / 2 + 170
      : branch.x - branchWidth / 2 - 170;

  return {
    x,
    y: branch.y - ((total - 1) * childGap) / 2 + index * childGap
  };
}

function branchConnector(branch: LayoutBranch) {
  const endX =
    branch.side === "right"
      ? branch.x - branchWidth / 2
      : branch.x + branchWidth / 2;
  const controlA = branch.side === "right" ? center.x + 145 : center.x - 145;
  const controlB = branch.side === "right" ? branch.x - 210 : branch.x + 210;

  return `M ${center.x} ${center.y} C ${controlA} ${center.y}, ${controlB} ${branch.y}, ${endX} ${branch.y}`;
}

function childConnector(branch: LayoutBranch, child: { x: number; y: number }) {
  const startX =
    branch.side === "right"
      ? branch.x + branchWidth / 2
      : branch.x - branchWidth / 2;
  const endX =
    branch.side === "right"
      ? child.x - childWidth / 2
      : child.x + childWidth / 2;
  const controlA = branch.side === "right" ? startX + 70 : startX - 70;
  const controlB = branch.side === "right" ? endX - 70 : endX + 70;

  return `M ${startX} ${branch.y} C ${controlA} ${branch.y}, ${controlB} ${child.y}, ${endX} ${child.y}`;
}

function buildSvgMarkup(map: MindMapData) {
  const normalized = normalizeMap(map);
  const branches = layoutBranches(map);

  const branchMarkup = branches
    .map((branch) => {
      const children = branch.children.slice(0, 4);
      const childMarkup = children
        .map((child, index) => {
          const point = childLayout(branch, index, children.length);
          return `
            <path d="${childConnector(branch, point)}" stroke="${branch.color}" stroke-opacity="0.45" stroke-width="3" fill="none"/>
            <rect x="${point.x - childWidth / 2}" y="${point.y - childHeight / 2}" width="${childWidth}" height="${childHeight}" rx="14" fill="#ffffff" stroke="${branch.color}" stroke-opacity="0.55"/>
            ${TextMarkup({ text: child, x: point.x, y: point.y, maxChars: 22, size: 16, color: "#172026", weight: 760 })}`;
        })
        .join("");

      return `
        <path d="${branchConnector(branch)}" stroke="${branch.color}" stroke-width="5" stroke-linecap="round" fill="none"/>
        <rect x="${branch.x - branchWidth / 2}" y="${branch.y - branchHeight / 2}" width="${branchWidth}" height="${branchHeight}" rx="18" fill="#ffffff" stroke="${branch.color}" stroke-width="3"/>
        <circle cx="${branch.side === "right" ? branch.x - branchWidth / 2 : branch.x + branchWidth / 2}" cy="${branch.y}" r="8" fill="${branch.color}"/>
        ${TextMarkup({ text: branch.title, x: branch.x, y: branch.y, maxChars: 20, size: 20, color: "#172026", weight: 850 })}
        ${childMarkup}`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <radialGradient id="bg" cx="50%" cy="46%" r="65%">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="100%" stop-color="#f5f3ed"/>
      </radialGradient>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="12" stdDeviation="16" flood-color="#172026" flood-opacity="0.16"/>
      </filter>
    </defs>
    <rect width="100%" height="100%" fill="url(#bg)"/>
    <circle cx="${center.x}" cy="${center.y}" r="355" fill="none" stroke="#172026" stroke-opacity="0.05" stroke-width="2"/>
    ${branchMarkup}
    <rect x="${center.x - 168}" y="${center.y - 66}" width="336" height="132" rx="24" fill="#172026" filter="url(#shadow)"/>
    ${TextMarkup({ text: normalized.central, x: center.x, y: center.y, maxChars: 22, size: 27, color: "#ffffff", weight: 900 })}
  </svg>`;
}

export function MindMapImage({
  map,
  compact = false
}: {
  map: MindMapData;
  compact?: boolean;
}) {
  const gradientId = useId().replace(/:/g, "");
  const shadowId = `${gradientId}-shadow`;
  const bgId = `${gradientId}-bg`;
  const normalized = normalizeMap(map);
  const branches = layoutBranches(map);
  const fileBase =
    normalized.central.toLowerCase().replace(/[^a-z0-9]+/g, "-") ||
    "mapa-mental";

  function downloadSvg() {
    const blob = new Blob([buildSvgMarkup(map)], {
      type: "image/svg+xml;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileBase}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function downloadPng() {
    const svg = buildSvgMarkup(map);
    const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const image = new Image();
    image.decoding = "async";

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = reject;
      image.src = url;
    });

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const context = canvas.getContext("2d");
    if (!context) {
      URL.revokeObjectURL(url);
      return;
    }

    context.fillStyle = "#fbfaf7";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);

    const pngUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = `${fileBase}.png`;
    link.click();
  }

  return (
    <div className="mt-4 rounded-md border border-ink/10 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-black uppercase tracking-wide text-ink/60">
          Imagen del mapa
        </p>
        <div className="flex gap-2">
          <button
            className="inline-flex min-h-9 items-center gap-2 rounded-md border border-ink/10 px-3 text-sm font-bold text-ink transition hover:bg-ink/5"
            onClick={downloadPng}
            type="button"
          >
            <ImageDown className="h-4 w-4" />
            PNG 2x
          </button>
          <button
            className="inline-flex min-h-9 items-center gap-2 rounded-md border border-ink/10 px-3 text-sm font-bold text-ink transition hover:bg-ink/5"
            onClick={downloadSvg}
            type="button"
          >
            <Download className="h-4 w-4" />
            SVG
          </button>
        </div>
      </div>

      <div
        className={`overflow-auto rounded-md bg-paper ${
          compact ? "max-h-[430px]" : "max-h-[680px]"
        }`}
      >
        <svg
          aria-label={`Mapa mental de ${normalized.central}`}
          className={compact ? "min-w-[760px]" : "min-w-[980px]"}
          role="img"
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
        >
          <defs>
            <radialGradient cx="50%" cy="46%" id={bgId} r="65%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#f5f3ed" />
            </radialGradient>
            <filter height="140%" id={shadowId} width="140%" x="-20%" y="-20%">
              <feDropShadow
                dx="0"
                dy="12"
                floodColor="#172026"
                floodOpacity="0.16"
                stdDeviation="16"
              />
            </filter>
          </defs>
          <rect fill={`url(#${bgId})`} height="100%" width="100%" />
          <circle
            cx={center.x}
            cy={center.y}
            fill="none"
            r="355"
            stroke="#172026"
            strokeOpacity="0.05"
            strokeWidth="2"
          />

          {branches.map((branch) => {
            const children = branch.children.slice(0, 4);

            return (
              <g key={branch.title}>
                <path
                  d={branchConnector(branch)}
                  fill="none"
                  stroke={branch.color}
                  strokeLinecap="round"
                  strokeWidth="5"
                />
                <rect
                  fill="#ffffff"
                  height={branchHeight}
                  rx="18"
                  stroke={branch.color}
                  strokeWidth="3"
                  width={branchWidth}
                  x={branch.x - branchWidth / 2}
                  y={branch.y - branchHeight / 2}
                />
                <circle
                  cx={
                    branch.side === "right"
                      ? branch.x - branchWidth / 2
                      : branch.x + branchWidth / 2
                  }
                  cy={branch.y}
                  fill={branch.color}
                  r="8"
                />
                <SvgText
                  maxChars={20}
                  size={20}
                  text={branch.title}
                  weight={850}
                  x={branch.x}
                  y={branch.y}
                />

                {children.map((child, index) => {
                  const point = childLayout(branch, index, children.length);

                  return (
                    <g key={`${branch.title}-${child}`}>
                      <path
                        d={childConnector(branch, point)}
                        fill="none"
                        stroke={branch.color}
                        strokeOpacity="0.45"
                        strokeWidth="3"
                      />
                      <rect
                        fill="#ffffff"
                        height={childHeight}
                        rx="14"
                        stroke={branch.color}
                        strokeOpacity="0.55"
                        width={childWidth}
                        x={point.x - childWidth / 2}
                        y={point.y - childHeight / 2}
                      />
                      <SvgText
                        maxChars={22}
                        size={16}
                        text={child}
                        weight={760}
                        x={point.x}
                        y={point.y}
                      />
                    </g>
                  );
                })}
              </g>
            );
          })}

          <rect
            fill="#172026"
            filter={`url(#${shadowId})`}
            height="132"
            rx="24"
            width="336"
            x={center.x - 168}
            y={center.y - 66}
          />
          <SvgText
            color="#ffffff"
            maxChars={22}
            size={27}
            text={normalized.central}
            weight={900}
            x={center.x}
            y={center.y}
          />
        </svg>
      </div>
    </div>
  );
}
