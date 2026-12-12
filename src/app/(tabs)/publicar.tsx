
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '../../lib/supabase';

const COLORS = {
  background: '#F8F7F2',
  white: '#FFFFFF',
  primary: '#A8B69F',
  dark: '#647761',
  light: '#E5EBDD',
  text: '#354638',
  secondary: '#85877D',
  border: '#EAEAE3',
  danger: '#B85D5D',
};

const categories = [
  'Alimentação',
  'Saúde',
  'Comportamento',
  'Acessórios',
  'Higiene',
  'Adoção',
];

type Cat = {
  id: string;
  name: string;
};

export default function PublishScreen() {
  const [category, setCategory] = useState('Alimentação');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const [cats, setCats] = useState<Cat[]>([]);
  const [selectedCat, setSelectedCat] = useState<string | null>(null);

  const [loadingCats, setLoadingCats] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);

  const [publishedTitle, setPublishedTitle] = useState('');
  const [publishedDescription, setPublishedDescription] = useState('');
  const [publishedCategory, setPublishedCategory] = useState('');
  const [publishedCatName, setPublishedCatName] = useState('');

  const canPublish =
    title.trim().length >= 5 &&
    description.trim().length >= 10;

  // BUSCAR GATINHOS DO USUÁRIO
  useEffect(() => {
    loadCats();
  }, []);

  async function loadCats() {
    try {
      setLoadingCats(true);

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Não foi possível identificar sua conta.');
      }

      const { data, error } = await supabase
        .from('cats')
        .select('id, name')
        .eq('user_id', authData.user.id)
        .order('created_at', { ascending: true });

      if (error) throw error;

      setCats(data ?? []);
    } catch (error: any) {
      Alert.alert(
        'Erro',
        error.message || 'Não foi possível carregar seus gatinhos.'
      );
    } finally {
      setLoadingCats(false);
    }
  }

  // PUBLICAR NO SUPABASE
  async function handlePublish() {
    if (!canPublish || publishing) return;

    try {
      setPublishing(true);

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Você precisa estar conectado para publicar.');
      }

      const selectedCatData = cats.find(
        cat => cat.id === selectedCat
      );

      const { error } = await supabase
        .from('posts')
        .insert({
          user_id: authData.user.id,
          category,
          title: title.trim(),
          description: description.trim(),
          cat_id: selectedCat || null,
        });

      if (error) throw error;

      // Guardar os dados para a tela de sucesso
      setPublishedTitle(title.trim());
      setPublishedDescription(description.trim());
      setPublishedCategory(category);
      setPublishedCatName(selectedCatData?.name ?? '');

      setPublished(true);

    } catch (error: any) {
      Alert.alert(
        'Erro ao publicar',
        error.message || 'Não foi possível criar sua publicação.'
      );
    } finally {
      setPublishing(false);
    }
  }

  // LIMPAR FORMULÁRIO
  function resetForm() {
    setTitle('');
    setDescription('');
    setSelectedCat(null);
    setCategory('Alimentação');
    setPublished(false);
  }

  // TELA DE SUCESSO
  if (published) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.successScreen}>
        <View style={styles.successIcon}>
          <Text style={styles.successEmoji}>🐾</Text>
        </View>

        <Text style={styles.successTitle}>
          Publicação realizada!
        </Text>

        <Text style={styles.successDescription}>
          Seu conteúdo já foi compartilhado com a comunidade MiauConecta.
        </Text>

        <View style={styles.previewCard}>
          <Text style={styles.previewCategory}>
            {publishedCategory}
          </Text>

          <Text style={styles.previewTitle}>
            {publishedTitle}
          </Text>

          <Text style={styles.previewDescription}>
            {publishedDescription}
          </Text>

          {publishedCatName !== '' && (
            <Text style={styles.previewCat}>
              🐈 Gatinho: {publishedCatName}
            </Text>
          )}
        </View>

        <Pressable
          style={styles.primaryButton}
          onPress={resetForm}
        >
          <Text style={styles.primaryButtonText}>
            Criar outra publicação
          </Text>
        </Pressable>

        <Pressable style={styles.backHomeButton} onPress={() => router.replace('/(tabs)')}>
          <Text style={styles.backHomeText}>Voltar ao início</Text>
        </Pressable>
      </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? undefined : 'height'}
        keyboardVerticalOffset={0}
      >
      <ScrollView
        style={styles.formScroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets
      >
        <Pressable style={styles.backButton} onPress={() => router.replace('/(tabs)')}>
          <Text style={styles.backButtonText}>‹  Voltar ao início</Text>
        </Pressable>

        <Text style={styles.eyebrow}>
          COMPARTILHE COM A COMUNIDADE
        </Text>

        <Text style={styles.title} maxFontSizeMultiplier={1.2}>
          Criar publicação
        </Text>

        <Text style={styles.subtitle}>
          Sua experiência pode ajudar outros tutores e seus gatinhos.
        </Text>

        <View style={styles.formCard}>
          {/* CATEGORIA */}
          <Text style={styles.label}>Categoria</Text>

          <Text style={styles.helper}>
            Sobre qual assunto você quer falar?
          </Text>

          <View style={styles.categories}>
            {categories.map(item => {
              const selected = category === item;

              return (
                <Pressable
                  key={item}
                  onPress={() => setCategory(item)}
                  style={[
                    styles.categoryButton,
                    selected && styles.categorySelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryText,
                      selected && styles.categoryTextSelected,
                    ]}
                  >
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.divider} />

          {/* TÍTULO */}
          <Text style={styles.label}>
            Título da publicação *
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Ex.: Qual a melhor areia para gatos?"
            placeholderTextColor={COLORS.secondary}
            value={title}
            onChangeText={setTitle}
            maxLength={90}
          />

          <Text style={styles.counter}>
            {title.length}/90
          </Text>

          {/* DESCRIÇÃO */}
          <Text style={styles.label}>
            Conteúdo *
          </Text>

          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Conte sua experiência, faça uma pergunta ou compartilhe uma dica..."
            placeholderTextColor={COLORS.secondary}
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
            maxLength={1000}
          />

          <Text style={styles.counter}>
            {description.length}/1000
          </Text>

          <View style={styles.divider} />

          {/* SELEÇÃO DE GATINHO */}
          <Text style={styles.label}>
            Relacionar a um gatinho
          </Text>

          <Text style={styles.helper}>
            Opcional. Escolha um dos gatinhos cadastrados no seu perfil.
          </Text>

          {loadingCats ? (
            <View style={styles.loadingCats}>
              <ActivityIndicator color={COLORS.dark} />
              <Text style={styles.helper}>
                Carregando seus gatinhos...
              </Text>
            </View>
          ) : cats.length === 0 ? (
            <View style={styles.emptyCats}>
              <Text style={styles.emptyCatsText}>
                Você ainda não cadastrou nenhum gatinho.
              </Text>
              <Text style={styles.helper}>
                Você pode publicar sem associar um gatinho.
              </Text>
            </View>
          ) : (
            <View style={styles.categories}>
              {cats.map(cat => {
                const selected = selectedCat === cat.id;

                return (
                  <Pressable
                    key={cat.id}
                    onPress={() =>
                      setSelectedCat(selected ? null : cat.id)
                    }
                    style={[
                      styles.catButton,
                      selected && styles.categorySelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryText,
                        selected && styles.categoryTextSelected,
                      ]}
                    >
                      🐈 {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {selectedCat && (
            <Pressable
              onPress={() => setSelectedCat(null)}
            >
              <Text style={styles.removeSelection}>
                Remover seleção
              </Text>
            </Pressable>
          )}

          {/* AVISO */}
          <View style={styles.notice}>
            <Text style={styles.noticeIcon}>💚</Text>

            <Text style={styles.noticeText}>
              Respeite os outros tutores. Compartilhe informações
              com carinho e responsabilidade.
            </Text>
          </View>

          {/* BOTÃO PUBLICAR */}
          <Pressable
            onPress={handlePublish}
            disabled={!canPublish || publishing}
            style={[
              styles.primaryButton,
              (!canPublish || publishing) && styles.disabledButton,
            ]}
          >
            {publishing ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.primaryButtonText}>
                Publicar na comunidade →
              </Text>
            )}
          </Pressable>

          {!canPublish && (
            <Text style={styles.validation}>
              Preencha um título com pelo menos 5 caracteres e um
              conteúdo com pelo menos 10 caracteres.
            </Text>
          )}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  keyboardContainer: {
    flex: 1,
  },

  formScroll: {
    flex: 1,
  },

  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 2,
    marginBottom: 14,
  },

  backButtonText: {
    color: COLORS.dark,
    fontSize: 15,
    fontWeight: '700',
  },

  backHomeButton: {
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },

  backHomeText: {
    color: COLORS.dark,
    fontSize: 13,
    fontWeight: '700',
  },

  content: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 150,
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
    color: COLORS.dark,
  },

  title: {
    fontSize: 28,
    lineHeight: 38,
    includeFontPadding: true,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 8,
    marginBottom: 4,
    paddingVertical: 3,
    flexShrink: 1,
  },

  subtitle: {
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondary,
    marginTop: 7,
    marginBottom: 23,
  },

  formCard: {
    backgroundColor: COLORS.white,
    borderRadius: 19,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  label: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 5,
    marginBottom: 8,
  },

  helper: {
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.secondary,
    marginBottom: 12,
  },

  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 13,
  },

  categoryButton: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },

  catButton: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    borderRadius: 22,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },

  categorySelected: {
    backgroundColor: COLORS.dark,
    borderColor: COLORS.dark,
  },

  categoryText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.secondary,
  },

  categoryTextSelected: {
    color: COLORS.white,
  },

  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 19,
  },

  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    backgroundColor: '#FCFCFA',
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontSize: 12,
    color: COLORS.text,
    outlineStyle: 'none',
  },

  textArea: {
    minHeight: 145,
    paddingTop: 13,
    lineHeight: 19,
  },

  counter: {
    fontSize: 10,
    color: COLORS.secondary,
    textAlign: 'right',
    marginTop: 5,
    marginBottom: 13,
  },

  loadingCats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },

  emptyCats: {
    backgroundColor: COLORS.background,
    padding: 14,
    borderRadius: 11,
  },

  emptyCatsText: {
    fontSize: 11,
    color: COLORS.text,
    fontWeight: '700',
    marginBottom: 5,
  },

  removeSelection: {
    fontSize: 11,
    color: COLORS.danger,
    marginTop: 2,
    marginBottom: 10,
  },

  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.light,
    padding: 13,
    borderRadius: 12,
    marginTop: 23,
    marginBottom: 20,
  },

  noticeIcon: {
    fontSize: 20,
    marginRight: 10,
  },

  noticeText: {
    flex: 1,
    fontSize: 10,
    lineHeight: 16,
    color: COLORS.dark,
  },

  primaryButton: {
    backgroundColor: COLORS.dark,
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
  },

  primaryButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.white,
  },

  disabledButton: {
    backgroundColor: '#AEB7A9',
  },

  validation: {
    fontSize: 10,
    color: COLORS.secondary,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 15,
  },

  successScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },

  successIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: COLORS.light,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },

  successEmoji: {
    fontSize: 43,
  },

  successTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },

  successDescription: {
    fontSize: 13,
    color: COLORS.secondary,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 25,
    maxWidth: 340,
  },

  previewCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.white,
    padding: 20,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 23,
  },

  previewCategory: {
    fontSize: 10,
    color: COLORS.dark,
    fontWeight: '800',
    marginBottom: 10,
  },

  previewTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },

  previewDescription: {
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondary,
    marginTop: 10,
  },

  previewCat: {
    fontSize: 11,
    color: COLORS.dark,
    marginTop: 13,
  },
});
