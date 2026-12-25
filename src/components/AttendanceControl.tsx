import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { useIsFocused, useNavigation } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import QRCode from 'react-native-qrcode-svg';
import { explain } from '@/data/client';
import { listAttendance, markAttendanceManual, markAttendanceQr, myCredential, type AttendanceMark } from '@/data/attendance';
import { useQuery, useSubmit } from '@/hooks/useRequest';
import { Button, Field, focusAccessibility, Message, Request, s, Status, type FocusTarget } from './ui';

const dateTimeSantiago = new Intl.DateTimeFormat('es-CL', {
  timeZone: 'America/Santiago', dateStyle: 'medium', timeStyle: 'medium', hourCycle: 'h23',
});
const QR_CODE = /^AGU1:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function formatSantiago(value: string) {
  return dateTimeSantiago.format(new Date(value));
}

function useRefreshOnReturn(reload: () => void) {
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') reload();
    });
    return () => listener.remove();
  }, [focused, reload]);
  return focused;
}

type AttendanceScope = { key: string; offsets: number[] };

export function AttendanceControl({ eventId }: { eventId: string }) {
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const requestKey = JSON.stringify([eventId, search]);
  const [page, setPage] = useState<AttendanceScope>({ key: requestKey, offsets: [0] });
  const pageOffsets = page.key === requestKey ? page.offsets : [0];
  const offset = pageOffsets[pageOffsets.length - 1] ?? 0;
  const { data, pending, error, reload } = useQuery(useCallback(() => listAttendance(eventId, search, offset), [eventId, search, offset]));
  const rows = data?.filas ?? [];
  const focused = useRefreshOnReturn(reload);
  const navigation = useNavigation();
  const mark = useSubmit();
  const [, requestPermission, getPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [openingCamera, setOpeningCamera] = useState(false);
  const [scannerError, setScannerError] = useState<string>();
  const [markMessage, setMarkMessage] = useState<string>();
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string>();
  const [retryKind, setRetryKind] = useState<'qr' | 'manual'>();
  const [retryManualId, setRetryManualId] = useState<string>();
  const cameraOpenRef = useRef(false);
  const scanLock = useRef(true);
  const openingLock = useRef(false);
  const confirmationRef = useRef<FocusTarget>(null);
  const manualActionRefs = useRef(new Map<string, FocusTarget>());
  const focusedInscription = useRef<string | undefined>(undefined);
  const pendingFocus = useRef<'confirmation' | 'trigger' | undefined>(undefined);
  useEffect(() => {
    const target = pendingFocus.current === 'confirmation' ? confirmationRef.current
      : pendingFocus.current === 'trigger' ? manualActionRefs.current.get(focusedInscription.current ?? '') : undefined;
    if (!target) return;
    pendingFocus.current = undefined;
    focusAccessibility(target);
  }, [confirmingId]);
  useEffect(() => {
    if (!data) return;
    const now = Date.parse(data.ahora);
    const end = Date.parse(data.fin);
    if (!Number.isFinite(now) || !Number.isFinite(end)) return;
    const timer = setTimeout(() => {
      cameraOpenRef.current = false;
      scanLock.current = true;
      setCameraOpen(false);
      reload();
    }, Math.min(Math.max(0, end - now + 500), 2_147_483_647));
    return () => clearTimeout(timer);
  }, [data, reload]);

  const refreshRoster = useCallback(() => {
    setConfirmingId(undefined);
    setPage({ key: requestKey, offsets: [0] });
    reload();
  }, [reload, requestKey]);

  useEffect(() => navigation.addListener('blur', () => {
    cameraOpenRef.current = false;
    scanLock.current = true;
    setCameraOpen(false);
    setConfirmingId(undefined);
  }), [navigation]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      cameraOpenRef.current = false;
      scanLock.current = true;
      setCameraOpen(false);
    });
    return () => listener.remove();
  }, []);

  useEffect(() => () => {
    cameraOpenRef.current = false;
    scanLock.current = true;
  }, []);

  async function openScanner() {
    if (!focused || !data || error || openingLock.current || mark.pending) return;
    openingLock.current = true;
    setOpeningCamera(true);
    setScannerError(undefined);
    setMarkMessage(undefined);
    try {
      const currentPermission = await getPermission();
      if (!navigation.isFocused()) return;
      const nextPermission = currentPermission.granted || !currentPermission.canAskAgain
        ? currentPermission
        : await requestPermission();
      if (!nextPermission.granted) {
        setScannerError(nextPermission.canAskAgain
          ? 'Se necesita permiso de cámara para escanear. La lista y la marca manual siguen disponibles.'
          : 'El permiso de cámara está desactivado. Habilítalo en los ajustes del dispositivo; también puedes marcar manualmente.');
        return;
      }
      if (!navigation.isFocused()) return;
      scanLock.current = false;
      cameraOpenRef.current = true;
      setCameraOpen(true);
    } catch (error) {
      setScannerError(explain(error));
    } finally {
      openingLock.current = false;
      setOpeningCamera(false);
    }
  }

  function closeScanner() {
    cameraOpenRef.current = false;
    scanLock.current = true;
    setCameraOpen(false);
  }

  function showMarkResult(result: AttendanceMark) {
    const detail = result.resultado === 'registrada'
      ? `Asistencia registrada para ${result.nombre}.`
      : `La asistencia de ${result.nombre} ya estaba registrada.`;
    setMarkMessage(`${detail} ${formatSantiago(result.registrada_en)} · Hora de Santiago.`);
    setConfirmingId(undefined);
    setRetryKind(undefined);
    setRetryManualId(undefined);
    refreshRoster();
  }

  async function completeMark(action: () => Promise<AttendanceMark>) {
    try {
      showMarkResult(await action());
    } catch (reason) {
      if (explain(reason) === 'El control de asistencia está cerrado.') {
        setConfirmingId(undefined);
        setRetryKind(undefined);
        setRetryManualId(undefined);
        refreshRoster();
      }
      throw reason;
    }
  }

  async function markManual(inscripcionId: string) {
    if (!data || error || mark.pending) return;
    pendingFocus.current = undefined;
    closeScanner();
    setScannerError(undefined);
    setMarkMessage(undefined);
    setRetryKind('manual');
    setRetryManualId(inscripcionId);
    setMarkingId(inscripcionId);
    await mark.submit(() => completeMark(() => markAttendanceManual(eventId, inscripcionId)));
    setMarkingId(current => current === inscripcionId ? null : current);
  }

  function handleScan(code: string) {
    if (!navigation.isFocused() || !cameraOpenRef.current || scanLock.current) return;
    scanLock.current = true;
    cameraOpenRef.current = false;
    setCameraOpen(false);
    setScannerError(undefined);
    setMarkMessage(undefined);
    if (!QR_CODE.test(code)) {
      setScannerError('El código escaneado no es una credencial de asistencia válida para esta app.');
      return;
    }
    if (mark.pending) return;
    setRetryKind('qr');
    setRetryManualId(undefined);
    setMarkingId('qr');
    void mark.submit(() => completeMark(() => markAttendanceQr(eventId, code))).finally(() => setMarkingId(null));
  }

  function retryMark() {
    if (retryKind === 'manual' && retryManualId) {
      void markManual(retryManualId);
    } else if (retryKind === 'qr') {
      void openScanner();
    }
  }

  function applySearch() {
    const nextSearch = searchText.trim();
    setConfirmingId(undefined);
    setSearch(nextSearch);
    setPage({ key: JSON.stringify([eventId, nextSearch]), offsets: [0] });
    setMarkMessage(undefined);
  }

  function loadMore() {
    if (!data?.mas || pending || !data.filas.length) return;
    setConfirmingId(undefined);
    setPage({ key: requestKey, offsets: [...pageOffsets, offset + data.filas.length] });
  }

  function loadPrevious() {
    if (pageOffsets.length < 2) return;
    setConfirmingId(undefined);
    setPage({ key: requestKey, offsets: pageOffsets.slice(0, -1) });
  }

  return <View style={s.group}>
    <Text style={s.muted}>La lista muestra las inscripciones confirmadas. Puedes registrar asistencia con QR o manualmente.</Text>

    <View style={s.panel}>
      <Field label="Buscar inscrito" placeholder="Nombre" value={searchText} onChangeText={setSearchText}
        maxLength={80} returnKeyType="search" onSubmitEditing={applySearch} accessibilityHint="Escribe un nombre y pulsa Buscar." />
      <Button label="Buscar" icon="buscar" onPress={applySearch} busy={pending} />
      <Button label="Actualizar lista" icon="actualizar" tone="secondary" onPress={refreshRoster} busy={pending} />
    </View>

    <View style={s.panel}>
      <Button label="Escanear código QR" onPress={() => void openScanner()} busy={openingCamera || mark.pending}
        disabled={!data || !!error || mark.pending}
        accessibilityHint="Solicita permiso de cámara solo al tocar y abre el lector de códigos QR." />
      {scannerError && <Message>{scannerError}</Message>}
      {cameraOpen && <View style={s.group}>
        <CameraView accessibilityLabel="Vista de cámara para escanear el QR de asistencia" facing="back"
          style={{ width: '100%', height: 280, borderRadius: 14 }} barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={result => handleScan(result.data)}
          onMountError={() => {
            closeScanner();
            setScannerError('No se pudo iniciar la cámara. Puedes actualizar la lista o marcar asistencia manualmente.');
          }} />
        <Button label="Cerrar cámara" tone="secondary" onPress={closeScanner} />
      </View>}
    </View>

    {mark.error ? <View style={s.group}>
      <Message>{explain(mark.error)}</Message>
      {retryKind && <Button label={retryKind === 'manual' ? 'Reintentar marca manual' : 'Volver a escanear QR'}
        tone="secondary" onPress={retryMark} disabled={openingCamera} />}
      <Text style={s.muted}>También puedes actualizar la lista e intentar la marca manual.</Text>
    </View> : null}
    {markMessage && <Status style={s.body}>{markMessage}</Status>}

    {rows.length === 0
      ? <Request pending={pending} error={error} reload={reload}>
          {data ? <Text style={s.muted}>{search ? 'No hay inscripciones confirmadas que coincidan con la búsqueda.' : 'Todavía no hay inscripciones confirmadas.'}</Text> : null}
        </Request>
      : <View style={s.group}>
          {pending && <Status>Actualizando la lista…</Status>}
          {error ? <View style={s.group}>
            <Message>{explain(error)}</Message><Button label="Reintentar carga" tone="secondary" onPress={reload} />
          </View> : null}
          <Status style={s.label}>Personas cargadas: {rows.length}</Status>
          {rows.map(row => <View key={row.inscripcion_id} style={s.panel}>
            <Text accessibilityRole="header" style={s.heading}>{row.nombre}</Text>
            {row.registrada_en
              ? <Status style={s.body}>
                  Presente · {row.metodo === 'qr' ? 'QR' : 'Manual'} · {formatSantiago(row.registrada_en)} · Santiago
                </Status>
              : confirmingId === row.inscripcion_id
                ? <View style={s.group}>
                    <Text ref={confirmationRef} accessibilityRole="header" style={s.muted}>Confirma que esta persona está presente antes de guardar la marca.</Text>
                    <Button label="Confirmar asistencia manual" accessibilityLabel={`Confirmar asistencia manual para ${row.nombre}`}
                      onPress={() => void markManual(row.inscripcion_id)} busy={markingId === row.inscripcion_id} disabled={mark.pending || !!error} />
                    <Button label="Volver sin marcar" tone="secondary" onPress={() => {
                      pendingFocus.current = 'trigger'; setConfirmingId(undefined);
                    }} disabled={mark.pending} />
                  </View>
                : <>
                    <Text style={s.muted}>Pendiente</Text>
                    <Button ref={target => {
                      if (target) manualActionRefs.current.set(row.inscripcion_id, target);
                      else manualActionRefs.current.delete(row.inscripcion_id);
                    }} label="Marcar asistencia manual" accessibilityLabel={`Marcar asistencia manual para ${row.nombre}`}
                      onPress={() => {
                        focusedInscription.current = row.inscripcion_id;
                        pendingFocus.current = 'confirmation';
                        closeScanner(); setConfirmingId(row.inscripcion_id);
                      }} disabled={mark.pending || !!error}
                      accessibilityHint={`Confirma primero que ${row.nombre} está presente.`} />
                  </>}
          </View>)}
          {pageOffsets.length > 1 && <Button label="Página anterior" tone="secondary" onPress={loadPrevious} busy={pending} />}
          {data?.mas && <Button label="Página siguiente" tone="secondary" onPress={loadMore} busy={pending} />}
        </View>}
  </View>;
}

