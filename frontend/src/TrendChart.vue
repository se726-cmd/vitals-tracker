<script setup>
import { computed } from 'vue';
import { formatShortDate } from './reading-dates.js';

const props = defineProps({
  readings: {
    type: Array,
    default: () => [],
  },
});

const chart = computed(() => {
  const chronological = [...props.readings].sort(
    (a, b) => new Date(a.time_taken) - new Date(b.time_taken) || a.id - b.id,
  );

  if (!chronological.length) {
    return {
      points: [],
      systolicPoints: '',
      diastolicPoints: '',
      latest: null,
    };
  }

  const systolicValues = chronological.map((reading) => reading.systolic);
  const diastolicValues = chronological.map((reading) => reading.diastolic);
  const allValues = [...systolicValues, ...diastolicValues];
  const minValue = Math.min(...allValues);
  const maxValue = Math.max(...allValues);
  const padding = Math.max((maxValue - minValue) * 0.1, 1);
  const domainMin = minValue - padding;
  const domainMax = maxValue + padding;
  const plot = { left: 52, right: 620, top: 24, bottom: 168 };
  const valueToY = (value) =>
    plot.bottom - ((value - domainMin) / (domainMax - domainMin)) * (plot.bottom - plot.top);

  const points = chronological.map((reading, index) => {
    const x =
      chronological.length === 1
        ? (plot.left + plot.right) / 2
        : plot.left + (index / (chronological.length - 1)) * (plot.right - plot.left);

    return {
      x,
      systolicY: valueToY(reading.systolic),
      diastolicY: valueToY(reading.diastolic),
      time: reading.time_taken,
    };
  });
  return {
    points,
    systolicPoints: points.map(({ x, systolicY }) => `${x},${systolicY}`).join(' '),
    diastolicPoints: points.map(({ x, diastolicY }) => `${x},${diastolicY}`).join(' '),
    latest: points.at(-1),
    minValue,
    maxValue,
    systolicMin: Math.min(...systolicValues),
    systolicMax: Math.max(...systolicValues),
    diastolicMin: Math.min(...diastolicValues),
    diastolicMax: Math.max(...diastolicValues),
    startLabel: formatShortDate(points[0].time),
    endLabel: formatShortDate(points.at(-1).time),
  };
});
</script>

<template>
  <section class="trend-chart" aria-labelledby="blood-pressure-trend-title">
    <header class="trend-chart-header">
      <h3 id="blood-pressure-trend-title">Blood pressure trend</h3>
      <div class="trend-chart-legend" aria-label="Chart legend">
        <span><i class="trend-chart-swatch systolic-swatch"></i>Systolic</span>
        <span><i class="trend-chart-swatch diastolic-swatch"></i>Diastolic</span>
      </div>
    </header>

    <template v-if="chart.points.length">
      <div class="trend-chart-scroll">
        <svg
          class="trend-chart-svg"
          viewBox="0 0 640 214"
          role="img"
          aria-labelledby="blood-pressure-trend-title"
          aria-describedby="blood-pressure-trend-description"
        >
          <desc id="blood-pressure-trend-description">
            Systolic and diastolic blood pressure readings plotted from oldest to newest.
          </desc>
          <line class="trend-chart-gridline" x1="52" x2="620" y1="24" y2="24" />
          <line class="trend-chart-gridline" x1="52" x2="620" y1="168" y2="168" />
          <text class="trend-chart-axis-label" x="4" y="28">Max {{ chart.maxValue }}</text>
          <text class="trend-chart-axis-label" x="4" y="172">Min {{ chart.minValue }}</text>
          <polyline class="trend-chart-line systolic-line" :points="chart.systolicPoints" />
          <polyline class="trend-chart-line diastolic-line" :points="chart.diastolicPoints" />
          <circle
            v-if="chart.latest"
            class="trend-chart-latest systolic-latest"
            :cx="chart.latest.x"
            :cy="chart.latest.systolicY"
            r="4"
          />
          <circle
            v-if="chart.latest"
            class="trend-chart-latest diastolic-latest"
            :cx="chart.latest.x"
            :cy="chart.latest.diastolicY"
            r="4"
          />
          <text class="trend-chart-date" x="52" y="202">{{ chart.startLabel }}</text>
          <text class="trend-chart-date" x="620" y="202" text-anchor="end">{{ chart.endLabel }}</text>
        </svg>
      </div>

      <div class="trend-chart-range">
        <span>
          <i class="trend-chart-swatch systolic-swatch"></i>
          Systolic: min {{ chart.systolicMin }} · max {{ chart.systolicMax }} mmHg
        </span>
        <span>
          <i class="trend-chart-swatch diastolic-swatch"></i>
          Diastolic: min {{ chart.diastolicMin }} · max {{ chart.diastolicMax }} mmHg
        </span>
      </div>
    </template>
    <p v-else class="trend-chart-empty">No readings in this date range.</p>
  </section>
</template>

<style scoped>
.trend-chart {
  padding: 16px 20px 12px;
  border-bottom: 1px solid #f0f2ef;
}

.trend-chart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.trend-chart-header h3 {
  margin: 0;
  color: #536258;
  font-size: 12px;
  font-weight: 600;
}

.trend-chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  color: #89918b;
  font-size: 9px;
}

.trend-chart-legend span,
.trend-chart-range span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.trend-chart-swatch {
  display: inline-block;
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 50%;
}

.systolic-swatch {
  background: #be7269;
}

.diastolic-swatch {
  background: #4a806f;
}

.trend-chart-scroll {
  overflow-x: auto;
}

.trend-chart-svg {
  display: block;
  width: 100%;
  min-width: 430px;
  height: auto;
  overflow: visible;
}

.trend-chart-gridline {
  stroke: #edf0ed;
  stroke-width: 1;
}

.trend-chart-axis-label,
.trend-chart-date {
  fill: #9aa19b;
  font-size: 10px;
}

.trend-chart-line {
  fill: none;
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}

.systolic-line {
  stroke: #be7269;
}

.diastolic-line {
  stroke: #4a806f;
}

.trend-chart-latest {
  stroke: #fff;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}

.systolic-latest {
  fill: #be7269;
}

.diastolic-latest {
  fill: #4a806f;
}

.trend-chart-range {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-top: 3px;
  color: #89918b;
  font-size: 9px;
}

.trend-chart-empty {
  margin: 0;
  padding: 18px 0 8px;
  color: #929a94;
  font-size: 10px;
  text-align: center;
}

@media (max-width: 620px) {
  .trend-chart {
    padding: 14px 14px 11px;
  }
}
</style>
