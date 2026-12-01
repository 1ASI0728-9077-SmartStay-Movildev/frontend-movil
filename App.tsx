import NetInfo from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import BiometricGate from './src/components/BiometricGate';
import SavedCardsScreen from './src/screens/SavedCardsScreen';
import NearbyScreen from './src/screens/NearbyScreen';
import { Card } from './src/offline/cards';
import type { Room } from './src/api/types';
import { colors, Icon, IconName, Logo, OfflineScreen } from './src/components/ui';
import AccountScreen from './src/screens/AccountScreen';
import AdminHome from './src/screens/admin/AdminHome';
import BookingsScreen from './src/screens/BookingsScreen';
import ConciergeScreen from './src/screens/ConciergeScreen';
import type { StayDates } from './src/screens/ConciergeScreen';
import ExploreScreen from './src/screens/ExploreScreen';
import LoginScreen from './src/screens/LoginScreen';
import RoomDetailScreen from './src/screens/RoomDetailScreen';
import RoomsScreen from './src/screens/RoomsScreen';
import { SessionProvider, useSession } from './src/state/session';

type Tab = 'manage' | 'rooms' | 'concierge' | 'bookings' | 'account';

const tabLabels: Record<Tab, string> = {
  manage: 'Gestión',
  rooms: 'Habitaciones',
  concierge: 'Asistente',
  bookings: 'Reservas',
  account: 'Perfil',
};

const tabIcons: Record<Tab, [IconName, IconName]> = {
  manage: ['grid-outline', 'grid'],
  rooms: ['bed-outline', 'bed'],
  concierge: ['chatbubbles-outline', 'chatbubbles'],
  bookings: ['calendar-outline', 'calendar'],
  account: ['person-outline', 'person'],
};

