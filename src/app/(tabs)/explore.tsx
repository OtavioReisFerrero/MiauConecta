
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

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
};

const topics = [
  { name: 'Todos', emoji: '🐾', description: 'Todas as publicações' },
  { name: 'Alimentação', emoji: '🥣', description: 'Rações, petiscos e nutrição' },
  { name: 'Saúde', emoji: '🩺', description: 'Cuidados e bem-estar' },
  { name: 'Comportamento', emoji: '🐈', description: 'Entenda seu gatinho' },
  { name: 'Acessórios', emoji: '🧶', description: 'Brinquedos e produtos' },
  { name: 'Higiene', emoji: '🧼', description: 'Areia, limpeza e cuidados' },
  { name: 'Adoção', emoji: '💚', description: 'Histórias e adoção responsável' },
];

const categoryStyles: Record<string, { emoji: string; color: string }> = {
  Alimentação: { emoji: '🥣', color: '#E9EBDD' },
  Saúde: { emoji: '🩺', color: '#E4ECE8' },
  Comportamento: { emoji: '🐈', color: '#F1E8DD' },
  Acessórios: { emoji: '🧶', color: '#F1E8DD' },
  Higiene: { emoji: '🧼', color: '#E4ECE8' },
  Adoção: { emoji: '💚', color: '#E9EBDD' },
};

type Post = {
  id: string;
  user_id: string;
  category: string;
  title: string;
  description: string;
  cat_id: string | null;
  created_at: string;
  author: string;
  username: string;
  catName: string | null;
};

function formatTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();

  const difference = Math.floor(
    (now.getTime() - date.getTime()) / 1000
  );

  if (difference < 60) return 'Agora mesmo';
  if (difference < 3600) {
    return `Há ${Math.floor(difference / 60)} min`;
  }
  if (difference < 86400) {
    return `Há ${Math.floor(difference / 3600)} h`;
  }
  if (difference < 604800) {
    return `Há ${Math.floor(difference / 86400)} dias`;
  }

  return date.toLocaleDateString('pt-BR');
}

