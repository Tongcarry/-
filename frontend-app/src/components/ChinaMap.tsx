import { motion } from "motion/react";
import { useMemo } from "react";
import { geoMercator, geoPath } from "d3-geo";
import { feature, mesh } from "topojson-client";
import chinaTopo from "@/assets/china.topo.json";

interface ChinaMapProps {
  isSuccess?: boolean;
  isDark?: boolean;
}

type CapitalPoint = {
  id: string;
  name: string;
  province: string;
  coords: [number, number];
  labelOffset: [number, number];
};

type ProjectedCapital = CapitalPoint & {
  pos: [number, number];
};

const NW_CAPITALS: CapitalPoint[] = [
  {
    id: "xinjiang",
    name: "乌鲁木齐",
    coords: [87.6177, 43.7928] as [number, number],
    province: "新疆维吾尔自治区",
    labelOffset: [12, -8],
  },
  {
    id: "qinghai",
    name: "西宁",
    coords: [101.7789, 36.6232] as [number, number],
    province: "青海省",
    labelOffset: [-34, 14],
  },
  {
    id: "gansu",
    name: "兰州",
    coords: [103.8236, 36.0581] as [number, number],
    province: "甘肃省",
    labelOffset: [10, 14],
  },
  {
    id: "ningxia",
    name: "银川",
    coords: [106.2782, 38.4664] as [number, number],
    province: "宁夏回族自治区",
    labelOffset: [10, -8],
  },
  {
    id: "shaanxi",
    name: "西安",
    coords: [108.948, 34.2631] as [number, number],
    province: "陕西省",
    labelOffset: [10, 14],
  },
];

const AURORA_LAYERS = [
  {
    id: "far",
    lift: 86,
    sway: 0.2,
    width: 20,
    opacity: 0.18,
    duration: 5.6,
    delay: 0,
  },
  {
    id: "middle",
    lift: 54,
    sway: 0.46,
    width: 10,
    opacity: 0.42,
    duration: 4.8,
    delay: 0.18,
  },
  {
    id: "near",
    lift: 22,
    sway: 0.72,
    width: 3.6,
    opacity: 0.96,
    duration: 4.1,
    delay: 0.36,
  },
];

const buildAuroraPath = (
  points: ProjectedCapital[],
  lift: number,
  sway: number
) => {
  if (points.length < 2) return "";

  const coords = points.map((point) => point.pos);
  let d = `M ${coords[0][0]} ${coords[0][1]}`;

  for (let i = 1; i < coords.length; i++) {
    const [x, y] = coords[i];
    const [prevX, prevY] = coords[i - 1];
    const direction = i % 2 === 0 ? 1 : -1;
    const distance = Math.abs(x - prevX);
    const curveLift = lift + distance * 0.08;

    const cx1 = prevX + (x - prevX) * 0.32;
    const cy1 = prevY - curveLift + direction * sway * 16;
    const cx2 = prevX + (x - prevX) * 0.74;
    const cy2 = y - curveLift * 0.34 - direction * sway * 12;

    d += ` C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x} ${y}`;
  }

  return d;
};