function Main({
  online,
  initialRoom,
}: {
  online: boolean;
  initialRoom?: Room | null;
}) {
  const { user, isAdmin, logout } = useSession();
  // Los administradores ven además el panel de gestión.
  const tabs: Tab[] = isAdmin
    ? ['manage', 'rooms', 'concierge', 'bookings', 'account']
    : ['rooms', 'concierge', 'bookings', 'account'];
  const [tab, setTab] = useState<Tab>(isAdmin ? 'manage' : 'rooms');
  const [selected, setSelected] = useState<Room | null>(initialRoom ?? null);
  const [dates, setDates] = useState<StayDates | null>(null);
  const [exploring, setExploring] = useState(false);
  // Cambia para reiniciar la pestaña al volver a tocarla.
  const [nonce, setNonce] = useState(0);

  if (!user) return <LoginScreen />;
  if (!online) return <OfflineScreen />;
  const closeRoom = () => {
    setSelected(null);
    setDates(null);
    setExploring(false);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={s.header}>
        <Logo size={44} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={s.welcome}>Bienvenido</Text>
          <Text style={s.headerTitle} numberOfLines={1}>
            {user?.username}
          </Text>
        </View>
        <Pressable onPress={() => logout()} hitSlop={8} style={s.roundBtn} accessibilityLabel="Cerrar sesión">
          <Icon name="log-out-outline" size={20} />
        </Pressable>
      </View>

      <View style={{ flex: 1 }}>
        {selected && exploring ? (
          <ExploreScreen room={selected} onBack={() => setExploring(false)} />
        ) : selected ? (
          <RoomDetailScreen
            room={selected}
            initialDates={dates}
            onExplore={() => setExploring(true)}
            onBack={closeRoom}
            onBooked={() => {
              closeRoom();
              setTab('bookings');
              setNonce((n) => n + 1);
            }}
          />
        ) : null}
        {/* Buscar y Asistente siguen montados para conservar los resultados al volver de una habitación. */}
        <View style={!selected && tab === 'rooms' ? s.fill : s.hidden}>
          <RoomsScreen onSelect={setSelected} />
        </View>
        <View style={!selected && tab === 'concierge' ? s.fill : s.hidden}>
          <ConciergeScreen
            onSelect={(room, d) => {
              setDates(d);
              setSelected(room);
            }}
          />
        </View>
        {!selected && tab === 'manage' && <AdminHome key={`m${nonce}`} />}
        {!selected && tab === 'bookings' && <BookingsScreen key={`b${nonce}`} />}
        {!selected && tab === 'account' && <AccountScreen />}
      </View>

      <View style={s.tabs}>
        {tabs.map((t) => (
          <Pressable
            key={t}
            style={s.tab}
            onPress={() => {
              closeRoom();
              setTab(t);
              setNonce((n) => n + 1);
            }}
          >
            {(() => {
              const active = tab === t && !selected;
              return (
                <>
                  <View style={[s.tabIcon, active && s.tabIconOn]}>
                    <Icon name={tabIcons[t][active ? 1 : 0]} size={21} color={active ? '#fff' : colors.muted} />
                  </View>
                  <Text numberOfLines={1} style={[s.tabText, active && { color: colors.primary, fontWeight: '700' }]}>
                    {tabLabels[t]}
                  </Text>
                </>
              );
            })()}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Shell({ online }: { online: boolean }) {
  const { user } = useSession();
  const [page, setPage] = useState<'app' | 'saved' | 'receive' | 'share'>(
    'app',
  );
  const [card, setCard] = useState<Card | undefined>();
  const [current, setCurrent] = useState<Room | null>(null);
  const [notice, setNotice] = useState('');
  const publicView =
    page === 'receive' || page === 'share' ? (
      <NearbyScreen
        card={page === 'share' ? card : undefined}
        onBack={() => setPage('saved')}
      />
    ) : page === 'saved' ? (
      <SavedCardsScreen
        online={online}
        onShare={(c) => {
          setCard(c);
          setPage('share');
        }}
        onCurrent={(r) => {
          if (!user) {
            setNotice('Inicia sesión para consultar el catálogo y reservar.');
            setPage('app');
          } else {
            setCurrent(r);
            setPage('app');
          }
        }}
      />
    ) : null;
  return (
    <View style={{ flex: 1 }}>
      <View style={s.segment}>
        {(
          [
            ['app', 'Inicio', 'home-outline'],
            ['saved', 'Fichas guardadas', 'bookmark-outline'],
            ['receive', 'Recibir ficha', 'radio-outline'],
          ] as const
        ).map(([key, label, icon]) => {
          const active = page === key || (key === 'receive' && page === 'share');
          return (
            <Pressable
              key={key}
              style={[s.segBtn, active && s.segBtnOn]}
              onPress={() => {
                setPage(key);
                if (key === 'app') setCurrent(null);
              }}
            >
              <Icon name={icon} size={15} color={active ? '#fff' : colors.primary} />
              <Text style={[s.segText, active && { color: '#fff' }]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {!!notice && <Text style={s.notice}>{notice}</Text>}
      {user ? (
        <BiometricGate key={`${user.id}:${user.token}`}>
          {publicView ?? <Main online={online} initialRoom={current} />}
        </BiometricGate>
      ) : (
        (publicView ?? (online ? <LoginScreen /> : <OfflineScreen />))
      )}
    </View>
  );
}
export default function App() {
  const [online, setOnline] = useState(true);
  useEffect(
    () =>
      NetInfo.addEventListener((st) =>
        setOnline(st.isConnected === true && st.isInternetReachable !== false),
      ),
    [],
  );
  return (
    <SessionProvider>
      <SafeAreaView style={s.root}>
        <StatusBar style="dark" />
        <Shell online={online} />
      </SafeAreaView>
    </SessionProvider>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingTop: 28 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  welcome: { fontSize: 12, color: colors.muted },
  headerTitle: { fontSize: 18, fontWeight: '800', color: colors.primary },
  roundBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1.5, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingBottom: 4,
  },
  tab: { flex: 1, paddingTop: 8, paddingBottom: 6, alignItems: 'center', gap: 2 },
  tabIcon: { width: 40, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  tabIconOn: { backgroundColor: colors.primary },
  tabText: { color: colors.muted, fontSize: 11 },
  segment: { flexDirection: 'row', gap: 6, padding: 8, backgroundColor: colors.bg },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: '#fff',
  },
  segBtnOn: { backgroundColor: colors.primary },
  segText: { color: colors.primary, fontSize: 12, fontWeight: '600' },
  notice: { color: colors.warn, backgroundColor: colors.accentSoft, padding: 10, marginHorizontal: 8, borderRadius: 10 },
  fill: { flex: 1 },
  hidden: { display: 'none' },
});
