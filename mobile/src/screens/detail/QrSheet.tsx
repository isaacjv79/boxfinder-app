import React from 'react';
import { Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { CloudUpload, Share2 } from 'lucide-react-native';
import { Theme, getTheme, useThemedStyles } from '../../theme';
import { Button, Notice, Sheet, Text, toast } from '../../ui';
import { es } from '../../i18n/es';

const detail = es.detail;

// El código se imprime y se escanea: siempre tinta sobre papel claro, también
// en modo oscuro (los lectores fallan con QR invertidos).
const PRINT = getTheme('light').colors;

type Props = {
  visible: boolean;
  onClose: () => void;
  name: string;
  qrCode: string;
  /** Caja creada sin conexión: el QR aún no existe en el servidor. */
  pending: boolean;
};

export function QrSheet({ visible, onClose, name, qrCode, pending }: Props) {
  const styles = useThemedStyles(makeStyles);
  const { width } = useWindowDimensions();
  const size = Math.min(width - 120, 240);

  const share = async () => {
    try {
      await Share.share({ message: detail.qr.shareMessage(name, qrCode) });
    } catch {
      toast.show({ message: detail.qr.shareFailed, tone: 'error' });
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={detail.qr.title}>
      {pending ? (
        <Notice
          icon={CloudUpload}
          title={detail.qr.pendingTitle}
          message={detail.qr.pendingMessage}
          style={styles.pending}
        />
      ) : (
        <View style={styles.wrap}>
          <View
            style={styles.plate}
            accessible
            accessibilityRole="image"
            accessibilityLabel={detail.qr.imageA11y(name)}
          >
            <QRCode
              value={qrCode}
              size={size}
              backgroundColor={PRINT.surface}
              color={PRINT.ink}
            />
          </View>
          <Text variant="mono" color="inkMuted" align="center" selectable>
            {qrCode}
          </Text>
          <Text variant="caption" color="inkMuted" align="center">
            {detail.qr.hint}
          </Text>
          <Button
            label={detail.qr.share}
            icon={Share2}
            variant="secondary"
            onPress={share}
            fullWidth
          />
        </View>
      )}
    </Sheet>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { alignItems: 'center', gap: t.space.md, paddingBottom: t.space.sm },
    plate: {
      padding: t.space.lg,
      borderRadius: t.radius.card,
      backgroundColor: PRINT.surface,
      borderWidth: 1,
      borderColor: PRINT.line,
    },
    pending: { marginBottom: t.space.sm },
  });
