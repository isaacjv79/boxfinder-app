import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CircleAlert, QrCode, X } from 'lucide-react-native';
import type { RootStackParamList } from '../navigation/types';
import { useStore } from '../store/useStore';
import { describeApiError } from '../services/errors';
import { isTempId } from '../services/ids';
import { boxColors, useTheme, useThemedStyles, Theme } from '../theme';
import {
  Button,
  Header,
  IconButton,
  Screen,
  Text,
  haptics,
  toast,
} from '../ui';
import { es, t } from '../i18n/es';
import { BoxForm, useBoxForm } from './boxes/BoxForm';
import { FirstBoxSeal } from './boxes/FirstBoxSeal';

const tb = es.boxes;

type Props = NativeStackScreenProps<RootStackParamList, 'NewContainer'>;

/** Tiempo que se ve el sello de la primera caja antes de cerrar la hoja. */
const SEAL_MS = 1400;

/**
 * Hoja «Nueva caja» (antes un Modal dentro de Home). Recibe `pendingQrCode`
 * del escáner: la etiqueta se vincula a la caja; si ya está en uso (409) se
 * ofrece crearla sin etiqueta.
 */
export function NewContainerScreen({ navigation, route }: Props) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const containers = useStore(s => s.containers);
  const loadContainers = useStore(s => s.loadContainers);
  const addContainer = useStore(s => s.addContainer);
  const [qrCode, setQrCode] = useState<string | undefined>(
    route.params?.pendingQrCode,
  );
  const [qrConflict, setQrConflict] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sealName, setSealName] = useState<string | null>(null);
  // «Primera caja» solo si se CONFIRMÓ que no había ninguna: desde el escáner
  // se puede llegar sin que la lista se haya cargado (o con error al cargar).
  const isFirst = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const form = useBoxForm({
    name: '',
    row: '1',
    column: 'A',
    description: '',
    color: boxColors[0].hex,
    parentId: null,
  });

  useEffect(() => {
    let alive = true;
    // También alimenta el selector de caja padre.
    loadContainers().then(() => {
      const state = useStore.getState();
      if (alive && !state.containersError && !state.isOfflineData) {
        isFirst.current = state.containers.length === 0;
      }
    });
    return () => {
      alive = false;
    };
  }, [loadContainers]);

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  const submit = async (withoutQr = false) => {
    const row = form.validate();
    if (row === null || saving) {
      return;
    }
    const { values } = form;
    const name = values.name.trim();
    const code = withoutQr ? undefined : qrCode;
    setSaving(true);
    try {
      const created = await addContainer(
        name,
        row,
        values.column,
        values.description.trim() || undefined,
        values.color ?? undefined,
        values.parentId ?? undefined,
        undefined,
        code,
      );
      haptics.success();
      toast.show({
        message: isTempId(created.id)
          ? tb.form.createdOffline(name)
          : tb.form.created(name),
        tone: isTempId(created.id) ? 'neutral' : 'success',
      });
      if (isFirst.current) {
        isFirst.current = false;
        setSealName(name);
        timer.current = setTimeout(() => navigation.goBack(), SEAL_MS);
      } else {
        navigation.goBack();
      }
    } catch (error) {
      const info = describeApiError(error);
      if (info.kind === 'conflict' && code) {
        haptics.warning();
        setQrConflict(true);
      } else {
        toast.show({
          message: `${tb.form.createFailed}. ${info.message}`,
          tone: 'error',
        });
      }
      setSaving(false);
    }
  };

  const createWithoutQr = () => {
    setQrCode(undefined);
    setQrConflict(false);
    submit(true);
  };

  return (
    <View style={styles.fill}>
      <Screen
        scroll
        keyboard
        background="surface"
        edges={['bottom']}
        contentStyle={styles.content}
      >
        <Header
          title={tb.form.newTitle}
          size="compact"
          showStatus={false}
          right={
            <IconButton
              icon={X}
              accessibilityLabel={t.common.close}
              onPress={() => navigation.goBack()}
              variant="tonal"
              iconSize={20}
            />
          }
        />

        {qrCode && !qrConflict ? (
          <View style={styles.notice}>
            <QrCode size={20} color={theme.colors.ink} strokeWidth={1.75} />
            <View style={styles.noticeText}>
              <Text variant="label">{tb.form.qrLinked}</Text>
              <Text variant="mono" color="inkMuted" numberOfLines={1}>
                {qrCode}
              </Text>
            </View>
          </View>
        ) : null}

        {qrConflict ? (
          <View
            style={[styles.notice, styles.conflict]}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <CircleAlert
              size={20}
              color={theme.colors.danger}
              strokeWidth={1.75}
            />
            <View style={styles.noticeText}>
              <Text variant="bodyStrong">{tb.form.qrInUseTitle}</Text>
              <Text variant="label" color="inkMuted">
                {tb.form.qrInUseMessage}
              </Text>
              <Button
                label={tb.form.createWithoutQr}
                variant="secondary"
                size="sm"
                onPress={createWithoutQr}
                disabled={saving}
                style={styles.conflictAction}
              />
            </View>
          </View>
        ) : null}

        <BoxForm
          form={form}
          containers={containers}
          editable={!saving}
        />

        <Button
          label={tb.form.create}
          loadingLabel={tb.form.creating}
          loading={saving}
          onPress={() => submit()}
          fullWidth
          style={styles.submit}
          testID="new-container-submit"
        />
      </Screen>
      {sealName ? <FirstBoxSeal name={sealName} /> : null}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    fill: { flex: 1, backgroundColor: theme.colors.surface },
    content: { paddingBottom: theme.space.xxl, gap: theme.space.lg },
    notice: {
      flexDirection: 'row',
      gap: theme.space.md,
      padding: theme.space.md,
      borderRadius: theme.radius.control,
      borderWidth: 1,
      borderColor: theme.colors.line,
      backgroundColor: theme.colors.bg,
    },
    conflict: {
      borderColor: theme.colors.danger,
      backgroundColor: theme.colors.accentSoft,
    },
    noticeText: { flex: 1, gap: 2 },
    conflictAction: { alignSelf: 'flex-start', marginTop: theme.space.sm },
    submit: { marginTop: theme.space.sm },
  });
