
const s = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.bg
  },

  header: {
    height: 52,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#202936'
  },

  headerButton: {
    width: 38,
    height: 44,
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
    fontSize: 19,
    fontWeight: '900',
    color: C.white
  },

  body: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    flexGrow: 1
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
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
    height: 145,
    padding: 15,
    overflow: 'hidden',
    backgroundColor: '#111A27',
    borderColor: '#713033',
    borderWidth: 1.3,
    borderRadius: 20,
    marginBottom: 10
  },

  eyebrow: {
    color: C.yellow,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },

  heroTitle: {
    color: C.white,
    fontSize: 25,
    fontWeight: '900',
    marginTop: 8
  },

  heroSubtitle: {
    color: C.muted,
    fontSize: 12,
    marginTop: 5
  },

  carArt: {
    fontSize: 42,
    textAlign: 'right',
    marginTop: -2
  },

  roadLine: {
    height: 3,
    backgroundColor: C.red,
    width: '78%',
    alignSelf: 'flex-end',
    marginTop: -4,
    borderRadius: 5
  },

  debtCard: {
    borderColor: C.yellow,
    borderWidth: 1.3,
    borderRadius: 17,
    padding: 12,
    marginBottom: 12,
    backgroundColor: '#151A25'
  },

  debtIconBox: {
    width: 35,
    height: 35,
    alignItems: 'center',
    justifyContent: 'center'
  },

  bigIcon: {
    fontSize: 25,
    color: C.yellow
  },

  debtCaption: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '600'
  },

  amount: {
    color: C.yellow,
    fontSize: 23,
    fontWeight: '900',
    marginTop: 2
  },

  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
    rowGap: 8
  },

  tile: {
    width: '31.5%',
    height: 88,
    backgroundColor: '#151C28',
    borderColor: '#303B4A',
    borderWidth: 1,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 5
  },

  tileIcon: {
    fontSize: 24,
    color: C.yellow,
    marginBottom: 5,
    textAlign: 'center'
  },

  tileText: {
    color: C.white,
    fontWeight: '800',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 14
  },

  btn: {
    backgroundColor: C.yellow,
    paddingVertical: 13,
    paddingHorizontal: 15,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 5
  },

  btnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: C.yellow
  },

  btnSmall: {
    paddingVertical: 9,
    paddingHorizontal: 10
  },

  btnText: {
    color: '#10141A',
    fontWeight: '900',
    fontSize: 13
  },

  search: {
    backgroundColor: C.panel2,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 13,
    padding: 14,
    color: C.white,
    marginBottom: 12
  },

  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#344255',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: C.yellow
  },

  avatarText: {
    color: C.white,
    fontWeight: '900',
    fontSize: 17
  },

  personName: {
    color: C.white,
    fontWeight: '900',
    fontSize: 15
  },

  smallYellow: {
    color: C.yellow,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 5
  },

  sectionTitle: {
    color: C.white,
    fontSize: 17,
    fontWeight: '900'
  },

  label: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 12,
    marginBottom: 6
  },

  input: {
    backgroundColor: C.panel2,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 10,
    padding: 12,
    color: C.white,
    marginBottom: 5
  },

  infoRow: {
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: C.line
  },

  white: {
    color: C.white,
    fontSize: 13,
    fontWeight: '700'
  },

  yellow: {
    color: C.yellow,
    fontWeight: '900'
  },

  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 15
  },

  day: {
    width: '14.28%',
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9
  },

  dayActive: {
    backgroundColor: C.yellow
  },

  dayText: {
    color: C.white,
    fontWeight: '700'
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

  profile: {
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderColor: C.line,
    marginBottom: 12
  },

  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 12,
    marginBottom: 4
  },

  menuActive: {
    backgroundColor: C.yellow
  },

  menuIcon: {
    width: 32,
    fontSize: 20,
    color: C.yellow
  },

  menuText: {
    color: C.white,
    fontSize: 14,
    fontWeight: '700'
  }
});

