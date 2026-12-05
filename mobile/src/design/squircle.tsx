// Claude (Anthropic), 2026-12-03: G2 (curvature-continuous) corners.
// React Native's `borderCurve: 'continuous'` only works on iOS, so the main rounded surfaces draw their fill and
// border as an SVG squircle instead: the corner eases out of the straight edge rather than meeting a circular arc.
// The geometry follows Figma's corner smoothing (the open-source figma-squircle construction), at smoothing 0.6.
import { memo, useId, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

export const SMOOTHING = 0.6;
const rad = (deg: number) => (deg * Math.PI) / 180;

type Corner = { r: number; a: number; b: number; c: number; d: number; p: number; arc: number };

function corner(radius: number, smoothing: number, budget: number): Corner {
  const r = Math.max(0, Math.min(radius, budget));
  if (!r) return { r: 0, a: 0, b: 0, c: 0, d: 0, p: 0, arc: 0 };
  // Spend no more than half the shorter side; reduce smoothing first when the corner runs out of room.
  const s = Math.max(0, Math.min(smoothing, budget / r - 1));
  const p = Math.min((1 + s) * r, budget);
  const arcMeasure = 90 * (1 - s);
  const arc = Math.sin(rad(arcMeasure / 2)) * r * Math.SQRT2;
  const alpha = (90 - arcMeasure) / 2;
  const p3ToP4 = r * Math.tan(rad(alpha / 2));
  const beta = 45 * s;
  const c = p3ToP4 * Math.cos(rad(beta));
  const d = c * Math.tan(rad(beta));
  const b = (p - arc - c - d) / 3;
  return { r, a: 2 * b, b, c, d, p, arc };
}

const n = (value: number) => Number(value.toFixed(3));

/** SVG path of a w × h squircle. `corners` is [top-left, top-right, bottom-right, bottom-left]. */
export function squirclePath(w: number, h: number, corners: number | readonly [number, number, number, number], smoothing = SMOOTHING): string {
  const [tl, tr, br, bl] = (typeof corners === 'number' ? [corners, corners, corners, corners] : corners)
    .map(r => corner(r, smoothing, Math.min(w, h) / 2));
  const parts = [`M ${n(w - tr.p)} 0`];
  parts.push(tr.r ? `c ${n(tr.a)} 0 ${n(tr.a + tr.b)} 0 ${n(tr.a + tr.b + tr.c)} ${n(tr.d)} a ${n(tr.r)} ${n(tr.r)} 0 0 1 ${n(tr.arc)} ${n(tr.arc)} c ${n(tr.d)} ${n(tr.c)} ${n(tr.d)} ${n(tr.b + tr.c)} ${n(tr.d)} ${n(tr.a + tr.b + tr.c)}` : `l ${n(tr.p)} 0`);
  parts.push(`L ${n(w)} ${n(h - br.p)}`);
  parts.push(br.r ? `c 0 ${n(br.a)} 0 ${n(br.a + br.b)} ${n(-br.d)} ${n(br.a + br.b + br.c)} a ${n(br.r)} ${n(br.r)} 0 0 1 ${n(-br.arc)} ${n(br.arc)} c ${n(-br.c)} ${n(br.d)} ${n(-(br.b + br.c))} ${n(br.d)} ${n(-(br.a + br.b + br.c))} ${n(br.d)}` : `l 0 ${n(br.p)}`);
  parts.push(`L ${n(bl.p)} ${n(h)}`);
  parts.push(bl.r ? `c ${n(-bl.a)} 0 ${n(-(bl.a + bl.b))} 0 ${n(-(bl.a + bl.b + bl.c))} ${n(-bl.d)} a ${n(bl.r)} ${n(bl.r)} 0 0 1 ${n(-bl.arc)} ${n(-bl.arc)} c ${n(-bl.d)} ${n(-bl.c)} ${n(-bl.d)} ${n(-(bl.b + bl.c))} ${n(-bl.d)} ${n(-(bl.a + bl.b + bl.c))}` : `l ${n(-bl.p)} 0`);
  parts.push(`L 0 ${n(tl.p)}`);
  parts.push(tl.r ? `c 0 ${n(-tl.a)} 0 ${n(-(tl.a + tl.b))} ${n(tl.d)} ${n(-(tl.a + tl.b + tl.c))} a ${n(tl.r)} ${n(tl.r)} 0 0 1 ${n(tl.arc)} ${n(-tl.arc)} c ${n(tl.c)} ${n(-tl.d)} ${n(tl.b + tl.c)} ${n(-tl.d)} ${n(tl.a + tl.b + tl.c)} ${n(-tl.d)}` : `l 0 ${n(-tl.p)}`);
  parts.push('Z');
  return parts.join(' ');
}

/** The fill and border of a squircle, drawn behind a view's children. Place it first; it fills its parent. */
export const SmoothSurface = memo(function SmoothSurface({ radius, fill, stroke, strokeWidth = 1, dash, gradient, topOnly = false, inset = 0 }: {
  radius: number; fill?: string; stroke?: string; strokeWidth?: number; dash?: readonly number[];
  gradient?: readonly [string, string]; topOnly?: boolean; inset?: number;
}) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const id = 'g2' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const half = stroke ? strokeWidth / 2 : 0;
  const corners = topOnly ? [radius, radius, 0, 0] as const : radius;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, inset ? { top: -inset, left: -inset, right: -inset, bottom: -inset } : null]}
      onLayout={event => {
        const { width, height } = event.nativeEvent.layout;
        setSize(previous => previous && previous.w === width && previous.h === height ? previous : { w: width, h: height });
      }}>
      {size && size.w > 0 && size.h > 0 && <Svg width={size.w} height={size.h}>
        {gradient && <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gradient[0]} /><Stop offset="1" stopColor={gradient[1]} /></LinearGradient></Defs>}
        <Path d={squirclePath(size.w - 2 * half, size.h - 2 * half, corners)} transform={half ? `translate(${half} ${half})` : undefined}
          fill={gradient ? `url(#${id})` : fill ?? 'none'} stroke={stroke} strokeWidth={stroke ? strokeWidth : 0}
          strokeDasharray={dash as number[] | undefined} />
      </Svg>}
    </View>
  );
});

