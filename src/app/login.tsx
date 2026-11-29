
import { useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { supabase } from '../lib/supabase';

const COLORS = {
  background: '#F8F7F2',
  white: '#FFFFFF',
  green: '#647761',
  lightGreen: '#E5EBDD',
  text: '#354638',
  secondary: '#85877D',
  border: '#EAEAE3',
  error: '#C65C5C',
};

export default function LoginScreen() {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);

  function showMessage(text: string, isError = false) {
    setMessage(text);
    setError(isError);
  }

  async function handleSubmit() {
    setMessage('');

    if (!email.trim() || !password) {
      showMessage('Preencha o e-mail e a senha.', true);
      return;
    }

    if (password.length < 8) {
      showMessage('A senha precisa ter pelo menos 8 caracteres.', true);
      return;
    }

    if (isRegister) {
      if (!name.trim() || !username.trim()) {
        showMessage('Preencha seu nome e nome de usuário.', true);
        return;
      }

      if (password !== confirmPassword) {
        showMessage('As senhas não coincidem.', true);
        return;
      }
    }

    setLoading(true);

    try {
      if (isRegister) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: {
              display_name: name.trim(),
              username: username.trim().toLowerCase(),
            },
          },
        });

        if (error) throw error;

        if (data.session) {
          showMessage('Conta criada com sucesso!');
        } else {
          showMessage(
            'Cadastro realizado! Confira seu e-mail para confirmar a conta.'
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

        if (error) throw error;

        showMessage('Login realizado com sucesso!');
      }
    } catch (err: any) {
      showMessage(
        err.message || 'Não foi possível realizar a operação.',
        true
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.logoCircle}>
        <Text style={styles.logo}>🐱</Text>
      </View>

      <Text style={styles.brand}>
        MiauConecta<Text style={styles.brandDot}>.</Text>
      </Text>

      <Text style={styles.subtitle}>
        Um mundo de carinho e conexões.
      </Text>

      <View style={styles.card}>
        <Text style={styles.title}>
          {isRegister ? 'Crie sua conta' : 'Bem-vindo de volta!'}
        </Text>

        <Text style={styles.description}>
          {isRegister
            ? 'Faça parte da nossa comunidade de tutores.'
            : 'Entre para continuar conectado à comunidade.'}
        </Text>

        {isRegister && (
          <>
            <Text style={styles.label}>Nome completo</Text>
            <TextInput
              style={styles.input}
              placeholder="Seu nome"
              placeholderTextColor={COLORS.secondary}
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>Nome de usuário</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: marinagato"
              placeholderTextColor={COLORS.secondary}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
            />
          </>
        )}

        <Text style={styles.label}>E-mail</Text>
        <TextInput
          style={styles.input}
          placeholder="seuemail@exemplo.com"
          placeholderTextColor={COLORS.secondary}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Senha</Text>
        <TextInput
          style={styles.input}
          placeholder="Mínimo de 8 caracteres"
          placeholderTextColor={COLORS.secondary}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        {isRegister && (
          <>
            <Text style={styles.label}>Confirmar senha</Text>
            <TextInput
              style={styles.input}
              placeholder="Digite a senha novamente"
              placeholderTextColor={COLORS.secondary}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
            />
          </>
        )}

        {!!message && (
          <View
            style={[
              styles.messageBox,
              error && styles.errorBox,
            ]}
          >
            <Text
              style={[
                styles.messageText,
                error && styles.errorText,
              ]}
            >
              {message}
            </Text>
          </View>
        )}

        <Pressable
          style={[
            styles.submitButton,
            loading && styles.disabledButton,
          ]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitText}>
              {isRegister ? 'Criar minha conta' : 'Entrar'}
            </Text>
          )}
        </Pressable>

        <Pressable
          onPress={() => {
            setIsRegister(!isRegister);
            setMessage('');
          }}
          style={styles.switchButton}
        >
          <Text style={styles.switchText}>
            {isRegister
              ? 'Já possui uma conta? '
              : 'Ainda não tem uma conta? '}
            <Text style={styles.switchHighlight}>
              {isRegister ? 'Fazer login' : 'Cadastre-se'}
            </Text>
          </Text>
        </Pressable>
      </View>

      <Text style={styles.footer}>
        Feito com carinho para quem ama gatos. ♡
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  logoCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COLORS.lightGreen,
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
    color: COLORS.text,
    letterSpacing: -1,
  },
  brandDot: {
    color: COLORS.green,
  },
  subtitle: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 5,
    marginBottom: 28,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 25,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 8,
  },
  description: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 19,
    marginBottom: 22,
  },
  label: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 7,
    marginTop: 13,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    color: COLORS.text,
    backgroundColor: '#FEFEFC',
    fontSize: 13,
  },
  messageBox: {
    backgroundColor: COLORS.lightGreen,
    padding: 12,
    borderRadius: 10,
    marginTop: 18,
  },
  errorBox: {
    backgroundColor: '#FCEAEA',
  },
  messageText: {
    color: COLORS.green,
    fontSize: 12,
    lineHeight: 18,
  },
  errorText: {
    color: COLORS.error,
  },
  submitButton: {
    height: 49,
    borderRadius: 13,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  disabledButton: {
    opacity: 0.6,
  },
  submitText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  switchButton: {
    marginTop: 20,
    alignItems: 'center',
  },
  switchText: {
    color: COLORS.secondary,
    fontSize: 12,
  },
  switchHighlight: {
    color: COLORS.green,
    fontWeight: '800',
  },
  footer: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 25,
    textAlign: 'center',
  },
});
