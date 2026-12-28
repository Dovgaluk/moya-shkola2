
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
  Platform,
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
  muted: '#9AA7B7',
  green: '#27B86A',
  blue: '#328BE8',
  gray: '#77818E',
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
  'Настройки',
];

const STATUS = {
  free: { title: 'Свободен', color: C.green },
  done: { title: 'Занятие проведено', color: C.red },
  booked: { title: 'Ученик записан', color: C.yellow },
  прогул: { title: 'Прогул', color: C.blue },
  reserved: { title: 'Резерв инструктора', color: C.gray },
};

const pad = n => String(n).padStart(2, '0');

const dateKey = date =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const parseTime = value => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
};

const formatTime = minutes =>
  `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

const monthNames = [
  'Январь', 'Февраль', 'Март', 'Апрель',
  'Май', 'Июнь', 'Июль', 'Август',
  'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

const weekDays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export default function App() {
  const today = new Date();

  const [screen, setScreen] = useState('Главная');
  const [menuOpen, setMenuOpen] = useState(false);

  const [students, setStudents] = useState([
    { id: '1', name: 'Иванов Иван', phone: '', group: '', photo: null },
    { id: '2', name: 'Петрова Анна', phone: '', group: '', photo: null },
    { id: '3', name: 'Сидоров Алексей', phone: '', group: '', photo: null },
  ]);

  const [slots, setSlots] = useState([]);
  const [selectedDate, setSelectedDate] = useState(dateKey(today));
  const [monthDate, setMonthDate] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [monthOpen, setMonthOpen] = useState(false);

  const [studentModal, setStudentModal] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [studentGroup, setStudentGroup] = useState('');
  const [studentPhoto, setStudentPhoto] = useState(null);

  const [slotModal, setSlotModal] = useState(false);
  const [slotTime, setSlotTime] = useState('09:00');
  const [slotComment, setSlotComment] = useState('');
  const [editingSlot, setEditingSlot] = useState(null);

  const [studentChoice, setStudentChoice] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);

  const [workModal, setWorkModal] = useState(false);
  const [workStart, setWorkStart] = useState('08:00');
  const [workEnd, setWorkEnd] = useState('20:00');

  const [studentSearch, setStudentSearch] = useState('');

  const currentSlots = useMemo(
    () =>
      slots
        .filter(slot => slot.date === selectedDate)
        .sort((a, b) => a.start - b.start),
    [slots, selectedDate]
  );

  const monthCells = useMemo(() => {
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    return [
      ...Array(offset).fill(null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];
  }, [monthDate]);

  const selectedDateText = (() => {
    const d = new Date(`${selectedDate}T12:00:00`);
    return `${d.getDate()} ${monthNames[d.getMonth()].toLowerCase()} ${d.getFullYear()}`;
  })();

  const getStudentName = id =>
    students.find(student => student.id === id)?.name || '';

  const openStudentForm = () => {
    setStudentName('');
    setStudentPhone('');
    setStudentGroup('');
    setStudentPhoto(null);
    setStudentModal(true);
  };

  const choosePhoto = async () => {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert('Доступ к фотографиям', 'Разрешите доступ к галерее.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.length) {
      setStudentPhoto(result.assets[0].uri);
    }
  };

  const saveStudent = () => {
    if (!studentName.trim()) {
      Alert.alert('Заполните данные', 'Введите ФИО ученика.');
      return;
    }

    setStudents(prev => [
      ...prev,
      {
        id: String(Date.now()),
        name: studentName.trim(),
        phone: studentPhone.trim(),
        group: studentGroup.trim(),
        photo: studentPhoto,
      },
    ]);

    setStudentModal(false);
  };

  const openNewSlot = () => {
    setEditingSlot(null);
    setSlotTime('09:00');
    setSlotComment('');
    setSlotModal(true);
  };

  const openEditSlot = slot => {
    setEditingSlot(slot);
    setSlotTime(formatTime(slot.start));
    setSlotComment(slot.comment || '');
    setSlotModal(true);
  };

  const saveSlot = () => {
    const start = parseTime(slotTime);

    if (start === null) {
      Alert.alert('Неверное время', 'Введите время в формате ЧЧ:ММ.');
      return;
    }

    const end = start + 90;

    const collision = slots.some(slot => {
      if (slot.date !== selectedDate) return false;
      if (editingSlot && slot.id === editingSlot.id) return false;

      const otherEnd = slot.start + 90;
      return start < otherEnd && end > slot.start;
    });

    if (collision) {
      Alert.alert(
        'Пересечение занятий',
        'На это время уже существует другой слот.'
      );
      return;
    }

    const newSlot = {
      id: editingSlot?.id || String(Date.now()),
      date: selectedDate,
      start,
      duration: 90,
      comment: slotComment.trim(),
      status: editingSlot?.status || 'free',
      studentId: editingSlot?.studentId || null,
    };

    setSlots(prev =>
      editingSlot
        ? prev.map(slot => slot.id === editingSlot.id ? newSlot : slot)
        : [...prev, newSlot]
    );

    setSlotModal(false);
  };

  const changeSlotStatus = (slot, status) => {
    setSlots(prev =>
      prev.map(item => {
        if (item.id !== slot.id) return item;

        return {
          ...item,
          status,
          studentId:
            status === 'free' || status === 'reserved'
              ? null
              : item.studentId,
        };
      })
    );
  };

  const bookStudent = student => {
    if (!selectedSlot) return;

    setSlots(prev =>
      prev.map(slot =>
        slot.id === selectedSlot.id
          ? { ...slot, status: 'booked', studentId: student.id }
          : slot
      )
    );

    setStudentChoice(false);
    setSelectedSlot(null);
  };

  const deleteSlot = slot => {
    Alert.alert(
      'Удалить слот?',
      'Это действие нельзя отменить.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: () => {
            setSlots(prev => prev.filter(item => item.id !== slot.id));
            setSelectedSlot(null);
          },
        },
      ]
    );
  };

  const openSlotActions = slot => {
    setSelectedSlot(slot);

    if (slot.status === 'free') {
      Alert.alert('Свободный слот', formatTime(slot.start), [
        {
          text: 'Записать ученика',
          onPress: () => setStudentChoice(true),
        },
        {
          text: 'Резервировать',
          onPress: () => changeSlotStatus(slot, 'reserved'),
        },
        {
          text: 'Изменить время',
          onPress: () => openEditSlot(slot),
        },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: () => deleteSlot(slot),
        },
        { text: 'Отмена', style: 'cancel' },
      ]);
      return;
    }

    const actions = [
      {
        text: 'Свободен',
        onPress: () => changeSlotStatus(slot, 'free'),
      },
      {
        text: 'Занятие проведено',
        onPress: () => changeSlotStatus(slot, 'done'),
      },
      {
        text: 'Прогул',
        onPress: () => changeSlotStatus(slot, 'прогул'),
      },
      {
        text: 'Резерв инструктора',
        onPress: () => changeSlotStatus(slot, 'reserved'),
      },
      { text: 'Отмена', style: 'cancel' },
    ];

    if (slot.status === 'booked') {
      actions.unshift({
        text: 'Отменить запись ученика',
        onPress: () => changeSlotStatus(slot, 'free'),
      });
    }

    Alert.alert('Управление слотом', formatTime(slot.start), actions);
  };

  const changeMonth = delta => {
    setMonthDate(
      new Date(monthDate.getFullYear(), monthDate.getMonth() + delta, 1)
    );
  };

  const chooseDay = day => {
    if (!day) return;

    const value = dateKey(
      new Date(monthDate.getFullYear(), monthDate.getMonth(), day)
    );

    setSelectedDate(value);
    setMonthOpen(false);
  };

  const saveWorkTime = () => {
    const start = parseTime(workStart);
    const end = parseTime(workEnd);

    if (start === null || end === null || end <= start) {
      Alert.alert(
        'Проверьте время',
        'Укажите корректное время начала и окончания рабочего дня.'
      );
      return;
    }

    setWorkModal(false);
  };

  const filteredStudents = students.filter(student =>
    student.name.toLowerCase().includes(studentSearch.toLowerCase())
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.menuButton}
        onPress={() => setMenuOpen(true)}
      >
        <Text style={styles.menuIcon}>☰</Text>
      </TouchableOpacity>

      <Text style={styles.headerTitle}>ФОРМУЛА</Text>

      <TouchableOpacity
        style={styles.headerPlus}
        onPress={openStudentForm}
      >
        <Text style={styles.headerPlusText}>＋</Text>
      </TouchableOpacity>
    </View>
  );

  const renderCalendar = () => (
    <View style={styles.calendarSection}>
      <View style={styles.calendarTop}>
        <TouchableOpacity
          style={styles.calendarToggle}
          onPress={() => setMonthOpen(value => !value)}
        >
          <Text style={styles.calendarToggleText}>
            ▦  Календарь  {monthOpen ? '▲' : '▼'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.todayButton}
          onPress={() => {
            const now = new Date();
            setSelectedDate(dateKey(now));
            setMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
            setMonthOpen(false);
          }}
        >
          <Text style={styles.todayText}>Сегодня</Text>
        </TouchableOpacity>
      </View>

      {monthOpen && (
        <View style={styles.monthPanel}>
          <View style={styles.monthHeader}>
            <TouchableOpacity onPress={() => changeMonth(-1)}>
              <Text style={styles.monthArrow}>‹</Text>
            </TouchableOpacity>

            <Text style={styles.monthTitle}>
              {monthNames[monthDate.getMonth()]} {monthDate.getFullYear()}
            </Text>

            <TouchableOpacity onPress={() => changeMonth(1)}>
              <Text style={styles.monthArrow}>›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.weekRow}>
            {weekDays.map(day => (
              <Text key={day} style={styles.weekDay}>{day}</Text>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {monthCells.map((day, index) => {
              const value = day
                ? dateKey(new Date(
                    monthDate.getFullYear(),
                    monthDate.getMonth(),
                    day
                  ))
                : '';

              const isSelected = value === selectedDate;
              const hasSlots = slots.some(slot => slot.date === value);

              return (
                <TouchableOpacity
                  key={index}
                  disabled={!day}
                  style={[
                    styles.dayCell,
                    isSelected && styles.selectedDay,
                  ]}
                  onPress={() => chooseDay(day)}
                >
                  <Text
                    style={[
                      styles.dayText,
                      isSelected && styles.selectedDayText,
                      !day && styles.emptyDayText,
                    ]}
                  >
                    {day || ''}
                  </Text>
                  {hasSlots && <View style={styles.dayDot} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      <Text style={styles.selectedDate}>
        {selectedDateText}
      </Text>
    </View>
  );

  const renderLegend = () => (
    <View style={styles.legend}>
      {Object.entries(STATUS).map(([key, item]) => (
        <View key={key} style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: item.color }]} />
          <Text style={styles.legendText}>{item.title}</Text>
        </View>
      ))}
    </View>
  );

  const renderSlot = slot => {
    const status = STATUS[slot.status] || STATUS.free;
    const student = getStudentName(slot.studentId);

    return (
      <TouchableOpacity
        key={slot.id}
        style={[
          styles.slotCard,
          { borderColor: status.color },
        ]}
        onPress={() => openSlotActions(slot)}
      >
        <View style={[
          styles.slotColor,
          { backgroundColor: status.color },
        ]} />

        <Text style={styles.slotTime}>
          {formatTime(slot.start)}
        </Text>

        <Text style={styles.slotEnd}>
          {formatTime(slot.start + 90)}
        </Text>

        <Text style={[
          styles.slotStatus,
          { color: status.color },
        ]}>
          {status.title}
        </Text>

        {student ? (
          <Text style={styles.slotStudent} numberOfLines={2}>
            {student}
          </Text>
        ) : null}

        {slot.comment ? (
          <Text style={styles.slotComment} numberOfLines={2}>
            {slot.comment}
          </Text>
        ) : null}

        <Text style={styles.slotDuration}>1 ч 30 мин</Text>
      </TouchableOpacity>
    );
  };

  const renderSchedule = () => (
    <View style={styles.content}>
      {renderCalendar()}
      {renderLegend()}

      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>Занятия</Text>
        <Text style={styles.slotCount}>
          Слотов: {currentSlots.length}
        </Text>
      </View>

      {currentSlots.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>▦</Text>
          <Text style={styles.emptyTitle}>На этот день слотов нет</Text>
          <Text style={styles.emptyDescription}>
            Создайте первый слот вручную. Продолжительность — 1,5 часа.
          </Text>
        </View>
      ) : (
        <View style={styles.slotsGrid}>
          {currentSlots.map(renderSlot)}
        </View>
      )}

      <TouchableOpacity
        style={styles.primaryButton}
        onPress={openNewSlot}
      >
        <Text style={styles.primaryButtonText}>＋  Добавить слот</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.secondaryButton}
        onPress={() => setWorkModal(true)}
      >
        <Text style={styles.secondaryButtonText}>
          ⚙  Рабочее время
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderStudents = () => (
    <View style={styles.content}>
      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>Ученики</Text>
        <Text style={styles.slotCount}>{students.length} чел.</Text>
      </View>

      {students.map(student => (
        <View key={student.id} style={styles.studentCard}>
          {student.photo ? (
            <Image source={{ uri: student.photo }} style={styles.studentPhoto} />
          ) : (
            <View style={styles.studentPhotoPlaceholder}>
              <Text style={styles.studentPhotoLetter}>
                {student.name.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}

          <View style={styles.studentInfo}>
            <Text style={styles.studentName}>{student.name}</Text>
            <Text style={styles.studentDetail}>
              {student.phone || 'Телефон не указан'}
            </Text>
            <Text style={styles.studentDetail}>
              {student.group || 'Группа не указана'}
            </Text>
          </View>
        </View>
      ))}

      <TouchableOpacity style={styles.primaryButton} onPress={openStudentForm}>
        <Text style={styles.primaryButtonText}>＋  Добавить ученика</Text>
      </TouchableOpacity>
    </View>
  );

  const renderHome = () => (
    <View style={styles.content}>
      <View style={styles.welcomeCard}>
        <Text style={styles.welcomeSmall}>АВТОШКОЛА</Text>
        <Text style={styles.welcomeTitle}>Добро пожаловать!</Text>
        <Text style={styles.welcomeDescription}>
          Система управления автошколой «Формула»
        </Text>
      </View>

      <View style={styles.dashboardGrid}>
        <TouchableOpacity
          style={styles.dashboardCard}
          onPress={() => setScreen('Ученики')}
        >
          <Text style={styles.dashboardNumber}>{students.length}</Text>
          <Text style={styles.dashboardLabel}>Ученики</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dashboardCard}
          onPress={() => setScreen('Календарь занятий')}
        >
          <Text style={styles.dashboardNumber}>{slots.length}</Text>
          <Text style={styles.dashboardLabel}>Всего слотов</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dashboardCard}
          onPress={() => setScreen('Касса')}
        >
          <Text style={styles.dashboardNumber}>—</Text>
          <Text style={styles.dashboardLabel}>Касса</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dashboardCard}
          onPress={() => setScreen('Отчёты')}
        >
          <Text style={styles.dashboardNumber}>—</Text>
          <Text style={styles.dashboardLabel}>Отчёты</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Быстрый доступ</Text>

      <TouchableOpacity
        style={styles.homeLink}
        onPress={() => setScreen('Календарь занятий')}
      >
        <Text style={styles.homeLinkText}>▦  Календарь занятий</Text>
        <Text style={styles.homeLinkArrow}>›</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.homeLink}
        onPress={() => setScreen('Ученики')}
      >
        <Text style={styles.homeLinkText}>♙  Ученики</Text>
        <Text style={styles.homeLinkArrow}>›</Text>
      </TouchableOpacity>
    </View>
  );

  const renderOtherScreen = () => (
    <View style={styles.content}>
      <View style={styles.emptyState}>
        <Text style={styles.emptyIcon}>⚙</Text>
        <Text style={styles.emptyTitle}>{screen}</Text>
        <Text style={styles.emptyDescription}>
          Этот раздел будет разработан следующим этапом.
        </Text>
      </View>
    </View>
  );

  const renderDrawer = () => (
    <Modal
      visible={menuOpen}
      transparent
      animationType="fade"
      onRequestClose={() => setMenuOpen(false)}
    >
      <View style={styles.drawerOverlay}>
        <View style={styles.drawer}>
          <View style={styles.drawerHeader}>
            <Text style={styles.drawerBrand}>ФОРМУЛА</Text>
            <Text style={styles.drawerSubtitle}>Автошкола</Text>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {MENU.map(item => (
              <TouchableOpacity
                key={item}
                style={[
                  styles.menuItem,
                  screen === item && styles.menuItemActive,
                ]}
                onPress={() => {
                  setScreen(item);
                  setMenuOpen(false);
                  setMonthOpen(false);
                }}
              >
                <Text style={[
                  styles.menuItemText,
                  screen === item && styles.menuItemTextActive,
                ]}>
                  {item}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.drawerFooter}>Формула • Автошкола</Text>
        </View>

        <TouchableOpacity
          style={styles.drawerScrim}
          activeOpacity={1}
          onPress={() => setMenuOpen(false)}
        />
      </View>
    </Modal>
  );

  const renderStudentModal = () => (
    <Modal
      visible={studentModal}
      transparent
      animationType="slide"
      onRequestClose={() => setStudentModal(false)}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Новый ученик</Text>

          <TouchableOpacity
            style={styles.photoPicker}
            onPress={choosePhoto}
          >
            {studentPhoto ? (
              <Image
                source={{ uri: studentPhoto }}
                style={styles.photoPreview}
              />
            ) : (
              <>
                <Text style={styles.photoPickerIcon}>＋</Text>
                <Text style={styles.photoPickerText}>Добавить фотографию</Text>
              </>
            )}
          </TouchableOpacity>

          <TextInput
            style={styles.input}
            placeholder="ФИО ученика"
            placeholderTextColor={C.muted}
            value={studentName}
            onChangeText={setStudentName}
          />

          <TextInput
            style={styles.input}
            placeholder="Телефон"
            placeholderTextColor={C.muted}
            keyboardType="phone-pad"
            value={studentPhone}
            onChangeText={setStudentPhone}
          />

          <TextInput
            style={styles.input}
            placeholder="Группа"
            placeholderTextColor={C.muted}
            value={studentGroup}
            onChangeText={setStudentGroup}
          />

          <TouchableOpacity style={styles.primaryButton} onPress={saveStudent}>
            <Text style={styles.primaryButtonText}>Сохранить ученика</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setStudentModal(false)}
          >
            <Text style={styles.cancelText}>Отмена</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  const renderSlotModal = () => (
    <Modal
      visible={slotModal}
      transparent
      animationType="slide"
      onRequestClose={() => setSlotModal(false)}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>
            {editingSlot ? 'Изменить слот' : 'Новый слот'}
          </Text>

          <Text style={styles.fieldLabel}>Время начала</Text>
          <TextInput
            style={styles.input}
            placeholder="09:00"
            placeholderTextColor={C.muted}
            keyboardType="numbers-and-punctuation"
            value={slotTime}
            onChangeText={setSlotTime}
            maxLength={5}
          />

          <View style={styles.durationInfo}>
            <Text style={styles.durationInfoText}>
              Продолжительность: 1 час 30 минут
            </Text>
          </View>

          <Text style={styles.fieldLabel}>Комментарий</Text>
          <TextInput
            style={[styles.input, styles.commentInput]}
            placeholder="Необязательно"
            placeholderTextColor={C.muted}
            value={slotComment}
            onChangeText={setSlotComment}
            multiline
          />

          <TouchableOpacity style={styles.primaryButton} onPress={saveSlot}>
            <Text style={styles.primaryButtonText}>Сохранить слот</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setSlotModal(false)}
          >
            <Text style={styles.cancelText}>Отмена</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  const renderStudentChoice = () => (
    <Modal
      visible={studentChoice}
      transparent
      animationType="slide"
      onRequestClose={() => setStudentChoice(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Выберите ученика</Text>

          <TextInput
            style={styles.input}
            placeholder="Поиск по ФИО"
            placeholderTextColor={C.muted}
            value={studentSearch}
            onChangeText={setStudentSearch}
          />

          <ScrollView style={styles.choiceList}>
            {filteredStudents.length === 0 ? (
              <Text style={styles.noStudents}>
                Ученики не найдены. Добавьте ученика в разделе «Ученики».
              </Text>
            ) : (
              filteredStudents.map(student => (
                <TouchableOpacity
                  key={student.id}
                  style={styles.choiceItem}
                  onPress={() => {
                    bookStudent(student);
                    setStudentSearch('');
                  }}
                >
                  <Text style={styles.choiceName}>{student.name}</Text>
                  <Text style={styles.choiceArrow}>›</Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => {
              setStudentChoice(false);
              setStudentSearch('');
            }}
          >
            <Text style={styles.cancelText}>Закрыть</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  const renderWorkModal = () => (
    <Modal
      visible={workModal}
      transparent
      animationType="slide"
      onRequestClose={() => setWorkModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Рабочее время</Text>

          <Text style={styles.fieldLabel}>Начало рабочего дня</Text>
          <TextInput
            style={styles.input}
            value={workStart}
            onChangeText={setWorkStart}
            placeholder="08:00"
            placeholderTextColor={C.muted}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
          />

          <Text style={styles.fieldLabel}>Окончание рабочего дня</Text>
          <TextInput
            style={styles.input}
            value={workEnd}
            onChangeText={setWorkEnd}
            placeholder="20:00"
            placeholderTextColor={C.muted}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
          />

          <Text style={styles.workHint}>
            Рабочее время служит ориентиром. Слоты создаются только вручную.
          </Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={saveWorkTime}
          >
            <Text style={styles.primaryButtonText}>Сохранить</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setWorkModal(false)}
          >
            <Text style={styles.cancelText}>Отмена</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      {renderHeader()}

      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.mainScrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {screen === 'Главная' && renderHome()}
        {screen === 'Календарь занятий' && renderSchedule()}
        {screen === 'Ученики' && renderStudents()}
        {!['Главная', 'Календарь занятий', 'Ученики'].includes(screen) &&
          renderOtherScreen()}
      </ScrollView>

      {renderDrawer()}
      {renderStudentModal()}
      {renderSlotModal()}
      {renderStudentChoice()}
      {renderWorkModal()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.bg,
  },

  header: {
    height: 58,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.bg,
    borderBottomWidth: 1,
    borderBottomColor: '#202936',
  },
  menuButton: {
    width: 42,
    height: 42,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  menuIcon: {
    color: C.white,
    fontSize: 27,
  },
  headerTitle: {
    color: C.yellow,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 3,
  },
  headerPlus: {
    width: 42,
    height: 42,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  headerPlusText: {
    color: C.yellow,
    fontSize: 32,
    fontWeight: '300',
  },

  mainScroll: {
    flex: 1,
  },
  mainScrollContent: {
    paddingBottom: 35,
  },
  content: {
    padding: 16,
  },

  welcomeCard: {
    backgroundColor: C.panel,
    borderRadius: 18,
    borderLeftWidth: 4,
    borderLeftColor: C.red,
    padding: 22,
    marginBottom: 18,
  },
  welcomeSmall: {
    color: C.yellow,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 3,
    marginBottom: 9,
  },
  welcomeTitle: {
    color: C.white,
    fontSize: 25,
    fontWeight: '900',
  },
  welcomeDescription: {
    color: C.muted,
    fontSize: 13,
    marginTop: 9,
  },

  dashboardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  dashboardCard: {
    width: '48.5%',
    backgroundColor: C.panel,
    borderRadius: 15,
    padding: 18,
    minHeight: 105,
    marginBottom: 10,
  },
  dashboardNumber: {
    color: C.yellow,
    fontSize: 27,
    fontWeight: '900',
  },
  dashboardLabel: {
    color: C.muted,
    fontSize: 13,
    marginTop: 6,
  },

  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    marginTop: 12,
  },
  sectionTitle: {
    color: C.white,
    fontSize: 20,
    fontWeight: '800',
  },
  slotCount: {
    color: C.muted,
    fontSize: 13,
  },

  homeLink: {
    backgroundColor: C.panel,
    borderRadius: 13,
    padding: 17,
    marginTop: 9,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  homeLinkText: {
    color: C.white,
    fontSize: 15,
    fontWeight: '600',
  },
  homeLinkArrow: {
    color: C.yellow,
    fontSize: 25,
  },

  calendarSection: {
    backgroundColor: C.panel,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  calendarTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calendarToggle: {
    paddingVertical: 8,
    paddingRight: 10,
  },
  calendarToggleText: {
    color: C.yellow,
    fontSize: 15,
    fontWeight: '800',
  },
  todayButton: {
    backgroundColor: C.panel2,
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 9,
  },
  todayText: {
    color: C.white,
    fontSize: 12,
    fontWeight: '700',
  },
  selectedDate: {
    color: C.white,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 15,
    textTransform: 'capitalize',
  },

  monthPanel: {
    marginTop: 12,
    padding: 10,
    backgroundColor: C.bg,
    borderRadius: 13,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthTitle: {
    color: C.white,
    fontSize: 16,
    fontWeight: '800',
  },
  monthArrow: {
    color: C.yellow,
    fontSize: 30,
    paddingHorizontal: 12,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 7,
  },
  weekDay: {
    width: '14.28%',
    textAlign: 'center',
    color: C.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    height: 39,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    marginBottom: 2,
  },
  selectedDay: {
    backgroundColor: C.yellow,
  },
  dayText: {
    color: C.white,
    fontSize: 13,
    fontWeight: '600',
  },
  selectedDayText: {
    color: C.bg,
    fontWeight: '900',
  },
  emptyDayText: {
    color: 'transparent',
  },
  dayDot: {
    position: 'absolute',
    bottom: 3,
    width: 4,
    height: 4,
    borderRadius: 3,
    backgroundColor: C.yellow,
  },

  legend: {
    backgroundColor: C.panel,
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '46%',
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginRight: 7,
  },
  legendText: {
    color: C.muted,
    fontSize: 11,
  },

  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  slotCard: {
    width: '48.5%',
    minHeight: 155,
    backgroundColor: C.panel,
    borderRadius: 13,
    borderWidth: 1.5,
    padding: 12,
    marginBottom: 11,
    overflow: 'hidden',
  },
  slotColor: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 4,
    height: '100%',
  },
  slotTime: {
    color: C.white,
    fontSize: 25,
    fontWeight: '900',
  },
  slotEnd: {
    color: C.muted,
    fontSize: 12,
    marginTop: 2,
  },
  slotStatus: {
    fontSize: 11,
    fontWeight: '800',
    marginTop: 11,
  },
  slotStudent: {
    color: C.white,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 5,
  },
  slotComment: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5,
  },
  slotDuration: {
    color: C.muted,
    fontSize: 10,
    marginTop: 'auto',
    paddingTop: 8,
  },

  emptyState: {
    backgroundColor: C.panel,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginVertical: 12,
  },
  emptyIcon: {
    color: C.yellow,
    fontSize: 37,
    marginBottom: 10,
  },
  emptyTitle: {
    color: C.white,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptyDescription: {
    color: C.muted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
  },

  primaryButton: {
    backgroundColor: C.yellow,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 13,
  },
  primaryButtonText: {
    color: C.bg,
    fontSize: 15,
    fontWeight: '900',
  },
  secondaryButton: {
    backgroundColor: C.panel2,
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryButtonText: {
    color: C.white,
    fontSize: 14,
    fontWeight: '700',
  },

  studentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.panel,
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
  },
  studentPhoto: {
    width: 65,
    height: 65,
    borderRadius: 11,
    backgroundColor: C.panel2,
  },
  studentPhotoPlaceholder: {
    width: 65,
    height: 65,
    borderRadius: 11,
    backgroundColor: C.panel2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  studentPhotoLetter: {
    color: C.yellow,
    fontSize: 25,
    fontWeight: '900',
  },
  studentInfo: {
    flex: 1,
    marginLeft: 13,
  },
  studentName: {
    color: C.white,
    fontSize: 15,
    fontWeight: '800',
  },
  studentDetail: {
    color: C.muted,
    fontSize: 12,
    marginTop: 5,
  },

  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  drawer: {
    width: '78%',
    maxWidth: 330,
    backgroundColor: C.panel,
    paddingTop: Platform.OS === 'android' ? 28 : 45,
    paddingHorizontal: 16,
    paddingBottom: 18,
  },
  drawerScrim: {
    flex: 1,
  },
  drawerHeader: {
    padding: 18,
    backgroundColor: C.bg,
    borderRadius: 14,
    marginBottom: 18,
  },
  drawerBrand: {
    color: C.yellow,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 3,
  },
  drawerSubtitle: {
    color: C.muted,
    fontSize: 12,
    marginTop: 6,
  },
  menuItem: {
    paddingVertical: 14,
    paddingHorizontal: 13,
    borderRadius: 10,
    marginBottom: 4,
  },
  menuItemActive: {
    backgroundColor: C.panel2,
    borderLeftWidth: 3,
    borderLeftColor: C.yellow,
  },
  menuItemText: {
    color: C.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  menuItemTextActive: {
    color: C.yellow,
    fontWeight: '900',
  },
  drawerFooter: {
    color: C.muted,
    fontSize: 10,
    textAlign: 'center',
    paddingTop: 12,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: C.panel,
    borderRadius: 19,
    padding: 20,
    maxHeight: '90%',
  },
  modalTitle: {
    color: C.white,
    fontSize: 21,
    fontWeight: '900',
    marginBottom: 18,
  },
  photoPicker: {
    height: 125,
    backgroundColor: C.panel2,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
    overflow: 'hidden',
  },
  photoPickerIcon: {
    color: C.yellow,
    fontSize: 30,
  },
  photoPickerText: {
    color: C.muted,
    fontSize: 12,
    marginTop: 5,
  },
  photoPreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  input: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: C.white,
    fontSize: 14,
    marginBottom: 11,
  },
  fieldLabel: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 7,
  },
  durationInfo: {
    backgroundColor: C.panel2,
    borderRadius: 9,
    padding: 12,
    marginBottom: 15,
  },
  durationInfoText: {
    color: C.yellow,
    fontSize: 12,
    fontWeight: '700',
  },
  commentInput: {
    minHeight: 75,
    textAlignVertical: 'top',
  },
  cancelButton: {
    padding: 14,
    alignItems: 'center',
    marginTop: 5,
  },
  cancelText: {
    color: C.muted,
    fontSize: 14,
    fontWeight: '700',
  },

  choiceList: {
    maxHeight: 300,
  },
  choiceItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: C.panel2,
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
  },
  choiceName: {
    color: C.white,
    fontSize: 14,
    fontWeight: '700',
  },
  choiceArrow: {
    color: C.yellow,
    fontSize: 23,
  },
  noStudents: {
    color: C.muted,
    textAlign: 'center',
    padding: 20,
    lineHeight: 20,
  },
  workHint: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 17,
    marginBottom: 10,
  },
});
