import React, { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Clock } from 'lucide-react-native';
import { RootStackParamList } from '../navigation/types';
import { useStore } from '../store/useStore';
import { describeApiError, isTransientError } from '../services/errors';
import { t } from '../i18n/es';
import { useThemedStyles, Theme } from '../theme';
import {
  Button,
  Field,
  FormError,
  Logo,
  Screen,
  Text,
  useStagger,
  haptics,
  isEmail,
} from '../ui';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Login'>;
};

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000;

type Errors = { email?: string; password?: string; form?: string };

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const styles = useThemedStyles(makeStyles);
  const enter = useStagger();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const passwordRef = useRef<TextInput>(null);
  const login = useStore(state => state.login);
  const sessionExpired = useStore(state => state.sessionExpired);
  const clearSessionExpired = useStore(state => state.clearSessionExpired);

  const dismissExpired = () => {
    if (sessionExpired) {
      clearSessionExpired();
    }
  };

  const validate = (): Errors => {
    const next: Errors = {};
    if (!email.trim()) {
      next.email = t.auth.errors.emailRequired;
    } else if (!isEmail(email.trim())) {
      next.email = t.auth.errors.emailInvalid;
    }
    if (!password) {
      next.password = t.auth.errors.passwordRequired;
    }
    return next;
  };

  const handleLogin = async () => {
    const found = validate();
    setErrors(found);
    if (found.email || found.password) {
      haptics.warning();
      return;
    }
    dismissExpired();

    setLoading(true);
    setLoadingMessage(t.auth.connecting);

    // Reintentos: solo sin conexión o por timeout; el resto falla a la primera.
    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        if (attempt > 1) {
          setLoadingMessage(t.auth.retrying(attempt, MAX_RETRIES));
        }
        await login(email.trim(), password);
        return; // Éxito: el navegador cambia de árbol y esta pantalla se desmonta.
      } catch (error) {
        lastError = error;
        if (!isTransientError(error) || attempt === MAX_RETRIES) {
          break;
        }
        await new Promise<void>(resolve => setTimeout(resolve, RETRY_DELAY_MS));
      }
    }

    haptics.warning();
    setErrors({ form: describeApiError(lastError).message });
    setLoading(false);
    setLoadingMessage('');
  };


  return (
    <Screen
      scroll
      keyboard
      edges={['top', 'bottom']}
      contentStyle={styles.content}
    >
      <Animated.View entering={enter()} style={styles.brand}>
        <Logo size={36} variant="wordmark" />
      </Animated.View>

      <View style={styles.main}>
        <Animated.View entering={enter()} style={styles.heading}>
          <Text variant="display">{t.auth.loginTitle}</Text>
          <Text color="inkMuted">{t.auth.loginSubtitle}</Text>
        </Animated.View>

        {sessionExpired ? (
          <Animated.View
            entering={enter()}
            style={styles.notice}
            accessibilityRole="alert"
          >
            <Clock
              size={20}
              color={styles.noticeIcon.color}
              strokeWidth={1.75}
            />
            <Text variant="label" style={styles.noticeText}>
              {t.auth.sessionExpired}
            </Text>
          </Animated.View>
        ) : null}

        <Animated.View entering={enter()} style={styles.form}>
          <Field
            label={t.auth.email}
            placeholder={t.auth.emailPlaceholder}
            value={email}
            onChangeText={text => {
              dismissExpired();
              setEmail(text);
              if (errors.email || errors.form) {
                setErrors(e => ({ ...e, email: undefined, form: undefined }));
              }
            }}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
            editable={!loading}
          />
          <Field
            ref={passwordRef}
            label={t.auth.password}
            value={password}
            onChangeText={text => {
              dismissExpired();
              setPassword(text);
              if (errors.password || errors.form) {
                setErrors(e => ({
                  ...e,
                  password: undefined,
                  form: undefined,
                }));
              }
            }}
            error={errors.password}
            secure
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={handleLogin}
            editable={!loading}
          />
        </Animated.View>

        <Animated.View entering={enter()} style={styles.actions}>
          {errors.form ? (
            <FormError title={t.auth.loginFailed} message={errors.form} />
          ) : null}
          <Button
            label={t.auth.login}
            onPress={handleLogin}
            loading={loading}
            loadingLabel={loadingMessage}
            fullWidth
            testID="login-submit"
          />
        </Animated.View>
      </View>

      <Animated.View entering={enter()} style={styles.footer}>
        <Text color="inkMuted">{t.auth.noAccount}</Text>
        <Button
          label={t.auth.createAccount}
          variant="ghost"
          size="sm"
          onPress={() => navigation.navigate('Register')}
          disabled={loading}
          style={styles.footerButton}
        />
      </Animated.View>
    </Screen>
  );
};

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    content: { paddingTop: theme.space.lg, paddingBottom: theme.space.lg },
    brand: { paddingTop: theme.space.sm },
    main: {
      flex: 1,
      justifyContent: 'center',
      gap: theme.space.xxl,
      paddingVertical: theme.space.xxxl,
    },
    heading: { gap: theme.space.sm },
    notice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space.md,
      padding: theme.space.md,
      borderRadius: theme.radius.control,
      borderWidth: 1,
      borderColor: theme.colors.warning,
      backgroundColor: theme.colors.surface,
    },
    noticeIcon: { color: theme.colors.warning },
    noticeText: { flex: 1 },
    form: { gap: theme.space.lg },
    actions: { gap: theme.space.md },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.space.xs,
    },
    footerButton: { paddingHorizontal: theme.space.sm },
  });
