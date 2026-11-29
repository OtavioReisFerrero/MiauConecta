
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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

type Notification = {
  id: string;
  recipient_id: string;
  actor_id: string | null;
  post_id: string | null;
  type: string;
  message: string;
  is_read: boolean;
  created_at: string;
  actorName: string;
};

function getNotificationVisual(type: string) {
  const normalized = type.toLowerCase();

  if (
    normalized.includes('like') ||
    normalized.includes('curtida')
  ) {
    return {
      emoji: '❤️',
      label: 'Curtida',
      title: 'Nova curtida',
    };
  }

  if (
    normalized.includes('comment') ||
    normalized.includes('coment')
  ) {
    return {
      emoji: '💬',
      label: 'Comentário',
      title: 'Novo comentário',
    };
  }

  if (
    normalized.includes('follow') ||
    normalized.includes('seguidor')
  ) {
    return {
      emoji: '🐾',
      label: 'Seguidor',
      title: 'Nova interação',
    };
  }

  if (
    normalized.includes('reply') ||
    normalized.includes('resposta')
  ) {
    return {
      emoji: '💚',
      label: 'Resposta',
      title: 'Nova resposta',
    };
  }

  return {
    emoji: '🔔',
    label: type || 'Aviso',
    title: 'Nova notificação',
  };
}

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

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const unreadCount = notifications.filter(
    item => !item.is_read
  ).length;

  // BUSCAR NOTIFICAÇÕES DO USUÁRIO
  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage('');

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Não foi possível identificar sua conta.');
      }

      const currentUserId = authData.user.id;
      setUserId(currentUserId);

      const { data, error } = await supabase
        .from('notifications')
        .select(
          'id, recipient_id, actor_id, post_id, type, message, is_read, created_at'
        )
        .eq('recipient_id', currentUserId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const notificationData = data ?? [];

      // Buscar os nomes dos usuários que geraram as notificações
      const actorIds = [
        ...new Set(
          notificationData
            .map(item => item.actor_id)
            .filter((id): id is string => Boolean(id))
        ),
      ];

      let profiles: {
        id: string;
        display_name: string | null;
      }[] = [];

      if (actorIds.length > 0) {
        const { data: profileData, error: profileError } =
          await supabase
            .from('profiles')
            .select('id, display_name')
            .in('id', actorIds);

        if (profileError) throw profileError;

        profiles = profileData ?? [];
      }

      const formattedNotifications: Notification[] =
        notificationData.map(item => {
          const actor = profiles.find(
            profile => profile.id === item.actor_id
          );

          return {
            ...item,
            actorName: actor?.display_name || 'Alguém da comunidade',
          };
        });

      setNotifications(formattedNotifications);

    } catch (error: any) {
      console.error('Erro ao carregar notificações:', error);

      setErrorMessage(
        error.message || 'Não foi possível carregar suas notificações.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // ATUALIZAR AO ABRIR A ABA
  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications])
  );

  // MARCAR UMA NOTIFICAÇÃO COMO LIDA
  async function markAsRead(id: string) {
    if (!userId) return;

    const notification = notifications.find(
      item => item.id === id
    );

    if (!notification || notification.is_read) return;

    try {
      setUpdating(true);

      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id)
        .eq('recipient_id', userId);

      if (error) throw error;

      setNotifications(current =>
        current.map(item =>
          item.id === id
            ? { ...item, is_read: true }
            : item
        )
      );

    } catch (error: any) {
      Alert.alert(
        'Erro',
        error.message || 'Não foi possível marcar como lida.'
      );
    } finally {
      setUpdating(false);
    }
  }

  // MARCAR TODAS COMO LIDAS
  async function markAllAsRead() {
    if (!userId || unreadCount === 0 || updating) return;

    try {
      setUpdating(true);

      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('recipient_id', userId)
        .eq('is_read', false);

      if (error) throw error;

      setNotifications(current =>
        current.map(item => ({
          ...item,
          is_read: true,
        }))
      );

    } catch (error: any) {
      Alert.alert(
        'Erro',
        error.message || 'Não foi possível atualizar as notificações.'
      );
    } finally {
      setUpdating(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.eyebrow}>
          FIQUE POR DENTRO
        </Text>

        <Text style={styles.title}>
          Notificações
        </Text>

        <Text style={styles.subtitle}>
          Acompanhe as novidades da sua comunidade.
        </Text>

        {/* RESUMO */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryInfo}>
            <Text style={styles.summaryNumber}>
              {loading ? '—' : unreadCount}
            </Text>

            <Text style={styles.summaryLabel}>
              {unreadCount === 1
                ? 'notificação não lida'
                : 'notificações não lidas'}
            </Text>
          </View>

          <Text style={styles.summaryEmoji}>🔔</Text>
        </View>

        {/* CABEÇALHO */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Recentes
          </Text>

          {unreadCount > 0 && !loading && (
            <Pressable
              onPress={markAllAsRead}
              disabled={updating}
            >
              <Text style={styles.markAll}>
                {updating
                  ? 'Atualizando...'
                  : 'Marcar todas como lidas'}
              </Text>
            </Pressable>
          )}
        </View>

        {/* CARREGAMENTO */}
        {loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator
              size="large"
              color={COLORS.dark}
            />

            <Text style={styles.loadingText}>
              Carregando notificações...
            </Text>
          </View>
        ) : errorMessage ? (
          /* ERRO */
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
              onPress={loadNotifications}
            >
              <Text style={styles.retryButtonText}>
                Tentar novamente
              </Text>
            </Pressable>
          </View>
        ) : notifications.length === 0 ? (
          /* ESTADO VAZIO */
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🐱</Text>

            <Text style={styles.emptyTitle}>
              Nenhuma notificação por aqui
            </Text>

            <Text style={styles.emptyText}>
              Quando alguém interagir com você, aparecerá aqui.
            </Text>
          </View>
        ) : (
          /* LISTA DE NOTIFICAÇÕES */
          notifications.map(item => {
            const visual = getNotificationVisual(item.type);

            return (
              <Pressable
                key={item.id}
                onPress={() => markAsRead(item.id)}
                style={[
                  styles.notificationCard,
                  !item.is_read && styles.unreadCard,
                ]}
              >
                <View style={styles.notificationIcon}>
                  <Text style={styles.notificationEmoji}>
                    {visual.emoji}
                  </Text>
                </View>

                <View style={styles.notificationInfo}>
                  <View style={styles.notificationHeading}>
                    <Text style={styles.notificationTitle}>
                      {visual.title}
                    </Text>

                    {!item.is_read && (
                      <View style={styles.unreadDot} />
                    )}
                  </View>

                  <Text style={styles.actorName}>
                    {item.actorName}
                  </Text>

                  <Text style={styles.notificationDescription}>
                    {item.message}
                  </Text>

                  <View style={styles.notificationMeta}>
                    <Text style={styles.notificationType}>
                      {visual.label}
                    </Text>

                    <Text style={styles.notificationTime}>
                      {formatTime(item.created_at)}
                    </Text>
                  </View>

                  {!item.is_read && (
                    <Text style={styles.tapHint}>
                      Toque para marcar como lida
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })
        )}

        <View style={styles.footer}>
          <Text style={styles.footerEmoji}>💚</Text>

          <Text style={styles.footerText}>
            Você está conectado com uma comunidade que ama gatos.
          </Text>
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
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    padding: 22,
    paddingTop: 30,
    paddingBottom: 35,
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
    color: COLORS.dark,
  },

  title: {
    fontSize: 29,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 8,
  },

  subtitle: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 7,
    marginBottom: 23,
  },

  summaryCard: {
    backgroundColor: COLORS.light,
    borderRadius: 18,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 28,
  },

  summaryInfo: {
    flex: 1,
  },

  summaryNumber: {
    fontSize: 32,
    fontWeight: '800',
    color: COLORS.dark,
  },

  summaryLabel: {
    fontSize: 11,
    color: COLORS.dark,
    marginTop: 4,
  },

  summaryEmoji: {
    fontSize: 37,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 8,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },

  markAll: {
    fontSize: 10,
    color: COLORS.dark,
    fontWeight: '700',
  },

  notificationCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  unreadCard: {
    backgroundColor: '#F0F3EC',
    borderColor: '#DCE5D7',
  },

  notificationIcon: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: COLORS.light,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  notificationEmoji: {
    fontSize: 21,
  },

  notificationInfo: {
    flex: 1,
  },

  notificationHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 7,
  },

  notificationTitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.text,
    lineHeight: 18,
  },

  actorName: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.dark,
    marginTop: 5,
  },

  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.dark,
  },

  notificationDescription: {
    fontSize: 11,
    color: COLORS.secondary,
    lineHeight: 17,
    marginTop: 6,
  },

  notificationMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 11,
  },

  notificationType: {
    fontSize: 9,
    fontWeight: '700',
    color: COLORS.dark,
    backgroundColor: COLORS.light,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
  },

  notificationTime: {
    fontSize: 9,
    color: COLORS.secondary,
  },

  tapHint: {
    fontSize: 9,
    color: COLORS.dark,
    marginTop: 9,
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
    borderRadius: 17,
    padding: 28,
    alignItems: 'center',
  },

  emptyEmoji: {
    fontSize: 39,
    marginBottom: 12,
  },

  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },

  emptyText: {
    fontSize: 11,
    color: COLORS.secondary,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 7,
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

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 23,
    gap: 9,
  },

  footerEmoji: {
    fontSize: 17,
  },

  footerText: {
    fontSize: 10,
    color: COLORS.secondary,
    flexShrink: 1,
  },
});
