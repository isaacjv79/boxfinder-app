import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  AppState,
  Linking,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import {
  Camera,
  useCameraDevice,
  useCodeScanner,
} from 'react-native-vision-camera';
import {
  CameraOff,
  Flashlight,
  FlashlightOff,
  Keyboard as KeyboardIcon,
  ScanQrCode,
  X,
} from 'lucide-react-native';
import { RootNavigation } from '../navigation/types';
import { api } from '../services/api';
import { describeApiError } from '../services/errors';
import { extractQrUuid } from '../services/qr';
import { es } from '../i18n/es';
import { getTheme, motion, TOUCH_MIN } from '../theme';
import { Button, Sheet, Text, exitMs, haptics } from '../ui';
import { ScanFrame } from './find/ScanFrame';
import { ViewerButton } from './find/ViewerButton';
import {
  ScanSheetContent,
  ScanSheetState,
  announcement,
  sheetTitle,
} from './find/ScanSheetContent';

const find = es.find;

/** El visor es siempre oscuro, sea cual sea el tema del sistema. */
const dark = getTheme('dark');
const s = find.scan;

type PermissionState = 'checking' | 'granted' | 'denied';

/** Lo que tarda la hoja en salir antes de navegar (salida = 70 % de la entrada). */
const SHEET_EXIT_MS = exitMs(motion.sheet);

