import React, { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import { RootStackParamList } from '../navigation/types';
import { useStore } from '../store/useStore';
import { describeApiError } from '../services/errors';
import { t } from '../i18n/es';
import { useThemedStyles, Theme } from '../theme';
import {
  Button,
  Field,
  FormError,
  IconButton,
  Logo,
  Screen,
  Text,
  useStagger,
  haptics,
  isEmail,
} from '../ui';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Register'>;
};

const MIN_PASSWORD = 6;

type Errors = {
  name?: string;
  email?: string;
  password?: string;
  confirm?: string;
  form?: string;
};

export const RegisterScreen: React.FC<Props> = ({ navigation }) => {
  const styles = useThemedStyles(makeStyles);
  const enter = useStagger();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);
  const register = useStore(state => state.register);

  const clear = (key: keyof Errors) => {
    if (errors[key] || errors.form) {
      setErrors(e => ({ ...e, [key]: undefined, form: undefined }));
    }
  };

  const validate = (): Errors => {
    const next: Errors = {};
    if (!name.trim()) {
      next.name = t.auth.errors.nameRequired;
    }
    if (!email.trim()) {
      next.email = t.auth.errors.emailRequired;
    } else if (!isEmail(email.trim())) {
      next.email = t.auth.errors.emailInvalid;
    }
    if (!password) {
      next.password = t.auth.errors.passwordRequired;
    } else if (password.length < MIN_PASSWORD) {
      next.password = t.auth.errors.passwordShort;
    }
    if (password && confirmPassword !== password) {
      next.confirm = t.auth.errors.passwordMismatch;
    }
    return next;
  };

  const handleRegister = async () => {
    const found = validate();
    setErrors(found);
    if (Object.values(found).some(Boolean)) {
      haptics.warning();
      return;
    }
    setLoading(true);
    try {
      await register(email.trim(), password, name.trim());
    } catch (error) {
      haptics.warning();
      setErrors({ form: describeApiError(error).message });
      setLoading(false);
    }
  };


  return (
    <Screen
      scroll
      keyboard
      edges={['top', 'bottom']}
      contentStyle={styles.content}
    >
      <IconButton
        icon={ChevronLeft}
        accessibilityLabel={t.common.back}
        onPress={() => navigation.goBack()}
        style={styles.back}
      />

      <Animated.View entering={enter()} style={styles.heading}>
        <Logo size={44} />
        <Text variant="display">{t.auth.registerTitle}</Text>
        <Text color="inkMuted">{t.auth.registerSubtitle}</Text>
      </Animated.View>

      <Animated.View entering={enter()} style={styles.form}>
        <Field
          label={t.auth.name}
          placeholder={t.auth.namePlaceholder}
          value={name}
          onChangeText={text => {
            setName(text);
            clear('name');
          }}
          error={errors.name}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => emailRef.current?.focus()}
          editable={!loading}
        />
        <Field
          ref={emailRef}
          label={t.auth.email}
          placeholder={t.auth.emailPlaceholder}
          value={email}
          onChangeText={text => {
            setEmail(text);
            clear('email');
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
          hint={t.auth.passwordHint}
          value={password}
          onChangeText={text => {
            setPassword(text);
            clear('password');
          }}
          error={errors.password}
          secure
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => confirmRef.current?.focus()}
          editable={!loading}
        />
        <Field
          ref={confirmRef}
          label={t.auth.confirmPassword}
          value={confirmPassword}
          onChangeText={text => {
            setConfirmPassword(text);
            clear('confirm');
          }}
          error={errors.confirm}
          secure
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={handleRegister}
          editable={!loading}
        />
      </Animated.View>

      <Animated.View entering={enter()} style={styles.actions}>
        {errors.form ? (
          <FormError title={t.auth.registerFailed} message={errors.form} />
        ) : null}
        <Button
          label={t.auth.register}
          onPress={handleRegister}
          loading={loading}
          fullWidth
        />
        <View style={styles.footer}>
          <Text color="inkMuted">{t.auth.haveAccount}</Text>
          <Button
            label={t.auth.goLogin}
            variant="ghost"
            size="sm"
            onPress={() => navigation.goBack()}
            disabled={loading}
            style={styles.footerButton}
          />
        </View>
      </Animated.View>
    </Screen>
  );
};

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    content: { paddingBottom: theme.space.lg, gap: theme.space.xxl },
    back: {
      marginLeft: -12,
      marginTop: theme.space.xs,
      marginBottom: -theme.space.md,
    },
    heading: { gap: theme.space.sm },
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
