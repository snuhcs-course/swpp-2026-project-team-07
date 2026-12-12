// Claude (Anthropic), 2026-12-12: the water drop's edge as a native view (Android). See OutloudWaterModule.kt.
import { requireNativeViewManager, requireOptionalNativeModule } from 'expo-modules-core';
import type { ComponentType } from 'react';
import type { ViewProps } from 'react-native';

export type WaterEdgeProps = ViewProps & { ox: number; oy: number; r?: number; amp?: number; ph?: number; fill: number };

/** The native edge view, or null where it is not built in (plain Node tests, iOS, web). */
export const WaterEdgeView: ComponentType<WaterEdgeProps> | null =
  requireOptionalNativeModule('OutloudWater') ? requireNativeViewManager<WaterEdgeProps>('OutloudWater') : null;