export default function ChinaMap({
  isSuccess = false,
  isDark = true,
}: ChinaMapProps) {
  const {
    provinceFeatures,
    innerBorder,
    outerBorder,
    pathGenerator,
    capitalPoints,
    activeProvinceSet,
  } = useMemo(() => {
    const china = (chinaTopo as any)?.default || (chinaTopo as any);
    const provinceObject = china?.objects?.provinces;

    if (!china || !provinceObject) {
      return {
        provinceFeatures: [],
        innerBorder: null,
        outerBorder: null,
        pathGenerator: (() => "") as any,
        capitalPoints: [],
        activeProvinceSet: new Set<string>(),
      };
    }

    const fc = feature(china, provinceObject) as any;

    const validFeatures = (fc.features || []).filter(
      (f: any) => f?.geometry && f?.properties?.name
    );

    const inner = mesh(china, provinceObject, (a: any, b: any) => a !== b);
    const outer = mesh(china, provinceObject, (a: any, b: any) => a === b);

    const projection = geoMercator().fitExtent(
      [
        [28, 20],
        [772, 580],
      ],
      outer as any
    );

    const pathGen = geoPath(projection);

    const points = NW_CAPITALS.map((cap) => ({
      ...cap,
      pos: projection(cap.coords) as [number, number],
    }));

    const activeSet = new Set(NW_CAPITALS.map((c) => c.province));

    return {
      provinceFeatures: validFeatures,
      innerBorder: inner,
      outerBorder: outer,
      pathGenerator: pathGen,
      capitalPoints: points,
      activeProvinceSet: activeSet,
    };
  }, []);

  const auroraCurves = useMemo(() => {
    return AURORA_LAYERS.map((layer) => ({
      ...layer,
      d: buildAuroraPath(capitalPoints, layer.lift, layer.sway),
    }));
  }, [capitalPoints]);

  const mapFill = isDark
    ? "rgba(10, 8, 5, 0.34)"
    : "rgba(255, 252, 242, 0.72)";
  const activeProvinceFill = isDark
    ? "rgba(232, 181, 71, 0.12)"
    : "rgba(218, 145, 24, 0.15)";
  const outerStroke = isDark
    ? "rgba(241, 199, 96, 0.96)"
    : "rgba(135, 101, 21, 0.96)";
  const innerStroke = isDark
    ? "rgba(215, 165, 55, 0.44)"
    : "rgba(135, 101, 21, 0.48)";
  const labelColor = isDark
    ? "rgba(255, 228, 157, 0.98)"
    : "rgba(104, 73, 12, 0.98)";
  const glowColor = isDark ? "#f8d26a" : "#d99516";
  const auroraAccent = isDark ? "#43d7c5" : "#1f9d8f";

  if (!provinceFeatures.length) {
    return null;
  }

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none">
      <svg
        viewBox="0 0 800 600"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <filter id="mapLineGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="auroraGlowLg" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="11" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="auroraGlowSm" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="cityPointGlow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="4.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <pattern
            id="silkThreadPattern"
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(32)"
          >
            <path
              d="M 0 14 H 28"
              stroke={isDark ? "rgba(248, 210, 106, 0.06)" : "rgba(135, 101, 21, 0.08)"}
              strokeWidth="1"
            />
          </pattern>

          <radialGradient id="cityPointFill" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff8d9" />
            <stop offset="42%" stopColor={glowColor} />
            <stop offset="100%" stopColor={isDark ? "#b56d05" : "#8d5e05"} />
          </radialGradient>

          {AURORA_LAYERS.map((layer, index) => (
            <linearGradient
              key={layer.id}
              id={`auroraGradient-${layer.id}`}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
            >
              <stop offset="0%" stopColor={auroraAccent} stopOpacity="0" />
              <stop
                offset="18%"
                stopColor={index === 0 ? auroraAccent : glowColor}
                stopOpacity={index === 0 ? "0.28" : "0.42"}
              />
              <stop offset="50%" stopColor={glowColor} stopOpacity="1" />
              <stop
                offset="80%"
                stopColor={index === 2 ? "#fff3ba" : auroraAccent}
                stopOpacity={index === 2 ? "0.8" : "0.34"}
              />
              <stop offset="100%" stopColor={glowColor} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        <rect
          width="800"
          height="600"
          fill="url(#silkThreadPattern)"
          opacity={isDark ? 0.72 : 0.5}
        />

        {/* 中国地图底色与西北五省浅金色高亮 */}
        <g>
          {provinceFeatures.map((f: any, i: number) => {
            const provinceName = f.properties?.name;
            const isActive = activeProvinceSet.has(provinceName);

            return (
              <path
                key={`fill-${provinceName}-${i}`}
                d={pathGenerator(f) || ""}
                fill={
                  isActive
                    ? isSuccess
                      ? activeProvinceFill
                      : isDark
                        ? "rgba(232, 181, 71, 0.07)"
                        : "rgba(218, 145, 24, 0.09)"
                    : mapFill
                }
                stroke="none"
              />
            );
          })}
        </g>

        {/* 省界 */}
        <path
          d={pathGenerator(innerBorder as any) || ""}
          fill="none"
          stroke={innerStroke}
          strokeWidth="0.85"
          opacity={isDark ? 0.78 : 0.86}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />

        {/* 外轮廓发光底线 */}
        <motion.path
          d={pathGenerator(outerBorder as any) || ""}
          fill="none"
          stroke={glowColor}
          strokeWidth="5"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          filter="url(#mapLineGlow)"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: isDark ? 0.2 : 0.12 }}
          transition={{ duration: 2.4, ease: "easeOut" }}
        />

        {/* 外轮廓 */}
        <motion.path
          d={pathGenerator(outerBorder as any) || ""}
          fill="none"
          stroke={outerStroke}
          strokeWidth="1.85"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 2.2, ease: "easeOut" }}
        />

        {/* 五省省会三层极光曲线 */}
        <g>
          {auroraCurves.map((curve, index) => (
            <motion.path
              key={curve.id}
              d={curve.d}
              fill="none"
              stroke={`url(#auroraGradient-${curve.id})`}
              strokeWidth={curve.width}
              strokeLinecap="round"
              strokeLinejoin="round"
              filter={index === 2 ? "url(#auroraGlowSm)" : "url(#auroraGlowLg)"}
              initial={{ opacity: curve.opacity * 0.58 }}
              animate={{
                opacity: [curve.opacity * 0.54, curve.opacity, curve.opacity * 0.64],
              }}
              transition={{
                duration: curve.duration,
                repeat: Infinity,
                repeatType: "mirror",
                ease: "easeInOut",
                delay: curve.delay,
              }}
            />
          ))}
        </g>

        {/* 省会点位和文字 */}
        <g>
          {capitalPoints.map((point, i) => (
            <g key={point.id}>
              <motion.circle
                cx={point.pos[0]}
                cy={point.pos[1]}
                r="9.5"
                fill={glowColor}
                opacity="0.18"
                filter="url(#cityPointGlow)"
                initial={{ scale: 0.72, opacity: 0 }}
                animate={{ scale: [0.9, 1.16, 0.9], opacity: [0.12, 0.28, 0.12] }}
                transition={{
                  duration: 3.2,
                  repeat: Infinity,
                  delay: i * 0.2,
                }}
              />

              <motion.circle
                cx={point.pos[0]}
                cy={point.pos[1]}
                r="3.6"
                fill="url(#cityPointFill)"
                filter="url(#cityPointGlow)"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: [1, 1.35, 1], opacity: 1 }}
                transition={{
                  duration: 2.4,
                  repeat: Infinity,
                  delay: i * 0.25,
                }}
              />

              <motion.circle
                cx={point.pos[0]}
                cy={point.pos[1]}
                r="5.6"
                fill="none"
                stroke={glowColor}
                strokeWidth="0.8"
                initial={{ scale: 1, opacity: 0.32 }}
                animate={{ scale: 2.8, opacity: 0 }}
                transition={{
                  duration: 1.9,
                  repeat: Infinity,
                  delay: i * 0.25,
                }}
              />

              <text
                x={point.pos[0] + point.labelOffset[0]}
                y={point.pos[1] + point.labelOffset[1]}
                fill={labelColor}
                fontSize="10"
                fontWeight="600"
                textAnchor={point.labelOffset[0] < 0 ? "end" : "start"}
                style={{
                  fontFamily: "Inter, system-ui, sans-serif",
                  paintOrder: "stroke",
                  stroke: isDark
                    ? "rgba(0,0,0,0.52)"
                    : "rgba(255,255,255,0.72)",
                  strokeWidth: 2.2,
                  filter: isDark
                    ? "drop-shadow(0 1px 2px rgba(0,0,0,0.45))"
                    : "none",
                }}
              >
                {point.name}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
