import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { types, type Fields } from '@/events/model';
import { Button, s } from './ui';

export function Types({ value, onChange, disabled, error, ref }: {
  value: Fields['tipo']; onChange: (type: Fields['tipo']) => void; disabled?: boolean;
  error?: string; ref?: ComponentProps<typeof Button>['ref'];
}) {
  return <View style={s.inline}>
    {(Object.keys(types) as (keyof typeof types)[]).map((type, index) => (
      <Button key={type} ref={index === 0 ? ref : undefined} accessibilityHint={error}
        label={types[type]} disabled={disabled} selected={type === value}
        tone={type === value ? 'primary' : 'secondary'} onPress={() => onChange(type === value ? null : type)} />
    ))}
  </View>;
}
