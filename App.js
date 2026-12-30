import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, TextInput,
  StyleSheet, Modal, Image, Alert, StatusBar, Platform,
  KeyboardAvoidingView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';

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
  reserved: { title: 'Зарезервирован', color: C.gray }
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

  // При первой установке список учеников пустой
  const [students, setStudents] = useState([]);

  const [trash, setTrash] = useState([]);
  const [storageLoaded, setStorageLoaded] = useState(false);

  // Календарь и расписание
  const [slots, setSlots] = useState([]);
  const [selectedDate, setSelectedDate] = useState(keyOf(now));
  const [monthDate, setMonthDate] = useState(
    new Date(now.getFullYear(), now.getMonth(), 1)
  );
  const [monthOpen, setMonthOpen] = useState(false);
  const [schedulePublished, setSchedulePublished] = useState(false);
  const [instructorFilter, setInstructorFilter] = useState('Все');

  // Карточка ученика
  const [studentModal, setStudentModal] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [studentName, setStudentName] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [studentGroup, setStudentGroup] = useState('');
  const [studentPhoto, setStudentPhoto] = useState(null);

  // Слоты календаря
  const [slotModal, setSlotModal] = useState(false);
  const [slotTime, setSlotTime] = useState('09:00');
  const [slotInstructor, setSlotInstructor] = useState('');
  const [slotComment, setSlotComment] = useState('');
  const [editingSlot, setEditingSlot] = useState(null);
  const [copyModal, setCopyModal] = useState(false);
  const [copyTargetDate, setCopyTargetDate] = useState(keyOf(now));

  const [studentChoice, setStudentChoice] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);

  // Рабочее время
  const [workModal, setWorkModal] = useState(false);
  const [workStart, setWorkStart] = useState('08:00');
  const [workEnd, setWorkEnd] = useState('20:00');

  // Касса и расходы
  const [transactions, setTransactions] = useState([]);
  const [transactionAmount, setTransactionAmount] = useState('');
  const [transactionNote, setTransactionNote] = useState('');

  const [studentDetails, setStudentDetails] = useState(null);

  // Загрузка всех сохранённых данных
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

          if (Array.isArray(data.slots)) {
            setSlots(data.slots);
          }

          if (typeof data.schedulePublished === 'boolean') {
            setSchedulePublished(data.schedulePublished);
          }

          if (typeof data.workStart === 'string') {
            setWorkStart(data.workStart);
          }

          if (typeof data.workEnd === 'string') {
            setWorkEnd(data.workEnd);
          }

          if (Array.isArray(data.transactions)) {
            setTransactions(data.transactions);
          }
        }
      } catch (error) {
        Alert.alert(
          'Ошибка загрузки',
          'Не удалось прочитать сохранённые данные.'
        );
      } finally {
        setStorageLoaded(true);
      }
    };

    loadData();
  }, []);

  // Автоматическое сохранение учеников, календаря и кассы
  useEffect(() => {
    if (!storageLoaded) return;

    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        students,
        trash,
        slots,
        schedulePublished,
        workStart,
        workEnd,
        transactions
      })
    ).catch(() => {
      Alert.alert(
        'Ошибка сохранения',
        'Не удалось сохранить данные приложения.'
      );
    });
  }, [
    students,
    trash,
    slots,
    schedulePublished,
    workStart,
    workEnd,
    transactions,
    storageLoaded
  ]);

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

  // Сетка времени строится по рабочему интервалу с шагом 30 минут.
  const availableTimes = useMemo(() => {
    const start = parseTime(workStart);
    const end = parseTime(workEnd);
    if (start === null || end === null || start >= end) return [];
    const result = [];
    for (let minute = start; minute + DURATION <= end; minute += 30) {
      result.push(timeOf(minute));
    }
    if (editingSlot && !result.includes(timeOf(editingSlot.start))) {
      result.push(timeOf(editingSlot.start));
    }
    return result.sort((a, b) => parseTime(a) - parseTime(b));
  }, [workStart, workEnd, editingSlot]);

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
      `${student.name} будет перемещён в корзину на 180 дней.`,
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'В корзину',
          style: 'destructive',
          onPress: () => {
            setStudents(prev => prev.filter(s => s.id !== student.id));
            setTrash(prev => [
              ...prev,
              { ...student, deletedAt: Date.now() }
            ]);
            setStudentDetails(null);
          }
        }
      ]
    );
  };

  const restoreStudent = student => {
    setTrash(prev => prev.filter(s => s.id !== student.id));

    const { deletedAt, ...restored } = student;

    setStudents(prev =>
      sortStudents([...prev, restored])
    );
  };

  const deleteStudentForever = student => {
    Alert.alert(
      'Удалить навсегда?',
      `Карточка «${student.name}» будет удалена без возможности восстановления.`,
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: () => {
            setTrash(prev => prev.filter(s => s.id !== student.id));
          }
        }
      ]
    );
  };

  const clearTrash = () => {
    Alert.alert(
      'Очистить корзину?',
      'Все записи будут удалены навсегда.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Очистить',
          style: 'destructive',
          onPress: () => setTrash([])
        }
      ]
    );
  };

  // Создание нового слота
  const openNewSlot = () => {
    setEditingSlot(null);
    setSlotTime('09:00');
    setSlotInstructor('');
    setSlotComment('');
    setSlotModal(true);
  };

  // Редактирование слота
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
      Alert.alert('Неверное время', 'Введите время в формате ЧЧ:ММ.');
      return;
    }

    const workStartMinutes = parseTime(workStart);
    const workEndMinutes = parseTime(workEnd);
    if (workStartMinutes === null || workEndMinutes === null ||
        start < workStartMinutes || start + DURATION > workEndMinutes) {
      Alert.alert(
        'За пределами рабочего времени',
        `Занятие на 1,5 часа должно полностью помещаться в интервал ${workStart}–${workEnd}.`
      );
      return;
    }

    const slot = {
      id: editingSlot?.id || String(Date.now()),
      date: selectedDate,
      start,
      end: start + DURATION,
      instructor: slotInstructor.trim(),
      comment: slotComment.trim(),
      studentId: editingSlot?.studentId || null,
      status: editingSlot?.status || 'free'
    };

    setSlots(prev => {
      const withoutCurrent = prev.filter(s => s.id !== slot.id);
      const conflict = withoutCurrent.some(s =>
        s.date === slot.date &&
        s.instructor === slot.instructor &&
        start < s.end &&
        start + DURATION > s.start
      );

      if (conflict) {
        Alert.alert(
          'Время занято',
          'У этого инструктора уже есть занятие в выбранное время.'
        );
        return prev;
      }

      return [...withoutCurrent, slot].sort((a, b) =>
        a.date.localeCompare(b.date) || a.start - b.start
      );
    });

    setSlotModal(false);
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
          onPress: () => setSlots(prev => prev.filter(s => s.id !== slot.id))
        }
      ]
    );
  };

  const openStudentChoice = slot => {
    setSelectedSlot(slot);
    setStudentSearch('');
    setStudentChoice(true);
  };

  const assignStudent = student => {
    if (!selectedSlot) return;

    setSlots(prev => prev.map(s =>
      s.id === selectedSlot.id
        ? { ...s, studentId: student.id, status: 'booked' }
        : s
    ));

    setStudentChoice(false);
    setSelectedSlot(null);
  };

  const clearStudentFromSlot = slot => {
    setSlots(prev => prev.map(s =>
      s.id === slot.id
        ? { ...s, studentId: null, status: 'free' }
        : s
    ));
  };

  const changeSlotStatus = (slot, status) => {
    setSlots(prev => prev.map(s =>
      s.id === slot.id ? { ...s, status } : s
    ));
  };

  const togglePublish = () => {
    setSchedulePublished(prev => !prev);
  };

  // Копируем только структуру слотов. Учеников и статусы занятий не переносим.
  const copySchedule = () => {
    const target = copyTargetDate.trim();
    const parsed = new Date(target + 'T12:00:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(target) ||
        Number.isNaN(parsed.getTime()) || keyOf(parsed) !== target) {
      Alert.alert('Неверная дата', 'Введите дату в формате ГГГГ-ММ-ДД.');
      return;
    }
    if (target === selectedDate) {
      Alert.alert('Та же дата', 'Выберите другую дату для копирования.');
      return;
    }

    const source = slots.filter(s =>
      s.date === selectedDate &&
      (instructorFilter === 'Все' || s.instructor === instructorFilter)
    );
    if (!source.length) {
      Alert.alert('Нет слотов', 'На выбранную дату нет слотов для копирования.');
      return;
    }

    const existing = slots.filter(s => s.date === target);
    const copies = source.map((slot, index) => ({
      ...slot,
      id: `copy-${Date.now()}-${index}`,
      date: target,
      studentId: null,
      status: 'free'
    }));

    const conflict = copies.some(copy => existing.some(item =>
      item.instructor === copy.instructor &&
      copy.start < item.end && copy.end > item.start
    ));
    if (conflict) {
      Alert.alert(
        'Есть пересечения',
        'На выбранной дате уже есть пересекающиеся слоты этого инструктора. Копирование отменено.'
      );
      return;
    }

    setSlots(prev => [...prev, ...copies].sort((a, b) =>
      a.date.localeCompare(b.date) || a.start - b.start
    ));
    setCopyModal(false);
    Alert.alert(
      'Готово',
      `Скопировано слотов: ${copies.length}. Все новые слоты свободны.`
    );
  };

  const saveWorkTime = () => {
    const start = parseTime(workStart);
    const end = parseTime(workEnd);

    if (start === null || end === null || start >= end) {
      Alert.alert(
        'Проверьте время',
        'Начало рабочего дня должно быть раньше окончания.'
      );
      return;
    }

    setWorkModal(false);
  };

  // Создание резервной копии всех данных
  const createBackup = async () => {
    try {
      const backup = {
        app: 'formula-driving-school',
        version: 2,
        createdAt: new Date().toISOString(),
        students,
        trash,
        slots,
        schedulePublished,
        workStart,
        workEnd,
        transactions
      };

      const uri =
        FileSystem.cacheDirectory +
        'formula-backup-' +
        new Date().toISOString().replace(/[:.]/g, '-') +
        '.json';

      await FileSystem.writeAsStringAsync(
        uri,
        JSON.stringify(backup, null, 2)
      );

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/json',
          dialogTitle: 'Сохранить резервную копию Формулы'
        });
      } else {
        Alert.alert('Копия создана', 'Файл сохранён: ' + uri);
      }
    } catch (error) {
      Alert.alert(
        'Ошибка',
        'Не удалось создать резервную копию.'
      );
    }
  };

  // Восстановление данных из резервной копии
  const restoreBackup = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/json'],
        copyToCacheDirectory: true,
        multiple: false
      });

      if (picked.canceled || !picked.assets?.[0]?.uri) return;

      const raw = await FileSystem.readAsStringAsync(
        picked.assets[0].uri
      );

      const data = JSON.parse(raw);

      if (
        data.app !== 'formula-driving-school' ||
        !Array.isArray(data.students) ||
        !Array.isArray(data.slots)
      ) {
        Alert.alert(
          'Неверный файл',
          'Это не резервная копия приложения «Формула».'
        );
        return;
      }

      Alert.alert(
        'Восстановить данные?',
        'Текущие данные будут заменены данными из выбранной копии.',
        [
          { text: 'Отмена', style: 'cancel' },
          {
            text: 'Восстановить',
            style: 'destructive',
            onPress: async () => {
              const restored = {
                students: data.students,
                trash: Array.isArray(data.trash) ? data.trash : [],
                slots: data.slots,
                schedulePublished: !!data.schedulePublished,
                workStart: data.workStart || '08:00',
                workEnd: data.workEnd || '20:00',
                transactions: Array.isArray(data.transactions)
                  ? data.transactions
                  : []
              };

              await AsyncStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(restored)
              );

              setStudents(restored.students);
              setTrash(restored.trash);
              setSlots(restored.slots);
              setSchedulePublished(restored.schedulePublished);
              setWorkStart(restored.workStart);
              setWorkEnd(restored.workEnd);
              setTransactions(restored.transactions);

              Alert.alert(
                'Готово',
                'Данные успешно восстановлены.'
              );
            }
          }
        ]
      );
    } catch (error) {
      Alert.alert(
        'Ошибка восстановления',
        'Не удалось прочитать выбранный файл.'
      );
    }
  };

  // Добавление операции в кассу или расходы
  const addTransaction = type => {
    const amount = Number(
      String(transactionAmount).replace(',', '.')
    );

    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert(
        'Проверьте сумму',
        'Введите сумму больше нуля.'
      );
      return;
    }

    const item = {
      id: String(Date.now()),
      type,
      amount,
      note: transactionNote.trim(),
      date: keyOf(new Date()),
      createdAt: Date.now()
    };

    setTransactions(prev => [item, ...prev]);
    setTransactionAmount('');
    setTransactionNote('');
  };

  // Касса и расходы
  const renderFinance = type => {
    const rows = transactions.filter(t => t.type === type);
    const total = rows.reduce(
      (sum, t) => sum + Number(t.amount || 0),
      0
    );

    return (
      <View style={styles.content}>
        <Text style={styles.sectionTitle}>
          {type === 'income' ? 'Касса' : 'Расходы'}
        </Text>

        <View style={styles.formCard}>
          <Text style={styles.fieldLabel}>Сумма, ₽</Text>

          <TextInput
            style={styles.input}
            value={transactionAmount}
            onChangeText={setTransactionAmount}
            keyboardType="decimal-pad"
            placeholder="Например, 1500"
            placeholderTextColor={C.muted}
          />

          <Text style={styles.fieldLabel}>Комментарий</Text>

          <TextInput
            style={styles.input}
            value={transactionNote}
            onChangeText={setTransactionNote}
            placeholder="За что платёж или расход"
            placeholderTextColor={C.muted}
          />

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => addTransaction(type)}
          >
            <Text style={styles.primaryButtonText}>
              {type === 'income'
                ? '＋ Добавить поступление'
                : '－ Добавить расход'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.trashInfo}>
          <Text style={styles.trashInfoTitle}>
            Итого: {total.toLocaleString('ru-RU')} ₽
          </Text>
          <Text style={styles.trashInfoText}>
            Записей: {rows.length}
          </Text>
        </View>

        {rows.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>
              Записей пока нет
            </Text>
            <Text style={styles.emptyHint}>
              Добавьте первую операцию выше.
            </Text>
          </View>
        ) : (
          rows.map(item => (
            <View key={item.id} style={styles.trashCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.studentName}>
                  {item.note ||
                    (type === 'income'
                      ? 'Поступление'
                      : 'Расход')}
                </Text>
                <Text style={styles.studentDetail}>
                  {item.date}
                </Text>
              </View>

              <Text
                style={[
                  styles.studentName,
                  {
                    color: type === 'income'
                      ? C.green
                      : C.red
                  }
                ]}
              >
                {type === 'income' ? '+' : '−'}
                {Number(item.amount).toLocaleString('ru-RU')} ₽
              </Text>
            </View>
          ))
        )}
      </View>
    );
  };

  // Настройки и резервное копирование
  const renderSettings = () => (
    <View style={styles.content}>
      <Text style={styles.sectionTitle}>Настройки</Text>

      <View style={styles.formCard}>
        <Text style={styles.trashInfoTitle}>
          Резервное копирование
        </Text>

        <Text style={styles.mutedParagraph}>
          В копию входят ученики, корзина, календарь,
          рабочее время, касса и расходы.
        </Text>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={createBackup}
        >
          <Text style={styles.primaryButtonText}>
            Сохранить резервную копию
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={restoreBackup}
        >
          <Text style={styles.secondaryButtonText}>
            Восстановить из копии
          </Text>
        </TouchableOpacity>
      </View>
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
                  style={styles.studentPhotoPreview}
                  resizeMode="contain"
                />
              ) : (
                <Text style={styles.photoPickerText}>
                  ＋ Добавить фотографию
                </Text>
              )}
            </TouchableOpacity>

            <Text style={styles.fieldLabel}>ФИО</Text>
            <TextInput
              style={styles.input}
              value={studentName}
              onChangeText={setStudentName}
              placeholder="Фамилия Имя Отчество"
              placeholderTextColor={C.muted}
            />

            <Text style={styles.fieldLabel}>Телефон</Text>
            <TextInput
              style={styles.input}
              value={studentPhone}
              onChangeText={setStudentPhone}
              keyboardType="phone-pad"
              placeholder="+7..."
              placeholderTextColor={C.muted}
            />

            <Text style={styles.fieldLabel}>Группа</Text>
            <TextInput
              style={styles.input}
              value={studentGroup}
              onChangeText={setStudentGroup}
              placeholder="Номер или название группы"
              placeholderTextColor={C.muted}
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
              style={styles.secondaryButton}
              onPress={() => setStudentModal(false)}
            >
              <Text style={styles.secondaryButtonText}>
                Отмена
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );

  // Выбор ученика для записи на занятие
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
            Выбрать ученика
          </Text>

          <TextInput
            style={styles.input}
            value={studentSearch}
            onChangeText={setStudentSearch}
            placeholder="Поиск по ФИО"
            placeholderTextColor={C.muted}
          />

          <ScrollView style={{ maxHeight: 350 }}>
            {filteredStudents.map(student => (
              <TouchableOpacity
                key={student.id}
                style={styles.homeLink}
                onPress={() => assignStudent(student)}
              >
                <Text style={styles.homeLinkText}>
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

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => setStudentChoice(false)}
          >
            <Text style={styles.secondaryButtonText}>
              Закрыть
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  // Форма создания и редактирования слота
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
            {editingSlot ? 'Изменить занятие' : 'Новый слот'}
          </Text>

          <Text style={styles.fieldLabel}>Время начала · занятие 1,5 часа</Text>
          <View style={styles.timeGrid}>
            {availableTimes.map(time => (
              <TouchableOpacity
                key={time}
                style={[
                  styles.timeChip,
                  slotTime === time && styles.timeChipActive
                ]}
                onPress={() => setSlotTime(time)}
              >
                <Text style={[
                  styles.timeChipText,
                  slotTime === time && styles.timeChipTextActive
                ]}>
                  {time}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {availableTimes.length === 0 && (
            <Text style={styles.mutedParagraph}>
              Проверьте рабочее время календаря.
            </Text>
          )}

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
            style={styles.input}
            value={slotComment}
            onChangeText={setSlotComment}
            placeholder="Дополнительная информация"
            placeholderTextColor={C.muted}
          />

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={saveSlot}
          >
            <Text style={styles.primaryButtonText}>
              Сохранить слот
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => setSlotModal(false)}
          >
            <Text style={styles.secondaryButtonText}>
              Отмена
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  // Диалог копирования расписания на другую дату.
  const renderCopyModal = () => (
    <Modal
      visible={copyModal}
      transparent
      animationType="fade"
      onRequestClose={() => setCopyModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Копировать расписание</Text>
          <Text style={styles.mutedParagraph}>
            Слоты выбранного дня будут созданы на другую дату. Ученики не копируются.
          </Text>
          <Text style={styles.fieldLabel}>Дата назначения (ГГГГ-ММ-ДД)</Text>
          <TextInput
            style={styles.input}
            value={copyTargetDate}
            onChangeText={setCopyTargetDate}
            placeholder="2026-12-31"
            placeholderTextColor={C.muted}
            keyboardType="numbers-and-punctuation"
          />
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={copySchedule}
          >
            <Text style={styles.primaryButtonText}>Копировать слоты</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => setCopyModal(false)}
          >
            <Text style={styles.secondaryButtonText}>Отмена</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  // Рабочее время
  const renderWorkModal = () => (
    <Modal
      visible={workModal}
      transparent
      animationType="fade"
      onRequestClose={() => setWorkModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Рабочее время</Text>

          <Text style={styles.fieldLabel}>Начало</Text>
          <TextInput
            style={styles.input}
            value={workStart}
            onChangeText={setWorkStart}
            placeholder="08:00"
            placeholderTextColor={C.muted}
          />

          <Text style={styles.fieldLabel}>Окончание</Text>
          <TextInput
            style={styles.input}
            value={workEnd}
            onChangeText={setWorkEnd}
            placeholder="20:00"
            placeholderTextColor={C.muted}
          />

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={saveWorkTime}
          >
            <Text style={styles.primaryButtonText}>
              Сохранить
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => setWorkModal(false)}
          >
            <Text style={styles.secondaryButtonText}>
              Отмена
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  // Шапка
  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.headerSide}
        onPress={() => setMenuOpen(true)}
      >
        <Text style={styles.menuIcon}>☰</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => changeScreen('Главная')}>
        <Text style={styles.brand}>ФОРМУЛА</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.headerSide}
        onPress={() => {
          if (screen === 'Ученики') {
            openStudentForm();
          } else if (screen === 'Календарь занятий') {
            openNewSlot();
          }
        }}
      >
        <Text style={styles.plusIcon}>＋</Text>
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
          <Text style={styles.dashboardNumber}>
            {transactions.length}
          </Text>
          <Text style={styles.dashboardLabel}>Операции кассы</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.homeLink}
        onPress={() => changeScreen('Календарь занятий')}
      >
        <Text style={styles.homeLinkText}>
          Открыть календарь занятий
        </Text>
        <Text style={styles.homeLinkArrow}>›</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.homeLink}
        onPress={() => changeScreen('Ученики')}
      >
        <Text style={styles.homeLinkText}>
          Перейти к ученикам
        </Text>
        <Text style={styles.homeLinkArrow}>›</Text>
      </TouchableOpacity>
    </View>
  );

  // Список учеников
  const renderStudents = () => (
    <View style={styles.content}>
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Ученики</Text>
        <Text style={styles.countText}>{students.length}</Text>
      </View>

      <TextInput
        style={styles.input}
        value={studentSearch}
        onChangeText={setStudentSearch}
        placeholder="Поиск ученика"
        placeholderTextColor={C.muted}
      />

      <TouchableOpacity
        style={styles.primaryButton}
        onPress={openStudentForm}
      >
        <Text style={styles.primaryButtonText}>
          ＋ Добавить ученика
        </Text>
      </TouchableOpacity>

      {sortedStudents.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyIcon}>♙</Text>
          <Text style={styles.emptyTitle}>
            Учеников пока нет
          </Text>
          <Text style={styles.emptyHint}>
            Нажмите «Добавить ученика», чтобы создать первую карточку.
          </Text>
        </View>
      ) : (
        <View style={styles.studentGrid}>
          {filteredStudents.map(student => (
            <TouchableOpacity
              key={student.id}
              style={styles.studentCard}
              onPress={() => setStudentDetails(student)}
            >
              {student.photo ? (
                <Image
                  source={{ uri: student.photo }}
                  style={styles.studentCardPhoto}
                  resizeMode="contain"
                />
              ) : (
                <View style={styles.studentCardPhotoPlaceholder}>
                  <Text style={styles.studentCardPhotoText}>♙</Text>
                </View>
              )}

              <Text style={styles.studentName} numberOfLines={2}>
                {student.name}
              </Text>

              {!!student.phone && (
                <Text style={styles.studentDetail}>
                  {student.phone}
                </Text>
              )}

              {!!student.group && (
                <Text style={styles.studentDetail}>
                  Группа: {student.group}
                </Text>
              )}

              <TouchableOpacity
                style={styles.deleteStudentButton}
                onPress={() => moveStudentToTrash(student)}
              >
                <Text style={styles.deleteStudentText}>
                  В корзину
                </Text>
              </TouchableOpacity>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );

  // Корзина
  const renderTrash = () => (
    <View style={styles.content}>
      <Text style={styles.sectionTitle}>Корзина</Text>

      <View style={styles.trashInfo}>
        <Text style={styles.trashInfoTitle}>
          Хранение — 180 дней
        </Text>
        <Text style={styles.trashInfoText}>
          Удалённые ученики могут быть восстановлены.
        </Text>
      </View>

      {sortedTrash.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyIcon}>♲</Text>
          <Text style={styles.emptyTitle}>
            Корзина пуста
          </Text>
          <Text style={styles.emptyHint}>
            Здесь будут отображаться удалённые ученики.
          </Text>
        </View>
      ) : (
        sortedTrash.map(student => (
          <View key={student.id} style={styles.trashCard}>
            <View style={styles.trashStudentInfo}>
              <Text style={styles.studentName}>
                {student.name}
              </Text>
              <Text style={styles.studentDetail}>
                Удалён: {new Date(student.deletedAt).toLocaleDateString('ru-RU')}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.restoreButton}
              onPress={() => restoreStudent(student)}
            >
              <Text style={styles.restoreButtonText}>
                Вернуть
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.deleteStudentButton}
              onPress={() => deleteStudentForever(student)}
            >
              <Text style={styles.deleteStudentText}>
                Удалить
              </Text>
            </TouchableOpacity>
          </View>
        ))
      )}

      {sortedTrash.length > 0 && (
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

  // Карточка занятия
  const renderSlotCard = slot => {
    const status = STATUS[slot.status] || STATUS.free;
    const studentName = studentNameOf(slot.studentId);

    return (
      <View key={slot.id} style={styles.slotCard}>
        <View style={[
          styles.slotStatusBar,
          { backgroundColor: status.color }
        ]} />

        <TouchableOpacity
          style={styles.slotCardMain}
          onPress={() => openEditSlot(slot)}
        >
          <Text style={styles.slotTime}>
            {timeOf(slot.start)}
          </Text>

          <Text style={styles.slotDuration}>
            1,5 часа
          </Text>

          <Text style={styles.slotStatus}>
            {status.title}
          </Text>

          {!!slot.instructor && (
            <Text style={styles.slotInstructor}>
              {slot.instructor}
            </Text>
          )}

          {!!studentName && (
            <Text style={styles.slotStudent}>
              {studentName}
            </Text>
          )}

          {!!slot.comment && (
            <Text style={styles.slotComment}>
              {slot.comment}
            </Text>
          )}
        </TouchableOpacity>

        {slot.status === 'free' && (
          <>
            <TouchableOpacity
              style={styles.slotAction}
              onPress={() => openStudentChoice(slot)}
            >
              <Text style={styles.slotActionText}>Записать ученика</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.slotAction}
              onPress={() => changeSlotStatus(slot, 'reserved')}
            >
              <Text style={styles.slotActionText}>Зарезервировать</Text>
            </TouchableOpacity>
          </>
        )}

        {slot.status === 'reserved' && (
          <TouchableOpacity
            style={styles.slotAction}
            onPress={() => changeSlotStatus(slot, 'free')}
          >
            <Text style={styles.slotActionText}>Снять резерв</Text>
          </TouchableOpacity>
        )}

        {slot.status === 'booked' && (
          <>
            <TouchableOpacity
              style={styles.slotAction}
              onPress={() => changeSlotStatus(slot, 'done')}
            >
              <Text style={styles.slotActionText}>
                Отметить проведённым
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.slotAction}
              onPress={() => clearStudentFromSlot(slot)}
            >
              <Text style={styles.slotActionText}>
                Снять ученика
              </Text>
            </TouchableOpacity>
          </>
        )}

        {slot.status === 'done' && (
          <TouchableOpacity
            style={styles.slotAction}
            onPress={() => changeSlotStatus(slot, 'прогул')}
          >
            <Text style={styles.slotActionText}>
              Отметить прогул
            </Text>
          </TouchableOpacity>
        )}

        {slot.status === 'прогул' && (
          <TouchableOpacity
            style={styles.slotAction}
            onPress={() => changeSlotStatus(slot, 'done')}
          >
            <Text style={styles.slotActionText}>
              Вернуть проведённое
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.slotDelete}
          onPress={() => deleteSlot(slot)}
        >
          <Text style={styles.slotDeleteText}>Удалить слот</Text>
        </TouchableOpacity>
      </View>
    );
  };

  // Календарь занятий
  const renderCalendar = () => (
    <View style={styles.content}>
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Календарь</Text>

        <TouchableOpacity
          style={styles.monthButton}
          onPress={() => setMonthOpen(prev => !prev)}
        >
          <Text style={styles.monthButtonText}>
            {MONTHS[monthDate.getMonth()]} {monthDate.getFullYear()}
          </Text>
        </TouchableOpacity>
      </View>

      {monthOpen && (
        <View style={styles.monthPanel}>
          <View style={styles.monthNavigation}>
            <TouchableOpacity
              onPress={() => setMonthDate(new Date(
                monthDate.getFullYear(),
                monthDate.getMonth() - 1,
                1
              ))}
            >
              <Text style={styles.monthArrow}>‹</Text>
            </TouchableOpacity>

            <Text style={styles.monthTitle}>
              {MONTHS[monthDate.getMonth()]} {monthDate.getFullYear()}
            </Text>

            <TouchableOpacity
              onPress={() => setMonthDate(new Date(
                monthDate.getFullYear(),
                monthDate.getMonth() + 1,
                1
              ))}
            >
              <Text style={styles.monthArrow}>›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.calendarGrid}>
            {WEEK.map(day => (
              <Text key={day} style={styles.weekDay}>
                {day}
              </Text>
            ))}

            {monthCells.map((day, index) => {
              if (!day) {
                return <View key={`empty-${index}`} style={styles.calendarCell} />;
              }

              const date = keyOf(new Date(
                monthDate.getFullYear(),
                monthDate.getMonth(),
                day
              ));

              const hasSlots = slots.some(s => s.date === date);

              return (
                <TouchableOpacity
                  key={date}
                  style={[
                    styles.calendarCell,
                    selectedDate === date && styles.calendarCellSelected
                  ]}
                  onPress={() => {
                    setSelectedDate(date);
                    setMonthOpen(false);
                  }}
                >
                  <Text style={[
                    styles.calendarDay,
                    selectedDate === date && styles.calendarDaySelected
                  ]}>
                    {day}
                  </Text>

                  {hasSlots && <View style={styles.calendarDot} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      <Text style={styles.selectedDate}>
        {selectedDateLabel}
      </Text>

      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[
            styles.filterChip,
            instructorFilter === 'Все' && styles.filterChipActive
          ]}
          onPress={() => setInstructorFilter('Все')}
        >
          <Text style={styles.filterChipText}>Все</Text>
        </TouchableOpacity>

        {instructors.map(name => (
          <TouchableOpacity
            key={name}
            style={[
              styles.filterChip,
              instructorFilter === name && styles.filterChipActive
            ]}
            onPress={() => setInstructorFilter(name)}
          >
            <Text style={styles.filterChipText}>{name}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.publishRow}>
        <Text style={styles.publishLabel}>
          {schedulePublished ? 'Расписание опубликовано' : 'Режим редактирования'}
        </Text>

        <TouchableOpacity
          style={[
            styles.publishButton,
            schedulePublished && styles.publishButtonActive
          ]}
          onPress={togglePublish}
        >
          <Text style={styles.publishButtonText}>
            {schedulePublished ? 'Снять публикацию' : 'Опубликовать'}
          </Text>
        </TouchableOpacity>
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
        onPress={() => {
          setCopyTargetDate(selectedDate);
          setCopyModal(true);
        }}
      >
        <Text style={styles.secondaryButtonText}>
          ▣ Копировать расписание на дату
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

  // Детальная карточка ученика
  const renderStudentDetails = () => (
    <Modal
      visible={!!studentDetails}
      transparent
      animationType="slide"
      onRequestClose={() => setStudentDetails(null)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          {studentDetails && (
            <>
              {studentDetails.photo ? (
                <Image
                  source={{ uri: studentDetails.photo }}
                  style={styles.detailsPhoto}
                  resizeMode="contain"
                />
              ) : null}

              <Text style={styles.modalTitle}>
                {studentDetails.name}
              </Text>

              {!!studentDetails.phone && (
                <Text style={styles.studentDetail}>
                  Телефон: {studentDetails.phone}
                </Text>
              )}

              {!!studentDetails.group && (
                <Text style={styles.studentDetail}>
                  Группа: {studentDetails.group}
                </Text>
              )}

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => openEditStudent(studentDetails)}
              >
                <Text style={styles.primaryButtonText}>
                  Редактировать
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
        {screen === 'Касса' && renderFinance('income')}
        {screen === 'Расходы' && renderFinance('expense')}
        {screen === 'Настройки' && renderSettings()}

        {![
          'Главная',
          'Календарь занятий',
          'Ученики',
          'Корзина',
          'Инструкторы',
          'Касса',
          'Расходы',
          'Настройки'
        ].includes(screen) && renderOther()}
      </ScrollView>

      {renderDrawer()}
      {renderStudentModal()}
      {renderSlotModal()}
      {renderStudentChoice()}
      {renderWorkModal()}
      {renderCopyModal()}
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
    gap: 10,
    marginBottom: 16
  },

  dashboardCard: {
    width: '48%',
    minHeight: 105,
    backgroundColor: C.panel,
    borderRadius: 14,
    padding: 16,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.line
  },

  dashboardNumber: {
    color: C.yellow,
    fontSize: 28,
    fontWeight: '900'
  },

  dashboardLabel: {
    color: C.muted,
    fontSize: 13,
    marginTop: 5
  },

  homeLink: {
    minHeight: 52,
    backgroundColor: C.panel,
    borderRadius: 12,
    paddingHorizontal: 15,
    marginBottom: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: C.line
  },

  homeLinkText: {
    color: C.white,
    fontSize: 14,
    fontWeight: '700'
  },

  homeLinkArrow: {
    color: C.yellow,
    fontSize: 25
  },

  sectionTitle: {
    color: C.white,
    fontSize: 21,
    fontWeight: '900'
  },

  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14
  },

  countText: {
    color: C.yellow,
    fontWeight: '900',
    fontSize: 16
  },

  fieldLabel: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6
  },

  input: {
    minHeight: 47,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 10,
    backgroundColor: C.panel2,
    color: C.white,
    paddingHorizontal: 13,
    fontSize: 14,
    marginBottom: 8
  },

  primaryButton: {
    minHeight: 48,
    backgroundColor: C.yellow,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 15,
    marginTop: 12
  },

  primaryButtonText: {
    color: '#111820',
    fontSize: 14,
    fontWeight: '900'
  },

  secondaryButton: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 15,
    marginTop: 9
  },

  secondaryButtonText: {
    color: C.white,
    fontSize: 14,
    fontWeight: '800'
  },

  mutedParagraph: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 9,
    marginBottom: 12
  },

  formCard: {
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 14,
    padding: 14,
    marginTop: 12
  },

  trashInfo: {
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    padding: 13,
    marginTop: 12,
    marginBottom: 12
  },

  trashInfoTitle: {
    color: C.white,
    fontSize: 15,
    fontWeight: '900'
  },

  trashInfoText: {
    color: C.muted,
    fontSize: 12,
    marginTop: 5
  },

  emptyBox: {
    backgroundColor: C.panel,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    padding: 24,
    alignItems: 'center',
    marginTop: 14
  },

  emptyIcon: {
    color: C.yellow,
    fontSize: 34,
    marginBottom: 8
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
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 7
  },

  studentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 12
  },

  studentCard: {
    width: '48%',
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 13,
    padding: 10,
    marginBottom: 12
  },

  studentCardPhoto: {
    width: '100%',
    height: 115,
    borderRadius: 9,
    backgroundColor: C.panel2
  },

  studentCardPhotoPlaceholder: {
    width: '100%',
    height: 115,
    borderRadius: 9,
    backgroundColor: C.panel2,
    justifyContent: 'center',
    alignItems: 'center'
  },

  studentCardPhotoText: {
    color: C.muted,
    fontSize: 36
  },

  studentName: {
    color: C.white,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 8
  },

  studentDetail: {
    color: C.muted,
    fontSize: 12,
    marginTop: 4
  },

  deleteStudentButton: {
    backgroundColor: '#3A2025',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 9,
    alignItems: 'center',
    marginTop: 9
  },

  deleteStudentText: {
    color: '#FF7777',
    fontSize: 12,
    fontWeight: '800'
  },

  trashCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    padding: 12,
    marginBottom: 9,
    gap: 8
  },

  trashStudentInfo: {
    flex: 1
  },

  restoreButton: {
    backgroundColor: '#173A2A',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8
  },

  restoreButtonText: {
    color: C.green,
    fontSize: 12,
    fontWeight: '800'
  },

  clearTrashButton: {
    backgroundColor: '#3A2025',
    borderRadius: 10,
    padding: 13,
    alignItems: 'center',
    marginTop: 8
  },

  clearTrashText: {
    color: '#FF7777',
    fontSize: 13,
    fontWeight: '900'
  },

  monthButton: {
    backgroundColor: C.panel,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: C.line,
    paddingVertical: 8,
    paddingHorizontal: 10
  },

  monthButtonText: {
    color: C.yellow,
    fontSize: 12,
    fontWeight: '800'
  },

  monthPanel: {
    backgroundColor: C.panel,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: C.line,
    padding: 11,
    marginBottom: 13
  },

  monthNavigation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },

  monthArrow: {
    color: C.yellow,
    fontSize: 28,
    paddingHorizontal: 9
  },

  monthTitle: {
    color: C.white,
    fontSize: 14,
    fontWeight: '900'
  },

  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },

  weekDay: {
    width: '14.2857%',
    color: C.muted,
    textAlign: 'center',
    fontSize: 11,
    paddingVertical: 7
  },

  calendarCell: {
    width: '14.2857%',
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8
  },

  calendarCellSelected: {
    backgroundColor: C.yellow
  },

  calendarDay: {
    color: C.white,
    fontSize: 13,
    fontWeight: '700'
  },

  calendarDaySelected: {
    color: '#111820'
  },

  calendarDot: {
    width: 5,
    height: 5,
    borderRadius: 5,
    backgroundColor: C.green,
    marginTop: 2
  },

  selectedDate: {
    color: C.yellow,
    fontSize: 15,
    fontWeight: '900',
    marginBottom: 12
  },

  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 12
  },

  filterChip: {
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 20,
    paddingVertical: 7,
    paddingHorizontal: 11
  },

  filterChipActive: {
    backgroundColor: '#3A3218',
    borderColor: C.yellow
  },

  filterChipText: {
    color: C.white,
    fontSize: 11,
    fontWeight: '700'
  },

  publishRow: {
    backgroundColor: C.panel,
    borderRadius: 11,
    padding: 11,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.line,
    gap: 8
  },

  publishLabel: {
    color: C.white,
    fontSize: 12,
    fontWeight: '700'
  },

  publishButton: {
    backgroundColor: C.panel2,
    borderRadius: 8,
    padding: 9,
    alignItems: 'center'
  },

  publishButtonActive: {
    backgroundColor: '#173A2A'
  },

  publishButtonText: {
    color: C.yellow,
    fontSize: 12,
    fontWeight: '800'
  },

  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between'
  },

  slotCard: {
    width: '48%',
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 11,
    paddingBottom: 8
  },

  slotStatusBar: {
    height: 5,
    width: '100%'
  },

  slotCardMain: {
    padding: 10
  },

  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 8
  },

  timeChip: {
    minWidth: 66,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.panel2,
    alignItems: 'center'
  },

  timeChipActive: {
    backgroundColor: C.yellow,
    borderColor: C.yellow
  },

  timeChipText: {
    color: C.white,
    fontSize: 13,
    fontWeight: '800'
  },

  timeChipTextActive: {
    color: '#111820'
  },

  slotTime: {
    color: C.yellow,
    fontSize: 21,
    fontWeight: '900'
  },

  slotDuration: {
    color: C.muted,
    fontSize: 11,
    marginTop: 2
  },

  slotStatus: {
    color: C.white,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 7
  },

  slotInstructor: {
    color: C.muted,
    fontSize: 11,
    marginTop: 5
  },

  slotStudent: {
    color: C.white,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 6
  },

  slotComment: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5
  },

  slotAction: {
    backgroundColor: C.panel2,
    borderRadius: 7,
    marginHorizontal: 7,
    marginTop: 5,
    padding: 7,
    alignItems: 'center'
  },

  slotActionText: {
    color: C.yellow,
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'center'
  },

  slotDelete: {
    padding: 7,
    alignItems: 'center'
  },

  slotDeleteText: {
    color: '#FF7777',
    fontSize: 10,
    fontWeight: '700'
  },

  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.65)'
  },

  drawer: {
    width: '78%',
    maxWidth: 330,
    backgroundColor: C.panel,
    paddingTop: 22,
    paddingHorizontal: 14,
    paddingBottom: 16
  },

  drawerScrim: {
    flex: 1
  },

  drawerBrandBox: {
    paddingVertical: 18,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    marginBottom: 10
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
    marginTop: 4
  },

  menuItem: {
    minHeight: 45,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 9,
    marginBottom: 4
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
    color: C.yellow
  },

  trashMenuItem: {
    borderWidth: 1,
    borderColor: '#5A3035'
  },

  trashMenuText: {
    color: '#FF7777'
  },

  drawerFooter: {
    color: C.muted,
    fontSize: 11,
    textAlign: 'center',
    paddingTop: 12
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    padding: 14
  },

  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'center'
  },

  modalCard: {
    backgroundColor: C.panel,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.line,
    padding: 17,
    maxHeight: '92%'
  },

  modalTitle: {
    color: C.white,
    fontSize: 19,
    fontWeight: '900',
    marginBottom: 12
  },

  photoPicker: {
    minHeight: 110,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.line,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 9
  },

  photoPickerText: {
    color: C.yellow,
    fontSize: 13,
    fontWeight: '800'
  },

  studentPhotoPreview: {
    width: '100%',
    height: 160
  },

  detailsPhoto: {
    width: '100%',
    height: 190,
    marginBottom: 12
  },

  cancelButton: {
    minHeight: 43,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8
  },

  cancelText: {
    color: C.muted,
    fontSize: 13,
    fontWeight: '800'
  }
});