export default function ExploreScreen() {
  const [search, setSearch] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('Todos');

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // CARREGAR PUBLICAÇÕES
  const loadPosts = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage('');

      const { data, error } = await supabase
        .from('posts')
        .select(
          'id, user_id, category, title, description, cat_id, created_at'
        )
        .order('created_at', { ascending: false });

      if (error) throw error;

      const postData = data ?? [];

      if (postData.length === 0) {
        setPosts([]);
        return;
      }

      // Buscar os autores
      const userIds = [
        ...new Set(postData.map(post => post.user_id)),
      ];

      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, display_name, username')
        .in('id', userIds);

      if (profilesError) throw profilesError;

      // Buscar os gatinhos relacionados
      const catIds = [
        ...new Set(
          postData
            .map(post => post.cat_id)
            .filter((id): id is string => Boolean(id))
        ),
      ];

      let cats: { id: string; name: string }[] = [];

      if (catIds.length > 0) {
        const { data: catData, error: catsError } = await supabase
          .from('cats')
          .select('id, name')
          .in('id', catIds);

        if (catsError) throw catsError;

        cats = catData ?? [];
      }

      const formattedPosts: Post[] = postData.map(post => {
        const profile = profiles?.find(
          item => item.id === post.user_id
        );

        const cat = cats.find(
          item => item.id === post.cat_id
        );

        return {
          ...post,
          author: profile?.display_name || 'Tutor MiauConecta',
          username: profile?.username || '',
          catName: cat?.name ?? null,
        };
      });

      setPosts(formattedPosts);
    } catch (error: any) {
      console.error('Erro ao carregar publicações:', error);

      setErrorMessage(
        error.message || 'Não foi possível carregar as publicações.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // ATUALIZAR AO ABRIR A ABA
  useFocusEffect(
    useCallback(() => {
      loadPosts();
    }, [loadPosts])
  );

  // FILTRAR PUBLICAÇÕES
  const filteredPosts = posts.filter(post => {
    const matchesTopic =
      selectedTopic === 'Todos' ||
      post.category === selectedTopic;

    const query = search.trim().toLowerCase();

    const matchesSearch =
      post.title.toLowerCase().includes(query) ||
      post.description.toLowerCase().includes(query) ||
      post.category.toLowerCase().includes(query) ||
      post.author.toLowerCase().includes(query) ||
      post.username.toLowerCase().includes(query) ||
      (post.catName?.toLowerCase().includes(query) ?? false);

    return matchesTopic && matchesSearch;
  });

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.eyebrow}>
          DESCUBRA E COMPARTILHE
        </Text>

        <Text style={styles.title}>Explorar</Text>

        <Text style={styles.subtitle}>
          Tudo sobre o universo dos gatos em um só lugar.
        </Text>

        {/* PESQUISA */}
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>⌕</Text>

          <TextInput
            style={styles.searchInput}
            placeholder="Pesquisar assuntos..."
            placeholderTextColor={COLORS.secondary}
            value={search}
            onChangeText={setSearch}
          />

          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')}>
              <Text style={styles.clearSearch}>✕</Text>
            </Pressable>
          )}
        </View>

        {/* CATEGORIAS */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Categorias</Text>

          <Text style={styles.sectionDescription}>
            Encontre o que procura
          </Text>
        </View>

        <View style={styles.topicGrid}>
          {topics.map(topic => {
            const selected = selectedTopic === topic.name;

            return (
              <Pressable
                key={topic.name}
                style={[
                  styles.topicCard,
                  selected && styles.topicSelected,
                ]}
                onPress={() =>
                  setSelectedTopic(
                    selected ? 'Todos' : topic.name
                  )
                }
              >
                <Text style={styles.topicEmoji}>
                  {topic.emoji}
                </Text>

                <Text style={styles.topicName}>
                  {topic.name}
                </Text>

                <Text style={styles.topicDescription}>
                  {topic.description}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* PUBLICAÇÕES */}
        <View style={styles.postsHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>
              Publicações da comunidade
            </Text>

            <Text style={styles.sectionDescription}>
              {loading
                ? 'Carregando conteúdos...'
                : `${filteredPosts.length} publicação(ões) encontrada(s)`}
            </Text>
          </View>

          <Pressable
            style={styles.refreshButton}
            onPress={loadPosts}
            disabled={loading}
          >
            <Text style={styles.refreshButtonText}>
              {loading ? 'Atualizando...' : '↻ Atualizar'}
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={COLORS.dark} />

            <Text style={styles.loadingText}>
              Buscando publicações...
            </Text>
          </View>
        ) : errorMessage ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>⚠️</Text>

            <Text style={styles.emptyTitle}>
              Não foi possível carregar
            </Text>

            <Text style={styles.emptyText}>
              {errorMessage}
            </Text>

            <Pressable
              style={styles.retryButton}
              onPress={loadPosts}
            >
              <Text style={styles.retryButtonText}>
                Tentar novamente
              </Text>
            </Pressable>
          </View>
        ) : filteredPosts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🐱</Text>

            <Text style={styles.emptyTitle}>
              {posts.length === 0
                ? 'Ainda não há publicações'
                : 'Nenhum conteúdo encontrado'}
            </Text>

            <Text style={styles.emptyText}>
              {posts.length === 0
                ? 'Quando os tutores compartilharem conteúdos, eles aparecerão aqui.'
                : 'Tente outra pesquisa ou selecione uma categoria diferente.'}
            </Text>

            {(search.length > 0 || selectedTopic !== 'Todos') && (
              <Pressable
                style={styles.retryButton}
                onPress={() => {
                  setSearch('');
                  setSelectedTopic('Todos');
                }}
              >
                <Text style={styles.retryButtonText}>
                  Limpar filtros
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          filteredPosts.map(post => {
            const visual =
              categoryStyles[post.category] ??
              { emoji: '🐾', color: COLORS.light };

            return (
              <View key={post.id} style={styles.recommendationCard}>
                <View
                  style={[
                    styles.recommendationIllustration,
                    { backgroundColor: visual.color },
                  ]}
                >
                  <Text style={styles.recommendationEmoji}>
                    {visual.emoji}
                  </Text>
                </View>

                <View style={styles.recommendationInfo}>
                  <View style={styles.postTopLine}>
                    <Text style={styles.recommendationCategory}>
                      {post.category.toUpperCase()}
                    </Text>

                    <Text style={styles.postTime}>
                      {formatTime(post.created_at)}
                    </Text>
                  </View>

                  <Text style={styles.recommendationTitle}>
                    {post.title}
                  </Text>

                  <Text
                    style={styles.recommendationDescription}
                    numberOfLines={3}
                  >
                    {post.description}
                  </Text>

                  <Text style={styles.authorText}>
                    Por {post.author}
                    {post.username ? ` · @${post.username}` : ''}
                  </Text>

                  {post.catName && (
                    <Text style={styles.catText}>
                      🐈 {post.catName}
                    </Text>
                  )}
                </View>
              </View>
            );
          })
        )}

        {/* DICA */}
        <View style={styles.tipCard}>
          <Text style={styles.tipEmoji}>💡</Text>

          <View style={styles.tipInfo}>
            <Text style={styles.tipTitle}>
              Compartilhe conhecimento!
            </Text>

            <Text style={styles.tipText}>
              Sua experiência pode ajudar outros tutores e seus gatinhos.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  content: {
    padding: 22,
    paddingTop: 30,
    paddingBottom: 35,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: COLORS.dark,
  },

  title: {
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 7,
  },

  subtitle: {
    fontSize: 13,
    color: COLORS.secondary,
    marginTop: 7,
    marginBottom: 23,
  },

  searchBox: {
    height: 50,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    marginBottom: 27,
  },

  searchIcon: {
    fontSize: 26,
    color: COLORS.dark,
    marginRight: 10,
  },

  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
    outlineStyle: 'none',
  },

  clearSearch: {
    fontSize: 15,
    color: COLORS.secondary,
    padding: 5,
  },

  sectionHeader: {
    marginBottom: 15,
    marginTop: 5,
  },

  postsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 15,
    marginTop: 5,
  },

  refreshButton: {
    backgroundColor: COLORS.light,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },

  refreshButtonText: {
    color: COLORS.dark,
    fontSize: 10,
    fontWeight: '800',
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.text,
  },

  sectionDescription: {
    fontSize: 11,
    color: COLORS.secondary,
    marginTop: 5,
  },

  topicGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 11,
    marginBottom: 29,
  },

  topicCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 15,
    minHeight: 125,
  },

  topicSelected: {
    backgroundColor: COLORS.light,
    borderColor: COLORS.primary,
    borderWidth: 2,
  },

  topicEmoji: {
    fontSize: 26,
    marginBottom: 9,
  },

  topicName: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.text,
  },

  topicDescription: {
    fontSize: 10,
    color: COLORS.secondary,
    marginTop: 5,
  },

  recommendationCard: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  recommendationIllustration: {
    width: 75,
    minHeight: 90,
    alignSelf: 'stretch',
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },

  recommendationEmoji: {
    fontSize: 34,
  },

  recommendationInfo: {
    flex: 1,
    marginLeft: 14,
  },

  postTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    marginBottom: 6,
  },

  recommendationCategory: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    color: COLORS.dark,
  },

  postTime: {
    fontSize: 9,
    color: COLORS.secondary,
  },

  recommendationTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.text,
  },

  recommendationDescription: {
    fontSize: 10,
    lineHeight: 16,
    color: COLORS.secondary,
    marginTop: 5,
  },

  authorText: {
    fontSize: 10,
    color: COLORS.dark,
    fontWeight: '700',
    marginTop: 9,
  },

  catText: {
    fontSize: 10,
    color: COLORS.secondary,
    marginTop: 5,
  },

  loadingCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
  },

  loadingText: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 12,
  },

  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 25,
    alignItems: 'center',
  },

  emptyEmoji: {
    fontSize: 35,
    marginBottom: 10,
  },

  emptyTitle: {
    fontWeight: '800',
    color: COLORS.text,
    fontSize: 14,
    textAlign: 'center',
  },

  emptyText: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 7,
    textAlign: 'center',
    lineHeight: 17,
  },

  retryButton: {
    backgroundColor: COLORS.dark,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
    marginTop: 17,
  },

  retryButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },

  tipCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.light,
    borderRadius: 17,
    padding: 17,
    marginTop: 13,
    alignItems: 'center',
  },

  tipEmoji: {
    fontSize: 29,
    marginRight: 13,
  },

  tipInfo: {
    flex: 1,
  },

  tipTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.dark,
  },

  tipText: {
    fontSize: 11,
    color: COLORS.dark,
    lineHeight: 17,
    marginTop: 5,
  },
});
