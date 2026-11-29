
import { Tabs } from 'expo-router';
import { Text } from 'react-native';

const icons: Record<string, string> = {
  index: '⌂',
  explore: '⌕',
  publicar: '+',
  avisos: '♡',
  perfil: '♙',
};

const labels: Record<string, string> = {
  index: 'Início',
  explore: 'Explorar',
  publicar: 'Publicar',
  avisos: 'Avisos',
  perfil: 'Perfil',
};

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: '#647761',
        tabBarInactiveTintColor: '#85877D',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#EAEAE3',
          height: 68,
          paddingTop: 8,
          paddingBottom: 8,
        },
        tabBarLabel: labels[route.name] ?? route.name,
        tabBarIcon: ({ color }) => (
          <Text style={{ color, fontSize: 23 }}>
            {icons[route.name] ?? '•'}
          </Text>
        ),
      })}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="publicar" />
      <Tabs.Screen name="avisos" />
      <Tabs.Screen name="perfil" />
    </Tabs>
  );
}
