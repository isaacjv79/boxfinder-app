import React, { useCallback, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import {
  ChevronRight,
  CircleAlert,
  Plus,
  Users,
} from 'lucide-react-native';
import { Team } from '../types';
import { RootNavigation } from '../navigation/types';
import { api } from '../services/api';
import { describeApiError } from '../services/errors';
import { useStore } from '../store/useStore';
import { es, t as common } from '../i18n/es';
import { Theme, useTheme, useThemedStyles } from '../theme';
import {
  Button,
  Chip,
  EmptyState,
  Field,
  Header,
  OfflineNote,
  IconButton,
  Pressable,
  Screen,
  Sheet,
  Skeleton,
  Text,
  useStagger,
  haptics,
  toast,
  useSyncStatus,
  errorText,
  joinError,
} from '../ui';
import { Avatar } from './people/Avatar';

const people = es.people;

const t = people.teams;

export const TeamsScreen: React.FC = () => {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const navigation = useNavigation<RootNavigation>();
  const userId = useStore(s => s.user?.id);
  const { isOffline } = useSyncStatus();

  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const hasDataRef = useRef(false);
  const firstLoadRef = useRef(true);
  const enter = useStagger({ active: firstLoadRef, cap: 8 });

  const load = useCallback(async () => {
    try {
      const data = await api.getTeams();
      hasDataRef.current = true;
      setTeams(data);
      setError(null);
    } catch (err) {
      const message = describeApiError(err).message;
      setError(message);
      if (hasDataRef.current) {
        toast.show({
          message: joinError(people.borrowed.refreshError, message),
          tone: 'warning',
        });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  React.useEffect(() => {
    if (!loading) {
      firstLoadRef.current = false;
    }
  }, [loading]);

  const handleRefresh = () => {
    setRefreshing(true);
    load();
  };

  const openSheet = () => {
    setName('');
    setNameError(null);
    setSheetOpen(true);
  };

  const closeSheet = () => {
    if (creating) {
      return;
    }
    setSheetOpen(false);
  };

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      haptics.warning();
      setNameError(t.nameRequired);
      return;
    }
    setCreating(true);
    setNameError(null);
    try {
      await api.createTeam(trimmed);
      haptics.success();
      setSheetOpen(false);
      toast.show({ message: t.createdToast(trimmed), tone: 'success' });
      load();
    } catch (err) {
      haptics.warning();
      setNameError(errorText(t.createError, err));
    } finally {
      setCreating(false);
    }
  };


  const renderBody = () => {
    if (loading) {
      return (
        <View style={styles.skeletons}>
          <Skeleton height={76} radius={theme.radius.card} />
          <Skeleton height={76} radius={theme.radius.card} />
          <Skeleton height={76} radius={theme.radius.card} />
        </View>
      );
    }
    if (error && teams.length === 0) {
      return (
        <EmptyState
          icon={CircleAlert}
          title={t.errorTitle}
          message={error}
          action={{ label: common.common.retry, onPress: handleRefresh }}
        />
      );
    }
    if (teams.length === 0) {
      return (
        <EmptyState
          icon={Users}
          title={t.emptyTitle}
          message={t.emptyMessage}
          action={{ label: t.create, icon: Plus, onPress: openSheet }}
        />
      );
    }
    return (
      <>
        {isOffline ? (
          <OfflineNote message={t.needsNetwork} />
        ) : null}
        <View style={styles.list}>
          {teams.map((team, index) => {
            const isOwner = !!userId && team.ownerId === userId;
            return (
              <Animated.View
                key={team.id}
                entering={enter()}
                style={index > 0 ? styles.divider : undefined}
              >
                <Pressable
                  onPress={() =>
                    navigation.navigate('TeamDetail', { teamId: team.id })
                  }
                  pressScale={1}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.openTeam(team.name)}. ${t.members(
                    team.memberCount,
                  )}${isOwner ? `. ${t.youOwn}` : ''}`}
                  style={styles.row}
                >
                  <Avatar name={team.name} size={44} />
                  <View style={styles.rowText}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {team.name}
                    </Text>
                    <Text variant="label" color="inkMuted" numberOfLines={1}>
                      {t.members(team.memberCount)}
                      {!isOwner && team.ownerName
                        ? ` · ${t.createdBy(team.ownerName)}`
                        : ''}
                    </Text>
                  </View>
                  {isOwner ? <Chip label={t.owner} /> : null}
                  <ChevronRight
                    size={20}
                    color={theme.colors.inkFaint}
                    strokeWidth={1.75}
                  />
                </Pressable>
              </Animated.View>
            );
          })}
        </View>
      </>
    );
  };

  return (
    <Screen
      scroll
      contentStyle={styles.content}
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.inkMuted}
          />
        ),
      }}
    >
      <Header
        title={t.title}
        subtitle={t.subtitle}
        back
        right={
          teams.length > 0 ? (
            <IconButton
              icon={Plus}
              accessibilityLabel={t.create}
              variant="tonal"
              onPress={openSheet}
            />
          ) : undefined
        }
      />
      {renderBody()}

      <Sheet visible={sheetOpen} onClose={closeSheet} title={t.createSheetTitle}>
        <View style={styles.sheetBody}>
          <Field
            label={t.nameLabel}
            placeholder={t.namePlaceholder}
            value={name}
            onChangeText={text => {
              setName(text);
              if (nameError) {
                setNameError(null);
              }
            }}
            error={nameError}
            autoFocus
            autoCapitalize="words"
            returnKeyType="done"
            onSubmitEditing={handleCreate}
            editable={!creating}
          />
          {isOffline ? (
            <Text variant="label" color="inkMuted">
              {t.needsNetwork}
            </Text>
          ) : null}
          <Button
            label={t.submitCreate}
            onPress={handleCreate}
            loading={creating}
            loadingLabel={t.creating}
            disabled={isOffline}
            fullWidth
          />
        </View>
      </Sheet>
    </Screen>
  );
};

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    content: { gap: theme.space.lg, paddingBottom: theme.space.xxxl, flexGrow: 1 },
    skeletons: { gap: theme.space.md },
    list: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.line,
      borderRadius: theme.radius.card,
      overflow: 'hidden',
    },
    divider: { borderTopWidth: 1, borderTopColor: theme.colors.line },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space.md,
      minHeight: 72,
      paddingHorizontal: theme.space.lg,
      paddingVertical: theme.space.md,
    },
    rowText: { flex: 1, gap: 2 },
    sheetBody: { gap: theme.space.lg },
  });
