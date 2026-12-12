// AI-generated/modified with Claude (Anthropic), Iteration 2 (2026-10-14).
// Attribution: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-043
// OutLoud redesign: slide cards. The rendered PDF page fits the card;
// the design's stand-in layout (title, rule,
// bullets) is used only when no page image exists.
// OpenAI Codex portrait-only correction: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-080
import { memo, useLayoutEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Image as SvgImage, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { HueName } from '../domain/hues';
import type { PageImage } from '../features/presentations/store';
import { Txt, useFrame } from './frame';
import { F, HUES } from './tokens';

export const CARD_W = 358, CARD_H = 200, FOLD = 34, FOLD_R = 6;

type Pt = [number, number, number];
/** Rounded polygon: each point is [x, y, radius] (port of the prototype's roundPoly). */
export function roundPoly(pts: Pt[]): string {
  const n = pts.length, K = 0.5523;
  const f = (q: number[]) => q[0].toFixed(2) + ' ' + q[1].toFixed(2);
  let out = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], r = p[2] || 0;
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const r1 = Math.min(r, la / 2), r2 = Math.min(r, lb / 2);
    const s1 = [p[0] + ((a[0] - p[0]) / la) * r1, p[1] + ((a[1] - p[1]) / la) * r1];
    const s2 = [p[0] + ((b[0] - p[0]) / lb) * r2, p[1] + ((b[1] - p[1]) / lb) * r2];
    const c1 = [s1[0] + (p[0] - s1[0]) * K, s1[1] + (p[1] - s1[1]) * K], c2 = [s2[0] + (p[0] - s2[0]) * K, s2[1] + (p[1] - s2[1]) * K];
    out += (i === 0 ? 'M ' : 'L ') + f(s1) + ' C ' + f(c1) + ' ' + f(c2) + ' ' + f(s2) + ' ';
  }
  return out + 'Z';
}
const CLIPS: Record<string, string> = {};
export function cardClip(cutL: boolean, cutR: boolean, height = CARD_H): string {
  const key = `${height}:` + (cutL ? 'L' : '') + (cutR ? 'R' : '');
  if (CLIPS[key]) return CLIPS[key];
  const W = CARD_W, H = height, pts: Pt[] = [[0, 0, 22], [W, 0, 22]];
  if (cutR) pts.push([W, H - FOLD, FOLD_R], [W - FOLD, H, FOLD_R]); else pts.push([W, H, 22]);
  if (cutL) pts.push([FOLD, H, FOLD_R], [0, H - FOLD, FOLD_R]); else pts.push([0, H, 22]);
  return (CLIPS[key] = roundPoly(pts));
}
const FLAP_R = roundPoly([[0, 0, 10], [FOLD, 0, FOLD_R], [0, FOLD, FOLD_R]]);
const FLAP_L = roundPoly([[FOLD, 0, 10], [FOLD, FOLD, FOLD_R], [0, 0, FOLD_R]]);

/** Fit an image of w×h inside a box, centred (never crops slide content). */
function contain(w: number, h: number, bw: number, bh: number) {
  if (!(w > 0 && h > 0)) return { x: 0, y: 0, width: bw, height: bh };
  const k = Math.min(bw / w, bh / h);
  return { x: (bw - w * k) / 2, y: (bh - h * k) / 2, width: w * k, height: h * k };
}

