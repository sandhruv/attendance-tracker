import React from 'react';
import {Text, View} from 'react-native';
import {BarChart, LineChart, PieChart} from 'react-native-gifted-charts';

import {COLORS, styles} from '../theme';

export type ChartPoint = {label: string; value: number};

const axisText = {color: COLORS.secondary, fontSize: 10, fontWeight: '600' as const};

export function ChartCard({
  title,
  subtitle,
  children,
  legend,
}: {
  title: string;
  subtitle?: string;
  children: React.JSX.Element;
  legend?: {label: string; color: string}[];
}): React.JSX.Element {
  return (
    <View style={styles.card}>
      <Text style={styles.chartTitle}>{title}</Text>
      {subtitle ? <Text style={styles.chartSubtitle}>{subtitle}</Text> : null}
      {children}
      {legend && legend.length ? (
        <View style={styles.chartLegend}>
          {legend.map(item => (
            <View key={item.label} style={styles.chartLegendItem}>
              <View style={[styles.chartLegendDot, {backgroundColor: item.color}]} />
              <Text style={styles.chartLegendText}>{item.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function BarSeries({
  data,
  height = 150,
  color = COLORS.primary,
  suffix = '',
  maxValue,
}: {
  data: ChartPoint[];
  height?: number;
  color?: string;
  suffix?: string;
  maxValue?: number;
}): React.JSX.Element | null {
  if (!data.length) {
    return null;
  }
  const computedMax = Math.max(...data.map(point => point.value), 1);
  return (
    <BarChart
      data={data.map(point => ({
        ...point,
        frontColor: color,
        topLabelComponent: () => <Text style={styles.chartValue}>{point.value}{suffix}</Text>,
      }))}
      barWidth={data.length > 10 ? 12 : 20}
      spacing={data.length > 10 ? 6 : 14}
      barBorderRadius={6}
      height={height}
      maxValue={maxValue ?? computedMax}
      noOfSections={3}
      isAnimated
      animationDuration={450}
      hideRules
      xAxisColor={COLORS.border}
      yAxisColor="transparent"
      yAxisTextStyle={axisText}
      xAxisLabelTextStyle={axisText}
      labelWidth={34}
    />
  );
}

export function LineSeries({
  data,
  height = 150,
  color = COLORS.primary,
}: {
  data: ChartPoint[];
  height?: number;
  color?: string;
}): React.JSX.Element | null {
  if (!data.length) {
    return null;
  }
  const computedMax = Math.max(...data.map(point => point.value), 1);
  return (
    <LineChart
      data={data.map(point => ({...point, dataPointColor: color}))}
      height={height}
      thickness={3}
      color={color}
      dataPointsColor={color}
      dataPointsRadius={4}
      maxValue={computedMax}
      noOfSections={3}
      isAnimated
      animationDuration={450}
      hideRules
      xAxisColor={COLORS.border}
      yAxisColor="transparent"
      yAxisTextStyle={axisText}
      xAxisLabelTextStyle={axisText}
      startFillColor={color}
      endFillColor={COLORS.card}
    />
  );
}

export function DonutSeries({
  segments,
  centerLabel,
  centerValue,
  size = 160,
}: {
  segments: {value: number; color: string; label: string}[];
  centerLabel?: string;
  centerValue?: string;
  size?: number;
}): React.JSX.Element | null {
  const visible = segments.filter(segment => segment.value > 0);
  if (!visible.length) {
    return null;
  }
  return (
    <View style={{alignItems: 'center'}}>
      <PieChart
        data={visible.map(segment => ({value: segment.value, color: segment.color, textColor: segment.color, text: ''}))}
        donut
        radius={size / 2}
        innerRadius={size / 2 - 18}
        innerCircleColor={COLORS.card}
        strokeWidth={2}
        showText={false}
        isAnimated
        animationDuration={500}
        centerLabelComponent={
          centerLabel || centerValue
            ? () => (
                <View style={{alignItems: 'center'}}>
                  {centerValue ? <Text style={[styles.statNumber, {fontSize: 26}]}>{centerValue}</Text> : null}
                  {centerLabel ? <Text style={styles.statLabel}>{centerLabel}</Text> : null}
                </View>
              )
            : undefined
        }
      />
    </View>
  );
}
