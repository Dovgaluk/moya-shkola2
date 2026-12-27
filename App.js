
import React, { useMemo, useState } from 'react';
import {
  SafeAreaView,
  StatusBar,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  Modal,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';

const C = {
  bg: '#080C12',
  panel: '#141B26',
  panel2: '#1B2431',
  line: '#303B4A',
  yellow: '#FFD21C',
  red: '#E33B36',
  white: '#F5F7FA',
  muted: '#9BA7B5',
  green: '#38C982'
};

const MENU = [
  'Главная',
  'Ученики',
  'Календарь занятий',
  'Касса',
  'Расходы',
  'Отчёты',
  'Автомобили',
  'Инструкторы',
  'Методисты',
  'Экзамены',
  'Документы',
  'Настройки'
];

const pad = n => String(n).padStart(2, '0');

const dateKey = date =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const dateLabel = date =>
  `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;

const addDays = (date, amount) => {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
};

const weekDay = date =>
  ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][date.getDay()];

export default function App() {
  const [screen, setScreen] = useState('Главная');
  const [drawer, setDrawer] = useState(false);
  const [query, setQuery] = useState('');

  const [students, setStudents] = useState([
    {
      id: 1,
      name: 'Иванов Сергей Петрович',
      phone: '+7 (978) 123-45-67',
      done: 17,
      total: 25,
      photo: null
    },
    {
      id: 2,
      name: 'Петрова Анна Викторовна',
      phone: '+7 (978) 234-56-78',
      done: 13,
      total: 25,
      photo: null
    },
    {
      id: 3,
      name: 'Сидоров Алексей Игоревич',
      phone: '+7 (978) 345-67-89',
      done: 20,
      total: 25,
      photo: null
    }
  ]);

  // Форма ученика
  const [studentModal, setStudentModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPhoto, setNewPhoto] = useState(null);

  // Календарь
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [bookings, setBookings] = useState([]);
  const [bookingModal, setBookingModal] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);

  const [workStart, setWorkStart] = useState('08');
  const [workEnd, setWorkEnd] = useState('20');

  const [showWorkSettings, setShowWorkSettings] = useState(false);

  const debt = 15000;

  const weekDates = useMemo(() => {
    const current = new Date(selectedDate);
    const day = current.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const monday = addDays(current, mondayOffset);

    return Array.from({ length: 7 }, (_, i) =>
      addDays(monday, i)
    );
  }, [selectedDate]);

  const hours = useMemo(() => {
    const start = Math.max(0, Math.min(23, Number(workStart) || 0));
    const end = Math.max(start + 1, Math.min(24, Number(workEnd) || 24));

    return Array.from(
      { length: Math.max(0, end - start) },
      (_, i) => start + i
    );
  }, [workStart, workEnd]);

  const card = (children, style = {}) => (
    <View style={[s.card, style]}>
      {children}
    </View>
  );

  const btn = (label, action, outline = false) => (
    <TouchableOpacity
      onPress={action}
      style={[s.btn, outline && s.outline]}
    >
      <Text style={[s.btnText, outline && { color: C.yellow }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  const openStudentForm = () => {
    setNewName('');
    setNewPhone('');
    setNewPhoto(null);
    setStudentModal(true);
  };

  const choosePhoto = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Нет доступа',
          'Разреши приложению доступ к фотографиям.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7
      });

      if (!result.canceled && result.assets?.length) {
        setNewPhoto(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось открыть галерею.');
    }
  };

  const saveStudent = () => {
    if (!newName.trim()) {
      Alert.alert('Заполни ФИО', 'Укажи имя ученика.');
      return;
    }

    setStudents(current => [
      ...current,
      {
        id: Date.now(),
        name: newName.trim(),
        phone: newPhone.trim(),
        done: 0,
        total: 25,
        photo: newPhoto
      }
    ]);

    setStudentModal(false);
    setNewName('');
    setNewPhone('');
    setNewPhoto(null);
  };

  const findBooking = (date, hour) =>
    bookings.find(item =>
      item.date === dateKey(date) && item.hour === hour
    );

  const openSlot = hour => {
    const existing = findBooking(selectedDate, hour);

    if (existing) {
      const student = students.find(
        item => item.id === existing.studentId
      );

      Alert.alert(
        'Занятие',
        `${student?.name || 'Ученик'}\n${pad(hour)}:00`,
        [
          { text: 'Закрыть', style: 'cancel' },
          {
            text: 'Отменить запись',
            style: 'destructive',
            onPress: () => {
              setBookings(current =>
                current.filter(item => item.id !== existing.id)
              );
            }
          }
        ]
      );
      return;
    }

    if (!students.length) {
      Alert.alert('Нет учеников', 'Сначала добавь ученика.');
      return;
    }

    setSelectedSlot(hour);
    setBookingModal(true);
  };

  const bookStudent = student => {
    if (selectedSlot === null) return;

    setBookings(current => [
      ...current,
      {
        id: Date.now(),
        date: dateKey(selectedDate),
        hour: selectedSlot,
        studentId: student.id
      }
    ]);

    setBookingModal(false);
    setSelectedSlot(null);
  };

  const changeWeek = amount => {
    setSelectedDate(current => addDays(current, amount * 7));
  };

  const header = (
    <View style={s.header}>
      <TouchableOpacity
        onPress={() => setDrawer(true)}
        style={s.headerButton}
      >
        <Text style={s.headerIcon}>☰</Text>
      </TouchableOpacity>

      <Text style={s.headerTitle}>{screen}</Text>

      <TouchableOpacity
        onPress={() => setScreen('Настройки')}
        style={s.headerButton}
      >
        <Text style={s.headerIcon}>⚙</Text>
      </TouchableOpacity>
    </View>
  );

  const home = (
    <>
      {card(
        <>
          <Text style={s.eyebrow}>ДОБРО ПОЖАЛОВАТЬ</Text>
          <Text style={s.heroTitle}>Формула</Text>
          <Text style={s.muted}>
            Управляйте занятиями и учениками
          </Text>
          <Text style={s.car}>🚘</Text>
          <View style={s.road} />
        </>,
        s.hero
      )}

      {card(
        <>
          <Text style={s.muted}>Общий долг учеников</Text>
          <Text style={s.amount}>
            {debt.toLocaleString('ru-RU')} ₽
          </Text>
        </>,
        { borderColor: C.yellow }
      )}

      <View style={s.tiles}>
        {[
          'Ученики',
          'Календарь занятий',
          'Касса',
          'Расходы',
          'Отчёты',
          'Автомобили',
          'Инструкторы',
          'Методисты',
          'Экзамены'
        ].map((item, index) => (
          <TouchableOpacity
            key={item}
            style={s.tile}
            onPress={() => setScreen(item)}
          >
            <Text style={s.tileIcon}>
              {['♟', '▦', '▣', '↘', '▥', '🚘', '♙', '☷', '✓'][index]}
            </Text>
            <Text style={s.tileText}>{item}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </>
  );

  const studentScreen = (
    <>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Поиск по ФИО или телефону"
        placeholderTextColor={C.muted}
        style={s.input}
      />

      {btn('＋ Добавить ученика', openStudentForm)}

      {students
        .filter(student =>
          (student.name + ' ' + student.phone)
            .toLowerCase()
            .includes(query.toLowerCase())
        )
        .map(student => (
          <View key={student.id} style={s.card}>
            <View style={s.studentRow}>
              {student.photo ? (
                <Image
                  source={{ uri: student.photo }}
                  style={s.avatar}
                />
              ) : (
                <View style={s.avatarPlaceholder}>
                  <Text style={s.avatarIcon}>♟</Text>
                </View>
              )}

              <View style={{ flex: 1 }}>
                <Text style={s.name}>{student.name}</Text>
                <Text style={s.muted}>
                  {student.phone || 'Телефон не указан'}
                </Text>
              </View>
            </View>

            <Text style={s.yellow}>
              Пройдено: {student.done}
              {' · '}
              Осталось: {student.total - student.done}
            </Text>
          </View>
        ))}
    </>
  );

  const calendarScreen = (
    <>
      {card(
        <>
          <Text style={s.name}>РАСПИСАНИЕ ЗАНЯТИЙ</Text>
          <Text style={s.muted}>
            Выбери день и нажми на свободное время
          </Text>

          <View style={s.weekControls}>
            <TouchableOpacity
              style={s.arrowButton}
              onPress={() => changeWeek(-1)}
            >
              <Text style={s.arrowText}>‹</Text>
            </TouchableOpacity>

            <Text style={s.weekTitle}>
              {dateLabel(weekDates[0])} — {dateLabel(weekDates[6])}
            </Text>

            <TouchableOpacity
              style={s.arrowButton}
              onPress={() => changeWeek(1)}
            >
              <Text style={s.arrowText}>›</Text>
            </TouchableOpacity>
          </View>

          <View style={s.daysRow}>
            {weekDates.map(date => {
              const active =
                dateKey(date) === dateKey(selectedDate);

              return (
                <TouchableOpacity
                  key={dateKey(date)}
                  style={[
                    s.dayButton,
                    active && s.dayButtonActive
                  ]}
                  onPress={() => setSelectedDate(date)}
                >
                  <Text
                    style={[
                      s.dayName,
                      active && s.activeDayText
                    ]}
                  >
                    {weekDay(date)}
                  </Text>
                  <Text
                    style={[
                      s.dayNumber,
                      active && s.activeDayText
                    ]}
                  >
                    {date.getDate()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      )}

      {card(
        <>
          <Text style={s.name}>
            {dateLabel(selectedDate)}
          </Text>

          <View style={s.legend}>
            <View style={s.legendItem}>
              <View style={[s.legendDot, { backgroundColor: C.green }]} />
              <Text style={s.muted}>Свободно</Text>
            </View>
            <View style={s.legendItem}>
              <View style={[s.legendDot, { backgroundColor: C.red }]} />
              <Text style={s.muted}>Занято</Text>
            </View>
          </View>

          {hours.map(hour => {
            const booking = findBooking(selectedDate, hour);
            const student = booking
              ? students.find(item => item.id === booking.studentId)
              : null;

            return (
              <TouchableOpacity
                key={hour}
                style={[
                  s.slot,
                  booking ? s.slotBusy : s.slotFree
                ]}
                onPress={() => openSlot(hour)}
              >
                <View style={s.slotTime}>
                  <Text style={s.slotHour}>
                    {pad(hour)}:00
                  </Text>
                  <Text style={s.slotEnd}>
                    {pad(hour + 1)}:00
                  </Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={s.slotTitle}>
                    {booking
                      ? student?.name || 'Занято'
                      : 'Свободное время'}
                  </Text>
                  <Text style={s.slotDescription}>
                    {booking
                      ? 'Нажми, чтобы посмотреть или отменить'
                      : 'Нажми, чтобы записать ученика'}
                  </Text>
                </View>

                <Text style={[
                  s.slotStatus,
                  { color: booking ? C.red : C.green }
                ]}>
                  {booking ? 'ЗАНЯТО' : 'СВОБОДНО'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </>
      )}

      {card(
        <>
          <Text style={s.name}>Рабочие часы</Text>
          <Text style={s.muted}>
            Установи время, в которое доступны занятия
          </Text>

          <TouchableOpacity
            style={s.settingsButton}
            onPress={() => setShowWorkSettings(!showWorkSettings)}
          >
            <Text style={s.settingsButtonText}>
              {showWorkSettings
                ? 'Скрыть настройки'
                : 'Настроить рабочие часы'}
            </Text>
          </TouchableOpacity>

          {showWorkSettings && (
            <>
              <Text style={s.label}>Начало работы (час)</Text>
              <TextInput
                value={workStart}
                onChangeText={setWorkStart}
                keyboardType="numeric"
                maxLength={2}
                style={s.input}
                placeholder="08"
                placeholderTextColor={C.muted}
              />

              <Text style={s.label}>Окончание работы (час)</Text>
              <TextInput
                value={workEnd}
                onChangeText={setWorkEnd}
                keyboardType="numeric"
                maxLength={2}
                style={s.input}
                placeholder="20"
                placeholderTextColor={C.muted}
              />

              <Text style={s.muted}>
                Изменения применяются к расписанию всех дней.
                Уже созданные записи сохраняются.
              </Text>
            </>
          )}
        </>
      )}
    </>
  );

  const generic = (
    <>
      {card(
        <>
          <Text style={s.name}>{screen}</Text>
          <Text style={s.muted}>
            Раздел приложения «Формула»
          </Text>
        </>
      )}

      {btn('На главную', () => setScreen('Главная'), true)}
    </>
  );

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={C.bg}
        translucent={false}
      />

      {header}

      <ScrollView
        contentContainerStyle={s.body}
        keyboardShouldPersistTaps="handled"
      >
        {screen === 'Главная'
          ? home
          : screen === 'Ученики'
            ? studentScreen
            : screen === 'Календарь занятий'
              ? calendarScreen
              : generic}
      </ScrollView>

      {/* Окно добавления ученика */}
      <Modal
        visible={studentModal}
        animationType="slide"
        transparent
        onRequestClose={() => setStudentModal(false)}
      >
        <KeyboardAvoidingView
          style={s.modalBackground}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={s.modalCard}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={s.modalTitle}>Новый ученик</Text>
              <Text style={s.muted}>
                Заполни карточку ученика
              </Text>

              <TouchableOpacity
                style={s.photoPicker}
                onPress={choosePhoto}
              >
                {newPhoto ? (
                  <Image
                    source={{ uri: newPhoto }}
                    style={s.photoPreview}
                  />
                ) : (
                  <>
                    <Text style={s.photoIcon}>📷</Text>
                    <Text style={s.photoText}>Добавить фотографию</Text>
                  </>
                )}
              </TouchableOpacity>

              <Text style={s.label}>ФИО ученика</Text>
              <TextInput
                value={newName}
                onChangeText={setNewName}
                placeholder="Фамилия Имя Отчество"
                placeholderTextColor={C.muted}
                style={s.input}
              />

              <Text style={s.label}>Телефон</Text>
              <TextInput
                value={newPhone}
                onChangeText={setNewPhone}
                placeholder="+7..."
                placeholderTextColor={C.muted}
                keyboardType="phone-pad"
                style={s.input}
              />

              <Text style={s.muted}>
                По умолчанию курс состоит из 25 занятий.
              </Text>

              <View style={s.modalButtons}>
                {btn('Сохранить', saveStudent)}
                {btn(
                  'Отмена',
                  () => setStudentModal(false),
                  true
                )}
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Окно записи ученика */}
      <Modal
        visible={bookingModal}
        animationType="fade"
        transparent
        onRequestClose={() => setBookingModal(false)}
      >
        <View style={s.modalBackground}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Запись на занятие</Text>

            <Text style={s.muted}>
              {dateLabel(selectedDate)} · {pad(selectedSlot ?? 0)}:00
            </Text>

            <Text style={s.label}>
              Выбери ученика
            </Text>

            <ScrollView style={{ maxHeight: 300 }}>
              {students.map(student => (
                <TouchableOpacity
                  key={student.id}
                  style={s.studentChoice}
                  onPress={() => bookStudent(student)}
                >
                  {student.photo ? (
                    <Image
                      source={{ uri: student.photo }}
                      style={s.smallAvatar}
                    />
                  ) : (
                    <View style={s.smallAvatarPlaceholder}>
                      <Text style={{ color: C.yellow }}>♟</Text>
                    </View>
                  )}

                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>{student.name}</Text>
                    <Text style={s.muted}>{student.phone}</Text>
                  </View>

                  <Text style={{ color: C.yellow }}>›</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {btn(
              'Отмена',
              () => setBookingModal(false),
              true
            )}
          </View>
        </View>
      </Modal>

      {/* Левое меню */}
      {drawer && (
        <View style={s.overlay}>
          <TouchableOpacity
            style={s.scrim}
            onPress={() => setDrawer(false)}
          />

          <View style={s.drawer}>
            <Text style={s.drawerTitle}>ФОРМУЛА</Text>
            <Text style={s.muted}>Автошкола</Text>

            <ScrollView>
              {MENU.map(item => (
                <TouchableOpacity
                  key={item}
                  style={[
                    s.menu,
                    screen === item && s.menuActive
                  ]}
                  onPress={() => {
                    setScreen(item);
                    setDrawer(false);
                  }}
                >
                  <Text
                    style={[
                      s.menuText,
                      screen === item && { color: '#10141A' }
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.bg,
    paddingTop: Platform.OS === 'android'
      ? StatusBar.currentHeight || 0
      : 0
  },

  header: {
    height: 54,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#202936'
  },

  headerButton: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center'
  },

  headerIcon: {
    fontSize: 23,
    color: C.yellow
  },

  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '900',
    color: C.white
  },

  body: {
    padding: 14,
    paddingBottom: 36
  },

  card: {
    backgroundColor: C.panel,
    borderColor: C.line,
    borderWidth: 1,
    borderRadius: 17,
    padding: 15,
    marginBottom: 12
  },

  hero: {
    minHeight: 155,
    backgroundColor: '#111A27',
    borderColor: '#713033'
  },

  eyebrow: {
    color: C.yellow,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },

  heroTitle: {
    color: C.white,
    fontSize: 27,
    fontWeight: '900',
    marginTop: 8
  },

  muted: {
    color: C.muted,
    fontSize: 13,
    marginTop: 4
  },

  car: {
    fontSize: 38,
    textAlign: 'right'
  },

  road: {
    height: 3,
    backgroundColor: C.red,
    width: '75%',
    alignSelf: 'flex-end'
  },

  amount: {
    color: C.yellow,
    fontSize: 25,
    fontWeight: '900',
    marginTop: 5
  },

  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 9
  },

  tile: {
    width: '31.5%',
    height: 88,
    backgroundColor: '#151C28',
    borderColor: C.line,
    borderWidth: 1,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 5
  },

  tileIcon: {
    fontSize: 24,
    color: C.yellow,
    marginBottom: 5
  },

  tileText: {
    color: C.white,
    fontWeight: '800',
    fontSize: 11,
    textAlign: 'center'
  },

  btn: {
    backgroundColor: C.yellow,
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 5,
    flex: 1
  },

  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: C.yellow
  },

  btnText: {
    color: '#10141A',
    fontWeight: '900'
  },

  input: {
    backgroundColor: '#1B2431',
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    padding: 12,
    color: C.white,
    marginVertical: 6
  },

  label: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 10
  },

  name: {
    color: C.white,
    fontWeight: '900',
    fontSize: 15
  },

  yellow: {
    color: C.yellow,
    fontWeight: '800',
    marginTop: 7
  },

  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },

  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27
  },

  avatarPlaceholder: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: C.panel2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.line
  },

  avatarIcon: {
    color: C.yellow,
    fontSize: 25
  },

  modalBackground: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    padding: 18
  },

  modalCard: {
    backgroundColor: '#101823',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.line,
    padding: 18,
    maxHeight: '90%'
  },

  modalTitle: {
    color: C.white,
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 4
  },

  photoPicker: {
    height: 145,
    backgroundColor: C.panel2,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.line,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 14,
    overflow: 'hidden'
  },

  photoIcon: {
    fontSize: 34
  },

  photoText: {
    color: C.yellow,
    fontWeight: '800',
    marginTop: 7
  },

  photoPreview: {
    width: '100%',
    height: '100%'
  },

  modalButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12
  },

  weekControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16
  },

  weekTitle: {
    color: C.white,
    fontWeight: '800',
    fontSize: 13
  },

  arrowButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: C.panel2,
    alignItems: 'center',
    justifyContent: 'center'
  },

  arrowText: {
    color: C.yellow,
    fontSize: 26,
    lineHeight: 29
  },

  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15
  },

  dayButton: {
    width: '13%',
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: C.panel2,
    alignItems: 'center'
  },

  dayButtonActive: {
    backgroundColor: C.yellow
  },

  dayName: {
    color: C.muted,
    fontSize: 11,
    fontWeight: '800'
  },

  dayNumber: {
    color: C.white,
    fontSize: 16,
    fontWeight: '900',
    marginTop: 4
  },

  activeDayText: {
    color: '#10141A'
  },

  legend: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 12,
    marginBottom: 10
  },

  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },

  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5
  },

  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 10,
    marginTop: 8,
    borderWidth: 1
  },

  slotFree: {
    backgroundColor: '#11251F',
    borderColor: '#286348'
  },

  slotBusy: {
    backgroundColor: '#29191D',
    borderColor: '#713033'
  },

  slotTime: {
    width: 58
  },

  slotHour: {
    color: C.white,
    fontWeight: '900',
    fontSize: 14
  },

  slotEnd: {
    color: C.muted,
    fontSize: 11,
    marginTop: 3
  },

  slotTitle: {
    color: C.white,
    fontWeight: '800',
    fontSize: 12
  },

  slotDescription: {
    color: C.muted,
    fontSize: 10,
    marginTop: 3
  },

  slotStatus: {
    fontSize: 9,
    fontWeight: '900',
    marginLeft: 5
  },

  settingsButton: {
    backgroundColor: C.panel2,
    padding: 12,
    borderRadius: 11,
    marginTop: 12,
    borderWidth: 1,
    borderColor: C.line
  },

  settingsButtonText: {
    color: C.yellow,
    textAlign: 'center',
    fontWeight: '900'
  },

  studentChoice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.panel2,
    borderRadius: 12,
    padding: 10,
    marginTop: 8
  },

  smallAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19
  },

  smallAvatarPlaceholder: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#303B4A',
    alignItems: 'center',
    justifyContent: 'center'
  },

  overlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    zIndex: 10,
    elevation: 10
  },

  scrim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)'
  },

  drawer: {
    width: '78%',
    maxWidth: 330,
    backgroundColor: '#0E141E',
    padding: 16,
    borderRightWidth: 1,
    borderColor: C.line
  },

  drawerTitle: {
    color: C.yellow,
    fontSize: 22,
    fontWeight: '900',
    marginTop: 12
  },

  menu: {
    padding: 13,
    borderRadius: 12,
    marginTop: 4
  },

  menuActive: {
    backgroundColor: C.yellow
  },

  menuText: {
    color: C.white,
    fontWeight: '700',
    fontSize: 14
  }
});
