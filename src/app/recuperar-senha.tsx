
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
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

const WEB_URL = 'https://miauconecta-teste--a1ptf52rqg.expo.app';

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

export default function RecoverPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();

  const [email, setEmail] = useState(
    typeof params.email === 'string' ? params.email : ''
  );
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [bad, setBad] = useState(false);

  async function send() {
    setMessage('');
    setBad(false);

    const value = email.trim().toLowerCase();

    if (!value) {
      setMessage('Digite o e-mail cadastrado na sua conta.');
      setBad(true);
      return;
    }

    setLoading(true);

    try {
      const redirectTo =
        Platform.OS === 'web'
          ? `${WEB_URL}/redefinir-senha`
          : Linking.createURL('redefinir-senha');

      const { error } = await supabase.auth.resetPasswordForEmail(value, {
        redirectTo,
      });

      if (error) {
        throw error;
      }

      setMessage(
        'Se esse e-mail estiver cadastrado, você receberá uma mensagem com as instruções. Confira também a caixa de spam.'
      );
    } catch (e: any) {
      setMessage(
        e.message || 'Não foi possível enviar o e-mail de recuperação.'
      );
      setBad(true);
    } finally {
      setLoading(false);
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

        <Text style={s.subtitle}>Recupere o acesso à sua conta.</Text>

        <View style={s.card}>
          <Pressable
            onPress={() => router.replace('/login')}
            style={s.back}
          >
            <Text style={s.backText}>‹ Voltar para o login</Text>
          </Pressable>

          <Text style={s.title}>Esqueceu sua senha?</Text>

          <Text style={s.description}>
            Informe o e-mail usado no cadastro. Enviaremos um link para você
            criar uma nova senha.
          </Text>

          <Text style={s.label}>E-mail</Text>

          <TextInput
            style={s.input}
            placeholder="seuemail@exemplo.com"
            placeholderTextColor={C.muted}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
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
            style={[s.button, loading && s.disabled]}
            onPress={send}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={s.buttonText}>
                Enviar link de recuperação
              </Text>
            )}
          </Pressable>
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
  back: {
    alignSelf: 'flex-start',
    marginBottom: 22,
    paddingVertical: 4,
  },
  backText: {
    color: C.green,
    fontSize: 13,
    fontWeight: '700',
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    color: C.text,
    marginBottom: 8,
  },
  description: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 18,
  },
  label: {
    color: C.text,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 7,
    marginTop: 8,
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
  footer: {
    color: C.muted,
    fontSize: 11,
    marginTop: 25,
    textAlign: 'center',
  },
});
