
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { supabase } from '../lib/supabase';

const C = {
  bg: '#F8F7F2',
  white: '#FFFFFF',
  green: '#647761',
  light: '#E5EBDD',
  text: '#354638',
  muted: '#85877D',
  border: '#EAEAE3',
  error: '#C65C5C',
};

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function ResetPasswordScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    code?: string;
    token_hash?: string;
    access_token?: string;
    refresh_token?: string;
    error?: string;
    error_description?: string;
  }>();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [checking, setChecking] = useState(true);
  const [valid, setValid] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState('');
  const [bad, setBad] = useState(false);

  const processed = useRef(false);

  useEffect(() => {
    let active = true;

    async function validate() {
      if (processed.current) return;
      processed.current = true;

      try {
        let code = getParam(params.code);
        let token = getParam(params.token_hash);
        let access = getParam(params.access_token);
        let refresh = getParam(params.refresh_token);

        let authError = getParam(params.error);
        let errorDescription = getParam(params.error_description);

        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          const query = new URLSearchParams(window.location.search);
          const hash = new URLSearchParams(
            window.location.hash.replace(/^#/, '')
          );

          code = code || query.get('code') || undefined;
          token = token || query.get('token_hash') || undefined;
          access = access || hash.get('access_token') || undefined;
          refresh = refresh || hash.get('refresh_token') || undefined;

          authError = authError || hash.get('error') || undefined;
          errorDescription =
            errorDescription ||
            hash.get('error_description') ||
            undefined;
        }

        if (authError) {
          throw new Error(
            errorDescription
              ? decodeURIComponent(errorDescription.replace(/\+/g, ' '))
              : 'O link de recuperação é inválido ou expirou.'
          );
        }

        if (!code && !token && !access) {
          const initialUrl = await Linking.getInitialURL();

          if (initialUrl) {
            const parsed = Linking.parse(initialUrl);
            const query = parsed.queryParams || {};

            code =
              code ||
              (typeof query.code === 'string' ? query.code : undefined);

            token =
              token ||
              (typeof query.token_hash === 'string'
                ? query.token_hash
                : undefined);

            access =
              access ||
              (typeof query.access_token === 'string'
                ? query.access_token
                : undefined);

            refresh =
              refresh ||
              (typeof query.refresh_token === 'string'
                ? query.refresh_token
                : undefined);
          }
        }

        if (code) {
          const { error } =
            await supabase.auth.exchangeCodeForSession(code);

          if (error) throw error;
        } else if (token) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: token,
            type: 'recovery',
          });

          if (error) throw error;
        } else if (access && refresh) {
          const { error } = await supabase.auth.setSession({
            access_token: access,
            refresh_token: refresh,
          });

          if (error) throw error;
        } else {
          throw new Error(
            'O link está incompleto ou expirou. Solicite um novo e-mail.'
          );
        }

        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;

        if (!data.session) {
          throw new Error(
            'Não foi possível iniciar a sessão de recuperação. Solicite um novo link.'
          );
        }

        if (active) {
          setValid(true);
        }
      } catch (e: any) {
        if (active) {
          setMessage(
            e.message || 'Não foi possível validar o link de recuperação.'
          );
          setBad(true);
        }
      } finally {
        if (active) {
          setChecking(false);
        }
      }
    }

    validate();

    return () => {
      active = false;
    };
  }, [
    params.code,
    params.token_hash,
    params.access_token,
    params.refresh_token,
    params.error,
    params.error_description,
  ]);

  async function save() {
    setMessage('');
    setBad(false);

    if (password.length < 8) {
      setMessage('A nova senha precisa ter pelo menos 8 caracteres.');
      setBad(true);
      return;
    }

    if (password !== confirm) {
      setMessage('As senhas não coincidem.');
      setBad(true);
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) throw error;

      setPassword('');
      setConfirm('');
      setSuccess(true);
      setValid(false);

      await supabase.auth.signOut({ scope: 'local' });

      setMessage(
        'Sua senha foi alterada com sucesso! Agora você já pode entrar com a nova senha.'
      );
    } catch (e: any) {
      setMessage(e.message || 'Não foi possível alterar sua senha.');
      setBad(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={s.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.logoCircle}>
          <Text style={s.logo}>🐱</Text>
        </View>

        <Text style={s.brand}>
          MiauConecta<Text style={s.dot}>.</Text>
        </Text>

        <Text style={s.subtitle}>
          Crie uma nova senha para sua conta.
        </Text>

        <View style={s.card}>
          <Text style={s.title}>
            {success ? 'Senha alterada!' : 'Redefinir senha'}
          </Text>

          {checking ? (
            <View style={s.loading}>
              <ActivityIndicator size="large" color={C.green} />
              <Text style={s.description}>
                Validando seu link de recuperação...
              </Text>
            </View>
          ) : success ? (
            <>
              <View style={s.message}>
                <Text style={s.messageText}>{message}</Text>
              </View>

              <Pressable
                style={s.button}
                onPress={() => router.replace('/login')}
              >
                <Text style={s.buttonText}>Ir para o login</Text>
              </Pressable>
            </>
          ) : valid ? (
            <>
              <Text style={s.description}>
                Escolha uma nova senha com pelo menos 8 caracteres.
              </Text>

              <Text style={s.label}>Nova senha</Text>

              <TextInput
                style={s.input}
                placeholder="Mínimo de 8 caracteres"
                placeholderTextColor={C.muted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
              />

              <Text style={s.label}>Confirmar nova senha</Text>

              <TextInput
                style={s.input}
                placeholder="Digite a senha novamente"
                placeholderTextColor={C.muted}
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
              />

              {!!message && (
                <View style={[s.message, bad && s.errorBox]}>
                  <Text style={[s.messageText, bad && s.errorText]}>
                    {message}
                  </Text>
                </View>
              )}

              <Pressable
                style={[s.button, saving && s.disabled]}
                onPress={save}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={s.buttonText}>Salvar nova senha</Text>
                )}
              </Pressable>
            </>
          ) : (
            <>
              <Text style={s.description}>
                Não foi possível validar o link enviado por e-mail.
              </Text>

              <View style={[s.message, s.errorBox]}>
                <Text style={[s.messageText, s.errorText]}>
                  {message}
                </Text>
              </View>

              <Pressable
                style={s.button}
                onPress={() => router.replace('/recuperar-senha')}
              >
                <Text style={s.buttonText}>Solicitar outro link</Text>
              </Pressable>
            </>
          )}

          {!checking && !success && (
            <Pressable
              style={s.back}
              onPress={() => router.replace('/login')}
            >
              <Text style={s.backText}>Voltar para o login</Text>
            </Pressable>
          )}
        </View>

        <Text style={s.footer}>
          Feito com carinho para quem ama gatos. ♡
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.bg,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    paddingVertical: 36,
  },
  logoCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: C.light,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  logo: {
    fontSize: 40,
  },
  brand: {
    fontSize: 29,
    fontWeight: '800',
    color: C.text,
    letterSpacing: -1,
  },
  dot: {
    color: C.green,
  },
  subtitle: {
    color: C.muted,
    fontSize: 12,
    marginTop: 5,
    marginBottom: 28,
    textAlign: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: C.white,
    borderRadius: 22,
    padding: 25,
    borderWidth: 1,
    borderColor: C.border,
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    color: C.text,
    marginBottom: 12,
  },
  description: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 16,
  },
  loading: {
    alignItems: 'center',
    paddingVertical: 22,
    gap: 14,
  },
  label: {
    color: C.text,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 7,
    marginTop: 13,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    color: C.text,
    backgroundColor: '#FEFEFC',
    fontSize: 13,
  },
  message: {
    backgroundColor: C.light,
    padding: 12,
    borderRadius: 10,
    marginTop: 18,
  },
  errorBox: {
    backgroundColor: '#FCEAEA',
  },
  messageText: {
    color: C.green,
    fontSize: 12,
    lineHeight: 18,
  },
  errorText: {
    color: C.error,
  },
  button: {
    minHeight: 49,
    borderRadius: 13,
    backgroundColor: C.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
    paddingHorizontal: 12,
  },
  disabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: C.white,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  back: {
    alignSelf: 'center',
    marginTop: 20,
    padding: 6,
  },
  backText: {
    color: C.green,
    fontSize: 13,
    fontWeight: '700',
  },
  footer: {
    color: C.muted,
    fontSize: 11,
    marginTop: 25,
    textAlign: 'center',
  },
});
