import Svg, { Circle } from 'react-native-svg';
import { StyleSheet, Text, View } from 'react-native';

import { formatMoney } from '@/src/domain/money';
import { t } from '@/src/i18n';

interface Slice { color: string; value: number }

export function DonutChart({ slices, total }: { slices: Slice[]; total: number }): React.JSX.Element {
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;
  return (
    <View style={styles.wrap} accessibilityLabel={t('home.monthTotal', { amount: formatMoney(total) })}>
      <Svg width={132} height={132} viewBox="0 0 120 120">
        <Circle cx="60" cy="60" r={radius} stroke="#E5E7EB" strokeWidth="14" fill="none" />
        {total > 0 && slices.filter((item) => item.value > 0).map((slice, index) => {
          const ratio = slice.value / total;
          const dash = ratio * circumference;
          const rotation = -90 + cumulative * 360;
          cumulative += ratio;
          return (
            <Circle
              key={`${slice.color}-${index}`}
              cx="60" cy="60" r={radius} fill="none" stroke={slice.color} strokeWidth="14"
              strokeDasharray={`${dash} ${circumference - dash}`}
              rotation={rotation} origin="60, 60" strokeLinecap="butt"
            />
          );
        })}
      </Svg>
      <View style={styles.label} pointerEvents="none">
        <Text style={styles.caption}>{t('home.total')}</Text>
        <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit>{formatMoney(total)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: 132, height: 132, alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', width: 86, alignItems: 'center' },
  caption: { fontSize: 11, color: '#6B7280' },
  total: { fontSize: 15, fontWeight: '800', color: '#111827', maxWidth: 84 },
});