/** Take a view style apart: the box keeps its layout (a transparent border holds its width), the squircle draws the rest. */
export function smoothStyle(style: StyleProp<ViewStyle>): { style: StyleProp<ViewStyle>; surface: ReactNode } {
  const flat = StyleSheet.flatten(style) ?? {};
  const radius = typeof flat.borderRadius === 'number' ? flat.borderRadius : 0;
  if (!radius) return { style, surface: null };
  const width = typeof flat.borderWidth === 'number' ? flat.borderWidth : 0;
  const color = typeof flat.borderColor === 'string' ? flat.borderColor : undefined;
  const fill = typeof flat.backgroundColor === 'string' ? flat.backgroundColor : undefined;
  const dash = flat.borderStyle === 'dashed' ? [6, 5] : flat.borderStyle === 'dotted' ? [1.5, 4] : undefined;
  const rest: ViewStyle = { ...flat, backgroundColor: 'transparent', borderColor: 'transparent', borderCurve: 'continuous' };
  return {
    style: rest,
    surface: <SmoothSurface radius={radius} fill={fill} stroke={width && color ? color : undefined} strokeWidth={width} dash={dash} inset={width} />,
  };
}

/** A View whose rounded corners are G2. Same props as View. */
export function SmoothView({ style, children, ...props }: ViewProps) {
  const smooth = smoothStyle(style);
  return <View {...props} style={smooth.style}>{smooth.surface}{children}</View>;
}

/** A Pressable whose rounded corners are G2. Takes a plain style (not a function of the pressed state). */
export function SmoothPressable({ style, children, ...props }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const smooth = smoothStyle(style);
  return <Pressable {...props} style={smooth.style}>{smooth.surface}{children}</Pressable>;
}