export const QRScannerScreen: React.FC = () => {
  const navigation = useNavigation<RootNavigation>();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const device = useCameraDevice('back');
  const [permission, setPermission] = useState<PermissionState>('checking');
  const [focused, setFocused] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [isProcessing, setIsProcessing] = useState(false);
  const [torch, setTorch] = useState(false);
  const [sheet, setSheet] = useState<ScanSheetState | null>(null);
  // Candado síncrono: el escáner dispara varias lecturas antes de re-renderizar.
  const scanLock = useRef(false);
  const mounted = useRef(true);
  // Ya se programó la salida (replace): bloquea un segundo toque rápido.
  const leaving = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const releaseLock = useCallback(() => {
    scanLock.current = false;
    setIsProcessing(false);
  }, []);

  // Revisa (y si no se ha decidido, pide) el permiso de cámara.
  const checkPermission = useCallback(async () => {
    let status = Camera.getCameraPermissionStatus();
    if (status === 'not-determined') {
      status = await Camera.requestCameraPermission();
    }
    setPermission(status === 'granted' ? 'granted' : 'denied');
  }, []);

  useEffect(() => {
    // Al volver de Ajustes la app regresa de segundo plano: se re-revisa.
    const sub = AppState.addEventListener('change', state => {
      setAppActive(state === 'active');
      if (state === 'active') {
        checkPermission();
      }
    });
    return () => sub.remove();
  }, [checkPermission]);

  // Activa la cámara y re-revisa el permiso al enfocar la pantalla.
  useFocusEffect(
    useCallback(() => {
      checkPermission();
      setFocused(true);
      leaving.current = false;
      releaseLock();
      return () => {
        setFocused(false);
        setTorch(false);
      };
    }, [checkPermission, releaseLock]),
  );

  /** Muestra un resultado en la hoja y lo anuncia al lector de pantalla. */
  const showResult = useCallback((next: ScanSheetState) => {
    if (!mounted.current) {
      return;
    }
    setIsProcessing(false);
    setSheet(next);
    const message = announcement(next);
    if (message) {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, []);

  // Mapeo de errores igual que antes: 404 → crear caja, 403 → sin acceso,
  // red/timeout → sin conexión, resto → mensaje de la API. Con reintento.
  const handleQRCode = useCallback(
    async (qrCode: string) => {
      try {
        const container = await api.getContainerByQr(qrCode);
        showResult({ mode: 'found', container });
      } catch (error) {
        const info = describeApiError(error);
        if (info.kind === 'notFound') {
          showResult({ mode: 'notFound', code: qrCode });
        } else if (info.kind === 'forbidden') {
          showResult({ mode: 'forbidden', code: qrCode });
        } else if (info.kind === 'network' || info.kind === 'timeout') {
          showResult({ mode: 'network', code: qrCode, retrying: false });
        } else {
          showResult({
            mode: 'error',
            code: qrCode,
            message: info.message,
            retrying: false,
          });
        }
      }
    },
    [showResult],
  );

  const codeScanner = useCodeScanner({
    codeTypes: ['qr'],
    onCodeScanned: codes => {
      if (scanLock.current || codes.length === 0) {
        return;
      }
      const raw = codes[0].value;
      if (!raw) {
        return;
      }
      scanLock.current = true;
      setIsProcessing(true);

      const qrCode = extractQrUuid(raw);
      if (!qrCode) {
        haptics.warning();
        showResult({ mode: 'invalid' });
        return;
      }
      haptics.success();
      handleQRCode(qrCode);
    },
  });

  /** «Escanear otra» o cerrar la hoja: suelta el candado y reanuda la cámara. */
  const scanAgain = useCallback(() => {
    setSheet(null);
    releaseLock();
  }, [releaseLock]);

  const openManual = () => {
    if (scanLock.current) {
      return;
    }
    setTorch(false);
    setSheet({ mode: 'manual', submitting: false });
  };

  const submitManual = (code: string) => {
    if (scanLock.current) {
      return;
    }
    scanLock.current = true;
    setSheet({ mode: 'manual', submitting: true });
    handleQRCode(code);
  };

  const retry = (code: string) => {
    setSheet(prev =>
      prev && (prev.mode === 'network' || prev.mode === 'error')
        ? { ...prev, retrying: true }
        : prev,
    );
    handleQRCode(code);
  };

  /** Cierra la hoja y, cuando ha salido, sustituye el visor por el destino. */
  const leaveTo = (go: () => void) => {
    if (leaving.current) {
      return;
    }
    leaving.current = true;
    setSheet(null);
    setTimeout(() => {
      if (!mounted.current) {
        return;
      }
      releaseLock();
      go();
    }, SHEET_EXIT_MS);
  };

  const openContainer = (containerId: string) =>
    leaveTo(() => navigation.replace('ContainerDetail', { containerId }));

  const createWithLabel = (pendingQrCode: string) =>
    leaveTo(() => navigation.replace('NewContainer', { pendingQrCode }));

  const close = () => navigation.goBack();

  const cameraActive =
    permission === 'granted' && focused && appActive && sheet === null;
  const locked = isProcessing || (sheet !== null && sheet.mode !== 'manual');

  const closeButton = (
    <ViewerButton
      icon={X}
      accessibilityLabel={s.close}
      onPress={close}
      size={44}
      style={[styles.close, { top: insets.top + dark.space.sm }]}
    />
  );

  const sheetView = (
    <Sheet
      visible={sheet !== null}
      onClose={scanAgain}
      title={sheet ? sheetTitle(sheet) : ''}
    >
      {sheet ? (
        <ScanSheetContent
          state={sheet}
          onOpen={openContainer}
          onCreate={createWithLabel}
          onRetry={retry}
          onScanAnother={scanAgain}
          onManualSubmit={submitManual}
        />
      ) : null}
    </Sheet>
  );

  if (permission !== 'granted' || !device) {
    const noCamera = permission === 'granted' && !device;
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <View
          style={[
            styles.centered,
            {
              paddingTop: insets.top + dark.space.huge,
              paddingBottom: insets.bottom + dark.space.xxl,
            },
          ]}
        >
          {permission === 'checking' ? (
            <View style={styles.checking} accessible accessibilityLabel={s.checkingPermission}>
              <ActivityIndicator color={dark.colors.inkMuted} />
            </View>
          ) : (
            <View style={styles.notice}>
              <View style={styles.badge}>
                <CameraOff
                  size={28}
                  color={dark.colors.inkMuted}
                  strokeWidth={1.75}
                />
              </View>
              <Text variant="title" style={styles.inkText}>
                {noCamera ? s.noCameraTitle : s.permissionTitle}
              </Text>
              <Text style={styles.mutedText}>
                {noCamera ? s.noCameraText : s.permissionText}
              </Text>
              <Button
                label={noCamera ? s.manualLabel : s.openSettings}
                icon={noCamera ? KeyboardIcon : undefined}
                onPress={noCamera ? openManual : () => Linking.openSettings()}
                style={styles.noticeAction}
              />
            </View>
          )}
        </View>
        {closeButton}
        {sheetView}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={cameraActive}
        codeScanner={codeScanner}
        torch={torch && device.hasTorch ? 'on' : 'off'}
      />

      <View
        style={[
          styles.overlay,
          {
            paddingTop: insets.top + dark.space.sm,
            paddingBottom: insets.bottom + dark.space.xxl,
          },
        ]}
        pointerEvents="box-none"
      >
        <View style={styles.topBar} pointerEvents="none">
          <View style={styles.titlePill}>
            <ScanQrCode
              size={18}
              color={dark.colors.ink}
              strokeWidth={1.75}
            />
            <Text variant="label" style={styles.inkText}>
              {s.title}
            </Text>
          </View>
        </View>

        <View style={styles.center} pointerEvents="none">
          <ScanFrame locked={locked} reduced={reduced} />
          <View
            style={styles.hintPill}
            accessibilityLiveRegion="polite"
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color={dark.colors.ink} />
            ) : null}
            <Text variant="label" style={styles.inkText}>
              {isProcessing ? s.looking : s.aim}
            </Text>
          </View>
        </View>

        <View style={styles.bottomBar}>
          {device.hasTorch ? (
            <ViewerButton
              icon={torch ? FlashlightOff : Flashlight}
              accessibilityLabel={torch ? s.torchOff : s.torchOn}
              onPress={() => setTorch(v => !v)}
              caption={s.torchLabel}
              active={torch}
            />
          ) : null}
          <ViewerButton
            icon={KeyboardIcon}
            accessibilityLabel={s.manualLabel}
            accessibilityHint={s.manualHint}
            onPress={openManual}
            caption={s.manualLabel}
          />
        </View>
      </View>

      {closeButton}
      {sheetView}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: dark.colors.bg },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
  },
  topBar: { alignItems: 'center', minHeight: TOUCH_MIN, justifyContent: 'center' },
  titlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: dark.space.sm,
    paddingHorizontal: dark.space.md,
    paddingVertical: dark.space.sm,
    borderRadius: dark.radius.pill,
    backgroundColor: dark.colors.scrim,
  },
  center: { alignItems: 'center', gap: dark.space.xxl },
  hintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: dark.space.sm,
    paddingHorizontal: dark.space.lg,
    paddingVertical: dark.space.sm,
    borderRadius: dark.radius.pill,
    backgroundColor: dark.colors.scrim,
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: dark.space.huge,
  },
  close: { position: 'absolute', left: dark.space.lg },
  centered: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: dark.space.screen,
  },
  checking: { alignItems: 'center' },
  notice: { gap: dark.space.md },
  badge: {
    width: 64,
    height: 64,
    borderRadius: dark.radius.card,
    borderWidth: 1,
    borderColor: dark.colors.line,
    backgroundColor: dark.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: dark.space.sm,
  },
  noticeAction: { alignSelf: 'flex-start', marginTop: dark.space.lg },
  inkText: { color: dark.colors.ink },
  mutedText: { color: dark.colors.inkMuted },
});
