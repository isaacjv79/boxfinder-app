import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { X } from 'lucide-react-native';
import type { RootStackParamList } from '../navigation/types';
import type { CreateContainerDto } from '../types';
import { api } from '../services/api';
import { isTempId } from '../services/ids';
import { useStore } from '../store/useStore';
import { useThemedStyles, Theme } from '../theme';
import {
  Button,
  Header,
  HoldToConfirm,
  IconButton,
  Screen,
  Text,
  haptics,
  toast,
  useSyncStatus,
  errorText,
} from '../ui';
import { es, t } from '../i18n/es';
import { BoxForm, useBoxForm } from './boxes/BoxForm';

const tb = es.boxes;

type Props = NativeStackScreenProps<RootStackParamList, 'EditContainer'>;

/** Hoja «Editar caja»: mismos campos y paleta que «Nueva caja». */
export function EditContainerScreen({ navigation, route }: Props) {
  const styles = useThemedStyles(makeStyles);
  const { container } = route.params;
  const containers = useStore(s => s.containers);
  const loadContainers = useStore(s => s.loadContainers);
  const deleteContainer = useStore(s => s.deleteContainer);
  const { isOffline } = useSyncStatus();
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const originalColumn = container.column.toUpperCase();
  const form = useBoxForm({
    name: container.name,
    row: String(container.row),
    column: originalColumn,
    description: container.description ?? '',
    color: container.color ?? null,
    parentId: container.parentId,
  });

  // Mover de caja necesita red y que la caja ya exista en el servidor.
  const parentDisabledReason = isTempId(container.id)
    ? tb.form.parentTemp
    : isOffline
    ? tb.form.parentOffline
    : null;

  const handleSave = async () => {
    const row = form.validate();
    if (row === null || saving) {
      return;
    }
    const { values } = form;
    const data: Partial<CreateContainerDto> = {
      name: values.name.trim(),
      // Bug 1: '' (no undefined) para poder vaciar la descripción.
      description: values.description.trim(),
      column: values.column.toUpperCase(),
      row,
    };
    if (values.color) {
      data.color = values.color;
    }
    // Solo se envía si cambió: '' quita el padre (el servidor lo admite).
    if ((values.parentId ?? null) !== (container.parentId ?? null)) {
      data.parentId = values.parentId ?? '';
    }

    setSaving(true);
    try {
      await api.updateContainer(container.id, data);
      haptics.success();
      toast.show({
        message: isOffline ? tb.form.savedOffline : tb.form.saved,
        tone: isOffline ? 'neutral' : 'success',
      });
      loadContainers();
      navigation.goBack();
    } catch (error) {
      toast.show({
        message: errorText(tb.form.saveFailed, error),
        tone: 'error',
      });
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleting) {
      return;
    }
    setDeleting(true);
    try {
      await deleteContainer(container.id);
      toast.show({ message: tb.deleted(container.name), tone: 'neutral' });
      navigation.navigate('Main');
    } catch (error) {
      toast.show({
        message: errorText(tb.deleteFailed, error),
        tone: 'error',
      });
      setDeleting(false);
    }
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
          title={tb.form.editTitle}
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

        <BoxForm
          form={form}
          containers={containers}
          selfId={container.id}
          originalColor={container.color}
          originalColumn={originalColumn}
          parentDisabledReason={parentDisabledReason}
          parentFallbackName={container.parentName}
          editable={!saving && !deleting}
        />

        <Button
          label={tb.form.save}
          loadingLabel={tb.form.saving}
          loading={saving}
          disabled={deleting}
          onPress={handleSave}
          fullWidth
          style={styles.submit}
          testID="edit-container-submit"
        />

        <View style={styles.danger}>
          <Text variant="caption" color="inkMuted">
            {tb.deleteMessage(container.itemCount)}
          </Text>
          <HoldToConfirm
            label={tb.holdToDelete}
            onConfirm={handleDelete}
            disabled={saving || deleting}
          />
        </View>
      </Screen>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    fill: { flex: 1, backgroundColor: theme.colors.surface },
    content: { paddingBottom: theme.space.xxl, gap: theme.space.lg },
    submit: { marginTop: theme.space.sm },
    danger: {
      gap: theme.space.sm,
      marginTop: theme.space.lg,
      paddingTop: theme.space.xl,
      borderTopWidth: 1,
      borderTopColor: theme.colors.line,
    },
  });
