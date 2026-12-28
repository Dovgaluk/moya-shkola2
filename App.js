
import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, TextInput,
  StyleSheet, Modal, Image, Alert, StatusBar, Platform,
  KeyboardAvoidingView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';

const C = {
  bg: '#080C12', panel: '#141B26', panel2: '#1B2431',
  line: '#303B4A', yellow: '#FFD21C', red: '#E33B36',
  white: '#F5F7FA', muted: '#9AA7B7', green: '#27B86A',
  blue: '#328BE8', gray: '#77818E'
};

const STORAGE_KEY = 'formula_students_v2';
const TRASH_DAYS = 180;
const TRASH_MS = TRASH_DAYS * 24 * 60 * 60 * 1000;

const MENU = [
  'Главная', 'Ученики', 'Корзина', 'Календарь занятий', 'Касса',
  'Расходы', 'Отчёты', 'Автомобили', 'Инструкторы',
  'Методисты', 'Экзамены', 'Документы', 'Настройки'
];

const STATUS = {
  free: { title: 'Свободен', color: C.green },
  booked: { title: 'Ученик записан', color: C.yellow },
  done: { title: 'Проведено', color: C.red },
  прогул: { title: 'Прогул', color: C.blue },
  reserved: { title: 'Резерв инструктора', color: C.gray }
};

const MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
];

const WEEK = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const DURATION = 90;

const pad = n => String(n).padStart(2, '0');

const keyOf = d =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const parseTime = value => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