export const SlideCard = memo(function SlideCard({ hue, page, deckTitle, title, points, num, foldL, foldR, shadow = true, onImageSettled }: {
  hue: HueName; page?: PageImage; deckTitle: string; title: string; points: readonly string[]; num: number; foldL: boolean; foldR: boolean; shadow?: boolean;
  onImageSettled?: () => void;
}) {
  const h = HUES[hue];
  const cardHeight = useFrame().compact ? 170 : CARD_H;
  const clipKey = 'clip' + (foldL ? 'L' : '') + (foldR ? 'R' : '');
  const box = page ? contain(page.w, page.h, CARD_W, cardHeight) : null;
  const cardStyle = [styles.card, { height: cardHeight }, shadow && { boxShadow: `0px 24px 40px ${h.glow}` }];
  if (page && box && !foldL && !foldR) {
    return <View style={cardStyle}>
      <View style={styles.pdfClip}>
        <Image source={{ uri: page.uri }} resizeMode="stretch" fadeDuration={0}
          style={{ position: 'absolute', left: box.x, top: box.y, width: box.width, height: box.height }}
          onLoad={onImageSettled} onError={onImageSettled} />
      </View>
    </View>;
  }
  return (
    <View style={cardStyle}>
      <Svg width={CARD_W} height={cardHeight} style={StyleSheet.absoluteFill}>
        <Defs>
          <ClipPath id={clipKey}><Path d={cardClip(foldL, foldR, cardHeight)} /></ClipPath>
          <LinearGradient id={'face' + hue} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={h.face[0]} /><Stop offset="1" stopColor={h.face[1]} /></LinearGradient>
        </Defs>
        <G clipPath={`url(#${clipKey})`}>
          {/* OpenAI Codex, 2026-11-21: real PDF pages keep their own aspect ratio; unused width stays transparent. */}
          {!page && <Rect width={CARD_W} height={cardHeight} fill={`url(#face${hue})`} />}
          {page && box && <SvgImage href={{ uri: page.uri }} x={box.x} y={box.y} width={box.width} height={box.height} preserveAspectRatio="none" />}
          {!page && <Rect x={0} y={0} width={CARD_W} height={1} fill="rgba(255, 255, 255, 0.2)" />}
        </G>
      </Svg>
      {!page && (
        <View style={styles.standIn} pointerEvents="none">
          <Txt verbatim numberOfLines={1} style={styles.over}>{deckTitle}</Txt>
          <Txt verbatim numberOfLines={2} style={styles.title}>{title}</Txt>
          <View style={styles.rule} />
          {points.length ? (
            <View style={{ gap: 5, marginTop: 2 }}>
              {points.slice(0, cardHeight < CARD_H ? 3 : 4).map(p => (
                <View key={p} style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={styles.dot} /><Txt verbatim numberOfLines={cardHeight < CARD_H ? 1 : 2} style={styles.bullet}>{p}</Txt>
                </View>
              ))}
            </View>
          ) : (
            <View style={{ gap: 9, marginTop: 8 }}>
              {[0.78, 0.64, 0.5].map(w => <View key={w} style={[styles.bar, { width: `${w * 100}%` }]} />)}
            </View>
          )}
          <Txt style={[styles.num, { right: foldR ? 44 : 16 }]}>{num}</Txt>
        </View>
      )}
      {foldL && (
        <View pointerEvents="none" style={[styles.flap, { left: 0, filter: [{ dropShadow: { offsetX: 2, offsetY: -1, standardDeviation: 2, color: 'rgba(0, 0, 40, 0.35)' } }] }]}>
          <Svg width={FOLD} height={FOLD} viewBox="0 0 34 34">
            <Defs><LinearGradient id="gFlapL" x1="1" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" /><Stop offset="0.3" stopColor="#E8ECF7" /><Stop offset="0.52" stopColor="#B9C4E0" /></LinearGradient></Defs>
            <Path d={FLAP_L} fill="url(#gFlapL)" />
          </Svg>
        </View>
      )}
      {foldR && (
        <View pointerEvents="none" style={[styles.flap, { right: 0, filter: [{ dropShadow: { offsetX: -2, offsetY: -1, standardDeviation: 2, color: 'rgba(0, 0, 40, 0.35)' } }] }]}>
          <Svg width={FOLD} height={FOLD} viewBox="0 0 34 34">
            <Defs><LinearGradient id="gFlapR" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FFFFFF" /><Stop offset="0.3" stopColor="#E8ECF7" /><Stop offset="0.52" stopColor="#B9C4E0" /></LinearGradient></Defs>
            <Path d={FLAP_R} fill="url(#gFlapR)" />
          </Svg>
        </View>
      )}
    </View>
  );
});

type PreviewBitmap = { uri: string; id: number };

function LandscapePdfPreview({ uri, title, width, height, radius, onImageSettled }: {
  uri: string; title: string; width: number; height: number; radius: number; onImageSettled?: () => void;
}) {
  const [preview, setPreview] = useState<{ request: PreviewBitmap; displayed: PreviewBitmap | null; failed: boolean }>(
    () => ({ request: { uri, id: 0 }, displayed: null, failed: false }),
  );
  const { request, displayed, failed } = preview;
  if (request.uri !== uri) {
    setPreview({ request: { uri, id: request.id + 1 }, displayed, failed: false });
  }
  const waiting = !failed && displayed?.uri !== request.uri;
  const expected = useRef<PreviewBitmap | null>(null);
  useLayoutEffect(() => {
    expected.current = waiting ? request : null;
    return () => { expected.current = null; };
  }, [request, waiting]);
  const settle = (bitmap: PreviewBitmap, loaded: boolean) => {
    if (expected.current !== bitmap) return;
    expected.current = null;
    setPreview(current => current.request === bitmap
      ? { request: bitmap, displayed: loaded ? bitmap : null, failed: !loaded }
      : current);
    onImageSettled?.();
  };
  // Keep the loaded native view mounted as its successor decodes, then promote the successor in place.
  return <View style={{ width, height, borderRadius: radius, overflow: 'hidden', backgroundColor: '#000000' }}>
    {[displayed, waiting ? request : null].map(bitmap => bitmap && <Image key={bitmap.id}
      source={{ uri: bitmap.uri }} resizeMode="contain" fadeDuration={0}
      style={[StyleSheet.absoluteFill, bitmap === request && waiting && styles.pendingBitmap]}
      onLoad={() => settle(bitmap, true)} onError={() => settle(bitmap, false)} />)}
    {failed && <Txt verbatim numberOfLines={2} style={styles.unavailableBitmap}>{title}</Txt>}
  </View>;
}

