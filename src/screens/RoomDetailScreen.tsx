import NearbyScreen from './NearbyScreen';
import { Card, fromRoom, saveCard } from '../offline/cards';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../api/client';
import type { Booking, Room } from '../api/types';
import { Button, colors, ErrorText, Icon } from '../components/ui';
import { useSession } from '../state/session';
import PaymentScreen from './PaymentScreen';
import { StayDatesPicker } from '../components/DatePicker';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseDate(s: string): Date | null {
  if (!DATE_RE.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s
    ? null
    : d;
}

export default function RoomDetailScreen({
  room,
  onBack,
  onBooked,
  onExplore,
  initialDates,
}: {
  room: Room;
  initialDates?: { checkIn: string; checkOut: string } | null;
  onBack: () => void;
  onBooked: () => void;
  onExplore: () => void;
}) {
  const { user, profile } = useSession();
  // Si el usuario tiene perfil, se proponen su nombre y correo.
  const [guestName, setGuestName] = useState(profile?.fullName ?? '');
  const [guestEmail, setGuestEmail] = useState(profile?.email ?? '');
  const [paying, setPaying] = useState(false);
  const [checkIn, setCheckIn] = useState(initialDates?.checkIn ?? '');
  const [checkOut, setCheckOut] = useState(initialDates?.checkOut ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Booking | null>(null);
  // Ficha offline: guardar en el teléfono o compartir por Nearby.
  const [obtainedAt] = useState(() => new Date().toISOString());
  const [saved, setSaved] = useState('');
  const [sharing, setSharing] = useState<Card | null>(null);

  const inD = parseDate(checkIn);
  const outD = parseDate(checkOut);
  const nights =
    inD && outD ? Math.round((outD.getTime() - inD.getTime()) / 86400000) : 0;
  const validNights = nights >= 1 && nights <= 30;
  const canSubmit =
    guestName.trim() &&
    /\S+@\S+\.\S+/.test(guestEmail) &&
    validNights &&
    room.isBookable;

  const submit = async () => {
    setError(null);
    setLoading(true);
    try {
      const b = await api.createBooking({
        roomId: room.roomId,
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        checkInDate: checkIn,
        checkOutDate: checkOut,
      });
      setDone(b);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado');
    } finally {
      setLoading(false);
    }
  };

  if (sharing) {
    return <NearbyScreen card={sharing} onBack={() => setSharing(null)} />;
  }

  if (done && paying) {
    return <PaymentScreen booking={done} onBack={() => setPaying(false)} onDone={onBooked} />;
  }

  if (done) {
    return (
      <ScrollView contentContainerStyle={s.container}>
        <Text style={s.title}>¡Reserva creada!</Text>
        <Text style={s.line}>Código: #{done.id}</Text>
        <Text style={s.line}>
          {done.checkInDate.slice(0, 10)} → {done.checkOutDate.slice(0, 10)}
        </Text>
        <Text style={s.line}>
          Total: {done.currency} {done.totalAmount.toFixed(2)}
        </Text>
        <Text style={s.line}>Estado: {done.status}</Text>
        <Text style={s.note}>La reserva queda pendiente y vence en 15 minutos si no se paga.</Text>
        <Button title="Pagar ahora" onPress={() => setPaying(true)} />
        <Button title="Pagar después (ver mis reservas)" variant="outline" onPress={onBooked} />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={s.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={s.hero}>
        <Pressable onPress={onBack} hitSlop={10} style={s.backRow}>
          <Icon name="chevron-back" size={18} color="#fff" />
          <Text style={s.backText}>Volver</Text>
        </Pressable>
        <Text style={s.heroTitle}>{room.hotelName}</Text>
        <Text style={s.heroSub}>
          {room.roomTypeName} · {room.district}, {room.city}
        </Text>
        <View style={s.pricePill}>
          <Text style={s.pricePillText}>
            {room.currency} {room.nightlyPrice.toFixed(2)} / noche
          </Text>
        </View>
      </View>

      <View style={s.infoCard}>
        <View style={s.infoRow}>
          <Icon name="people-outline" size={18} />
          <Text style={s.line}>Capacidad: {room.capacity}</Text>
        </View>
        {room.areaM2 ? (
          <View style={s.infoRow}>
            <Icon name="resize-outline" size={18} />
            <Text style={s.line}>{room.areaM2} m²</Text>
          </View>
        ) : null}
        {room.bedSummary ? (
          <View style={s.infoRow}>
            <Icon name="bed-outline" size={18} />
            <Text style={s.line}>{room.bedSummary}</Text>
          </View>
        ) : null}
        {room.amenities.length > 0 && (
          <View style={s.amenities}>
            {room.amenities.map((a) => (
              <View key={a} style={s.amenity}>
                <Text style={s.amenityText}>{a}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {(room.hasVr || room.tourPath) && (
        <Button title="Explorar en 3D / 360°" variant="navy" onPress={onExplore} />
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button
            title="Guardar ficha"
            variant="outline"
            small
            onPress={() => {
              try {
                void saveCard(fromRoom(room, obtainedAt))
                  .then(() => setSaved('Ficha pública guardada para consultar sin internet.'))
                  .catch((e) => setError(String(e)));
              } catch (e) {
                setError(String(e));
              }
            }}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Compartir cerca"
            variant="outline"
            small
            onPress={() => {
              try {
                setSharing(fromRoom(room, obtainedAt));
              } catch (e) {
                setError(String(e));
              }
            }}
          />
        </View>
      </View>
      {!!saved && <Text style={{ color: colors.ok }}>{saved}</Text>}

      <View style={{ height: 8 }} />
      <Text style={s.section}>Reservar</Text>
      <TextInput
        style={s.input}
        placeholder="Nombre del huésped"
        value={guestName}
        onChangeText={setGuestName}
      />
      <TextInput
        style={s.input}
        placeholder="Correo"
        value={guestEmail}
        onChangeText={setGuestEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <StayDatesPicker
        checkIn={checkIn}
        checkOut={checkOut}
        onChange={(a, b) => {
          setCheckIn(a);
          setCheckOut(b);
        }}
      />

      {validNights ? (
        <Text style={s.line}>
          {nights} noche(s) · Total estimado: {room.currency}{' '}
          {(nights * room.nightlyPrice).toFixed(2)}
        </Text>
      ) : checkIn && checkOut ? (
        <Text style={s.muted}>
          La estadía debe ser de 1 a 30 noches con fechas válidas.
        </Text>
      ) : null}
      {!user && <Text style={s.muted}>Debes iniciar sesión.</Text>}
      <ErrorText message={error} />
      <Button
        title="Reservar"
        onPress={submit}
        loading={loading}
        disabled={!canSubmit}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { padding: 16, gap: 10, paddingBottom: 32 },
  title: { fontSize: 22, fontWeight: '800', color: colors.primary, marginTop: 8 },
  section: { fontSize: 18, fontWeight: '700', color: colors.primary, borderLeftWidth: 4, borderLeftColor: colors.accent, paddingLeft: 8 },
  hero: { backgroundColor: colors.primary, borderRadius: 18, padding: 18, gap: 4 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginBottom: 6 },
  backText: { color: '#fff', fontWeight: '600' },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  heroSub: { color: '#D8DDF0', fontSize: 15 },
  pricePill: { alignSelf: 'flex-start', backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6, marginTop: 10 },
  pricePillText: { color: '#fff', fontWeight: '800' },
  infoCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, gap: 8, elevation: 3, shadowColor: '#1B2A4E', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amenities: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  amenity: { backgroundColor: colors.soft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  amenityText: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  muted: { color: colors.muted },
  line: { fontSize: 16, color: colors.text },
  note: { color: colors.warn, marginVertical: 8 },
  price: { fontSize: 18, fontWeight: '700', color: colors.primary },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
  },
});
