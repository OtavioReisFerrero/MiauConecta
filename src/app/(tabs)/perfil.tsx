import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { supabase } from '../../lib/supabase';

const C = {
  bg: '#F8F7F2',
  white: '#FFFFFF',
  green: '#647761',
  light: '#E5EBDD',
  text: '#354638',
  gray: '#85877D',
  border: '#EAEAE3',
};

type Cat = {
  id: string;
  name: string;
  age: string | null;
  breed: string | null;
};

type CareReminder = {
  id: string;
  user_id: string;
  cat_id: string | null;
  title: string;
  description: string | null;
  reminder_date: string;
  is_completed: boolean;
  created_at: string;
};

type CatPost = {
  id: string;
  title: string;
  description: string;
  category: string;
  created_at: string;
};

export default function ProfileScreen() {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');

  const [editing, setEditing] = useState(false);
  const [addingCat, setAddingCat] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [userId, setUserId] = useState('');
  const [cats, setCats] = useState<Cat[]>([]);
  const [publications, setPublications] = useState(0);

  const [catName, setCatName] = useState('');
  const [catAge, setCatAge] = useState('');
  const [catBreed, setCatBreed] = useState('');

  const [catToRemove, setCatToRemove] = useState<Cat | null>(null);

  // PERFIL INDIVIDUAL DOS GATINHOS
  const [expandedCat, setExpandedCat] = useState<string | null>(null);
  const [catPosts, setCatPosts] = useState<Record<string, CatPost[]>>({});
  const [loadingCatPosts, setLoadingCatPosts] = useState(false);

  // LEMBRETES DE CUIDADOS
  const [reminders, setReminders] = useState<CareReminder[]>([]);
  const [addingReminder, setAddingReminder] = useState(false);
  const [savingReminder, setSavingReminder] = useState(false);
  const [reminderMessage, setReminderMessage] = useState('');
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderDescription, setReminderDescription] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [reminderCatId, setReminderCatId] = useState('');

  useEffect(() => {
    loadProfile();
  }, []);

  // CARREGAR PERFIL
  async function loadProfile() {
    try {
      setLoading(true);

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Não foi possível identificar o usuário.');
      }

      const user = authData.user;
      setUserId(user.id);

      const [profileResult, catsResult, postsResult, remindersResult] =
        await Promise.all([
          supabase
            .from('profiles')
            .select('display_name, username, bio')
            .eq('id', user.id)
            .maybeSingle(),

          supabase
            .from('cats')
            .select('id, name, age, breed')
            .eq('user_id', user.id)
            .order('created_at', { ascending: true }),

          supabase
            .from('posts')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', user.id),

          supabase
            .from('care_reminders')
            .select('id, user_id, cat_id, title, description, reminder_type, reminder_date, is_completed, created_at')
            .eq('user_id', user.id)
            .order('reminder_date', { ascending: true }),
        ]);

      if (profileResult.error) throw profileResult.error;
      if (catsResult.error) throw catsResult.error;
      if (postsResult.error) throw postsResult.error;
      if (remindersResult.error) throw remindersResult.error;

      setName(profileResult.data?.display_name ?? '');
      setUsername(profileResult.data?.username ?? '');
      setBio(profileResult.data?.bio ?? '');

      setCats(catsResult.data ?? []);
      setPublications(postsResult.count ?? 0);
      setReminders(remindersResult.data ?? []);

    } catch (error: any) {
      Alert.alert(
        'Erro',
        error.message || 'Não foi possível carregar o perfil.'
      );
    } finally {
      setLoading(false);
    }
  }

  // SALVAR PERFIL
  async function saveProfile() {
    if (!name.trim()) {
      Alert.alert('Atenção', 'Informe seu nome.');
      return;
    }

    try {
      setSaving(true);

      const cleanUsername = username
        .trim()
        .replace(/^@/, '')
        .toLowerCase();

      const { error } = await supabase
        .from('profiles')
        .update({
          display_name: name.trim(),
          username: cleanUsername || null,
          bio: bio.trim(),
        })
        .eq('id', userId);

      if (error) throw error;

      setUsername(cleanUsername);
      setEditing(false);

      Alert.alert('Sucesso', 'Seu perfil foi atualizado!');

    } catch (error: any) {
      if (error.code === '23505') {
        Alert.alert(
          'Username indisponível',
          'Esse nome de usuário já está sendo utilizado.'
        );
      } else {
        Alert.alert(
          'Erro',
          error.message || 'Não foi possível salvar seu perfil.'
        );
      }
    } finally {
      setSaving(false);
    }
  }

  // CADASTRAR GATINHO
  async function addCat() {
    if (!catName.trim()) {
      Alert.alert('Atenção', 'Informe o nome do gatinho.');
      return;
    }

    try {
      const { data, error } = await supabase
        .from('cats')
        .insert({
          user_id: userId,
          name: catName.trim(),
          age: catAge.trim() || null,
          breed: catBreed.trim() || null,
        })
        .select('id, name, age, breed')
        .single();

      if (error) throw error;

      setCats(current => [...current, data]);

      setCatName('');
      setCatAge('');
      setCatBreed('');
      setAddingCat(false);

      Alert.alert('Sucesso', 'Gatinho cadastrado!');

    } catch (error: any) {
      Alert.alert(
        'Erro',
        error.message || 'Não foi possível cadastrar o gatinho.'
      );
    }
  }

  // REMOVER GATINHO
  async function removeCat() {
    if (!catToRemove || !userId || removing) return;

    try {
      setRemoving(true);

      const { data, error } = await supabase
        .from('cats')
        .delete()
        .eq('id', catToRemove.id)
        .eq('user_id', userId)
        .select('id');

      if (error) throw error;

      if (!data || data.length === 0) {
        throw new Error(
          'Nenhum registro foi excluído. Verifique as permissões da tabela cats no Supabase.'
        );
      }

      setCats(current =>
        current.filter(cat => cat.id !== catToRemove.id)
      );

      setCatPosts(current => {
        const updated = { ...current };
        delete updated[catToRemove.id];
        return updated;
      });

      if (expandedCat === catToRemove.id) {
        setExpandedCat(null);
      }

      setCatToRemove(null);

    } catch (error: any) {
      Alert.alert(
        'Erro ao remover',
        error.message || 'Não foi possível remover o gatinho.'
      );
    } finally {
      setRemoving(false);
    }
  }

  // CARREGAR PUBLICAÇÕES DE UM GATINHO
  async function loadCatPosts(catId: string) {
    try {
      setLoadingCatPosts(true);

      const { data, error } = await supabase
        .from('posts')
        .select('id, title, description, category, created_at')
        .eq('cat_id', catId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setCatPosts(current => ({
        ...current,
        [catId]: data ?? [],
      }));

    } catch (error: any) {
      Alert.alert(
        'Erro',
        error.message || 'Não foi possível carregar as publicações.'
      );
    } finally {
      setLoadingCatPosts(false);
    }
  }

  // ABRIR OU FECHAR FICHA DO GATINHO
  async function toggleCatDetails(catId: string) {
    if (expandedCat === catId) {
      setExpandedCat(null);
      return;
    }

    setExpandedCat(catId);

    if (!catPosts[catId]) {
      await loadCatPosts(catId);
    }
  }

  // CADASTRAR LEMBRETE
  async function addReminder() {
    setReminderMessage('');

    if (!userId) {
      setReminderMessage('Não foi possível identificar sua conta. Atualize a página e tente novamente.');
      return;
    }

    if (!reminderCatId || !cats.some(cat => cat.id === reminderCatId)) {
      setReminderMessage('Selecione um gatinho antes de salvar.');
      return;
    }

    if (!reminderTitle.trim()) {
      setReminderMessage('Digite um título para o lembrete.');
      return;
    }

    const dateValue = reminderDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
      setReminderMessage('Informe a data no formato AAAA-MM-DD. Exemplo: 2026-12-05.');
      return;
    }

    const parsedDate = new Date(`${dateValue}T12:00:00`);
    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.getFullYear() !== Number(dateValue.slice(0, 4)) ||
      parsedDate.getMonth() + 1 !== Number(dateValue.slice(5, 7)) ||
      parsedDate.getDate() !== Number(dateValue.slice(8, 10))
    ) {
      setReminderMessage('A data informada não é válida. Confira o dia, mês e ano.');
      return;
    }

    try {
      setSavingReminder(true);
      setReminderMessage('Salvando lembrete...');

      const { data, error } = await supabase
        .from('care_reminders')
        .insert({
          user_id: userId,
          cat_id: reminderCatId,
          title: reminderTitle.trim(),
          description: reminderDescription.trim() || null,
          reminder_type: 'geral',
          reminder_date: parsedDate.toISOString(),
          is_completed: false,
        })
        .select('id, user_id, cat_id, title, description, reminder_type, reminder_date, is_completed, created_at')
        .single();

      if (error) {
        throw error;
      }

      setReminders(current =>
        [...current, data].sort((a, b) =>
          a.reminder_date.localeCompare(b.reminder_date)
        )
      );
      setReminderTitle('');
      setReminderDescription('');
      setReminderDate('');
      setReminderCatId('');
      setReminderMessage('Lembrete cadastrado com sucesso!');
      setAddingReminder(false);
    } catch (error: any) {
      console.error('Erro ao cadastrar lembrete:', error);
      setReminderMessage(
        error?.message
          ? `Não foi possível salvar: ${error.message}`
          : 'Não foi possível cadastrar o lembrete. Verifique sua conexão e tente novamente.'
      );
    } finally {
      setSavingReminder(false);
    }
  }

  // MARCAR LEMBRETE COMO CONCLUÍDO
  async function toggleReminder(reminder: CareReminder) {
    try {
      const nextValue = !reminder.is_completed;
      const { error } = await supabase
        .from('care_reminders')
        .update({ is_completed: nextValue })
        .eq('id', reminder.id)
        .eq('user_id', userId);

      if (error) throw error;

      setReminders(current =>
        current.map(item =>
          item.id === reminder.id
            ? { ...item, is_completed: nextValue }
            : item
        )
      );
    } catch (error: any) {
      Alert.alert('Erro', error.message || 'Não foi possível atualizar o lembrete.');
    }
  }

  // EXCLUIR LEMBRETE
  async function deleteReminder(reminderId: string) {
    try {
      const { error } = await supabase
        .from('care_reminders')
        .delete()
        .eq('id', reminderId)
        .eq('user_id', userId);

      if (error) throw error;
      setReminders(current => current.filter(item => item.id !== reminderId));
    } catch (error: any) {
      Alert.alert('Erro', error.message || 'Não foi possível excluir o lembrete.');
    }
  }

  // SAIR DA CONTA
  async function handleLogout() {
    if (loggingOut) return;

    try {
      setLoggingOut(true);

      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      router.replace('/login');

    } catch (error: any) {
      Alert.alert(
        'Erro ao sair',
        error.message || 'Não foi possível encerrar sua sessão.'
      );
      setLoggingOut(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={C.green} />
        <Text style={styles.loadingText}>
          Carregando perfil...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>SUA COMUNIDADE</Text>
        <Text style={styles.heading}>Meu perfil</Text>

        {/* PERFIL DO USUÁRIO */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={{ fontSize: 45 }}>🐱</Text>
          </View>

          {editing ? (
            <>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Seu nome"
              />

              <TextInput
                style={styles.input}
                value={username}
                onChangeText={setUsername}
                placeholder="Nome de usuário"
                autoCapitalize="none"
              />

              <TextInput
                style={[styles.input, styles.bioInput]}
                value={bio}
                onChangeText={setBio}
                multiline
                placeholder="Sua descrição"
              />

              <Pressable
                style={styles.button}
                onPress={saveProfile}
                disabled={saving}
              >
                <Text style={styles.buttonText}>
                  {saving ? 'Salvando...' : 'Salvar perfil'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setEditing(false);
                  loadProfile();
                }}
              >
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.name}>
                {name || 'Novo usuário'}
              </Text>

              <Text style={styles.username}>
                @{username || 'usuario'}
              </Text>

              <Text style={styles.bio}>
                {bio || 'Conte um pouco sobre você e seus gatinhos!'}
              </Text>

              <Pressable
                style={styles.outlineButton}
                onPress={() => setEditing(true)}
              >
                <Text style={styles.outlineText}>
                  Editar perfil
                </Text>
              </Pressable>
            </>
          )}
        </View>

        {/* ESTATÍSTICAS */}
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{publications}</Text>
            <Text style={styles.statLabel}>Publicações</Text>
          </View>

          <View style={styles.stat}>
            <Text style={styles.statNumber}>—</Text>
            <Text style={styles.statLabel}>Seguidores</Text>
          </View>

          <View style={styles.stat}>
            <Text style={styles.statNumber}>{cats.length}</Text>
            <Text style={styles.statLabel}>Gatinhos</Text>
          </View>
        </View>

        {/* MEUS GATINHOS */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Meus gatinhos 🐾
            </Text>
            <Text style={styles.sectionSubtitle}>
              Conheça meus companheiros.
            </Text>
          </View>

          <Pressable
            style={styles.addButton}
            onPress={() => {
              setAddingCat(!addingCat);
              setCatToRemove(null);
            }}
          >
            <Text style={styles.addButtonText}>
              {addingCat ? 'Cancelar' : '+ Adicionar'}
            </Text>
          </Pressable>
        </View>

        {/* FORMULÁRIO DE CADASTRO */}
        {addingCat && (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>
              Cadastrar gatinho
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Nome *"
              value={catName}
              onChangeText={setCatName}
            />

            <TextInput
              style={styles.input}
              placeholder="Idade (ex.: 2 anos)"
              value={catAge}
              onChangeText={setCatAge}
            />

            <TextInput
              style={styles.input}
              placeholder="Raça (ex.: SRD)"
              value={catBreed}
              onChangeText={setCatBreed}
            />

            <Pressable
              style={styles.button}
              onPress={addCat}
            >
              <Text style={styles.buttonText}>
                Cadastrar gatinho
              </Text>
            </Pressable>
          </View>
        )}

        {/* LISTA DE GATINHOS */}
        {cats.length === 0 && (
          <View style={styles.emptyCats}>
            <Text style={{ fontSize: 32 }}>🐾</Text>
            <Text style={styles.emptyText}>
              Você ainda não cadastrou nenhum gatinho.
            </Text>
          </View>
        )}

        {cats.map(cat => {
          const expanded = expandedCat === cat.id;
          const publicationsOfCat = catPosts[cat.id] ?? [];

          return (
            <View key={cat.id} style={styles.catWrapper}>
              <View style={styles.catCard}>
                <View style={styles.catAvatar}>
                  <Text style={{ fontSize: 36 }}>🐈</Text>
                </View>

                <View style={styles.catInfo}>
                  <Text style={styles.catName}>{cat.name}</Text>
                  <Text style={styles.catDetails}>
                    {cat.age || 'Idade não informada'} · {cat.breed || 'Raça não informada'}
                  </Text>
                </View>

                <Pressable
                  onPress={() => setCatToRemove(cat)}
                  disabled={removing}
                >
                  <Text style={styles.removeText}>Remover</Text>
                </Pressable>
              </View>

              {/* BOTÃO PARA ABRIR FICHA */}
              <Pressable
                style={styles.detailsButton}
                onPress={() => toggleCatDetails(cat.id)}
              >
                <Text style={styles.detailsButtonText}>
                  {expanded ? 'Fechar ficha' : 'Ver perfil do gatinho'}
                </Text>

                <Text style={styles.detailsArrow}>
                  {expanded ? '⌃' : '⌄'}
                </Text>
              </Pressable>

              {/* FICHA INDIVIDUAL */}
              {expanded && (
                <View style={styles.catDetailsCard}>
                  <View style={styles.catProfileHeader}>
                    <View style={styles.catProfileAvatar}>
                      <Text style={{ fontSize: 42 }}>🐈</Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.catProfileName}>
                        {cat.name}
                      </Text>
                      <Text style={styles.catProfileSubtitle}>
                        Meu companheiro de quatro patas 💚
                      </Text>
                    </View>
                  </View>

                  <View style={styles.catInfoGrid}>
                    <View style={styles.catInfoBox}>
                      <Text style={styles.catInfoLabel}>IDADE</Text>
                      <Text style={styles.catInfoValue}>
                        {cat.age || 'Não informada'}
                      </Text>
                    </View>

                    <View style={styles.catInfoBox}>
                      <Text style={styles.catInfoLabel}>RAÇA</Text>
                      <Text style={styles.catInfoValue}>
                        {cat.breed || 'Não informada'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.catPublicationsHeader}>
                    <Text style={styles.catPublicationsTitle}>
                      Publicações de {cat.name}
                    </Text>
                  </View>

                  {loadingCatPosts && !catPosts[cat.id] ? (
                    <ActivityIndicator color={C.green} />
                  ) : publicationsOfCat.length === 0 ? (
                    <Text style={styles.noCatPosts}>
                      Ainda não há publicações associadas a {cat.name}.
                    </Text>
                  ) : (
                    publicationsOfCat.map(post => (
                      <View key={post.id} style={styles.catPostCard}>
                        <Text style={styles.catPostCategory}>
                          {post.category}
                        </Text>

                        <Text style={styles.catPostTitle}>
                          {post.title}
                        </Text>

                        <Text
                          style={styles.catPostDescription}
                          numberOfLines={3}
                        >
                          {post.description}
                        </Text>

                        <Text style={styles.catPostDate}>
                          {new Date(post.created_at).toLocaleDateString('pt-BR')}
                        </Text>
                      </View>
                    ))
                  )}
                </View>
              )}
            </View>
          );
        })}

        {/* CONFIRMAÇÃO DE REMOÇÃO */}
        {catToRemove && (
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>
              Remover {catToRemove.name}?
            </Text>

            <Text style={styles.confirmDescription}>
              Tem certeza de que deseja remover este gatinho
              do seu perfil? Essa ação não poderá ser desfeita.
            </Text>

            <Pressable
              style={[
                styles.deleteButton,
                removing && { opacity: 0.6 },
              ]}
              onPress={removeCat}
              disabled={removing}
            >
              {removing ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>
                  Sim, remover gatinho
                </Text>
              )}
            </Pressable>

            <Pressable
              style={styles.cancelButton}
              onPress={() => setCatToRemove(null)}
              disabled={removing}
            >
              <Text style={styles.cancelText}>
                Não, manter gatinho
              </Text>
            </Pressable>
          </View>
        )}

        {/* LEMBRETES DE CUIDADOS */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Cuidados e lembretes 🩺</Text>
            <Text style={styles.sectionSubtitle}>Não deixe nenhum cuidado passar.</Text>
          </View>
          <Pressable
            style={styles.addButton}
            onPress={() => {
              setReminderMessage('');
              setAddingReminder(current => !current);
            }}
          >
            <Text style={styles.addButtonText}>
              {addingReminder ? 'Cancelar' : '+ Lembrete'}
            </Text>
          </Pressable>
        </View>

        {addingReminder && (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Novo lembrete</Text>
            <Text style={styles.reminderLabel}>Gatinho</Text>
            {cats.length === 0 ? (
              <Text style={styles.noCatPosts}>Cadastre um gatinho antes de criar um lembrete.</Text>
            ) : (
              <View style={styles.catPicker}>
                {cats.map(cat => (
                  <Pressable
                    key={cat.id}
                    style={[
                      styles.catPickerItem,
                      reminderCatId === cat.id && styles.catPickerItemSelected,
                    ]}
                    onPress={() => setReminderCatId(cat.id)}
                  >
                    <Text style={[
                      styles.catPickerText,
                      reminderCatId === cat.id && styles.catPickerTextSelected,
                    ]}>{cat.name}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            <TextInput
              style={styles.input}
              placeholder="Título (ex.: Vacina antirrábica)"
              value={reminderTitle}
              onChangeText={setReminderTitle}
            />
            <TextInput
              style={[styles.input, styles.bioInput]}
              placeholder="Descrição (opcional)"
              value={reminderDescription}
              onChangeText={setReminderDescription}
              multiline
            />
            <TextInput
              style={styles.input}
              placeholder="Data (AAAA-MM-DD, ex.: 2026-12-05)"
              value={reminderDate}
              onChangeText={setReminderDate}
              keyboardType="numbers-and-punctuation"
            />
            {!!reminderMessage && (
              <Text style={styles.reminderFeedback}>{reminderMessage}</Text>
            )}
            <Pressable
              style={[styles.button, (savingReminder || cats.length === 0) && { opacity: 0.6 }]}
              onPress={() => { void addReminder(); }}
              disabled={savingReminder || cats.length === 0}
            >
              {savingReminder
                ? <ActivityIndicator color="#FFFFFF" />
                : <Text style={styles.buttonText}>Salvar lembrete</Text>}
            </Pressable>
          </View>
        )}

        {reminders.length === 0 ? (
          <View style={styles.emptyCats}>
            <Text style={{ fontSize: 30 }}>📅</Text>
            <Text style={styles.emptyText}>Você ainda não tem lembretes cadastrados.</Text>
          </View>
        ) : (
          reminders.map(reminder => {
            const linkedCat = cats.find(cat => cat.id === reminder.cat_id);
            return (
              <View key={reminder.id} style={[
                styles.reminderCard,
                reminder.is_completed && styles.reminderCompleted,
              ]}>
                <View style={styles.reminderTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[
                      styles.reminderTitle,
                      reminder.is_completed && styles.reminderTitleCompleted,
                    ]}>{reminder.title}</Text>
                    <Text style={styles.reminderMeta}>
                      {linkedCat?.name ?? 'Gatinho'} · {new Date(reminder.reminder_date).toLocaleDateString('pt-BR')}
                    </Text>
                  </View>
                  <Text style={styles.reminderIcon}>{reminder.is_completed ? '✅' : '🐾'}</Text>
                </View>
                {!!reminder.description && (
                  <Text style={styles.reminderDescription}>{reminder.description}</Text>
                )}
                <View style={styles.reminderActions}>
                  <Pressable onPress={() => toggleReminder(reminder)}>
                    <Text style={styles.reminderActionText}>
                      {reminder.is_completed ? 'Desfazer conclusão' : 'Marcar como concluído'}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => deleteReminder(reminder.id)}>
                    <Text style={styles.reminderDeleteText}>Excluir</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}

        {/* RODAPÉ E LOGOUT */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Feito com carinho para quem ama gatos. 💚
          </Text>

          <Pressable
            style={[
              styles.logoutButton,
              loggingOut && { opacity: 0.6 },
            ]}
            onPress={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut ? (
              <ActivityIndicator color="#B85D5D" />
            ) : (
              <Text style={styles.logoutText}>
                ↪ Sair da conta
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.bg,
  },

  loading: {
    flex: 1,
    backgroundColor: C.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    color: C.gray,
    marginTop: 12,
    fontSize: 13,
  },

  content: {
    padding: 22,
    paddingTop: 30,
    paddingBottom: 40,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
    color: C.green,
  },

  heading: {
    fontSize: 29,
    fontWeight: '800',
    color: C.text,
    marginTop: 8,
    marginBottom: 20,
  },

  profileCard: {
    backgroundColor: C.white,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },

  avatar: {
    width: 85,
    height: 85,
    borderRadius: 43,
    backgroundColor: C.light,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },

  name: {
    fontSize: 20,
    fontWeight: '800',
    color: C.text,
  },

  username: {
    fontSize: 12,
    color: C.gray,
    marginTop: 4,
  },

  bio: {
    fontSize: 12,
    color: C.gray,
    textAlign: 'center',
    marginTop: 13,
    lineHeight: 19,
  },

  outlineButton: {
    borderWidth: 1,
    borderColor: C.green,
    borderRadius: 10,
    paddingHorizontal: 22,
    paddingVertical: 10,
    marginTop: 16,
  },

  outlineText: {
    color: C.green,
    fontWeight: '700',
    fontSize: 12,
  },

  stats: {
    flexDirection: 'row',
    backgroundColor: C.white,
    borderRadius: 15,
    marginTop: 15,
    padding: 17,
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: C.border,
  },

  stat: {
    alignItems: 'center',
  },

  statNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: C.green,
  },

  statLabel: {
    fontSize: 10,
    color: C.gray,
    marginTop: 4,
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 29,
    marginBottom: 15,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: C.text,
  },

  sectionSubtitle: {
    fontSize: 11,
    color: C.gray,
    marginTop: 5,
  },

  addButton: {
    backgroundColor: C.green,
    padding: 10,
    borderRadius: 10,
  },

  addButtonText: {
    color: C.white,
    fontSize: 11,
    fontWeight: '700',
  },

  catWrapper: {
    marginBottom: 13,
  },

  catCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.white,
    padding: 14,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.border,
  },

  catAvatar: {
    width: 58,
    height: 58,
    borderRadius: 15,
    backgroundColor: C.light,
    alignItems: 'center',
    justifyContent: 'center',
  },

  catInfo: {
    flex: 1,
    marginLeft: 13,
  },

  catName: {
    fontSize: 14,
    fontWeight: '800',
    color: C.text,
  },

  catDetails: {
    fontSize: 11,
    color: C.gray,
    marginTop: 5,
  },

  removeText: {
    fontSize: 10,
    color: '#B85D5D',
    fontWeight: '600',
  },

  detailsButton: {
    backgroundColor: '#EDF0E9',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  detailsButtonText: {
    color: C.green,
    fontSize: 11,
    fontWeight: '700',
  },

  detailsArrow: {
    color: C.green,
    fontSize: 17,
  },

  catDetailsCard: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderTopWidth: 0,
    borderBottomLeftRadius: 15,
    borderBottomRightRadius: 15,
    padding: 16,
  },

  catProfileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 17,
  },

  catProfileAvatar: {
    width: 68,
    height: 68,
    borderRadius: 18,
    backgroundColor: C.light,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },

  catProfileName: {
    fontSize: 18,
    fontWeight: '800',
    color: C.text,
  },

  catProfileSubtitle: {
    fontSize: 10,
    color: C.gray,
    marginTop: 5,
  },

  catInfoGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },

  catInfoBox: {
    flex: 1,
    backgroundColor: C.bg,
    borderRadius: 11,
    padding: 12,
  },

  catInfoLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: C.gray,
    letterSpacing: 1,
  },

  catInfoValue: {
    fontSize: 12,
    fontWeight: '700',
    color: C.text,
    marginTop: 6,
  },

  catPublicationsHeader: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 15,
    marginBottom: 12,
  },

  catPublicationsTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: C.text,
  },

  noCatPosts: {
    fontSize: 11,
    color: C.gray,
    lineHeight: 18,
  },

  catPostCard: {
    backgroundColor: C.bg,
    padding: 13,
    borderRadius: 11,
    marginBottom: 9,
  },

  catPostCategory: {
    color: C.green,
    fontSize: 9,
    fontWeight: '800',
    marginBottom: 6,
  },

  catPostTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: C.text,
  },

  catPostDescription: {
    fontSize: 10,
    color: C.gray,
    lineHeight: 16,
    marginTop: 5,
  },

  catPostDate: {
    fontSize: 9,
    color: C.gray,
    marginTop: 8,
  },

  formCard: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 17,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: C.border,
    gap: 10,
  },

  formTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: C.text,
    marginBottom: 5,
  },

  input: {
    backgroundColor: '#FCFCFA',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 12,
    color: C.text,
    outlineStyle: 'none',
  },

  bioInput: {
    minHeight: 75,
    textAlignVertical: 'top',
  },

  button: {
    backgroundColor: C.green,
    padding: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },

  buttonText: {
    color: C.white,
    fontSize: 12,
    fontWeight: '800',
  },

  cancelText: {
    color: C.gray,
    fontSize: 12,
    marginTop: 12,
  },

  emptyCats: {
    alignItems: 'center',
    padding: 25,
    backgroundColor: C.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.border,
  },

  emptyText: {
    color: C.gray,
    fontSize: 12,
    marginTop: 10,
    textAlign: 'center',
  },

  confirmCard: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 20,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E8D5D5',
  },

  confirmTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: C.text,
  },

  confirmDescription: {
    fontSize: 12,
    color: C.gray,
    lineHeight: 19,
    marginTop: 9,
  },

  deleteButton: {
    backgroundColor: '#B85D5D',
    padding: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 16,
  },

  cancelButton: {
    alignItems: 'center',
    padding: 10,
    marginTop: 5,
  },

  reminderFeedback: {
    color: C.green,
    fontSize: 12,
    lineHeight: 18,
    paddingVertical: 4,
  },

  reminderLabel: {
    color: C.gray,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
  },

  catPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  catPickerItem: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: C.bg,
  },

  catPickerItemSelected: {
    backgroundColor: C.light,
    borderColor: C.green,
  },

  catPickerText: {
    color: C.gray,
    fontSize: 11,
    fontWeight: '600',
  },

  catPickerTextSelected: {
    color: C.green,
    fontWeight: '800',
  },

  reminderCard: {
    backgroundColor: C.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 15,
    marginBottom: 10,
  },

  reminderCompleted: {
    backgroundColor: '#F0F2ED',
    opacity: 0.8,
  },

  reminderTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  reminderTitle: {
    color: C.text,
    fontSize: 13,
    fontWeight: '800',
  },

  reminderTitleCompleted: {
    textDecorationLine: 'line-through',
    color: C.gray,
  },

  reminderMeta: {
    color: C.gray,
    fontSize: 10,
    marginTop: 5,
  },

  reminderIcon: {
    fontSize: 22,
    marginLeft: 10,
  },

  reminderDescription: {
    color: C.gray,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 10,
  },

  reminderActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 11,
    marginTop: 12,
  },

  reminderActionText: {
    color: C.green,
    fontSize: 10,
    fontWeight: '800',
  },

  reminderDeleteText: {
    color: '#B85D5D',
    fontSize: 10,
    fontWeight: '700',
  },

  footer: {
    alignItems: 'center',
    marginTop: 28,
  },

  footerText: {
    fontSize: 10,
    color: C.gray,
  },

  logoutButton: {
    marginTop: 25,
    paddingVertical: 13,
    paddingHorizontal: 25,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D9B8B8',
    backgroundColor: C.white,
    alignItems: 'center',
    width: '100%',
  },

  logoutText: {
    color: '#B85D5D',
    fontSize: 12,
    fontWeight: '700',
  },
});
