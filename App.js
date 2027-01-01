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
import JSZip from 'jszip';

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
  'Главная', 'Ученики', 'Архив', 'Корзина', 'Календарь занятий', 'Касса',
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

const parseDateKey = value => {
  if (!value) return null;
  const raw = String(value).trim();
  let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(raw);
  if (match) return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]), 12);
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
};

const formatDate = value => {
  const d = parseDateKey(value);
  return d ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}` : 'Выбрать дату';
};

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
  const [archivedStudents, setArchivedStudents] = useState([]);
  const [storageLoaded, setStorageLoaded] = useState(false);

  // Календарь и расписание
  const [slots, setSlots] = useState([]);
  const [oneOffStudents, setOneOffStudents] = useState([]);
  const [calendarView, setCalendarView] = useState('day');
  const [selectedDate, setSelectedDate] = useState(keyOf(now));
  const [monthDate, setMonthDate] = useState(
    new Date(now.getFullYear(), now.getMonth(), 1)
  );
  const [monthOpen, setMonthOpen] = useState(false);
  const [activeInstructor, setActiveInstructor] = useState('');
  const [homeInstructorPickerOpen, setHomeInstructorPickerOpen] = useState(false);
  const [schedulePublishedByInstructor, setSchedulePublishedByInstructor] = useState({});
  const schedulePublished = !!schedulePublishedByInstructor[activeInstructor];

  // Карточка ученика
  const [studentModal, setStudentModal] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [studentName, setStudentName] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [studentGroup, setStudentGroup] = useState('');
  const [studentPhoto, setStudentPhoto] = useState(null);
  const [studentLessons, setStudentLessons] = useState('25');
  const [studentCompletedLessons, setStudentCompletedLessons] = useState('0');
  const [studentPrice, setStudentPrice] = useState('0');
  const [studentPaid, setStudentPaid] = useState('0');
  const [studentComment, setStudentComment] = useState('');
  const [studentStartDate, setStudentStartDate] = useState('');
  const [studentEndDate, setStudentEndDate] = useState('');
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [datePickerTarget, setDatePickerTarget] = useState('');
  const [datePickerDate, setDatePickerDate] = useState(new Date());
  const [datePickerMode, setDatePickerMode] = useState('calendar');
  const [studentMethodist, setStudentMethodist] = useState('');

  // Слоты календаря
  const [slotModal, setSlotModal] = useState(false);
  const [slotTime, setSlotTime] = useState('09:00');
  const [slotComment, setSlotComment] = useState('');
  const [slotKind, setSlotKind] = useState('обычное');
  const [extraModal, setExtraModal] = useState(false);
  const [extraSearch, setExtraSearch] = useState('');
  const [extraAmount, setExtraAmount] = useState('');
  const [extraSelectedStudent, setExtraSelectedStudent] = useState(null);
  const [extraSlot, setExtraSlot] = useState(null);
  const [extraOneOffName, setExtraOneOffName] = useState('');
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
  const [instructorRecords, setInstructorRecords] = useState([]);
  const [methodistRecords, setMethodistRecords] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [schoolRecords, setSchoolRecords] = useState([]);
  const [legacyData, setLegacyData] = useState({});
  const [transactionAmount, setTransactionAmount] = useState('');
  const [transactionNote, setTransactionNote] = useState('');
  const [paymentStudentId, setPaymentStudentId] = useState('');
  const [paymentStudentPicker, setPaymentStudentPicker] = useState(false);
  const [paymentStudentSearch, setPaymentStudentSearch] = useState('');
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [editingTransactionAmount, setEditingTransactionAmount] = useState('');

  const [studentDetails, setStudentDetails] = useState(null);
  const [reportStartDate, setReportStartDate] = useState(keyOf(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [reportEndDate, setReportEndDate] = useState(keyOf(now));
  const [reportMetricOpen, setReportMetricOpen] = useState('');
  const [directoryName, setDirectoryName] = useState('');
  const [directoryPhone, setDirectoryPhone] = useState('');
  const [directoryNote, setDirectoryNote] = useState('');

  // Загрузка всех сохранённых данных
  useEffect(() => {
    const loadData = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);

        if (raw) {
          const data = JSON.parse(raw);

          if (typeof data.activeInstructor === 'string') setActiveInstructor(data.activeInstructor);
          if (Array.isArray(data.students)) {
            const persistedArchive = Array.isArray(data.archivedStudents) ? data.archivedStudents : [];
            const completed = data.students.filter(student =>
              Number(student.packageLessons || 0) > 0 &&
              Number(student.completedLessons || 0) >= Number(student.packageLessons || 0)
            );
            const completedIds = new Set(completed.map(student => student.id));
            setStudents(data.students.filter(student => !completedIds.has(student.id)));
            setArchivedStudents([...persistedArchive.filter(student => !completedIds.has(student.id)), ...completed]);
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
          if (Array.isArray(data.oneOffStudents)) setOneOffStudents(data.oneOffStudents);

          if (data.schedulePublishedByInstructor && typeof data.schedulePublishedByInstructor === 'object') {
            setSchedulePublishedByInstructor(data.schedulePublishedByInstructor);
          } else if (typeof data.schedulePublished === 'boolean' && data.activeInstructor) {
            setSchedulePublishedByInstructor({ [data.activeInstructor]: data.schedulePublished });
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
          if (Array.isArray(data.instructors)) setInstructorRecords(data.instructors);
          if (Array.isArray(data.methodists)) setMethodistRecords(data.methodists);
          if (Array.isArray(data.vehicles)) setVehicles(data.vehicles);
          if (Array.isArray(data.records)) setSchoolRecords(data.records);
          if (data.legacyData && typeof data.legacyData === 'object') setLegacyData(data.legacyData);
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
        archivedStudents,
        slots,
        oneOffStudents,
        schedulePublishedByInstructor,
        workStart,
        workEnd,
        transactions,
        instructors: instructorRecords,
        methodists: methodistRecords,
        vehicles,
        records: schoolRecords,
        legacyData,
        activeInstructor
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
    archivedStudents,
    slots,
    oneOffStudents,
    schedulePublishedByInstructor,
    workStart,
    workEnd,
    transactions,
    instructorRecords,
    methodistRecords,
    vehicles,
    schoolRecords,
    legacyData,
    activeInstructor,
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

  const getInstructorName = student => {
    if (!student?.instructorId) return '';
    const record = instructorRecords.find(x => String(x.id) === String(student.instructorId)) ||
      instructorRecords.find(x => (x.name || x.fullName) === student.instructorId);
    return record?.name || record?.fullName || (String(student.instructorId).startsWith('instructor-') ? '' : String(student.instructorId));
  };

  const instructors = useMemo(() => {
    const names = [...new Set([
      ...slots.map(s => s.instructor).filter(Boolean),
      ...instructorRecords.map(x => x.name || x.fullName).filter(Boolean),
      ...students.map(st => getInstructorName(st)).filter(Boolean)
    ])];
    return names.sort((a, b) => a.localeCompare(b, 'ru'));
  }, [slots, instructorRecords, students]);
  const activeInstructorRecord = instructorRecords.find(x => (x.name || x.fullName) === activeInstructor);
  const activeInstructorId = activeInstructorRecord ? String(activeInstructorRecord.id) : '';
  const belongsToActiveInstructor = student => {
    if (!activeInstructor) return false;
    const record = instructorRecords.find(x => String(x.id) === String(student?.instructorId)) ||
      instructorRecords.find(x => (x.name || x.fullName) === student?.instructorId);
    const name = record?.name || record?.fullName || student?.instructorName || student?.instructorId || '';
    return String(name) === String(activeInstructor);
  };
  const activeStudents = students.filter(belongsToActiveInstructor);
  const activeArchivedStudents = archivedStudents.filter(belongsToActiveInstructor);
  const activeTrash = trash.filter(belongsToActiveInstructor);
  const activeSlots = slots.filter(slot => activeInstructor && slot.instructor === activeInstructor);
  const activeTransactions = transactions.filter(t => activeInstructor && (
    String(t.instructorId || '') === String(activeInstructorId) ||
    String(t.instructorName || '') === String(activeInstructor) ||
    (t.studentId && belongsToActiveInstructor(students.find(st => st.id === t.studentId)))
  ));

  const daySlots = useMemo(() => slots
    .filter(s => s.date === selectedDate && activeInstructor && s.instructor === activeInstructor)
    .sort((a, b) => a.start - b.start),
  [slots, selectedDate, activeInstructor]);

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
    archivedStudents.find(s => s.id === id)?.name ||
    oneOffStudents.find(s => s.id === id)?.name ||
    '';

  const selectedDateLabel = formatDate(selectedDate);

  const sortedStudents = useMemo(
    () => sortStudents(activeStudents),
    [students, activeInstructor, instructorRecords]
  );

  const filteredStudents = sortedStudents.filter(s =>
    s.name.toLowerCase().includes(studentSearch.toLowerCase())
  );

  const sortedArchivedStudents = useMemo(() => sortStudents(activeArchivedStudents), [archivedStudents, activeInstructor, instructorRecords]);

  const sortedTrash = useMemo(
    () => [...activeTrash].sort((a, b) => b.deletedAt - a.deletedAt),
    [trash, activeInstructor, instructorRecords]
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
    setStudentLessons('25'); setStudentCompletedLessons('0'); setStudentPrice('0'); setStudentPaid('0');
    setStudentComment(''); setStudentStartDate(''); setStudentEndDate(''); setStudentMethodist('');
    setStudentModal(true);
  };

  // Редактирование карточки ученика
  const openEditStudent = student => {
    setEditingStudentId(student.id);
    setStudentName(student.name || '');
    setStudentPhone(student.phone || '');
    setStudentGroup(student.group || '');
    setStudentPhoto(student.photo || null);
    setStudentLessons(String(student.packageLessons ?? 25)); setStudentCompletedLessons(String(student.completedLessons ?? 0));
    setStudentPrice(String(student.price ?? 0)); setStudentPaid(String(student.paid ?? 0));
    setStudentComment(student.comment || ''); setStudentStartDate(student.startDate || ''); setStudentEndDate(student.endDate || '');
    setStudentMethodist(student.methodistId || '');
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
    if (!activeInstructor) {
      Alert.alert('Выберите инструктора', 'Сначала выберите инструктора на главной странице.');
      return;
    }
    if (!studentName.trim()) {
      Alert.alert('Заполните ФИО', 'Введите имя ученика.');
      return;
    }

    const previous = students.find(s => s.id === editingStudentId) ||
      archivedStudents.find(s => s.id === editingStudentId) || {};
    const updatedStudent = {
      ...previous,
      id: editingStudentId || String(Date.now()),
      name: studentName.trim(),
      phone: studentPhone.trim(),
      group: studentGroup.trim(),
      photo: studentPhoto,
      packageLessons: Math.max(0, Number(studentLessons) || 0),
      completedLessons: Math.max(0, Number(studentCompletedLessons) || 0),
      price: Math.max(0, Number(String(studentPrice).replace(',', '.')) || 0),
      paid: Math.max(0, Number(String(studentPaid).replace(',', '.')) || 0),
      comment: studentComment.trim(), startDate: studentStartDate.trim(), endDate: studentEndDate.trim(),
      instructorId: previous.instructorId || activeInstructorId || activeInstructor, methodistId: studentMethodist.trim()
    };

    const isComplete = updatedStudent.packageLessons > 0 &&
      updatedStudent.completedLessons >= updatedStudent.packageLessons;
    setStudents(prev => {
      const without = prev.filter(s => s.id !== updatedStudent.id);
      return isComplete ? without : sortStudents([...without, updatedStudent]);
    });
    setArchivedStudents(prev => {
      const without = prev.filter(s => s.id !== updatedStudent.id);
      return isComplete ? sortStudents([...without, updatedStudent]) : without;
    });

    setStudentDetails(updatedStudent);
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
            setArchivedStudents(prev => prev.filter(s => s.id !== student.id));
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
    const complete = Number(restored.packageLessons || 0) > 0 &&
      Number(restored.completedLessons || 0) >= Number(restored.packageLessons || 0);
    if (complete) {
      setArchivedStudents(prev => sortStudents([...prev.filter(s => s.id !== restored.id), restored]));
      setStudents(prev => prev.filter(s => s.id !== restored.id));
    } else {
      setArchivedStudents(prev => prev.filter(s => s.id !== restored.id));
      setStudents(prev => sortStudents([...prev.filter(s => s.id !== restored.id), restored]));
    }
  };



  // Создание нового слота
  const openNewSlot = () => {
    setEditingSlot(null);
    setSlotTime('09:00');
    setSlotComment('');
    setSlotKind('обычное');
    setSlotModal(true);
  };

  // Редактирование слота
  const openEditSlot = slot => {
    setEditingSlot(slot);
    setSlotTime(timeOf(slot.start));
    setSlotComment(slot.comment || '');
    setSlotKind(slot.kind === 'extra' ? 'доп' : 'обычное');
    setSlotModal(true);
  };

  const saveSlot = () => {
    const start = parseTime(slotTime);

    if (!activeInstructor) { Alert.alert('Выберите инструктора', 'Сначала выберите инструктора на главной странице.'); return; }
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
      ...(editingSlot || {}),
      id: editingSlot?.id || String(Date.now()),
      date: selectedDate,
      start,
      end: start + DURATION,
      instructor: activeInstructor,
      comment: slotComment.trim(),
      studentId: editingSlot?.studentId || null,
      status: editingSlot?.status || 'free',
      kind: slotKind === 'доп' ? 'extra' : 'regular'
    };

    if (slot.instructor && !instructorRecords.some(x => (x.name || x.fullName) === slot.instructor)) {
      setInstructorRecords(prev => [...prev, { id: `instructor-${Date.now()}`, name: slot.instructor, phone: '', car: '', plate: '' }]);
    }

    const withoutCurrent = slots.filter(s => s.id !== slot.id);
    const conflict = withoutCurrent.some(s =>
      s.date === slot.date && s.instructor === slot.instructor &&
      start < s.end && start + DURATION > s.start
    );
    if (conflict) {
      Alert.alert('Время занято', 'У этого инструктора уже есть занятие в выбранное время.');
      return;
    }
    setSlots([...withoutCurrent, slot].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start));

    setSlotModal(false);
    if (slot.kind === 'extra' && !slot.extraStudentName) {
      setExtraSlot(slot); setExtraSelectedStudent(null); setExtraSearch('');
      setExtraAmount(''); setExtraOneOffName(''); setExtraModal(true);
    }
  };

  const allSchoolStudents = [...students, ...archivedStudents];
  const extraMatches = allSchoolStudents
    .filter(student => student.name?.toLowerCase().includes(extraSearch.trim().toLowerCase()))
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ru'));

  const saveExtraLesson = () => {
    const amount = Number(String(extraAmount).replace(',', '.'));
    if (!extraSlot) return;
    if (!Number.isFinite(amount) || amount <= 0) { Alert.alert('Укажите сумму', 'Введите сумму дополнительного занятия больше нуля.'); return; }
    const existing = extraSelectedStudent;
    const name = existing?.name || extraOneOffName.trim() || extraSearch.trim();
    if (!name) { Alert.alert('Введите фамилию', 'Укажите фамилию или ФИО ученика.'); return; }
    const oneOff = !existing;
    const oneOffId = oneOff ? `extra-student-${Date.now()}` : null;
    const instructorRecord = instructorRecords.find(x => (x.name || x.fullName) === extraSlot.instructor);
    const lesson = { id: `extra-${Date.now()}`, date: extraSlot.date, slotId: extraSlot.id,
      studentId: existing?.id || oneOffId, studentName: name,
      instructorId: instructorRecord?.id || extraSlot.instructor,
      instructorName: extraSlot.instructor, amount };
    if (oneOff) {
      setOneOffStudents(prev => [...prev, { id: oneOffId, name, phone: '', createdAt: Date.now(),
        instructorId: instructorRecord?.id || extraSlot.instructor, instructorName: extraSlot.instructor, lessons: [lesson] }]);
    } else {
      const update = student => student.id === existing.id ? { ...student, extraLessons: [...(student.extraLessons || []), lesson] } : student;
      setStudents(prev => prev.map(update)); setArchivedStudents(prev => prev.map(update));
      setStudentDetails(prev => prev?.id === existing.id ? { ...prev, extraLessons: [...(prev.extraLessons || []), lesson] } : prev);
    }
    setSlots(prev => prev.map(slot => slot.id === extraSlot.id ? { ...slot, kind: 'extra', studentId: existing?.id || oneOffId,
      extraStudentName: name, extraAmount: amount, extraInstructor: extraSlot.instructor, status: 'done' } : slot));
    setTransactions(prev => [{ id: `extra-payment-${Date.now()}`, type: 'income', amount,
      note: `Дополнительное занятие: ${name}`, date: extraSlot.date, createdAt: Date.now(),
      studentId: existing?.id || oneOffId, instructorId: instructorRecord?.id || extraSlot.instructor,
      instructorName: extraSlot.instructor, studentName: name, extraLessonId: lesson.id }, ...prev]);
    setExtraModal(false); setExtraSlot(null); setExtraSelectedStudent(null);
    setExtraSearch(''); setExtraAmount(''); setExtraOneOffName('');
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
          onPress: () => { setSlots(prev => prev.filter(s => s.id !== slot.id)); setSlotModal(false); setEditingSlot(null); }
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
    const previousStatus = slot.status;
    if (previousStatus === status) return;
    if (slot.kind !== 'extra' && slot.studentId && (previousStatus === 'done' || status === 'done')) {
      const delta = status === 'done' ? 1 : -1;
      const sourceStudent = students.find(student => student.id === slot.studentId) ||
        archivedStudents.find(student => student.id === slot.studentId);
      if (sourceStudent) {
        const updated = {
          ...sourceStudent,
          completedLessons: Math.max(0, Number(sourceStudent.completedLessons || 0) + delta)
        };
        const complete = updated.packageLessons > 0 &&
          updated.completedLessons >= updated.packageLessons;
        setStudents(prev => {
          const without = prev.filter(student => student.id !== updated.id);
          return complete ? without : sortStudents([...without, updated]);
        });
        setArchivedStudents(prev => {
          const without = prev.filter(student => student.id !== updated.id);
          return complete ? sortStudents([...without, updated]) : without;
        });
      }
    }
    setSlots(prev => prev.map(s => s.id === slot.id ? { ...s, status } : s));
  };

  const togglePublish = () => {
    if (!activeInstructor) { Alert.alert('Выберите инструктора', 'Сначала выберите инструктора на главной странице.'); return; }
    setSchedulePublishedByInstructor(prev => ({ ...prev, [activeInstructor]: !prev[activeInstructor] }));
  };

  // Копируем только структуру слотов. Учеников и статусы занятий не переносим.
  const copySchedule = () => {
    const target = copyTargetDate.trim();
    const parsed = new Date(target + 'T12:00:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(target) ||
        Number.isNaN(parsed.getTime()) || keyOf(parsed) !== target) {
      Alert.alert('Неверная дата', 'Выберите дату в формате ДД.ММ.ГГГГ.');
      return;
    }
    if (target === selectedDate) {
      Alert.alert('Та же дата', 'Выберите другую дату для копирования.');
      return;
    }

    const source = slots.filter(s => s.date === selectedDate && s.instructor === activeInstructor);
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

  // Резервная копия ZIP: данные и локальные фотографии в одном архиве.
  const createBackup = async () => {
    try {
      const zip = new JSZip();
      const backup = {
        app: 'formula-driving-school', version: 3,
        createdAt: new Date().toISOString(),
        students, trash, archivedStudents, slots, oneOffStudents, schedulePublishedByInstructor, workStart, workEnd,
        transactions, instructors: instructorRecords, methodists: methodistRecords,
        vehicles, records: schoolRecords, legacyData, activeInstructor
      };
      const photoMap = {};
      const collections = [
        ['students', students, 'photo'],
        ['trash', trash, 'photo'],
        ['archivedStudents', archivedStudents, 'photo'],
        ['instructors', instructorRecords, 'photoUri'],
        ['methodists', methodistRecords, 'photoUri'],
        ['vehicles', vehicles, 'photoUri']
      ];
      for (const [collection, items, field] of collections) {
        for (let i = 0; i < items.length; i++) {
          const uri = items[i]?.[field];
          if (typeof uri !== 'string' || !uri.startsWith('file://')) continue;
          try {
            const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
            const path = `photos/${collection}_${i}.bin`;
            zip.file(path, base64, { base64: true });
            photoMap[`${collection}:${i}:${field}`] = path;
          } catch (e) { console.warn('Фото не включено в резервную копию:', e); }
        }
      }
      zip.file('data.json', JSON.stringify(backup, null, 2));
      zip.file('photos.json', JSON.stringify(photoMap, null, 2));
      zip.file('README.txt', 'Резервная копия приложения «Формула». Данные и доступные локальные фотографии.');
      const base64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
      const uri = `${FileSystem.cacheDirectory}formula-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.zip`;
      await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/zip', dialogTitle: 'Сохранить резервную копию Формулы' });
      } else Alert.alert('Копия создана', `Файл сохранён: ${uri}`);
    } catch (error) {
      console.warn(error);
      Alert.alert('Ошибка', 'Не удалось создать ZIP-резервную копию.');
    }
  };

  const applyRestoredData = async restored => {
    const incomingStudents = Array.isArray(restored.students) ? restored.students : [];
    const incomingArchive = Array.isArray(restored.archivedStudents) ? restored.archivedStudents : [];
    const completedStudents = incomingStudents.filter(student =>
      Number(student.packageLessons || 0) > 0 &&
      Number(student.completedLessons || 0) >= Number(student.packageLessons || 0)
    );
    const completedIds = new Set(completedStudents.map(student => student.id));
    const normalized = {
      students: incomingStudents.filter(student => !completedIds.has(student.id)),
      trash: Array.isArray(restored.trash) ? restored.trash : [],
      archivedStudents: [
        ...incomingArchive.filter(student => !completedIds.has(student.id)),
        ...completedStudents
      ],
      slots: Array.isArray(restored.slots) ? restored.slots : [],
      oneOffStudents: Array.isArray(restored.oneOffStudents) ? restored.oneOffStudents : [],
      schedulePublishedByInstructor: restored.schedulePublishedByInstructor && typeof restored.schedulePublishedByInstructor === 'object' ? restored.schedulePublishedByInstructor : (restored.activeInstructor && restored.schedulePublished ? { [restored.activeInstructor]: true } : {}),
      workStart: restored.workStart || '08:00', workEnd: restored.workEnd || '20:00',
      transactions: Array.isArray(restored.transactions) ? restored.transactions : [],
      instructors: Array.isArray(restored.instructors) ? restored.instructors : [],
      methodists: Array.isArray(restored.methodists) ? restored.methodists : [],
      vehicles: Array.isArray(restored.vehicles) ? restored.vehicles : [],
      records: Array.isArray(restored.records) ? restored.records : [],
      legacyData: restored.legacyData && typeof restored.legacyData === 'object' ? restored.legacyData : {},
      activeInstructor: typeof restored.activeInstructor === 'string' ? restored.activeInstructor : ''
    };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    setStudents(normalized.students); setTrash(normalized.trash); setArchivedStudents(normalized.archivedStudents); setSlots(normalized.slots); setOneOffStudents(normalized.oneOffStudents);
    setSchedulePublishedByInstructor(normalized.schedulePublishedByInstructor); setWorkStart(normalized.workStart);
    setWorkEnd(normalized.workEnd); setTransactions(normalized.transactions);
    setInstructorRecords(normalized.instructors); setMethodistRecords(normalized.methodists);
    setVehicles(normalized.vehicles); setSchoolRecords(normalized.records); setLegacyData(normalized.legacyData); setActiveInstructor(normalized.activeInstructor);
  };

  const restoreBackup = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/json', 'application/zip', 'application/x-zip-compressed', '*/*'],
        copyToCacheDirectory: true, multiple: false
      });
      if (picked.canceled || !picked.assets?.[0]?.uri) return;
      const asset = picked.assets[0];
      const rawBase64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
      let data;
      let photoMap = {};
      const isZip = /\.zip$/i.test(asset.name || '') || /zip/i.test(asset.mimeType || '') || rawBase64.startsWith('UEsDB') || rawBase64.startsWith('UEsFB');
      if (isZip) {
        const zip = await JSZip.loadAsync(rawBase64, { base64: true });
        // Поддерживаем и архивы с файлами в корне, и архивы, упакованные
        // вместе с общей папкой (Android/Files иногда сохраняет именно так).
        const dataFile = zip.file('data.json') || Object.values(zip.files).find(file =>
          !file.dir && /(^|\/)data\.json$/i.test(file.name)
        );
        if (!dataFile) throw new Error('В ZIP-архиве не найден data.json. Выберите резервную копию именно из «Моей автошколы».');
        data = JSON.parse(await dataFile.async('string'));
        const mapFile = zip.file('photos.json') || Object.values(zip.files).find(file =>
          !file.dir && /(^|\/)photos\.json$/i.test(file.name)
        );
        if (mapFile) photoMap = JSON.parse(await mapFile.async('string'));
        for (const [key, path] of Object.entries(photoMap || {})) {
          const file = zip.file(path) || Object.values(zip.files).find(entry => !entry.dir && entry.name.endsWith(String(path).replace(/^\//, '')));
          if (!file) continue;
          const base64 = await file.async('base64');
          const out = `${FileSystem.cacheDirectory}formula-restored-${Date.now()}-${key.replace(/[^a-z0-9]/gi, '-')}.jpg`;
          await FileSystem.writeAsStringAsync(out, base64, { encoding: FileSystem.EncodingType.Base64 });
          if (key === 'school:logoUri') {
            data.school = { ...(data.school || {}), logoUri: out };
          } else {
            const [collection, indexText, field] = key.split(':');
            const target = data?.[collection]?.[Number(indexText)];
            if (target) target[field] = out;
          }
        }
      } else {
        data = JSON.parse(await FileSystem.readAsStringAsync(asset.uri));
      }

      // Некоторые версии экспортёра оборачивали AppData в data/payload.
      if (data && !Array.isArray(data.students)) {
        const wrapped = data.data || data.payload || data.appData || data.backup;
        if (wrapped && Array.isArray(wrapped.students)) data = wrapped;
      }

      // Формат «Формула» (JSON v2/v3 или ZIP).
      if (data.app === 'formula-driving-school' && Array.isArray(data.students) && Array.isArray(data.slots)) {
        Alert.alert('Восстановить данные?', 'Текущие данные будут заменены данными из выбранной копии.', [
          { text: 'Отмена', style: 'cancel' },
          { text: 'Восстановить', style: 'destructive', onPress: async () => {
            await applyRestoredData(data);
            Alert.alert('Готово', 'Данные «Формулы» восстановлены.');
          }}
        ]);
        return;
      }

      // Совместимость с ZIP-резервными копиями «Моей автошколы».
      if (!Array.isArray(data.students)) {
        const keys = data && typeof data === 'object' ? Object.keys(data).slice(0, 12).join(', ') : typeof data;
        throw new Error(`Не удалось распознать резервную копию «Моей автошколы». В data.json нет списка students (поля: ${keys || 'пусто'}).`);
      }
      // В ранних выпусках некоторые коллекции могли отсутствовать.
      const oldPayments = Array.isArray(data.payments) ? data.payments : [];
      const oldExpenses = Array.isArray(data.expenses) ? data.expenses : [];
      const oldAppointments = Array.isArray(data.appointments) ? data.appointments : [];
      const oldWorkSlots = Array.isArray(data.workSlots) ? data.workSlots : [];
      const oldInstructors = Array.isArray(data.instructors) ? data.instructors : [];
      const instructorName = id => {
        const item = oldInstructors.find(x => String(x.id) === String(id));
        return item?.fullName || item?.name || '';
      };
      const oldStudents = data.students.map((s, i) => ({
        id: String(s.id || `import-student-${i}`),
        name: s.fullName || s.name || 'Ученик без имени',
        phone: s.phone || '', group: s.group || '',
        photo: s.photoUri || s.photo || null,
        packageLessons: Number(s.packageLessons || 25),
        completedLessons: Number(s.completedLessons || 0),
        paid: Number(s.paid || 0), price: Number(s.price || 0),
        comment: s.comment || '', instructorId: s.instructorId || '',
        methodistId: s.methodistId || '', legacyData: s
      }));
      const oldTrash = oldStudents.filter(s => data.students.find(x => String(x.id) === s.id)?.deletedAt)
        .map(s => ({ ...s, deletedAt: Date.now() }));
      const notDeletedStudents = oldStudents.filter(s => !data.students.find(x => String(x.id) === s.id)?.deletedAt);
      const archivedStudents = notDeletedStudents.filter(s =>
        Number(s.packageLessons || 0) > 0 &&
        Number(s.completedLessons || 0) >= Number(s.packageLessons || 0)
      );
      const archivedIds = new Set(archivedStudents.map(s => s.id));
      const activeStudents = notDeletedStudents.filter(s => !archivedIds.has(s.id));
      const studentIds = new Set(oldStudents.map(s => s.id));
      const migratedSlots = [];
      for (const [i, a] of oldAppointments.entries()) {
        if (!a.date || !a.time || !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) continue;
        const start = parseTime(a.time);
        if (start === null) continue;
        const statusText = String(a.status || '').toLowerCase();
        const status = statusText.includes('прогул') ? 'прогул' : statusText.includes('провед') ? 'done' : statusText.includes('отмен') ? 'free' : (a.studentId ? 'booked' : 'free');
        const instructor = instructorName(a.instructorId) || a.instructorName || '';
        migratedSlots.push({
          id: String(a.id || `import-appointment-${i}`), date: a.date,
          start, end: start + DURATION, instructor,
          comment: a.note || '', studentId: studentIds.has(String(a.studentId)) ? String(a.studentId) : null,
          status
        });
      }
      // Work slots without an appointment become free calendar slots.
      for (const [i, w] of oldWorkSlots.entries()) {
        if (!w.date || !w.time || migratedSlots.some(x => x.date === w.date && x.start === parseTime(w.time) && x.instructor === instructorName(w.instructorId))) continue;
        const start = parseTime(w.time); if (start === null) continue;
        migratedSlots.push({ id: String(w.id || `import-work-${i}`), date: w.date, start, end: start + DURATION, instructor: instructorName(w.instructorId), comment: '', studentId: null, status: 'free' });
      }
      const migratedTransactions = [
        ...oldPayments.map((p, i) => ({ id: String(p.id || `import-payment-${i}`), type: 'income', amount: Number(p.amount || 0), note: [p.studentName, p.note, p.method].filter(Boolean).join(' · '), date: p.date || keyOf(new Date()), createdAt: Date.now(), studentId: p.studentId || null, instructorId: p.instructorId || '', instructorName: p.instructorName || instructorName(p.instructorId), legacyData: p })),
        ...oldExpenses.map((e, i) => ({ id: String(e.id || `import-expense-${i}`), type: 'expense', amount: Number(e.amount || 0), note: [e.category, e.note].filter(Boolean).join(' · '), date: e.date || keyOf(new Date()), createdAt: Date.now(), legacyData: e }))
      ];
      const migrated = {
        students: activeStudents, archivedStudents, trash: oldTrash, slots: migratedSlots,
        schedulePublishedByInstructor: {}, workStart: '08:00', workEnd: '20:00',
        transactions: migratedTransactions,
        legacyData: { school: data.school || {}, dailyCash: data.dailyCash || [], activityLog: data.activityLog || [], messages: data.messages || [], legacyImport150Done: !!data.legacyImport150Done },
        instructors: oldInstructors.map((x, i) => ({ id: String(x.id || `import-instructor-${i}`), name: x.fullName || x.name || 'Инструктор', phone: x.phone || '', photoUri: x.photoUri || null, car: x.car || '', plate: x.plate || '' })),
        methodists: (Array.isArray(data.methodists) ? data.methodists : []).map((x, i) => ({ id: String(x.id || `import-methodist-${i}`), name: x.fullName || x.name || 'Методист', phone: x.phone || '', photoUri: x.photoUri || null })),
        vehicles: Array.isArray(data.vehicles) ? data.vehicles : [], records: Array.isArray(data.records) ? data.records : []
      };
      Alert.alert('Импорт из «Моей автошколы»',
        `Найдено учеников: ${activeStudents.length}\nВ архиве: ${archivedStudents.length}\nЗаписей в корзине: ${oldTrash.length}\nЗанятий календаря: ${migratedSlots.length}\nФинансовых операций: ${migratedTransactions.length}\n\nТекущие данные «Формулы» будут заменены.`, [
        { text: 'Отмена', style: 'cancel' },
        { text: 'Импортировать', style: 'destructive', onPress: async () => {
          await applyRestoredData(migrated);
          Alert.alert('Импорт завершён', 'Ученики, занятия, платежи, расходы, инструкторы и доступные фотографии перенесены.');
        }}
      ]);
    } catch (error) {
      console.warn('Restore/import error:', error);
      Alert.alert('Ошибка восстановления', error?.message || 'Не удалось прочитать выбранный файл.');
    }
  };

  const getStudentInstructor = student => {
    if (!student?.instructorId) return null;
    return instructorRecords.find(x => String(x.id) === String(student.instructorId)) ||
      instructorRecords.find(x => (x.name || x.fullName) === student.instructorId) ||
      (String(student.instructorId) === activeInstructor ? { id: activeInstructorId || activeInstructor, name: activeInstructor } : null);
  };

  const selectedPaymentStudent = activeStudents.find(x => x.id === paymentStudentId);

  // Добавление операции в кассу или расходы. Поступление обязательно связано с учеником и его инструктором.
  const addTransaction = type => {
    if (!activeInstructor) { Alert.alert('Выберите инструктора', 'Сначала выберите инструктора на главной странице.'); return; }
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

    let paymentStudent = null;
    let assignedInstructor = null;
    if (type === 'income') {
      paymentStudent = activeStudents.find(x => x.id === paymentStudentId);
      if (!paymentStudent) {
        Alert.alert('Выберите ученика', 'Поступление необходимо привязать к карточке ученика.');
        return;
      }
      assignedInstructor = getStudentInstructor(paymentStudent);
      if (!assignedInstructor) {
        Alert.alert('Не назначен инструктор', `У ученика «${paymentStudent.name}» не назначен инструктор. Сначала назначьте инструктора в карточке ученика.`);
        return;
      }
    }

    const item = {
      id: String(Date.now()), type, amount,
      note: transactionNote.trim() || (paymentStudent ? `Оплата от ${paymentStudent.name}` : ''),
      date: keyOf(new Date()), createdAt: Date.now(),
      ...(paymentStudent
        ? { studentId: paymentStudent.id, instructorId: assignedInstructor.id, instructorName: assignedInstructor.name || assignedInstructor.fullName }
        : { instructorId: activeInstructorId || activeInstructor, instructorName: activeInstructor })
    };

    setTransactions(prev => [item, ...prev]);
    if (paymentStudent) {
      setStudents(prev => prev.map(x => x.id === paymentStudent.id ? { ...x, paid: Number(x.paid || 0) + amount } : x));
      setStudentDetails(prev => prev?.id === paymentStudent.id ? { ...prev, paid: Number(prev.paid || 0) + amount } : prev);
    }
    setPaymentStudentId('');
    setTransactionAmount('');
    setTransactionNote('');
  };

  const saveTransactionEdit = () => {
    if (!editingTransaction) return;
    const nextAmount = Number(String(editingTransactionAmount).replace(',', '.'));
    if (!Number.isFinite(nextAmount) || nextAmount <= 0) { Alert.alert('Проверьте сумму', 'Введите сумму больше нуля.'); return; }
    const oldAmount = Number(editingTransaction.amount || 0);
    setTransactions(prev => prev.map(x => x.id === editingTransaction.id ? { ...x, amount: nextAmount } : x));
    if (editingTransaction.type === 'income' && editingTransaction.studentId) {
      setStudents(prev => prev.map(st => st.id === editingTransaction.studentId ? { ...st, paid: Math.max(0, Number(st.paid || 0) + nextAmount - oldAmount) } : st));
      setStudentDetails(prev => prev?.id === editingTransaction.studentId ? { ...prev, paid: Math.max(0, Number(prev.paid || 0) + nextAmount - oldAmount) } : prev);
    }
    setEditingTransaction(null); setEditingTransactionAmount('');
  };

  // Касса каждого инструктора ведётся отдельно; общий экран показывает сводный список, а не общую кассу.
  const renderFinance = type => {
    const rows = activeTransactions.filter(t => t.type === type);
    const total = rows.reduce((sum, t) => sum + Number(t.amount || 0), 0);

    const removeTransaction = item => Alert.alert('Удалить платёж?', 'Сумма будет вычтена из оплаты ученика и из кассы инструктора.', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Удалить', style: 'destructive', onPress: () => {
        setTransactions(prev => prev.filter(x => x.id !== item.id));
        if (item.type === 'income' && item.studentId) {
          setStudents(prev => prev.map(st => st.id === item.studentId ? { ...st, paid: Math.max(0, Number(st.paid || 0) - Number(item.amount || 0)) } : st));
          setStudentDetails(prev => prev?.id === item.studentId ? { ...prev, paid: Math.max(0, Number(prev.paid || 0) - Number(item.amount || 0)) } : prev);
        }
      }}
    ]);

    return (
      <View style={styles.content}>
        <Text style={styles.sectionTitle}>{type === 'income' ? 'Касса' : 'Расходы'} · {activeInstructor || 'Инструктор не выбран'}</Text>
        <Text style={styles.mutedParagraph}>Личная касса инструктора: {activeInstructor || 'не выбран'}.</Text>
        <View style={styles.formCard}>
          {type === 'income' && <>
            <Text style={styles.fieldLabel}>Ученик</Text>
            <TouchableOpacity style={styles.input} onPress={() => setPaymentStudentPicker(true)}>
              <Text style={{color: selectedPaymentStudent ? C.white : C.muted}}>{selectedPaymentStudent?.name || 'Выбрать ученика'}</Text>
            </TouchableOpacity>
            {!!selectedPaymentStudent && <Text style={styles.studentDetail}>Инструктор: {getStudentInstructor(selectedPaymentStudent)?.name || 'Не назначен'}</Text>}
          </>}
          <Text style={styles.fieldLabel}>Сумма, ₽</Text>
          <TextInput style={styles.input} value={transactionAmount} onChangeText={setTransactionAmount} keyboardType="decimal-pad" placeholder="Например, 1500" placeholderTextColor={C.muted}/>
          <Text style={styles.fieldLabel}>Комментарий</Text>
          <TextInput style={styles.input} value={transactionNote} onChangeText={setTransactionNote} placeholder="За что платёж или расход" placeholderTextColor={C.muted}/>
          <TouchableOpacity style={styles.primaryButton} onPress={() => addTransaction(type)}>
            <Text style={styles.primaryButtonText}>{type === 'income' ? '＋ Принять оплату' : '－ Добавить расход'}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.trashInfo}>
          <Text style={styles.trashInfoTitle}>Итого: {total.toLocaleString('ru-RU')} ₽</Text>
          <Text style={styles.trashInfoText}>Записей: {rows.length}</Text>
        </View>
        {rows.length === 0 ? <View style={styles.emptyBox}><Text style={styles.emptyTitle}>Записей пока нет</Text><Text style={styles.emptyHint}>Добавьте первую операцию выше.</Text></View> : rows.map(item => (
          <View key={item.id} style={styles.trashCard}>
            <View style={{flex:1}}>
              <Text style={styles.studentName}>{item.note || (type === 'income' ? 'Поступление' : 'Расход')}</Text>
              <Text style={styles.studentDetail}>{formatDate(item.date)}{item.instructorName ? ` · ${item.instructorName}` : ''}</Text>
              {!!item.studentId && <Text style={styles.studentDetail}>{item.studentName || activeStudents.find(x => x.id === item.studentId)?.name || archivedStudents.find(x => x.id === item.studentId)?.name || oneOffStudents.find(x => x.id === item.studentId)?.name || 'Ученик'}</Text>}
            </View>
            <Text style={[styles.studentName,{color:type === 'income' ? C.green : C.red}]}>{type === 'income' ? '+' : '−'}{Number(item.amount).toLocaleString('ru-RU')} ₽</Text>
            <View style={{alignItems:'flex-end',gap:7}}>{item.type === 'income' && <TouchableOpacity onPress={() => {setEditingTransaction(item);setEditingTransactionAmount(String(item.amount));}}><Text style={styles.slotActionText}>Изменить</Text></TouchableOpacity>}<TouchableOpacity onPress={() => removeTransaction(item)}><Text style={styles.slotDeleteText}>Удалить</Text></TouchableOpacity></View>
          </View>
        ))}
      </View>
    );
  };

  const renderReports = () => {
    const inPeriod = value => !!value && value >= reportStartDate && value <= reportEndDate;
    const periodSlots = activeSlots.filter(slot => inPeriod(slot.date));
    const periodTransactions = activeTransactions.filter(item => inPeriod(item.date));
    const incomeRows = periodTransactions.filter(item => item.type === 'income');
    const expenseRows = periodTransactions.filter(item => item.type === 'expense');
    const income = incomeRows.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const expense = expenseRows.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const debt = activeStudents.reduce((sum, student) => sum + Math.max(0, Number(student.price || 0) - Number(student.paid || 0)), 0);
    const remaining = activeStudents.reduce((sum, student) => sum + Math.max(0, Number(student.packageLessons || 0) - Number(student.completedLessons || 0)), 0);
    const doneRows = periodSlots.filter(slot => slot.status === 'done');
    const metrics = [
      { key:'students', label:'Активные ученики', value:activeStudents.length, color:C.yellow },
      { key:'done', label:'Проведённые занятия', value:doneRows.length, color:C.green },
      { key:'remaining', label:'Оставшиеся занятия', value:remaining, color:C.blue },
      { key:'result', label:'Финансовый результат', value:`${(income-expense).toLocaleString('ru-RU')} ₽`, color:income-expense>=0?C.green:C.red },
      { key:'income', label:'Поступления', value:`${income.toLocaleString('ru-RU')} ₽`, color:C.green },
      { key:'expense', label:'Расходы', value:`${expense.toLocaleString('ru-RU')} ₽`, color:C.red },
      { key:'debt', label:'Долги учеников', value:`${debt.toLocaleString('ru-RU')} ₽`, color:C.red }
    ];
    const detailRows = reportMetricOpen === 'students' ? activeStudents.map(x=>`${x.name} · осталось ${Math.max(0,Number(x.packageLessons||0)-Number(x.completedLessons||0))}`)
      : reportMetricOpen === 'done' ? doneRows.map(x=>`${formatDate(x.date)} · ${timeOf(x.start)} · ${x.extraStudentName || studentNameOf(x.studentId) || 'Занятие'}${x.kind==='extra'?' · Доп':''}`)
      : reportMetricOpen === 'remaining' ? activeStudents.filter(x=>Number(x.packageLessons||0)>Number(x.completedLessons||0)).map(x=>`${x.name} · ${Math.max(0,Number(x.packageLessons||0)-Number(x.completedLessons||0))} занятий`)
      : reportMetricOpen === 'income' ? incomeRows.map(x=>`${formatDate(x.date)} · ${x.note || 'Поступление'} · ${Number(x.amount||0).toLocaleString('ru-RU')} ₽`)
      : reportMetricOpen === 'expense' ? expenseRows.map(x=>`${formatDate(x.date)} · ${x.note || 'Расход'} · ${Number(x.amount||0).toLocaleString('ru-RU')} ₽`)
      : reportMetricOpen === 'debt' ? activeStudents.filter(x=>Number(x.price||0)>Number(x.paid||0)).map(x=>`${x.name} · долг ${Math.max(0,Number(x.price||0)-Number(x.paid||0)).toLocaleString('ru-RU')} ₽`)
      : [`Поступления: ${income.toLocaleString('ru-RU')} ₽`, `Расходы: ${expense.toLocaleString('ru-RU')} ₽`, `Итого: ${(income-expense).toLocaleString('ru-RU')} ₽`];
    const selectedMetric = metrics.find(x=>x.key===reportMetricOpen);
    return <View style={styles.content}>
      <Text style={styles.sectionTitle}>Отчёты · {activeInstructor || 'инструктор не выбран'}</Text>
      <Text style={styles.fieldLabel}>Период отчёта</Text>
      <View style={styles.compactFieldsRow}>
        <View style={styles.compactField}><Text style={styles.compactFieldLabel}>С</Text><TouchableOpacity style={styles.compactDateInput} onPress={()=>openDatePicker('reportStartDate',reportStartDate)}><Text style={styles.compactDateText}>{formatDate(reportStartDate)}</Text></TouchableOpacity></View>
        <View style={styles.compactField}><Text style={styles.compactFieldLabel}>По</Text><TouchableOpacity style={styles.compactDateInput} onPress={()=>openDatePicker('reportEndDate',reportEndDate)}><Text style={styles.compactDateText}>{formatDate(reportEndDate)}</Text></TouchableOpacity></View>
      </View>
      {reportStartDate > reportEndDate ? <Text style={[styles.mutedParagraph,{color:C.red}]}>Начало периода не может быть позже окончания.</Text> : <Text style={styles.mutedParagraph}>Нажмите на любой показатель, чтобы открыть подробности. Финансовые показатели и проведённые занятия учитывают выбранный период.</Text>}
      <View style={styles.dashboard}>{metrics.map(metric=><TouchableOpacity key={metric.key} activeOpacity={0.8} style={styles.dashboardCard} onPress={()=>setReportMetricOpen(metric.key)}><Text style={[styles.dashboardNumber,{color:metric.color}]}>{metric.value}</Text><Text style={styles.dashboardLabel}>{metric.label}</Text><Text style={{color:C.muted,fontSize:10,marginTop:6}}>Подробнее ›</Text></TouchableOpacity>)}</View>
      <TouchableOpacity style={styles.secondaryButton} onPress={()=>changeScreen('Касса')}><Text style={styles.secondaryButtonText}>Открыть кассу</Text></TouchableOpacity>
      <TouchableOpacity style={styles.secondaryButton} onPress={()=>changeScreen('Расходы')}><Text style={styles.secondaryButtonText}>Открыть расходы</Text></TouchableOpacity>
      <Modal visible={!!reportMetricOpen} transparent animationType="slide" onRequestClose={()=>setReportMetricOpen('')}>
        <View style={styles.modalOverlay}><View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{selectedMetric?.label || 'Подробности отчёта'}</Text>
          <Text style={styles.studentDetail}>{formatDate(reportStartDate)} — {formatDate(reportEndDate)}</Text>
          <ScrollView style={{maxHeight:390}}>{detailRows.length ? detailRows.map((row,index)=><View key={`${reportMetricOpen}-${index}`} style={styles.trashCard}><Text style={[styles.studentDetail,{color:C.white,flex:1}]}>{row}</Text></View>) : <Text style={styles.mutedParagraph}>Нет данных за выбранный период.</Text>}</ScrollView>
          <TouchableOpacity style={styles.secondaryButton} onPress={()=>setReportMetricOpen('')}><Text style={styles.secondaryButtonText}>Закрыть</Text></TouchableOpacity>
        </View></View>
      </Modal>
    </View>;
  };

  // Настройки и резервное копирование
  const renderSettings = () => (
    <View style={styles.content}>
      <Text style={styles.sectionTitle}>Настройки</Text>

      <View style={styles.formCard}>
        <Text style={styles.trashInfoTitle}>
          Резервное копирование
        </Text>

        {!!legacyData.school?.fullName && <Text style={styles.studentDetail}>Автошкола: {legacyData.school.fullName}</Text>}
        {!!legacyData.school?.phone && <Text style={styles.studentDetail}>Телефон: {legacyData.school.phone}</Text>}
        <Text style={styles.mutedParagraph}>
          ZIP-копия сохраняет учеников, фотографии, корзину, календарь,
          рабочее время, кассу, расходы и справочники. Можно восстановить
          копию «Формулы» или импортировать ZIP из «Моей автошколы».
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
            Восстановить / импортировать ZIP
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
                    ? `Корзина (${activeTrash.length})`
                    : item === 'Архив'
                      ? `Архив (${activeArchivedStudents.length})`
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

  const openDatePicker = (target, value) => {
    const parsed = parseDateKey(value) || new Date();
    setDatePickerTarget(target);
    setDatePickerDate(new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 12));
    setDatePickerMode('calendar');
    setDatePickerOpen(true);
  };

  const commitPickedDate = date => {
    const value = keyOf(date);
    if (datePickerTarget === 'studentStartDate') setStudentStartDate(value);
    if (datePickerTarget === 'studentEndDate') setStudentEndDate(value);
    if (datePickerTarget === 'copyTargetDate') setCopyTargetDate(value);
    if (datePickerTarget === 'calendar') { setSelectedDate(value); setMonthDate(new Date(date.getFullYear(), date.getMonth(), 1)); }
    if (datePickerTarget === 'reportStartDate') setReportStartDate(value);
    if (datePickerTarget === 'reportEndDate') setReportEndDate(value);
    setDatePickerOpen(false);
  };

  const changePickerMonth = delta => setDatePickerDate(prev =>
    new Date(prev.getFullYear(), prev.getMonth() + delta, 1, 12)
  );

  const renderDatePicker = () => {
    const year = datePickerDate.getFullYear();
    const month = datePickerDate.getMonth();
    const offset = (new Date(year, month, 1).getDay() + 6) % 7;
    const days = new Date(year, month + 1, 0).getDate();
    const cells = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
    while (cells.length % 7) cells.push(null);
    const years = Array.from({ length: 81 }, (_, i) => 1980 + i);
    return (
      <Modal visible={datePickerOpen} transparent animationType="fade" onRequestClose={() => setDatePickerOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, styles.datePickerCard]}>
            <Text style={styles.modalTitle}>Выбор даты</Text>
            <View style={styles.datePickerHeader}>
              <TouchableOpacity style={styles.datePickerArrow} onPress={() => changePickerMonth(-1)}><Text style={styles.monthArrow}>‹</Text></TouchableOpacity>
              <View style={styles.datePickerHeaderCenter}>
                <TouchableOpacity style={styles.datePickerHeaderButton} onPress={() => setDatePickerMode('month')}><Text style={styles.datePickerHeaderText}>{MONTHS[month]}</Text></TouchableOpacity>
                <TouchableOpacity style={styles.datePickerHeaderButton} onPress={() => setDatePickerMode('year')}><Text style={styles.datePickerHeaderText}>{year}⌄</Text></TouchableOpacity>
              </View>
              <TouchableOpacity style={styles.datePickerArrow} onPress={() => changePickerMonth(1)}><Text style={styles.monthArrow}>›</Text></TouchableOpacity>
            </View>
            {datePickerMode === 'calendar' && <>
              <View style={styles.datePickerGrid}>{WEEK.map(day => <Text key={day} style={styles.datePickerWeek}>{day}</Text>)}
                {cells.map((day, i) => day ? <TouchableOpacity key={`${year}-${month}-${day}`} style={[styles.datePickerDay, day === datePickerDate.getDate() && styles.datePickerDaySelected]} onPress={() => commitPickedDate(new Date(year, month, day, 12))}><Text style={[styles.datePickerDayText, day === datePickerDate.getDate() && styles.datePickerDayTextSelected]}>{day}</Text></TouchableOpacity> : <View key={`empty-${i}`} style={styles.datePickerDay}/>) }
              </View>
            </>}
            {datePickerMode === 'month' && <View style={styles.datePickerMonthGrid}>{MONTHS.map((name, i) => <TouchableOpacity key={name} style={[styles.datePickerMonth, month === i && styles.datePickerDaySelected]} onPress={() => {setDatePickerDate(new Date(year, i, 1, 12));setDatePickerMode('calendar');}}><Text style={[styles.datePickerDayText, month === i && styles.datePickerDayTextSelected]}>{name}</Text></TouchableOpacity>)}</View>}
            {datePickerMode === 'year' && <ScrollView style={styles.datePickerYearList} contentOffset={{x:0,y:Math.max(0,(year-1980)*48-100)}} contentContainerStyle={styles.datePickerYearContent}>{years.map(y => <TouchableOpacity key={y} style={[styles.datePickerYear, year === y && styles.datePickerDaySelected]} onPress={() => {setDatePickerDate(new Date(y, month, 1, 12));setDatePickerMode('calendar');}}><Text style={[styles.datePickerDayText, year === y && styles.datePickerDayTextSelected]}>{y}</Text></TouchableOpacity>)}</ScrollView>}
            <View style={styles.datePickerFooter}><Text style={styles.datePickerPreview}>{formatDate(keyOf(datePickerDate))}</Text><TouchableOpacity style={styles.secondaryButton} onPress={() => setDatePickerOpen(false)}><Text style={styles.secondaryButtonText}>Отмена</Text></TouchableOpacity></View>
          </View>
        </View>
      </Modal>
    );
  };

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
        <View style={[styles.modalCard, styles.studentFormCard]}>
          <ScrollView style={styles.studentFormScroll} contentContainerStyle={styles.modalScrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.studentFormTitleRow}>
              {editingStudentId ? <TouchableOpacity style={styles.studentTrashIcon} onPress={() => { const student = students.find(x => x.id === editingStudentId) || archivedStudents.find(x => x.id === editingStudentId); setStudentModal(false); if (student) moveStudentToTrash(student); }}><Text style={styles.studentTrashGlyph}>🗑</Text></TouchableOpacity> : <View style={styles.studentTrashIconPlaceholder}/>}
              <Text style={[styles.modalTitle, {flex:1, textAlign:'center'}]}>{editingStudentId ? 'Редактировать ученика' : 'Новый ученик'}</Text>
              <View style={styles.studentTrashIconPlaceholder}/>
            </View>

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

            <View style={styles.compactFieldsRow}>
              <View style={styles.compactField}>
                <Text style={styles.compactFieldLabel}>Всего</Text>
                <TextInput style={styles.compactInput} value={studentLessons} onChangeText={setStudentLessons} keyboardType="numeric" placeholder="25" placeholderTextColor={C.muted}/>
              </View>
              <View style={styles.compactField}>
                <Text style={styles.compactFieldLabel}>Проведено</Text>
                <TextInput style={styles.compactInput} value={studentCompletedLessons} onChangeText={setStudentCompletedLessons} keyboardType="numeric" placeholder="0" placeholderTextColor={C.muted}/>
              </View>
              <View style={styles.compactField}>
                <Text style={styles.compactFieldLabel}>Осталось</Text>
                <View style={styles.compactValue}><Text style={styles.compactValueText}>{Math.max(0, Number(studentLessons || 0) - Number(studentCompletedLessons || 0))}</Text></View>
              </View>
            </View>
            <Text style={styles.fieldLabel}>Полная стоимость обучения (₽)</Text>
            <TextInput style={styles.input} value={studentPrice} onChangeText={setStudentPrice} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={C.muted}/>
            <View style={styles.compactFieldsRow}>
              <View style={styles.compactField}>
                <Text style={styles.compactFieldLabel}>Начало</Text>
                <TouchableOpacity style={styles.compactDateInput} onPress={() => openDatePicker('studentStartDate', studentStartDate)}><Text style={styles.compactDateText}>{formatDate(studentStartDate)}</Text></TouchableOpacity>
              </View>
              <View style={styles.compactField}>
                <Text style={styles.compactFieldLabel}>Конец</Text>
                <TouchableOpacity style={styles.compactDateInput} onPress={() => openDatePicker('studentEndDate', studentEndDate)}><Text style={styles.compactDateText}>{formatDate(studentEndDate)}</Text></TouchableOpacity>
              </View>
              <View style={styles.compactField}>
                <Text style={styles.compactFieldLabel}>Оплата</Text>
                <View style={styles.compactValue}><Text style={styles.compactValueText}>{Number(students.find(s => s.id === editingStudentId)?.paid ?? studentPaid ?? 0).toLocaleString('ru-RU')} ₽</Text></View>
              </View>
            </View>
            <Text style={styles.fieldLabel}>Методист</Text>
            <TextInput style={styles.input} value={studentMethodist} onChangeText={setStudentMethodist} placeholder="ID или имя методиста" placeholderTextColor={C.muted}/>
            <Text style={styles.fieldLabel}>Комментарий</Text>
            <TextInput style={styles.input} value={studentComment} onChangeText={setStudentComment} placeholder="Примечание по ученику" placeholderTextColor={C.muted}/>

          </ScrollView>
          <View style={styles.studentFormActions}>
            <TouchableOpacity style={[styles.primaryButton, styles.studentFormSave]} onPress={saveStudent}>
              <Text style={styles.primaryButtonText}>{editingStudentId ? 'Сохранить изменения' : '＋ Добавить ученика'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.studentFormCancel} onPress={() => setStudentModal(false)}><Text style={styles.secondaryButtonText}>Закрыть</Text></TouchableOpacity>
          </View>
        </View>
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
        <View style={[styles.modalCard, styles.slotFormCard]}>
          <ScrollView style={styles.slotFormScroll} contentContainerStyle={styles.modalScrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={styles.modalTitle}>
            {editingSlot ? 'Изменить занятие' : 'Новый слот'}
          </Text>

          <Text style={styles.fieldLabel}>Тип занятия</Text>
          <View style={styles.filterRow}>
            <TouchableOpacity style={[styles.filterChip, slotKind === 'обычное' && styles.filterChipActive]} onPress={() => setSlotKind('обычное')} disabled={!!editingSlot}><Text style={styles.filterChipText}>Обычное</Text></TouchableOpacity>
            <TouchableOpacity style={[styles.filterChip, slotKind === 'доп' && {backgroundColor:'#352044',borderColor:'#A65BD8'}]} onPress={() => setSlotKind('доп')} disabled={!!editingSlot}><Text style={[styles.filterChipText, slotKind === 'доп' && {color:'#D9A5FF'}]}>Доп · фиолетовый</Text></TouchableOpacity>
          </View>
          <View style={styles.compactFieldsRow}>
            <View style={styles.compactField}>
              <Text style={styles.compactFieldLabel}>Начало</Text>
              <View style={styles.compactValue}><Text style={styles.compactValueText}>{slotTime}</Text></View>
            </View>
            <View style={styles.compactField}>
              <Text style={styles.compactFieldLabel}>Конец</Text>
              <View style={styles.compactValue}><Text style={styles.compactValueText}>{timeOf((parseTime(slotTime) || 0) + DURATION)}</Text></View>
            </View>
          </View>
          <Text style={styles.fieldLabel}>Выберите время начала · занятие 1,5 часа</Text>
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

          <Text style={styles.fieldLabel}>Комментарий</Text>
          <TextInput
            style={styles.input}
            value={slotComment}
            onChangeText={setSlotComment}
            placeholder="Дополнительная информация"
            placeholderTextColor={C.muted}
          />

          </ScrollView>
          <View style={styles.studentFormActions}>
            <TouchableOpacity style={styles.primaryButton} onPress={saveSlot}><Text style={styles.primaryButtonText}>{editingSlot ? 'Сохранить изменения' : 'Сохранить слот'}</Text></TouchableOpacity>
            {editingSlot ? <TouchableOpacity style={styles.studentFormDelete} onPress={() => deleteSlot(editingSlot)}><Text style={styles.studentFormDeleteText}>Удалить занятие</Text></TouchableOpacity> : null}
            <TouchableOpacity style={styles.studentFormCancel} onPress={() => setSlotModal(false)}><Text style={styles.secondaryButtonText}>Закрыть</Text></TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  const renderExtraModal = () => (
    <Modal visible={extraModal} transparent animationType="slide" onRequestClose={() => setExtraModal(false)}>
      <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Дополнительное занятие</Text>
          <Text style={styles.studentDetail}>Разовая карточка ученика · инструктор: {extraSlot?.instructor || activeInstructor}</Text>
          <Text style={styles.fieldLabel}>Фамилия или ФИО ученика</Text>
          <TextInput style={styles.input} value={extraSearch} onChangeText={value => { setExtraSearch(value); setExtraSelectedStudent(null); }} placeholder="Начните вводить фамилию" placeholderTextColor={C.muted}/>
          <ScrollView style={{maxHeight:210}} keyboardShouldPersistTaps="handled">
            {extraMatches.map(student => (
              <TouchableOpacity key={student.id} style={[styles.trashCard, extraSelectedStudent?.id === student.id && {borderColor:C.yellow}]} onPress={() => {setExtraSelectedStudent(student);setExtraSearch(student.name);setExtraOneOffName('');}}>
                <View style={{flex:1}}><Text style={styles.studentName}>{student.name}</Text><Text style={styles.studentDetail}>{archivedStudents.some(x=>x.id===student.id) ? 'Архив' : 'Ученик школы'} · {getStudentInstructor(student)?.name || student.instructorName || 'Инструктор не назначен'}</Text></View>
                {extraSelectedStudent?.id === student.id && <Text style={{color:C.green}}>✓</Text>}
              </TouchableOpacity>
            ))}
            {!!extraSearch.trim() && extraMatches.length === 0 && <Text style={styles.mutedParagraph}>В школе и архиве не найден. Будет создана отдельная разовая карточка.</Text>}
          </ScrollView>
          {!extraSelectedStudent && <><Text style={styles.fieldLabel}>ФИО для разовой карточки</Text><TextInput style={styles.input} value={extraOneOffName} onChangeText={setExtraOneOffName} placeholder="Фамилия Имя Отчество" placeholderTextColor={C.muted}/></>}
          <Text style={styles.fieldLabel}>Сумма занятия, ₽</Text>
          <TextInput style={styles.input} value={extraAmount} onChangeText={setExtraAmount} keyboardType="decimal-pad" placeholder="Например, 1500" placeholderTextColor={C.muted}/>
          <TouchableOpacity style={styles.primaryButton} onPress={saveExtraLesson}><Text style={styles.primaryButtonText}>Сохранить дополнительное занятие</Text></TouchableOpacity>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => {setExtraModal(false);setExtraSlot(null);}}><Text style={styles.secondaryButtonText}>Отмена</Text></TouchableOpacity>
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
          <Text style={styles.modalTitle}>Копирование расписания</Text>
          <View style={styles.copyInfoCard}><Text style={styles.copyInfoIcon}>▣</Text><View style={{flex:1}}><Text style={styles.copyInfoTitle}>Перенос расписания</Text><Text style={styles.copyInfoText}>Скопируем время и инструкторов. Ученики и статусы занятий останутся только в исходном дне.</Text></View></View>
          <Text style={styles.fieldLabel}>Дата назначения</Text>
          <TouchableOpacity style={styles.dateField} onPress={() => openDatePicker('copyTargetDate', copyTargetDate)}><Text style={styles.dateFieldText}>{formatDate(copyTargetDate)}</Text><Text style={styles.dateFieldIcon}>▦</Text></TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryButton, styles.copyScheduleButton]}
            onPress={copySchedule}
          >
            <Text style={styles.primaryButtonText}>▣  Скопировать расписание</Text>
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

          <View style={styles.compactFieldsRow}>
            <View style={styles.compactField}>
              <Text style={styles.compactFieldLabel}>Начало</Text>
              <TextInput style={styles.compactInput} value={workStart} onChangeText={setWorkStart} placeholder="08:00" placeholderTextColor={C.muted}/>
            </View>
            <View style={styles.compactField}>
              <Text style={styles.compactFieldLabel}>Конец</Text>
              <TextInput style={styles.compactInput} value={workEnd} onChangeText={setWorkEnd} placeholder="20:00" placeholderTextColor={C.muted}/>
            </View>
          </View>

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
        <Text style={styles.welcomeText}>Личный кабинет инструктора · «Формула»</Text>
      </View>

      <View style={styles.homeInstructorCard}>
        <Text style={styles.fieldLabel}>Инструктор</Text>
        <TouchableOpacity style={styles.homeInstructorSelect} onPress={() => setHomeInstructorPickerOpen(true)}>
          <Text style={[styles.homeInstructorText, !activeInstructor && {color:C.muted}]}>{activeInstructor || 'Выбрать инструктора'}</Text>
          <Text style={styles.homeInstructorChevron}>⌄</Text>
        </TouchableOpacity>
      </View>

      {!activeInstructor && <Text style={styles.mutedParagraph}>Сначала выберите инструктора. После выбора все разделы покажут только его данные.</Text>}

      <View style={styles.dashboard}>
        <TouchableOpacity
          style={styles.dashboardCard}
          onPress={() => changeScreen('Ученики')}
        >
          <Text style={styles.dashboardNumber}>
            {activeStudents.length}
          </Text>
          <Text style={styles.dashboardLabel}>Ученики</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dashboardCard}
          onPress={() => changeScreen('Календарь занятий')}
        >
          <Text style={styles.dashboardNumber}>
            {activeSlots.length}
          </Text>
          <Text style={styles.dashboardLabel}>Слоты</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dashboardCard}
          onPress={() => changeScreen('Отчёты')}
        >
          <Text style={styles.dashboardNumber}>
            {activeTransactions.length}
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
        <Text style={styles.countText}>{activeStudents.length}</Text>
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
              <View style={styles.lessonStatsRow}>
                <Text style={styles.lessonStat} numberOfLines={1} adjustsFontSizeToFit>План: {Number(student.packageLessons || 0)}</Text>
                <Text style={styles.lessonStat} numberOfLines={1} adjustsFontSizeToFit>Проведено: {Number(student.completedLessons || 0)}</Text>
                <Text style={styles.lessonStat} numberOfLines={1} adjustsFontSizeToFit>Осталось: {Math.max(0, Number(student.packageLessons || 0) - Number(student.completedLessons || 0))}</Text>
              </View>
              {Number(student.price || 0) > 0 ? (
                <Text style={[styles.studentDetail, { color: Number(student.price || 0) - Number(student.paid || 0) > 0 ? C.red : C.green }]}>
                  Долг: {Math.max(0, Number(student.price || 0) - Number(student.paid || 0)).toLocaleString('ru-RU')} ₽
                </Text>
              ) : null}

            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );

  // Архив завершивших обучение учеников
  const restoreArchivedStudent = student => {
    setArchivedStudents(prev => prev.filter(item => item.id !== student.id));
    setStudents(prev => sortStudents([...prev.filter(item => item.id !== student.id), student]));
  };

  const renderArchive = () => (
    <View style={styles.content}>
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Архив учеников</Text>
        <Text style={styles.countText}>{sortedArchivedStudents.length}</Text>
      </View>
      <Text style={styles.mutedParagraph}>Здесь находятся ученики, выполнившие весь пакет занятий. Их карточки и история сохраняются.</Text>
      {sortedArchivedStudents.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyIcon}>▤</Text>
          <Text style={styles.emptyTitle}>Архив пока пуст</Text>
          <Text style={styles.emptyHint}>Ученик автоматически попадёт сюда после завершения всех занятий по пакету.</Text>
        </View>
      ) : sortedArchivedStudents.map(student => (
        <View key={student.id} style={styles.trashCard}>
          <TouchableOpacity style={{flex:1}} onPress={() => setStudentDetails(student)}>
            <Text style={styles.studentName}>{student.name}</Text>
            {!!student.phone && <Text style={styles.studentDetail}>{student.phone}</Text>}
            <Text style={styles.studentDetail}>Занятий: {student.completedLessons || 0} из {student.packageLessons || 0}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.restoreButton} onPress={() => restoreArchivedStudent(student)}>
            <Text style={styles.restoreButtonText}>Вернуть</Text>
          </TouchableOpacity>
        </View>
      ))}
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
                Удалён: {formatDate(new Date(student.deletedAt))}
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

          </View>
        ))
      )}


    </View>
  );

  // Карточка занятия
  const renderSlotCard = (slot, fullWidth = false) => {
    const status = STATUS[slot.status] || STATUS.free;
    const studentName = slot.kind === 'extra' ? (slot.extraStudentName || studentNameOf(slot.studentId)) : studentNameOf(slot.studentId);
    const slotColor = slot.kind === 'extra' ? '#A65BD8' : status.color;

    return (
      <View key={slot.id} style={[styles.slotCard, fullWidth && {width:'100%'}]}>
        <View style={[
          styles.slotStatusBar,
          { backgroundColor: slotColor }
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

          <Text style={[styles.slotStatus, slot.kind === 'extra' && {color:'#D9A5FF'}]}>
            {slot.kind === 'extra' ? 'Дополнительное занятие' : status.title}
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

          {slot.kind === 'extra' && <Text style={[styles.slotComment,{color:'#D9A5FF'}]}>{Number(slot.extraAmount || 0).toLocaleString('ru-RU')} ₽ · {slot.extraInstructor || slot.instructor}</Text>}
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
        <Text style={styles.sectionTitle}>Календарь · {activeInstructor || 'Инструктор не выбран'}</Text>

        <TouchableOpacity
          style={styles.monthButton}
          onPress={() => setMonthOpen(prev => !prev)}
        >
          <Text style={styles.monthButtonText}>
            {MONTHS[monthDate.getMonth()]} {monthDate.getFullYear()}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterRow}>
        <TouchableOpacity style={[styles.filterChip, calendarView === 'day' && styles.filterChipActive]} onPress={() => setCalendarView('day')}><Text style={styles.filterChipText}>По дням</Text></TouchableOpacity>
        <TouchableOpacity style={[styles.filterChip, calendarView === 'week' && styles.filterChipActive]} onPress={() => setCalendarView('week')}><Text style={styles.filterChipText}>Вся неделя</Text></TouchableOpacity>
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

            <View style={styles.datePickerHeaderCenter}>
              <TouchableOpacity style={styles.datePickerHeaderButton} onPress={() => openDatePicker('calendar', selectedDate)}><Text style={styles.datePickerHeaderText}>{MONTHS[monthDate.getMonth()]}</Text></TouchableOpacity>
              <TouchableOpacity style={styles.datePickerHeaderButton} onPress={() => openDatePicker('calendar', selectedDate)}><Text style={styles.datePickerHeaderText}>{monthDate.getFullYear()}⌄</Text></TouchableOpacity>
            </View>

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

              const hasSlots = slots.some(s => s.date === date && s.instructor === activeInstructor);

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

      <Text style={styles.mutedParagraph}>Расписание инструктора: {activeInstructor || 'не выбран'}.</Text>
      {calendarView === 'week' && (() => {
        const base = parseDateKey(selectedDate) || new Date();
        const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() - ((base.getDay() + 6) % 7), 12);
        const dates = Array.from({length:7}, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate()+i); return keyOf(d); });
        return <View style={{gap:10,marginBottom:12}}>{dates.map(date => {
          const items = slots.filter(x => x.date === date && x.instructor === activeInstructor).sort((a,b)=>a.start-b.start);
          return <View key={date} style={styles.formCard}><TouchableOpacity onPress={()=>{setSelectedDate(date);setMonthDate(new Date((parseDateKey(date)||new Date()).getFullYear(),(parseDateKey(date)||new Date()).getMonth(),1));}}><Text style={[styles.studentName,{color:date===selectedDate?C.yellow:C.white}]}>{['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][(parseDateKey(date)||new Date()).getDay()]} · {formatDate(date)} · {items.length} слотов</Text></TouchableOpacity>{items.length ? <View style={{gap:7}}>{items.map(item=>renderSlotCard(item,true))}</View> : <Text style={styles.studentDetail}>Нет занятий</Text>}</View>;
        })}</View>;
      })()}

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

      {calendarView === 'day' && (daySlots.length === 0 ? (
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
      ))}

      <TouchableOpacity
        style={styles.primaryButton}
        onPress={openNewSlot}
      >
        <Text style={styles.primaryButtonText}>
          ＋ Добавить слот
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.copyTriggerButton}
        onPress={() => {
          setCopyTargetDate(selectedDate);
          setCopyModal(true);
        }}
      >
        <Text style={styles.copyTriggerIcon}>▣</Text>
        <View style={{flex:1}}><Text style={styles.copyTriggerTitle}>Копировать расписание</Text><Text style={styles.copyTriggerSubtitle}>Перенести слоты на другой день</Text></View>
        <Text style={styles.copyTriggerArrow}>›</Text>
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

  const addInstructorRecord = () => {
    const name = directoryName.trim();
    if (!name) { Alert.alert('Введите ФИО', 'Укажите имя инструктора.'); return; }
    if (instructorRecords.some(x => (x.name || x.fullName) === name)) { Alert.alert('Уже существует', 'Такой инструктор уже есть в справочнике.'); return; }
    const item = { id: `instructor-${Date.now()}`, name, phone: directoryPhone.trim(), car: '', plate: '' };
    setInstructorRecords(prev => [...prev, item]);
    setDirectoryName(''); setDirectoryPhone('');
  };

  const renderInstructors = () => (
    <View style={styles.content}>
      <Text style={styles.sectionTitle}>Инструкторы</Text>
      <Text style={styles.mutedParagraph}>Справочник инструкторов. Текущий инструктор выбирается только на главной странице.</Text>
      <View style={styles.formCard}>
        <Text style={styles.fieldLabel}>ФИО инструктора</Text>
        <TextInput style={styles.input} value={directoryName} onChangeText={setDirectoryName} placeholder="Фамилия Имя Отчество" placeholderTextColor={C.muted}/>
        <Text style={styles.fieldLabel}>Телефон</Text>
        <TextInput style={styles.input} value={directoryPhone} onChangeText={setDirectoryPhone} keyboardType="phone-pad" placeholder="Телефон" placeholderTextColor={C.muted}/>
        <TouchableOpacity style={styles.primaryButton} onPress={addInstructorRecord}><Text style={styles.primaryButtonText}>＋ Добавить инструктора</Text></TouchableOpacity>
      </View>
      {instructorRecords.map(item => (
        <View key={item.id} style={styles.trashCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.studentName}>{item.name || item.fullName}</Text>
            {!!item.phone && <Text style={styles.studentDetail}>{item.phone}</Text>}
            {!!item.car && <Text style={styles.studentDetail}>{item.car} {item.plate || ''}</Text>}
          </View>
        </View>
      ))}
      {instructorRecords.length === 0 && <Text style={styles.mutedParagraph}>Добавьте первого инструктора в форме выше.</Text>}
    </View>
  );

  const addDirectoryRecord = () => {
    if (!directoryName.trim()) { Alert.alert('Введите название', 'Заполните имя или название записи.'); return; }
    const item = { id: `record-${Date.now()}`, name: directoryName.trim(), phone: directoryPhone.trim(), note: directoryNote.trim(), createdAt: Date.now() };
    if (screen === 'Методисты') setMethodistRecords(prev => [...prev, item]);
    else if (screen === 'Автомобили') setVehicles(prev => [...prev, item]);
    else setSchoolRecords(prev => [...prev, { ...item, title: item.name, kind: screen === 'Экзамены' ? 'Экзамен' : 'Документ', date: keyOf(new Date()), status: 'Запланировано' }]);
    setDirectoryName(''); setDirectoryPhone(''); setDirectoryNote('');
  };

  const renderDirectory = () => {
    const isMethodist = screen === 'Методисты';
    const isVehicle = screen === 'Автомобили';
    const list = isMethodist ? methodistRecords : isVehicle ? vehicles : schoolRecords.filter(x => screen === 'Экзамены' ? x.kind === 'Экзамен' : x.kind !== 'Экзамен');
    return (
      <View style={styles.content}>
        <Text style={styles.sectionTitle}>{screen}</Text>
        <View style={styles.formCard}>
          <Text style={styles.fieldLabel}>{isVehicle ? 'Название автомобиля' : screen === 'Документы' || screen === 'Экзамены' ? 'Название записи' : 'ФИО'}</Text>
          <TextInput style={styles.input} value={directoryName} onChangeText={setDirectoryName} placeholder={isVehicle ? 'Марка и модель' : 'Введите название'} placeholderTextColor={C.muted}/>
          {!isVehicle && screen !== 'Документы' && screen !== 'Экзамены' && <><Text style={styles.fieldLabel}>Телефон</Text><TextInput style={styles.input} value={directoryPhone} onChangeText={setDirectoryPhone} keyboardType="phone-pad" placeholder="Телефон" placeholderTextColor={C.muted}/></>}
          <Text style={styles.fieldLabel}>Комментарий</Text>
          <TextInput style={styles.input} value={directoryNote} onChangeText={setDirectoryNote} placeholder="Дополнительная информация" placeholderTextColor={C.muted}/>
          <TouchableOpacity style={styles.primaryButton} onPress={addDirectoryRecord}><Text style={styles.primaryButtonText}>＋ Добавить</Text></TouchableOpacity>
        </View>
        {list.map(item => <View key={item.id} style={styles.trashCard}><View style={{flex:1}}><Text style={styles.studentName}>{item.name || item.fullName || item.title}</Text>{!!item.phone && <Text style={styles.studentDetail}>{item.phone}</Text>}{!!(item.note || item.description) && <Text style={styles.studentDetail}>{item.note || item.description}</Text>}</View><TouchableOpacity onPress={() => Alert.alert('Удалить запись?', 'Запись будет удалена.', [{text:'Отмена',style:'cancel'},{text:'Удалить',style:'destructive',onPress:()=>{if(isMethodist)setMethodistRecords(prev=>prev.filter(x=>x.id!==item.id));else if(isVehicle)setVehicles(prev=>prev.filter(x=>x.id!==item.id));else setSchoolRecords(prev=>prev.filter(x=>x.id!==item.id));}}])}><Text style={styles.slotDeleteText}>Удалить</Text></TouchableOpacity></View>)}
        {list.length === 0 && <Text style={styles.mutedParagraph}>Записей пока нет.</Text>}
      </View>
    );
  };

  // Детальная карточка ученика
  const renderStudentDetails = () => {
    const detailStudent = studentDetails ? (students.find(s => s.id === studentDetails.id) || archivedStudents.find(s => s.id === studentDetails.id) || studentDetails) : null;
    return (
    <Modal
      visible={!!studentDetails}
      transparent
      animationType="slide"
      onRequestClose={() => setStudentDetails(null)}
    >
      <View style={styles.modalOverlay}>
        <View style={[styles.modalCard, styles.studentDetailsCard]}>
          <ScrollView style={styles.studentDetailsScroll} contentContainerStyle={styles.modalScrollContent} showsVerticalScrollIndicator={false}>
          {detailStudent && (
            <>
              {detailStudent.photo ? (
                <Image
                  source={{ uri: detailStudent.photo }}
                  style={styles.detailsPhoto}
                  resizeMode="contain"
                />
              ) : null}

              <Text style={styles.modalTitle}>
                {detailStudent.name}
              </Text>

              {!!detailStudent.phone && (
                <Text style={styles.studentDetail}>
                  Телефон: {detailStudent.phone}
                </Text>
              )}

              {!!detailStudent.group && (
                <Text style={styles.studentDetail}>
                  Группа: {detailStudent.group}
                </Text>
              )}
              <View style={styles.compactFieldsRow}>
                <View style={styles.compactField}><Text style={styles.compactFieldLabel}>Начало</Text><View style={styles.compactValue}><Text style={styles.compactValueText}>{formatDate(detailStudent.startDate)}</Text></View></View>
                <View style={styles.compactField}><Text style={styles.compactFieldLabel}>Конец</Text><View style={styles.compactValue}><Text style={styles.compactValueText}>{formatDate(detailStudent.endDate)}</Text></View></View>
                <View style={styles.compactField}><Text style={styles.compactFieldLabel}>Оплата</Text><View style={styles.compactValue}><Text style={styles.compactValueText}>{Number(detailStudent.paid || 0).toLocaleString('ru-RU')} ₽</Text></View></View>
              </View>
              <View style={styles.lessonStatsRow}>
                <Text style={styles.lessonStat} numberOfLines={1} adjustsFontSizeToFit>План: {detailStudent.packageLessons || 25}</Text>
                <Text style={styles.lessonStat} numberOfLines={1} adjustsFontSizeToFit>Проведено: {detailStudent.completedLessons || 0}</Text>
                <Text style={styles.lessonStat} numberOfLines={1} adjustsFontSizeToFit>Осталось: {Math.max(0, Number(detailStudent.packageLessons || 0) - Number(detailStudent.completedLessons || 0))}</Text>
              </View>
              <Text style={styles.studentDetail}>
                Стоимость: {Number(detailStudent.price || 0).toLocaleString('ru-RU')} ₽ · Долг: {Math.max(0, Number(detailStudent.price || 0) - Number(detailStudent.paid || 0)).toLocaleString('ru-RU')} ₽
              </Text>
              <Text style={styles.studentDetail}>Инструктор: {instructorRecords.find(x => String(x.id) === String(detailStudent.instructorId))?.name || instructorRecords.find(x => (x.name || x.fullName) === detailStudent.instructorId)?.name || detailStudent.instructorId || 'Не назначен'}</Text>
              {!!detailStudent.comment && <Text style={styles.studentDetail}>Комментарий: {detailStudent.comment}</Text>}
              <Text style={styles.fieldLabel}>Дополнительные занятия</Text>
              {(detailStudent.extraLessons || []).length ? (detailStudent.extraLessons || []).map(lesson => <Text key={lesson.id} style={styles.studentDetail}>{formatDate(lesson.date)} · {Number(lesson.amount || 0).toLocaleString('ru-RU')} ₽ · Провёл: {lesson.instructorName || '—'}</Text>) : <Text style={styles.studentDetail}>Дополнительных занятий пока нет.</Text>}
              <Text style={styles.fieldLabel}>Платежи</Text>
              {activeTransactions.filter(t => t.type === 'income' && !t.extraLessonId && (t.studentId === detailStudent.id || (!t.studentId && (t.note || '').includes(detailStudent.name)))).map(t => (
                <Text key={t.id} style={styles.studentDetail}>{formatDate(t.date)} · {Number(t.amount || 0).toLocaleString('ru-RU')} ₽ · {t.note}</Text>
              ))}

            </>
          )}

          </ScrollView>
          <View style={styles.studentFormActions}>
            <TouchableOpacity style={styles.primaryButton} onPress={() => openEditStudent(detailStudent)}><Text style={styles.primaryButtonText}>Изменить карточку</Text></TouchableOpacity>
            <TouchableOpacity style={styles.studentFormCancel} onPress={() => setStudentDetails(null)}><Text style={styles.secondaryButtonText}>Закрыть</Text></TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
  };

  const renderHomeInstructorPicker = () => (
    <Modal visible={homeInstructorPickerOpen} transparent animationType="fade" onRequestClose={() => setHomeInstructorPickerOpen(false)}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Выберите инструктора</Text>
          <ScrollView style={{maxHeight:360}}>
            {instructors.map(name => (
              <TouchableOpacity key={name} style={[styles.trashCard, activeInstructor === name && {borderColor:C.yellow}]} onPress={() => {setActiveInstructor(name);setHomeInstructorPickerOpen(false);setScreen('Главная');}}>
                <Text style={styles.studentName}>{name}</Text>
              </TouchableOpacity>
            ))}
            {instructors.length === 0 && <Text style={styles.studentDetail}>Список инструкторов пока пуст. Добавьте инструктора через справочник.</Text>}
          </ScrollView>
          <TouchableOpacity style={styles.cancelButton} onPress={() => setHomeInstructorPickerOpen(false)}><Text style={styles.cancelText}>Закрыть</Text></TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  const renderPaymentStudentPicker = () => (
    <Modal visible={paymentStudentPicker} transparent animationType="slide" onRequestClose={() => setPaymentStudentPicker(false)}>
      <View style={styles.modalOverlay}><View style={styles.modalCard}>
        <Text style={styles.modalTitle}>Выберите ученика</Text>
        <TextInput style={styles.input} value={paymentStudentSearch} onChangeText={setPaymentStudentSearch} placeholder="Поиск по ФИО" placeholderTextColor={C.muted}/>
        <ScrollView style={{maxHeight:380}}>
          {sortStudents(activeStudents).filter(x => x.name.toLowerCase().includes(paymentStudentSearch.toLowerCase())).map(item => <TouchableOpacity key={item.id} style={styles.trashCard} onPress={() => {setPaymentStudentId(item.id);setPaymentStudentPicker(false);}}>
            <View style={{flex:1}}><Text style={styles.studentName}>{item.name}</Text><Text style={styles.studentDetail}>Инструктор: {getStudentInstructor(item)?.name || 'Не назначен'}</Text></View>
          </TouchableOpacity>)}
        </ScrollView>
        <TouchableOpacity style={styles.cancelButton} onPress={() => setPaymentStudentPicker(false)}><Text style={styles.cancelText}>Отмена</Text></TouchableOpacity>
      </View></View>
    </Modal>
  );


  const renderTransactionEditModal = () => (
    <Modal visible={!!editingTransaction} transparent animationType="fade" onRequestClose={() => setEditingTransaction(null)}>
      <View style={styles.modalOverlay}><View style={styles.modalCard}>
        <Text style={styles.modalTitle}>Изменить сумму платежа</Text>
        <TextInput style={styles.input} value={editingTransactionAmount} onChangeText={setEditingTransactionAmount} keyboardType="decimal-pad" placeholder="Сумма, ₽" placeholderTextColor={C.muted}/>
        <TouchableOpacity style={styles.primaryButton} onPress={saveTransactionEdit}><Text style={styles.primaryButtonText}>Сохранить</Text></TouchableOpacity>
        <TouchableOpacity style={styles.cancelButton} onPress={() => setEditingTransaction(null)}><Text style={styles.cancelText}>Отмена</Text></TouchableOpacity>
      </View></View>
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
        {screen === 'Архив' && renderArchive()}
        {screen === 'Корзина' && renderTrash()}
        {screen === 'Инструкторы' && renderInstructors()}
        {['Методисты', 'Автомобили', 'Экзамены', 'Документы'].includes(screen) && renderDirectory()}
        {screen === 'Касса' && renderFinance('income')}
        {screen === 'Расходы' && renderFinance('expense')}
        {screen === 'Настройки' && renderSettings()}
        {screen === 'Отчёты' && renderReports()}

        {![
          'Главная',
          'Календарь занятий',
          'Ученики',
          'Архив',
          'Корзина',
          'Инструкторы',
          'Методисты',
          'Автомобили',
          'Экзамены',
          'Документы',
          'Касса',
          'Расходы',
          'Настройки',
          'Отчёты'
        ].includes(screen) && renderOther()}
      </ScrollView>

      {renderDrawer()}
      {renderStudentModal()}
      {renderSlotModal()}
      {renderExtraModal()}
      {renderStudentChoice()}
      {renderWorkModal()}
      {renderCopyModal()}
      {renderStudentDetails()}
      {renderDatePicker()}
      {renderHomeInstructorPicker()}
      {renderPaymentStudentPicker()}
      {renderTransactionEditModal()}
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

  homeInstructorCard: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 14, marginBottom: 14 },
  homeInstructorSelect: { minHeight: 48, borderRadius: 11, borderWidth: 1, borderColor: C.line, backgroundColor: C.panel2, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  homeInstructorText: { color: C.white, fontSize: 15, fontWeight: '800' },
  homeInstructorChevron: { color: C.yellow, fontSize: 22, fontWeight: '900' },
  compactFieldsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, marginBottom: 10 },
  compactField: { flex: 1, minWidth: 0 },
  compactFieldLabel: { color: C.muted, fontSize: 11, fontWeight: '800', marginBottom: 5 },
  compactInput: { minHeight: 43, borderWidth: 1, borderColor: C.line, borderRadius: 9, backgroundColor: C.panel2, color: C.white, paddingHorizontal: 8, fontSize: 14, textAlign: 'center' },
  compactDateInput: { minHeight: 43, borderWidth: 1, borderColor: C.line, borderRadius: 9, backgroundColor: C.panel2, justifyContent: 'center', paddingHorizontal: 5, alignItems: 'center' },
  compactDateText: { color: C.white, fontSize: 11, fontWeight: '700' },
  compactValue: { minHeight: 43, borderWidth: 1, borderColor: C.line, borderRadius: 9, backgroundColor: C.panel2, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  compactValueText: { color: C.yellow, fontSize: 13, fontWeight: '900' },
  lessonStatsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginTop: 5, marginBottom: 5 },
  lessonStat: { color: C.muted, fontSize: 10, fontWeight: '800', flexShrink: 1, textAlign: 'center' },
  studentFormTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  studentTrashIcon: { width: 30, height: 30, alignItems: 'flex-start', justifyContent: 'center' },
  studentTrashIconPlaceholder: { width: 30, height: 30 },
  studentTrashGlyph: { color: '#FF7770', fontSize: 21 },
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
  paddingVertical: 6,
  paddingHorizontal: 5,
  flexShrink: 1,
  maxWidth: 125,
  alignItems: 'center'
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

  studentFormCard: { width: '100%', maxHeight: '94%', paddingBottom: 10 },
  slotFormCard: { width: '100%', maxHeight: '92%', paddingBottom: 10 },
  slotFormScroll: { flexShrink: 1 },
  studentFormScroll: { flexShrink: 1 },
  studentFormActions: { paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line, gap: 8 },
  studentFormSave: { marginBottom: 0 },
  studentFormDelete: { backgroundColor: '#3A1D22', borderWidth: 1, borderColor: C.red, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  studentFormDeleteText: { color: '#FF7770', fontWeight: '800', fontSize: 15 },
  studentFormCancel: { backgroundColor: C.panel2, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  studentDetailsCard: { width: '100%', maxHeight: '92%' },
  studentDetailsScroll: { flexShrink: 1 },
  dateField: { minHeight: 48, borderWidth: 1, borderColor: C.line, borderRadius: 12, backgroundColor: C.panel2, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  dateFieldText: { color: C.white, fontSize: 15, fontWeight: '600' },
  dateFieldIcon: { color: C.yellow, fontSize: 20 },
  datePickerCard: { width: '100%', maxHeight: '88%' },
  copyInfoCard: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 14, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.line, marginBottom: 12 },
  copyInfoIcon: { color: C.yellow, fontSize: 28, fontWeight: '900' },
  copyInfoTitle: { color: C.white, fontWeight: '900', fontSize: 15, marginBottom: 4 },
  copyInfoText: { color: C.muted, fontSize: 12, lineHeight: 17 },
  copyScheduleButton: { backgroundColor: C.red, borderColor: C.red },
  copyTriggerButton: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginTop: 10, marginBottom: 8, borderRadius: 14, backgroundColor: '#281D20', borderWidth: 1, borderColor: '#704047' },
  copyTriggerIcon: { color: C.yellow, fontSize: 25, fontWeight: '900' },
  copyTriggerTitle: { color: C.white, fontWeight: '900', fontSize: 14 },
  copyTriggerSubtitle: { color: C.muted, fontSize: 11, marginTop: 3 },
  copyTriggerArrow: { color: C.yellow, fontSize: 25, fontWeight: '900' },
  datePickerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  datePickerHeaderCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  datePickerHeaderButton: { backgroundColor: C.panel2, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  datePickerHeaderText: { color: C.yellow, fontWeight: '900', fontSize: 16 },
  datePickerArrow: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: C.panel2, borderRadius: 12 },
  datePickerGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
  datePickerWeek: { width: '14.2857%', textAlign: 'center', color: C.muted, fontWeight: '800', paddingVertical: 8 },
  datePickerDay: { width: '14.2857%', height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  datePickerDaySelected: { backgroundColor: C.yellow },
  datePickerDayText: { color: C.white, fontWeight: '700' },
  datePickerDayTextSelected: { color: '#111820', fontWeight: '900' },
  datePickerMonthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  datePickerMonth: { width: '31%', minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderRadius: 10, backgroundColor: C.panel2 },
  datePickerYearList: { maxHeight: 330 },
  datePickerYearContent: { gap: 6 },
  datePickerYear: { minHeight: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: C.panel2 },
  datePickerFooter: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  datePickerPreview: { color: C.white, fontWeight: '900', fontSize: 17 },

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
