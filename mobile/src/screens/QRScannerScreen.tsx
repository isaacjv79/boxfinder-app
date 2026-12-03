import React, {useState, useEffect, useCallback, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Linking,
  ActivityIndicator,
  AppState,
} from 'react-native';
import {useNavigation, useFocusEffect} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {
  Camera,
  useCameraDevice,
  useCodeScanner,
} from 'react-native-vision-camera';
import {RootStackParamList} from '../types';
import {api} from '../services/api';
import {describeApiError} from '../services/errors';
import {extractQrUuid} from '../services/qr';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

type PermissionState = 'checking' | 'granted' | 'denied';

export const QRScannerScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const [permission, setPermission] = useState<PermissionState>('checking');
  const [isActive, setIsActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const device = useCameraDevice('back');
  // Candado síncrono: el escáner dispara varias lecturas antes de re-renderizar.
  const scanLock = useRef(false);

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
    // Al volver de Ajustes la app regresa de segundo plano.
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        checkPermission();
      }
    });
    return () => sub.remove();
  }, [checkPermission]);

  // Activa la cámara y re-revisa el permiso al enfocar la pantalla
  useFocusEffect(
    useCallback(() => {
      checkPermission();
      setIsActive(true);
      releaseLock();
      return () => {
        setIsActive(false);
      };
    }, [checkPermission, releaseLock]),
  );

  const goCreateContainer = (qrCode: string) => {
    releaseLock();
    // Home recibe la etiqueta y abre el formulario de alta ya vinculado.
    (
      navigation as unknown as {
        navigate: (
          name: 'Main',
          params: {screen: 'Home'; params: {pendingQrCode: string}},
        ) => void;
      }
    ).navigate('Main', {screen: 'Home', params: {pendingQrCode: qrCode}});
  };

  const handleQRCode = async (qrCode: string) => {
    try {
      const container = await api.getContainerByQr(qrCode);
      releaseLock();
      navigation.navigate('ContainerDetail', {containerId: container.id});
    } catch (error) {
      const info = describeApiError(error);
      if (info.kind === 'notFound') {
        Alert.alert(
          'Etiqueta sin caja',
          'Esta etiqueta todavía no está vinculada a ninguna caja. ¿Quieres crear una caja con esta etiqueta?',
          [
            {text: 'Cancelar', style: 'cancel', onPress: releaseLock},
            {text: 'Crear caja', onPress: () => goCreateContainer(qrCode)},
          ],
          {cancelable: true, onDismiss: releaseLock},
        );
        return;
      }
      let title = 'Error';
      let message = info.message;
      if (info.kind === 'forbidden') {
        title = 'Sin acceso';
        message =
          'Esta caja pertenece a otro usuario o a un equipo al que no perteneces.';
      } else if (info.kind === 'network' || info.kind === 'timeout') {
        title = 'Sin conexión';
        message = 'Sin conexión o el servidor no responde. Intenta de nuevo.';
      }
      Alert.alert(title, message, [{text: 'OK', onPress: releaseLock}], {
        cancelable: true,
        onDismiss: releaseLock,
      });
    }
  };

  // Handle QR code scan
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
        Alert.alert(
          'Código no reconocido',
          'Este código no es una etiqueta de BoxFinder.',
          [{text: 'OK', onPress: releaseLock}],
          {cancelable: true, onDismiss: releaseLock},
        );
        return;
      }
      handleQRCode(qrCode);
    },
  });

  const openSettings = () => {
    Linking.openSettings();
  };

  // Loading state
  if (permission === 'checking') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#e94560" />
        <Text style={styles.loadingText}>Solicitando permisos...</Text>
      </View>
    );
  }

  // Permission denied
  if (permission === 'denied') {
    return (
      <View style={styles.centered}>
        <Text style={styles.permissionIcon}>📷</Text>
        <Text style={styles.permissionTitle}>Acceso a la cámara requerido</Text>
        <Text style={styles.permissionText}>
          BoxFinder necesita acceso a la cámara para escanear los códigos QR de
          tus cajas. Actívalo en Ajustes.
        </Text>
        <TouchableOpacity
          style={styles.settingsButton}
          onPress={openSettings}
          accessibilityRole="button">
          <Text style={styles.settingsButtonText}>Abrir Ajustes</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // No camera device
  if (!device) {
    return (
      <View style={styles.centered}>
        <Text style={styles.permissionIcon}>⚠️</Text>
        <Text style={styles.permissionTitle}>Cámara no disponible</Text>
        <Text style={styles.permissionText}>
          No se pudo acceder a la cámara del dispositivo.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={isActive && !isProcessing}
        codeScanner={codeScanner}
      />

      {/* Overlay */}
      <View style={styles.overlay}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Escanear QR</Text>
          <Text style={styles.headerSubtitle}>
            Apunta al código QR de la caja
          </Text>
        </View>

        {/* Scanner Frame */}
        <View style={styles.scannerFrame}>
          <View style={styles.cornerTL} />
          <View style={styles.cornerTR} />
          <View style={styles.cornerBL} />
          <View style={styles.cornerBR} />
        </View>

        {/* Processing indicator */}
        {isProcessing && (
          <View style={styles.processingOverlay}>
            <ActivityIndicator size="large" color="#e94560" />
            <Text style={styles.processingText}>Buscando caja...</Text>
          </View>
        )}

        {/* Bottom info */}
        <View style={styles.bottomInfo}>
          <Text style={styles.infoText}>
            Escanea el código QR de una caja para ver su contenido
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    padding: 40,
  },
  loadingText: {
    color: '#888',
    marginTop: 16,
    fontSize: 16,
  },
  permissionIcon: {
    fontSize: 60,
    marginBottom: 20,
  },
  permissionTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  permissionText: {
    color: '#888',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 30,
  },
  settingsButton: {
    backgroundColor: '#e94560',
    paddingHorizontal: 30,
    paddingVertical: 14,
    borderRadius: 12,
  },
  settingsButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
  },
  header: {
    paddingTop: 80,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: {width: 0, height: 1},
    textShadowRadius: 4,
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 16,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: {width: 0, height: 1},
    textShadowRadius: 4,
  },
  scannerFrame: {
    width: 250,
    height: 250,
    alignSelf: 'center',
    position: 'relative',
  },
  cornerTL: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 50,
    height: 50,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderColor: '#e94560',
    borderTopLeftRadius: 12,
  },
  cornerTR: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 50,
    height: 50,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderColor: '#e94560',
    borderTopRightRadius: 12,
  },
  cornerBL: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 50,
    height: 50,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderColor: '#e94560',
    borderBottomLeftRadius: 12,
  },
  cornerBR: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 50,
    height: 50,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderColor: '#e94560',
    borderBottomRightRadius: 12,
  },
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  processingText: {
    color: '#fff',
    fontSize: 16,
    marginTop: 16,
  },
  bottomInfo: {
    paddingBottom: 120,
    paddingHorizontal: 40,
    alignItems: 'center',
  },
  infoText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: {width: 0, height: 1},
    textShadowRadius: 4,
  },
});
