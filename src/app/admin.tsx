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
import { isAdminEmail } from '../constants/admins';
import { supabase } from '../lib/supabase';

const C = {
  bg: '#F8F7F2', white: '#FFFFFF', green: '#647761', light: '#E5EBDD',
  text: '#354638', gray: '#85877D', border: '#EAEAE3', red: '#A45B54',
  paleRed: '#F8EDEC', paleYellow: '#FFF5DD',
};

type Report = {
  id: string;
  contentId: string;
  reporterId: string;
  reason: string;
  details: string | null;
  status: 'pendente' | 'em_analise' | 'resolvida' | 'rejeitada';
  adminNotes: string;
  createdAt: string;
  content: string;
  contentAuthorId: string;
  contentAuthor: string;
  contentUsername: string;
  kind: 'publicação' | 'comentário';
};

type Ban = {
  id: string;
  user_id: string;
  banned_by: string;
  reason: string;
  starts_at: string;
  ends_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

type Duration = '24h' | '7d' | '30d' | 'permanent';

const durations: { value: Duration; label: string; description: string }[] = [
  { value: '24h', label: '24 horas', description: 'Suspensão curta' },
  { value: '7d', label: '7 dias', description: 'Suspensão moderada' },
  { value: '30d', label: '30 dias', description: 'Suspensão grave' },
  { value: 'permanent', label: 'Permanente', description: 'Sem data para terminar' },
];

const statusLabels: Record<Report['status'], string> = {
  pendente: 'Pendente',
  em_analise: 'Em análise',
  resolvida: 'Resolvida',
  rejeitada: 'Rejeitada',
};

function isBanActive(ban: Ban) {
  return !ban.revoked_at && (!ban.ends_at || new Date(ban.ends_at).getTime() > Date.now());
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('pt-BR');
}

export default function AdminScreen() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);
  const [filter, setFilter] = useState('todas');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const [selectedUser, setSelectedUser] = useState<Report | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<Duration>('7d');
  const [banReason, setBanReason] = useState('');
  const [banHistory, setBanHistory] = useState<Ban[]>([]);
  const [loadingBans, setLoadingBans] = useState(false);
  const [savingBan, setSavingBan] = useState(false);
  const [adminUserId, setAdminUserId] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      setMessage('');
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error('Faça login para continuar.');
      setAdminUserId(auth.user.id);

      if (!isAdminEmail(auth.user.email)) {
        setIsAdmin(false);
        setReports([]);
        return;
      }

      const { data: adminRow, error: adminError } = await supabase
        .from('app_admins').select('user_id').eq('user_id', auth.user.id).maybeSingle();
      if (adminError) throw adminError;
      if (!adminRow) {
        setIsAdmin(false);
        setReports([]);
        return;
      }
      setIsAdmin(true);

      const [postResult, commentResult] = await Promise.all([
        supabase.from('post_reports').select('id, post_id, reporter_id, reason, details, status, admin_notes, created_at').order('created_at', { ascending: false }),
        supabase.from('comment_reports').select('id, comment_id, reporter_id, reason, details, status, admin_notes, created_at').order('created_at', { ascending: false }),
      ]);
      if (postResult.error) throw postResult.error;
      if (commentResult.error) throw commentResult.error;

      const postRows = postResult.data ?? [];
      const commentRows = commentResult.data ?? [];
      const postIds = [...new Set(postRows.map(r => r.post_id))];
      const commentIds = [...new Set(commentRows.map(r => r.comment_id))];
      const [postsResult, commentsResult] = await Promise.all([
        postIds.length ? supabase.from('posts').select('id, user_id, title, description').in('id', postIds) : Promise.resolve({ data: [], error: null } as any),
        commentIds.length ? supabase.from('comments').select('id, user_id, content, post_id').in('id', commentIds) : Promise.resolve({ data: [], error: null } as any),
      ]);
      if (postsResult.error) throw postsResult.error;
      if (commentsResult.error) throw commentsResult.error;

      const posts = postsResult.data ?? [];
      const comments = commentsResult.data ?? [];
      const authorIds = [...new Set([
        ...posts.map((p: any) => p.user_id),
        ...comments.map((c: any) => c.user_id),
      ])];
      const profilesResult = authorIds.length
        ? await supabase.from('profiles').select('id, display_name, username').in('id', authorIds)
        : { data: [], error: null } as any;
      if (profilesResult.error) throw profilesResult.error;
      const profiles = profilesResult.data ?? [];

      const formattedPosts: Report[] = postRows.map((r: any) => {
        const post = posts.find((p: any) => p.id === r.post_id);
        const profile = profiles.find((p: any) => p.id === post?.user_id);
        return {
          id: r.id, contentId: r.post_id, reporterId: r.reporter_id,
          reason: r.reason, details: r.details, status: r.status,
          adminNotes: r.admin_notes ?? '', createdAt: r.created_at,
          content: post ? `${post.title}\n${post.description}` : '[Publicação não encontrada ou removida]',
          contentAuthorId: post?.user_id ?? '',
          contentAuthor: profile?.display_name ?? 'Usuário',
          contentUsername: profile?.username ?? '',
          kind: 'publicação',
        };
      });
      const formattedComments: Report[] = commentRows.map((r: any) => {
        const comment = comments.find((c: any) => c.id === r.comment_id);
        const profile = profiles.find((p: any) => p.id === comment?.user_id);
        return {
          id: r.id, contentId: r.comment_id, reporterId: r.reporter_id,
          reason: r.reason, details: r.details, status: r.status,
          adminNotes: r.admin_notes ?? '', createdAt: r.created_at,
          content: comment?.content ?? '[Comentário não encontrado ou removido]',
          contentAuthorId: comment?.user_id ?? '',
          contentAuthor: profile?.display_name ?? 'Usuário',
          contentUsername: profile?.username ?? '',
          kind: 'comentário',
        };
      });
      const all = [...formattedPosts, ...formattedComments].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setReports(all);
      setNotes(Object.fromEntries(all.map(r => [r.id, r.adminNotes])));
    } catch (error: any) {
      setMessage(error?.message || 'Não foi possível carregar as denúncias.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadReports(); }, [loadReports]));

  async function updateReport(report: Report, status: Report['status']) {
    if (savingId) return;
    try {
      setSavingId(report.id);
      setMessage('');
      const table = report.kind === 'publicação' ? 'post_reports' : 'comment_reports';
      const { error } = await supabase.from(table).update({
        status,
        admin_notes: notes[report.id]?.trim() || null,
      }).eq('id', report.id);
      if (error) throw error;
      setReports(current => current.map(r => r.id === report.id
        ? { ...r, status, adminNotes: notes[report.id]?.trim() || '' } : r));
      setMessage('Denúncia atualizada com sucesso.');
    } catch (error: any) {
      setMessage(error?.message || 'Não foi possível atualizar a denúncia.');
    } finally {
      setSavingId(null);
    }
  }

  async function openUserManagement(report: Report) {
    if (!report.contentAuthorId) {
      setMessage('Não foi possível identificar o autor deste conteúdo.');
      return;
    }
    setSelectedUser(report);
    setBanReason('');
    setSelectedDuration('7d');
    setBanHistory([]);
    setLoadingBans(true);
    setMessage('');
    try {
      const { data, error } = await supabase
        .from('user_bans')
        .select('id, user_id, banned_by, reason, starts_at, ends_at, revoked_at, created_at')
        .eq('user_id', report.contentAuthorId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setBanHistory((data ?? []) as Ban[]);
    } catch (error: any) {
      setMessage(`Não foi possível carregar o histórico de suspensões: ${error.message}`);
    } finally {
      setLoadingBans(false);
    }
  }

  async function applyBan() {
    if (!selectedUser || !adminUserId || savingBan) return;
    const reason = banReason.trim();
    if (!reason) {
      setMessage('Informe o motivo da suspensão.');
      return;
    }
    if (selectedUser.contentAuthorId === adminUserId) {
      setMessage('Você não pode suspender sua própria conta.');
      return;
    }
    if (banHistory.some(isBanActive)) {
      setMessage('Este usuário já possui uma suspensão ativa. Revogue-a antes de aplicar outra.');
      return;
    }

    const now = new Date();
    let endsAt: string | null = null;
    if (selectedDuration !== 'permanent') {
      const hours = selectedDuration === '24h' ? 24 : selectedDuration === '7d' ? 24 * 7 : 24 * 30;
      endsAt = new Date(now.getTime() + hours * 60 * 60 * 1000).toISOString();
    }

    setSavingBan(true);
    setMessage('');
    try {
      const { data, error } = await supabase.from('user_bans').insert({
        user_id: selectedUser.contentAuthorId,
        banned_by: adminUserId,
        reason,
        starts_at: now.toISOString(),
        ends_at: endsAt,
      }).select('id, user_id, banned_by, reason, starts_at, ends_at, revoked_at, created_at').single();
      if (error) throw error;
      setBanHistory(current => [data as Ban, ...current]);
      setBanReason('');
      setMessage('Suspensão registrada com sucesso.');
    } catch (error: any) {
      setMessage(`Não foi possível aplicar a suspensão: ${error.message}`);
    } finally {
      setSavingBan(false);
    }
  }

  async function revokeBan(ban: Ban) {
    if (!adminUserId || savingBan) return;
    setSavingBan(true);
    setMessage('');
    try {
      const { error } = await supabase.from('user_bans').update({
        revoked_at: new Date().toISOString(),
        revoked_by: adminUserId,
      }).eq('id', ban.id);
      if (error) throw error;
      setBanHistory(current => current.map(item => item.id === ban.id
        ? { ...item, revoked_at: new Date().toISOString() } : item));
      setMessage('Suspensão revogada. O usuário poderá voltar a utilizar o aplicativo.');
    } catch (error: any) {
      setMessage(`Não foi possível revogar a suspensão: ${error.message}`);
    } finally {
      setSavingBan(false);
    }
  }

  const visibleReports = filter === 'todas' ? reports : reports.filter(r => r.status === filter);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>MIAUCONECTA · ADMINISTRAÇÃO</Text>
        <Text style={styles.heading}>Central de moderação</Text>
        <Text style={styles.subtitle}>Analise denúncias e gerencie medidas aplicadas aos usuários.</Text>
        {loading ? <View style={styles.center}><ActivityIndicator size="large" color={C.green} /><Text style={styles.muted}>Carregando denúncias...</Text></View>
        : !isAdmin ? <View style={styles.empty}><Text style={styles.emptyTitle}>Acesso restrito</Text><Text style={styles.muted}>Esta conta não possui permissão de administração.</Text></View>
        : <>
          <View style={styles.summaryRow}>
            <View style={styles.summary}><Text style={styles.summaryNumber}>{reports.length}</Text><Text style={styles.summaryLabel}>Total</Text></View>
            <View style={styles.summary}><Text style={styles.summaryNumber}>{reports.filter(r => r.status === 'pendente').length}</Text><Text style={styles.summaryLabel}>Pendentes</Text></View>
            <View style={styles.summary}><Text style={styles.summaryNumber}>{reports.filter(r => r.status === 'em_analise').length}</Text><Text style={styles.summaryLabel}>Em análise</Text></View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {[['todas', 'Todas'], ['pendente', 'Pendentes'], ['em_analise', 'Em análise'], ['resolvida', 'Resolvidas'], ['rejeitada', 'Rejeitadas']].map(([value, label]) => (
              <Pressable key={value} onPress={() => setFilter(value)} style={[styles.filter, filter === value && styles.filterActive]}>
                <Text style={[styles.filterText, filter === value && styles.filterTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {!!message && <Text style={styles.feedback}>{message}</Text>}

          {selectedUser && (
            <View style={styles.managementCard}>
              <View style={styles.managementHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.managementTitle}>Gerenciar usuário</Text>
                  <Text style={styles.muted}>{selectedUser.contentAuthor} {selectedUser.contentUsername ? `· @${selectedUser.contentUsername}` : ''}</Text>
                </View>
                <Pressable onPress={() => setSelectedUser(null)} style={styles.closeButton}>
                  <Text style={styles.closeText}>Fechar ×</Text>
                </Pressable>
              </View>

              <Text style={styles.sectionTitle}>Histórico de suspensões</Text>
              {loadingBans ? <ActivityIndicator color={C.green} /> : banHistory.length === 0
                ? <Text style={styles.muted}>Nenhuma suspensão registrada para este usuário.</Text>
                : banHistory.map(ban => (
                  <View key={ban.id} style={styles.historyItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyTitle}>
                        {ban.revoked_at ? 'Suspensão revogada' : isBanActive(ban) ? 'Suspensão ativa' : 'Suspensão encerrada'}
                      </Text>
                      <Text style={styles.historyText}>{ban.reason}</Text>
                      <Text style={styles.historyDate}>Início: {formatDate(ban.starts_at)}</Text>
                      <Text style={styles.historyDate}>Término: {ban.ends_at ? formatDate(ban.ends_at) : 'Permanente'}</Text>
                    </View>
                    {isBanActive(ban) && (
                      <Pressable style={styles.revokeButton} onPress={() => revokeBan(ban)} disabled={savingBan}>
                        <Text style={styles.revokeText}>Revogar</Text>
                      </Pressable>
                    )}
                  </View>
                ))}

              <Text style={styles.sectionTitle}>Aplicar nova suspensão</Text>
              <Text style={styles.fieldLabel}>Duração</Text>
              <View style={styles.durationGrid}>
                {durations.map(item => (
                  <Pressable key={item.value}
                    onPress={() => setSelectedDuration(item.value)}
                    style={[styles.durationOption, selectedDuration === item.value && styles.durationSelected]}>
                    <Text style={[styles.durationLabel, selectedDuration === item.value && styles.durationLabelSelected]}>{item.label}</Text>
                    <Text style={[styles.durationDescription, selectedDuration === item.value && styles.durationLabelSelected]}>{item.description}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.fieldLabel}>Motivo da suspensão *</Text>
              <TextInput
                style={styles.reasonInput}
                value={banReason}
                onChangeText={setBanReason}
                placeholder="Descreva a infração e o motivo da medida..."
                placeholderTextColor={C.gray}
                multiline
              />
              <Pressable style={[styles.banButton, (savingBan || loadingBans || banHistory.some(isBanActive)) && styles.disabledButton]}
                onPress={applyBan}
                disabled={savingBan || loadingBans || banHistory.some(isBanActive)}>
                {savingBan ? <ActivityIndicator color={C.white} /> : <Text style={styles.banButtonText}>Aplicar suspensão</Text>}
              </Pressable>
              {banHistory.some(isBanActive) && <Text style={styles.warningText}>Este usuário já está suspenso. Revogue a suspensão atual antes de aplicar outra.</Text>}
            </View>
          )}

          {visibleReports.length === 0 ? <View style={styles.empty}><Text style={styles.emptyEmoji}>🐾</Text><Text style={styles.emptyTitle}>Nenhuma denúncia nesta categoria</Text><Text style={styles.muted}>Quando alguém denunciar uma publicação ou comentário, ele aparecerá aqui.</Text></View>
          : visibleReports.map(report => (
            <View key={`${report.kind}-${report.id}`} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.kind}>{report.kind.toUpperCase()}</Text>
                <Text style={styles.status}>{statusLabels[report.status]}</Text>
              </View>
              <Text style={styles.reason}>Motivo: {report.reason}</Text>
              <Text style={styles.contentLabel}>Conteúdo denunciado · {report.contentAuthor}</Text>
              <Text style={styles.reportedContent}>{report.content}</Text>
              {!!report.details && <><Text style={styles.contentLabel}>Detalhes informados</Text><Text style={styles.details}>{report.details}</Text></>}
              <Text style={styles.date}>Recebida em {formatDate(report.createdAt)}</Text>
              <Text style={styles.contentLabel}>Observações administrativas</Text>
              <TextInput
                style={styles.notes}
                value={notes[report.id] ?? ''}
                onChangeText={value => setNotes(current => ({ ...current, [report.id]: value }))}
                placeholder="Anotações internas (opcional)"
                placeholderTextColor={C.gray}
                multiline
              />
              <View style={styles.actions}>
                <Pressable style={styles.secondaryButton} onPress={() => updateReport(report, 'em_analise')} disabled={savingId === report.id}><Text style={styles.secondaryText}>Em análise</Text></Pressable>
                <Pressable style={styles.primaryButton} onPress={() => updateReport(report, 'resolvida')} disabled={savingId === report.id}><Text style={styles.primaryText}>Resolver</Text></Pressable>
                <Pressable style={styles.rejectButton} onPress={() => updateReport(report, 'rejeitada')} disabled={savingId === report.id}><Text style={styles.rejectText}>Rejeitar</Text></Pressable>
              </View>
              <Pressable style={styles.manageButton} onPress={() => openUserManagement(report)}>
                <Text style={styles.manageButtonText}>Gerenciar usuário · {report.contentAuthor}</Text>
              </Pressable>
              {savingId === report.id && <ActivityIndicator color={C.green} style={{ marginTop: 8 }} />}
            </View>
          ))}
        </>}
        <Pressable style={styles.refresh} onPress={loadReports}><Text style={styles.refreshText}>↻ Atualizar denúncias</Text></Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { width: '100%', maxWidth: 820, alignSelf: 'center', padding: 20, paddingTop: 28, paddingBottom: 40 },
  eyebrow: { color: C.green, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  heading: { color: C.text, fontSize: 25, fontWeight: '800', marginTop: 7 },
  subtitle: { color: C.gray, fontSize: 12, marginTop: 6, marginBottom: 18 },
  summaryRow: { flexDirection: 'row', gap: 9, marginBottom: 18 },
  summary: { flex: 1, backgroundColor: C.white, borderColor: C.border, borderWidth: 1, borderRadius: 14, padding: 13 },
  summaryNumber: { color: C.text, fontSize: 22, fontWeight: '800' },
  summaryLabel: { color: C.gray, fontSize: 10, marginTop: 3 },
  filters: { gap: 8, paddingBottom: 15 },
  filter: { borderWidth: 1, borderColor: C.border, backgroundColor: C.white, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 20 },
  filterActive: { backgroundColor: C.green, borderColor: C.green },
  filterText: { color: C.gray, fontSize: 11, fontWeight: '600' },
  filterTextActive: { color: C.white },
  card: { backgroundColor: C.white, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 15, marginBottom: 12 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  kind: { color: C.green, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  status: { color: C.gray, fontSize: 10, fontWeight: '700' },
  reason: { color: C.text, fontSize: 13, fontWeight: '800', marginBottom: 10 },
  contentLabel: { color: C.gray, fontSize: 10, fontWeight: '700', marginTop: 9, marginBottom: 5 },
  reportedContent: { color: C.text, fontSize: 12, lineHeight: 19, backgroundColor: '#F7F8F3', padding: 10, borderRadius: 9 },
  details: { color: C.text, fontSize: 11, lineHeight: 17 },
  date: { color: C.gray, fontSize: 9, marginTop: 10 },
  notes: { minHeight: 55, borderWidth: 1, borderColor: C.border, borderRadius: 9, padding: 10, color: C.text, fontSize: 11, backgroundColor: '#FCFCFA', outlineStyle: 'none' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 12 },
  primaryButton: { backgroundColor: C.green, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 10 },
  primaryText: { color: C.white, fontSize: 10, fontWeight: '800' },
  secondaryButton: { backgroundColor: C.light, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 10 },
  secondaryText: { color: C.green, fontSize: 10, fontWeight: '800' },
  rejectButton: { backgroundColor: C.paleRed, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 10 },
  rejectText: { color: C.red, fontSize: 10, fontWeight: '800' },
  manageButton: { backgroundColor: '#EEF2E9', borderRadius: 10, padding: 12, marginTop: 12, alignItems: 'center' },
  manageButtonText: { color: C.green, fontSize: 11, fontWeight: '800' },
  managementCard: { backgroundColor: C.white, borderWidth: 1, borderColor: C.green, borderRadius: 16, padding: 16, marginBottom: 16 },
  managementHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  managementTitle: { color: C.text, fontSize: 17, fontWeight: '800' },
  closeButton: { padding: 8 },
  closeText: { color: C.gray, fontSize: 11, fontWeight: '700' },
  sectionTitle: { color: C.text, fontSize: 13, fontWeight: '800', marginTop: 15, marginBottom: 9 },
  historyItem: { backgroundColor: '#F7F8F3', borderRadius: 10, padding: 11, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  historyTitle: { color: C.text, fontSize: 11, fontWeight: '800' },
  historyText: { color: C.text, fontSize: 11, marginTop: 4 },
  historyDate: { color: C.gray, fontSize: 9, marginTop: 3 },
  revokeButton: { backgroundColor: C.paleRed, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 },
  revokeText: { color: C.red, fontSize: 10, fontWeight: '800' },
  fieldLabel: { color: C.text, fontSize: 11, fontWeight: '800', marginTop: 11, marginBottom: 7 },
  durationGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  durationOption: { width: '48%', flexGrow: 1, borderWidth: 1, borderColor: C.border, borderRadius: 10, padding: 10, backgroundColor: '#FCFCFA' },
  durationSelected: { borderColor: C.green, backgroundColor: C.light },
  durationLabel: { color: C.text, fontSize: 11, fontWeight: '800' },
  durationDescription: { color: C.gray, fontSize: 9, marginTop: 3 },
  durationLabelSelected: { color: C.green },
  reasonInput: { minHeight: 75, borderWidth: 1, borderColor: C.border, borderRadius: 10, padding: 11, color: C.text, fontSize: 11, backgroundColor: '#FCFCFA', textAlignVertical: 'top' },
  banButton: { backgroundColor: C.red, borderRadius: 10, padding: 13, alignItems: 'center', marginTop: 13 },
  banButtonText: { color: C.white, fontSize: 11, fontWeight: '800' },
  disabledButton: { opacity: 0.5 },
  warningText: { color: C.red, fontSize: 10, marginTop: 8, lineHeight: 15 },
  empty: { backgroundColor: C.white, borderRadius: 15, borderWidth: 1, borderColor: C.border, padding: 25, alignItems: 'center' },
  emptyEmoji: { fontSize: 30, marginBottom: 8 },
  emptyTitle: { color: C.text, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  muted: { color: C.gray, fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 6 },
  center: { padding: 35, alignItems: 'center' },
  feedback: { color: C.green, fontSize: 11, marginBottom: 10 },
  refresh: { alignSelf: 'center', padding: 13, marginTop: 6 },
  refreshText: { color: C.green, fontSize: 11, fontWeight: '800' },
});