const timeOf = n =>
  `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;

const sortStudents = list =>
  [...list].sort((a, b) => a.name.localeCompare(b.name, 'ru'));

export default function App() {
  const now = new Date();

  const [screen, setScreen] = useState('Главная');
  const [menuOpen, setMenuOpen] = useState(false);

  const [students, setStudents] = useState([
    { id: '1', name: 'Иванов Иван', phone: '', group: '', photo: null },
    { id: '2', name: 'Петрова Анна', phone: '', group: '', photo: null },
    { id: '3', name: 'Сидоров Алексей', phone: '', group: '', photo: null }
  ]);

  const [trash, setTrash] = useState([]);
  const [storageLoaded, setStorageLoaded] = useState(false);

  const [slots, setSlots] = useState([]);
  const [selectedDate, setSelectedDate] = useState(keyOf(now));
  const [monthDate, setMonthDate] = useState(
    new Date(now.getFullYear(), now.getMonth(), 1)
  );
  const [monthOpen, setMonthOpen] = useState(false);
  const [schedulePublished, setSchedulePublished] = useState(false);
  const [instructorFilter, setInstructorFilter] = useState('Все');

  const [studentModal, setStudentModal] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [studentName, setStudentName] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [studentGroup, setStudentGroup] = useState('');
  const [studentPhoto, setStudentPhoto] = useState(null);

  const [slotModal, setSlotModal] = useState(false);
  const [slotTime, setSlotTime] = useState('09:00');
  const [slotInstructor, setSlotInstructor] = useState('');
  const [slotComment, setSlotComment] = useState('');
  const [editingSlot, setEditingSlot] = useState(null);

  const [studentChoice, setStudentChoice] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);

  const [workModal, setWorkModal] = useState(false);
  const [workStart, setWorkStart] = useState('08:00');
  const [workEnd, setWorkEnd] = useState('20:00');

  const [studentDetails, setStudentDetails] = useState(null);

  // Загрузка учеников и корзины
  useEffect(() => {
    const loadData = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);

        if (raw) {
          const data = JSON.parse(raw);

          if (Array.isArray(data.students)) {
            setStudents(data.students);
          }

          if (Array.isArray(data.trash)) {
            const validTrash = data.trash.filter(item =>
              item.deletedAt &&
              Date.now() - item.deletedAt < TRASH_MS
            );

            setTrash(validTrash);
          }
        }
      } catch (error) {
        Alert.alert(
          'Ошибка загрузки',
          'Не удалось прочитать сохранённые данные учеников.'
        );
      } finally {
        setStorageLoaded(true);
      }
    };

    loadData();
  }, []);

  // Автоматическое сохранение учеников и корзины
  useEffect(() => {
    if (!storageLoaded) return;

    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ students, trash })
    ).catch(() => {
      Alert.alert(
        'Ошибка сохранения',
        'Не удалось сохранить данные учеников.'
      );
    });
  }, [students, trash, storageLoaded]);

  // Автоматическая очистка корзины старше 180 дней
  useEffect(() => {
    if (!storageLoaded) return;

    const timer = setInterval(() => {
      setTrash(prev =>
        prev.filter(item =>
          Date.now() - item.deletedAt < TRASH_MS
        )
      );
    }, 60 * 60 * 1000);

    return () => clearInterval(timer);
  }, [storageLoaded]);

  const instructors = useMemo(() => {
    const names = [...new Set(
      slots.map(s => s.instructor).filter(Boolean)
    )];

    return names.sort((a, b) => a.localeCompare(b, 'ru'));
  }, [slots]);

  const daySlots = useMemo(() => slots
    .filter(s => s.date === selectedDate)
    .filter(s =>
      instructorFilter === 'Все' ||
      s.instructor === instructorFilter
    )
    .sort((a, b) => a.start - b.start),
  [slots, selectedDate, instructorFilter]);

  const monthCells = useMemo(() => {
    const y = monthDate.getFullYear();
    const m = monthDate.getMonth();
    const offset = (new Date(y, m, 1).getDay() + 6) % 7;
    const count = new Date(y, m + 1, 0).getDate();

    return [
      ...Array(offset).fill(null),
      ...Array.from({ length: count }, (_, i) => i + 1)
    ];
  }, [monthDate]);

  const studentNameOf = id =>
    students.find(s => s.id === id)?.name ||
    trash.find(s => s.id === id)?.name ||
    '';

  const selectedDateLabel = (() => {
    const d = new Date(`${selectedDate}T12:00:00`);
    return `${d.getDate()} ${MONTHS[d.getMonth()].toLowerCase()} ${d.getFullYear()}`;
  })();

  const sortedStudents = useMemo(
    () => sortStudents(students),
    [students]
  );

  const filteredStudents = sortedStudents.filter(s =>
    s.name.toLowerCase().includes(studentSearch.toLowerCase())
  );

  const sortedTrash = useMemo(
    () => [...trash].sort((a, b) => b.deletedAt - a.deletedAt),
    [trash]
  );

  const changeScreen = name => {
    setScreen(name);
    setMenuOpen(false);
    setMonthOpen(false);
  };

  // Создание карточки ученика
  const openStudentForm = () => {
    setEditingStudentId(null);
    setStudentName('');
    setStudentPhone('');
    setStudentGroup('');
    setStudentPhoto(null);
    setStudentModal(true);
  };

  // Редактирование карточки ученика
  const openEditStudent = student => {
    setEditingStudentId(student.id);
    setStudentName(student.name || '');
    setStudentPhone(student.phone || '');
    setStudentGroup(student.group || '');
    setStudentPhoto(student.photo || null);
    setStudentDetails(null);
    setStudentModal(true);
  };

  const choosePhoto = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Доступ к фотографиям',
          'Разрешите доступ к галерее.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8
      });

      if (!result.canceled && result.assets?.[0]) {
        setStudentPhoto(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось открыть галерею.');
    }
  };

  const saveStudent = () => {
    if (!studentName.trim()) {
      Alert.alert('Заполните ФИО', 'Введите имя ученика.');
      return;
    }

    const updatedStudent = {
      id: editingStudentId || String(Date.now()),
      name: studentName.trim(),
      phone: studentPhone.trim(),
      group: studentGroup.trim(),
      photo: studentPhoto
    };

    if (editingStudentId) {
      setStudents(prev =>
        sortStudents(prev.map(s =>
          s.id === editingStudentId ? updatedStudent : s
        ))
      );

      setStudentDetails(updatedStudent);
    } else {
      setStudents(prev =>
        sortStudents([...prev, updatedStudent])
      );
    }

    setStudentModal(false);
    setEditingStudentId(null);
  };

  // Перемещение ученика в корзину
  const moveStudentToTrash = student => {
    if (!student) return;

    Alert.alert(
      'Удалить ученика?',
      `${student.name} будет перемещён в корзину. Его занятия сохранятся.`,
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'В корзину',
          style: 'destructive',
          onPress: () => {
            const deletedStudent = {
              ...student,
              deletedAt: Date.now()
            };

            setStudents(prev =>
              prev.filter(s => s.id !== student.id)
            );

            setTrash(prev => [
              ...prev.filter(s => s.id !== student.id),
              deletedStudent
            ]);

            setStudentDetails(null);
          }
        }
      ]
    );
  };

  // Восстановление ученика
  const restoreStudent = student => {
    setTrash(prev =>
      prev.filter(s => s.id !== student.id)
    );

    const { deletedAt, ...restoredStudent } = student;

    setStudents(prev =>
      sortStudents([
        ...prev.filter(s => s.id !== student.id),
        restoredStudent
      ])
    );

    Alert.alert(
      'Ученик восстановлен',
      `${student.name} снова появился в списке учеников.`
    );
  };

  // Полное удаление ученика
  const permanentlyDeleteStudent = student => {
    Alert.alert(
      'Удалить навсегда?',
      `Карточка «${student.name}» будет удалена без возможности восстановления.`,
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить навсегда',
          style: 'destructive',
          onPress: () => {
            setTrash(prev =>
              prev.filter(s => s.id !== student.id)
            );

            // Убираем привязку к удалённому ученику,
            // но сами занятия остаются в календаре.
            setSlots(prev => prev.map(slot =>
              slot.studentId === student.id
                ? { ...slot, studentId: null }
                : slot
            ));
          }
        }
      ]
    );
  };

  const clearTrash = () => {
    if (trash.length === 0) return;

    Alert.alert(
      'Очистить корзину?',
      'Все ученики из корзины будут удалены навсегда.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Очистить',
          style: 'destructive',
          onPress: () => {
            const deletedIds = trash.map(s => s.id);

            setTrash([]);

            setSlots(prev => prev.map(slot =>
              deletedIds.includes(slot.studentId)
                ? { ...slot, studentId: null }
                : slot
            ));
          }
        }
      ]
    );
  };

  // Создание занятия
  const openNewSlot = () => {
    setEditingSlot(null);
    setSlotTime('09:00');
    setSlotInstructor(
      instructorFilter === 'Все' ? '' : instructorFilter
    );
    setSlotComment('');
    setSlotModal(true);
  };

  const openEditSlot = slot => {
    setEditingSlot(slot);
    setSlotTime(timeOf(slot.start));
    setSlotInstructor(slot.instructor || '');
    setSlotComment(slot.comment || '');
    setSlotModal(true);
  };

  const saveSlot = () => {
    const start = parseTime(slotTime);

    if (start === null) {
      Alert.alert(
        'Неверное время',
        'Введите время в формате ЧЧ:ММ.'
      );
      return;
    }

    if (!slotInstructor.trim()) {
      Alert.alert(
        'Инструктор',
        'Укажите инструктора для этого занятия.'
      );
      return;
    }

    if (start + DURATION > 24 * 60) {
      Alert.alert(
        'Неверное время',
        'Занятие не может выходить за пределы суток.'
      );
      return;
    }

    const conflict = slots.some(s => {
      if (s.date !== selectedDate) return false;
      if (editingSlot && s.id === editingSlot.id) return false;
      if (s.instructor !== slotInstructor.trim()) return false;

      return (
        start < s.start + (s.duration || DURATION) &&
        start + DURATION > s.start
      );
    });

    if (conflict) {
      Alert.alert(
        'Пересечение занятий',
        'У этого инструктора уже есть занятие в выбранное время.'
      );
      return;
    }

    const updated = {
      id: editingSlot?.id || String(Date.now()),
      date: selectedDate,
      start,
      duration: DURATION,
      instructor: slotInstructor.trim(),
      comment: slotComment.trim(),
      status: editingSlot?.status || 'free',
      studentId: editingSlot?.studentId || null
    };

    setSlots(prev => editingSlot
      ? prev.map(s => s.id === editingSlot.id ? updated : s)
      : [...prev, updated]
    );

    setSlotModal(false);
  };

  const setStatus = (slot, status) => {
    setSlots(prev => prev.map(s => {
      if (s.id !== slot.id) return s;

      return {
        ...s,
        status,
        studentId:
          status === 'free' || status === 'reserved'
            ? null
            : s.studentId
      };
    }));
  };

  const deleteSlot = slot => {
    Alert.alert(
      'Удалить занятие?',
      'Слот будет удалён из расписания.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: () =>
            setSlots(prev =>
              prev.filter(s => s.id !== slot.id)
            )
        }
      ]
    );
  };

  const chooseStudentForSlot = student => {
    if (!selectedSlot) return;

    setSlots(prev => prev.map(s =>
      s.id === selectedSlot.id
        ? { ...s, status: 'booked', studentId: student.id }
        : s
    ));

    setStudentChoice(false);
    setStudentSearch('');
    setSelectedSlot(null);
  };

  const openSlotActions = slot => {
    setSelectedSlot(slot);

    if (slot.status === 'free') {
      const buttons = [
        {
          text: 'Изменить занятие',
          onPress: () => openEditSlot(slot)
        },
        {
          text: 'Резервировать для инструктора',
          onPress: () => setStatus(slot, 'reserved')
        },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: () => deleteSlot(slot)
        }
      ];

      if (schedulePublished) {
        buttons.unshift({
          text: 'Записать ученика',
          onPress: () => setStudentChoice(true)
        });
      }

      buttons.push({
        text: 'Закрыть',
        style: 'cancel'
      });

      Alert.alert(
        'Свободное время',
        timeOf(slot.start),
        buttons
      );

      return;
    }

    Alert.alert(
      'Управление занятием',
      timeOf(slot.start),
      [
        {
          text: 'Проведено',
          onPress: () => setStatus(slot, 'done')
        },
        {
          text: 'Прогул',
          onPress: () => setStatus(slot, 'прогул')
        },
        {
          text: 'Освободить слот',
          onPress: () => setStatus(slot, 'free')
        },
        {
          text: 'Резерв инструктора',
          onPress: () => setStatus(slot, 'reserved')
        },
        {
          text: 'Изменить время и инструктора',
          onPress: () => openEditSlot(slot)
        },
        {
          text: 'Удалить занятие',
          style: 'destructive',
          onPress: () => deleteSlot(slot)
        },
        {
          text: 'Закрыть',
          style: 'cancel'
        }
      ]
    );
  };

  const togglePublication = () => {
    const next = !schedulePublished;
    setSchedulePublished(next);

    Alert.alert(
      next ? 'Расписание опубликовано' : 'Режим редактирования',
      next
        ? 'Свободные слоты доступны для записи.'
        : 'Запись учеников временно закрыта на время редактирования.'
    );
  };

  const selectToday = () => {
    const d = new Date();

    setSelectedDate(keyOf(d));
    setMonthDate(
      new Date(d.getFullYear(), d.getMonth(), 1)
    );
    setMonthOpen(false);
  };

  const selectDay = day => {
    if (!day) return;

    setSelectedDate(keyOf(new Date(
      monthDate.getFullYear(),
      monthDate.getMonth(),
      day
    )));

    setMonthOpen(false);
  };

  const saveWorkTime = () => {
    const a = parseTime(workStart);
    const b = parseTime(workEnd);

    if (a === null || b === null || b <= a) {
      Alert.alert(
        'Проверьте время',
        'Укажите правильное начало и окончание рабочего дня.'
      );
      return;
    }

    setWorkModal(false);

    Alert.alert(
      'Сохранено',
      `Рабочее время: ${workStart}–${workEnd}. Слоты создаются вручную.`
    );
  };

  // Шапка
  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        onPress={() => setMenuOpen(true)}
        style={styles.headerSide}
      >
        <Text style={styles.menuIcon}>☰</Text>
      </TouchableOpacity>

      <Text style={styles.brand}>ФОРМУЛА</Text>

      <TouchableOpacity
        onPress={openStudentForm}
        style={styles.headerSide}
      >
        <Text style={styles.plusIcon}>＋</Text>
      </TouchableOpacity>
    </View>
  );

  // Месячный календарь
  const renderMonth = () => (
    <View style={styles.monthPanel}>
      <View style={styles.monthHeader}>
        <TouchableOpacity
          onPress={() => setMonthDate(
            new Date(
              monthDate.getFullYear(),
              monthDate.getMonth() - 1,
              1
            )
          )}
        >
          <Text style={styles.monthArrow}>‹</Text>
        </TouchableOpacity>

        <Text style={styles.monthTitle}>
          {MONTHS[monthDate.getMonth()]} {monthDate.getFullYear()}
        </Text>

        <TouchableOpacity
          onPress={() => setMonthDate(
            new Date(
              monthDate.getFullYear(),
              monthDate.getMonth() + 1,
              1
            )
          )}
        >
          <Text style={styles.monthArrow}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.weekRow}>
        {WEEK.map(d => (
          <Text key={d} style={styles.weekDay}>{d}</Text>
        ))}
      </View>

      <View style={styles.daysGrid}>
        {monthCells.map((day, index) => {
          const value = day ? keyOf(new Date(
            monthDate.getFullYear(),
            monthDate.getMonth(),
            day
          )) : '';

          const active = value === selectedDate;
          const dayHasSlots = slots.some(s => s.date === value);

          return (
            <TouchableOpacity
              key={index}
              disabled={!day}
              onPress={() => selectDay(day)}
              style={[
                styles.dayCell,
                active && styles.dayActive
              ]}
            >
              <Text style={[
                styles.dayText,
                active && styles.dayActiveText
              ]}>
                {day || ''}
              </Text>

              {dayHasSlots && <View style={styles.dayDot} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  const renderLegend = () => (
    <View style={styles.legend}>
      {Object.entries(STATUS).map(([key, item]) => (
        <View key={key} style={styles.legendItem}>
          <View style={[
            styles.dot,
            { backgroundColor: item.color }
          ]} />
          <Text style={styles.legendText}>{item.title}</Text>
        </View>
      ))}
    </View>
  );

  const renderFilters = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.filterScroll}
    >
      {['Все', ...instructors].map(name => (
        <TouchableOpacity
          key={name}
          onPress={() => setInstructorFilter(name)}
          style={[
            styles.filterChip,
            instructorFilter === name && styles.filterChipActive
          ]}
        >
          <Text style={[
            styles.filterText,
            instructorFilter === name && styles.filterTextActive
          ]}>
            {name}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

  const renderSlotCard = slot => {
    const info = STATUS[slot.status] || STATUS.free;
    const pupil = studentNameOf(slot.studentId);

    return (
      <TouchableOpacity
        key={slot.id}
        onPress={() => openSlotActions(slot)}
        style={[
          styles.slotCard,
          { borderColor: info.color }
        ]}
      >
        <View style={[
          styles.slotStripe,
          { backgroundColor: info.color }
        ]} />

        <Text style={styles.slotTime}>
          {timeOf(slot.start)}
        </Text>

        <Text style={styles.slotEnd}>
          до {timeOf(slot.start + DURATION)}
        </Text>

        <Text style={[
          styles.slotStatus,
          { color: info.color }
        ]}>
          {info.title}
        </Text>

        {pupil ? (
          <Text style={styles.slotPupil}>{pupil}</Text>
        ) : null}

        <Text style={styles.slotInstructor}>
          {slot.instructor || 'Инструктор не указан'}
        </Text>

        {slot.comment ? (
          <Text
            style={styles.slotComment}
            numberOfLines={2}
          >
            {slot.comment}
          </Text>
        ) : null}

        <Text style={styles.slotLength}>90 минут</Text>
      </TouchableOpacity>
    );
  };

  // Экран календаря
  const renderCalendar = () => (
    <View style={styles.content}>
      <View style={styles.calendarToolbar}>
        <TouchableOpacity
          style={styles.calendarButton}
          onPress={() => setMonthOpen(v => !v)}
        >
          <Text style={styles.calendarButtonText}>
            ▦ Календарь {monthOpen ? '▲' : '▼'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.todayButton}
          onPress={selectToday}
        >
          <Text style={styles.todayText}>Сегодня</Text>
        </TouchableOpacity>
      </View>

      {monthOpen && renderMonth()}

      <Text style={styles.dateHeading}>
        {selectedDateLabel}
      </Text>

      <View style={styles.publicationRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.publicationTitle}>
            {schedulePublished
              ? 'Расписание опубликовано'
              : 'Режим редактирования'}
          </Text>

          <Text style={styles.publicationHint}>
            {schedulePublished
              ? 'Свободные слоты доступны для записи'
              : 'Запись учеников временно закрыта'}
          </Text>
        </View>

        <TouchableOpacity
          onPress={togglePublication}
          style={[
            styles.publishButton,
            schedulePublished && styles.publishedButton
          ]}
        >
          <Text style={styles.publishButtonText}>
            {schedulePublished ? 'Снять' : 'Опубликовать'}
          </Text>
        </TouchableOpacity>
      </View>

      {renderFilters()}
      {renderLegend()}

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Занятия</Text>
        <Text style={styles.countText}>
          {daySlots.length} слотов
        </Text>
      </View>

      {daySlots.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyIcon}>▦</Text>
          <Text style={styles.emptyTitle}>
            Занятий пока нет
          </Text>
          <Text style={styles.emptyHint}>
            Добавьте свободное время вручную. Каждый слот длится 1,5 часа.
          </Text>
        </View>
      ) : (
        <View style={styles.slotsGrid}>
          {daySlots.map(renderSlotCard)}
        </View>
      )}

      <TouchableOpacity
        style={styles.primaryButton}
        onPress={openNewSlot}
      >
        <Text style={styles.primaryButtonText}>
          ＋ Добавить слот
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.secondaryButton}
        onPress={() => setWorkModal(true)}
      >
        <Text style={styles.secondaryButtonText}>
          ⚙ Рабочее время
        </Text>
      </TouchableOpacity>
    </View>
  );

  // Главная
  const renderHome = () => (
    <View style={styles.content}>
      <View style={styles.welcomeCard}>
        <Text style={styles.welcomeOverline}>АВТОШКОЛА</Text>
        <Text style={styles.welcomeTitle}>
          Добро пожаловать!
        </Text>
        <Text style={styles.welcomeText}>
          Система управления автошколой «Формула»
        </Text>
      </View>

      <View style={styles.dashboard}>
        <TouchableOpacity
          style={styles.dashboardCard}
          onPress={() => changeScreen('Ученики')}
        >
          <Text style={styles.dashboardNumber}>
            {students.length}
          </Text>
          <Text style={styles.dashboardLabel}>Ученики</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dashboardCard}
          onPress={() => changeScreen('Календарь занятий')}
        >
          <Text style={styles.dashboardNumber}>
            {slots.length}
          </Text>
          <Text style={styles.dashboardLabel}>Слоты</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dashboardCard}
          onPress={() => changeScreen('Инструкторы')}
        >
          <Text style={styles.dashboardNumber}>
            {instructors.length}
          </Text>
          <Text style={styles.dashboardLabel}>Инструкторы</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dashboardCard}
          onPress={() => changeScreen('Отчёты')}
        >
          <Text style={styles.dashboardNumber}>—</Text>
          <Text style={styles.dashboardLabel}>Отчёты</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Быстрый доступ</Text>

      {[
        'Календарь занятий',
        'Ученики',
        'Инструкторы',
        'Касса'
      ].map(item => (
        <TouchableOpacity
          key={item}
          style={styles.homeLink}
          onPress={() => changeScreen(item)}
        >
          <Text style={styles.homeLinkText}>{item}</Text>
          <Text style={styles.homeLinkArrow}>›</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  // Карточки учеников
  const renderStudents = () => (
    <View style={styles.content}>
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Ученики</Text>
        <Text style={styles.countText}>
          {students.length} чел.
        </Text>
      </View>

      {sortedStudents.map(student => (
        <TouchableOpacity
          key={student.id}
          style={styles.studentCard}
          onPress={() => setStudentDetails(student)}
        >
          {student.photo ? (
            <Image
              source={{ uri: student.photo }}
              style={styles.studentPhoto}
            />
          ) : (
            <View style={styles.studentPlaceholder}>
              <Text style={styles.studentInitial}>
                {student.name.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}

          <View style={styles.studentInfo}>
            <Text style={styles.studentName}>
              {student.name}
            </Text>

            <Text style={styles.studentDetail}>
              {student.phone || 'Телефон не указан'}
            </Text>

            <Text style={styles.studentDetail}>
              {student.group || 'Группа не указана'}
            </Text>
          </View>

          <Text style={styles.homeLinkArrow}>›</Text>
        </TouchableOpacity>
      ))}

      {students.length === 0 && (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyIcon}>♙</Text>
          <Text style={styles.emptyTitle}>
            Учеников пока нет
          </Text>
          <Text style={styles.emptyHint}>
            Добавьте первого ученика.
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={styles.primaryButton}
        onPress={openStudentForm}
      >
        <Text style={styles.primaryButtonText}>
          ＋ Добавить ученика
        </Text>
      </TouchableOpacity>
    </View>
  );

  // Корзина
  const renderTrash = () => (
    <View style={styles.content}>
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Корзина</Text>
        <Text style={styles.countText}>
          {trash.length} чел.
        </Text>
      </View>

      <View style={styles.trashInfo}>
        <Text style={styles.trashInfoTitle}>
          Хранение удалённых учеников
        </Text>
        <Text style={styles.trashInfoText}>
          Карточки автоматически удаляются через 180 дней.
          До этого момента их можно восстановить.
        </Text>
      </View>

      {sortedTrash.map(student => {
        const daysLeft = Math.max(
          0,
          Math.ceil(
            (TRASH_MS - (Date.now() - student.deletedAt)) /
            (24 * 60 * 60 * 1000)
          )
        );

        return (
          <View key={student.id} style={styles.trashCard}>
            <View style={styles.trashStudentInfo}>
              <Text style={styles.studentName}>
                {student.name}
              </Text>

              <Text style={styles.studentDetail}>
                {student.phone || 'Телефон не указан'}
              </Text>

              <Text style={styles.trashDays}>
                Осталось дней: {daysLeft}
              </Text>
            </View>

            <View style={styles.trashActions}>
              <TouchableOpacity
                style={styles.restoreButton}
                onPress={() => restoreStudent(student)}
              >
                <Text style={styles.restoreButtonText}>
                  ↶
                </Text>
                <Text style={styles.restoreLabel}>
                  Вернуть
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.permanentButton}
                onPress={() => permanentlyDeleteStudent(student)}
              >
                <Text style={styles.permanentButtonText}>
                  ✕
                </Text>
                <Text style={styles.permanentLabel}>
                  Удалить
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}

      {trash.length === 0 && (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyIcon}>♧</Text>
          <Text style={styles.emptyTitle}>
            Корзина пуста
          </Text>
          <Text style={styles.emptyHint}>
            Удалённые ученики будут появляться здесь.
          </Text>
        </View>
      )}

      {trash.length > 0 && (
        <TouchableOpacity
          style={styles.clearTrashButton}
          onPress={clearTrash}
        >
          <Text style={styles.clearTrashText}>
            Очистить всю корзину
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderInstructors = () => (
    <View style={styles.content}>
      <Text style={styles.sectionTitle}>Инструкторы</Text>

      <Text style={styles.mutedParagraph}>
        Инструкторы добавляются при создании занятия.
        После добавления занятия имя появится в списке фильтров календаря.
      </Text>

      {instructors.map(name => (
        <TouchableOpacity
          key={name}
          style={styles.homeLink}
          onPress={() => {
            setInstructorFilter(name);
            setScreen('Календарь занятий');
          }}
        >
          <Text style={styles.homeLinkText}>{name}</Text>
          <Text style={styles.homeLinkArrow}>›</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderOther = () => (
    <View style={styles.content}>
      <View style={styles.emptyBox}>
        <Text style={styles.emptyIcon}>⚙</Text>
        <Text style={styles.emptyTitle}>{screen}</Text>
        <Text style={styles.emptyHint}>
          Этот раздел подключим отдельным этапом разработки.
        </Text>
      </View>
    </View>
  );

  // Боковое меню
  const renderDrawer = () => (
    <Modal
      visible={menuOpen}
      transparent
      animationType="fade"
      onRequestClose={() => setMenuOpen(false)}
    >
      <View style={styles.drawerOverlay}>
        <View style={styles.drawer}>
          <View style={styles.drawerBrandBox}>
            <Text style={styles.drawerBrand}>ФОРМУЛА</Text>
            <Text style={styles.drawerSub}>Автошкола</Text>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {MENU.map(item => (
              <TouchableOpacity
                key={item}
                style={[
                  styles.menuItem,
                  screen === item && styles.menuActive,
                  item === 'Корзина' && styles.trashMenuItem
                ]}
                onPress={() => changeScreen(item)}
              >
                <Text style={[
                  styles.menuText,
                  screen === item && styles.menuTextActive,
                  item === 'Корзина' && styles.trashMenuText
                ]}>
                  {item === 'Корзина'
                    ? `Корзина (${trash.length})`
                    : item}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.drawerFooter}>
            Формула
          </Text>
        </View>

        <TouchableOpacity
          style={styles.drawerScrim}
          activeOpacity={1}
          onPress={() => setMenuOpen(false)}
        />
      </View>
    </Modal>
  );

  // Форма ученика: создание и редактирование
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
        <ScrollView
          contentContainerStyle={styles.modalScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingStudentId
                ? 'Редактировать ученика'
                : 'Новый ученик'}
            </Text>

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
                  <Text style={styles.photoPlus}>＋</Text>
                  <Text style={styles.photoText}>
                    Добавить фотографию
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {studentPhoto && (
              <TouchableOpacity
                style={styles.removePhotoButton}
                onPress={() => setStudentPhoto(null)}
              >
                <Text style={styles.removePhotoText}>
                  Удалить фотографию
                </Text>
              </TouchableOpacity>
            )}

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

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={saveStudent}
            >
              <Text style={styles.primaryButtonText}>
                Сохранить ученика
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setStudentModal(false)}
            >
              <Text style={styles.cancelText}>Отмена</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );

  // Форма занятия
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
            {editingSlot
              ? 'Редактировать занятие'
              : 'Создать слот'}
          </Text>

          <Text style={styles.fieldLabel}>Время начала</Text>

          <TextInput
            style={styles.input}
            value={slotTime}
            onChangeText={setSlotTime}
            placeholder="09:00"
            placeholderTextColor={C.muted}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
          />

          <View style={styles.durationBox}>
            <Text style={styles.durationText}>
              Продолжительность фиксирована: 1 час 30 минут
            </Text>
          </View>

          <Text style={styles.fieldLabel}>Инструктор</Text>

          <TextInput
            style={styles.input}
            value={slotInstructor}
            onChangeText={setSlotInstructor}
            placeholder="ФИО инструктора"
            placeholderTextColor={C.muted}
          />

          <Text style={styles.fieldLabel}>Комментарий</Text>

          <TextInput
            style={[styles.input, styles.commentInput]}
            value={slotComment}
            onChangeText={setSlotComment}
            placeholder="Дополнительная информация"
            placeholderTextColor={C.muted}
            multiline
          />

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={saveSlot}
          >
            <Text style={styles.primaryButtonText}>
              Сохранить занятие
            </Text>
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

  // Выбор ученика
  const renderStudentChoice = () => (
    <Modal
      visible={studentChoice}
      transparent
      animationType="slide"
      onRequestClose={() => setStudentChoice(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>
            Записать ученика
          </Text>

          {!schedulePublished ? (
            <Text style={styles.mutedParagraph}>
              Сначала опубликуйте расписание.
            </Text>
          ) : (
            <>
              <TextInput
                style={styles.input}
                value={studentSearch}
                onChangeText={setStudentSearch}
                placeholder="Поиск ученика"
                placeholderTextColor={C.muted}
              />

              <ScrollView style={{ maxHeight: 280 }}>
                {filteredStudents.map(student => (
                  <TouchableOpacity
                    key={student.id}
                    style={styles.choiceItem}
                    onPress={() => chooseStudentForSlot(student)}
                  >
                    <Text style={styles.choiceName}>
                      {student.name}
                    </Text>
                    <Text style={styles.homeLinkArrow}>›</Text>
                  </TouchableOpacity>
                ))}

                {filteredStudents.length === 0 && (
                  <Text style={styles.mutedParagraph}>
                    Ученики не найдены.
                  </Text>
                )}
              </ScrollView>
            </>
          )}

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

          <Text style={styles.fieldLabel}>Начало дня</Text>

          <TextInput
            style={styles.input}
            value={workStart}
            onChangeText={setWorkStart}
            placeholder="08:00"
            placeholderTextColor={C.muted}
            maxLength={5}
          />

          <Text style={styles.fieldLabel}>Окончание дня</Text>

          <TextInput
            style={styles.input}
            value={workEnd}
            onChangeText={setWorkEnd}
            placeholder="20:00"
            placeholderTextColor={C.muted}
            maxLength={5}
          />

          <Text style={styles.mutedParagraph}>
            Рабочее время является ориентиром.
            Автоматического создания слотов нет.
          </Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={saveWorkTime}
          >
            <Text style={styles.primaryButtonText}>
              Сохранить
            </Text>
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

  // Подробности ученика
  const renderStudentDetails = () => (
    <Modal
      visible={!!studentDetails}
      transparent
      animationType="fade"
      onRequestClose={() => setStudentDetails(null)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          {studentDetails && (
            <>
              <Text style={styles.modalTitle}>
                {studentDetails.name}
              </Text>

              {studentDetails.photo ? (
                <Image
                  source={{ uri: studentDetails.photo }}
                  style={styles.detailsPhoto}
                />
              ) : null}

              <Text style={styles.mutedParagraph}>
                Телефон: {studentDetails.phone || 'не указан'}
              </Text>

              <Text style={styles.mutedParagraph}>
                Группа: {studentDetails.group || 'не указана'}
              </Text>

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => openEditStudent(studentDetails)}
              >
                <Text style={styles.primaryButtonText}>
                  ✎ Редактировать карточку
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteStudentButton}
                onPress={() => moveStudentToTrash(studentDetails)}
              >
                <Text style={styles.deleteStudentText}>
                  Удалить в корзину
                </Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setStudentDetails(null)}
          >
            <Text style={styles.cancelText}>Закрыть</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView
      style={styles.safe}
      edges={['top', 'left', 'right']}
    >
      <StatusBar
        barStyle="light-content"
        backgroundColor={C.bg}
      />

      {renderHeader()}

      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.mainContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {screen === 'Главная' && renderHome()}
        {screen === 'Календарь занятий' && renderCalendar()}
        {screen === 'Ученики' && renderStudents()}
        {screen === 'Корзина' && renderTrash()}
        {screen === 'Инструкторы' && renderInstructors()}

        {![
          'Главная',
          'Календарь занятий',
          'Ученики',
          'Корзина',
          'Инструкторы'
        ].includes(screen) && renderOther()}
      </ScrollView>

      {renderDrawer()}
      {renderStudentModal()}
      {renderSlotModal()}
      {renderStudentChoice()}
      {renderWorkModal()}
      {renderStudentDetails()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.bg
  },

  header: {
    height: 56,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.bg,
    borderBottomWidth: 1,
    borderBottomColor: '#202936'
  },

  headerSide: {
    width: 42,
    height: 44,
    justifyContent: 'center'
  },

  menuIcon: {
    color: C.white,
    fontSize: 26
  },

  plusIcon: {
    color: C.yellow,
    fontSize: 31,
    textAlign: 'right'
  },

  brand: {
    color: C.yellow,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 3
  },

  mainScroll: { flex: 1 },
  mainContent: { paddingBottom: 35 },
  content: { padding: 15 },

  welcomeCard: {
    backgroundColor: C.panel,
    borderRadius: 17,
    padding: 22,
    borderLeftWidth: 4,
    borderLeftColor: C.red,
    marginBottom: 17
  },

  welcomeOverline: {
    color: C.yellow,
    fontSize: 11,
    letterSpacing: 3,
    fontWeight: '900'
  },

  welcomeTitle: {
    color: C.white,
    fontSize: 25,
    fontWeight: '900',
    marginTop: 9
  },

  welcomeText: {
    color: C.muted,
    fontSize: 13,
    marginTop: 8
  },

  dashboard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 22
  },

  dashboardCard: {
    width: '48.5%',
    minHeight: 105,
    backgroundColor: C.panel,
    borderRadius: 14,
    padding: 17,
    marginBottom: 10
  },

  dashboardNumber: {
    color: C.yellow,
    fontSize: 27,
    fontWeight: '900'
  },

  dashboardLabel: {
    color: C.muted,
    fontSize: 13,
    marginTop: 6
  },

  sectionTitle: {
    color: C.white,
    fontSize: 20,
    fontWeight: '900'
  },

  homeLink: {
    backgroundColor: C.panel,
    borderRadius: 12,
    padding: 16,
    marginTop: 9,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },

  homeLinkText: {
    color: C.white,
    fontSize: 14,
    fontWeight: '700'
  },

  homeLinkArrow: {
    color: C.yellow,
    fontSize: 23
  },

  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
    marginTop: 13
  },

  countText: {
    color: C.muted,
    fontSize: 12
  },

  calendarToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13
  },

  calendarButton: {
    backgroundColor: C.panel,
    padding: 12,
    borderRadius: 10
  },

  calendarButtonText: {
    color: C.yellow,
    fontSize: 14,
    fontWeight: '800'
  },

  todayButton: {
    backgroundColor: C.panel2,
    padding: 12,
    borderRadius: 10
  },

  todayText: {
    color: C.white,
    fontSize: 12,
    fontWeight: '800'
  },

  dateHeading: {
    color: C.white,
    fontSize: 21,
    fontWeight: '900',
    marginBottom: 13
  },

  monthPanel: {
    backgroundColor: C.panel,
    borderRadius: 15,
    padding: 12,
    marginBottom: 14
  },

  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },

  monthArrow: {
    color: C.yellow,
    fontSize: 30,
    paddingHorizontal: 12
  },

  monthTitle: {
    color: C.white,
    fontSize: 16,
    fontWeight: '900'
  },

  weekRow: {
    flexDirection: 'row',
    marginBottom: 6
  },

  weekDay: {
    width: '14.28%',
    color: C.muted,
    textAlign: 'center',
    fontSize: 11
  },

  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },

  dayCell: {
    width: '14.28%',
    height: 39,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    marginBottom: 2
  },

  dayActive: {
    backgroundColor: C.yellow
  },

  dayText: {
    color: C.white,
    fontSize: 13,
    fontWeight: '700'
  },

  dayActiveText: {
    color: C.bg,
    fontWeight: '900'
  },

  dayDot: {
    position: 'absolute',
    bottom: 3,
    width: 4,
    height: 4,
    borderRadius: 3,
    backgroundColor: C.yellow
  },

  publicationRow: {
    backgroundColor: C.panel,
    borderRadius: 13,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12
  },

  publicationTitle: {
    color: C.white,
    fontSize: 13,
    fontWeight: '800'
  },

  publicationHint: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5
  },

  publishButton: {
    backgroundColor: C.yellow,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 9,
    marginLeft: 8
  },

  publishedButton: {
    backgroundColor: C.green
  },

  publishButtonText: {
    color: C.bg,
    fontSize: 11,
    fontWeight: '900'
  },

  filterScroll: {
    marginBottom: 12,
    flexGrow: 0
  },

  filterChip: {
    backgroundColor: C.panel,
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 18,
    marginRight: 7
  },

  filterChipActive: {
    backgroundColor: C.yellow
  },

  filterText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '700'
  },

  filterTextActive: {
    color: C.bg
  },

  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: C.panel,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8
  },

  legendItem: {
    width: '47%',
    flexDirection: 'row',
    alignItems: 'center'
  },

  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginRight: 7
  },

  legendText: {
    color: C.muted,
    fontSize: 10
  },

  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between'
  },

  slotCard: {
    width: '48.5%',
    minHeight: 164,
    backgroundColor: C.panel,
    borderWidth: 1.5,
    borderRadius: 13,
    padding: 12,
    marginBottom: 11,
    overflow: 'hidden'
  },

  slotStripe: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4
  },

  slotTime: {
    color: C.white,
    fontSize: 25,
    fontWeight: '900'
  },

  slotEnd: {
    color: C.muted,
    fontSize: 11,
    marginTop: 2
  },

  slotStatus: {
    fontSize: 11,
    fontWeight: '900',
    marginTop: 10
  },

  slotPupil: {
    color: C.white,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 6
  },

  slotInstructor: {
    color: C.muted,
    fontSize: 10,
    marginTop: 6
  },

  slotComment: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5
  },

  slotLength: {
    color: C.muted,
    fontSize: 10,
    marginTop: 'auto',
    paddingTop: 8
  },

  emptyBox: {
    backgroundColor: C.panel,
    borderRadius: 15,
    padding: 25,
    alignItems: 'center',
    marginVertical: 12
  },

  emptyIcon: {
    color: C.yellow,
    fontSize: 37,
    marginBottom: 9
  },

  emptyTitle: {
    color: C.white,
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center'
  },

  emptyHint: {
    color: C.muted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18
  },

  primaryButton: {
    backgroundColor: C.yellow,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 13
  },

  primaryButtonText: {
    color: C.bg,
    fontSize: 14,
    fontWeight: '900'
  },

  secondaryButton: {
    backgroundColor: C.panel2,
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10
  },

  secondaryButtonText: {
    color: C.white,
    fontSize: 13,
    fontWeight: '800'
  },

  studentCard: {
    backgroundColor: C.panel,
    borderRadius: 13,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10
  },

  studentPhoto: {
    width: 62,
    height: 62,
    borderRadius: 10,
    resizeMode: 'contain'
  },

  studentPlaceholder: {
    width: 62,
    height: 62,
    borderRadius: 10,
    backgroundColor: C.panel2,
    alignItems: 'center',
    justifyContent: 'center'
  },

  studentInitial: {
    color: C.yellow,
    fontSize: 25,
    fontWeight: '900'
  },

  studentInfo: {
    flex: 1,
    marginLeft: 12
  },

  studentName: {
    color: C.white,
    fontSize: 14,
    fontWeight: '900'
  },

  studentDetail: {
    color: C.muted,
    fontSize: 11,
    marginTop: 4
  },

  mutedParagraph: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    marginVertical: 9
  },

  // Корзина
  trashInfo: {
    backgroundColor: C.panel2,
    borderRadius: 12,
    padding: 14,
    marginBottom: 13
  },

  trashInfoTitle: {
    color: C.yellow,
    fontSize: 13,
    fontWeight: '900'
  },

  trashInfoText: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 6
  },

  trashCard: {
    backgroundColor: C.panel,
    borderRadius: 13,
    padding: 13,
    marginBottom: 10
  },

  trashStudentInfo: {
    marginBottom: 12
  },

  trashDays: {
    color: C.yellow,
    fontSize: 11,
    marginTop: 7,
    fontWeight: '800'
  },

  trashActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: C.line,
    paddingTop: 10,
    gap: 10
  },

  restoreButton: {
    flex: 1,
    backgroundColor: '#173A2A',
    borderRadius: 9,
    padding: 10,
    alignItems: 'center'
  },

  restoreButtonText: {
    color: C.green,
    fontSize: 20,
    fontWeight: '900'
  },

  restoreLabel: {
    color: C.green,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 3
  },

  permanentButton: {
    flex: 1,
    backgroundColor: '#3A1B20',
    borderRadius: 9,
    padding: 10,
    alignItems: 'center'
  },

  permanentButtonText: {
    color: C.red,
    fontSize: 20,
    fontWeight: '900'
  },

  permanentLabel: {
    color: C.red,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 3
  },

  clearTrashButton: {
    backgroundColor: '#3A1B20',
    borderRadius: 11,
    padding: 15,
    alignItems: 'center',
    marginTop: 10
  },

  clearTrashText: {
    color: C.red,
    fontSize: 13,
    fontWeight: '900'
  },

  trashMenuItem: {
    borderLeftWidth: 2,
    borderLeftColor: C.red
  },

  trashMenuText: {
    color: '#FF8B85'
  },

  deleteStudentButton: {
    backgroundColor: '#3A1B20',
    padding: 15,
    borderRadius: 11,
    alignItems: 'center',
    marginTop: 10
  },

  deleteStudentText: {
    color: C.red,
    fontSize: 13,
    fontWeight: '900'
  },

  removePhotoButton: {
    alignItems: 'center',
    padding: 8,
    marginBottom: 8
  },

  removePhotoText: {
    color: C.red,
    fontSize: 12,
    fontWeight: '800'
  },

  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.68)'
  },

  drawer: {
    width: '80%',
    maxWidth: 330,
    backgroundColor: C.panel,
    paddingTop: Platform.OS === 'android' ? 16 : 35,
    paddingHorizontal: 15,
    paddingBottom: 16
  },

  drawerScrim: { flex: 1 },

  drawerBrandBox: {
    backgroundColor: C.bg,
    borderRadius: 13,
    padding: 18,
    marginBottom: 15
  },

  drawerBrand: {
    color: C.yellow,
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: 3
  },

  drawerSub: {
    color: C.muted,
    fontSize: 12,
    marginTop: 5
  },

  menuItem: {
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 9,
    marginBottom: 3
  },

  menuActive: {
    backgroundColor: C.panel2,
    borderLeftWidth: 3,
    borderLeftColor: C.yellow
  },

  menuText: {
    color: C.muted,
    fontSize: 13,
    fontWeight: '700'
  },

  menuTextActive: {
    color: C.yellow,
    fontWeight: '900'
  },

  drawerFooter: {
    color: C.muted,
    textAlign: 'center',
    fontSize: 10,
    paddingTop: 12
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    padding: 17
  },

  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'center'
  },

  modalCard: {
    backgroundColor: C.panel,
    borderRadius: 18,
    padding: 19,
    maxHeight: '90%'
  },

  modalTitle: {
    color: C.white,
    fontSize: 20,
    fontWeight: '900',
    marginBottom: 16
  },

  photoPicker: {
    height: 115,
    backgroundColor: C.panel2,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 13,
    overflow: 'hidden'
  },

  photoPlus: {
    color: C.yellow,
    fontSize: 30
  },

  photoText: {
    color: C.muted,
    fontSize: 11,
    marginTop: 5
  },

  photoPreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain'
  },

  input: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 12,
    color: C.white,
    fontSize: 14,
    marginBottom: 10
  },

  fieldLabel: {
    color: C.muted,
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 6
  },

  durationBox: {
    backgroundColor: C.panel2,
    borderRadius: 9,
    padding: 11,
    marginBottom: 13
  },

  durationText: {
    color: C.yellow,
    fontSize: 11,
    fontWeight: '800'
  },

  commentInput: {
    minHeight: 65,
    textAlignVertical: 'top'
  },

  cancelButton: {
    padding: 13,
    alignItems: 'center',
    marginTop: 4
  },

  cancelText: {
    color: C.muted,
    fontSize: 13,
    fontWeight: '800'
  },

  choiceItem: {
    backgroundColor: C.panel2,
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between'
  },

  choiceName: {
    color: C.white,
    fontSize: 13,
    fontWeight: '800'
  },

  detailsPhoto: {
    width: '100%',
    height: 180,
    resizeMode: 'contain',
    backgroundColor: C.panel2,
    borderRadius: 12,
    marginBottom: 12
  }
});
