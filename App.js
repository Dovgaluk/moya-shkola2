
import React, { useState } from 'react';
import {
  SafeAreaView,
  StatusBar,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet
} from 'react-native';

const C = {
  bg: '#080C12',
  panel: '#141B26',
  panel2: '#1B2431',
  line: '#303B4A',
  yellow: '#FFD21C',
  red: '#E33B36',
  white: '#F5F7FA',
  muted: '#9BA7B5'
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
      total: 25
    },
    {
      id: 2,
      name: 'Петрова Анна Викторовна',
      phone: '+7 (978) 234-56-78',
      done: 13,
      total: 25
    },
    {
      id: 3,
      name: 'Сидоров Алексей Игоревич',
      phone: '+7 (978) 345-67-89',
      done: 20,
      total: 25
    }
  ]);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [adding, setAdding] = useState(false);

  const debt = 15000;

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

      {btn('＋ Добавить ученика', () => setAdding(!adding))}

      {adding && card(
        <>
          <Text style={s.label}>ФИО</Text>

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
            style={s.input}
          />

          <View style={s.row}>
            {btn('Сохранить', () => {
              if (newName.trim()) {
                setStudents(current => [
                  ...current,
                  {
                    id: Date.now(),
                    name: newName,
                    phone: newPhone,
                    done: 0,
                    total: 25
                  }
                ]);

                setNewName('');
                setNewPhone('');
                setAdding(false);
              }
            })}

            {btn('Отмена', () => setAdding(false), true)}
          </View>
        </>
      )}

      {students
        .filter(student =>
          (student.name + ' ' + student.phone)
            .toLowerCase()
            .includes(query.toLowerCase())
        )
        .map(student => (
          <View key={student.id} style={s.card}>
            <Text style={s.name}>{student.name}</Text>
            <Text style={s.muted}>{student.phone}</Text>

            <Text style={s.yellow}>
              Пройдено: {student.done}
              {' · '}
              Осталось: {student.total - student.done}
            </Text>
          </View>
        ))}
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
      />

      {header}

      <ScrollView contentContainerStyle={s.body}>
        {screen === 'Главная'
          ? home
          : screen === 'Ученики'
            ? studentScreen
            : generic}
      </ScrollView>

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
    backgroundColor: C.bg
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
    fontWeight: '800'
  },

  row: {
    flexDirection: 'row',
    gap: 8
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

  overlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row'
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
