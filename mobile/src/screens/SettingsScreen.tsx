import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import {
  Info,
  LogOut,
  RefreshCw,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react-native';
import { TabNavigation } from '../navigation/types';
import { useStore } from '../store/useStore';
import { describeApiError } from '../services/errors';
import { es, t as common } from '../i18n/es';
import { Theme, useThemedStyles } from '../theme';
import {
  Button,
  Field,
  Header,
  Screen,
  Sheet,
  Text,
  useStagger,
  haptics,
  toast,
  useSyncStatus,
} from '../ui';
import { Avatar } from './people/Avatar';
import { ListRow, ListSection } from './people/ListGroup';
import { APP_BUILD, APP_VERSION } from './people/appVersion';

const people = es.people;

const t = people.profile;

export const SettingsScreen: React.FC = () => {
  const styles = useThemedStyles(makeStyles);
  const enter = useStagger();
  const navigation = useNavigation<TabNavigation<'Profile'>>();
  const user = useStore(s => s.user);
  const logout = useStore(s => s.logout);
  const deleteAccount = useStore(s => s.deleteAccount);
  const hasPendingSync = useStore(s => s.hasPendingSync);
  const syncPendingOperations = useStore(s => s.syncPendingOperations);
  const { kind, failed, pending, isOffline } = useSyncStatus();

  const [syncing, setSyncing] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const syncLabel =
    kind === 'failed'
      ? t.syncFailed(failed)
      : kind === 'offline'
      ? pending > 0
        ? t.syncOfflinePending(pending)
        : t.syncOffline
      : kind === 'pending'
      ? t.syncPending(pending)
      : kind === 'cached'
      ? t.syncCached
      : t.syncOk;

  const syncNow = useCallback(async () => {
    setSyncing(true);
    try {
      const result = await syncPendingOperations();
      toast.show(
        result.success > 0
          ? { message: t.syncDone(result.success), tone: 'success' }
          : { message: t.syncNothing },
      );
    } catch {
      toast.show({ message: t.syncError, tone: 'error' });
    } finally {
      setSyncing(false);
    }
  }, [syncPendingOperations]);

  const handleLogout = async () => {
    let hasPending = false;
    try {
      hasPending = await hasPendingSync();
    } catch {
      hasPending = false;
    }
    if (!hasPending) {
      await logout();
      return;
    }
    // Permitido: perder cambios sin sincronizar es irreversible.
    Alert.alert(t.logoutTitle, t.logoutPendingMessage, [
      { text: common.common.cancel, style: 'cancel' },
      {
        text: t.logoutPendingConfirm,
        style: 'destructive',
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    // Permitido: borrar la cuenta es irreversible.
    Alert.alert(t.deleteTitle, t.deleteWarning, [
      { text: common.common.cancel, style: 'cancel' },
      {
        text: t.deleteContinue,
        style: 'destructive',
        onPress: () => {
          setPassword('');
          setDeleteError(null);
          setSheetOpen(true);
        },
      },
    ]);
  };

  const closeSheet = () => {
    if (isDeleting) {
      return;
    }
    setSheetOpen(false);
    setPassword('');
    setDeleteError(null);
  };

  const confirmDelete = async () => {
    if (!password) {
      haptics.warning();
      setDeleteError(t.passwordRequired);
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount(password);
      // Al borrar la cuenta la sesión se cierra y la app vuelve a Login.
    } catch (error) {
      haptics.warning();
      setDeleteError(describeApiError(error).message);
      setIsDeleting(false);
    }
  };

  const name = user?.name?.trim() || '';

  return (
    <Screen scroll contentStyle={styles.content}>
      <Header title={t.title} />

      <Animated.View entering={enter()} style={styles.profile}>
        <Avatar
          name={name || user?.email}
          accessibilityLabel={t.avatarLabel(name || user?.email || '')}
        />
        <View style={styles.profileText}>
          <Text variant="heading" numberOfLines={1}>
            {name}
          </Text>
          <Text color="inkMuted" numberOfLines={1}>
            {user?.email}
          </Text>
        </View>
      </Animated.View>

      <Animated.View entering={enter()}>
        <ListSection title={t.sectionTeams}>
          <ListRow
            icon={Users}
            label={t.teams}
            hint={t.teamsHint}
            chevron
            onPress={() => navigation.navigate('Teams')}
          />
        </ListSection>
      </Animated.View>

      <Animated.View entering={enter()}>
        <ListSection title={t.sectionSync}>
          <ListRow icon={Wifi} label={syncLabel} />
          <ListRow
            icon={RefreshCw}
            label={syncing ? t.syncing : t.syncNow}
            onPress={syncNow}
            disabled={syncing || isOffline}
          />
        </ListSection>
      </Animated.View>

      <Animated.View entering={enter()}>
        <ListSection title={t.sectionAccount}>
          <ListRow icon={LogOut} label={t.logout} onPress={handleLogout} />
          <ListRow
            icon={Trash2}
            label={t.deleteAccount}
            tone="danger"
            onPress={handleDeleteAccount}
            disabled={isDeleting}
          />
        </ListSection>
      </Animated.View>

      <Animated.View entering={enter()}>
        <ListSection title={t.sectionAbout} footer={t.aboutText}>
          <ListRow
            icon={Info}
            label={t.version}
            value={`${APP_VERSION} (${APP_BUILD})`}
            valueMono
          />
        </ListSection>
      </Animated.View>

      <Sheet visible={sheetOpen} onClose={closeSheet} title={t.deleteSheetTitle}>
        <View style={styles.sheetBody}>
          <Text color="inkMuted">{t.deleteSheetText}</Text>
          <Field
            label={t.password}
            value={password}
            onChangeText={text => {
              setPassword(text);
              setDeleteError(null);
            }}
            error={deleteError}
            secure
            autoFocus
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={confirmDelete}
            editable={!isDeleting}
          />
          <Button
            label={t.deleteConfirm}
            variant="danger"
            icon={Trash2}
            onPress={confirmDelete}
            loading={isDeleting}
            loadingLabel={t.deleting}
            fullWidth
          />
        </View>
      </Sheet>
    </Screen>
  );
};

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    content: { gap: theme.space.xxl, paddingBottom: theme.space.xxxl },
    profile: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space.lg,
    },
    profileText: { flex: 1, gap: 2 },
    sheetBody: { gap: theme.space.lg },
  });
