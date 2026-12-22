import { View } from 'react-native';
import { types, type Fields } from '@/events/model';
import { Button, s } from './ui';

export function Types({ value, onChange, disabled }: {
  value: Fields['tipo']; onChange: (type: Fields['tipo']) => void; disabled?: boolean;
}) {
  return <View style={s.inline}>
    {(Object.keys(types) as (keyof typeof types)[]).map(type => (
      <Button key={type} label={types[type]} disabled={disabled} selected={type === value}
        tone={type === value ? 'primary' : 'secondary'} onPress={() => onChange(type === value ? null : type)} />
    ))}
  </View>;
}