export function AttendanceCredential({ eventId }: { eventId: string }) {
  const query = useQuery(useCallback(() => myCredential(eventId), [eventId]));
  useRefreshOnReturn(query.reload);
  const credential = query.data;

  return <View style={s.group}>
    <Request pending={query.pending} error={query.error} reload={query.reload}>
      {credential ? (credential.resultado === 'disponible'
        ? <View style={s.panel}>
            <Text style={s.body}>Presenta este QR al organizador para registrar tu asistencia.</Text>
            <View accessible accessibilityRole="image" accessibilityLabel="Código QR personal de asistencia. Preséntalo al organizador." style={{ alignSelf: 'center', padding: 14, backgroundColor: '#FFFFFF', borderRadius: 12 }}>
              <QRCode value={credential.codigo} size={240} color="#14274D" backgroundColor="#FFFFFF" />
            </View>
            <View style={s.group}>
              <Text style={s.label}>Válido desde</Text>
              <Text style={s.body}>{formatSantiago(credential.valida_desde)} · Hora de Santiago</Text>
              <Text style={s.label}>Válido hasta</Text>
              <Text style={s.body}>{formatSantiago(credential.vence)} · Hora de Santiago</Text>
            </View>
          </View>
        : <View style={s.panel}>
            <Text accessibilityRole="header" style={s.heading} accessibilityLiveRegion="polite">Asistencia ya registrada</Text>
            <Text style={s.body}>
              {formatSantiago(credential.asistencia.registrada_en)} · Hora de Santiago · Método {credential.asistencia.metodo === 'qr' ? 'QR' : 'manual'}.
            </Text>
          </View>) : null}
    </Request>
  </View>;
}
