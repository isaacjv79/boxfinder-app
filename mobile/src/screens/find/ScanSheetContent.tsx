import React, { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import {
  Lock,
  PackageOpen,
  Plus,
  ScanLine,
  SearchX,
  TriangleAlert,
  WifiOff,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { ContainerWithItems } from '../../types';
import { extractQrUuid } from '../../services/qr';
import { es } from '../../i18n/es';
import { boxColorName, useTheme, useThemedStyles, Theme } from '../../theme';
import { Button, Field, Text } from '../../ui';
import { splitPath } from '../boxes/boxTree';

const find = es.find;

const s = find.scan;

/** Lo que muestra la hoja del escáner. Una sola hoja que cambia de contenido. */
export type ScanSheetState =
  | { mode: 'manual'; submitting: boolean }
  | { mode: 'found'; container: ContainerWithItems }
  | { mode: 'notFound'; code: string }
  | { mode: 'forbidden'; code: string }
  | { mode: 'network'; code: string; retrying: boolean }
  | { mode: 'error'; code: string; message: string; retrying: boolean }
  | { mode: 'invalid' };

export function sheetTitle(state: ScanSheetState): string {
  switch (state.mode) {
    case 'manual':
      return s.manualTitle;
    case 'found':
      return s.foundTitle;
    case 'notFound':
      return s.notFoundTitle;
    case 'forbidden':
      return s.forbiddenTitle;
    case 'network':
      return s.networkTitle;
    case 'error':
      return s.errorTitle;
    case 'invalid':
      return s.invalidTitle;
  }
}

/** Texto que se anuncia al lector de pantalla cuando llega el resultado. */
export function announcement(state: ScanSheetState): string | null {
  switch (state.mode) {
    case 'found': {
      const c = state.container;
      return s.foundA11y(c.name, boxColorName(c.color), itemCount(c));
    }
    case 'notFound':
      return `${s.notFoundTitle}. ${s.notFoundText}`;
    case 'forbidden':
      return `${s.forbiddenTitle}. ${s.forbiddenText}`;
    case 'network':
      return `${s.networkTitle}. ${s.networkText}`;
    case 'error':
      return `${s.errorTitle}. ${state.message}`;
    case 'invalid':
      return `${s.invalidTitle}. ${s.invalidText}`;
    default:
      return null;
  }
}

function itemCount(c: ContainerWithItems): number {
  return typeof c.itemCount === 'number' ? c.itemCount : c.items?.length ?? 0;
}

type Actions = {
  onOpen: (containerId: string) => void;
  onCreate: (code: string) => void;
  onRetry: (code: string) => void;
  onScanAnother: () => void;
  onManualSubmit: (code: string) => void;
};

export function ScanSheetContent({
  state,
  ...actions
}: { state: ScanSheetState } & Actions) {
  switch (state.mode) {
    case 'manual':
      return (
        <ManualEntry
          submitting={state.submitting}
          onSubmit={actions.onManualSubmit}
        />
      );
    case 'found':
      return (
        <Found
          container={state.container}
          onOpen={actions.onOpen}
          onScanAnother={actions.onScanAnother}
        />
      );
    case 'notFound':
      return (
        <Message
          icon={ScanLine}
          text={s.notFoundText}
          code={state.code}
          primary={{
            label: s.createWithLabel,
            icon: Plus,
            onPress: () => actions.onCreate(state.code),
          }}
          onScanAnother={actions.onScanAnother}
        />
      );
    case 'forbidden':
      return (
        <Message
          icon={Lock}
          text={s.forbiddenText}
          code={state.code}
          onScanAnother={actions.onScanAnother}
        />
      );
    case 'network':
      return (
        <Message
          icon={WifiOff}
          text={s.networkText}
          primary={{
            label: find.search.retry,
            onPress: () => actions.onRetry(state.code),
            loading: state.retrying,
          }}
          onScanAnother={actions.onScanAnother}
        />
      );
    case 'error':
      return (
        <Message
          icon={TriangleAlert}
          text={state.message}
          primary={{
            label: find.search.retry,
            onPress: () => actions.onRetry(state.code),
            loading: state.retrying,
          }}
          onScanAnother={actions.onScanAnother}
        />
      );
    case 'invalid':
      return (
        <Message
          icon={SearchX}
          text={s.invalidText}
          onScanAnother={actions.onScanAnother}
        />
      );
  }
}

function Found({
  container: c,
  onOpen,
  onScanAnother,
}: {
  container: ContainerWithItems;
  onOpen: (id: string) => void;
  onScanAnother: () => void;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const n = itemCount(c);
  const parents = splitPath(c.path).slice(0, -1);
  const parentPath = parents.length > 0 ? parents.join(' › ') : null;
  return (
    <View style={styles.body}>
      <View
        style={styles.box}
        accessible
        accessibilityLabel={s.foundA11y(c.name, boxColorName(c.color), n)}
      >
        <View
          style={[
            styles.tape,
            { backgroundColor: c.color || theme.colors.kraft },
          ]}
        />
        <View style={styles.boxText}>
          {/* Encima, solo si está dentro de otra caja: la ruta de sus padres. */}
          {parentPath ? (
            <Text variant="caption" color="inkMuted" numberOfLines={1}>
              {parentPath}
            </Text>
          ) : null}
          <Text variant="title" numberOfLines={2}>
            {c.name}
          </Text>
          <View style={styles.metaRow}>
            <Text variant="mono" color="inkMuted">
              {es.common.place(c.row, c.column)}
            </Text>
            <View style={styles.dot} />
            <Text variant="mono" color="inkMuted">
              {s.items(n)}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.actions}>
        <Button
          label={s.open}
          icon={PackageOpen}
          onPress={() => onOpen(c.id)}
          fullWidth
        />
        <Button
          label={s.scanAnother}
          icon={ScanLine}
          variant="secondary"
          onPress={onScanAnother}
          fullWidth
        />
      </View>
    </View>
  );
}

function Message({
  icon: Icon,
  text,
  code,
  primary,
  onScanAnother,
}: {
  icon: LucideIcon;
  text: string;
  code?: string;
  primary?: {
    label: string;
    onPress: () => void;
    icon?: LucideIcon;
    loading?: boolean;
  };
  onScanAnother: () => void;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.body}>
      <View style={styles.messageRow}>
        <View style={styles.badge}>
          <Icon size={22} color={theme.colors.inkMuted} strokeWidth={1.75} />
        </View>
        <Text color="inkMuted" style={styles.messageText}>
          {text}
        </Text>
      </View>
      {code ? (
        <View style={styles.codeRow}>
          <Text variant="caption" color="inkMuted">
            {s.labelCode}
          </Text>
          <Text variant="mono" selectable numberOfLines={1}>
            {code}
          </Text>
        </View>
      ) : null}
      <View style={styles.actions}>
        {primary ? (
          <Button
            label={primary.label}
            icon={primary.icon}
            onPress={primary.onPress}
            loading={primary.loading}
            fullWidth
          />
        ) : null}
        <Button
          label={s.scanAnother}
          icon={ScanLine}
          variant={primary ? 'secondary' : 'primary'}
          onPress={onScanAnother}
          disabled={primary?.loading}
          fullWidth
        />
      </View>
    </View>
  );
}

function ManualEntry({
  submitting,
  onSubmit,
}: {
  submitting: boolean;
  onSubmit: (code: string) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const code = extractQrUuid(value);
    if (!code) {
      setError(s.manualInvalid);
      return;
    }
    Keyboard.dismiss();
    onSubmit(code);
  };

  // La hoja del kit ya esquiva el teclado.
  return (
    <View style={styles.body}>
      <Field
        label={s.manualField}
        placeholder={s.manualPlaceholder}
        hint={s.manualFieldHint}
        error={error}
        value={value}
        onChangeText={text => {
          setValue(text);
          if (error) {
            setError(null);
          }
        }}
        mono
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        returnKeyType="search"
        onSubmitEditing={submit}
        editable={!submitting}
      />
      <Button
        label={s.manualSubmit}
        onPress={submit}
        loading={submitting}
        disabled={value.trim().length === 0}
        fullWidth
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    body: { gap: t.space.xl, paddingTop: t.space.sm },
    box: {
      flexDirection: 'row',
      borderWidth: 1,
      borderColor: t.colors.line,
      borderRadius: t.radius.card,
      backgroundColor: t.colors.bg,
      overflow: 'hidden',
    },
    tape: { width: 10 },
    boxText: { flex: 1, padding: t.space.lg, gap: t.space.xs },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: t.space.sm,
      marginTop: t.space.xs,
    },
    dot: {
      width: 3,
      height: 3,
      borderRadius: 2,
      backgroundColor: t.colors.inkFaint,
    },
    actions: { gap: t.space.md },
    messageRow: { flexDirection: 'row', gap: t.space.lg, alignItems: 'center' },
    badge: {
      width: 48,
      height: 48,
      borderRadius: t.radius.control,
      borderWidth: 1,
      borderColor: t.colors.line,
      backgroundColor: t.colors.surfaceSunken,
      alignItems: 'center',
      justifyContent: 'center',
    },
    messageText: { flex: 1 },
    codeRow: {
      gap: t.space.xs,
      padding: t.space.md,
      borderRadius: t.radius.control,
      backgroundColor: t.colors.surfaceSunken,
    },
  });
