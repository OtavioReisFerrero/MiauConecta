
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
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
  primaryDark: '#647761',
  primaryLight: '#E5EBDD',
  text: '#354638',
  secondary: '#85877D',
  border: '#EAEAE3',
  heart: '#D77D7D',
};

const categories = [
  'Todos',
  'Alimentação',
  'Saúde',
  'Comportamento',
  'Acessórios',
  'Higiene',
  'Adoção',
];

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
  likes: number;
  comments: number;
  liked: boolean;
};

type Comment = {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  author: string;
};

function formatTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();

  const difference = Math.max(
    0,
    Math.floor((now.getTime() - date.getTime()) / 1000)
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

export default function HomeScreen() {
  const feedScrollRef = useRef<ScrollView>(null);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [search, setSearch] = useState('');

  const [posts, setPosts] = useState<Post[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<
    Record<string, Comment[]>
  >({});

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [expandedPost, setExpandedPost] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [loadingLikeId, setLoadingLikeId] = useState<string | null>(null);

  // Quando o teclado abre, desloca o feed para deixar o campo de comentário
  // mais distante da borda superior do teclado.
  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      setTimeout(() => {
        feedScrollRef.current?.scrollToEnd({ animated: true });
      }, 220);
    });

    return () => subscription.remove();
  }, []);

  // CARREGAR FEED DO SUPABASE
  const loadPosts = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage('');

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Não foi possível identificar sua conta.');
      }

      const userId = authData.user.id;
      setCurrentUserId(userId);

      const { data: postData, error: postsError } = await supabase
        .from('posts')
        .select(
          'id, user_id, category, title, description, cat_id, created_at'
        )
        .order('created_at', { ascending: false });

      if (postsError) throw postsError;

      const rawPosts = postData ?? [];

      if (rawPosts.length === 0) {
        setPosts([]);
        setCommentsByPost({});
        return;
      }

      const postIds = rawPosts.map(post => post.id);

      const userIds = [
        ...new Set(rawPosts.map(post => post.user_id)),
      ];

      const catIds = [
        ...new Set(
          rawPosts
            .map(post => post.cat_id)
            .filter((id): id is string => Boolean(id))
        ),
      ];

      // BUSCAR PERFIS
      const { data: profileData, error: profilesError } =
        await supabase
          .from('profiles')
          .select('id, display_name, username')
          .in('id', userIds);

      if (profilesError) throw profilesError;

      // BUSCAR GATINHOS
      let catData: { id: string; name: string }[] = [];

      if (catIds.length > 0) {
        const { data, error } = await supabase
          .from('cats')
          .select('id, name')
          .in('id', catIds);

        if (error) throw error;

        catData = data ?? [];
      }

      // BUSCAR CURTIDAS
      const { data: likeData, error: likesError } = await supabase
        .from('likes')
        .select('post_id, user_id')
        .in('post_id', postIds);

      if (likesError) throw likesError;

      // BUSCAR COMENTÁRIOS
      const { data: commentData, error: commentsError } =
        await supabase
          .from('comments')
          .select('id, post_id, user_id, content, created_at')
          .in('post_id', postIds)
          .order('created_at', { ascending: true });

      if (commentsError) throw commentsError;

      const rawComments = commentData ?? [];

      // BUSCAR PERFIS DOS AUTORES DOS COMENTÁRIOS
      const commentUserIds = [
        ...new Set(rawComments.map(comment => comment.user_id)),
      ];

      let commentProfiles: {
        id: string;
        display_name: string | null;
      }[] = [];

      if (commentUserIds.length > 0) {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, display_name')
          .in('id', commentUserIds);

        if (error) throw error;

        commentProfiles = data ?? [];
      }

      const formattedPosts: Post[] = rawPosts.map(post => {
        const profile = profileData?.find(
          item => item.id === post.user_id
        );

        const cat = catData.find(
          item => item.id === post.cat_id
        );

        const postLikes = (likeData ?? []).filter(
          like => like.post_id === post.id
        );

        const postComments = rawComments.filter(
          comment => comment.post_id === post.id
        );

        return {
          ...post,
          author: profile?.display_name || 'Tutor MiauConecta',
          username: profile?.username || '',
          catName: cat?.name ?? null,
          likes: postLikes.length,
          comments: postComments.length,
          liked: postLikes.some(like => like.user_id === userId),
        };
      });

      const formattedComments: Record<string, Comment[]> = {};

      rawComments.forEach(comment => {
        const profile = commentProfiles.find(
          item => item.id === comment.user_id
        );

        if (!formattedComments[comment.post_id]) {
          formattedComments[comment.post_id] = [];
        }

        formattedComments[comment.post_id].push({
          ...comment,
          author: profile?.display_name || 'Tutor MiauConecta',
        });
      });

      setPosts(formattedPosts);
      setCommentsByPost(formattedComments);

    } catch (error: any) {
      console.error('Erro ao carregar feed:', error);

      setErrorMessage(
        error.message || 'Não foi possível carregar as publicações.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // ATUALIZAR AO ABRIR A TELA
  useFocusEffect(
    useCallback(() => {
      loadPosts();
    }, [loadPosts])
  );

  // FILTRAR PUBLICAÇÕES
  const filteredPosts = posts.filter(post => {
    const matchesCategory =
      selectedCategory === 'Todos' ||
      post.category === selectedCategory;

    const query = search.trim().toLowerCase();

    const matchesSearch =
      post.title.toLowerCase().includes(query) ||
      post.description.toLowerCase().includes(query) ||
      post.author.toLowerCase().includes(query) ||
      post.category.toLowerCase().includes(query) ||
      post.username.toLowerCase().includes(query) ||
      (post.catName?.toLowerCase().includes(query) ?? false);

    return matchesCategory && matchesSearch;
  });

  // CURTIR OU REMOVER CURTIDA
  async function toggleLike(post: Post) {
    if (!currentUserId || loadingLikeId) return;

    try {
      setLoadingLikeId(post.id);

      if (post.liked) {
        const { error } = await supabase
          .from('likes')
          .delete()
          .eq('post_id', post.id)
          .eq('user_id', currentUserId);

        if (error) throw error;

        setPosts(current =>
          current.map(item =>
            item.id === post.id
              ? {
                  ...item,
                  liked: false,
                  likes: Math.max(0, item.likes - 1),
                }
              : item
          )
        );
      } else {
        const { error } = await supabase
          .from('likes')
          .insert({
            post_id: post.id,
            user_id: currentUserId,
          });

        if (error) throw error;

        setPosts(current =>
          current.map(item =>
            item.id === post.id
              ? {
                  ...item,
                  liked: true,
                  likes: item.likes + 1,
                }
              : item
          )
        );
      }
    } catch (error: any) {
      Alert.alert(
        'Erro',
        error.message || 'Não foi possível atualizar a curtida.'
      );
    } finally {
      setLoadingLikeId(null);
    }
  }

  // ATUALIZAR COMENTÁRIOS DE UMA PUBLICAÇÃO
  async function loadComments(postId: string) {
    const { data, error } = await supabase
      .from('comments')
      .select('id, post_id, user_id, content, created_at')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });

    if (error) throw error;

    const rawComments = data ?? [];

    const userIds = [
      ...new Set(rawComments.map(comment => comment.user_id)),
    ];

    let profiles: {
      id: string;
      display_name: string | null;
    }[] = [];

    if (userIds.length > 0) {
      const { data: profileData, error: profilesError } =
        await supabase
          .from('profiles')
          .select('id, display_name')
          .in('id', userIds);

      if (profilesError) throw profilesError;

      profiles = profileData ?? [];
    }

    const formattedComments: Comment[] = rawComments.map(comment => {
      const profile = profiles.find(
        item => item.id === comment.user_id
      );

      return {
        ...comment,
        author: profile?.display_name || 'Tutor MiauConecta',
      };
    });

    setCommentsByPost(current => ({
      ...current,
      [postId]: formattedComments,
    }));

    setPosts(current =>
      current.map(post =>
        post.id === postId
          ? { ...post, comments: formattedComments.length }
          : post
      )
    );
  }

  // ABRIR OU FECHAR COMENTÁRIOS
  async function toggleComments(postId: string) {
    if (expandedPost === postId) {
      setExpandedPost(null);
      setCommentText('');
      return;
    }

    setExpandedPost(postId);
    setCommentText('');

    try {
      await loadComments(postId);
    } catch (error: any) {
      Alert.alert(
        'Erro',
        error.message || 'Não foi possível carregar os comentários.'
      );
    }
  }

  // ENVIAR COMENTÁRIO
  async function handleSendComment(postId: string) {
    const content = commentText.trim();

    if (!content || !currentUserId || sendingComment) return;

    try {
      setSendingComment(true);

      const { error } = await supabase
        .from('comments')
        .insert({
          post_id: postId,
          user_id: currentUserId,
          content,
        });

      if (error) throw error;

      setCommentText('');

      await loadComments(postId);

    } catch (error: any) {
      Alert.alert(
        'Erro ao comentar',
        error.message || 'Não foi possível enviar seu comentário.'
      );
    } finally {
      setSendingComment(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? undefined : 'height'}
      keyboardVerticalOffset={0}
    >
      <StatusBar
        barStyle="dark-content"
        backgroundColor={COLORS.background}
      />

      <ScrollView
        ref={feedScrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets
      >
        {/* CABEÇALHO */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.brand} maxFontSizeMultiplier={1.15}>
              MiauConecta<Text style={styles.brandDot}>.</Text>
            </Text>

            <Text style={styles.greeting} maxFontSizeMultiplier={1.2}>
              Um mundo de carinho e conexões.
            </Text>
          </View>

          <View style={styles.profileButton}>
            <Text style={styles.profileEmoji}>🐱</Text>
          </View>
        </View>

        {/* BOAS-VINDAS */}
        <View style={styles.welcomeCard}>
          <View style={styles.welcomeText}>
            <Text style={styles.welcomeSmall}>
              BEM-VINDO À COMUNIDADE
            </Text>

            <Text style={styles.welcomeTitle} maxFontSizeMultiplier={1.15}>
              Quem ama gatos{'\n'}nunca está sozinho.
            </Text>

            <Text style={styles.welcomeDescription}>
              Compartilhe, descubra e conecte-se!
            </Text>
          </View>

          <Text style={styles.welcomeCat}>🐈</Text>
        </View>

        {/* PESQUISA */}
        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>⌕</Text>

          <TextInput
            style={styles.searchInput}
            placeholder="O que você procura?"
            placeholderTextColor={COLORS.secondary}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {/* CATEGORIAS */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle} maxFontSizeMultiplier={1.2}>
            Explore assuntos
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categories}
        >
          {categories.map(category => {
            const selected = selectedCategory === category;

            return (
              <Pressable
                key={category}
                onPress={() => setSelectedCategory(category)}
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
                  {category}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* FEED */}
        <View style={styles.feedHeader}>
          <View>
            <Text style={styles.sectionTitle} maxFontSizeMultiplier={1.2}>
              Comunidade
            </Text>

            <Text style={styles.feedSubtitle}>
              Veja o que os tutores estão compartilhando.
            </Text>
          </View>

          <Text style={styles.feedPaw}>🐾</Text>
        </View>

        {loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator
              size="large"
              color={COLORS.primaryDark}
            />

            <Text style={styles.emptyText}>
              Carregando publicações...
            </Text>
          </View>
        ) : errorMessage ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>⚠️</Text>

            <Text style={styles.emptyTitle}>
              Não foi possível carregar o feed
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
            <Text style={styles.emptyEmoji}>🐈</Text>

            <Text style={styles.emptyTitle}>
              Nenhuma publicação encontrada
            </Text>

            <Text style={styles.emptyText}>
              Experimente outra pesquisa ou categoria.
            </Text>
          </View>
        ) : (
          filteredPosts.map(post => {
            const isExpanded = expandedPost === post.id;
            const postComments = commentsByPost[post.id] ?? [];

            return (
              <View key={post.id} style={styles.postCard}>
                {/* AUTOR */}
                <View style={styles.postAuthor}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>🐱</Text>
                  </View>

                  <View style={styles.authorInfo}>
                    <Text style={styles.authorName} maxFontSizeMultiplier={1.2}>
                      {post.author}
                    </Text>

                    <Text style={styles.authorDetails}>
                      {post.username ? `@${post.username} · ` : ''}
                      {formatTime(post.created_at)}
                    </Text>
                  </View>

                  <Text style={styles.moreButton}>•••</Text>
                </View>

                {/* CATEGORIA */}
                <View style={styles.postCategory}>
                  <Text style={styles.postCategoryText}>
                    {post.category}
                  </Text>
                </View>

                {/* CONTEÚDO */}
                <Text style={styles.postTitle} maxFontSizeMultiplier={1.2}>
                  {post.title}
                </Text>

                <Text style={styles.postDescription}>
                  {post.description}
                </Text>

                {/* GATINHO ASSOCIADO */}
                {post.catName && (
                  <View style={styles.catPreview}>
                    <Text style={styles.catPreviewEmoji}>🐈</Text>

                    <Text style={styles.catPreviewName}>
                      Conheça o(a) {post.catName} ♡
                    </Text>
                  </View>
                )}

                {/* AÇÕES */}
                <View style={styles.postFooter}>
                  <Pressable
                    style={styles.actionButton}
                    onPress={() => toggleLike(post)}
                    disabled={loadingLikeId === post.id}
                  >
                    <Text
                      style={[
                        styles.actionIcon,
                        post.liked && styles.likedText,
                      ]}
                    >
                      {post.liked ? '♥' : '♡'}
                    </Text>

                    <Text
                      style={[
                        styles.actionText,
                        post.liked && styles.likedText,
                      ]}
                    >
                      {post.likes}
                    </Text>
                  </Pressable>

                  <Pressable
                    style={styles.actionButton}
                    onPress={() => toggleComments(post.id)}
                  >
                    <Text style={styles.actionIcon}>◯</Text>

                    <Text style={styles.actionText}>
                      {post.comments} comentários
                    </Text>
                  </Pressable>

                  <View style={styles.shareButton}>
                    <Text style={styles.shareIcon}>↗</Text>
                  </View>
                </View>

                {/* ÁREA DE COMENTÁRIOS */}
                {isExpanded && (
                  <View style={styles.commentsSection}>
                    <Text style={styles.commentsTitle}>
                      Comentários
                    </Text>

                    {postComments.length === 0 ? (
                      <Text style={styles.noComments}>
                        Ainda não há comentários. Seja o primeiro!
                      </Text>
                    ) : (
                      postComments.map(comment => (
                        <View
                          key={comment.id}
                          style={styles.commentCard}
                        >
                          <View style={styles.commentAvatar}>
                            <Text>🐱</Text>
                          </View>

                          <View style={styles.commentInfo}>
                            <Text style={styles.commentAuthor}>
                              {comment.author}
                            </Text>

                            <Text style={styles.commentContent}>
                              {comment.content}
                            </Text>

                            <Text style={styles.commentTime}>
                              {formatTime(comment.created_at)}
                            </Text>
                          </View>
                        </View>
                      ))
                    )}

                    {/* CAMPO PARA COMENTAR */}
                    <View style={styles.commentInputContainer}>
                      <TextInput
                        onFocus={() => {
                          setTimeout(() => {
                            feedScrollRef.current?.scrollToEnd({ animated: true });
                          }, 280);
                        }}
                        style={styles.commentInput}
                        placeholder="Escreva um comentário..."
                        placeholderTextColor={COLORS.secondary}
                        value={commentText}
                        onChangeText={setCommentText}
                        maxLength={500}
                        multiline
                      />

                      <Pressable
                        style={[
                          styles.sendButton,
                          (!commentText.trim() || sendingComment) &&
                            styles.sendButtonDisabled,
                        ]}
                        onPress={() => handleSendComment(post.id)}
                        disabled={
                          !commentText.trim() || sendingComment
                        }
                      >
                        {sendingComment ? (
                          <ActivityIndicator color={COLORS.white} />
                        ) : (
                          <Text style={styles.sendButtonText}>
                            Enviar
                          </Text>
                        )}
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            );
          })
        )}

        <Text style={styles.endMessage}>
          Você chegou ao final das publicações ♡
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  scroll: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 300,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
    minWidth: 0,
  },

  headerText: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },

  brand: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -1,
  },

  brandDot: {
    color: COLORS.primary,
  },

  greeting: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 3,
  },

  profileButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },

  profileEmoji: {
    fontSize: 25,
  },

  welcomeCard: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 22,
    padding: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
    overflow: 'hidden',
  },

  welcomeText: {
    flex: 1,
    minWidth: 0,
  },

  welcomeSmall: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: 1.2,
    marginBottom: 10,
  },

  welcomeTitle: {
    fontSize: 23,
    lineHeight: 29,
    fontWeight: '800',
    color: COLORS.text,
    flexShrink: 1,
    flexWrap: 'wrap',
  },

  welcomeDescription: {
    fontSize: 11,
    color: COLORS.primaryDark,
    marginTop: 9,
  },

  welcomeCat: {
    fontSize: 48,
    marginLeft: 8,
    flexShrink: 0,
  },

  searchContainer: {
    height: 48,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginBottom: 26,
  },

  searchIcon: {
    fontSize: 27,
    color: COLORS.primaryDark,
    marginRight: 10,
  },

  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    outlineStyle: 'none',
  },

  sectionHeader: {
    marginBottom: 13,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },

  categories: {
    gap: 9,
    paddingBottom: 27,
  },

  categoryButton: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: COLORS.white,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  categorySelected: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },

  categoryText: {
    fontSize: 11,
    color: COLORS.secondary,
    fontWeight: '600',
  },

  categoryTextSelected: {
    color: COLORS.white,
  },

  feedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },

  feedSubtitle: {
    fontSize: 11,
    color: COLORS.secondary,
    marginTop: 5,
  },

  feedPaw: {
    fontSize: 25,
  },

  postCard: {
    backgroundColor: COLORS.white,
    borderRadius: 19,
    padding: 17,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  postAuthor: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },

  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarText: {
    fontSize: 23,
  },

  authorInfo: {
    flex: 1,
    marginLeft: 10,
  },

  authorName: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.text,
  },

  authorDetails: {
    fontSize: 10,
    color: COLORS.secondary,
    marginTop: 4,
  },

  moreButton: {
    color: COLORS.secondary,
    fontSize: 16,
    padding: 5,
  },

  postCategory: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 11,
  },

  postCategoryText: {
    fontSize: 9,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },

  postTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 7,
    flexShrink: 1,
  },

  postDescription: {
    fontSize: 12,
    lineHeight: 19,
    color: '#666A61',
  },

  catPreview: {
    backgroundColor: '#F5F5EF',
    borderRadius: 13,
    marginTop: 14,
    minHeight: 75,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
  },

  catPreviewEmoji: {
    fontSize: 40,
    marginRight: 14,
  },

  catPreviewName: {
    fontSize: 11,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },

  postFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 15,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },

  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 19,
  },

  actionIcon: {
    fontSize: 19,
    color: COLORS.primaryDark,
    marginRight: 5,
  },

  actionText: {
    fontSize: 10,
    color: COLORS.secondary,
  },

  likedText: {
    color: COLORS.heart,
    fontWeight: '700',
  },

  shareButton: {
    marginLeft: 'auto',
  },

  shareIcon: {
    fontSize: 19,
    color: COLORS.primaryDark,
  },

  commentsSection: {
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },

  commentsTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 13,
  },

  noComments: {
    fontSize: 11,
    color: COLORS.secondary,
    marginBottom: 14,
  },

  commentCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
  },

  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },

  commentInfo: {
    flex: 1,
    backgroundColor: '#F7F7F2',
    borderRadius: 12,
    padding: 10,
  },

  commentAuthor: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.text,
  },

  commentContent: {
    fontSize: 11,
    color: COLORS.secondary,
    lineHeight: 17,
    marginTop: 4,
  },

  commentTime: {
    fontSize: 9,
    color: COLORS.secondary,
    marginTop: 6,
  },

  commentInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
    marginBottom: 90,
  },

  commentInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 100,
    backgroundColor: '#F7F7F2',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 11,
    color: COLORS.text,
    outlineStyle: 'none',
  },

  sendButton: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 65,
  },

  sendButtonDisabled: {
    opacity: 0.5,
  },

  sendButtonText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '800',
  },

  emptyCard: {
    padding: 30,
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 18,
  },

  emptyEmoji: {
    fontSize: 38,
    marginBottom: 12,
  },

  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
  },

  emptyText: {
    fontSize: 11,
    color: COLORS.secondary,
    marginTop: 7,
    textAlign: 'center',
  },

  retryButton: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
    marginTop: 15,
  },

  retryButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },

  endMessage: {
    textAlign: 'center',
    color: COLORS.secondary,
    fontSize: 10,
    marginVertical: 18,
  },
});