/** Small slide preview (Review 104×58, Q&A 220×124). */
export function MiniSlide({ hue, page, title, width, height, radius, num, onImageSettled, keepPdfWhileLoading }: {
  hue: HueName; page?: PageImage; title: string; width: number; height: number; radius: number; num?: number;
  onImageSettled?: () => void; keepPdfWhileLoading?: boolean;
}) {
  if (page && keepPdfWhileLoading) {
    return <LandscapePdfPreview uri={page.uri} title={title} width={width} height={height} radius={radius} onImageSettled={onImageSettled} />;
  }
  const h = HUES[hue];
  const big = width > 150;
  return (
    <View style={{ width, height, borderRadius: radius, overflow: 'hidden', boxShadow: `0px ${big ? 16 : 8}px ${big ? 30 : 16}px ${h.glow}` }}>
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
        <Defs><LinearGradient id={'mini' + hue} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={h.face[0]} /><Stop offset="1" stopColor={h.face[1]} /></LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#mini${hue})`} />
      </Svg>
      {/* Build 102: decode the page at thumbnail size on Android instead of the full-size page image. */}
      {page ? <Image source={{ uri: page.uri }} resizeMode="contain" resizeMethod="resize" style={StyleSheet.absoluteFill} /> : (
        <View style={{ padding: big ? 12 : 7, paddingHorizontal: big ? 14 : 8, gap: big ? 6 : 4 }}>
          <Txt verbatim numberOfLines={1} style={{ fontFamily: F.display, fontSize: 13.5, color: '#FFFFFF' }}>{title}</Txt>
          <View style={{ width: big ? 24 : 14, height: big ? 3 : 2, borderRadius: 1, backgroundColor: 'rgba(255, 255, 255, 0.85)' }} />
          {(big ? [0.82, 0.66, 0.52] : [0.8, 0.62]).map((w, i) => (
            <View key={w} style={{ width: `${w * 100}%`, height: big ? 5 : 3, marginTop: big && i === 0 ? 4 : 0, borderRadius: 3, backgroundColor: big ? 'rgba(255, 255, 255, 0.26)' : 'rgba(255, 255, 255, 0.3)' }} />
          ))}
          {big && num != null && <Txt style={{ position: 'absolute', right: 12, bottom: 9, fontFamily: F.semibold, fontSize: 13.5, color: 'rgba(255, 255, 255, 0.82)' }}>{num}</Txt>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: CARD_W, height: CARD_H, borderRadius: 18 },
  pdfClip: { ...StyleSheet.absoluteFill, borderRadius: 22, overflow: 'hidden' },
  pendingBitmap: { opacity: 0 },
  unavailableBitmap: { margin: 16, fontFamily: F.display, fontSize: 16, color: '#FFFFFF' },
  standIn: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, paddingVertical: 12, paddingHorizontal: 18, gap: 5 },
  over: { paddingRight: 24, fontFamily: F.bold, fontSize: 13.5, letterSpacing: 1, textTransform: 'uppercase', color: 'rgba(255, 255, 255, 0.75)' },
  title: { fontFamily: F.display, fontSize: 21, lineHeight: 23, letterSpacing: -0.4, color: '#FFFFFF', textShadowColor: 'rgba(0, 0, 0, 0.18)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  rule: { width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.85)' },
  dot: { width: 5, height: 5, marginTop: 5, borderRadius: 1.5, backgroundColor: '#FFFFFF' },
  bullet: { flex: 1, fontFamily: F.regular, fontSize: 13.5, lineHeight: 18, color: 'rgba(255, 255, 255, 0.94)' },
  bar: { height: 7, borderRadius: 4, backgroundColor: 'rgba(255, 255, 255, 0.24)' },
  num: { position: 'absolute', bottom: 12, fontFamily: F.semibold, fontSize: 13.5, color: 'rgba(255, 255, 255, 0.82)' },
  flap: { position: 'absolute', bottom: 0, width: FOLD, height: FOLD },
});
