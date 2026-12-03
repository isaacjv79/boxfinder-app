import React, { useCallback, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import {
  CircleAlert,
  Trash2,
  UserMinus,
  UserPlus,
} from 'lucide-react-native';
import { TeamMember, TeamWithMembers } from '../types';
import { RootNavigation, RootStackParamList } from '../navigation/types';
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
  HoldToConfirm,
  IconButton,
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
  isEmail,
} from '../ui';
import { Avatar } from './people/Avatar';
import { canDeleteTeam, canRemoveMember } from './people/teamPermissions';

const people = es.people;

const t = people.teamDetail;

const roleLabel = (role: string) =>
  role === 'admin'
    ? t.roleAdmin
    : role === 'viewer'
    ? t.roleViewer
    : t.roleMember;

const memberName = (m: TeamMember) =>
  m.userName?.trim() || m.userEmail || t.noName;

export const TeamDetailScreen: React.FC = () => {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const route = useRoute<RouteProp<RootStackParamList, 'TeamDetail'>>();
  const navigation = useNavigation<RootNavigation>();
  const { teamId } = route.params;
  const userId = useStore(s => s.user?.id);
  const { isOffline } = useSyncStatus();

  const [team, setTeam] = useState<TeamWithMembers | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [toRemove, setToRemove] = useState<TeamMember | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const hasDataRef = useRef(false);
  const firstLoadRef = useRef(true);
  const enter = useStagger({ active: firstLoadRef, cap: 8 });

  const load = useCallback(async () => {
    try {
      const data = await api.getTeam(teamId);
      hasDataRef.current = true;
      setTeam(data);
      setLoadError(null);
    } catch (error) {
      const message = describeApiError(error).message;
      setLoadError(message);
      // Con datos en pantalla se conservan y solo se avisa, sin bloquear.
      if (hasDataRef.current) {
        toast.show({
          message: joinError(t.refreshError, message),
          tone: 'warning',
        });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [teamId]);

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

  const openInvite = () => {
    setEmail('');
    setEmailError(null);
    setInviteError(null);
    setInviteOpen(true);
  };

  const handleInvite = async () => {
    const value = email.trim();
    if (!value) {
      haptics.warning();
      setEmailError(t.emailRequired);
      return;
    }
    if (!isEmail(value)) {
      haptics.warning();
      setEmailError(t.emailInvalid);
      return;
    }
    setInviting(true);
    setEmailError(null);
    setInviteError(null);
    try {
      await api.inviteTeamMember(teamId, value);
      haptics.success();
      setInviteOpen(false);
      toast.show({ message: t.invitedToast(value), tone: 'success' });
      load();
    } catch (error) {
      haptics.warning();
      setInviteError(errorText(t.inviteError, error));
    } finally {
      setInviting(false);
    }
  };

  const handleRemove = async () => {
    if (!toRemove || removing) {
      return;
    }
    const member = toRemove;
    const leaving = member.userId === userId;
    setRemoving(true);
    setRemoveError(null);
    try {
      await api.removeTeamMember(teamId, member.id);
      setToRemove(null);
      if (leaving) {
        toast.show({
          message: t.leftToast(team?.name ?? ''),
          tone: 'success',
        });
        navigation.navigate('Teams');
        return;
      }
      toast.show({
        message: t.removedToast(memberName(member)),
        tone: 'success',
      });
      load();
    } catch (error) {
      setRemoveError(errorText(t.removeError, error));
    } finally {
      setRemoving(false);
    }
  };

  const handleDeleteTeam = async () => {
    if (!team || deleting) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteTeam(teamId);
      toast.show({ message: t.deletedToast(team.name), tone: 'success' });
      navigation.goBack();
    } catch (error) {
      setDeleteError(errorText(t.deleteError, error));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <Screen scroll contentStyle={styles.content}>
        <Header title="" size="compact" back showStatus={false} />
        <View style={styles.skeletons}>
          <Skeleton width={200} height={34} />
          <Skeleton width={120} height={16} />
          <Skeleton height={72} radius={theme.radius.card} />
          <Skeleton height={72} radius={theme.radius.card} />
        </View>
      </Screen>
    );
  }

  if (!team) {
    return (
      <Screen scroll contentStyle={styles.content}>
        <Header title="" size="compact" back />
        <EmptyState
          icon={CircleAlert}
          title={loadError ? t.errorTitle : t.notFound}
          message={loadError ?? undefined}
          action={{
            label: common.common.retry,
            onPress: () => {
              setLoading(true);
              load();
            },
          }}
        />
      </Screen>
    );
  }

  // Borrar el equipo: canDeleteTeam. Quitar miembros: canRemoveMember.
  const canDelete = canDeleteTeam({ ownerId: team.ownerId, myUserId: userId });
  const toRemoveIsMe = !!toRemove && toRemove.userId === userId;
  const myRole = team.members.find(m => m.userId === userId)?.role;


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
        title={team.name}
        eyebrow={people.teams.members(team.memberCount)}
        back
      />

      {isOffline ? (
        <OfflineNote message={t.needsNetwork} />
      ) : null}

      <View style={styles.sectionHeader}>
        <Text variant="heading">{t.membersTitle}</Text>
        <Button
          label={t.invite}
          icon={UserPlus}
          variant="secondary"
          size="sm"
          onPress={openInvite}
          disabled={isOffline}
        />
      </View>

      {team.members.length === 0 ? (
        <Text color="inkMuted">{t.noMembers}</Text>
      ) : (
        <View style={styles.list}>
          {team.members.map((member, index) => {
            const name = memberName(member);
            const isMe = member.userId === userId;
            const canRemove = canRemoveMember({
              ownerId: team.ownerId,
              myUserId: userId,
              myRole,
              memberUserId: member.userId,
            });
            return (
              <Animated.View
                key={member.id}
                entering={enter()}
                style={[styles.member, index > 0 ? styles.divider : null]}
              >
                <Avatar name={name} size={44} />
                <View style={styles.memberText}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {name}
                    {member.userId === userId ? ` · ${t.you}` : ''}
                  </Text>
                  <Text variant="label" color="inkMuted" numberOfLines={1}>
                    {member.userEmail}
                  </Text>
                </View>
                {/* «Miembro» es lo normal: solo se marca el rol si es otro. */}
                {member.role !== 'member' ? (
                  <Chip
                    label={roleLabel(member.role)}
                    selected={member.role === 'admin'}
                  />
                ) : null}
                {canRemove ? (
                  <IconButton
                    icon={UserMinus}
                    accessibilityLabel={isMe ? t.leaveMember : t.removeMember(name)}
                    onPress={() => {
                      setRemoveError(null);
                      setToRemove(member);
                    }}
                    color="danger"
                  />
                ) : null}
              </Animated.View>
            );
          })}
        </View>
      )}

      {canDelete ? (
        <View style={styles.danger}>
          <Text variant="label" color="inkMuted">
            {t.deleteText}
          </Text>
          {deleteError ? (
            <Text variant="label" color="danger" accessibilityRole="alert">
              {deleteError}
            </Text>
          ) : null}
          <HoldToConfirm
            label={t.holdToDelete}
            onConfirm={handleDeleteTeam}
            disabled={isOffline || deleting}
            icon={Trash2}
          />
        </View>
      ) : null}

      <Sheet
        visible={inviteOpen}
        onClose={() => (inviting ? undefined : setInviteOpen(false))}
        title={t.inviteSheetTitle}
        error={inviteError ?? undefined}
      >
        <View style={styles.sheetBody}>
          <Text color="inkMuted">{t.inviteHint}</Text>
          <Field
            label={t.emailLabel}
            placeholder={t.emailPlaceholder}
            value={email}
            onChangeText={text => {
              setEmail(text);
              if (emailError) {
                setEmailError(null);
              }
            }}
            error={emailError}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            autoFocus
            returnKeyType="send"
            onSubmitEditing={handleInvite}
            editable={!inviting}
          />
          <Button
            label={t.sendInvite}
            onPress={handleInvite}
            loading={inviting}
            loadingLabel={t.inviting}
            disabled={isOffline}
            fullWidth
          />
        </View>
      </Sheet>

      <Sheet
        visible={toRemove !== null}
        onClose={() => (removing ? undefined : setToRemove(null))}
        title={
          toRemove
            ? toRemoveIsMe
              ? t.leaveSheetTitle
              : t.removeSheetTitle(memberName(toRemove))
            : undefined
        }
        error={removeError ?? undefined}
      >
        <View style={styles.sheetBody}>
          <Text color="inkMuted">
            {toRemoveIsMe ? t.leaveSheetText : t.removeSheetText}
          </Text>
          <HoldToConfirm
            label={toRemoveIsMe ? t.holdToLeave : t.holdToRemove}
            onConfirm={handleRemove}
            disabled={isOffline || removing}
            icon={UserMinus}
          />
        </View>
      </Sheet>
    </Screen>
  );
};

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    content: {
      gap: theme.space.lg,
      paddingBottom: theme.space.xxxl,
      flexGrow: 1,
    },
    skeletons: { gap: theme.space.md },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: theme.space.sm,
    },
    list: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.line,
      borderRadius: theme.radius.card,
      overflow: 'hidden',
    },
    divider: { borderTopWidth: 1, borderTopColor: theme.colors.line },
    member: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space.md,
      minHeight: 72,
      paddingHorizontal: theme.space.lg,
      paddingVertical: theme.space.md,
    },
    memberText: { flex: 1, gap: 2 },
    danger: { gap: theme.space.md, marginTop: theme.space.xl },
    sheetBody: { gap: theme.space.lg },
  });
