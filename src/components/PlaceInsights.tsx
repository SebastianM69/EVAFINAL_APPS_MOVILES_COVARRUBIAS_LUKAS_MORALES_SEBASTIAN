import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Message, Request, Status, s } from '@/components/ui';
import type { LocalDetail } from '@/data/events';
import { createPlaceQuery, PlaceApiError, placeClient, type PlaceInfo } from '@/data/places';
import { getSimilarEvents } from '@/data/recommendations';
import { useQuery } from '@/hooks/useRequest';

export function PlaceInsights({ userId, item }: { userId: string; item: LocalDetail }) {
  const router = useRouter();
  const query = createPlaceQuery(item);
  const [placeState, setPlaceState] = useState<{
    query: string;
    status: 'loading' | 'empty' | 'found' | 'error';
    places?: PlaceInfo[];
    source?: 'network' | 'cache' | 'empty';
    error?: string;
  }>();
  const currentPlace = placeState?.query === query ? placeState : undefined;
  const recommendations = useQuery(useCallback(
    () => getSimilarEvents(userId, item),
    [userId, item],
  ));

  async function lookupPlace() {
    if (query.length < 2) {
      setPlaceState({ query, status: 'empty', places: [] });
      return;
    }
    setPlaceState({ query, status: 'loading' });
    try {
      const result = await placeClient.lookup(query);
      setPlaceState({
        query,
        status: result.places.length ? 'found' : 'empty',
        places: result.places,
        source: result.source,
      });
    } catch (cause) {
      setPlaceState({
        query,
        status: 'error',
        error: cause instanceof PlaceApiError ? cause.message : 'No se pudo consultar la ubicación.',
      });
    }
  }

  return <View style={s.group}>
    <View style={s.panel}>
      <Text accessibilityRole="header" style={s.heading}>Información del lugar</Text>
      <Text style={s.muted}>La consulta manual envía solo la sede pública; nunca el título, descripción, UID ni el lugar de sala.</Text>
      <Button
        label={currentPlace?.status === 'loading' ? 'Consultando lugar…'
          : currentPlace?.status === 'error' || currentPlace?.status === 'empty' ? 'Reintentar búsqueda' : 'Consultar lugar'}
        tone="secondary"
        busy={currentPlace?.status === 'loading'}
        disabled={currentPlace?.status === 'loading' || query.length < 2}
        onPress={() => void lookupPlace()}
      />
      {query.length < 2 && <Status>La ficha no contiene una sede o lugar para buscar.</Status>}
      {currentPlace?.status === 'error' && <Message>{currentPlace.error}</Message>}
      {currentPlace?.status === 'empty' && <Status>No se encontraron lugares para esta sede.</Status>}
      {currentPlace?.status === 'found' && <Status>
        {(currentPlace.places?.length ?? 0) === 1 ? '1 lugar encontrado.' : `${currentPlace.places?.length ?? 0} lugares encontrados.`}
      </Status>}
      {currentPlace?.status === 'found' && currentPlace.places?.map(place => <View key={place.id} style={{ gap: 2 }}>
        <Text style={s.label}>{place.name}</Text>
        {!!(place.admin1 || place.country) && <Text style={s.muted}>{[place.admin1, place.country].filter(Boolean).join(', ')}</Text>}
        <Text style={s.muted}>{place.latitude.toFixed(5)}, {place.longitude.toFixed(5)}
          {place.timeZone ? ` · ${place.timeZone}` : ''}{place.featureCode ? ` · ${place.featureCode}` : ''}</Text>
      </View>)}
      {currentPlace?.status === 'found' && <Text style={s.muted}>
        Fuente: Open-Meteo / GeoNames, licencia CC BY 4.0. {currentPlace.source === 'cache' ? 'Resultado en caché local.' : ''}
      </Text>}
    </View>

    <View style={s.panel}>
      <Text accessibilityRole="header" style={s.heading}>Eventos similares</Text>
      <Text style={s.muted}>Sugerencias del catálogo por tipo y sede; no se envían a la API externa.</Text>
      <Request {...recommendations}>
        {recommendations.data?.length
          ? recommendations.data.map(event => <Button key={event.id}
            label={`${event.titulo} · ${event.sede ?? 'Sede no indicada'}`}
            tone="secondary"
            onPress={() => router.push({ pathname: '/eventos/[id]', params: { id: event.id } })} />)
          : <Text style={s.muted}>No hay eventos similares disponibles.</Text>}
      </Request>
    </View>
  </View>;
}
